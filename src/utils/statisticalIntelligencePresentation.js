/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J1)
 * Pure Presentation Helpers & Epistemic Metadata (Zero Predictive Calculation)
 */

import { LEAGUE_GROUPS, getLeagueGroupId } from './ticketFilters.js';
import { COMPARATIVE_COLOR_MODES } from './statisticalIntelligenceMetricRegistry.js';

export const COMPARATIVE_COLOR_MODE_META = Object.freeze({
  [COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE]: {
    id: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
    label: 'Volume Dominance',
    shortLabel: 'Volume',
    description:
      'Met en évidence l’équipe au volume descriptif supérieur sur les 4 familles (y compris THROWS), sans connotation de qualité ni d’edge.'
  },
  [COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY]: {
    id: COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY,
    label: 'Performance Superiority',
    shortLabel: 'Supériorité',
    description:
      'Applique vert/rouge uniquement lorsque l’orientation statistique est justifiée (neutre sur THROWS / CONTEXT_DEPENDENT).'
  },
  [COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT]: {
    id: COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT,
    label: 'Matchup Support',
    shortLabel: 'Support / Conflits',
    description:
      'Compare le soutien contextuel relatif vs référence et signale en ambre les contradictions documentées (MD-2 annulation Total, divergence H2H vs contextuel). Une saturation MD-1 reste une alerte diagnostique distincte.'
  }
});

export const COMPRESSION_REGIME_LABELS = Object.freeze({
  HIGH_PRODUCTION_COMPRESSED_DOWNWARD: 'Production élevée compressée vers le bas',
  LOW_PRODUCTION_PULLED_UPWARD_TO_MEAN: 'Production faible relevée vers la moyenne',
  NEAR_ANCHOR_MINIMAL_COMPRESSION: 'Proche de l’ancre (compression minimale)',
  FALLBACK_TO_LEAGUE_MEAN: 'Repli vers la moyenne ligue'
});

export function formatCompressionRegimeLabel(code) {
  if (!code) return 'N/D';
  return COMPRESSION_REGIME_LABELS[code] || String(code).replace(/_/g, ' ');
}

export const NATIVE_SCOPE_STATE_META = Object.freeze({
  APPLICABLE: { label: 'Applicable', badgeClass: 'si-badge-native' },
  ACTIF: { label: 'Actif', badgeClass: 'si-badge-contextual' },
  INACTIF: { label: 'Inactif', badgeClass: 'si-badge-historical' },
  NON_APPLICABLE: { label: 'Non applicable', badgeClass: 'si-badge-derivation' },
  NON_PRODUIT: { label: 'Non produit', badgeClass: 'si-badge-derivation' },
  INDISPONIBLE: { label: 'Indisponible', badgeClass: 'si-badge-diagnostic' },
  STATUT_NON_DEMONTRE: { label: 'Non démontré', badgeClass: 'si-badge-contradiction' }
});

/**
 * Human-readable analytical labels for the 14 Native Mechanisms in V9 / SS-3G.
 * Raw source IDs and V9 role constants are always preserved for tooltips and auditability.
 */
export const NATIVE_MECHANISM_META = Object.freeze({
  additional_tactical_and_l5_mechanisms: {
    label: 'Mécanismes tactiques & L5 complémentaires',
    analyticalUtility: 'Contextualisation des duels H2H, de la pression surface et des profils latéraux.'
  },
  conversion_mismatch: {
    label: 'Écart de conversion offensive',
    analyticalUtility: 'Lecture exploratoire de l’écart entre volume de tirs et efficacité de finition.'
  },
  defensive_shield: {
    label: 'Bouclier défensif',
    analyticalUtility: 'Indice historique de résistance défensive (neutralisé dans L4).'
  },
  elo_and_opponent_quality: {
    label: 'Elo & difficulté des adversaires',
    analyticalUtility: 'Mise en contexte de la force relative et du calendrier récent L5.'
  },
  home_fortress: {
    label: 'Forteresse à domicile',
    analyticalUtility: 'Effet de lieu historique sur les buts (non appliqué aux marchés statistiques).'
  },
  justice_and_momentum: {
    label: 'Justice (xG) & Momentum',
    analyticalUtility: 'Régime contextuel descriptif pour croiser dynamique de forme et sur/sous-performance.'
  },
  match_openness: {
    label: 'Ouverture du match',
    analyticalUtility: 'Indicateur de rythme global ; actif sur Corners uniquement si FE-001 est publié.'
  },
  passing_proficiency: {
    label: 'Maîtrise des passes',
    analyticalUtility: 'Qualité de progression et de circulation de balle (Team Goals / Legacy).'
  },
  pressing: {
    label: 'Intensité de pressing',
    analyticalUtility: 'Pression haute routée géographiquement sur Goals L4 uniquement.'
  },
  set_piece_mismatch: {
    label: 'Asymétrie sur coups de pied arrêtés',
    analyticalUtility: 'Lecture exploratoire du danger sur balles arrêtées (Goals L4 uniquement).'
  },
  territorial_control: {
    label: 'Contrôle territorial',
    analyticalUtility: 'Domination spatiale dans le tiers adverse (composite Goals L4).'
  },
  trg_quality: {
    label: 'Qualité TRG',
    analyticalUtility: 'Qualité globale d’équipe dédiée au moteur Goals L4.'
  },
  wastefulness: {
    label: 'Gaspillage offensif (stérilité)',
    analyticalUtility: 'Repérage de volume de tirs élevé à faible conversion (legacy O-Shots / False Fav).'
  },
  xpoints_trajectory: {
    label: 'Trajectoire Expected Points (xPts)',
    analyticalUtility: 'Dynamique de performance attendue au classement (Goals L4 uniquement).'
  }
});

export const NATIVE_MECHANICAL_ROLE_LABELS = Object.freeze({
  ACTIVE_GOALS_L4_AND_WASTEFULNESS: 'Actif Goals L4 & détection gaspillage',
  ACTIVE_GOALS_L4_COMPOSITE_AND_WASTEFULNESS: 'Composite Goals L4 & gaspillage',
  ACTIVE_GOALS_L4_GEO_ROUTED: 'Actif Goals L4 (routage géographique)',
  ACTIVE_GOALS_L4_HOME_PRIOR_ONLY: 'Prior domicile Goals L4 uniquement',
  ACTIVE_GOALS_L4_KILL_SWITCH_AND_FE001_CORNERS_GLM: 'Goals L4, Kill-Switch & GLM Corners FE-001',
  ACTIVE_GOALS_L4_ONLY: 'Actif Goals L4 uniquement',
  ACTIVE_LEGACY_ANNIHILATION_ONLY_L4_NEUTRALIZED: 'Legacy Annihilation uniquement (neutralisé L4)',
  ACTIVE_LEGACY_STERILE_O_SHOTS_ELITE_AND_FALSE_FAV: 'Legacy Sterile O-Shots & False Fav',
  ACTIVE_TEAM_GOALS_ALPHA_AND_ANNIHILATION: 'Alpha Team Goals & Legacy Annihilation',
  ACTIVE_TRG_AND_1X2_STAGE_TRANSITION_DESCRIPTIVE_FOR_STATS: 'Actif TRG/1X2 · descriptif pour marchés stats',
  DESCRIPTIVE_CONTEXTUAL_ONLY: 'Descriptif / contextuel uniquement (inactif V9)',
  MIXED_H2H_ACTIVE_ALPHA_AND_UNUSED_LATENT_FEATURES: 'Mixte : actifs H2H/Alpha + features latentes inutilisées'
});

export function getNativeMechanismMeta(id, mechanicalRole) {
  const meta = NATIVE_MECHANISM_META[id];
  return {
    label: meta?.label || String(id || '—').replace(/_/g, ' '),
    analyticalUtility: meta?.analyticalUtility || 'Contexte analytique exploratoire.',
    v9RoleLabel: NATIVE_MECHANICAL_ROLE_LABELS[mechanicalRole] || String(mechanicalRole || '—').replace(/_/g, ' ')
  };
}

export const MD3_SOT_REGIME_LABELS = Object.freeze({
  ADVERSE_SOT_SUPPRESSION: 'Suppression SOT adverse',
  JOINT_VOLUME_AND_PRECISION_EXPANSION: 'Expansion conjointe volume & précision',
  OWN_LOW_ABSOLUTE_SOT: 'Faible volume SOT propre',
  PRECISION_DEFICIT_OVERRIDES_VOLUME: 'Déficit de précision dominant le volume',
  PRECISION_DRIVEN_SOT_EXPANSION: 'Expansion SOT tirée par la précision',
  VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT: 'Expansion portée par le volume malgré déficit de précision'
});

export function formatMd3SotRegimeLabel(code) {
  if (!code) return 'N/D';
  return MD3_SOT_REGIME_LABELS[code] || String(code).replace(/_/g, ' ').toLowerCase();
}

export const SIGNAL_GATE_GRADUATION_META = Object.freeze({
  L0_ORDINARY: {
    label: 'L0 · Ordinaire',
    shortLabel: 'L0 Ordinaire',
    badgeClass: 'si-badge-historical',
    description: 'Structure statistique dans la zone ordinaire, sans dépassement de seuil de graduation.'
  },
  L1_REMARKABLE_STRUCTURE: {
    label: 'L1 · Structure remarquable',
    shortLabel: 'L1 Remarquable',
    badgeClass: 'si-badge-contextual',
    description: 'Configuration statistique notable sans convergence complète L2.'
  },
  L2_CANDIDATE_SUPER_SIGNAL: {
    label: 'L2 · Candidat Super Signal',
    shortLabel: 'L2 Candidat',
    badgeClass: 'si-badge-native',
    description: 'Candidat Super Signal satisfaisant les critères exploratoires L2 (non confirmatoire).'
  },
  L3_QUALIFIED_SUPER_SIGNAL: {
    label: 'L3 · Qualifié',
    shortLabel: 'L3 Qualifié',
    badgeClass: 'si-badge-published',
    description: 'Signal qualifié L3 (aucun qualifié au checkpoint de référence).'
  },
  INSUFFICIENT_EVIDENCE: {
    label: 'Preuves insuffisantes',
    shortLabel: 'Insuffisant',
    badgeClass: 'si-badge-derivation',
    description: 'Support historique insuffisant ou opérandes manquants pour graduer.'
  }
});

export function getSignalGateGraduationMeta(code) {
  return (
    SIGNAL_GATE_GRADUATION_META[code] || {
      label: String(code || 'N/D').replace(/_/g, ' '),
      shortLabel: String(code || 'N/D'),
      badgeClass: 'si-badge-historical',
      description: 'Statut de graduation issu du contrat signal_gate_audit.'
    }
  );
}

export const SIGNAL_GATE_MECHANISM_LABELS = Object.freeze({
  ADVERSE_INDUCED_EXPANSION: 'Expansion induite par l’adversaire',
  ADVERSE_SOT_SUPPRESSION: 'Suppression SOT adverse',
  ASYMMETRIC_UNILATERAL_CONCENTRATION: 'Concentration unilatérale asymétrique',
  BILATERAL_COMPRESSION: 'Compression bilatérale',
  BILATERAL_EXPANSION: 'Expansion bilatérale',
  CONDITIONAL_ACCURACY_SURGE: 'Surperformance de précision conditionnelle',
  CONTEXTUAL_DIVERGENCE: 'Divergence contextuelle',
  HIGH_VOLUME_ORDINARY_ACCURACY: 'Volume élevé · précision ordinaire',
  INSUFFICIENT_SUPPORT: 'Support insuffisant',
  JOINT_EXPANSION: 'Expansion conjointe (production + concessions)',
  JOINT_VOLUME_AND_PRECISION_EXPANSION: 'Expansion conjointe volume & précision',
  NEUTRAL_OR_MIXED: 'Neutre ou mixte',
  ORDINARY_PRECISION: 'Précision ordinaire',
  OWN_LOW_ABSOLUTE_SOT: 'Faible volume SOT propre',
  OWN_PRODUCTION_REMARKABLE: 'Production propre remarquable',
  PRECISION_DEFICIT_OVERRIDES_VOLUME: 'Déficit de précision dominant le volume',
  PRECISION_DRIVEN_SOT_EXPANSION: 'Expansion SOT tirée par la précision',
  SUPPRESSION: 'Suppression bilatérale / adverse',
  TEAM_TOTAL_CANCELLATION: 'Annulation Team vs Total (MD-2)',
  VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT: 'Expansion volume malgré déficit de précision'
});

export function formatSignalGateMechanismLabel(code) {
  if (!code || code === '—') return '—';
  return SIGNAL_GATE_MECHANISM_LABELS[code] || String(code).replace(/_/g, ' ').toLowerCase();
}

export const SIGNAL_GATE_REASON_LABELS = Object.freeze({
  ADVERSE_SOT_SUPPRESSION_BELOW_P20: 'Suppression SOT adverse sous le 20e centile de référence',
  ADVERSE_SUPPRESSION_BELOW_P20: 'Suppression adverse sous le 20e centile de référence',
  COUPLED_SOT_DEEP_LOWER_TAIL_P15: 'SOT couplé dans la queue inférieure profonde (≤ P15)',
  COUPLED_SOT_DEEP_UPPER_TAIL_P85: 'SOT couplé dans la queue supérieure profonde (≥ P85)',
  DEEP_LOWER_TAIL_P15: 'Queue inférieure profonde (≤ P15)',
  DEEP_UPPER_TAIL_P85: 'Queue supérieure profonde (≥ P85)',
  JOINT_EXPANSION_WITH_HIGH_RATIO_OR_B1_SATURATION: 'Expansion conjointe avec ratio élevé ou cap de saturation B1',
  JOINT_EXPANSION_WITH_STABILITY_OR_CLOSED_GAME: 'Expansion conjointe avec profil stable ou match fermé',
  JOINT_EXPANSION_WITH_TERRITORIAL_SUPPORT: 'Expansion conjointe soutenue par la domination territoriale',
  JOINT_VOLUME_AND_PRECISION_Q4: 'Volume et précision conjointement dans le quartile supérieur (Q4)',
  NO_GLOBAL_BILATERAL_CONCENTRATION_OR_CANCELLATION_TRIGGER: 'Aucun déclencheur global de concentration bilatérale ou d’annulation',
  ORDINARY_VOLUME_AND_PRECISION: 'Volume et précision dans la plage ordinaire',
  PROVISIONAL_Q1_Q4_STRUCTURE_BELOW_L2_TAIL_OR_CONVERGENCE: 'Structure Q1/Q4 provisoire sous le seuil de queue ou de convergence L2',
  Q4_EXPANSION_WITH_B1_SATURATION_CAP: 'Expansion quartile supérieur (Q4) avec cap de saturation B1 atteint',
  SOT_REMARKABLE_STRUCTURE_PRESERVED_WITH_RESERVATIONS: 'Structure SOT remarquable conservée avec réserves analytiques',
  SUPPORT_BELOW_MIN_5_OR_MISSING_OPERANDS: 'Support inférieur au minimum (5 matchs) ou opérandes manquants',
  SUPPORT_BELOW_MIN_5_OR_MISSING_SOT_PAIRS: 'Support inférieur au minimum (5 matchs) ou paires SOT manquantes',
  WITHIN_CENTRAL_QUARTILE_BAND: 'Dans la bande centrale des quartiles (Q2–Q3)'
});

export function formatSignalGateReason(raw) {
  if (!raw || raw === '—') return '—';
  if (SIGNAL_GATE_REASON_LABELS[raw]) return SIGNAL_GATE_REASON_LABELS[raw];
  const s = String(raw);
  // Translate structured English rationale sentences from signal_gate_audit cleanly while keeping exact numbers
  let m = s.match(/^(HOME|AWAY) carries >=(\d+)% of expected ([A-Z]+) total \(side rank=([0-9.]+)\)\.?$/);
  if (m) {
    return `${m[1]} concentre ≥${m[2]}% du total attendu ${m[3]} (rang côté = ${m[4]}).`;
  }
  m = s.match(/^Both sides (above|below) reference with paired_reference_rank=([0-9.]+)\.?$/);
  if (m) {
    return `Les deux équipes ${m[1] === 'above' ? 'au-dessus' : 'en dessous'} de la référence (rang apparié = ${m[2]}).`;
  }
  m = s.match(/^Substantive opposite-side deltas cancel inside Match Total \(rate=([0-9.]+)\)\.?$/);
  if (m) {
    const pct = (parseFloat(m[1]) * 100).toFixed(1);
    return `Écarts opposés substantiels s’annulant dans le Total du match (taux = ${pct}%).`;
  }
  return s;
}

export const CONDITIONAL_DRIVER_LABELS = Object.freeze({
  B1_SATURATION_CAP_HIT_PRE_COMPRESSION_HIGHER: 'Cap de saturation B1 atteint (moyenne pré-compression plus élevée)',
  CONTEXTUAL_ESTIMATOR_ABOVE_NATIVE_B1_LAMBDA: 'Estimateur contextuel supérieur au λ natif B1',
  HIGH_PRODUCTION_COMPRESSED_DOWNWARD_IN_B1: 'Production élevée compressée vers le bas dans B1',
  POSITIVE_OPPONENT_CONCESSION_INCREMENT: 'Adversaire concédant davantage que la référence (amplification)',
  CONTEXTUAL_ESTIMATOR_BELOW_NATIVE_B1_LAMBDA: 'Estimateur contextuel inférieur au λ natif B1',
  LOW_PRODUCTION_PULLED_UPWARD_TO_MEAN_IN_B1: 'Production faible relevée vers la moyenne dans B1',
  NEGATIVE_OPPONENT_RESISTANCE_INCREMENT: 'Adversaire concédant moins que la référence (résistance)',
  RELATIVE_H2H_DOMINANCE_WITHOUT_LAMBDA_ATTAINMENT_SUPPORT: 'Dominance H2H relative sans soutien d’atteinte du λ'
});

export function getConditionalDriverLabel(code) {
  if (!code) return '—';
  return CONDITIONAL_DRIVER_LABELS[code] || String(code).replace(/_/g, ' ').toLowerCase();
}

export function formatContextStatusLabel(rawStatus) {
  if (!rawStatus) return 'N/D';
  const map = {
    UNDERVALUED: 'Undervalued',
    LUCKY: 'Lucky',
    FAIR: 'Fair',
    FIRE: 'Fire',
    HOT: 'Hot',
    NEUTRAL: 'Neutral',
    COLD: 'Cold',
    ICE: 'Ice'
  };
  return map[rawStatus] || String(rawStatus);
}

/**
 * Formats a comparative numeric pair with adaptive decimal precision ONLY when
 * two distinct raw values would otherwise round to the exact same displayed text.
 * Never introduces any statistical equality threshold; purely truthful display precision.
 */
export function formatAdaptiveMetricPair(homeVal, awayVal, defaultDigits = 1, maxDigits = 4) {
  const hOk = typeof homeVal === 'number' && Number.isFinite(homeVal);
  const aOk = typeof awayVal === 'number' && Number.isFinite(awayVal);
  if (!hOk && !aOk) return { hText: 'N/D', aText: 'N/D', digits: defaultDigits };
  let digits = defaultDigits;
  if (hOk && aOk && homeVal !== awayVal) {
    while (digits < maxDigits && homeVal.toFixed(digits) === awayVal.toFixed(digits)) {
      digits += 1;
    }
  }
  return {
    hText: hOk ? homeVal.toFixed(digits) : 'N/D',
    aText: aOk ? awayVal.toFixed(digits) : 'N/D',
    digits
  };
}

export function formatMetricNum(value, digits = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function formatSignedDelta(value, digits = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}`;
}

export function formatRelativePct(ratio) {
  if (typeof ratio !== 'number' || !Number.isFinite(ratio)) return '—';
  const pct = ratio * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

export function getToneCssVar(tone) {
  switch (tone) {
    case 'better':
      return 'var(--si-sup-better)';
    case 'worse':
      return 'var(--si-sup-worse)';
    case 'equal':
      return 'var(--si-sup-equal)';
    case 'warning':
      return 'var(--si-sup-warning)';
    default:
      return 'var(--si-sup-muted)';
  }
}

/**
 * J5 Presentation Metadata — Strictly semantic & non-predictive labels
 */
export const MULTIPLIER_STATE_META = Object.freeze({
  AMPLIFICATION: {
    label: 'Amplification (> 1.00)',
    shortLabel: 'Amplification',
    colorVar: 'var(--si-mult-amp)',
    badgeClass: 'si-badge-mult-amp'
  },
  ATTENUATION: {
    label: 'Atténuation (< 1.00)',
    shortLabel: 'Atténuation',
    colorVar: 'var(--si-mult-att)',
    badgeClass: 'si-badge-mult-att'
  },
  NEUTRAL_EXACT: {
    label: 'Neutre exact (= 1.00)',
    shortLabel: 'Neutre = 1.00',
    colorVar: 'var(--si-sup-equal)',
    badgeClass: 'si-badge-historical'
  },
  NEUTRALIZED: {
    label: 'Neutralisé en L4',
    shortLabel: 'Neutralisé',
    colorVar: 'var(--si-sup-warning)',
    badgeClass: 'si-badge-contradiction'
  },
  HOME_ONLY_NA: {
    label: 'Exclusivement HOME (N/A AWAY)',
    shortLabel: 'HOME seul.',
    colorVar: 'var(--si-sup-muted)',
    badgeClass: 'si-badge-derivation'
  },
  ABSENT: {
    label: 'Absent / Non publié',
    shortLabel: 'Absent',
    colorVar: 'var(--si-sup-muted)',
    badgeClass: 'si-badge-derivation'
  }
});

export const EVIDENCE_CELL_STATE_META = Object.freeze({
  DESCRIPTIVE_SUPPORT: {
    label: 'Soutien descriptif',
    shortLabel: 'Soutien',
    colorVar: 'var(--si-ev-support)',
    bgVar: 'var(--si-ev-support-bg)'
  },
  OPPOSITION: {
    label: 'Opposition descriptive',
    shortLabel: 'Opposition',
    colorVar: 'var(--si-ev-oppose)',
    bgVar: 'var(--si-ev-oppose-bg)'
  },
  DOCUMENTED_CONTRADICTION: {
    label: 'Contradiction documentée',
    shortLabel: 'Contradiction',
    colorVar: 'var(--si-sup-warning)',
    bgVar: 'var(--si-ev-contra-bg)'
  },
  MIXED_CONTEXT: {
    label: 'Contexte mixte',
    shortLabel: 'Mixte',
    colorVar: 'var(--si-ev-mixed)',
    bgVar: 'var(--si-ev-mixed-bg)'
  },
  INFORMATIONAL_DEPENDENCY: {
    label: 'Dépendance informationnelle',
    shortLabel: 'Dépendance',
    colorVar: 'var(--si-ev-dep)',
    bgVar: 'var(--si-ev-dep-bg)'
  },
  NON_COMPARABLE: {
    label: 'Non comparable',
    shortLabel: 'Non comp.',
    colorVar: 'var(--si-sup-muted)',
    bgVar: 'var(--pi-bg-well)'
  },
  INSUFFICIENT_DATA: {
    label: 'Données insuffisantes / non chargé',
    shortLabel: 'Insuffisant',
    colorVar: 'var(--si-sup-muted)',
    bgVar: 'transparent'
  }
});

export const DEPTH_5B_STATUS_META = Object.freeze({
  CORE_COMPATIBLE: {
    label: 'Core Compatible (5B)',
    shortLabel: 'Core 5B',
    badgeClass: 'si-badge-contextual'
  },
  TAIL_EXTENSION_COMPATIBLE: {
    label: 'Tail Extension Compatible (5B)',
    shortLabel: 'Tail 5B',
    badgeClass: 'si-badge-native'
  },
  MATERIAL_MECHANISM_CONTRADICTION: {
    label: 'Contradiction Mécanique (5B)',
    shortLabel: 'Contradiction',
    badgeClass: 'si-badge-contradiction'
  },
  INSUFFICIENT_EVIDENCE_OR_UNFAVORABLE_PRESSURE: {
    label: 'Insuffisant / Pression défavorable',
    shortLabel: 'Insuffisant / Déf.',
    badgeClass: 'si-badge-historical'
  },
  INSUFFICIENT_EVIDENCE: {
    label: 'Preuves insuffisantes',
    shortLabel: 'Insuffisant',
    badgeClass: 'si-badge-derivation'
  }
});

export const SIGNAL_ORIGIN_META = Object.freeze({
  LEGACY_ENRICHED: { label: 'Legacy Enrichi (V9)', shortLabel: 'LEGACY_ENRICHED', badgeClass: 'si-badge-published' },
  STATISTICAL_CANDIDATE: { label: 'Candidat Statistique', shortLabel: 'STATISTICAL_CANDIDATE', badgeClass: 'si-badge-native' },
  CROSS_FAMILY_CANDIDATE: { label: 'Candidat Cross-Family', shortLabel: 'CROSS_FAMILY_CANDIDATE', badgeClass: 'si-badge-contextual' }
});

/**
 * Human-readable analytical labels for native V9 Super Signal flags (Scanner UX harmonization).
 * Raw flag codes are ALWAYS preserved as internal values and in title tooltips.
 */
export const NATIVE_SUPER_SIGNAL_LABELS = Object.freeze({
  H_MINUS_25_ANNIHILATION: { label: 'Annihilation (-2.5)', badge: 'Annihilation' },
  U25_STERILE_DOMINATION: { label: 'Domination stérile (U2.5)', badge: 'Stérile' },
  O15_ELITE: { label: 'Over 1.5 Élite', badge: 'O1.5 Élite' },
  O_SHOTS_ELITE: { label: 'Shots Élite', badge: 'Shots Élite' },
  O_CORNERS_ELITE: { label: 'Corners Élite', badge: 'Corners Élite' },
  FAV_O25_STORM: { label: 'Tempête offensive (Fav. O2.5)', badge: 'O2.5 Storm' }
});

export function getNativeSignalLabel(flag, { short = false } = {}) {
  const meta = NATIVE_SUPER_SIGNAL_LABELS[flag];
  if (!meta) return flag;
  return short ? meta.badge : meta.label;
}

export const SCANNER_SORT_LABELS = Object.freeze({
  max_asymmetry: 'Plus forte asymétrie',
  family_asymmetry: 'Asymétrie',
  family_global: 'Volume global',
  l2_count: 'Nombre de candidats L2',
  kickoff: 'Coup d’envoi (horaire)',
  league: 'Ligue (A→Z)'
});

export const REGIME_CROSS_READABLE_LABELS = Object.freeze({
  ALL: 'Tous les croisements',
  HOME_UNDERVALUED_VS_AWAY_LUCKY: 'Dom. Undervalued × Ext. Lucky',
  HOME_LUCKY_VS_AWAY_UNDERVALUED: 'Dom. Lucky × Ext. Undervalued',
  ANY_DISCORDANT: 'Au moins un régime discordant',
  OPPOSITE_MOMENTUM_EXTREMES: 'Momentum opposés (Fire/Hot × Cold/Ice)',
  ANY_FALLBACK_OR_NON_CANONICAL: 'Zéro de repli ou hors 15 combos'
});

export function formatMacroRegimePairLabel(raw) {
  if (!raw || typeof raw !== 'string') return '';
  if (REGIME_CROSS_READABLE_LABELS[raw]) return REGIME_CROSS_READABLE_LABELS[raw];
  return raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase())
    .replace(' X ', ' × ');
}

export function formatMultiplierFactor(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return val.toFixed(4);
}

export function formatMultiplierDeltaFrom1(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  const d = val - 1.0;
  const sign = d > 0 ? '+' : '';
  return `${sign}${(d * 100).toFixed(2)}%`;
}

export function getContextSideBadgeMeta(sideCtx) {
  if (!sideCtx) {
    return {
      label: 'N/D',
      rawJustice: null,
      rawMomentum: null,
      isFallbackZero: false,
      isNonCanonical: false,
      tone: 'insufficient'
    };
  }
  const j = sideCtx.raw_justice_status || 'MISSING';
  const m = sideCtx.raw_momentum_status || 'MISSING';
  const isFallbackZero = Boolean(sideCtx.is_fallback_zero_justice || sideCtx.is_fallback_zero_momentum);
  const isNonCanonical = sideCtx.is_canonical_15_combo === false;
  let tone = 'insufficient';
  if (isFallbackZero || isNonCanonical) {
    tone = 'fragile';
  } else if (j === 'UNDERVALUED' && (m === 'FIRE' || m === 'HOT')) {
    tone = 'strong';
  } else if (j === 'LUCKY' && (m === 'COLD' || m === 'ICE')) {
    tone = 'contradicted';
  } else if (j === 'FAIR' && m === 'NEUTRAL') {
    tone = 'insufficient';
  } else {
    tone = 'conditional';
  }
  return {
    label: `${j} · ${m}`,
    rawJustice: j,
    rawMomentum: m,
    isFallbackZero,
    isNonCanonical,
    tone
  };
}

/**
 * Semantic text-only color classes for Justice regimes (Dark & Light contrast-tuned).
 * Represents contextual regimes only — NOT betting recommendations.
 * Never assigns a favorable color to EARLY_SEASON, fallback zero, or unavailable states.
 */
export function getJusticeColorClass(rawStatus, isFallbackZero = false) {
  if (isFallbackZero) return 'text-[var(--pi-text-dim)] italic';
  const key = String(rawStatus || '').trim().toUpperCase();
  if (key === 'UNDERVALUED') return 'text-emerald-700 dark:text-emerald-400 font-semibold';
  if (key === 'FAIR') return 'text-slate-600 dark:text-slate-400';
  if (key === 'LUCKY') return 'text-amber-700 dark:text-amber-400 font-semibold';
  return 'text-[var(--pi-text-dim)] italic';
}

/**
 * Semantic text-only color classes for Momentum regimes (Dark & Light contrast-tuned).
 * Represents contextual regimes only — NOT betting recommendations.
 * Never assigns a favorable color to EARLY_SEASON, fallback zero, or unavailable states.
 */
export function getMomentumColorClass(rawStatus, isFallbackZero = false) {
  if (isFallbackZero) return 'text-[var(--pi-text-dim)] italic';
  const key = String(rawStatus || '').trim().toUpperCase();
  if (key === 'FIRE') return 'text-rose-600 dark:text-rose-400 font-semibold';
  if (key === 'HOT') return 'text-orange-600 dark:text-orange-400 font-semibold';
  if (key === 'NEUTRAL') return 'text-slate-600 dark:text-slate-400';
  if (key === 'COLD') return 'text-blue-600 dark:text-blue-400 font-semibold';
  if (key === 'ICE') return 'text-cyan-700 dark:text-cyan-300 font-semibold';
  return 'text-[var(--pi-text-dim)] italic';
}

export const RADAR_MODE_META = Object.freeze([
  {
    id: 'statistical_strength',
    label: 'Statistical Strength',
    shortLabel: 'Force Stat.',
    description: 'Production propre saison venue normalisée par la référence venue (SHOTS, SOT direct MD-3, CORNERS, THROWS).'
  },
  {
    id: 'offensive_profile',
    label: 'Offensive Profile',
    shortLabel: 'Offensif',
    description: 'Volume offensif propre (SHOTS, SOT, CORNERS), précision conditionnelle C1/C0 et forme L5 WMA rapportés à leurs références.'
  },
  {
    id: 'defensive_profile',
    label: 'Defensive Profile',
    shortLabel: 'Défensif',
    description: 'Concessions propres subies / référence (ratios natifs sans transformation 2 - r). Rayon plus bas = meilleure résistance (LOWER_IS_BETTER).'
  },
  {
    id: 'recent_form_l5',
    label: 'Recent Form L5',
    shortLabel: 'Forme L5',
    description: 'Moyenne pondérée L5 ligue (TARGET_LEAGUE_L5_MIXED_VENUE) rapportée à league_mean_anchor (FE Tactical Gold).'
  },
  {
    id: 'opponent_interaction',
    label: 'Opponent Interaction',
    shortLabel: 'Interaction Adv.',
    description: 'Opportunités concédées par l’adversaire miroir / référence venue (amplification vs résistance par famille).'
  },
  {
    id: 'native_model_profile',
    label: 'Native Model Profile',
    shortLabel: 'Modèle Natif B1',
    description: 'Lambda publié Team B1 (V9) rapporté à son ancre native league_mean_anchor.'
  },
  {
    id: 'contextual_estimate_profile',
    label: 'Contextual Estimate Profile',
    shortLabel: 'Contextuel SS-RCS',
    description: 'Estimateur contextuel (SS-3B / MD-3 / SS-3C / SS-3D) rapporté à sa référence venue (ou common_reference_sot).'
  },
  {
    id: 'pre_compression_profile',
    label: 'Pre-Compression Profile',
    shortLabel: 'Pré-Compression',
    description: 'Moyenne source pré-compression MD-1 rapportée à league_mean_anchor (diagnostic contrefactuel, NON prédiction validée).'
  }
]);

export const TRIPLE_RADAR_REF_MODES = Object.freeze({
  COMMON_REFERENCE: 'COMMON_REFERENCE',
  NATIVE_REFERENCE: 'NATIVE_REFERENCE'
});

export const TRIPLE_RADAR_REF_MODE_META = Object.freeze({
  [TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE]: {
    id: 'COMMON_REFERENCE',
    label: 'Common Reference Comparison',
    shortLabel: 'Référence Commune',
    description:
      'Normalise Historical, Native B1 et Contextual par la même référence par famille (venue_reference / direct_reference_mean_sot) sur une échelle synchronisée, après contrôle d’unité.'
  },
  [TRIPLE_RADAR_REF_MODES.NATIVE_REFERENCE]: {
    id: 'NATIVE_REFERENCE',
    label: 'Native Reference Comparison',
    shortLabel: 'Références Natives',
    description:
      'Conserve l’ancre propre à chaque producteur (venue_reference, league_mean_anchor, direct_reference_mean_sot, common_reference_sot) sans forcer une comparabilité d’échelle.'
  }
});

export const SI_WORKSPACE_TABS = Object.freeze([
  {
    id: 'scanner',
    label: 'Statistical Scanner',
    shortLabel: 'Scanner',
    milestone: 'J2',
    summary: 'Vue portefeuille haute densité, filtres persistants multi-familles et chargement sélectif par ligue.'
  },
  {
    id: 'investigation',
    label: 'Match Investigation',
    shortLabel: 'Investigation',
    milestone: 'J3 / J5',
    summary: 'Laboratoire comparatif HOME/AWAY/GLOBAL : Team & Market Comparison, Match DNA 4-couches, Conditional Expressions, Mechanisms & Evidence.'
  },
  {
    id: 'diagnostics',
    label: 'Unified Model Diagnostics',
    shortLabel: 'Diagnostics',
    milestone: 'J4',
    summary: 'Isolation Goals L4 / L3 AUC, chaîne pré-compression MD-1, réconciliation Total vs Team B1, FE-001, MD-2..MD-7 et pont natif V9.'
  }
]);

export const SI_PLANNED_DIMENSIONS = Object.freeze({
  scanner: [
    {
      id: 'scanner_table',
      title: 'Table comparative multi-rencontres (1 ligne = 1 match)',
      milestone: 'J2',
      detail: 'En-têtes et colonnes fixes, 6 Super Signals natifs vs L2/L1 SS-3G, alertes MD-1 / MD-2 / Mixtes O/U et régimes Match DNA.'
    },
    {
      id: 'scanner_filters',
      title: 'Filtres persistants & scan multi-ligues opt-in',
      milestone: 'J2',
      detail: 'Filtrage par famille (SHOTS/SOT/CORNERS/THROWS), scope (HOME/AWAY/GLOBAL), graduation (L0–L3), capture temporelle et chargement borné opt-in (16 ligues).'
    }
  ],
  investigation: [
    {
      id: 'team_comparison',
      title: 'Team Comparison (HOME vs AWAY)',
      milestone: 'J3',
      detail: 'Production propre vs concessions adverses, quantiles miroirs q20/q50/q80/IQR, SS_RCS_CONTEXTUAL vs Lambda natif Team B1.'
    },
    {
      id: 'market_comparison',
      title: 'Market Comparison (Team vs Total vs H2H)',
      milestone: 'J3',
      detail: 'Réconciliation Team B1 Sum vs Match Total (V9_B1 / FE001_PUBLISHED), H2H natif avec garde-fou égalités, lignes 4 / 5A / 5B et annulation MD-2.'
    },
    {
      id: 'match_dna',
      title: 'Match DNA (4 couches · 100 % des matchs)',
      milestone: 'J3',
      detail: 'L1 Team Statistical DNA (+ MD-5), L2 Contextual Regime (15 combos FE+V9, MD-7), L3 Opponent Interaction (MD-4, MD-6), L4 Resultant Match Structure.'
    },
    {
      id: 'conditional_expressions',
      title: 'Conditional Expressions (Matrice Axe F)',
      milestone: 'J3',
      detail: 'Atteinte Y >= ceil(lambda), dépassement strict et +1/+2/+3 unités avec distinction stricte NATIVE_PUBLISHED_TEAM_B1 vs ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED.'
    },
    {
      id: 'mechanism_intelligence',
      title: 'Mechanism Intelligence',
      milestone: 'J5',
      detail: 'Signaux enrichis (LEGACY_ENRICHED, STATISTICAL_CANDIDATE, CROSS_FAMILY_CANDIDATE), gardes SHOTS/SOT et 14 mécanismes natifs.'
    },
    {
      id: 'evidence_contradictions',
      title: 'Evidence & Contradictions',
      milestone: 'J5',
      detail: 'Contradictions 5B, divergences Shots/SOT, zéros de repli FE, statuts hors 15 combos et chargement ponctuel Series↔V9.'
    }
  ],
  diagnostics: [
    {
      id: 'epistemic_isolation',
      title: 'Isolation Goals L4 / L3 AUC vs Marchés Statistiques B1',
      milestone: 'J4',
      detail: 'Démonstration explicite goals_l3_auc_regulator_applicable=false et séparation Calibration_Diagnostics Goals vs Prop_Bets / Team_Stat_Markets.'
    },
    {
      id: 'md1_waterfall',
      title: 'Chaîne pré-compression MD-1 & Contrefactuels',
      milestone: 'J4',
      detail: 'Raw Venue Mean -> sigma_floor -> Clip (±2.0) -> Shrink (0.75) -> Round -> Lambda B1, saturation_cap_hit et ratio de rétention.'
    },
    {
      id: 'reconciliation_fe001',
      title: 'Réconciliation Total vs Team B1, FE-001 & MD-2..MD-7',
      milestone: 'J4',
      detail: 'Écarts à étape numérique identique (V9_B1 unrounded, floor, FE-001 delta, Shots OM shrink) et audit de continuité Slice 1 -> Slice 2A.'
    }
  ]
});

export function getCaptureCategoryMeta(category) {
  switch (category) {
    case 'PROSPECTIVE_PRE_KICKOFF_ELIGIBLE':
      return {
        label: 'PROSPECTIVE PRE-KICKOFF',
        shortLabel: 'Prospective',
        tone: 'strong',
        isProspective: true,
        description: 'Capture scellée avant kickoff sur source PIT vérifiée (admissible cohorte prospective).'
      };
    case 'PRE_KICKOFF_PIT_UNVERIFIED':
      return {
        label: 'PRE-KICKOFF (PIT UNVERIFIED)',
        shortLabel: 'Pré-kickoff · PIT non vérifié',
        tone: 'conditional',
        isProspective: false,
        description: 'Capture avant kickoff mais provenance PIT amont non vérifiée (non admissible cohorte prospective).'
      };
    case 'LATE_POST_KICKOFF_CAPTURE':
      return {
        label: 'LATE_POST_KICKOFF_CAPTURE',
        shortLabel: 'Capture tardive (Post-Kickoff)',
        tone: 'fragile',
        isProspective: false,
        description: 'Scellé après kickoff : analyse exploratoire uniquement, non admissible en cohorte prospective.'
      };
    case 'HISTORICAL_REPLAY_CAPTURE':
      return {
        label: 'HISTORICAL_REPLAY_CAPTURE',
        shortLabel: 'Replay historique',
        tone: 'insufficient',
        isProspective: false,
        description: 'Exécution issue d’un replay historique (non prospective).'
      };
    case 'SIMULATED_CLOCK_NON_PROSPECTIVE':
      return {
        label: 'SIMULATED_CLOCK_NON_PROSPECTIVE',
        shortLabel: 'Horloge simulée',
        tone: 'contradicted',
        isProspective: false,
        description: 'Horloge simulée détectée : strictement non prospective.'
      };
    default:
      return {
        label: category || 'CAPTURE_UNKNOWN',
        shortLabel: 'Capture indéterminée',
        tone: 'insufficient',
        isProspective: false,
        description: 'Statut de capture temporelle non renseigné.'
      };
  }
}

export function getSourceStatusMeta(status) {
  switch (status) {
    case 'AVAILABLE':
      return { label: 'Disponible', tone: 'strong' };
    case 'PARTIAL':
      return { label: 'Partiel', tone: 'fragile' };
    case 'ON_DEMAND':
      return { label: 'À la demande', tone: 'conditional' };
    case 'UNAVAILABLE_SESSION':
      return { label: 'Absent (RUN)', tone: 'insufficient' };
    case 'NOT_PUBLISHED_WEB':
      return { label: 'Hors Web', tone: 'insufficient' };
    default:
      return { label: status || 'Inconnu', tone: 'insufficient' };
  }
}

export function formatBytesCompact(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortSha(sha, len = 12) {
  if (typeof sha !== 'string' || !sha.trim()) return '—';
  return sha.trim().slice(0, len);
}

export function formatUtcCompact(iso) {
  if (typeof iso !== 'string' || !iso.trim()) return '—';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  return new Date(ts).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

let cachedDefaultTimeZone = null;
const kickoffFormatterCache = new Map();

export function resolveDisplayTimeZone(timeZone = undefined) {
  if (typeof timeZone === 'string' && timeZone.trim()) return timeZone.trim();
  if (cachedDefaultTimeZone !== null) return cachedDefaultTimeZone;
  try {
    cachedDefaultTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  } catch {
    cachedDefaultTimeZone = 'Local';
  }
  return cachedDefaultTimeZone;
}

function getCachedKickoffFormatter(timeZone) {
  const key = timeZone || '__LOCAL__';
  if (kickoffFormatterCache.has(key)) return kickoffFormatterCache.get(key);
  const opts = {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  };
  if (timeZone) opts.timeZone = timeZone;
  const fmt = new Intl.DateTimeFormat('en-GB', opts);
  if (kickoffFormatterCache.size > 32) kickoffFormatterCache.clear();
  kickoffFormatterCache.set(key, fmt);
  return fmt;
}

/**
 * Presentation-only local kickoff formatter (24h, DST-aware, date-rollover-aware).
 * Output format: "DD/MM · HH:mm" (no UTC suffix). Never mutates source timestamps.
 * Falls back to '' for missing or invalid dates.
 */
export function formatLocalKickoffCompact(iso, { timeZone = undefined } = {}) {
  if (typeof iso !== 'string' || !iso.trim()) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const d = new Date(ts);
  try {
    const parts = getCachedKickoffFormatter(timeZone).formatToParts(d);
    const byType = {};
    for (const p of parts) byType[p.type] = p.value;
    if (!byType.day || !byType.month || !byType.hour || !byType.minute) return '';
    return `${byType.day}/${byType.month} · ${byType.hour}:${byType.minute}`;
  } catch {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} · ${hh}:${mi}`;
  }
}

/**
 * Tooltip preserving original UTC timestamp alongside local display time and timezone.
 */
export function formatKickoffTooltip(iso, { timeZone = undefined } = {}) {
  const localText = formatLocalKickoffCompact(iso, { timeZone });
  if (!localText) return '';
  const tz = resolveDisplayTimeZone(timeZone);
  return `Coup d’envoi local : ${localText} (${tz}) · Source UTC : ${formatUtcCompact(iso)}`;
}

export function parseSs3gRunLabel(runId) {
  if (typeof runId !== 'string' || !runId.trim()) return 'RUN inconnu';
  const cleaned = runId.replace(/^Run_matches-to-predict_/i, '').replace(/___.*$/, '');
  return cleaned.replace(/_/g, ' ');
}

export function groupSs3gLeaguesCanonically(leagues = []) {
  const orderedGroupKeys = [
    'TOP_7_EUROPE',
    'SECOND_TIERS_EUROPE',
    'OTHER_EUROPE',
    'AMERICAS',
    'ASIA'
  ];
  const groupsMap = new Map();
  for (const key of orderedGroupKeys) {
    const def = LEAGUE_GROUPS[key] || { label: key, description: key };
    groupsMap.set(key, { id: key, label: def.label, leagues: [] });
  }
  const other = { id: 'AUTRES_LIGUES', label: 'Autres Ligues', leagues: [] };

  for (const item of Array.isArray(leagues) ? leagues : []) {
    const gid = getLeagueGroupId(item.league);
    if (groupsMap.has(gid)) {
      groupsMap.get(gid).leagues.push(item);
    } else {
      other.leagues.push(item);
    }
  }

  const result = orderedGroupKeys
    .map(k => groupsMap.get(k))
    .filter(g => g.leagues.length > 0);
  if (other.leagues.length > 0) result.push(other);
  return result;
}
