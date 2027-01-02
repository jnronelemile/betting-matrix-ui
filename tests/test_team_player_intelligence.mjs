import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { loadTitaniumV2Session, matchTeamNames } from '../src/utils/titaniumLoader.js';
import {
  CANONICAL_LEAGUES,
  resolveLeagueSpec,
  loadTeamPlayerIntelligence,
  loadTeamPlayerIntelligenceBatch,
  evaluateTeamAlertState,
  getActiveTeamAlert,
  verifyFileAttestation,
  analysisCurrent,
  topRankings,
  createRequestGate
} from '../src/utils/teamPlayerIntelligenceLoader.js';
import { INITIAL_FILTERS_STATE, filterMatches } from '../src/utils/filterPredicates.js';
import { buildMatchAlertsSnapshot, deriveFilterAvailability } from '../src/hooks/useTeamPlayerIntelligenceSession.js';

const sha256 = raw => createHash('sha256').update(raw).digest('hex');

function buildSyntheticTestBundle({
  schemaVersion = '1.2.0',
  storage = 'batch',
  runId = null,
  league = CANONICAL_LEAGUES[0],
  kickoffUtc = '2026-12-10T19:00:00Z',
  generatedAt = '2026-12-10T10:00:00Z',
  validUntil = '2026-12-10T18:00:00Z',
  homeCoverage = 'reported',
  awayCoverage = 'reported',
  analyses = null
} = {}) {
  const batchObj = {
    [league.aliases[0]]: [
      {
        fotmob_match_id: '900001',
        home: 'Home FC',
        away: 'Away FC',
        kickoff_utc: kickoffUtc
      }
    ]
  };
  const batchBytes = Buffer.from(JSON.stringify(batchObj), 'utf8');
  const batchHash = sha256(batchBytes);
  const homeObs = '101:1001';
  const awayObs = '102:2001';

  const fixture = {
    match_id: '900001',
    canonical_match_id: null,
    league_id: league.leagueId,
    kickoff_utc: kickoffUtc,
    season: '2026/2027',
    status: 'collected',
    collected_at: '2026-12-10T09:00:00Z',
    teams: [
      {
        team_id: '101',
        name: 'Home FC',
        coverage: homeCoverage,
        players: [
          {
            observation_id: homeObs,
            player_id: '1001',
            name: 'Alpha Striker',
            team_id: '101',
            position: 'Attacker',
            role: 'Starter',
            availability: 'injured',
            reason: 'Hamstring',
            confirmation: 'official_confirmed',
            suspension_applicability: 'not_applicable',
            unavailable_since: '2026-12-08T10:00:00Z',
            expected_return: null,
            first_observed_at: '2026-12-08T10:00:00Z',
            last_verified_at: '2026-12-10T09:00:00Z',
            change: 'new',
            continuity: 'first_observation',
            statistics: {
              status: 'available',
              league_id: league.leagueId,
              provider_league_id: league.providerLeagueId,
              season: '2026/2027',
              season_scope: 'current',
              fixture_season: '2026/2027',
              team_scope: 'unverified',
              matches: 10,
              starts: 9,
              minutes: 810,
              goals: 6,
              assists: 2,
              chances_created: 14,
              last_club_appearance_at: '2026-12-06T15:00:00Z',
              evidence: {
                source: 'fotmob',
                url: 'https://www.fotmob.com/players/1001',
                collected_at: '2026-12-10T09:00:00Z'
              },
              missing: []
            },
            evidence: [
              {
                source: 'official',
                url: 'https://club.example/news/1001',
                collected_at: '2026-12-10T09:00:00Z'
              }
            ],
            missing: []
          }
        ],
        missing: []
      },
      {
        team_id: '102',
        name: 'Away FC',
        coverage: awayCoverage,
        players: [
          {
            observation_id: awayObs,
            player_id: '2001',
            name: 'Beta Keeper',
            team_id: '102',
            position: 'Keeper',
            role: 'First Keeper',
            availability: 'doubtful',
            reason: 'Illness',
            confirmation: 'provider_reported',
            suspension_applicability: 'not_applicable',
            unavailable_since: null,
            expected_return: null,
            first_observed_at: '2026-12-10T09:00:00Z',
            last_verified_at: '2026-12-10T09:00:00Z',
            change: 'new',
            continuity: 'first_observation',
            statistics: {
              status: 'partial',
              league_id: league.leagueId,
              provider_league_id: league.providerLeagueId,
              season: '2026/2027',
              season_scope: 'current',
              fixture_season: '2026/2027',
              team_scope: 'unverified',
              matches: 8,
              starts: 8,
              minutes: 720,
              last_club_appearance_at: '2026-12-06T15:00:00Z',
              evidence: {
                source: 'fotmob',
                url: 'https://www.fotmob.com/players/2001',
                collected_at: '2026-12-10T09:00:00Z'
              },
              missing: []
            },
            evidence: [
              {
                source: 'fotmob',
                url: 'https://www.fotmob.com/matches/900001',
                collected_at: '2026-12-10T09:00:00Z'
              }
            ],
            missing: []
          }
        ],
        missing: []
      }
    ],
    evidence: {
      source: 'fotmob',
      url: 'https://www.fotmob.com/matches/900001',
      collected_at: '2026-12-10T09:00:00Z'
    },
    errors: []
  };

  const defaultSupplementsHome = [
    {
      claim_id: 'c_sec',
      observation_ids: [homeObs],
      claim: 'Attaquant axial.',
      classification: 'official_confirmed',
      evidence: [{ source: 'official', url: 'https://club.example/squad', collected_at: '2026-12-10T09:30:00Z' }]
    },
    {
      claim_id: 'c_role',
      observation_ids: [homeObs],
      claim: 'Titulaire majeur.',
      classification: 'official_confirmed',
      evidence: [{ source: 'official', url: 'https://club.example/role', collected_at: '2026-12-10T09:30:00Z' }]
    },
    {
      claim_id: 'c_maj',
      observation_ids: [homeObs],
      claim: 'Meilleur buteur du club.',
      classification: 'journalistic_report',
      assertion_author: 'Journal Sport',
      evidence: [{ source: 'journalistic', url: 'https://press.example/top', collected_at: '2026-12-10T09:30:00Z' }]
    },
    {
      claim_id: 'c_tmp',
      observation_ids: [homeObs],
      claim: 'Blessure subie le 8 décembre.',
      classification: 'official_confirmed',
      evidence: [{ source: 'official', url: 'https://club.example/news/1001', collected_at: '2026-12-10T09:30:00Z' }]
    },
    {
      claim_id: 'c_interp',
      observation_ids: [homeObs],
      claim: 'Impact tactique possible sur les transitions.',
      classification: 'interpretation',
      evidence: [{ source: 'fotmob', url: 'https://www.fotmob.com/matches/900001', collected_at: '2026-12-10T09:30:00Z' }]
    }
  ];

  const defaultAnalyses =
    analyses !== null
      ? analyses
      : schemaVersion === '1.0.0'
        ? undefined
        : schemaVersion === '1.1.0'
          ? [
              {
                match_id: '900001',
                team_id: '101',
                input_hash: 'a'.repeat(64),
                status: 'current',
                temporal_scope: 'prematch',
                generated_at: generatedAt,
                valid_until: validUntil,
                text: 'Home FC signale Alpha Striker blessé (810 minutes).',
                observation_ids: [homeObs],
                supplements: defaultSupplementsHome,
                rankings: [
                  {
                    match_id: '900001',
                    team_id: '101',
                    observation_id: homeObs,
                    metric: 'goals',
                    rank: 2,
                    value: { value: 6 },
                    substat: null,
                    depth: 10,
                    scope: 'partial',
                    tied_observed: false,
                    season: '2026/2027',
                    provider_league_id: league.providerLeagueId,
                    collected_at: '2026-12-10T09:30:00Z',
                    url: 'https://www.fotmob.com/leagues/47/stats'
                  }
                ],
                error: null
              }
            ]
          : [
              {
                match_id: '900001',
                team_id: '101',
                input_hash: 'a'.repeat(64),
                status: 'current',
                temporal_scope: 'prematch',
                generated_at: generatedAt,
                valid_until: validUntil,
                text: '',
                observation_ids: [homeObs],
                supplements: defaultSupplementsHome,
                error: null,
                structured: {
                  task_id: 'DATA-005',
                  rules_version: 'data_005_v1',
                  synthesis: {
                    main_information: {
                      text: 'Alpha Striker forfait pour blessure récente.',
                      observation_ids: [homeObs],
                      claim_ids: ['c_tmp'],
                      classification: 'fact'
                    },
                    findings: [
                      {
                        text: 'Titulaire régulier du secteur offensif.',
                        observation_ids: [homeObs],
                        claim_ids: ['c_role', 'c_sec'],
                        classification: 'fact'
                      }
                    ],
                    sectors: ['attack'],
                    interpretation: {
                      text: 'Perturbation offensive probable.',
                      observation_ids: [homeObs],
                      claim_ids: ['c_interp'],
                      classification: 'interpretation'
                    },
                    uncertainties: []
                  },
                  player_significance: [
                    {
                      observation_id: homeObs,
                      level: 'major',
                      sector: 'attack',
                      sector_claim_ids: ['c_sec'],
                      role_claim_ids: ['c_role'],
                      participation: [],
                      participation_claim_ids: [],
                      major_claim_ids: ['c_maj'],
                      major_metrics: [],
                      disruption_state: 'new',
                      event_at: '2026-12-08T10:00:00Z',
                      prior_available_at: null,
                      temporal_claim_ids: ['c_tmp'],
                      current_absence_claim_ids: [],
                      availability_observed_at: '2026-12-10T09:00:00Z',
                      suspension_applicability_claim_ids: [],
                      relevance_claim_ids: [],
                      collective_disruption_claim_ids: []
                    }
                  ],
                  availability_assessment: {
                    result: 'alert',
                    disruption_state: 'new',
                    reasons: [],
                    alert: {
                      alert_id: 'f'.repeat(64),
                      level: 'high',
                      rule_ids: ['new_major'],
                      justification: ["Nouvelle indisponibilité d'un joueur majeur documenté."],
                      observation_ids: [homeObs],
                      claim_ids: ['c_maj', 'c_role', 'c_sec', 'c_tmp'],
                      sectors: ['attack']
                    }
                  }
                }
              },
              {
                match_id: '900001',
                team_id: '102',
                input_hash: 'b'.repeat(64),
                status: 'current',
                temporal_scope: 'prematch',
                generated_at: generatedAt,
                valid_until: validUntil,
                text: 'Away FC : Beta Keeper incertain (720 minutes).',
                observation_ids: [awayObs],
                supplements: [],
                error: null
              }
            ];

  const tpiObj = {
    schema_version: schemaVersion,
    task_id: 'DATA-004',
    run_id: storage === 'run' ? runId : null,
    storage,
    ...(storage === 'batch' ? { batch_id: `synthetic_batch_${batchHash}` } : {}),
    batch_sha256: batchHash,
    batch_path: 'synthetic.json',
    league_id: league.leagueId,
    provider_league_id: league.providerLeagueId,
    league_slug: league.slug,
    mode: 'collect',
    generated_at: generatedAt,
    fixtures: [fixture]
  };
  if (defaultAnalyses !== undefined) tpiObj.analyses = defaultAnalyses;

  const tpiPath = `/data/titanium_v2/team_player_intelligence/team_player_intelligence_${league.slug}.json`;
  const match = {
    League: league.aliases[0],
    fotmob_match_id: '900001',
    shortHome: 'Home FC',
    shortAway: 'Away FC',
    kickoff_utc: kickoffUtc,
    team_player_batch_file: 'synthetic_batch.json',
    ...(runId ? { run_id: runId, session_id: runId } : {})
  };

  return { batchObj, batchBytes, batchHash, tpiObj, tpiPath, match };
}

function makeAttestationForTpi(tpiPath, tpiObj, batchHash) {
  const tpiBytes = Buffer.from(JSON.stringify(tpiObj), 'utf8');
  return {
    tpiBytes,
    attestation: {
      schema_version: 'tpi_attestation_v1',
      generated_at: '2026-12-10T10:00:00Z',
      validator: { name: 'synthetic_test', script_sha256: '0'.repeat(64) },
      batch_file: 'synthetic_batch.json',
      batch_sha256: batchHash,
      files: {
        [tpiPath]: {
          file_sha256: sha256(tpiBytes),
          bytes_length: tpiBytes.byteLength,
          schema_version: tpiObj.schema_version,
          storage: tpiObj.storage,
          batch_sha256: tpiObj.batch_sha256,
          league_id: tpiObj.league_id,
          provider_league_id: tpiObj.provider_league_id,
          league_slug: tpiObj.league_slug
        }
      }
    }
  };
}

function makeFetchFromBundle(batchBytes, tpiPath, tpiBytes, counter = null) {
  return async (url, opts) => {
    if (counter) counter.calls++;
    assert.equal(opts?.cache, 'no-store');
    if (url.includes('/matches/')) {
      return {
        ok: true,
        arrayBuffer: async () => batchBytes.buffer.slice(batchBytes.byteOffset, batchBytes.byteOffset + batchBytes.byteLength),
        json: async () => JSON.parse(batchBytes.toString('utf8'))
      };
    }
    if (url === tpiPath) {
      return {
        ok: true,
        arrayBuffer: async () => tpiBytes.buffer.slice(tpiBytes.byteOffset, tpiBytes.byteOffset + tpiBytes.byteLength),
        json: async () => JSON.parse(tpiBytes.toString('utf8'))
      };
    }
    return { ok: false, status: 404 };
  };
}

// ============================================================================
// SECTION 1: PERMANENT CONTRACTUAL TESTS (100% SYNTHETIC & DETERMINISTIC)
// ============================================================================

// 1.1 All 29 canonical leagues resolve deterministically; unknown leagues return null.
assert.equal(CANONICAL_LEAGUES.length, 29);
for (const spec of CANONICAL_LEAGUES) {
  assert.equal(resolveLeagueSpec(spec.slug)?.slug, spec.slug);
  assert.equal(resolveLeagueSpec(spec.code)?.slug, spec.slug);
  for (const alias of spec.aliases) {
    assert.equal(resolveLeagueSpec(alias)?.slug, spec.slug, `alias failed: ${alias}`);
  }
}
for (const [input, expectedSlug] of [
  ['2.Bundesliga', 'bundesliga_2'],
  ['SüperLig', 'tur1'],
  ['SuperLeagueGreece', 'gre1'],
  ['MajorLeagueSoccer', 'mls'],
  ['KLeague1', 'k_league_1'],
  ['J1League', 'j1_league'],
  ['SaudiProLeague', 'saudi_pro_league'],
  ['ScottishPremiership', 'premiership']
]) {
  assert.equal(resolveLeagueSpec(input)?.slug, expectedSlug);
}
assert.equal(resolveLeagueSpec('Unknown Fantasy League'), null);

// 1.2 Verified B3 aliases match without introducing reserve/distinct-club collisions.
for (const [a, b] of [
  ['Bayern Munich', 'Bayern München'],
  ['SC Paderborn 07', 'Paderborn'],
  ['TSG Hoffenheim', 'Hoffenheim'],
  ['FSV Mainz 05', 'Mainz 05'],
  ['LR Vicenza', 'Vicenza'],
  ['Volos NFC', 'NFC Volos']
]) {
  assert.equal(matchTeamNames(a, b), true, `expected alias match: ${a} vs ${b}`);
}
for (const [a, b] of [
  ['Bayern Munich II', 'Bayern München'],
  ['FSV Mainz 05 II', 'Mainz 05'],
  ['SC Paderborn 07 II', 'Paderborn'],
  ['Bayern Munich', 'Borussia Dortmund'],
  ['PAOK Thessaloniki', 'NFC Volos']
]) {
  assert.equal(matchTeamNames(a, b), false, `unexpected collision: ${a} vs ${b}`);
}

// 1.3 Multiversion compatibility: 1.0.0 (run & preparatory), 1.1.0 (batch), 1.2.0 (mixed structured + V1 text).
{
  // 1.0.0 run
  const b100Run = buildSyntheticTestBundle({ schemaVersion: '1.0.0', storage: 'run', runId: 'Run_Week-01___2026-12-01_10h00m00s' });
  const a100Run = makeAttestationForTpi(b100Run.tpiPath, b100Run.tpiObj, b100Run.batchHash);
  const res100Run = await loadTeamPlayerIntelligence(b100Run.match, {
    manifest: { teamPlayerIntelligence: [b100Run.tpiPath], teamPlayerIntelligenceAttestation: a100Run.attestation },
    fetchFn: makeFetchFromBundle(b100Run.batchBytes, b100Run.tpiPath, a100Run.tpiBytes),
    crypto: webcrypto
  });
  assert.equal(res100Run.status, 'matched');
  assert.equal(res100Run.schemaVersion, '1.0.0');
  assert.equal(res100Run.storage, 'run');

  // 1.0.0 preparatory
  const b100Prep = buildSyntheticTestBundle({ schemaVersion: '1.0.0', storage: 'preparatory' });
  const a100Prep = makeAttestationForTpi(b100Prep.tpiPath, b100Prep.tpiObj, b100Prep.batchHash);
  const res100Prep = await loadTeamPlayerIntelligence(b100Prep.match, {
    manifest: { teamPlayerIntelligence: [b100Prep.tpiPath], teamPlayerIntelligenceAttestation: a100Prep.attestation },
    fetchFn: makeFetchFromBundle(b100Prep.batchBytes, b100Prep.tpiPath, a100Prep.tpiBytes),
    crypto: webcrypto
  });
  assert.equal(res100Prep.status, 'matched');

  // 1.1.0 batch
  const b110 = buildSyntheticTestBundle({ schemaVersion: '1.1.0', storage: 'batch' });
  const a110 = makeAttestationForTpi(b110.tpiPath, b110.tpiObj, b110.batchHash);
  const res110 = await loadTeamPlayerIntelligence(b110.match, {
    manifest: { teamPlayerIntelligence: [b110.tpiPath], teamPlayerIntelligenceAttestation: a110.attestation },
    fetchFn: makeFetchFromBundle(b110.batchBytes, b110.tpiPath, a110.tpiBytes),
    crypto: webcrypto
  });
  assert.equal(res110.status, 'matched');
  assert.ok(res110.analyses[0].text.includes('Alpha Striker'));
  assert.equal(res110.analyses[1], null);

  // 1.2.0 mixed (home structured + away V1 text)
  const b120 = buildSyntheticTestBundle({ schemaVersion: '1.2.0', storage: 'batch' });
  const a120 = makeAttestationForTpi(b120.tpiPath, b120.tpiObj, b120.batchHash);
  const res120 = await loadTeamPlayerIntelligence(b120.match, {
    manifest: { teamPlayerIntelligence: [b120.tpiPath], teamPlayerIntelligenceAttestation: a120.attestation },
    fetchFn: makeFetchFromBundle(b120.batchBytes, b120.tpiPath, a120.tpiBytes),
    crypto: webcrypto
  });
  assert.equal(res120.status, 'matched');
  assert.equal(res120.schemaVersion, '1.2.0');
  // Manifest attestation is no longer consumed; without explicit options.attestation status is honestly not_provided
  assert.equal(res120.attestation.status, 'not_provided');
  assert.equal(res120.attestation.verified, false);
  assert.equal(res120.analyses[0].structured.availability_assessment.alert.level, 'high');
  assert.ok(res120.analyses[1].text.includes('Away FC'));
}

// 1.4 Contractual rejections (malformed 1.2.0, bad references, naive timestamps, bad run_id/hash).
{
  const rejectCases = [
    [
      'structured_in_1_1_0',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.schema_version = '1.1.0';
        return b;
      }
    ],
    [
      'structured_with_non_empty_text',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].text = 'Duplicated prose';
        return b;
      }
    ],
    [
      'foreign_observation_id_in_synthesis',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].structured.synthesis.main_information.observation_ids = ['foreign:1'];
        return b;
      }
    ],
    [
      'foreign_claim_id_in_significance',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].structured.player_significance[0].role_claim_ids = ['missing_claim'];
        return b;
      }
    ],
    [
      'interpretation_claim_used_for_fact',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].structured.synthesis.findings[0].claim_ids = ['c_interp'];
        return b;
      }
    ],
    [
      'alert_result_without_alert_object',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].structured.availability_assessment.alert = null;
        return b;
      }
    ],
    [
      'no_alert_result_with_alert_object',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].structured.availability_assessment.result = 'no_alert';
        return b;
      }
    ],
    [
      'naive_timestamp',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.analyses[0].generated_at = '2026-12-10T10:00:00';
        return b;
      }
    ],
    [
      'ranking_wrong_season',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.1.0' });
        b.tpiObj.analyses[0].rankings[0].season = '1999/2000';
        return b;
      }
    ],
    [
      'batch_sha_mismatch',
      () => {
        const b = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
        b.tpiObj.batch_sha256 = '0'.repeat(64);
        return b;
      }
    ],
    [
      'run_id_mismatch',
      () => {
        const b = buildSyntheticTestBundle({
          schemaVersion: '1.0.0',
          storage: 'run',
          runId: 'Run_Week-01___2026-12-01_10h00m00s'
        });
        b.match.run_id = 'Run_Other___2026-12-02_10h00m00s';
        b.match.session_id = b.match.run_id;
        return b;
      }
    ]
  ];
  for (const [label, make] of rejectCases) {
    const b = make();
    const { tpiBytes, attestation } = makeAttestationForTpi(b.tpiPath, b.tpiObj, b.batchHash);
    const res = await loadTeamPlayerIntelligence(b.match, {
      manifest: { teamPlayerIntelligence: [b.tpiPath], teamPlayerIntelligenceAttestation: attestation },
      fetchFn: makeFetchFromBundle(b.batchBytes, b.tpiPath, tpiBytes),
      crypto: webcrypto
    });
    assert.equal(res.status, 'invalid', `expected invalid for ${label}`);
  }
}

// 1.5 Attestation independence (missing/obsolete non-blocking), applicable mismatch fail-closed,
// exact parity with/without attestation, & strict temporal boundaries (valid_until and kickoff exclusive).
{
  const b = buildSyntheticTestBundle({
    schemaVersion: '1.2.0',
    kickoffUtc: '2026-12-10T19:00:00Z',
    generatedAt: '2026-12-10T10:00:00Z',
    validUntil: '2026-12-10T18:00:00Z'
  });
  const { tpiBytes, attestation } = makeAttestationForTpi(b.tpiPath, b.tpiObj, b.batchHash);
  const analysis = b.tpiObj.analyses[0];
  const fixture = b.tpiObj.fixtures[0];
  const gen = Date.parse(analysis.generated_at);
  const exp = Date.parse(analysis.valid_until);
  const ko = Date.parse(fixture.kickoff_utc);

  // Missing attestation -> not_provided (verified=false, never fabricated true, NON-blocking)
  const missingStatus = verifyFileAttestation({
    path: b.tpiPath,
    fileSha256: sha256(tpiBytes),
    bytesLength: tpiBytes.byteLength,
    data: b.tpiObj,
    attestation: null
  });
  assert.equal(missingStatus.verified, false);
  assert.equal(missingStatus.status, 'not_provided');
  assert.equal(missingStatus.applicable, false);
  assert.equal(missingStatus.reason, null);

  // Direct load without attestation succeeds and exposes native alert
  const noAttLoad = await loadTeamPlayerIntelligence(b.match, {
    manifest: { teamPlayerIntelligence: [b.tpiPath] },
    fetchFn: makeFetchFromBundle(b.batchBytes, b.tpiPath, tpiBytes),
    crypto: webcrypto
  });
  assert.equal(noAttLoad.status, 'matched');
  assert.equal(noAttLoad.attestation.status, 'not_provided');
  assert.equal(noAttLoad.attestation.verified, false);
  assert.equal(evaluateTeamAlertState(analysis, fixture, gen + 1000).state, 'active_alert');
  assert.equal(getActiveTeamAlert(analysis, fixture, gen + 1000)?.level, 'high');

  // Obsolete attestation from another batch -> obsolete (NON-blocking)
  const obsoleteAtt = {
    ...attestation,
    batch_sha256: 'c'.repeat(64),
    files: {
      [b.tpiPath]: { ...attestation.files[b.tpiPath], batch_sha256: 'c'.repeat(64), file_sha256: 'e'.repeat(64) }
    }
  };
  const obsoleteStatus = verifyFileAttestation({
    path: b.tpiPath,
    fileSha256: sha256(tpiBytes),
    bytesLength: tpiBytes.byteLength,
    data: b.tpiObj,
    attestation: obsoleteAtt
  });
  assert.equal(obsoleteStatus.verified, false);
  assert.equal(obsoleteStatus.status, 'obsolete');
  assert.equal(obsoleteStatus.applicable, false);
  assert.equal(evaluateTeamAlertState(analysis, fixture, gen + 1000, { attestation: obsoleteStatus }).state, 'active_alert');

  // Partial/entry-missing attestation without mismatch -> not_provided (NON-blocking)
  const entryMissingStatus = verifyFileAttestation({
    path: b.tpiPath,
    fileSha256: sha256(tpiBytes),
    bytesLength: tpiBytes.byteLength,
    data: b.tpiObj,
    attestation: { ...attestation, files: {} }
  });
  assert.equal(entryMissingStatus.status, 'not_provided');
  assert.equal(entryMissingStatus.verified, false);
  assert.equal(evaluateTeamAlertState(analysis, fixture, gen + 1000, { attestation: entryMissingStatus }).state, 'active_alert');

  // Applicable attestation (same batch) with divergent hash or metadata -> integrity_error (fail-closed)
  for (const badAtt of [
    {
      ...attestation,
      files: {
        [b.tpiPath]: { ...attestation.files[b.tpiPath], file_sha256: 'e'.repeat(64) }
      }
    },
    {
      ...attestation,
      files: {
        [b.tpiPath]: { ...attestation.files[b.tpiPath], league_id: 999 }
      }
    }
  ]) {
    const status = verifyFileAttestation({
      path: b.tpiPath,
      fileSha256: sha256(tpiBytes),
      bytesLength: tpiBytes.byteLength,
      data: b.tpiObj,
      attestation: badAtt
    });
    assert.equal(status.verified, false);
    assert.equal(status.status, 'integrity_error');
    assert.equal(status.applicable, true);
    const evalState = evaluateTeamAlertState(analysis, fixture, gen + 1000, { attestation: status });
    assert.equal(evalState.state, 'integrity_error');
    assert.notEqual(evalState.state, 'no_alert');
    assert.equal(getActiveTeamAlert(analysis, fixture, gen + 1000, { attestation: status }), null);
  }

  // Valid attestation parity vs no attestation across every temporal boundary
  const validStatus = verifyFileAttestation({
    path: b.tpiPath,
    fileSha256: sha256(tpiBytes),
    bytesLength: tpiBytes.byteLength,
    data: b.tpiObj,
    attestation
  });
  assert.equal(validStatus.verified, true);
  for (const ts of [gen - 1, gen, gen + 1000, exp - 1, exp, ko - 1, ko, ko + 1000]) {
    assert.deepEqual(
      evaluateTeamAlertState(analysis, fixture, ts),
      evaluateTeamAlertState(analysis, fixture, ts, { attestation: validStatus }),
      `parity mismatch at ts=${ts}`
    );
  }
  assert.equal(evaluateTeamAlertState(analysis, fixture, gen - 1).state, 'not_yet_valid');
  assert.equal(getActiveTeamAlert(analysis, fixture, gen - 1), null);
  assert.equal(getActiveTeamAlert(analysis, fixture, gen)?.level, 'high');
  assert.equal(getActiveTeamAlert(analysis, fixture, exp - 1)?.level, 'high');
  assert.equal(evaluateTeamAlertState(analysis, fixture, exp).state, 'expired');
  assert.equal(getActiveTeamAlert(analysis, fixture, exp), null);

  // Kickoff boundary when valid_until === kickoff
  const koAnalysis = structuredClone(analysis);
  koAnalysis.valid_until = fixture.kickoff_utc;
  assert.equal(getActiveTeamAlert(koAnalysis, fixture, ko - 1)?.level, 'high');
  assert.equal(evaluateTeamAlertState(koAnalysis, fixture, ko).state, 'expired');
  assert.equal(getActiveTeamAlert(koAnalysis, fixture, ko), null);

  // Stale & retrospective
  assert.equal(
    evaluateTeamAlertState({ ...analysis, status: 'stale' }, fixture, gen + 1000).state,
    'expired'
  );
  assert.equal(
    evaluateTeamAlertState({ ...analysis, temporal_scope: 'retrospective' }, fixture, gen + 1000).state,
    'retrospective'
  );

  // Unknown coverage with independent documented alert still active (no attestation)
  const unknownCovBundle = buildSyntheticTestBundle({
    schemaVersion: '1.2.0',
    homeCoverage: 'unknown'
  });
  const unkBytes = Buffer.from(JSON.stringify(unknownCovBundle.tpiObj), 'utf8');
  const unkRes = await loadTeamPlayerIntelligence(unknownCovBundle.match, {
    manifest: { teamPlayerIntelligence: [unknownCovBundle.tpiPath] },
    fetchFn: makeFetchFromBundle(unknownCovBundle.batchBytes, unknownCovBundle.tpiPath, unkBytes),
    crypto: webcrypto
  });
  assert.equal(unkRes.status, 'matched');
  assert.equal(
    getActiveTeamAlert(unkRes.analyses[0], unkRes.fixture, gen + 1000, { attestation: unkRes.attestation })?.level,
    'high'
  );

  // Multi-league isolation: one invalid league does NOT neutralize another valid league
  const goodBundle = buildSyntheticTestBundle({ schemaVersion: '1.2.0', league: CANONICAL_LEAGUES[0] });
  const badBundle = buildSyntheticTestBundle({ schemaVersion: '1.2.0', league: CANONICAL_LEAGUES[1] });
  badBundle.tpiObj.batch_sha256 = '0'.repeat(64);
  const badMatch = { ...badBundle.match, fotmob_match_id: '900002' };
  const combinedBatchObj = {
    [CANONICAL_LEAGUES[0].aliases[0]]: goodBundle.batchObj[CANONICAL_LEAGUES[0].aliases[0]],
    [CANONICAL_LEAGUES[1].aliases[0]]: [{ ...badBundle.batchObj[CANONICAL_LEAGUES[1].aliases[0]][0], fotmob_match_id: '900002' }]
  };
  const combinedBatchBytes = Buffer.from(JSON.stringify(combinedBatchObj), 'utf8');
  const combinedBatchHash = sha256(combinedBatchBytes);
  goodBundle.tpiObj.batch_sha256 = combinedBatchHash;
  goodBundle.tpiObj.batch_id = `synthetic_batch_${combinedBatchHash}`;
  const goodBytes = Buffer.from(JSON.stringify(goodBundle.tpiObj), 'utf8');
  const badBytes = Buffer.from(JSON.stringify(badBundle.tpiObj), 'utf8');
  const combinedFetch = async url => {
    if (url.includes('/matches/')) {
      return { ok: true, arrayBuffer: async () => combinedBatchBytes.buffer.slice(combinedBatchBytes.byteOffset, combinedBatchBytes.byteOffset + combinedBatchBytes.byteLength) };
    }
    if (url === goodBundle.tpiPath) {
      return { ok: true, arrayBuffer: async () => goodBytes.buffer.slice(goodBytes.byteOffset, goodBytes.byteOffset + goodBytes.byteLength) };
    }
    if (url === badBundle.tpiPath) {
      return { ok: true, arrayBuffer: async () => badBytes.buffer.slice(badBytes.byteOffset, badBytes.byteOffset + badBytes.byteLength) };
    }
    return { ok: false, status: 404 };
  };
  const mixedBatch = await loadTeamPlayerIntelligenceBatch([goodBundle.match, badMatch], {
    manifest: { teamPlayerIntelligence: [goodBundle.tpiPath, badBundle.tpiPath] },
    fetchFn: combinedFetch,
    crypto: webcrypto
  });
  assert.equal(mixedBatch.matches.get(`${goodBundle.match.League}::900001`)?.status, 'matched');
  assert.equal(mixedBatch.matches.get(`${badMatch.League}::900002`)?.status, 'invalid');
  const mixedSnap = buildMatchAlertsSnapshot([goodBundle.match, badMatch], mixedBatch.matches, gen + 1000);
  assert.equal(mixedSnap.matchedCount, 1);
  assert.equal(mixedSnap.invalidCount, 1);
  assert.equal(mixedSnap.activeMatchesCount, 1);
  const mixedAvail = deriveFilterAvailability({
    status: 'ready',
    matchedCount: mixedSnap.matchedCount,
    invalidCount: mixedSnap.invalidCount,
    integrityErrorCount: mixedSnap.integrityErrorCount,
    activeMatchesCount: mixedSnap.activeMatchesCount
  });
  assert.equal(mixedAvail.state, 'partial_integrity_error');
  assert.equal(mixedAvail.ready, true);
}

// 1.6 Synthetic SSR non-regression for existing TeamPlayerIntelligence.jsx + request gate + MatchDashboard separation.
{
  const gate = createRequestGate();
  const old = gate.begin();
  const next = gate.begin();
  assert.equal(old(), false);
  assert.equal(next(), true);
  gate.cancel();
  assert.equal(next(), false);

  const b110 = buildSyntheticTestBundle({ schemaVersion: '1.1.0' });
  const fixture = b110.tpiObj.fixtures[0];
  const analysis = b110.tpiObj.analyses[0];
  const team = fixture.teams[0];
  const expiry = Date.parse(analysis.valid_until);
  assert.equal(analysisCurrent(analysis, expiry - 1, fixture), true);
  assert.equal(analysisCurrent(analysis, expiry, fixture), false);
  assert.equal(analysisCurrent(analysis, Date.parse(fixture.kickoff_utc), fixture), false);
  assert.equal(topRankings(team, analysis).length, 1);
  assert.equal(topRankings(team, { rankings: [{ ...analysis.rankings[0], rank: 6 }] }).length, 0);

  const require = createRequire(import.meta.url);
  const { buildSync } = require('esbuild');
  const { renderToStaticMarkup } = require('react-dom/server');
  const React = require('react');
  const compiled = buildSync({
    entryPoints: ['src/components/dashboard/TeamPlayerIntelligence.jsx'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    external: ['react', 'virtual:titanium-manifest']
  }).outputFiles[0].text;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(require, mod, mod.exports);
  const html = renderToStaticMarkup(
    React.createElement(mod.exports.IntelligenceContent, { fixture, analyses: [analysis, null], now: expiry - 1 })
  );
  assert.ok(html.includes('Alpha Striker'));
  assert.ok(html.includes('Key Insights'));
  const hostile = renderToStaticMarkup(React.createElement(mod.exports.AnalysisText, { text: '<script>alert(1)</script>' }));
  assert.ok(!hostile.includes('<script>'));

  const dashboard = fs.readFileSync('src/components/MatchDashboard.jsx', 'utf8');
  assert.ok(dashboard.includes("id: 'intelligence', label: 'Football', mobileLabel: 'Football'"));
  assert.ok(dashboard.includes("id: 'team_player_intelligence', label: 'Teams', mobileLabel: 'Teams'"));

  // 1.7 Lot 3 SSR: structured synthesis, all 9 analytical states, player prioritization & mixed 1.2.0 + V1
  const { selectStructuredPlayers, IntelligenceContent } = mod.exports;

  // Priority uses native player_significance & active alert rather than minutes
  const prioTeam = {
    team_id: '501',
    name: 'Priority FC',
    coverage: 'reported',
    players: [
      {
        observation_id: '501:p_high_mins',
        name: 'High Minutes Unestablished',
        position: 'Midfielder',
        availability: 'injured',
        reason: 'Calf',
        confirmation: 'provider_reported',
        suspension_applicability: 'not_applicable',
        last_verified_at: '2026-12-10T09:00:00Z',
        statistics: { season_scope: 'current', status: 'available', season: '2026/2027', minutes: 1500, starts: 17 },
        profile_injury: {
          name: 'Calf strain',
          expected_return_text: 'Late December 2026',
          source_updated_at: '2026-12-09T12:00:00Z',
          source_url: 'https://www.fotmob.com/players/1/calf'
        },
        evidence: []
      },
      {
        observation_id: '501:p_important',
        name: 'Important Low Mins',
        position: 'Defender',
        availability: 'injured',
        reason: 'Knee injury',
        confirmation: 'provider_reported',
        suspension_applicability: 'not_applicable',
        last_verified_at: '2026-12-10T09:00:00Z',
        statistics: { season_scope: 'current', status: 'available', season: '2026/2027', minutes: 270, starts: 3 },
        evidence: []
      },
      {
        observation_id: '501:p_major',
        name: 'Major Key Forward',
        position: 'Attacker',
        availability: 'injured',
        reason: 'Ankle',
        confirmation: 'official_confirmed',
        suspension_applicability: 'not_applicable',
        last_verified_at: '2026-12-10T09:00:00Z',
        statistics: { season_scope: 'current', status: 'available', season: '2026/2027', minutes: 450, starts: 5 },
        evidence: []
      }
    ]
  };
  const b120 = buildSyntheticTestBundle({ schemaVersion: '1.2.0' });
  const prioAnalysis = structuredClone(b120.tpiObj.analyses[0]);
  prioAnalysis.team_id = '501';
  prioAnalysis.structured.player_significance = [
    {
      observation_id: '501:p_high_mins',
      level: 'not_established',
      sector: 'midfield',
      disruption_state: 'not_evaluable'
    },
    {
      observation_id: '501:p_important',
      level: 'important',
      sector: 'defence',
      disruption_state: 'persistent',
      participation: [
        { match_id: 'm1', kickoff_utc: '2026-11-20T18:00:00Z', started: true },
        { match_id: 'm2', kickoff_utc: '2026-11-24T18:00:00Z', started: true },
        { match_id: 'm3', kickoff_utc: '2026-11-28T18:00:00Z', started: true },
        { match_id: 'm4', kickoff_utc: '2026-12-02T18:00:00Z', started: false },
        { match_id: 'm5', kickoff_utc: '2026-12-06T18:00:00Z', started: true }
      ]
    },
    {
      observation_id: '501:p_major',
      level: 'major',
      sector: 'attack',
      disruption_state: 'new',
      major_metrics: ['goals', 'xg'],
      confirmed_match_absence: true
    }
  ];
  prioAnalysis.structured.availability_assessment.alert.observation_ids = ['501:p_major'];

  const ranked = selectStructuredPlayers(
    prioTeam,
    prioAnalysis,
    prioAnalysis.structured.availability_assessment.alert
  );
  assert.deepEqual(
    ranked.highlighted.map(x => x.player.observation_id),
    ['501:p_major', '501:p_important']
  );
  assert.deepEqual(
    ranked.secondary.map(x => x.player.observation_id),
    ['501:p_high_mins']
  );

  // Valid structured 1.2.0 + V1 mixed fixture SSR check
  const prioFixture = {
    ...structuredClone(b120.tpiObj.fixtures[0]),
    teams: [prioTeam, structuredClone(fixture.teams[1])]
  };
  prioAnalysis.structured.synthesis = {
    main_information: {
      text: 'Main factual headline for Priority FC.',
      observation_ids: ['501:p_major'],
      claim_ids: ['c1'],
      classification: 'fact'
    },
    findings: [
      {
        text: 'Secondary factual finding.',
        observation_ids: ['501:p_important'],
        claim_ids: ['c2'],
        classification: 'fact'
      }
    ],
    sectors: ['attack', 'defence'],
    interpretation: {
      text: 'Offensive output could drop without Major Key Forward.',
      observation_ids: ['501:p_major'],
      claim_ids: ['c_interp'],
      classification: 'interpretation'
    },
    uncertainties: ['Official lineup release pending before kickoff.']
  };
  const v1AwayAnalysis = {
    ...structuredClone(analysis),
    match_id: prioFixture.match_id,
    team_id: prioFixture.teams[1].team_id
  };
  const verifiedAtt = { verified: true, status: 'verified' };
  const structuredNow = Date.parse(prioAnalysis.generated_at) + 1000;
  const mixedHtml = renderToStaticMarkup(
    React.createElement(IntelligenceContent, {
      fixture: prioFixture,
      analyses: [prioAnalysis, v1AwayAnalysis],
      now: structuredNow,
      attestation: verifiedAtt
    })
  );
  assert.ok(mixedHtml.includes('data-state="active_alert"'));
  assert.ok(mixedHtml.includes('data-alert-level="high"'));
  assert.ok(mixedHtml.includes('Information principale · Fait'));
  assert.ok(mixedHtml.includes('Faits établis'));
  assert.ok(mixedHtml.includes('Secteurs concernés'));
  assert.ok(mixedHtml.includes('Interprétation'));
  assert.ok(mixedHtml.includes('Incertitudes'));
  assert.ok(mixedHtml.includes('Forfait confirmé'));
  assert.ok(mixedHtml.includes('Fenêtre club : 4/5 titularisations'));
  assert.ok(mixedHtml.includes('Profil blessure :'));
  assert.ok(mixedHtml.includes('Calf strain'));
  assert.ok(mixedHtml.includes('Late December 2026'));
  assert.ok(mixedHtml.includes('data-no-swipe="true"'));
  assert.ok(!mixedHtml.includes('Key Insights Priority FC'));
  assert.ok(mixedHtml.includes('Key Insights Away FC'));

  // Empty optional sections hidden when findings/sectors/interpretation/uncertainties are empty
  const minimalStructured = structuredClone(prioAnalysis);
  minimalStructured.structured.synthesis = {
    main_information: {
      text: 'Minimal fact only.',
      observation_ids: [],
      claim_ids: ['c1'],
      classification: 'fact'
    },
    findings: [],
    sectors: [],
    interpretation: null,
    uncertainties: []
  };
  minimalStructured.structured.availability_assessment = {
    result: 'no_alert',
    disruption_state: 'not_evaluable',
    reasons: [],
    alert: null
  };
  const minHtml = renderToStaticMarkup(
    React.createElement(IntelligenceContent, {
      fixture: {
        ...prioFixture,
        teams: [
          { ...prioTeam, coverage: 'reported_empty', players: [] },
          { ...prioFixture.teams[1], players: [] }
        ]
      },
      analyses: [minimalStructured, null],
      now: structuredNow,
      attestation: verifiedAtt
    })
  );
  assert.ok(minHtml.includes('data-state="no_alert"'));
  assert.ok(minHtml.includes('Liste fournisseur explicitement vide'));
  assert.ok(minHtml.includes('absence d’alerte ne certifie pas un effectif au complet'));
  assert.ok(!minHtml.includes('data-synthesis-section="findings"'));
  assert.ok(!minHtml.includes('data-synthesis-section="sectors"'));
  assert.ok(!minHtml.includes('data-synthesis-section="interpretation"'));
  assert.ok(!minHtml.includes('data-synthesis-section="uncertainties"'));
  assert.ok(!minHtml.includes('Texte source intégral'));
  assert.ok(!minHtml.includes('Key Insights'));

  // Remaining analytical states + never show expired/retrospective/integrity_error as active alert
  const renderSingleState = (mutator, { atNow = structuredNow, att = verifiedAtt, coverage = 'reported' } = {}) => {
    const fx = { ...structuredClone(prioFixture), teams: [{ ...prioTeam, coverage }, prioFixture.teams[1]] };
    const an = structuredClone(prioAnalysis);
    mutator(an, fx);
    return renderToStaticMarkup(
      React.createElement(IntelligenceContent, {
        fixture: fx,
        analyses: [an, null],
        now: atNow,
        attestation: att
      })
    );
  };

  const notEvalHtml = renderSingleState(
    an => {
      an.structured.availability_assessment = {
        result: 'not_evaluable',
        disruption_state: 'not_evaluable',
        reasons: ['SQUAD_COVERAGE_UNKNOWN'],
        alert: null
      };
    },
    { coverage: 'unknown' }
  );
  assert.ok(notEvalHtml.includes('data-state="not_evaluable"'));
  assert.ok(notEvalHtml.includes('Couverture de la liste fournisseur inconnue'));
  assert.ok(!notEvalHtml.includes('data-state="active_alert"'));

  const retroHtml = renderSingleState(an => {
    an.temporal_scope = 'retrospective';
  });
  assert.ok(retroHtml.includes('data-state="retrospective"'));
  assert.ok(!retroHtml.includes('data-state="active_alert"'));

  const expiredHtml = renderSingleState(() => {}, { atNow: Date.parse(prioAnalysis.valid_until) });
  assert.ok(expiredHtml.includes('data-state="expired"'));
  assert.ok(!expiredHtml.includes('data-state="active_alert"'));

  const notYetHtml = renderSingleState(() => {}, { atNow: Date.parse(prioAnalysis.generated_at) - 1 });
  assert.ok(notYetHtml.includes('data-state="not_yet_valid"'));
  assert.ok(!notYetHtml.includes('data-state="active_alert"'));

  const integrityHtml = renderSingleState(() => {}, {
    att: { verified: false, status: 'integrity_error', applicable: true, reason: 'ATTESTATION_FILE_HASH_MISMATCH' }
  });
  assert.ok(integrityHtml.includes('data-state="integrity_error"'));
  assert.ok(integrityHtml.includes('ATTESTATION_FILE_HASH_MISMATCH'));
  assert.ok(!integrityHtml.includes('data-state="active_alert"'));
  assert.ok(!integrityHtml.includes('attestation SHA-256'));

  // Missing attestation renders active alert normally (no ATTESTATION_MISSING block)
  const noAttHtml = renderSingleState(() => {}, {
    att: { verified: false, status: 'not_provided', applicable: false, reason: null }
  });
  assert.ok(noAttHtml.includes('data-state="active_alert"'));
  assert.ok(!noAttHtml.includes('data-state="integrity_error"'));
  assert.ok(!noAttHtml.includes('ATTESTATION_MISSING'));

  const pendingHtml = renderSingleState(an => {
    an.status = 'pending';
    an.structured = null;
  });
  assert.ok(pendingHtml.includes('data-state="pending"'));
  assert.ok(!pendingHtml.includes('data-state="active_alert"'));

  const failedHtml = renderSingleState(an => {
    an.status = 'failed';
    an.structured = null;
    an.error = 'UPSTREAM_TIMEOUT';
  });
  assert.ok(failedHtml.includes('data-state="failed"'));
  assert.ok(failedHtml.includes('UPSTREAM_TIMEOUT'));
  assert.ok(!failedHtml.includes('data-state="active_alert"'));

  // Unavailable structured assessment (null analysis already tested above, also missing availability_assessment)
  const missingAssessmentHtml = renderSingleState(an => {
    an.structured.availability_assessment = null;
  });
  assert.ok(missingAssessmentHtml.includes('data-state="unavailable"'));
  assert.ok(!missingAssessmentHtml.includes('data-state="active_alert"'));
}

console.log('SECTION 1 PASS: permanent synthetic contract, multiversion, fail-closed & boundary tests passed');

// ============================================================================
// SECTION 2: DYNAMIC VALIDATION OF PRESENT DATASETS (NO ATTESTATION REQUIRED)
// ============================================================================

const validateOut = execFileSync(
  'python3',
  ['scripts/validate_team_player_intelligence.py', '--validate'],
  { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }
);
assert.ok(validateOut.includes('OK: validated'));

const root = 'public/data/titanium_v2';
const tpiManifestPaths = fs
  .readdirSync(`${root}/team_player_intelligence`)
  .filter(f => /^team_player_intelligence_[a-z0-9_]+\.json$/.test(f))
  .sort()
  .map(f => `/data/titanium_v2/team_player_intelligence/${f}`);

const manifest = {
  predictions: fs.readdirSync(`${root}/predictions`),
  matches: fs.readdirSync(`${root}/matches`),
  seriesRuns: [],
  seriesFlatLeagues: [],
  tickets: {
    assembled: '/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json',
    finals: '/data/titanium_v2/tickets/auxiliary/CHOIX_FINAUX.json'
  },
  teamPlayerIntelligence: tpiManifestPaths
};

let physicalFetches = 0;
const fetchFn = async url => {
  physicalFetches++;
  try {
    const bytes = fs.readFileSync(`public${decodeURIComponent(url)}`);
    return {
      ok: true,
      json: async () => JSON.parse(bytes),
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    };
  } catch {
    return { ok: false, status: 404 };
  }
};

const session = await loadTitaniumV2Session({ manifestOverride: manifest, fetchFn });
assert.ok(session.matches.length > 0);
const seenFotmobIds = new Set();
for (const m of session.matches) {
  assert.ok(m.fotmob_match_id, `missing fotmob_match_id for ${m.League} ${m.Matchup}`);
  assert.ok(!seenFotmobIds.has(String(m.fotmob_match_id)), `duplicate fotmob_match_id ${m.fotmob_match_id}`);
  seenFotmobIds.add(String(m.fotmob_match_id));
}

physicalFetches = 0;
const batchResult = await loadTeamPlayerIntelligenceBatch(session.matches, {
  manifest,
  fetchFn,
  crypto: webcrypto
});
assert.equal(batchResult.fetchCount, 1 + tpiManifestPaths.length);
assert.equal(physicalFetches, 1 + tpiManifestPaths.length);
for (const m of session.matches) {
  const entry = batchResult.matches.get(`${m.League}::${m.fotmob_match_id}`);
  assert.equal(entry?.status, 'matched', `unmatched TPI fixture ${m.League} ${m.Matchup}`);
  assert.equal(entry?.attestation?.status, 'not_provided', `unexpected attestation status for ${m.League}`);
  assert.equal(entry?.attestation?.verified, false);
}

// Parity against Python --report-active-alerts at a common clock on active dataset
const liveClockIso = '2026-12-29T22:00:00Z';
const liveClockMs = Date.parse(liveClockIso);
const livePyReport = JSON.parse(
  execFileSync(
    'python3',
    ['scripts/validate_team_player_intelligence.py', '--report-active-alerts', liveClockIso],
    { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }
  )
);
const liveJsAlerts = [];
for (const m of session.matches) {
  const entry = batchResult.matches.get(`${m.League}::${m.fotmob_match_id}`);
  const leagueSpec = resolveLeagueSpec(m.League);
  for (let idx = 0; idx < entry.fixture.teams.length; idx++) {
    const team = entry.fixture.teams[idx];
    const analysis = entry.analyses[idx];
    const active = getActiveTeamAlert(analysis, entry.fixture, liveClockMs, {
      attestation: entry.attestation
    });
    if (active) {
      liveJsAlerts.push({
        league_slug: leagueSpec.slug,
        match_id: String(entry.fixture.match_id),
        team_id: String(team.team_id),
        alert_id: active.alert_id,
        level: active.level
      });
    }
  }
}
liveJsAlerts.sort((a, b) =>
  `${a.league_slug}:${a.match_id}:${a.team_id}`.localeCompare(`${b.league_slug}:${b.match_id}:${b.team_id}`)
);
const livePyComparable = livePyReport.active_alerts.map(a => ({
  league_slug: a.league_slug,
  match_id: a.match_id,
  team_id: a.team_id,
  alert_id: a.alert_id,
  level: a.level
}));
assert.deepEqual(liveJsAlerts, livePyComparable);

console.log(
  `SECTION 2 PASS: dynamic dataset check passed (${session.matches.length} matches, ${tpiManifestPaths.length} leagues, ${batchResult.fetchCount} fetches, Python/JS alerts=${liveJsAlerts.length})`
);

// 2.2 Isolated sync_data.sh workflow harness (temp git repo + bare remote; never touches real workspace)
{
  const producerWorkspace = path.resolve(
    process.env.TITANIUM_PIPELINE_WORKSPACE || path.resolve('..', 'TITANIUM_PIPELINE_WORKSPACE')
  );
  const sampleTpiFile = fs
    .readdirSync(`${root}/team_player_intelligence`)
    .filter(f => /^team_player_intelligence_[a-z0-9_]+\.json$/.test(f))
    .sort()[0];
  const sampleBatchFile = fs.readdirSync(`${root}/matches`).filter(f => f.endsWith('.json')).sort()[0];
  assert.ok(sampleTpiFile && sampleBatchFile);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'web009-sync-harness-'));
  try {
    const bareDir = path.join(tmpRoot, 'origin.git');
    const repoDir = path.join(tmpRoot, 'repo');
    const binDir = path.join(tmpRoot, 'bin');
    const buildLog = path.join(tmpRoot, 'npm_builds.log');
    fs.mkdirSync(bareDir, { recursive: true });
    fs.mkdirSync(repoDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });

    const git = (args, cwd = repoDir) =>
      execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

    git(['init', '--bare', bareDir], tmpRoot);
    git(['init', '-b', 'main'], repoDir);
    git(['config', 'user.name', 'WEB-009 Harness'], repoDir);
    git(['config', 'user.email', 'web009-harness@example.invalid'], repoDir);
    git(['remote', 'add', 'origin', bareDir], repoDir);

    // Seed baseline files (no TPI yet, only batch + predictions + scripts)
    fs.mkdirSync(path.join(repoDir, 'scripts'), { recursive: true });
    fs.copyFileSync(
      path.resolve('scripts/validate_team_player_intelligence.py'),
      path.join(repoDir, 'scripts/validate_team_player_intelligence.py')
    );
    fs.mkdirSync(path.join(repoDir, '.agents/skills/titanium-data-sync/scripts'), { recursive: true });
    fs.copyFileSync(
      path.resolve('.agents/skills/titanium-data-sync/scripts/sync_data.sh'),
      path.join(repoDir, '.agents/skills/titanium-data-sync/scripts/sync_data.sh')
    );
    fs.mkdirSync(path.join(repoDir, 'public/data/titanium_v2/matches'), { recursive: true });
    fs.copyFileSync(
      path.join(root, 'matches', sampleBatchFile),
      path.join(repoDir, 'public/data/titanium_v2/matches', sampleBatchFile)
    );
    fs.mkdirSync(path.join(repoDir, 'public/data/titanium_v2/predictions'), { recursive: true });
    fs.writeFileSync(
      path.join(repoDir, 'public/data/titanium_v2/predictions/Run_test_2026-12-10.json'),
      JSON.stringify([{ Match_ID: 'seed' }]) + '\n'
    );
    fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'src/out_of_scope_staged.js'), 'export const keep = 1;\n');

    git(['add', '.'], repoDir);
    git(['commit', '-m', 'chore: baseline repo'], repoDir);
    git(['push', '-u', 'origin', 'main'], repoDir);

    // Stub npm recording builds without requiring any external attestation
    const npmStub = `#!/usr/bin/env bash
set -euo pipefail
echo "NPM:$*" >> ${JSON.stringify(buildLog)}
`;
    const npmPath = path.join(binDir, 'npm');
    fs.writeFileSync(npmPath, npmStub, { mode: 0o755 });

    const runSync = (overrideEnv = {}) =>
      spawnSync('bash', ['.agents/skills/titanium-data-sync/scripts/sync_data.sh'], {
        cwd: repoDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${binDir}:${process.env.PATH}`,
          TITANIUM_PIPELINE_WORKSPACE: producerWorkspace,
          PYTHONDONTWRITEBYTECODE: '1',
          ...overrideEnv
        }
      });

    // Stage an out-of-scope file before any sync_data execution
    fs.writeFileSync(path.join(repoDir, 'src/out_of_scope_staged.js'), 'export const keep = 2;\n');
    git(['add', 'src/out_of_scope_staged.js'], repoDir);

    // Case 1: Nominal TPI sync runs direct --validate, does NOT generate/stage attestation, commits ONLY data, preserves staged out-of-scope
    fs.mkdirSync(path.join(repoDir, 'public/data/titanium_v2/team_player_intelligence'), { recursive: true });
    fs.copyFileSync(
      path.join(root, 'team_player_intelligence', sampleTpiFile),
      path.join(repoDir, 'public/data/titanium_v2/team_player_intelligence', sampleTpiFile)
    );
    const res1 = runSync();
    assert.equal(res1.status, 0, `sync Case 1 failed: ${res1.stderr}\n${res1.stdout}`);
    assert.ok(res1.stdout.includes('Validation contractuelle directe TPI'));
    const attFile = path.join(repoDir, 'src/generated/tpiValidationAttestation.json');
    assert.equal(fs.existsSync(attFile), false);
    assert.equal(fs.readFileSync(buildLog, 'utf8').trim().split('\n').length, 1);

    const headFiles1 = git(['show', '--name-only', '--format=', 'HEAD'], repoDir).split('\n').filter(Boolean);
    assert.ok(headFiles1.includes(`public/data/titanium_v2/team_player_intelligence/${sampleTpiFile}`));
    assert.ok(!headFiles1.includes('src/generated/tpiValidationAttestation.json'));
    assert.ok(!headFiles1.includes('src/out_of_scope_staged.js'));

    const cached1 = git(['diff', '--cached', '--name-only'], repoDir).split('\n').filter(Boolean);
    assert.deepEqual(cached1, ['src/out_of_scope_staged.js']);
    assert.equal(git(['rev-parse', 'HEAD'], repoDir), git(['rev-parse', 'main'], bareDir));

    // Case 2: Failing Python validation blocks BEFORE npm run build, commit and push
    const tpiDest = path.join(repoDir, 'public/data/titanium_v2/team_player_intelligence', sampleTpiFile);
    const validSampleBytes = fs.readFileSync(tpiDest);
    const corruptObj = JSON.parse(validSampleBytes.toString('utf8'));
    corruptObj.batch_sha256 = '0'.repeat(64);
    fs.writeFileSync(tpiDest, JSON.stringify(corruptObj));
    const headBeforeFail = git(['rev-parse', 'HEAD'], repoDir);

    const res2 = runSync();
    assert.notEqual(res2.status, 0);
    assert.equal(fs.readFileSync(buildLog, 'utf8').trim().split('\n').length, 1);
    assert.equal(git(['rev-parse', 'HEAD'], repoDir), headBeforeFail);
    assert.equal(git(['rev-parse', 'main'], bareDir), headBeforeFail);
    assert.deepEqual(git(['diff', '--cached', '--name-only'], repoDir).split('\n').filter(Boolean), ['src/out_of_scope_staged.js']);

    // Case 3: Absent producer workspace warns explicitly (no fabricated pass) and allows local sync/build
    fs.writeFileSync(tpiDest, validSampleBytes);
    fs.writeFileSync(
      path.join(repoDir, 'public/data/titanium_v2/predictions/Run_test_2026-12-11.json'),
      JSON.stringify([{ Match_ID: 'no-producer-session' }]) + '\n'
    );
    const res3 = runSync({ TITANIUM_PIPELINE_WORKSPACE: path.join(tmpRoot, 'missing_producer') });
    assert.equal(res3.status, 0, `sync Case 3 failed: ${res3.stderr}\n${res3.stdout}`);
    assert.ok(res3.stderr.includes('AVERTISSEMENT'));
    assert.ok(!res3.stdout.includes('OK: validated'));
    assert.equal(fs.existsSync(attFile), false);
    assert.equal(fs.readFileSync(buildLog, 'utf8').trim().split('\n').length, 2);

    const treeFiles3 = git(['ls-tree', '-r', '--name-only', 'HEAD'], repoDir).split('\n').filter(Boolean);
    assert.ok(!treeFiles3.includes('src/generated/tpiValidationAttestation.json'));
    assert.ok(treeFiles3.includes('public/data/titanium_v2/predictions/Run_test_2026-12-11.json'));
    assert.equal(git(['rev-parse', 'HEAD'], repoDir), git(['rev-parse', 'main'], bareDir));
    assert.deepEqual(git(['diff', '--cached', '--name-only'], repoDir).split('\n').filter(Boolean), ['src/out_of_scope_staged.js']);
    assert.equal(fs.readFileSync(path.join(repoDir, 'src/out_of_scope_staged.js'), 'utf8'), 'export const keep = 2;\n');

    console.log('SECTION 2.2 PASS: isolated sync_data.sh harness (read-only --validate, fail-closed, missing-producer warn, git isolation)');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

// ============================================================================
// SECTION 3: REFERENCE ACCEPTANCE RECIPE FOR CURRENT BATCH (68a8ef53... @ 2026-12-06T04:00:00Z)
// ============================================================================

const REFERENCE_BATCH_SHA = '68a8ef531ecf76d652686e488f99a10653a4cda1badc46e567f1abb2a6b7d3fb';
const REFERENCE_NOW_ISO = '2026-12-06T04:00:00Z';
const REFERENCE_NOW_MS = Date.parse(REFERENCE_NOW_ISO);
const activeBatchSha = livePyReport.batch_sha256;

if (activeBatchSha !== REFERENCE_BATCH_SHA) {
  console.log(`SECTION 3 SKIPPED: active batch ${activeBatchSha} differs from reference ${REFERENCE_BATCH_SHA}`);
} else {
  assert.equal(session.matches.length, 197);
  assert.equal(tpiManifestPaths.length, 23);

  for (const expectedMid of ['5881244', '5881247', '5881248', '1000024313', '5943315']) {
    const found = session.matches.find(m => String(m.fotmob_match_id) === expectedMid);
    assert.ok(found, `B3 match ${expectedMid} not attached`);
    assert.equal(batchResult.matches.get(`${found.League}::${expectedMid}`)?.status, 'matched');
  }

  const pyReport = JSON.parse(
    execFileSync(
      'python3',
      ['scripts/validate_team_player_intelligence.py', '--report-active-alerts', REFERENCE_NOW_ISO],
      { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }
    )
  );

  const jsAlerts = [];
  let expiredStoredCount = 0;
  let highExpiredSeen = false;

  for (const m of session.matches) {
    const entry = batchResult.matches.get(`${m.League}::${m.fotmob_match_id}`);
    const leagueSpec = resolveLeagueSpec(m.League);
    for (let idx = 0; idx < entry.fixture.teams.length; idx++) {
      const team = entry.fixture.teams[idx];
      const analysis = entry.analyses[idx];
      const active = getActiveTeamAlert(analysis, entry.fixture, REFERENCE_NOW_MS, {
        attestation: entry.attestation
      });
      const storedAlert = analysis?.structured?.availability_assessment?.alert;
      if (active) {
        jsAlerts.push({
          league_slug: leagueSpec.slug,
          match_id: String(entry.fixture.match_id),
          team_id: String(team.team_id),
          alert_id: active.alert_id,
          level: active.level
        });
      } else if (storedAlert) {
        expiredStoredCount++;
        const state = evaluateTeamAlertState(analysis, entry.fixture, REFERENCE_NOW_MS, {
          attestation: entry.attestation
        });
        assert.equal(state.state, 'expired');
        if (storedAlert.level === 'high') highExpiredSeen = true;
      }
    }
  }

  jsAlerts.sort((a, b) =>
    `${a.league_slug}:${a.match_id}:${a.team_id}`.localeCompare(`${b.league_slug}:${b.match_id}:${b.team_id}`)
  );
  const pyComparable = pyReport.active_alerts.map(a => ({
    league_slug: a.league_slug,
    match_id: a.match_id,
    team_id: a.team_id,
    alert_id: a.alert_id,
    level: a.level
  }));

  assert.deepEqual(jsAlerts, pyComparable);
  assert.equal(jsAlerts.length, 10);
  const uniqueAlertMatches = new Set(jsAlerts.map(a => `${a.league_slug}:${a.match_id}`));
  assert.equal(uniqueAlertMatches.size, 8);
  assert.equal(jsAlerts.filter(a => a.match_id === '5881249').length, 2);
  assert.equal(jsAlerts.filter(a => a.match_id === '5749772').length, 2);
  assert.equal(expiredStoredCount, 17);
  assert.equal(highExpiredSeen, true);

  // Lot 2 parity: shared snapshot + squadAlertsOnly filter match Python active alerts 1-to-1
  const snapshot = buildMatchAlertsSnapshot(session.matches, batchResult.matches, REFERENCE_NOW_MS);
  assert.equal(snapshot.activeAlertsCount, 10);
  assert.equal(snapshot.activeMatchesCount, 8);
  const filteredAlertMatches = filterMatches(
    session.matches,
    { ...INITIAL_FILTERS_STATE, squadAlertsOnly: true },
    { squadAlertMatchKeys: snapshot.squadAlertMatchKeys }
  );
  assert.equal(filteredAlertMatches.length, 8);
  for (const id of ['5881249', '5749772']) {
    assert.equal(filteredAlertMatches.filter(m => String(m.fotmob_match_id) === id).length, 1);
  }
  for (const m of filteredAlertMatches) {
    const key = `${m.League}::${m.fotmob_match_id}`;
    assert.strictEqual(snapshot.byMatchKey.get(key)?.entry, batchResult.matches.get(key));
  }

  // Lot 3 SSR parity across all 197 fixtures (342 structured + 44 pending) at REFERENCE_NOW_MS
  const require = createRequire(import.meta.url);
  const { buildSync } = require('esbuild');
  const { renderToStaticMarkup } = require('react-dom/server');
  const React = require('react');
  const tpiCompiled = buildSync({
    entryPoints: ['src/components/dashboard/TeamPlayerIntelligence.jsx'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    external: ['react', 'virtual:titanium-manifest']
  }).outputFiles[0].text;
  const tpiMod = { exports: {} };
  new Function('require', 'module', 'exports', tpiCompiled)(require, tpiMod, tpiMod.exports);
  const { IntelligenceContent } = tpiMod.exports;

  let ssrActiveAlertCount = 0;
  let ssrRetrospectiveCount = 0;
  let ssrPendingCount = 0;
  let ssrKeyInsightsOnStructured = 0;
  let ssrProfileInjurySeen = 0;

  for (const m of session.matches) {
    const key = `${m.League}::${m.fotmob_match_id}`;
    const entry = batchResult.matches.get(key);
    assert.equal(entry.status, 'matched');
    const html = renderToStaticMarkup(
      React.createElement(IntelligenceContent, {
        fixture: entry.fixture,
        analyses: entry.analyses,
        now: REFERENCE_NOW_MS,
        attestation: entry.attestation
      })
    );
    ssrActiveAlertCount += (html.match(/data-state="active_alert"/g) || []).length;
    ssrRetrospectiveCount += (html.match(/data-state="retrospective"/g) || []).length;
    ssrPendingCount += (html.match(/data-state="pending"/g) || []).length;
    if (entry.analyses.every(a => !a || a.structured) && html.includes('Key Insights')) {
      ssrKeyInsightsOnStructured++;
    }
    if (html.includes('Profil blessure :')) {
      ssrProfileInjurySeen++;
    }
  }

  assert.equal(ssrActiveAlertCount, 10);
  assert.equal(ssrRetrospectiveCount, 12);
  assert.equal(ssrPendingCount, 44);
  assert.equal(ssrKeyInsightsOnStructured, 0);
  assert.ok(ssrProfileInjurySeen > 0);

  console.log('SECTION 3 PASS: reference batch 197/197, 23/23 leagues, Python/JS parity & Lot 3 SSR 10 alerts / 8 matches');
}
