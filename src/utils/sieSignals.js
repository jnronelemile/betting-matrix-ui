/**
 * TITANIUM WEB — Shared Super Signals Registry (WEB-020)
 *
 * Pure, read-only unification of:
 * - Native V9 Super Signals (6 booleans on `match.Super_Signals` — never mutated)
 * - Active Statistical Intelligence Engine (SIE / SS-3G 2.0) signals from `sie_signals_summary.json`
 *
 * Invariants:
 * - ANALYTICAL_SHADOW · NOT_CONFIRMATORY · decision_effect = NONE · Production NO_CHANGE.
 * - Zero predictive recalculation and zero activation rules in frontend.
 * - Only genuinely active signals (`identity.active === true` / native flag `=== true`) are returned.
 * - L0, L1, NEAR_MISS_WITNESS, INSUFFICIENT_EVIDENCE, DEFERRED_SLICE_2 and inactive
 *   `slice_1_baseline_active` flags are strictly excluded from triggered signals.
 * - Deduplicates historical V9 flags and their `LEGACY_ENRICHED` SIE records via `legacy_flag_binding`.
 * - Preserves distinct `scope`, `trigger_side`, `affected_sides`, `dominant_team`, and `target_team`.
 */

import { areSessionsCompatible, canonicalSessionId } from './titaniumLoader.js';

export const SIE_SUMMARY_URL = '/sie_signals_summary.json';
export const SIE_SUMMARY_SCHEMA_VERSION = 'sie_signals_summary/1.0';

export const SIE_REQUIRED_MARKERS = Object.freeze({
  classification: 'ANALYTICAL_SHADOW',
  qualification: 'NOT_CONFIRMATORY',
  decision_effect: 'NONE',
  production_effect: 'NO_CHANGE',
});

export const NATIVE_V9_SUPER_SIGNAL_FLAGS = Object.freeze([
  'H_MINUS_25_ANNIHILATION',
  'U25_STERILE_DOMINATION',
  'O15_ELITE',
  'O_CORNERS_ELITE',
  'O_SHOTS_ELITE',
  'FAV_O25_STORM',
]);

export const NATIVE_V9_SUPER_SIGNAL_META = Object.freeze({
  H_MINUS_25_ANNIHILATION: {
    label: 'Annihilation (H-2.5)',
    shortLabel: 'ANNIHILATION H-2.5',
    desc: 'Écart de niveau structural maximal',
    families: ['CORNERS', 'SHOTS'],
    deferred: false,
  },
  U25_STERILE_DOMINATION: {
    label: 'Sterile Domination (U2.5)',
    shortLabel: 'STERILE DOMINATION',
    desc: 'Possession stérile anticipée (non automatique Under 2.5)',
    families: ['GOALS', 'SHOTS', 'SOT'],
    deferred: false,
  },
  O15_ELITE: {
    label: 'Over 1.5 Elite',
    shortLabel: 'O1.5 ELITE',
    desc: 'Signal volumétrique buts haut niveau (carte minimale)',
    families: ['GOALS'],
    deferred: false,
  },
  O_CORNERS_ELITE: {
    label: 'Corners Elite',
    shortLabel: 'CORNERS ELITE',
    desc: 'Volumétrie exceptionnelle de corners',
    families: ['CORNERS'],
    deferred: false,
  },
  O_SHOTS_ELITE: {
    label: 'Shots Elite',
    shortLabel: 'SHOTS ELITE',
    desc: 'Volumétrie exceptionnelle de tirs',
    families: ['SHOTS'],
    deferred: false,
  },
  FAV_O25_STORM: {
    label: 'Favorite Goals Storm',
    shortLabel: 'FAV O2.5 STORM',
    desc: 'Flag historique conservé pour compatibilité (spécialisation OFFENSIVE_STORM différée)',
    families: ['GOALS'],
    deferred: true,
  },
});

export const SIE_CATEGORIES = Object.freeze([
  { id: 'LEGACY_V9', label: 'Historiques V9', shortLabel: 'V9' },
  { id: 'SIE_SINGLE_FAMILY', label: 'Monofamilles SIE', shortLabel: 'SIE Mono' },
  { id: 'SIE_CROSS_FAMILY', label: 'Interfamilles SIE', shortLabel: 'SIE Inter' },
]);

export const SIE_FILTER_FAMILIES = Object.freeze([
  { id: 'GOALS', label: 'Goals', legacyOnly: true },
  { id: 'SHOTS', label: 'Shots' },
  { id: 'SOT', label: 'SOT' },
  { id: 'CORNERS', label: 'Corners' },
  { id: 'THROWS', label: 'Throws' },
]);

export const SIE_FILTER_SCOPES = Object.freeze([
  { id: 'HOME', label: 'HOME' },
  { id: 'AWAY', label: 'AWAY' },
  { id: 'GLOBAL', label: 'GLOBAL' },
]);

/**
 * Ergonomic search/presentation groupings mapped strictly to canonical SS-3G
 * mechanism_tag / signal_id values. Not a new scientific taxonomy.
 */
export const SIE_MECHANISM_GROUPS = Object.freeze([
  { id: 'EXPANSION', label: 'Expansion', desc: 'Signaux d’expansion volumétrique, conjointe ou de précision' },
  { id: 'SUPPRESSION', label: 'Suppression', desc: 'Signaux de suppression statistique ou de déficit de précision dominant' },
  { id: 'COMPRESSION', label: 'Compression', desc: 'Compression bilatérale sous référence' },
  { id: 'DOMINANCE', label: 'Dominance', desc: 'Dominance homogène, croisée ou asymétrique structurelle' },
  { id: 'CONVERGENCE', label: 'Convergence', desc: 'Convergence multi-familles ou bilatérale élite' },
  { id: 'DIVERGENCE', label: 'Divergence', desc: 'Divergence entre volume, précision ou familles' },
  { id: 'CONCENTRATION', label: 'Concentration', desc: 'Concentration unilatérale ou sur 1–2 familles' },
  { id: 'LOW_ACTIVITY', label: 'Faible activité', desc: 'Faible activité bilatérale ou compression globale' },
  { id: 'TEAM_TOTAL_CANCELLATION', label: 'Annulation Team/Total', desc: 'Effets opposés équipe / total (MD2)' },
  { id: 'ADVERSE_EFFECT', label: 'Effet adverse', desc: 'Mécanismes nommés d’effet/suppression adverse (non causal)' },
]);

const MECHANISM_GROUP_EXACT_TAGS = Object.freeze({
  EXPANSION: new Set([
    'JOINT_EXPANSION',
    'JOINT_VOLUME_AND_PRECISION_EXPANSION',
    'PRECISION_DRIVEN_SOT_EXPANSION',
    'VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT',
    'ADVERSE_INDUCED_EXPANSION',
    'BILATERAL_EXPANSION',
    'OWN_PRODUCTION_REMARKABLE',
    'CLOSED_OPENNESS_WITH_STATISTICAL_EXPANSION',
    'CONDITIONAL_ACCURACY_SURGE',
  ]),
  SUPPRESSION: new Set([
    'SUPPRESSION',
    'ADVERSE_SOT_SUPPRESSION',
    'PRECISION_DEFICIT_OVERRIDES_VOLUME',
  ]),
  COMPRESSION: new Set([
    'BILATERAL_COMPRESSION',
  ]),
  DOMINANCE: new Set([
    'HOMOGENEOUS',
    'CROSSED',
    'PASSING_ONLY',
    'PASSING_AND_SHOTS',
    'SHIELD_ONLY',
  ]),
  CONVERGENCE: new Set([
    'CONVERGENT_3_FAMILIES_2_DISTINCT_DOMAINS',
    'BILATERAL_CORNERS_ELITE',
    'BILATERAL_SHOTS_ELITE',
    'PASSING_AND_SHOTS',
  ]),
  DIVERGENCE: new Set([
    'SHOTS_EXPANSION_VS_SOT_PRECISION_LOSS',
    'CORNERS_UP_THROWS_DOWN',
    'SHOTS_UP_CORNERS_DOWN',
    'CONTEXTUAL_DIVERGENCE',
    'UNILATERAL_OR_DIVERGENT_SHOTS_ELITE',
    'PRECISION_DEFICIT_OVERRIDES_VOLUME',
    'VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT',
  ]),
  CONCENTRATION: new Set([
    'ASYMMETRIC_UNILATERAL_CONCENTRATION',
    'CONCENTRATED_SHOTS',
    'CONCENTRATED_SOT_SHOTS',
  ]),
  LOW_ACTIVITY: new Set([
    'BILATERAL_COMPRESSION',
  ]),
  TEAM_TOTAL_CANCELLATION: new Set([
    'TEAM_TOTAL_CANCELLATION',
  ]),
  ADVERSE_EFFECT: new Set([
    'ADVERSE_INDUCED_EXPANSION',
    'ADVERSE_SOT_SUPPRESSION',
  ]),
});

const DOMINANCE_SIGNAL_IDS = new Set([
  'H_MINUS_25_ANNIHILATION',
  'SS3G_HIST_ANNIHILATION',
  'U25_STERILE_DOMINATION',
  'SS3G_HIST_STERILE_DOMINATION',
  'SS3G_CROSS_HOMOGENEOUS_DOMINANCE',
  'SS3G_CROSS_CROSSED_DOMINANCE',
]);

/**
 * Checks whether a unified signal matches an ergonomic mechanism group id
 * (or falls back to exact raw mechanism_tag match).
 */
export function signalMatchesMechanismGroup(signal, groupId) {
  if (!signal || !groupId) return false;
  const tag = String(signal.mechanism_tag || '');
  const id = String(signal.signal_id || '');
  const exactSet = MECHANISM_GROUP_EXACT_TAGS[groupId];

  if (!exactSet) {
    return tag === groupId;
  }

  if (tag && exactSet.has(tag)) return true;

  switch (groupId) {
    case 'EXPANSION':
      return tag.startsWith('BILATERAL_UP_') || tag.startsWith('CONCENTRATED_') || tag.startsWith('CONVERGENT_');
    case 'SUPPRESSION':
      return tag.startsWith('SUPPRESSED_');
    case 'DOMINANCE':
      return DOMINANCE_SIGNAL_IDS.has(id) || (signal.legacy_flag_binding && DOMINANCE_SIGNAL_IDS.has(signal.legacy_flag_binding));
    case 'CONVERGENCE':
      return tag.startsWith('BILATERAL_UP_');
    case 'DIVERGENCE':
      return id.startsWith('SS3G_CROSS_DIVERGENCE_');
    case 'CONCENTRATION':
      return tag.startsWith('CONCENTRATED_');
    case 'LOW_ACTIVITY':
      return tag.startsWith('BILATERAL_DOWN_') || id === 'SS3G_CROSS_LOW_GENERAL_ACTIVITY';
    case 'ADVERSE_EFFECT':
      return tag.startsWith('SUPPRESSED_') || id.startsWith('SS3G_CROSS_OPPONENT_SUPPRESSION_');
    default:
      return false;
  }
}

/**
 * Verified canonical Super Signals catalog independent of the active RUN:
 * - 6 native V9 historical flags (bound 1-to-1 to SS3G_HIST_* via legacy_flag_binding)
 * - 12 single-family SIE signals (4 families x 3 scopes)
 * - 17 cross-family SIE signals verified in the SS-3G producer
 */
export const CANONICAL_SUPER_SIGNALS_CATALOG = Object.freeze([
  // 6 Legacy V9 flags
  ...NATIVE_V9_SUPER_SIGNAL_FLAGS.map(flag => ({
    id: flag,
    label: NATIVE_V9_SUPER_SIGNAL_META[flag].label,
    shortLabel: NATIVE_V9_SUPER_SIGNAL_META[flag].shortLabel,
    category: 'LEGACY_V9',
    families: [...NATIVE_V9_SUPER_SIGNAL_META[flag].families],
    scopes: flag === 'H_MINUS_25_ANNIHILATION' ? ['HOME', 'AWAY'] : ['GLOBAL'],
    deferred: Boolean(NATIVE_V9_SUPER_SIGNAL_META[flag].deferred),
  })),
  // 12 Single-family SIE
  ...['SHOTS', 'SOT', 'CORNERS', 'THROWS'].flatMap(fam =>
    ['HOME', 'AWAY', 'GLOBAL'].map(scope => ({
      id: `SS3G_STAT_${fam}_${scope}`,
      label: `Super ${fam === 'SOT' ? 'SOT' : fam.charAt(0) + fam.slice(1).toLowerCase()} (${scope})`,
      shortLabel: `SUPER ${fam} ${scope}`,
      category: 'SIE_SINGLE_FAMILY',
      families: [fam],
      scopes: [scope],
      deferred: false,
    }))
  ),
  // 17 Cross-family SIE
  { id: 'SS3G_CROSS_MULTIFAMILY_EXPANSION_HOME', label: 'Multifamily Expansion (HOME)', shortLabel: 'MULTIFAMILY EXPANSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'], scopes: ['HOME'], deferred: false },
  { id: 'SS3G_CROSS_MULTIFAMILY_EXPANSION_AWAY', label: 'Multifamily Expansion (AWAY)', shortLabel: 'MULTIFAMILY EXPANSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'], scopes: ['AWAY'], deferred: false },
  { id: 'SS3G_CROSS_CONCENTRATED_EXPANSION_HOME', label: 'Concentrated Expansion (HOME)', shortLabel: 'CONCENTRATED EXPANSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'], scopes: ['HOME'], deferred: false },
  { id: 'SS3G_CROSS_CONCENTRATED_EXPANSION_AWAY', label: 'Concentrated Expansion (AWAY)', shortLabel: 'CONCENTRATED EXPANSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'], scopes: ['AWAY'], deferred: false },
  { id: 'SS3G_CROSS_OPPONENT_SUPPRESSION_HOME', label: 'Statistical Suppression (HOME)', shortLabel: 'STATISTICAL SUPPRESSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'], scopes: ['HOME'], deferred: false },
  { id: 'SS3G_CROSS_OPPONENT_SUPPRESSION_AWAY', label: 'Statistical Suppression (AWAY)', shortLabel: 'STATISTICAL SUPPRESSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'], scopes: ['AWAY'], deferred: false },
  { id: 'SS3G_CROSS_DIVERGENCE_SHOTS_SOT_HOME', label: 'Divergence Shots/SOT (HOME)', shortLabel: 'SHOTS/SOT DIVERGENCE', category: 'SIE_CROSS_FAMILY', families: ['SHOTS', 'SOT'], scopes: ['HOME'], deferred: false },
  { id: 'SS3G_CROSS_DIVERGENCE_SHOTS_SOT_AWAY', label: 'Divergence Shots/SOT (AWAY)', shortLabel: 'SHOTS/SOT DIVERGENCE', category: 'SIE_CROSS_FAMILY', families: ['SHOTS', 'SOT'], scopes: ['AWAY'], deferred: false },
  { id: 'SS3G_CROSS_DIVERGENCE_SHOTS_CORNERS_HOME', label: 'Divergence Shots/Corners (HOME)', shortLabel: 'SHOTS/CORNERS DIVERGENCE', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS'], scopes: ['HOME'], deferred: false },
  { id: 'SS3G_CROSS_DIVERGENCE_SHOTS_CORNERS_AWAY', label: 'Divergence Shots/Corners (AWAY)', shortLabel: 'SHOTS/CORNERS DIVERGENCE', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS'], scopes: ['AWAY'], deferred: false },
  { id: 'SS3G_CROSS_DIVERGENCE_CORNERS_THROWS_HOME', label: 'Divergence Corners/Throws (HOME)', shortLabel: 'CORNERS/THROWS DIVERGENCE', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'THROWS'], scopes: ['HOME'], deferred: false },
  { id: 'SS3G_CROSS_DIVERGENCE_CORNERS_THROWS_AWAY', label: 'Divergence Corners/Throws (AWAY)', shortLabel: 'CORNERS/THROWS DIVERGENCE', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'THROWS'], scopes: ['AWAY'], deferred: false },
  { id: 'SS3G_CROSS_BILATERAL_EXPANSION', label: 'Bilateral Expansion', shortLabel: 'BILATERAL EXPANSION', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'THROWS'], scopes: ['GLOBAL'], deferred: false },
  { id: 'SS3G_CROSS_LOW_GENERAL_ACTIVITY', label: 'Bilateral Low', shortLabel: 'BILATERAL LOW', category: 'SIE_CROSS_FAMILY', families: ['CORNERS', 'SHOTS', 'THROWS'], scopes: ['GLOBAL'], deferred: false },
  { id: 'SS3G_CROSS_HOMOGENEOUS_DOMINANCE', label: 'Homogeneous Dominance', shortLabel: 'HOMOGENEOUS DOMINANCE', category: 'SIE_CROSS_FAMILY', families: ['SHOTS'], scopes: ['GLOBAL'], deferred: false },
  { id: 'SS3G_CROSS_CROSSED_DOMINANCE', label: 'Crossed Dominance', shortLabel: 'CROSSED DOMINANCE', category: 'SIE_CROSS_FAMILY', families: ['SHOTS'], scopes: ['GLOBAL'], deferred: false },
  { id: 'SS3G_CROSS_CLOSED_GAME_EXPANSION', label: 'Closed Game Expansion', shortLabel: 'CLOSED GAME EXPANSION', category: 'SIE_CROSS_FAMILY', families: ['THROWS'], scopes: ['GLOBAL'], deferred: false },
]);

const SHA256_RE = /^[a-f0-9]{64}$/;
const EXCLUDED_ACTIVATION_STATES = new Set([
  'NEAR_MISS_WITNESS',
  'REMARKABLE_STRUCTURE_L1',
  'INACTIVE',
  'DEFERRED_SLICE_2',
  'INSUFFICIENT_EVIDENCE',
]);
const ACTIVE_GRADUATION_LEVELS = new Set([
  'L2_CANDIDATE_SUPER_SIGNAL',
  'L3_QUALIFIED_SUPER_SIGNAL',
]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Formats a canonical producer signal_id into a concise functional display label.
 * Raw signal_id is always preserved alongside it.
 */
export function getSieSignalDisplayLabel(signalId, legacyFlagBinding = null) {
  if (legacyFlagBinding && NATIVE_V9_SUPER_SIGNAL_META[legacyFlagBinding]) {
    return NATIVE_V9_SUPER_SIGNAL_META[legacyFlagBinding].shortLabel;
  }
  const id = String(signalId || '');
  const singleMatch = id.match(/^SS3G_STAT_(SHOTS|SOT|CORNERS|THROWS)_(HOME|AWAY|GLOBAL)$/);
  if (singleMatch) {
    return `SUPER ${singleMatch[1]}`;
  }
  const crossLabels = [
    [/^SS3G_CROSS_MULTIFAMILY_EXPANSION_(HOME|AWAY)$/, 'MULTIFAMILY EXPANSION'],
    [/^SS3G_CROSS_CONCENTRATED_EXPANSION_(HOME|AWAY)$/, 'CONCENTRATED EXPANSION'],
    [/^SS3G_CROSS_OPPONENT_SUPPRESSION_(HOME|AWAY)$/, 'STATISTICAL SUPPRESSION'],
    [/^SS3G_CROSS_DIVERGENCE_SHOTS_SOT_(HOME|AWAY)$/, 'SHOTS/SOT DIVERGENCE'],
    [/^SS3G_CROSS_DIVERGENCE_SHOTS_CORNERS_(HOME|AWAY)$/, 'SHOTS/CORNERS DIVERGENCE'],
    [/^SS3G_CROSS_DIVERGENCE_CORNERS_THROWS_(HOME|AWAY)$/, 'CORNERS/THROWS DIVERGENCE'],
    [/^SS3G_CROSS_BILATERAL_EXPANSION$/, 'BILATERAL EXPANSION'],
    [/^SS3G_CROSS_LOW_GENERAL_ACTIVITY$/, 'BILATERAL LOW'],
    [/^SS3G_CROSS_HOMOGENEOUS_DOMINANCE$/, 'HOMOGENEOUS DOMINANCE'],
    [/^SS3G_CROSS_CROSSED_DOMINANCE$/, 'CROSSED DOMINANCE'],
    [/^SS3G_CROSS_CLOSED_GAME_EXPANSION$/, 'CLOSED GAME EXPANSION'],
  ];
  for (const [pattern, label] of crossLabels) {
    if (pattern.test(id)) return label;
  }
  return id.replace(/^SS3G_(HIST|STAT|CROSS)_/, '').replace(/_/g, ' ').trim() || id;
}

export function getGraduationBadgeLabel(graduationLevel, signalOrigin) {
  if (graduationLevel === 'L3_QUALIFIED_SUPER_SIGNAL') return 'L3';
  if (graduationLevel === 'L2_CANDIDATE_SUPER_SIGNAL') return 'L2';
  if (signalOrigin === 'LEGACY_V9' || signalOrigin === 'LEGACY_ENRICHED') return 'V9';
  return graduationLevel || '—';
}

export function getSignalCategory(signal) {
  const origin = signal?.signal_origin || '';
  if (origin === 'LEGACY_V9' || origin === 'LEGACY_ENRICHED') return 'LEGACY_V9';
  if (origin === 'CROSS_FAMILY_CANDIDATE') return 'SIE_CROSS_FAMILY';
  if (origin === 'STATISTICAL_CANDIDATE') return 'SIE_SINGLE_FAMILY';
  return 'SIE_SINGLE_FAMILY';
}

export function formatMechanismLabel(tag) {
  if (!tag || typeof tag !== 'string') return '';
  return tag.replace(/__/g, ' · ').replace(/_/g, ' ');
}

/**
 * Checks whether a raw SIE signal record from the summary is genuinely active.
 * Strictly excludes L0, L1, NEAR_MISS_WITNESS, INSUFFICIENT_EVIDENCE, DEFERRED_SLICE_2,
 * and inactive Slice 1 baseline flags.
 */
export function isActiveSieSignal(raw) {
  if (!isPlainObject(raw)) return false;
  if (raw.active !== true) return false;
  if (raw.activation_state && EXCLUDED_ACTIVATION_STATES.has(raw.activation_state)) {
    return false;
  }
  if (raw.graduation_level && !ACTIVE_GRADUATION_LEVELS.has(raw.graduation_level)) {
    return false;
  }
  if (!isNonEmptyString(raw.signal_id) || !isNonEmptyString(raw.scope)) return false;
  return true;
}

/**
 * Strict validation of `sie_signals_summary.json` against the active Core V9 session.
 * Returns `{ valid: true, summary }` or `{ valid: false, status, reason }`.
 */
export function validateSieSignalsSummary(summary, coreSession) {
  if (!isPlainObject(summary)) {
    return { valid: false, status: 'INVALID', reason: 'Résumé SIE absent ou non-objet.' };
  }
  if (summary.schema_version !== SIE_SUMMARY_SCHEMA_VERSION) {
    return {
      valid: false,
      status: 'INVALID',
      reason: `Schéma SIE incompatible (${summary.schema_version ?? 'absent'}).`,
    };
  }
  for (const [key, expected] of Object.entries(SIE_REQUIRED_MARKERS)) {
    if (summary[key] !== expected) {
      return {
        valid: false,
        status: 'INVALID',
        reason: `Marqueur épistémique SIE invalide (${key}=${summary[key] ?? 'absent'}).`,
      };
    }
  }
  for (const field of ['run_id', 'matrix_sha256', 'diagnostic_id', 'capture_ledger_sha256', 'signal_engine_version']) {
    if (!isNonEmptyString(summary[field])) {
      return { valid: false, status: 'INVALID', reason: `Champ requis SIE manquant : ${field}.` };
    }
  }
  if (
    !SHA256_RE.test(summary.matrix_sha256) ||
    !SHA256_RE.test(summary.diagnostic_id) ||
    !SHA256_RE.test(summary.capture_ledger_sha256)
  ) {
    return { valid: false, status: 'INVALID', reason: 'Empreinte SHA-256 SIE invalide.' };
  }
  if (!isPlainObject(summary.matches)) {
    return { valid: false, status: 'INVALID', reason: 'Table matches SIE invalide.' };
  }

  const coreRunId = isNonEmptyString(coreSession?.runId) ? coreSession.runId.trim() : '';
  const coreSessionId = isNonEmptyString(coreSession?.sessionId) ? coreSession.sessionId.trim() : '';
  if (!coreRunId && !coreSessionId) {
    return { valid: false, status: 'SESSION_MISMATCH', reason: 'Identité de session Core indisponible.' };
  }
  if (coreRunId && !areSessionsCompatible(summary.run_id, '', coreRunId)) {
    return {
      valid: false,
      status: 'SESSION_MISMATCH',
      reason: `RUN incompatible (SIE=${canonicalSessionId(summary.run_id)} vs Core=${canonicalSessionId(coreRunId)}).`,
    };
  }
  if (coreSessionId && !areSessionsCompatible(summary.run_id, coreSessionId, '')) {
    return {
      valid: false,
      status: 'SESSION_MISMATCH',
      reason: `Session incompatible (SIE=${canonicalSessionId(summary.run_id)} vs Core=${canonicalSessionId(coreSessionId)}).`,
    };
  }

  const coreSha = isNonEmptyString(coreSession?.sourceMatrixSha256) ? coreSession.sourceMatrixSha256.trim() : '';
  if (!coreSha || coreSha !== summary.matrix_sha256) {
    return {
      valid: false,
      status: 'SESSION_MISMATCH',
      reason: 'Empreinte matrix_sha256 SIE différente de la matrice Core active.',
    };
  }

  return { valid: true, status: 'AVAILABLE', summary };
}

/**
 * Checks exact 6-flag parity between a Core match's native `Super_Signals` and SIE parity snapshot.
 */
export function hasNativeSuperSignalsParity(nativeSignals, paritySnapshot) {
  if (!isPlainObject(paritySnapshot)) return false;
  const native = isPlainObject(nativeSignals) ? nativeSignals : {};
  return NATIVE_V9_SUPER_SIGNAL_FLAGS.every(flag => Boolean(native[flag]) === Boolean(paritySnapshot[flag]));
}

/**
 * Builds the non-mutating `match.sie_signals` attachment for one Web Match object.
 */
export function buildMatchSieSignalsAttachment(match, sieEntry, globalStatus = 'UNAVAILABLE') {
  if (globalStatus !== 'AVAILABLE') {
    return {
      status: globalStatus,
      leaguePath: null,
      captureCategory: null,
      upstreamPitStatus: null,
      parityVerified: false,
      activeSignals: [],
      contextSummary: null,
    };
  }
  if (!isPlainObject(sieEntry)) {
    return {
      status: 'UNAVAILABLE',
      leaguePath: null,
      captureCategory: null,
      upstreamPitStatus: null,
      parityVerified: false,
      activeSignals: [],
      contextSummary: null,
    };
  }

  const parityVerified = hasNativeSuperSignalsParity(
    match?.Super_Signals,
    sieEntry.native_super_signals_parity
  );
  if (!parityVerified) {
    return {
      status: 'PARITY_MISMATCH',
      leaguePath: sieEntry.league_path || null,
      captureCategory: sieEntry.capture_category || null,
      upstreamPitStatus: sieEntry.upstream_pit_status || null,
      parityVerified: false,
      activeSignals: [],
      contextSummary: null,
    };
  }

  const seen = new Set();
  const activeSignals = [];
  for (const raw of Array.isArray(sieEntry.active_signals) ? sieEntry.active_signals : []) {
    if (!isActiveSieSignal(raw)) continue;
    const dedupKey = `${raw.signal_id}::${raw.scope}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    activeSignals.push(raw);
  }

  const contextSummary = isPlainObject(sieEntry.context_summary) ? sieEntry.context_summary : null;

  return {
    status: 'AVAILABLE',
    leaguePath: sieEntry.league_path || null,
    captureCategory: sieEntry.capture_category || null,
    upstreamPitStatus: sieEntry.upstream_pit_status || null,
    parityVerified: true,
    activeSignals,
    contextSummary,
  };
}

/**
 * Fail-open fetch of `/sie_signals_summary.json` with strict session validation.
 */
export async function loadSieSignalsSummary(coreSession, { url = SIE_SUMMARY_URL, fetchFn = globalThis.fetch } = {}) {
  if (typeof fetchFn !== 'function') {
    return { status: 'UNAVAILABLE', summary: null, reason: 'fetch indisponible' };
  }
  let res;
  try {
    res = await fetchFn(url, { cache: 'no-store' });
  } catch (err) {
    return { status: 'UNAVAILABLE', summary: null, reason: err?.message || 'Erreur réseau' };
  }
  if (!res || res.status === 404 || res.status === 410) {
    return { status: 'ABSENT', summary: null, reason: null };
  }
  if (!res.ok) {
    return { status: 'UNAVAILABLE', summary: null, reason: `HTTP ${res.status}` };
  }
  let text;
  try {
    text = typeof res.text === 'function' ? await res.text() : JSON.stringify(await res.json());
  } catch (err) {
    return { status: 'INVALID', summary: null, reason: err?.message || 'Lecture impossible' };
  }
  if (/^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) {
    return { status: 'ABSENT', summary: null, reason: null };
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { status: 'INVALID', summary: null, reason: 'JSON invalide.' };
  }

  const check = validateSieSignalsSummary(parsed, coreSession);
  if (!check.valid) {
    return { status: check.status, summary: null, reason: check.reason };
  }
  return { status: 'AVAILABLE', summary: check.summary, reason: null };
}

/**
 * Returns the deduplicated list of active Super Signals (native V9 ∪ active SIE) for a match.
 * Historical V9 flags bound by a `LEGACY_ENRICHED` SIE signal via `legacy_flag_binding`
 * are emitted ONCE using the enriched SIE representation.
 */
export function getUnifiedActiveSuperSignals(match) {
  const native = isPlainObject(match?.Super_Signals) ? match.Super_Signals : {};
  const sieAttachment = match?.sie_signals;
  const sieActive =
    sieAttachment?.status === 'AVAILABLE' && Array.isArray(sieAttachment.activeSignals)
      ? sieAttachment.activeSignals.filter(isActiveSieSignal)
      : [];

  const unified = [];
  const boundLegacyFlags = new Set();
  const seenKeys = new Set();

  for (const sig of sieActive) {
    const key = `${sig.signal_id}::${sig.scope}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    if (sig.legacy_flag_binding) {
      boundLegacyFlags.add(sig.legacy_flag_binding);
    }
    const category = getSignalCategory(sig);
    const families = Array.isArray(sig.families) ? sig.families : [];
    unified.push({
      key,
      signal_id: sig.signal_id,
      signal_origin: sig.signal_origin,
      category,
      legacy_flag_binding: sig.legacy_flag_binding || null,
      active: true,
      activation_state: sig.activation_state,
      graduation_level: sig.graduation_level,
      scope: sig.scope,
      trigger_side: sig.trigger_side || 'NONE',
      affected_sides: sig.affected_sides || 'NONE',
      dominant_team: sig.dominant_team || null,
      target_team: sig.target_team || null,
      mechanism_tag: sig.mechanism_tag || '',
      families,
      dependency_guards: Array.isArray(sig.dependency_guards) ? sig.dependency_guards : [],
      displayLabel: getSieSignalDisplayLabel(sig.signal_id, sig.legacy_flag_binding),
      graduationBadge: getGraduationBadgeLabel(sig.graduation_level, sig.signal_origin),
      enriched: true,
    });
  }

  for (const flag of NATIVE_V9_SUPER_SIGNAL_FLAGS) {
    if (native[flag] !== true || boundLegacyFlags.has(flag)) continue;
    const meta = NATIVE_V9_SUPER_SIGNAL_META[flag] || {
      label: flag,
      shortLabel: flag,
      families: [],
    };
    const key = `${flag}::GLOBAL`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    unified.push({
      key,
      signal_id: flag,
      signal_origin: 'LEGACY_V9',
      category: 'LEGACY_V9',
      legacy_flag_binding: flag,
      active: true,
      activation_state: 'ACTIVE_LEGACY',
      graduation_level: null,
      scope: 'GLOBAL',
      trigger_side: 'NONE',
      affected_sides: 'NONE',
      dominant_team: null,
      target_team: null,
      mechanism_tag: '',
      families: [...(meta.families || [])],
      dependency_guards: [],
      displayLabel: meta.shortLabel,
      graduationBadge: 'V9',
      enriched: false,
    });
  }

  return unified;
}

export function groupUnifiedSuperSignals(signals) {
  const groups = {
    legacy: [],
    singleFamily: [],
    crossFamily: [],
  };
  for (const sig of Array.isArray(signals) ? signals : []) {
    if (sig.category === 'LEGACY_V9') groups.legacy.push(sig);
    else if (sig.category === 'SIE_CROSS_FAMILY') groups.crossFamily.push(sig);
    else groups.singleFamily.push(sig);
  }
  return groups;
}

export function getActiveSuperSignalCount(match) {
  return getUnifiedActiveSuperSignals(match).length;
}

export function formatSuperSignalsTooltip(match) {
  const signals = getUnifiedActiveSuperSignals(match);
  if (signals.length === 0) return '';
  const lines = signals.map(s => {
    const scopePart = s.scope ? ` · ${s.scope}` : '';
    const gradPart = s.graduationBadge ? ` · ${s.graduationBadge}` : '';
    return `${s.displayLabel}${scopePart}${gradPart}`;
  });
  return `Super Signals actifs (${signals.length}) :\n${lines.join('\n')}`;
}

export function getMatchSieAvailability(match) {
  const st = match?.sie_signals?.status;
  if (st === 'AVAILABLE') return 'AVAILABLE';
  if (st === 'SESSION_MISMATCH' || st === 'INVALID' || st === 'PARITY_MISMATCH') return st;
  return 'UNAVAILABLE';
}

/**
 * Evaluates all combined Super Signal attribute filters against THE SAME signal object.
 * OR within each attribute group; AND across different attribute groups.
 */
export function matchHasSignalMatchingCriteria(match, filtersState) {
  const categories = Array.isArray(filtersState?.sieCategories) ? filtersState.sieCategories : [];
  const families = Array.isArray(filtersState?.sieFamilies) ? filtersState.sieFamilies : [];
  const scopes = Array.isArray(filtersState?.sieScopes) ? filtersState.sieScopes : [];
  const mechanisms = Array.isArray(filtersState?.sieMechanisms) ? filtersState.sieMechanisms : [];
  const specificIds = Array.isArray(filtersState?.superSignalsSpecific) ? filtersState.superSignalsSpecific : [];

  const hasAnyCriteria =
    categories.length > 0 ||
    families.length > 0 ||
    scopes.length > 0 ||
    mechanisms.length > 0 ||
    specificIds.length > 0;
  if (!hasAnyCriteria && !filtersState?.superSignalsAny) return true;

  const signals = getUnifiedActiveSuperSignals(match);
  if (signals.length === 0) return false;
  if (!hasAnyCriteria) return true;

  return signals.some(sig => {
    if (categories.length > 0 && !categories.includes(sig.category)) return false;
    if (families.length > 0 && !sig.families.some(f => families.includes(f))) return false;
    if (scopes.length > 0 && !scopes.includes(sig.scope)) return false;
    if (mechanisms.length > 0 && !mechanisms.some(mech => signalMatchesMechanismGroup(sig, mech))) return false;
    if (specificIds.length > 0) {
      const matchesId = specificIds.includes(sig.signal_id);
      const matchesLegacy = sig.legacy_flag_binding && specificIds.includes(sig.legacy_flag_binding);
      if (!matchesId && !matchesLegacy) return false;
    }
    return true;
  });
}

/**
 * Returns the full canonical catalog (legacy V9 + single-family SIE + cross-family SIE)
 * merged with any future/unknown signal_ids present in the active matches, without
 * duplicating bound legacy flags.
 */
export function collectCatalogSuperSignals(matches = []) {
  const byId = new Map();
  for (const item of CANONICAL_SUPER_SIGNALS_CATALOG) {
    byId.set(item.id, {
      ...item,
      presentInRun: false,
    });
  }

  for (const m of Array.isArray(matches) ? matches : []) {
    for (const sig of getUnifiedActiveSuperSignals(m)) {
      if (sig.legacy_flag_binding && byId.has(sig.legacy_flag_binding)) {
        byId.get(sig.legacy_flag_binding).presentInRun = true;
        continue;
      }
      if (byId.has(sig.signal_id)) {
        byId.get(sig.signal_id).presentInRun = true;
      } else {
        byId.set(sig.signal_id, {
          id: sig.signal_id,
          label: sig.displayLabel,
          shortLabel: sig.displayLabel,
          category: sig.category,
          families: [...(sig.families || [])],
          scopes: sig.scope ? [sig.scope] : [],
          deferred: false,
          presentInRun: true,
        });
      }
    }
  }

  return Array.from(byId.values());
}

/**
 * Lists distinct specific SIE signal definitions present in the current loaded matches
 * (sorted cleanly by category then label) for optional filter selection.
 */
export function collectAvailableSieSpecificSignals(matches) {
  const byId = new Map();
  for (const m of Array.isArray(matches) ? matches : []) {
    for (const sig of getUnifiedActiveSuperSignals(m)) {
      if (sig.category === 'LEGACY_V9') continue;
      if (!byId.has(sig.signal_id)) {
        byId.set(sig.signal_id, {
          id: sig.signal_id,
          label: sig.displayLabel,
          category: sig.category,
          families: sig.families,
        });
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.id.localeCompare(b.id);
  });
}

export function countUniqueMatchIds(matches) {
  const ids = new Set();
  for (const m of Array.isArray(matches) ? matches : []) {
    if (!m) continue;
    if (m.Match_ID) ids.add(m.Match_ID);
    else if (m.Matchup) ids.add(`${m.League || ''}::${m.Matchup}::${m.Match_Date || m.date || ''}`);
    else ids.add(m);
  }
  return ids.size;
}
