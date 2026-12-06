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

export default defineConfig({
  plugins: [
    react(),
    (() => {
      let isBuild = false;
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
            const baseDir = path.resolve(__dirname, 'public/data/titanium_v2');
            const manifest = scanTitaniumV2();
            manifest.teamPlayerIntelligenceAttestation = verifyTpiAttestationOnDisk(manifest, baseDir, { strict: isBuild });
            return `export default ${JSON.stringify(manifest)};`;
          }
        }
      };
    })()
  ],
})
