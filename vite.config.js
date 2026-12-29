import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function scanTitaniumV2() {
  const baseDir = path.resolve(__dirname, 'public/data/titanium_v2');
  const manifest = {
    predictions: [],
    matches: [],
    seriesRuns: [],
    seriesFlatLeagues: [],
    footballIntelligence: [],
    teamPlayerIntelligence: [],
    tickets: {
      assembled: null,
      profiles: null,
      hourly: null,
      finals: null,
      leagues: []
    }
  };

  if (!fs.existsSync(baseDir)) return manifest;

  const predDir = path.join(baseDir, 'predictions');
  if (fs.existsSync(predDir)) {
    manifest.predictions = fs.readdirSync(predDir).filter(f => f.endsWith('.json'));
  }

  const matchesDir = path.join(baseDir, 'matches');
  if (fs.existsSync(matchesDir)) {
    manifest.matches = fs.readdirSync(matchesDir).filter(f => f.endsWith('.json'));
  }

  const seriesDir = path.join(baseDir, 'series');
  if (fs.existsSync(seriesDir)) {
    const seriesDirs = fs.readdirSync(seriesDir).filter(f => {
      try {
        return fs.statSync(path.join(seriesDir, f)).isDirectory();
      } catch (e) {
        return false;
      }
    });
    manifest.seriesRuns = seriesDirs.filter(d => /^Run_/i.test(d));
    manifest.seriesFlatLeagues = seriesDirs.filter(d => !/^Run_/i.test(d));
  }

  const ticketsDir = path.join(baseDir, 'tickets');
  if (fs.existsSync(ticketsDir)) {
    const tFiles = fs.readdirSync(ticketsDir).filter(f => f.endsWith('.json'));
    if (tFiles.includes('TICKETS_HORAIRES_V2.json')) {
      manifest.tickets.hourly = '/data/titanium_v2/tickets/TICKETS_HORAIRES_V2.json';
    }
    if (tFiles.includes('TICKETS_PROFILS_V2.json')) {
      manifest.tickets.profiles = '/data/titanium_v2/tickets/TICKETS_PROFILS_V2.json';
    }
    if (tFiles.includes('TICKETS_ASSEMBLES.json')) {
      manifest.tickets.assembled = '/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json';
    }
  }

  const auxDir = path.join(baseDir, 'tickets', 'auxiliary');
  if (fs.existsSync(auxDir)) {
    if (fs.existsSync(path.join(auxDir, 'CHOIX_FINAUX.json'))) {
      manifest.tickets.finals = '/data/titanium_v2/tickets/auxiliary/CHOIX_FINAUX.json';
    }
    const liguesDir = path.join(auxDir, 'LIGUES');
    if (fs.existsSync(liguesDir)) {
      manifest.tickets.leagues = fs.readdirSync(liguesDir).filter(f => f.endsWith('.json'));
    }
  }

  const fiDir = path.join(baseDir, 'football_intelligence');
  if (fs.existsSync(fiDir)) {
    const collectFiFiles = (dir, relPrefix = '') => {
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch (e) {
        return;
      }
      for (const entry of entries) {
        const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          collectFiFiles(fullPath, relPath);
        } else if (entry.isFile() && entry.name.endsWith('.json')) {
          manifest.footballIntelligence.push(`/data/titanium_v2/football_intelligence/${relPath}`);
        }
      }
    };
    collectFiFiles(fiDir);
    manifest.footballIntelligence.sort();
  }

  const tpiDir = path.join(baseDir, 'team_player_intelligence');
  if (fs.existsSync(tpiDir)) {
    manifest.teamPlayerIntelligence = fs.readdirSync(tpiDir)
      .filter(f => /^team_player_intelligence_[a-z0-9_]+\.json$/.test(f))
      .sort().map(f => `/data/titanium_v2/team_player_intelligence/${f}`);
  }
  return manifest;
}

export function verifyTpiAttestationOnDisk(
  manifest,
  baseDir,
  {
    strict = false,
    attestationPath = path.resolve(__dirname, 'src/generated/tpiValidationAttestation.json')
  } = {}
) {
  const tpiPaths = Array.isArray(manifest?.teamPlayerIntelligence) ? manifest.teamPlayerIntelligence : [];
  if (tpiPaths.length === 0) return null;

  const fail = (code, detail = '') => {
    const message = `[WEB-009] TPI attestation verification failed (${code}${detail ? `: ${detail}` : ''}). Run: python3 scripts/validate_team_player_intelligence.py --write`;
    if (strict) throw new Error(message);
    console.warn(message);
    return null;
  };

  if (!fs.existsSync(attestationPath)) {
    return fail('ATTESTATION_MISSING', attestationPath);
  }

  let attestation;
  try {
    attestation = JSON.parse(fs.readFileSync(attestationPath, 'utf8'));
  } catch (err) {
    return fail('ATTESTATION_INVALID_JSON', err.message);
  }

  if (!attestation || typeof attestation !== 'object' || attestation.schema_version !== 'tpi_attestation_v1') {
    return fail('ATTESTATION_INVALID_SCHEMA');
  }
  if (!attestation.files || typeof attestation.files !== 'object' || Array.isArray(attestation.files)) {
    return fail('ATTESTATION_FILES_INVALID');
  }

  const expectedSorted = [...tpiPaths].sort();
  const actualSorted = Object.keys(attestation.files).sort();
  if (
    expectedSorted.length !== actualSorted.length ||
    expectedSorted.some((p, idx) => p !== actualSorted[idx])
  ) {
    return fail('ATTESTATION_FILE_LIST_MISMATCH');
  }

  if (Array.isArray(manifest?.matches) && manifest.matches.length === 1 && attestation.batch_file && manifest.matches[0] !== attestation.batch_file) {
    return fail('ATTESTATION_BATCH_FILE_MISMATCH', `${manifest.matches[0]} != ${attestation.batch_file}`);
  }

  if (attestation.batch_file) {
    const batchFullPath = path.join(baseDir, 'matches', path.basename(attestation.batch_file));
    if (!fs.existsSync(batchFullPath)) {
      return fail('ATTESTATION_BATCH_MISSING', batchFullPath);
    }
    const batchSha = crypto.createHash('sha256').update(fs.readFileSync(batchFullPath)).digest('hex');
    if (batchSha !== attestation.batch_sha256) {
      return fail('ATTESTATION_BATCH_HASH_MISMATCH', attestation.batch_file);
    }
  }

  for (const webPath of expectedSorted) {
    const entry = attestation.files[webPath];
    const fileName = path.basename(webPath);
    const fullPath = path.join(baseDir, 'team_player_intelligence', fileName);
    if (!entry || typeof entry !== 'object' || !fs.existsSync(fullPath)) {
      return fail('ATTESTATION_ENTRY_OR_FILE_MISSING', webPath);
    }
    const bytes = fs.readFileSync(fullPath);
    const fileSha = crypto.createHash('sha256').update(bytes).digest('hex');
    if (fileSha !== entry.file_sha256 || bytes.length !== entry.bytes_length) {
      return fail('ATTESTATION_FILE_HASH_MISMATCH', webPath);
    }
  }

  return attestation;
}

export const SIE_SUMMARY_FILENAME = 'sie_signals_summary.json';
const SIE_SUMMARY_SCHEMA = 'sie_signals_summary/1.0';
const SIE_REQUIRED_MARKERS = {
  classification: 'ANALYTICAL_SHADOW',
  qualification: 'NOT_CONFIRMATORY',
  decision_effect: 'NONE',
  production_effect: 'NO_CHANGE',
};
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const SAFE_SS3G_LEAGUE_RE = /^leagues\/[a-z0-9_]+\.json$/;

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function readJsonChecked(fullPath, expectedSha256 = null) {
  const bytes = fs.readFileSync(fullPath);
  const actualSha = sha256Hex(bytes);
  if (expectedSha256 && actualSha !== expectedSha256) {
    throw new Error(`SHA256_MISMATCH:${path.basename(fullPath)}`);
  }
  return { data: JSON.parse(bytes.toString('utf8')), sha256: actualSha, bytesLength: bytes.length };
}

function assertSieMarkers(doc, label) {
  for (const [key, expected] of Object.entries(SIE_REQUIRED_MARKERS)) {
    if (doc?.[key] !== expected) {
      throw new Error(`INVALID_SHADOW_MARKER:${label}:${key}`);
    }
  }
}

export function buildSieSignalsSummaryFromDisk(baseDir) {
  const ss3gDir = path.join(baseDir, 'super_signals_ss3g');
  const indexPath = path.join(ss3gDir, 'index.json');
  if (!fs.existsSync(indexPath)) return null;

  try {
    const { data: index } = readJsonChecked(indexPath);
    if (!index || typeof index !== 'object' || Array.isArray(index)) {
      throw new Error('INDEX_INVALID');
    }
    if (index.schema_version !== 'ss_3g_shadow/2.0') {
      throw new Error(`UNSUPPORTED_SCHEMA:${index.schema_version}`);
    }
    assertSieMarkers(index, 'index.json');

    for (const field of ['run_id', 'signal_engine_version', 'diagnostic_id', 'matrix_sha256']) {
      if (typeof index[field] !== 'string' || !index[field].trim()) {
        throw new Error(`MISSING_FIELD:${field}`);
      }
    }
    if (!SHA256_HEX_RE.test(index.diagnostic_id) || !SHA256_HEX_RE.test(index.matrix_sha256)) {
      throw new Error('INVALID_HASH_FIELD');
    }

    const outputsMap = index.analytical_content_manifest?.analytical_outputs_sha256;
    if (!outputsMap || typeof outputsMap !== 'object' || Array.isArray(outputsMap)) {
      throw new Error('MANIFEST_INVALID');
    }

    const execMeta = index.execution_metadata || {};
    if (
      execMeta.capture_ledger_path !== 'execution_capture_ledger.json' ||
      !SHA256_HEX_RE.test(execMeta.capture_ledger_sha256 || '')
    ) {
      throw new Error('CAPTURE_LEDGER_META_INVALID');
    }

    // Verify execution_capture_ledger integrity against index.json
    const ledgerPath = path.join(ss3gDir, execMeta.capture_ledger_path);
    if (!fs.existsSync(ledgerPath)) throw new Error('CAPTURE_LEDGER_MISSING');
    const { data: ledgerDoc, sha256: ledgerSha } = readJsonChecked(ledgerPath, execMeta.capture_ledger_sha256);
    assertSieMarkers(ledgerDoc, 'execution_capture_ledger.json');
    if (ledgerDoc.run_id !== index.run_id || ledgerDoc.diagnostic_id !== index.diagnostic_id) {
      throw new Error('CAPTURE_LEDGER_IDENTITY_MISMATCH');
    }

    const ledgerByMatchId = new Map();
    if (Array.isArray(ledgerDoc.fixtures)) {
      for (const f of ledgerDoc.fixtures) {
        if (f && typeof f.match_id === 'string' && f.match_id.trim()) {
          ledgerByMatchId.set(f.match_id, f);
        }
      }
    }

    if (!Array.isArray(index.leagues) || index.leagues.length === 0) {
      throw new Error('LEAGUES_EMPTY');
    }

    const matchesOut = {};
    const seenLeaguePaths = new Set();
    let activeSignalsTotal = 0;

    for (const entry of index.leagues) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        typeof entry.league !== 'string' ||
        !SAFE_SS3G_LEAGUE_RE.test(entry.path || '') ||
        !SHA256_HEX_RE.test(entry.sha256 || '') ||
        outputsMap[entry.path] !== entry.sha256 ||
        seenLeaguePaths.has(entry.path)
      ) {
        throw new Error(`LEAGUE_DESCRIPTOR_INVALID:${entry?.path || 'unknown'}`);
      }
      seenLeaguePaths.add(entry.path);

      const leagueFullPath = path.join(ss3gDir, entry.path);
      if (!fs.existsSync(leagueFullPath)) throw new Error(`LEAGUE_FILE_MISSING:${entry.path}`);
      const { data: leagueDoc } = readJsonChecked(leagueFullPath, entry.sha256);
      assertSieMarkers(leagueDoc, entry.path);
      if (leagueDoc.run_id !== index.run_id || leagueDoc.schema_version !== 'ss_3g_shadow/2.0') {
        throw new Error(`LEAGUE_IDENTITY_MISMATCH:${entry.path}`);
      }
      if (!Array.isArray(leagueDoc.matches)) {
        throw new Error(`LEAGUE_MATCHES_INVALID:${entry.path}`);
      }

      for (const m of leagueDoc.matches) {
        if (!m || typeof m.match_id !== 'string' || !m.match_id.trim()) {
          throw new Error(`MATCH_ID_INVALID:${entry.path}`);
        }
        if (Object.prototype.hasOwnProperty.call(matchesOut, m.match_id)) {
          throw new Error(`DUPLICATE_MATCH_ID:${m.match_id}`);
        }
        const nativeParity = m.native_super_signals_parity;
        if (!nativeParity || typeof nativeParity !== 'object' || Array.isArray(nativeParity)) {
          throw new Error(`NATIVE_PARITY_MISSING:${m.match_id}`);
        }

        const seenSignalKeys = new Set();
        const activeSignals = [];
        const rawSignals = Array.isArray(m.super_signals_enriched) ? m.super_signals_enriched : [];

        for (const rec of rawSignals) {
          const ident = rec?.identity;
          const ori = rec?.orientation;
          if (!ident || typeof ident.signal_id !== 'string' || !ori || typeof ori.scope !== 'string') {
            throw new Error(`SIGNAL_RECORD_INVALID:${m.match_id}`);
          }
          const dedupKey = `${ident.signal_id}::${ori.scope}`;
          if (seenSignalKeys.has(dedupKey)) {
            throw new Error(`DUPLICATE_SIGNAL_SCOPE:${m.match_id}:${dedupKey}`);
          }
          seenSignalKeys.add(dedupKey);

          // Strictly include ONLY genuinely active signals as decided by the producer
          if (ident.active !== true) continue;

          const families = Array.from(
            new Set(
              (Array.isArray(rec.statistical_expressions) ? rec.statistical_expressions : [])
                .map(expr => expr?.family)
                .filter(f => typeof f === 'string' && f.trim())
            )
          ).sort();

          activeSignals.push({
            signal_id: ident.signal_id,
            signal_origin: ident.signal_origin || '',
            phenomenon_class: ident.phenomenon_class || '',
            legacy_flag_binding: ident.legacy_flag_binding || null,
            active: true,
            activation_state: ident.activation_state || '',
            graduation_level: rec.graduation_level || '',
            scope: ori.scope,
            trigger_side: ori.trigger_side || 'NONE',
            affected_sides: ori.affected_sides || 'NONE',
            dominant_team: ori.dominant_team || null,
            target_team: ori.target_team || null,
            mechanism_tag: rec.mechanism_tag || '',
            families,
            distinct_family_domains: Array.isArray(rec.distinct_family_domains) ? rec.distinct_family_domains : [],
            dependency_guards: Array.isArray(rec.dependency_guards) ? rec.dependency_guards : [],
          });
          activeSignalsTotal += 1;
        }

        const ledgerEntry = ledgerByMatchId.get(m.match_id) || null;
        const cms = m.cross_market_signature && typeof m.cross_market_signature === 'object' ? m.cross_market_signature : {};
        const cmsDom = cms.dominant_sides && typeof cms.dominant_sides === 'object' ? cms.dominant_sides : {};
        const mirror = m.analyst_quick_view?.mirror_by_family && typeof m.analyst_quick_view.mirror_by_family === 'object'
          ? m.analyst_quick_view.mirror_by_family
          : {};
        const coex = Array.isArray(m.analyst_quick_view?.coexisting_global_regimes)
          ? m.analyst_quick_view.coexisting_global_regimes
          : [];
        const normSide = (v) => (v === 'HOME' || v === 'AWAY' || v === 'TIE' ? v : null);
        const hasOpen = coex.includes('OPEN_OPENNESS_ENVIRONMENT');
        const hasClosed = coex.includes('CLOSED_OPENNESS_ENVIRONMENT');
        const opennessEnvironment = hasOpen && !hasClosed ? 'OPEN' : hasClosed && !hasOpen ? 'CLOSED' : null;
        const contextSummary = {
          domination_pattern:
            cms.domination_pattern === 'HOMOGENEOUS' || cms.domination_pattern === 'CROSSED'
              ? cms.domination_pattern
              : null,
          dominant_sides: {
            SHOTS: normSide(cmsDom.SHOTS ?? mirror.SHOTS?.dominant_contextual_side),
            SOT: normSide(mirror.SOT?.dominant_contextual_side),
            CORNERS: normSide(cmsDom.CORNERS ?? mirror.CORNERS?.dominant_contextual_side),
            THROWS: normSide(cmsDom.THROWS ?? mirror.THROWS?.dominant_contextual_side),
          },
          openness_environment: opennessEnvironment,
        };

        matchesOut[m.match_id] = {
          league: m.league || entry.league,
          league_path: entry.path,
          capture_category: ledgerEntry?.ss3g_capture_category || null,
          upstream_pit_status: m.capture_timing?.upstream_pit_status || null,
          native_super_signals_parity: nativeParity,
          active_signals: activeSignals,
          context_summary: contextSummary,
        };
      }
    }

    return {
      schema_version: SIE_SUMMARY_SCHEMA,
      ...SIE_REQUIRED_MARKERS,
      run_id: index.run_id,
      matrix_sha256: index.matrix_sha256,
      ss3g_schema_version: index.schema_version,
      signal_engine_version: index.signal_engine_version,
      diagnostic_id: index.diagnostic_id,
      capture_ledger_path: execMeta.capture_ledger_path,
      capture_ledger_sha256: ledgerSha,
      ss3g_sealed_at_utc: execMeta.ss3g_sealed_at_utc || null,
      invocation_mode: execMeta.invocation_mode || null,
      matches_total: Object.keys(matchesOut).length,
      active_signals_total: activeSignalsTotal,
      matches: matchesOut,
    };
  } catch (err) {
    console.warn(`[WEB-020] SIE signals summary excluded (fail-open to native V9): ${err.message}`);
    return null;
  }
}

export default defineConfig({
  plugins: [
    react(),
    (() => {
      let isBuild = false;
      const baseDir = path.resolve(__dirname, 'public/data/titanium_v2');
      let devCacheSignature = null;
      let devCachedBody = null;

      const getSourceSignature = () => {
        const ss3gDir = path.join(baseDir, 'super_signals_ss3g');
        const indexPath = path.join(ss3gDir, 'index.json');
        if (!fs.existsSync(indexPath)) return 'ABSENT';
        try {
          const parts = [];
          const record = (label, p) => {
            if (!fs.existsSync(p)) {
              parts.push(`${label}:MISSING`);
              return;
            }
            const st = fs.statSync(p);
            parts.push(`${label}:${st.mtimeMs}:${st.size}`);
          };
          record('index.json', indexPath);
          record('execution_capture_ledger.json', path.join(ss3gDir, 'execution_capture_ledger.json'));
          const leaguesDir = path.join(ss3gDir, 'leagues');
          if (fs.existsSync(leaguesDir)) {
            for (const f of fs.readdirSync(leaguesDir).filter(n => n.endsWith('.json')).sort()) {
              record(`leagues/${f}`, path.join(leaguesDir, f));
            }
          } else {
            parts.push('leagues:MISSING');
          }
          const indexBytes = fs.readFileSync(indexPath);
          parts.push(`indexSha:${sha256Hex(indexBytes)}`);
          return parts.join('|');
        } catch {
          return 'ERROR';
        }
      };

      return {
        name: 'titanium-manifest',
        configResolved(config) {
          isBuild = config.command === 'build';
        },
        resolveId(id) {
          if (id === 'virtual:titanium-manifest') {
            return '\0virtual:titanium-manifest';
          }
        },
        load(id) {
          if (id === '\0virtual:titanium-manifest') {
            const manifest = scanTitaniumV2();
            const sieSummary = buildSieSignalsSummaryFromDisk(baseDir);
            manifest.sieSignalsSummary = sieSummary
              ? {
                  available: true,
                  url: `/${SIE_SUMMARY_FILENAME}`,
                  schema_version: sieSummary.schema_version,
                  run_id: sieSummary.run_id,
                  matrix_sha256: sieSummary.matrix_sha256,
                  diagnostic_id: sieSummary.diagnostic_id,
                  capture_ledger_sha256: sieSummary.capture_ledger_sha256,
                }
              : null;
            manifest.teamPlayerIntelligenceAttestation = verifyTpiAttestationOnDisk(manifest, baseDir, { strict: isBuild });
            return `export default ${JSON.stringify(manifest)};`;
          }
        },
        configureServer(server) {
          server.middlewares.use(`/${SIE_SUMMARY_FILENAME}`, (req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') return next();
            const sig = getSourceSignature();
            if (sig !== devCacheSignature) {
              devCacheSignature = sig;
              const summary = sig === 'ABSENT' || sig === 'ERROR'
                ? null
                : buildSieSignalsSummaryFromDisk(baseDir);
              devCachedBody = summary ? JSON.stringify(summary) : null;
            }
            if (!devCachedBody) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ available: false }));
              return;
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(req.method === 'HEAD' ? undefined : devCachedBody);
          });
        },
        generateBundle() {
          if (!isBuild) return;
          const summary = buildSieSignalsSummaryFromDisk(baseDir);
          if (!summary) return;
          this.emitFile({
            type: 'asset',
            fileName: SIE_SUMMARY_FILENAME,
            source: JSON.stringify(summary),
          });
        },
      };
    })()
  ],
})
