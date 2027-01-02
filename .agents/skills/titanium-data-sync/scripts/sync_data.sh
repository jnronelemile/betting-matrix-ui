#!/usr/bin/env bash
set -euo pipefail

# Racine du dépôt git
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

DATA_DIR="public/data/titanium_v2"
PRED_DIR="$DATA_DIR/predictions"
TPI_DIR="$DATA_DIR/team_player_intelligence"
TPI_VALIDATOR="scripts/validate_team_player_intelligence.py"
PRODUCER_ROOT="${TITANIUM_PIPELINE_WORKSPACE:-$REPO_ROOT/../TITANIUM_PIPELINE_WORKSPACE}"
PRODUCER_SCRIPTS_DIR="$PRODUCER_ROOT/.agents/skills/football_team_player_intelligence/scripts"

echo "=== TITANIUM V2 DATA SYNC ==="

# 1. Vérifier l'existence du dossier de données
if [ ! -d "$DATA_DIR" ]; then
  echo "Erreur : Le dossier $DATA_DIR n'existe pas." >&2
  exit 1
fi

# 2. Nettoyage des anciennes matrices de prédictions si plusieurs fichiers sont présents
if [ -d "$PRED_DIR" ]; then
  shopt -s nullglob
  PRED_FILES=($(ls -t "$PRED_DIR"/*.json 2>/dev/null || true))
  shopt -u nullglob

  if [ "${#PRED_FILES[@]}" -gt 1 ]; then
    ACTIVE_PRED="${PRED_FILES[0]}"
    echo "Fichier de prédiction actif identifié : $(basename "$ACTIVE_PRED")"
    echo "Nettoyage des anciens fichiers de prédiction obsolètes..."
    for OLD_FILE in "${PRED_FILES[@]:1}"; do
      echo "  - Suppression : $(basename "$OLD_FILE")"
      rm -f "$OLD_FILE"
    done
  fi
fi

# 3. Contrôle des modifications Git dans public/data/titanium_v2/
CHANGES_COUNT=$(git status --porcelain -- "$DATA_DIR" | wc -l)
if [ "$CHANGES_COUNT" -eq 0 ]; then
  echo "Aucune modification détectée dans $DATA_DIR. Rien à synchroniser."
  exit 0
fi

echo "Modifications détectées dans $DATA_DIR ($CHANGES_COUNT entrées modifiées ou non suivies)."

# 3b. Validation contractuelle directe TPI en lecture seule (aucune attestation générée ni indexée)
TPI_FILES=()
if [ -d "$TPI_DIR" ]; then
  shopt -s nullglob
  TPI_FILES=("$TPI_DIR"/team_player_intelligence_*.json)
  shopt -u nullglob
fi

if [ "${#TPI_FILES[@]}" -gt 0 ]; then
  if [ -f "$TPI_VALIDATOR" ] && [ -d "$PRODUCER_SCRIPTS_DIR" ] && command -v python3 >/dev/null 2>&1; then
    echo "Validation contractuelle directe TPI en lecture seule (${#TPI_FILES[@]} ligues)..."
    PYTHONDONTWRITEBYTECODE=1 python3 "$TPI_VALIDATOR" --validate --producer-root "$PRODUCER_ROOT"
  else
    echo "AVERTISSEMENT : validation contractuelle Python TPI non exécutée (validateur, python3 ou workspace producteur indisponible : $PRODUCER_ROOT). Aucun résultat positif n'est revendiqué." >&2
  fi
fi

# 3c. Contrôle contractuel léger CTSO en lecture seule (aucune attestation écrite)
CTSO_INDEX="$DATA_DIR/ctso/index.json"
if [ -f "$CTSO_INDEX" ]; then
  if command -v python3 >/dev/null 2>&1; then
    echo "Vérification contractuelle CTSO en lecture seule (public/data/titanium_v2/ctso/)..."
    PYTHONDONTWRITEBYTECODE=1 python3 - "$DATA_DIR/ctso" <<'PY'
import hashlib, json, re, sys
from pathlib import Path

base = Path(sys.argv[1])
idx_path = base / "index.json"
index = json.loads(idx_path.read_text(encoding="utf-8"))
if index.get("schema_version") != "ctso_structured_intelligence_index/1.0":
    raise SystemExit(f"CTSO schema_version invalide : {index.get('schema_version')}")
docs = index.get("documents")
if not isinstance(docs, dict) or not docs:
    raise SystemExit("CTSO documents[] absent ou vide")
for rel, meta in sorted(docs.items()):
    if not re.fullmatch(r"leagues/[a-z0-9_]+\.json", rel):
        raise SystemExit(f"CTSO chemin non autorisé : {rel}")
    target = base / rel
    if not target.is_file():
        raise SystemExit(f"CTSO ligue manquante : {rel}")
    raw = target.read_bytes()
    if len(raw) != meta.get("bytes"):
        raise SystemExit(f"CTSO taille incorrecte : {rel} ({len(raw)} != {meta.get('bytes')})")
    digest = hashlib.sha256(raw).hexdigest()
    if digest != meta.get("sha256"):
        raise SystemExit(f"CTSO SHA-256 incorrect : {rel}")
print(f"CTSO OK : {len(docs)} ligues vérifiées (génération {index.get('generation_id', '')[:12]}…)")
PY
  else
    echo "AVERTISSEMENT : vérification CTSO ignorée (python3 indisponible)." >&2
  fi
fi

# 4. Validation obligatoire (build Vite)
echo "Exécution de la validation obligatoire (npm run build)..."
npm run build

# 5. Indexation Git strictement ciblée sur public/data/titanium_v2/
echo "Indexation des données dans Git..."
git add -A -- "$DATA_DIR"

# Vérifier si des modifications sont indexées dans le périmètre autorisé
if git diff --cached --quiet -- "$DATA_DIR"; then
  echo "Aucune modification indexée dans $DATA_DIR après vérification."
  exit 0
fi

# 6. Détection de l'étiquette pour le message de commit
TAG=""
if [ -d "$PRED_DIR" ]; then
  LATEST_PRED=$(ls -t "$PRED_DIR"/*.json 2>/dev/null | head -n 1 || true)
  if [ -n "$LATEST_PRED" ]; then
    TAG=$(basename "$LATEST_PRED" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -n 1 || true)
    if [ -z "$TAG" ]; then
      TAG=$(basename "$LATEST_PRED" | grep -oE 'Week-[^._]+' | head -n 1 || true)
    fi
  fi
fi

if [ -z "$TAG" ]; then
  TAG="$(date +%Y-%m-%d)"
fi

COMMIT_MSG="chore(data): sync operational titanium_v2 datasets ($TAG)"
echo "Création du commit isolé : $COMMIT_MSG"
git commit --only -m "$COMMIT_MSG" -- "$DATA_DIR"

# 7. Push sur la branche distante courante
CURRENT_BRANCH="$(git branch --show-current)"
if [ -z "$CURRENT_BRANCH" ]; then
  CURRENT_BRANCH="main"
fi

echo "Publication vers origin/$CURRENT_BRANCH..."
git push origin "$CURRENT_BRANCH"

COMMIT_HASH="$(git rev-parse --short HEAD)"
echo "=== SYNCHRONISATION TERMINÉE AVEC SUCCÈS ==="
echo "Commit : $COMMIT_HASH sur origin/$CURRENT_BRANCH"
