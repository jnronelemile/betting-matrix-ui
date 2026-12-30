"""Canonical Python contract validator (read-only by default) for Web TPI datasets."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


WEB_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = WEB_ROOT / "public" / "data" / "titanium_v2"
DEFAULT_ATTESTATION_PATH = WEB_ROOT / "src" / "generated" / "tpiValidationAttestation.json"
PRODUCER_SCRIPT_NAMES = (
    "contracts.py",
    "structured_contracts.py",
    "structured_synthesis.py",
    "enrichment.py",
)


def sha256_bytes(raw: bytes) -> str:
    """Return hex SHA-256 digest of exact bytes."""
    return hashlib.sha256(raw).hexdigest()


def strict_json_loads(raw_bytes: bytes) -> Any:
    """Parse UTF-8 JSON while rejecting NaN, Infinity and -Infinity."""
    def reject_constant(token: str) -> Any:
        raise ValueError(f"INVALID_JSON_CONSTANT:{token}")

    return json.loads(raw_bytes.decode("utf-8"), parse_constant=reject_constant)


def resolve_producer_root(cli_root: Path | None) -> Path:
    """Resolve the TITANIUM producer workspace directory."""
    if cli_root is not None:
        return cli_root.resolve()
    env_root = os.environ.get("TITANIUM_PIPELINE_WORKSPACE")
    if env_root:
        return Path(env_root).resolve()
    return (WEB_ROOT.parent / "TITANIUM_PIPELINE_WORKSPACE").resolve()


def producer_git_sha(producer_root: Path) -> str | None:
    """Read producer git HEAD SHA when available, without mutating git state."""
    try:
        res = subprocess.run(
            ["git", "-C", str(producer_root), "rev-parse", "HEAD"],
            check=True,
            capture_output=True,
            text=True,
        )
        return res.stdout.strip() or None
    except Exception:
        return None


def load_producer_modules(producer_root: Path) -> tuple[Any, dict[str, str]]:
    """Import canonical DATA-004/DATA-005 contracts and record script digests."""
    scripts_dir = producer_root / ".agents" / "skills" / "football_team_player_intelligence" / "scripts"
    if not scripts_dir.is_dir():
        raise FileNotFoundError(f"PRODUCER_SCRIPTS_MISSING:{scripts_dir}")

    script_hashes: dict[str, str] = {}
    for name in PRODUCER_SCRIPT_NAMES:
        script_path = scripts_dir / name
        if not script_path.is_file():
            raise FileNotFoundError(f"PRODUCER_SCRIPT_MISSING:{script_path}")
        script_hashes[name] = sha256_bytes(script_path.read_bytes())

    scripts_str = str(scripts_dir)
    if scripts_str not in sys.path:
        sys.path.insert(0, scripts_str)

    import contracts  # type: ignore
    import enrichment  # type: ignore
    import structured_synthesis  # type: ignore

    return (
        {
            "contracts": contracts,
            "enrichment": enrichment,
            "structured_synthesis": structured_synthesis,
        },
        script_hashes,
    )


def validator_metadata(producer_root: Path, script_hashes: dict[str, str]) -> dict[str, Any]:
    """Build deterministic validator traceability metadata."""
    self_bytes = Path(__file__).resolve().read_bytes()
    return {
        "name": "data_005_python_contract",
        "script_sha256": sha256_bytes(self_bytes),
        "producer_git_sha": producer_git_sha(producer_root),
        "producer_scripts_sha256": script_hashes,
    }


def validate_datasets(
    data_dir: Path,
    producer_root: Path,
    now_iso: str | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Validate all TPI JSON files against canonical Python contracts (read-only)."""
    modules, script_hashes = load_producer_modules(producer_root)
    contracts = modules["contracts"]
    structured_synthesis = modules["structured_synthesis"]
    League = contracts.League
    instant = contracts.instant
    read_batch = contracts.read_batch
    active_alert = structured_synthesis.active_alert

    effective_now = now_iso or datetime.now(timezone.utc).isoformat()
    instant(effective_now)

    matches_dir = data_dir / "matches"
    tpi_dir = data_dir / "team_player_intelligence"
    if not matches_dir.is_dir():
        raise FileNotFoundError(f"MATCHES_DIR_MISSING:{matches_dir}")
    if not tpi_dir.is_dir():
        raise FileNotFoundError(f"TPI_DIR_MISSING:{tpi_dir}")

    match_files = sorted(matches_dir.glob("*.json"))
    if len(match_files) != 1:
        raise ValueError(f"EXPECTED_SINGLE_BATCH_FILE:found={len(match_files)}")
    batch_path = match_files[0]
    active_batch_sha256, batch_by_slug = read_batch(producer_root, batch_path)

    tpi_files = sorted(
        p for p in tpi_dir.iterdir()
        if p.is_file() and re.fullmatch(r"team_player_intelligence_[a-z0-9_]+\.json", p.name)
    )
    if not tpi_files:
        raise ValueError(f"NO_TPI_FILES_FOUND:{tpi_dir}")

    attested_files: dict[str, dict[str, Any]] = {}
    active_alerts: list[dict[str, Any]] = []

    for fp in tpi_files:
        raw_bytes = fp.read_bytes()
        file_sha = sha256_bytes(raw_bytes)
        raw = strict_json_loads(raw_bytes)

        # Canonical Pydantic validation (1.0.0/1.1.0/1.2.0, input_hash, validate_structured)
        League.model_validate(raw)

        slug = raw["league_slug"]
        storage = raw["storage"]
        if storage == "batch":
            if raw["batch_sha256"] != active_batch_sha256:
                raise ValueError(
                    f"BATCH_SHA256_MISMATCH:{fp.name}:{raw['batch_sha256']}!={active_batch_sha256}"
                )
            if slug not in batch_by_slug:
                raise ValueError(f"LEAGUE_MISSING_IN_BATCH:{fp.name}:{slug}")
            batch_rows = {str(r["fotmob_match_id"]): r for r in batch_by_slug[slug]["rows"]}
            for fixture in raw["fixtures"]:
                mid = str(fixture["match_id"])
                row = batch_rows.get(mid)
                if row is None:
                    raise ValueError(f"FIXTURE_MISSING_IN_BATCH:{fp.name}:{mid}")
                if (
                    row["home"] != fixture["teams"][0]["name"]
                    or row["away"] != fixture["teams"][1]["name"]
                ):
                    raise ValueError(f"FIXTURE_TEAM_NAME_MISMATCH:{fp.name}:{mid}")
                if instant(row["kickoff_utc"]) != instant(fixture["kickoff_utc"]):
                    raise ValueError(f"FIXTURE_KICKOFF_MISMATCH:{fp.name}:{mid}")

        fixtures_by_mid = {f["match_id"]: f for f in raw.get("fixtures", [])}
        for analysis in raw.get("analyses", []):
            if not analysis.get("structured"):
                continue
            fixture = fixtures_by_mid[analysis["match_id"]]
            team = next(t for t in fixture["teams"] if t["team_id"] == analysis["team_id"])
            # Sanity-check active_alert at generated_at and at effective_now
            active_alert(analysis, fixture, team, raw["batch_sha256"], analysis["generated_at"])
            alert = active_alert(analysis, fixture, team, raw["batch_sha256"], effective_now)
            if alert is not None:
                active_alerts.append(
                    {
                        "league_slug": slug,
                        "match_id": str(fixture["match_id"]),
                        "team_id": str(team["team_id"]),
                        "team_name": team["name"],
                        "alert_id": alert["alert_id"],
                        "level": alert["level"],
                        "rule_ids": alert["rule_ids"],
                        "sectors": alert["sectors"],
                        "observation_ids": alert["observation_ids"],
                    }
                )

        web_path = f"/data/titanium_v2/team_player_intelligence/{fp.name}"
        attested_files[web_path] = {
            "file_sha256": file_sha,
            "bytes_length": len(raw_bytes),
            "schema_version": raw["schema_version"],
            "storage": storage,
            "batch_sha256": raw["batch_sha256"],
            "batch_id": raw.get("batch_id"),
            "run_id": raw.get("run_id"),
            "league_id": raw["league_id"],
            "provider_league_id": raw["provider_league_id"],
            "league_slug": slug,
        }

    attestation = {
        "schema_version": "tpi_attestation_v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "validator": validator_metadata(producer_root, script_hashes),
        "batch_file": batch_path.name,
        "batch_sha256": active_batch_sha256,
        "files": attested_files,
    }
    active_alerts.sort(key=lambda item: (item["league_slug"], item["match_id"], item["team_id"]))
    return attestation, active_alerts


def check_attestation(attestation_path: Path, expected: dict[str, Any]) -> None:
    """Verify an existing attestation file matches the live validated datasets and validator."""
    if not attestation_path.is_file():
        raise ValueError(f"ATTESTATION_MISSING:{attestation_path}")
    try:
        actual = strict_json_loads(attestation_path.read_bytes())
    except Exception as exc:
        raise ValueError(f"ATTESTATION_INVALID_JSON:{exc}") from exc

    if not isinstance(actual, dict) or actual.get("schema_version") != "tpi_attestation_v1":
        raise ValueError("ATTESTATION_INVALID_SCHEMA")

    if actual.get("validator") != expected["validator"]:
        raise ValueError("ATTESTATION_VALIDATOR_DRIFT")

    if (
        actual.get("batch_file") != expected["batch_file"]
        or actual.get("batch_sha256") != expected["batch_sha256"]
    ):
        raise ValueError("ATTESTATION_BATCH_MISMATCH")

    actual_files = actual.get("files")
    expected_files = expected["files"]
    if not isinstance(actual_files, dict) or set(actual_files.keys()) != set(expected_files.keys()):
        raise ValueError("ATTESTATION_FILE_LIST_MISMATCH")

    for web_path, exp_entry in expected_files.items():
        act_entry = actual_files[web_path]
        if not isinstance(act_entry, dict):
            raise ValueError(f"ATTESTATION_METADATA_MISMATCH:{web_path}")
        if (
            act_entry.get("file_sha256") != exp_entry["file_sha256"]
            or act_entry.get("bytes_length") != exp_entry["bytes_length"]
        ):
            raise ValueError(f"ATTESTATION_FILE_HASH_MISMATCH:{web_path}")
        if act_entry != exp_entry:
            raise ValueError(f"ATTESTATION_METADATA_MISMATCH:{web_path}")


def write_attestation_atomic(attestation_path: Path, attestation: dict[str, Any]) -> None:
    """Atomically write the attestation JSON outside public/data/."""
    attestation_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = attestation_path.with_suffix(".json.tmp")
    encoded = json.dumps(attestation, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    tmp_path.write_text(encoded, encoding="utf-8")
    os.replace(tmp_path, attestation_path)


def main() -> None:
    """CLI entry point for writing, checking, or reporting active TPI alerts."""
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--validate",
        action="store_true",
        help="Validate datasets directly against canonical Python contracts (read-only, no attestation required)",
    )
    mode.add_argument("--write", action="store_true", help="Legacy: validate datasets and write attestation JSON")
    mode.add_argument("--check", action="store_true", help="Legacy: validate datasets and verify existing attestation JSON")
    mode.add_argument(
        "--report-active-alerts",
        metavar="ISO_UTC",
        help="Validate datasets and print active alerts JSON at ISO_UTC",
    )
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--attestation", type=Path, default=DEFAULT_ATTESTATION_PATH)
    parser.add_argument("--producer-root", type=Path, default=None)
    args = parser.parse_args()

    producer_root = resolve_producer_root(args.producer_root)
    now_iso = args.report_active_alerts if args.report_active_alerts else None

    try:
        attestation, active_alerts = validate_datasets(args.data_dir, producer_root, now_iso=now_iso)
        if args.validate:
            print(
                f"OK: validated {len(attestation['files'])} leagues; "
                f"batch={attestation['batch_sha256'][:12]}...; "
                f"active_alerts={len(active_alerts)}"
            )
        elif args.write:
            write_attestation_atomic(args.attestation, attestation)
            print(
                f"OK: validated {len(attestation['files'])} leagues; "
                f"batch={attestation['batch_sha256'][:12]}...; "
                f"wrote {args.attestation}"
            )
        elif args.check:
            check_attestation(args.attestation, attestation)
            print(
                f"OK: verified {len(attestation['files'])} leagues and attestation "
                f"(batch={attestation['batch_sha256'][:12]}..., "
                f"validator={attestation['validator']['script_sha256'][:12]}...)"
            )
        else:
            print(
                json.dumps(
                    {
                        "now": args.report_active_alerts,
                        "batch_sha256": attestation["batch_sha256"],
                        "leagues_count": len(attestation["files"]),
                        "active_alerts": active_alerts,
                    },
                    ensure_ascii=False,
                    allow_nan=False,
                )
            )
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
