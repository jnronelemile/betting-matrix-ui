/**
 * TITANIUM WEB — Super Signals Visual & Knowledge Reference (WEB-024)
 *
 * Single canonical client-side pedagogical & visual reference for all:
 * - 21 functional Super Signal types
 * - 35 oriented identifiers (6 Classic V9 + 12 Monofamilles SIE + 12 Cross-Market Team + 5 Cross-Market Global)
 * - Every implemented producer mechanism & variant
 * - Three pedagogical levels: N1 (tooltip/popover), N2 (structured analytical), N3 (formulas, examples, validation)
 * - Analytical CTSO investigation leads mapped to the 7 EVAL-002 axes
 *
 * Strict invariants (Amendments A1, A2, A3):
 * - Zero predictive recalculation, zero activation-engine reimplementation, zero invented thresholds.
 * - Zero runtime dependency on `scratch/`.
 * - Zero hardcoded temporary batch counts (e.g. Week-05) and zero hardcoded L3 = 0 state.
 * - Strictly separates documentary metadata (`constructionFamilies`, `producedFamilies`,
 *   `nativeExpressions`, `complementaryMarkets`) from WEB-021 filter predicates.
 * - Preserves full fidelity on exploratory results (including unfavorable Week-03 SOT notes).
 */

import { CANONICAL_SUPER_SIGNALS_CATALOG, NATIVE_V9_SUPER_SIGNAL_META } from './sieSignals.js';
import { formatSignalGateReason } from './statisticalIntelligencePresentation.js';
import { getDocEntry } from './statisticalIntelligenceDocumentation.js';

export const CTSO_AXES = Object.freeze({
  1: { id: 1, label: 'Dominance relative', short: 'Axe 1 · Dominance' },
  2: { id: 2, label: 'Production absolue', short: 'Axe 2 · Absolu' },
  3: { id: 3, label: 'Atteinte du lambda', short: 'Axe 3 · Atteinte λ' },
  4: { id: 4, label: 'Surperformance conditionnelle', short: 'Axe 4 · λ + m' },
  5: { id: 5, label: 'Profondeur des lignes', short: 'Axe 5 · Profondeur' },
  6: { id: 6, label: 'Interactions', short: 'Axe 6 · Interactions' },
  7: { id: 7, label: 'Contradictions', short: 'Axe 7 · Contradictions' },
});

/**
 * Harmonized family palette (Dark & Light WCAG-safe).
 * Never encodes a betting recommendation or value judgment.
 */
export const SUPER_SIGNAL_FAMILY_STYLES = Object.freeze({
  GOALS: {
    id: 'GOALS',
    label: 'Goals',
    accentLight: '#059669',
    accentDark: '#34D399',
    cardClass: 'border-emerald-500/35 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.10] text-emerald-900 dark:text-emerald-100',
    railClass: 'bg-emerald-500',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
    activeCellClass: 'border-emerald-500 bg-emerald-500/[0.13] dark:bg-emerald-500/[0.18] ring-1 ring-emerald-500/30',
    l1CellClass: 'border-emerald-500/45 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.04]',
    dotClass: 'bg-emerald-500',
  },
  SHOTS: {
    id: 'SHOTS',
    label: 'Shots',
    accentLight: '#EA580C',
    accentDark: '#FB923C',
    cardClass: 'border-orange-500/35 bg-orange-500/[0.07] dark:bg-orange-500/[0.10] text-orange-950 dark:text-orange-100',
    railClass: 'bg-orange-500',
    iconClass: 'text-orange-600 dark:text-orange-400',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35',
    activeCellClass: 'border-orange-500 bg-orange-500/[0.13] dark:bg-orange-500/[0.18] ring-1 ring-orange-500/30',
    l1CellClass: 'border-orange-500/45 bg-orange-500/[0.03] dark:bg-orange-500/[0.04]',
    dotClass: 'bg-orange-500',
  },
  SOT: {
    id: 'SOT',
    label: 'SOT',
    accentLight: '#E14D5C',
    accentDark: '#FB7185',
    cardClass: 'border-[#E14D5C]/35 dark:border-[#FB7185]/35 bg-[#E14D5C]/[0.07] dark:bg-[#FB7185]/[0.10] text-[#7A1D28] dark:text-[#FFE4E8]',
    railClass: 'bg-[#E14D5C] dark:bg-[#FB7185]',
    iconClass: 'text-[#C83B4A] dark:text-[#FB7185]',
    badgeClass: 'bg-[#E14D5C]/15 dark:bg-[#FB7185]/15 text-[#B42F3E] dark:text-[#FDA4AF] border-[#E14D5C]/35 dark:border-[#FB7185]/35',
    activeCellClass: 'border-[#E14D5C] dark:border-[#FB7185] bg-[#E14D5C]/[0.13] dark:bg-[#FB7185]/[0.18] ring-1 ring-[#E14D5C]/30 dark:ring-[#FB7185]/30',
    l1CellClass: 'border-[#E14D5C]/45 dark:border-[#FB7185]/45 bg-[#E14D5C]/[0.03] dark:bg-[#FB7185]/[0.04]',
    dotClass: 'bg-[#E14D5C] dark:bg-[#FB7185]',
  },
  CORNERS: {
    id: 'CORNERS',
    label: 'Corners',
    accentLight: '#0284C7',
    accentDark: '#38BDF8',
    cardClass: 'border-sky-500/35 bg-sky-500/[0.07] dark:bg-sky-500/[0.10] text-sky-950 dark:text-sky-100',
    railClass: 'bg-sky-500',
    iconClass: 'text-sky-600 dark:text-sky-400',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
    activeCellClass: 'border-sky-500 bg-sky-500/[0.13] dark:bg-sky-500/[0.18] ring-1 ring-sky-500/30',
    l1CellClass: 'border-sky-500/45 bg-sky-500/[0.03] dark:bg-sky-500/[0.04]',
    dotClass: 'bg-sky-500',
  },
  THROWS: {
    id: 'THROWS',
    label: 'Throws',
    accentLight: '#0D9488',
    accentDark: '#2DD4BF',
    cardClass: 'border-teal-500/35 bg-teal-500/[0.07] dark:bg-teal-500/[0.10] text-teal-950 dark:text-teal-100',
    railClass: 'bg-teal-500',
    iconClass: 'text-teal-600 dark:text-teal-400',
    badgeClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35',
    activeCellClass: 'border-teal-500 bg-teal-500/[0.13] dark:bg-teal-500/[0.18] ring-1 ring-teal-500/30',
    l1CellClass: 'border-teal-500/45 bg-teal-500/[0.03] dark:bg-teal-500/[0.04]',
    dotClass: 'bg-teal-500',
  },
  CROSS_MARKET: {
    id: 'CROSS_MARKET',
    label: 'Cross-Market',
    accentLight: '#7E22CE',
    accentDark: '#C084FC',
    cardClass: 'border-purple-500/35 bg-purple-500/[0.07] dark:bg-purple-500/[0.10] text-purple-950 dark:text-purple-100',
    railClass: 'bg-purple-500',
    iconClass: 'text-purple-600 dark:text-purple-400',
    badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35',
    activeCellClass: 'border-purple-500 bg-purple-500/[0.13] dark:bg-purple-500/[0.18] ring-1 ring-purple-500/30',
    l1CellClass: 'border-purple-500/45 bg-purple-500/[0.03] dark:bg-purple-500/[0.04]',
    dotClass: 'bg-purple-500',
  },
});

/**
 * Identity chips strictly preserving HOME (cobalt) / AWAY (violet) / GLOBAL (slate),
 * clearly bounded with explicit text so they never collide with family rail colors.
 */
export const SUPER_SIGNAL_ORIENTATION_STYLES = Object.freeze({
  HOME: {
    label: 'HOME',
    chipClass: 'bg-blue-600/12 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-600/40 dark:border-blue-400/50',
  },
  AWAY: {
    label: 'AWAY',
    chipClass: 'bg-violet-600/12 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-600/40 dark:border-violet-400/50',
  },
  GLOBAL: {
    label: 'GLOBAL',
    chipClass: 'bg-slate-500/12 dark:bg-slate-500/20 text-slate-700 dark:text-slate-300 border-slate-400/50 dark:border-slate-500/50',
  },
});

export const FUNCTIONAL_SYMBOL_META = Object.freeze({
  EXPANSION: { key: 'EXPANSION', label: 'Expansion', glyph: '↗', iconName: 'TrendingUp' },
  SUPPRESSION: { key: 'SUPPRESSION', label: 'Suppression', glyph: '↘', iconName: 'TrendingDown' },
  COMPRESSION: { key: 'COMPRESSION', label: 'Compression bilatérale', glyph: '⤡', iconName: 'Minimize2' },
  DIVERGENCE: { key: 'DIVERGENCE', label: 'Divergence', glyph: '⇄', iconName: 'GitCompareArrows' },
  CONCENTRATION: { key: 'CONCENTRATION', label: 'Concentration', glyph: '◎', iconName: 'Focus' },
  DOMINANCE: { key: 'DOMINANCE', label: 'Dominance', glyph: '◈', iconName: 'Crown' },
  CANCELLATION: { key: 'CANCELLATION', label: 'Annulation Team/Total', glyph: '⊘', iconName: 'Split' },
  NEUTRAL: { key: 'NEUTRAL', label: 'Neutre / Mixte / Non orienté', glyph: '•', iconName: 'CircleDot' },
});

/**
 * Resolves the functional symbol from the ACTUALLY OBSERVED mechanism tag first,
 * falling back to signal type only when no mechanism tag is present.
 * Unknown, neutral or mixed mechanisms strictly return NEUTRAL (no invented direction).
 */
export function resolveFunctionalSymbolKey(mechanismTag, signalId = '') {
  const tag = String(mechanismTag || '').trim().toUpperCase();
  const id = String(signalId || '').trim().toUpperCase();

  if (tag) {
    if (tag === 'NEUTRAL_OR_MIXED' || tag === 'INSUFFICIENT_SUPPORT' || tag === 'ORDINARY_PRECISION' || tag === 'HIGH_VOLUME_ORDINARY_ACCURACY' || tag === 'OUTSIDE_SIGNAL' || tag === 'BELOW_SHIELD' || tag === 'UNDETERMINED') {
      return 'NEUTRAL';
    }
    if (tag === 'TEAM_TOTAL_CANCELLATION') return 'CANCELLATION';
    if (tag === 'BILATERAL_COMPRESSION' || tag.startsWith('BILATERAL_DOWN_')) return 'COMPRESSION';
    if (tag === 'CONTEXTUAL_DIVERGENCE' || tag.includes('DIVERGENT') || tag === 'SHOTS_EXPANSION_VS_SOT_PRECISION_LOSS' || tag === 'SHOTS_UP_CORNERS_DOWN' || tag === 'CORNERS_UP_SHOTS_DOWN' || tag === 'THROWS_UP_CORNERS_DOWN' || tag === 'CORNERS_UP_THROWS_DOWN') {
      return 'DIVERGENCE';
    }
    if (tag === 'ASYMMETRIC_UNILATERAL_CONCENTRATION' || tag.startsWith('CONCENTRATED_')) return 'CONCENTRATION';
    if (tag === 'HOMOGENEOUS' || tag === 'CROSSED' || tag === 'PASSING_AND_SHOTS' || tag === 'PASSING_ONLY' || tag === 'SHOTS_ONLY' || tag === 'SHIELD_ONLY' || tag === 'KS_BLOCKED_ANNIHILATION' || tag.includes('DEFENSES__')) {
      return 'DOMINANCE';
    }
    if (tag.includes('SUPPRESSION') || tag === 'PRECISION_DEFICIT_OVERRIDES_VOLUME' || tag === 'OWN_LOW_ABSOLUTE_SOT' || tag === 'CONDITIONAL_WASTEFULNESS' || tag.startsWith('SUPPRESSED_')) {
      return 'SUPPRESSION';
    }
    if (tag.includes('EXPANSION') || tag.includes('SURGE') || tag === 'OWN_PRODUCTION_REMARKABLE' || tag.startsWith('BILATERAL_UP_') || tag.startsWith('CONVERGENT_') || tag === 'BILATERAL_SHOTS_ELITE' || tag === 'BILATERAL_CORNERS_ELITE' || tag === 'LEGACY_O15_ELITE_MINIMAL_CARD') {
      return 'EXPANSION';
    }
    // Unknown mechanism tag: stay strictly neutral
    return 'NEUTRAL';
  }

  // Fallback for Classic V9 cards without enriched mechanism_tag
  if (id === 'H_MINUS_25_ANNIHILATION' || id === 'SS3G_HIST_ANNIHILATION') return 'DOMINANCE';
  if (id === 'U25_STERILE_DOMINATION' || id === 'SS3G_HIST_STERILE_DOMINATION') return 'DOMINANCE';
  if (id === 'O15_ELITE' || id === 'SS3G_HIST_O15_ELITE_CARD' || id === 'O_SHOTS_ELITE' || id === 'SS3G_HIST_SHOTS_ELITE' || id === 'O_CORNERS_ELITE' || id === 'SS3G_HIST_CORNERS_ELITE') return 'EXPANSION';
  if (id.startsWith('SS3G_CROSS_DIVERGENCE_')) return 'DIVERGENCE';
  if (id === 'SS3G_CROSS_LOW_GENERAL_ACTIVITY') return 'COMPRESSION';
  if (id.startsWith('SS3G_CROSS_OPPONENT_SUPPRESSION_')) return 'SUPPRESSION';
  if (id.startsWith('SS3G_CROSS_CONCENTRATED_EXPANSION_')) return 'CONCENTRATION';
  if (id === 'SS3G_CROSS_HOMOGENEOUS_DOMINANCE' || id === 'SS3G_CROSS_CROSSED_DOMINANCE') return 'DOMINANCE';
  if (id.startsWith('SS3G_CROSS_MULTIFAMILY_EXPANSION_') || id === 'SS3G_CROSS_BILATERAL_EXPANSION' || id === 'SS3G_CROSS_CLOSED_GAME_EXPANSION') return 'EXPANSION';
  return 'NEUTRAL';
}

export const SUPER_SIGNAL_CORE_GROUPS = Object.freeze([
  { id: 'CLASSIC', title: 'Classic Super Signals', shortTitle: 'Classic' },
  { id: 'STAT_TEAM', title: 'Statistical Super Signals — Team', shortTitle: 'Stat — Team' },
  { id: 'STAT_GLOBAL', title: 'Statistical Super Signals — Global', shortTitle: 'Stat — Global' },
  { id: 'CROSS_TEAM', title: 'Cross-Market Super Signals — Team', shortTitle: 'Cross — Team' },
  { id: 'CROSS_GLOBAL', title: 'Cross-Market Super Signals — Global', shortTitle: 'Cross — Global' },
]);

export function getSignalCoreGroupId(signal) {
  if (!signal) return 'STAT_GLOBAL';
  const cat = signal.category;
  const scope = signal.scope || (Array.isArray(signal.scopes) ? signal.scopes[0] : 'GLOBAL');
  const isTeam = scope === 'HOME' || scope === 'AWAY';
  if (cat === 'LEGACY_V9') return 'CLASSIC';
  if (cat === 'SIE_CROSS_FAMILY') return isTeam ? 'CROSS_TEAM' : 'CROSS_GLOBAL';
  return isTeam ? 'STAT_TEAM' : 'STAT_GLOBAL';
}

/**
 * 9 distinct static visual states for the Super Signals Catalog (zero animation/blink).
 * Deferred enrichment (`enrichmentDeferred`) is displayed SEPARATELY from activation state.
 */
export const CATALOG_STATE_META = Object.freeze({
  V9_ACTIVE: {
    id: 'V9_ACTIVE',
    label: 'V9 actif',
    shortLabel: 'V9',
    isActive: true,
    description: 'Flag historique natif V9 actif pour cette rencontre.',
  },
  L2_ACTIVE: {
    id: 'L2_ACTIVE',
    label: 'L2 actif',
    shortLabel: 'L2',
    isActive: true,
    description: 'Candidat exploratoire L2 actif (non qualifié pour la production).',
  },
  L3_ACTIVE: {
    id: 'L3_ACTIVE',
    label: 'L3 qualifié',
    shortLabel: 'L3',
    isActive: true,
    description: 'Signal qualifié L3 actif selon le contrat producteur.',
  },
  L1_REMARKABLE: {
    id: 'L1_REMARKABLE',
    label: 'L1 remarquable',
    shortLabel: 'L1',
    isActive: false,
    description: 'Structure statistique remarquable (non déclenchée en Super Signal actif).',
  },
  NEAR_MISS: {
    id: 'NEAR_MISS',
    label: 'Near Miss',
    shortLabel: 'Near Miss',
    isActive: false,
    description: 'Témoin proche détecté par le producteur (jamais un Super Signal actif).',
  },
  L0_ORDINARY: {
    id: 'L0_ORDINARY',
    label: 'L0 ordinaire',
    shortLabel: 'L0',
    isActive: false,
    description: 'Évalué explicitement comme ordinaire dans signal_gate_audit.',
  },
  NOT_EMITTED: {
    id: 'NOT_EMITTED',
    label: 'Non émis',
    shortLabel: 'Non émis',
    isActive: false,
    description: 'Absent des enregistrements du bundle chargé (sans statut L0 explicite fourni par le producteur).',
  },
  INSUFFICIENT_EVIDENCE: {
    id: 'INSUFFICIENT_EVIDENCE',
    label: 'Données insuffisantes',
    shortLabel: 'Insuffisant',
    isActive: false,
    description: 'Support historique insuffisant ou opérandes manquants signalés par le producteur.',
  },
  UNEVALUATED: {
    id: 'UNEVALUATED',
    label: 'Non évalué / non chargé',
    shortLabel: 'Non évalué',
    isActive: false,
    description: 'Détails SS-3G de la ligue non chargés ou source indisponible — aucune classification L0 supposée.',
  },
});

/**
 * Distinct MD-1..MD-7 vs Super Signals reference table (Amendment A2).
 */
export const MD_DISTINCTION_TABLE = Object.freeze([
  {
    code: 'MD-1',
    name: 'Chaîne pré-compression & saturation Team B1',
    role: 'CONSOMMÉ PARTIELLEMENT',
    detail: 'Seul le booléen saturation_cap_hit (|z_before_clip| > 2.0, hors THROWS) est consommé pour promouvoir en L2 un signal SHOTS/CORNERS en expansion Q4. Une saturation ne prouve pas une sous-estimation prédictive.',
    module: 'tools/diagnostics/ss_3g/model_diagnostic.py',
  },
  {
    code: 'MD-2',
    name: 'Annulation asymétrique Team vs Total',
    role: 'CONSOMMÉ DIRECTEMENT',
    detail: 'is_substantive_asymmetric_cancellation (écarts opposés, amplitude >= seuil famille, taux >= 0.65 / L2 >= 0.75) déclenche TEAM_TOTAL_CANCELLATION sur les 4 signaux SS3G_STAT_*_GLOBAL.',
    module: 'tools/diagnostics/ss_3g/match_dna.py',
  },
  {
    code: 'MD-3',
    name: 'Volume-Carried SOT (SS-3B × SS-3A)',
    role: 'CONSOMMÉ DIRECTEMENT',
    detail: 'Fournit coupled_expected_sot, coupled_empirical_rank et sot_regime qui pilotent SS3G_STAT_SOT_{HOME|AWAY|GLOBAL}. Extension expérimentale préservant les réserves Week-03 SOT.',
    module: 'tools/diagnostics/ss_3g/primitives.py',
  },
  {
    code: 'MD-4',
    name: 'Shot Deflection & Box Siege',
    role: 'DIAGNOSTIC EXPLICATIF SEUL',
    detail: 'Non consommé dans les prédicats de Super Signals. Couche L3 Match DNA regroupant pression surface, centres, blocs et arrêts (hypothèse football non causale).',
    module: 'tools/diagnostics/ss_3g/match_dna.py',
  },
  {
    code: 'MD-5',
    name: 'Box Penetration vs Perimeter Shot Dilution',
    role: 'DIAGNOSTIC EXPLICATIF SEUL',
    detail: 'Non consommé dans les prédicats de Super Signals. Part des tirs dans/hors surface (fenêtre TARGET_LEAGUE_L5_MIXED_VENUE).',
    module: 'tools/diagnostics/ss_3g/match_dna.py',
  },
  {
    code: 'MD-6',
    name: 'Lateral Disruption & Touchline Fragmentation',
    role: 'DIAGNOSTIC EXPLICATIF SEUL',
    detail: 'Non consommé dans les prédicats de Super Signals. Proxies tactiques indirects des touches (dégagements, tacles, interceptions, directness, PPDA L5, openness). Aucun score composite.',
    module: 'tools/diagnostics/ss_3g/match_dna.py',
  },
  {
    code: 'MD-7',
    name: 'Multi-Horizon Dynamics & Schedule Context (Elo)',
    role: 'DIAGNOSTIC EXPLICATIF SEUL',
    detail: 'Non consommé dans les prédicats de Super Signals. Compare L5 mixte aux moyennes saison/lieu et au niveau Elo des adversaires récents, sans correction arbitraire.',
    module: 'tools/diagnostics/ss_3g/match_dna.py',
  },
]);

/**
 * Exhaustive dictionary of all producer-implemented mechanisms & variants.
 * Mechanisms are NEVER counted as additional Super Signals.
 */
export const SUPER_SIGNAL_MECHANISMS = Object.freeze({
  // --- Legacy V9: ANNIHILATION ---
  PASSING_AND_SHOTS: {
    tag: 'PASSING_AND_SHOTS',
    label: 'Passes & volume de tirs',
    symbol: 'DOMINANCE',
    shortDesc: 'Bouclier défensif favori ≥ 0,4238 avec déficit de relance outsider (≤ 0,010) ET avantage de volume tirs favori (≥ 0,370).',
    condition: 'not kill_switch && shield_fav >= 0.4238 && pass_out <= 0.010 && shot_fav >= 0.370',
    interpretation: 'Cumule expansion potentielle du favori (Corners/Shots) et suppression statistique de l’outsider. Effets susceptibles de s’annuler dans le Total.',
  },
  PASSING_ONLY: {
    tag: 'PASSING_ONLY',
    label: 'Déficit de passes seul',
    symbol: 'DOMINANCE',
    shortDesc: 'Bouclier défensif favori ≥ 0,4238 et déficit de passes outsider ≤ 0,010 (sans écart de volume tirs ≥ 0,370).',
    condition: 'not kill_switch && shield_fav >= 0.4238 && pass_out <= 0.010 && shot_fav < 0.370',
    interpretation: 'S’exprime principalement par la suppression adverse (tirs/corners de l’outsider comprimés) plutôt que par une expansion massive du favori.',
  },
  SHOTS_ONLY: {
    tag: 'SHOTS_ONLY',
    label: 'Volume de tirs seul',
    symbol: 'DOMINANCE',
    shortDesc: 'Bouclier défensif favori ≥ 0,4238 et avantage de volume tirs favori ≥ 0,370 (relance outsider > 0,010).',
    condition: 'not kill_switch && shield_fav >= 0.4238 && pass_out > 0.010 && shot_fav >= 0.370',
    interpretation: 'Asymétrie tirée par le différentiel de volume offensif couplé au bouclier défensif ; la résistance de relance adverse reste à surveiller.',
  },
  KS_BLOCKED_ANNIHILATION: {
    tag: 'KS_BLOCKED_ANNIHILATION',
    label: 'Bloqué par Kill-Switch (Near Miss)',
    symbol: 'DOMINANCE',
    shortDesc: 'Critères structurels d’Annihilation réunis, mais flag V9 neutralisé par le Kill-Switch sécurité.',
    condition: 'kill_switch == true && (PASSING_AND_SHOTS || PASSING_ONLY || SHOTS_ONLY)',
    interpretation: 'Témoin Near Miss (L1, jamais actif). La censure du Kill-Switch ne supprime pas l’asymétrie statistique sous-jacente mais désactive le signal V9.',
  },
  SHIELD_ONLY: {
    tag: 'SHIELD_ONLY',
    label: 'Bouclier défensif seul (Near Miss)',
    symbol: 'DOMINANCE',
    shortDesc: 'Bouclier défensif favori ≥ 0,4238 sans second critère de passes ni de tirs.',
    condition: 'shield_fav >= 0.4238 && pass_out > 0.010 && shot_fav < 0.370',
    interpretation: 'Témoin Near Miss (L1, jamais actif). Indique une solidité défensive asymétrique insuffisante pour déclencher Annihilation.',
  },

  // --- Legacy V9: STERILE DOMINATION (orthogonal grid) ---
  BOTH_SOLID_DEFENSES__CLOSED_ENVIRONMENT: {
    tag: 'BOTH_SOLID_DEFENSES__CLOSED_ENVIRONMENT',
    label: 'Deux défenses solides × Environnement fermé',
    symbol: 'DOMINANCE',
    shortDesc: 'Gaspillage offensif ≥ 0,10, deux xGA L5 ≤ médiane ligue et openness_z < 0.',
    condition: 'max(w_h, w_a) >= 0.10 && |shield_gap| <= 0.30 && xga_L5 <= med (H & A) && openness_z < 0',
    interpretation: 'Profil le plus cohérent avec une compression statistique (tirs adverses). Reste néanmoins non automatique pour Under 2.5 Buts.',
  },
  BOTH_SOLID_DEFENSES__OPEN_ENVIRONMENT: {
    tag: 'BOTH_SOLID_DEFENSES__OPEN_ENVIRONMENT',
    label: 'Deux défenses solides × Environnement ouvert',
    symbol: 'DOMINANCE',
    shortDesc: 'Deux défenses solides mais contexte d’ouverture positif (openness_z ≥ 0).',
    condition: 'xga_L5 <= med (H & A) && openness_z >= 0',
    interpretation: 'Tension entre solidité défensive et rythme ouvert : surveiller un risque de réponse adverse en tirs cadrés.',
  },
  ONE_POROUS_DEFENSE__CLOSED_ENVIRONMENT: {
    tag: 'ONE_POROUS_DEFENSE__CLOSED_ENVIRONMENT',
    label: 'Une défense poreuse × Environnement fermé',
    symbol: 'DOMINANCE',
    shortDesc: 'Une seule équipe avec xGA L5 > médiane ligue dans un environnement fermé.',
    condition: '1 côté xga_L5 > med && openness_z < 0',
    interpretation: 'Profil asymétrique : vérifier quelle équipe est poreuse avant toute lecture globale.',
  },
  ONE_POROUS_DEFENSE__OPEN_ENVIRONMENT: {
    tag: 'ONE_POROUS_DEFENSE__OPEN_ENVIRONMENT',
    label: 'Une défense poreuse × Environnement ouvert',
    symbol: 'DOMINANCE',
    shortDesc: 'Une défense poreuse combinée à un contexte d’ouverture positif.',
    condition: '1 côté xga_L5 > med && openness_z >= 0',
    interpretation: 'Exposition non négligeable aux occasions et aux buts : contredit une lecture Under 2.5 naïve.',
  },
  BOTH_POROUS_DEFENSES__CLOSED_ENVIRONMENT: {
    tag: 'BOTH_POROUS_DEFENSES__CLOSED_ENVIRONMENT',
    label: 'Deux défenses poreuses × Environnement fermé',
    symbol: 'DOMINANCE',
    shortDesc: 'Les deux défenses concèdent au-dessus de la médiane xGA L5 malgré un openness_z < 0.',
    condition: 'xga_L5 > med (H & A) && openness_z < 0',
    interpretation: 'Mise en garde forte contre l’interprétation Under 2.5 : la porosité bilatérale prime sur l’étiquette historique.',
  },
  BOTH_POROUS_DEFENSES__OPEN_ENVIRONMENT: {
    tag: 'BOTH_POROUS_DEFENSES__OPEN_ENVIRONMENT',
    label: 'Deux défenses poreuses × Environnement ouvert',
    symbol: 'DOMINANCE',
    shortDesc: 'Porosité défensive bilatérale et environnement ouvert positif.',
    condition: 'xga_L5 > med (H & A) && openness_z >= 0',
    interpretation: 'Régime le plus opposé à Under 2.5 Buts (observé à 5,00 buts/match en moyenne dans l’étude exploratoire Week-03, n=4).',
  },

  // --- Legacy V9: Other classic signals ---
  LEGACY_O15_ELITE_MINIMAL_CARD: {
    tag: 'LEGACY_O15_ELITE_MINIMAL_CARD',
    label: 'Repère historique O1.5 Élite',
    symbol: 'EXPANSION',
    shortDesc: 'Carte minimale conservant la parité V9 (ouverture ≥ médiane + 0,5, PROB_O15 ≥ 80 %, gaspillage ≤ 0,05).',
    condition: 'not kill_switch && openness >= med + 0.5 && PROB_O15 >= 0.80 && max(w_h, w_a) <= 0.05',
    interpretation: 'Ancrage descriptif Goals uniquement ; la spécialisation approfondie Goals est différée (Slice 2).',
  },
  BILATERAL_SHOTS_ELITE: {
    tag: 'BILATERAL_SHOTS_ELITE',
    label: 'Shots Élite bilatéral',
    symbol: 'EXPANSION',
    shortDesc: 'Flag V9 actif ET les deux équipes au-dessus de leur référence lieu SS-3B.',
    condition: 'PROB_OVER_MEDIAN_SHOTS >= 0.60 && max_waste <= 0.05 && both_above_reference (SS-3B)',
    interpretation: 'Soutien bilatéral cohérent avec le Total Shots (vérifier tout de même la substitution FE-001).',
  },
  UNILATERAL_OR_DIVERGENT_SHOTS_ELITE: {
    tag: 'UNILATERAL_OR_DIVERGENT_SHOTS_ELITE',
    label: 'Shots Élite unilatéral ou divergent',
    symbol: 'DIVERGENCE',
    shortDesc: 'Flag V9 actif mais au moins une équipe n’est pas au-dessus de sa référence lieu SS-3B.',
    condition: 'PROB_OVER_MEDIAN_SHOTS >= 0.60 && max_waste <= 0.05 && !both_above_reference',
    interpretation: 'Le volume élevé repose sur un seul camp ou diverge du contexte : examiner le Team Over dominant et MD-2.',
  },
  BILATERAL_CORNERS_ELITE: {
    tag: 'BILATERAL_CORNERS_ELITE',
    label: 'Corners Élite bilatéral',
    symbol: 'EXPANSION',
    shortDesc: 'Flag V9 actif (z_H + z_A ≥ 1,8) ET les deux équipes au-dessus de leur référence lieu SS-3C.',
    condition: 'z_corners_H + z_corners_A >= 1.8 && both_above_reference (SS-3C)',
    interpretation: 'Convergence bilatérale des corners ; contrôler aussi la part territoriale (touches surface) et FE-001.',
  },
  UNILATERAL_OR_DIVERGENT_CORNERS_ELITE: {
    tag: 'UNILATERAL_OR_DIVERGENT_CORNERS_ELITE',
    label: 'Corners Élite unilatéral ou divergent',
    symbol: 'DIVERGENCE',
    shortDesc: 'Flag V9 actif mais soutien SS-3C non bilatéral.',
    condition: 'z_corners_H + z_corners_A >= 1.8 && !both_above_reference',
    interpretation: 'Vérifier quel camp porte réellement le volume et si l’adversaire compense à la baisse.',
  },
  DEFERRED_OFFENSIVE_STORM: {
    tag: 'DEFERRED_OFFENSIVE_STORM',
    label: 'Refonte OFFENSIVE_STORM différée',
    symbol: 'NEUTRAL',
    shortDesc: 'Flag V9 FAV_O25_STORM maintenu à False pour compatibilité JSON ; enrichissement SS-3G différé en Slice 2.',
    condition: 'V9: signals["FAV_O25_STORM"] = False (contrat natif préservé)',
    interpretation: 'Aucune activation possible dans la production V9 actuelle ; conservé au catalogue à des fins de traçabilité.',
  },

  // --- Single-family Team: SHOTS / CORNERS / THROWS ---
  JOINT_EXPANSION: {
    tag: 'JOINT_EXPANSION',
    label: 'Expansion conjointe (propre + adverse)',
    symbol: 'EXPANSION',
    shortDesc: 'Production propre > référence ET concessions adverses > référence avec incrément adverse positif.',
    condition: 'own > ref && opp_conc > ref && adverse_increment > 0',
    interpretation: 'Double moteur offensif et permissivité adverse. Promu L2 si rang ≥ 0,85, saturation B1 MD-1, ou condition famille (Corners terr ≥ 55 %, Shots ratio ≥ 1,25×, Throws MAD ≤ 3,0 ou match fermé).',
  },
  OWN_PRODUCTION_REMARKABLE: {
    tag: 'OWN_PRODUCTION_REMARKABLE',
    label: 'Production propre remarquable',
    symbol: 'EXPANSION',
    shortDesc: 'Production propre > référence et estimateur contextuel > référence malgré un adversaire neutre ou résistant.',
    condition: 'own > ref && !(opp_conc > ref && adverse_increment > 0) && ctx > ref',
    interpretation: 'Expansion portée par la force intrinsèque de l’équipe. Surveiller la résistance adverse sur les lignes profondes.',
  },
  ADVERSE_INDUCED_EXPANSION: {
    tag: 'ADVERSE_INDUCED_EXPANSION',
    label: 'Expansion induite par l’adversaire',
    symbol: 'EXPANSION',
    shortDesc: 'Production propre ≤ référence mais concessions adverses > référence tirant l’estimateur au-dessus de la référence.',
    condition: 'own <= ref && opp_conc > ref && adverse_increment > 0 && ctx > ref',
    interpretation: 'L’opportunité vient de la perméabilité adverse (dominant_team = None, déclencheur = camp adverse). Ne pas attribuer de dominance intrinsèque au bénéficiaire.',
  },
  SUPPRESSION: {
    tag: 'SUPPRESSION',
    label: 'Suppression statistique',
    symbol: 'SUPPRESSION',
    shortDesc: 'Volume comprimé sous la référence : distingue la suppression provoquée par l’adversaire d’une simple faiblesse propre.',
    condition: '(own < ref && opp_conc < ref && adv_inc < 0) || (ctx < ref && (own < ref || (opp_conc < ref && adv_inc < 0)))',
    interpretation: 'L2 si rang ≤ 0,15 ou suppression adverse avec rang ≤ 0,20. Vérifier suppression_driver avant toute attribution causale à l’adversaire.',
  },
  CONTEXTUAL_DIVERGENCE: {
    tag: 'CONTEXTUAL_DIVERGENCE',
    label: 'Divergence contextuelle',
    symbol: 'DIVERGENCE',
    shortDesc: 'Opposition frontale entre production propre (quartile extrême) et concessions adverses (quartile opposé).',
    condition: '(own_rank >= 0.75 && conc_rank <= 0.25) || (own_rank <= 0.25 && conc_rank >= 0.75)',
    interpretation: 'Tension structurelle non directionnelle (toujours plafonnée L1, direction OPEN). Invite à la prudence ou à l’étude du match-up.',
  },
  NEUTRAL_OR_MIXED: {
    tag: 'NEUTRAL_OR_MIXED',
    label: 'Neutre ou mixte',
    symbol: 'NEUTRAL',
    shortDesc: 'Configuration centrale sans écart directionnel remarquable hors bande Q1–Q4.',
    condition: 'Aucun mécanisme directionnel ou divergence Q4×Q1 atteint',
    interpretation: 'Zone ordinaire (L0 dans signal_gate_audit).',
  },
  INSUFFICIENT_SUPPORT: {
    tag: 'INSUFFICIENT_SUPPORT',
    label: 'Support historique insuffisant',
    symbol: 'NEUTRAL',
    shortDesc: 'Moins de 5 matchs valides (propre ou adverse) ou opérandes manquants.',
    condition: 'own_matches < 5 || adverse_matches < 5 || operand == null',
    interpretation: 'Impossible de qualifier la structure (INSUFFICIENT_EVIDENCE). Ne jamais confondre avec L0 ordinaire.',
  },

  // --- Single-family Team: SOT (SS-3A + MD-3, 11 exact tags) ---
  JOINT_VOLUME_AND_PRECISION_EXPANSION: {
    tag: 'JOINT_VOLUME_AND_PRECISION_EXPANSION',
    label: 'Expansion conjointe volume & précision',
    symbol: 'EXPANSION',
    shortDesc: 'SOT couplés > référence commune avec Δ_vol > 0 ET Δ_prec > 0.',
    condition: 'coupled_sot > common_ref && delta_vol > 0 && delta_prec > 0 && (loo_up || coupled_rank >= 0.75)',
    interpretation: 'Levier double volume Shots + précision de cadrage. Promu L2 dès Q4 (rang ≥ 0,75). Conserver les réserves SOT Week-03.',
  },
  VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT: {
    tag: 'VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT',
    label: 'Expansion par volume malgré déficit de précision',
    symbol: 'EXPANSION',
    shortDesc: 'Volume Compensation : la hausse de volume Shots compense la baisse de précision et maintient SOT couplés > référence.',
    condition: 'coupled_sot > common_ref && delta_vol > 0 && delta_prec < 0',
    interpretation: 'Garde-fou clé : un déficit de précision seul ne déclenche JAMAIS SOT Under lorsque le volume absolu attendu dépasse la référence.',
  },
  VOLUME_DRIVEN_SOT_EXPANSION: {
    tag: 'VOLUME_DRIVEN_SOT_EXPANSION',
    label: 'Expansion SOT portée par le volume',
    symbol: 'EXPANSION',
    shortDesc: 'SOT couplés > référence commune portés par Δ_vol > 0 à précision neutre (Δ_prec = 0).',
    condition: 'coupled_sot > common_ref && delta_vol > 0 && delta_prec == 0',
    interpretation: 'Fort couplage avec SHOTS (SHOTS_SOT_COUPLED) : ne pas compter comme une seconde preuve indépendante.',
  },
  PRECISION_DRIVEN_SOT_EXPANSION: {
    tag: 'PRECISION_DRIVEN_SOT_EXPANSION',
    label: 'Expansion SOT tirée par la précision',
    symbol: 'EXPANSION',
    shortDesc: 'SOT couplés > référence commune grâce au taux de cadrage sans hausse de volume Shots (Δ_vol ≤ 0).',
    condition: 'coupled_sot > common_ref && delta_vol <= 0',
    interpretation: 'Plus sensible au bruit d’échantillonnage : contrôler la plage LOO et le nombre de paires Shots/SOT.',
  },
  CONDITIONAL_ACCURACY_SURGE: {
    tag: 'CONDITIONAL_ACCURACY_SURGE',
    label: 'Surperformance de précision conditionnelle',
    symbol: 'EXPANSION',
    shortDesc: 'Écart de précision conditionnelle C2 > C0 robuste même après retrait de n’importe quel match (LOO).',
    condition: 'contextual_gap_sensitivity[0] > 0 (repli SS-3A pur)',
    interpretation: 'Signature historique SS-3A de cadrage supérieur aux attentes de volume.',
  },
  PRECISION_DEFICIT_OVERRIDES_VOLUME: {
    tag: 'PRECISION_DEFICIT_OVERRIDES_VOLUME',
    label: 'Déficit de précision dominant le volume',
    symbol: 'SUPPRESSION',
    shortDesc: 'Precision Limitation : le volume Shots est positif mais la chute de précision tire SOT couplés sous la référence.',
    condition: 'coupled_sot < common_ref && delta_vol > 0 && delta_prec < 0',
    interpretation: 'Situation typique de gâchis de cadrage où le volume ne suffit pas à compenser l’attrition.',
  },
  ADVERSE_SOT_SUPPRESSION: {
    tag: 'ADVERSE_SOT_SUPPRESSION',
    label: 'Suppression SOT adverse',
    symbol: 'SUPPRESSION',
    shortDesc: 'SOT couplés < référence commune avec pression adverse (réduction de volume ou de précision concédée).',
    condition: 'coupled_sot < common_ref && adverse_sup == true',
    interpretation: 'Déclencheur = camp adverse (OPPONENT_ONLY). L2 possible dès rang ≤ 0,20.',
  },
  OWN_LOW_ABSOLUTE_SOT: {
    tag: 'OWN_LOW_ABSOLUTE_SOT',
    label: 'Faible volume SOT propre',
    symbol: 'SUPPRESSION',
    shortDesc: 'SOT couplés < référence commune par faiblesse intrinsèque sans pression adverse marquée.',
    condition: 'coupled_sot < common_ref && !adverse_sup',
    interpretation: 'Faiblesse propre (OWN_PRODUCTION_WEAKNESS_ONLY) ; L2 si rang ≤ 0,15.',
  },
  CONDITIONAL_WASTEFULNESS: {
    tag: 'CONDITIONAL_WASTEFULNESS',
    label: 'Déficit de précision conditionnelle (LOO)',
    symbol: 'SUPPRESSION',
    shortDesc: 'Écart négatif de précision conditionnelle robuste au leave-one-match (LOO).',
    condition: 'contextual_gap_sensitivity[1] < 0 (repli SS-3A pur)',
    interpretation: 'Signal historique SS-3A de déperdition de cadrage ; à confronter systématiquement au volume absolu MD-3.',
  },
  HIGH_VOLUME_ORDINARY_ACCURACY: {
    tag: 'HIGH_VOLUME_ORDINARY_ACCURACY',
    label: 'Volume élevé · précision ordinaire',
    symbol: 'NEUTRAL',
    shortDesc: 'Volume Shots B1 supérieur à la moyenne mais précision SOT ordinaire.',
    condition: 'volume_over_reference > 1.0 sans écart remarquable SOT',
    interpretation: 'État ordinaire (L0) : le volume seul ne justifie pas un signal SOT spécifique.',
  },
  ORDINARY_PRECISION: {
    tag: 'ORDINARY_PRECISION',
    label: 'Précision ordinaire',
    symbol: 'NEUTRAL',
    shortDesc: 'Précision conditionnelle et volume couplé dans la zone ordinaire.',
    condition: 'Hors seuils MD-3 et LOO',
    interpretation: 'État ordinaire (L0).',
  },

  // --- Single-family GLOBAL (priority cascade) ---
  BILATERAL_EXPANSION: {
    tag: 'BILATERAL_EXPANSION',
    label: 'Expansion bilatérale',
    symbol: 'EXPANSION',
    shortDesc: 'Les deux équipes au-dessus de leur référence lieu avec rang apparié ≥ 0,75 (L2 ≥ 0,85).',
    condition: 'both_above_reference && paired_reference_rank >= 0.75 (priorité 1)',
    interpretation: 'Soutient naturellement une lecture Match Total Over plutôt qu’un duel H2H.',
  },
  BILATERAL_COMPRESSION: {
    tag: 'BILATERAL_COMPRESSION',
    label: 'Compression bilatérale',
    symbol: 'COMPRESSION',
    shortDesc: 'Les deux équipes sous leur référence lieu avec rang apparié ≤ 0,25 (L2 ≤ 0,15).',
    condition: 'both_below_reference && paired_reference_rank <= 0.25 (priorité 2)',
    interpretation: 'Soutient une lecture Match Total Under. Confronter au producteur publié (FE-001 vs V9_B1).',
  },
  CLOSED_MATCH_TOTAL_THROWS_SURGE: {
    tag: 'CLOSED_MATCH_TOTAL_THROWS_SURGE',
    label: 'Poussée totale de touches en match fermé',
    symbol: 'EXPANSION',
    shortDesc: 'Spécifique THROWS GLOBAL : match fermé (openness_z < 0) avec rang apparié de touches ≥ 0,75 (L2 ≥ 0,85).',
    condition: 'family == THROWS && openness_z < 0 && paired_reference_rank >= 0.75 (priorité 3)',
    interpretation: 'Met en évidence la fragmentation latérale possible même dans un match fermé en buts.',
  },
  TEAM_TOTAL_CANCELLATION: {
    tag: 'TEAM_TOTAL_CANCELLATION',
    label: 'Annulation Team / Total (MD-2)',
    symbol: 'CANCELLATION',
    shortDesc: 'Écarts opposés substantiels (H vs A) s’annulant à ≥ 65 % dans le Total (L2 ≥ 75 %).',
    condition: 'dh * da < 0 && |dh|+|da| >= floor_fam && cancellation_rate >= 0.65 (priorité 4)',
    interpretation: 'Alerte clé : le Total paraît neutre alors que les deux équipes divergent fortement. Examiner Team Over/Under et H2H.',
  },
  ASYMMETRIC_UNILATERAL_CONCENTRATION: {
    tag: 'ASYMMETRIC_UNILATERAL_CONCENTRATION',
    label: 'Concentration unilatérale asymétrique',
    symbol: 'CONCENTRATION',
    shortDesc: 'Une équipe concentre ≥ 62 % du total attendu avec rang individuel ≥ 0,75 (L2 ≥ 0,85).',
    condition: 'max(share_H, share_A) >= 0.62 && dom_side_rank >= 0.75 (priorité 5)',
    interpretation: 'Oriente vers H2H / Team du porteur plutôt qu’un Total Over dépendant du second camp.',
  },

  // --- Cross-Market ---
  CONVERGENT_MULTI_FAMILY: {
    tag: 'CONVERGENT_{K}_FAMILIES_{D}_DISTINCT_DOMAINS',
    label: 'Convergence multi-familles',
    symbol: 'EXPANSION',
    shortDesc: 'Au moins 3 familles en expansion Q4 couvrant au moins 2 domaines distincts (SHOTS/SOT = 1 domaine couplé).',
    condition: 'len(exp_fams) >= 3 && len(distinct_family_domains(exp_fams)) >= 2',
    interpretation: 'Toujours gradué L2 dès déclenchement. L’indépendance statistique entre domaines distincts n’est pas démontrée.',
  },
  CONCENTRATED_EXPANSION: {
    tag: 'CONCENTRATED_{FAMS}',
    label: 'Expansion concentrée (1–2 familles)',
    symbol: 'CONCENTRATION',
    shortDesc: 'Expansion sur 1 à 2 familles sans exiger de convergence 3-familles.',
    condition: 'L1 : 2 familles / 2 domaines sans P85 ; L2 : 1–2 familles avec P85 sur SHOTS, CORNERS ou THROWS',
    interpretation: 'Cible directement la famille en queue haute. Vérifier simultanément d’éventuelles familles supprimées.',
  },
  OPPONENT_SUPPRESSION_MULTI: {
    tag: 'SUPPRESSED_{FAMS}',
    label: 'Suppression multi-familles',
    symbol: 'SUPPRESSION',
    shortDesc: 'Au moins 2 familles supprimées en Q1 incluant SHOTS ou CORNERS, indépendamment d’Annihilation V9.',
    condition: 'len(sup_fams) >= 2 && (SHOTS || CORNERS in sup_fams) ; L2 exige un moteur adverse',
    interpretation: 'Distingue strictement la suppression adverse (L2 possible) de la faiblesse propre seule (plafonnée L1).',
  },
  SHOTS_EXPANSION_VS_SOT_PRECISION_LOSS: {
    tag: 'SHOTS_EXPANSION_VS_SOT_PRECISION_LOSS',
    label: 'Expansion Shots vs perte de précision SOT',
    symbol: 'DIVERGENCE',
    shortDesc: 'Expansion SHOTS en Q4 opposée à une suppression ou divergence de précision SOT.',
    condition: 'SHOTS.rem_exp && (SOT.rem_sup || SOT.rem_div) ; L2 si SHOTS rank >= 0.85',
    interpretation: 'Met en garde contre l’extrapolation automatique de Shots Over vers SOT Over profond. Ne force pas SOT Under si Volume Compensation.',
  },
  SHOTS_UP_CORNERS_DOWN: {
    tag: 'SHOTS_UP_CORNERS_DOWN',
    label: 'Shots en hausse vs Corners en baisse',
    symbol: 'DIVERGENCE',
    shortDesc: 'Volume de tirs Q4 opposé à une suppression de corners Q1.',
    condition: 'SHOTS.rem_exp && CORNERS.rem_sup ; L2 si un rang >= 0.85 ou <= 0.15',
    interpretation: 'Découplage frappes/corners (souvent lié à des tirs périphériques — examiner MD-5 et MD-4).',
  },
  CORNERS_UP_SHOTS_DOWN: {
    tag: 'CORNERS_UP_SHOTS_DOWN',
    label: 'Corners en hausse vs Shots en baisse',
    symbol: 'DIVERGENCE',
    shortDesc: 'Production de corners Q4 opposée à une suppression de tirs Q1.',
    condition: 'CORNERS.rem_exp && SHOTS.rem_sup ; L2 si un rang >= 0.85 ou <= 0.15',
    interpretation: 'Pression sur balles arrêtées/ailes sans volume élevé de frappes.',
  },
  THROWS_UP_CORNERS_DOWN: {
    tag: 'THROWS_UP_CORNERS_DOWN',
    label: 'Touches en hausse vs Corners en baisse',
    symbol: 'DIVERGENCE',
    shortDesc: 'Activité latérale Q4 opposée à une faible pression surface/corners Q1.',
    condition: 'THROWS.rem_exp && CORNERS.rem_sup ; L2 si un rang >= 0.85 ou <= 0.15',
    interpretation: 'Jeu fragmenté sur les ailes sans concrétisation dans la surface (examiner MD-6).',
  },
  CORNERS_UP_THROWS_DOWN: {
    tag: 'CORNERS_UP_THROWS_DOWN',
    label: 'Corners en hausse vs Touches en baisse',
    symbol: 'DIVERGENCE',
    shortDesc: 'Pression corners Q4 opposée à une faible activité de touches Q1.',
    condition: 'CORNERS.rem_exp && THROWS.rem_sup ; L2 si un rang >= 0.85 ou <= 0.15',
    interpretation: 'Pression axiale/surface soutenue avec peu de sorties latérales.',
  },
  BILATERAL_UP_MULTI: {
    tag: 'BILATERAL_UP_{FAMS}',
    label: 'Expansion bilatérale multi-familles',
    symbol: 'EXPANSION',
    shortDesc: 'Les deux équipes au-dessus de leurs références sur ≥ 2 familles (SHOTS, CORNERS, THROWS — hors SOT).',
    condition: 'len(bilateral_up) >= 2 ; L2 si >= 2 domaines distincts && >= 1 rang apparié >= 0.75',
    interpretation: 'Match globalement actif ; vérifier séparément le stade FE-001 vs V9_B1.',
  },
  BILATERAL_DOWN_MULTI: {
    tag: 'BILATERAL_DOWN_{FAMS}',
    label: 'Compression bilatérale multi-familles',
    symbol: 'COMPRESSION',
    shortDesc: 'Les deux équipes sous leurs références sur ≥ 2 familles (SHOTS, CORNERS, THROWS — hors SOT).',
    condition: 'len(bilateral_down) >= 2 ; L2 si >= 2 domaines distincts && >= 1 rang apparié <= 0.25',
    interpretation: 'Match à faible activité statistique globale.',
  },
  HOMOGENEOUS: {
    tag: 'HOMOGENEOUS',
    label: 'Dominance homogène multi-axes',
    symbol: 'DOMINANCE',
    shortDesc: 'Un même camp domine SHOTS, CORNERS et TERRITOIRE (touches surface) avec ≥ 1 asymétrie remarquable.',
    condition: 'dom(SHOTS) == dom(CORNERS) == dom(TERRITORY) && has_any_remarkable ; L2 si queue P85/P15',
    interpretation: 'Soutient la cohérence d’une lecture H2H orientée (distincte de l’atteinte du lambda).',
  },
  CROSSED: {
    tag: 'CROSSED',
    label: 'Dominance croisée selon les axes',
    symbol: 'DOMINANCE',
    shortDesc: 'Les deux camps se partagent la tête sur SHOTS, CORNERS et TERRITOIRE avec ≥ 1 asymétrie remarquable.',
    condition: 'len(set(dom_sides)) == 2 && has_any_remarkable ; L2 si queue P85/P15',
    interpretation: 'Alerte explicite contre toute extrapolation uniforme d’un marché vers un autre.',
  },
  CLOSED_OPENNESS_WITH_STATISTICAL_EXPANSION: {
    tag: 'CLOSED_OPENNESS_WITH_STATISTICAL_EXPANSION',
    label: 'Expansion statistique en match fermé',
    symbol: 'EXPANSION',
    shortDesc: 'Environnement fermé en buts (openness_z < 0) accompagné d’une expansion Q4 en THROWS et/ou CORNERS.',
    condition: 'openness_z < 0 (non defaulted) && any(THROWS|CORNERS rem_exp) ; L2 si queue P85',
    interpretation: 'Faible ouverture offensive en buts ≠ faible volume de touches ou de corners.',
  },
});

export function getMechanismKnowledge(tag) {
  if (!tag) return null;
  const raw = String(tag);
  if (SUPER_SIGNAL_MECHANISMS[raw]) return SUPER_SIGNAL_MECHANISMS[raw];
  if (raw.startsWith('CONVERGENT_')) return { ...SUPER_SIGNAL_MECHANISMS.CONVERGENT_MULTI_FAMILY, tag: raw };
  if (raw.startsWith('CONCENTRATED_')) return { ...SUPER_SIGNAL_MECHANISMS.CONCENTRATED_EXPANSION, tag: raw };
  if (raw.startsWith('SUPPRESSED_')) return { ...SUPER_SIGNAL_MECHANISMS.OPPONENT_SUPPRESSION_MULTI, tag: raw };
  if (raw.startsWith('BILATERAL_UP_')) return { ...SUPER_SIGNAL_MECHANISMS.BILATERAL_UP_MULTI, tag: raw };
  if (raw.startsWith('BILATERAL_DOWN_')) return { ...SUPER_SIGNAL_MECHANISMS.BILATERAL_DOWN_MULTI, tag: raw };
  if (raw.includes('__') && SUPER_SIGNAL_MECHANISMS[raw]) return SUPER_SIGNAL_MECHANISMS[raw];
  return {
    tag: raw,
    label: raw.replace(/__/g, ' · ').replace(/_/g, ' '),
    symbol: resolveFunctionalSymbolKey(raw),
    shortDesc: 'Variante émise par le producteur (aucune description spécialisée enregistrée).',
    condition: 'Non documentée dans cette version du référentiel.',
    interpretation: 'Consulter les opérandes bruts et la documentation producteur.',
  };
}

/**
 * 21 Canonical Functional Types (mutualizing symmetric HOME/AWAY rules,
 * separating Team vs Global, preserving exact N1/N2/N3 + CTSO leads).
 */
export const SUPER_SIGNAL_TYPES = Object.freeze({
  H_MINUS_25_ANNIHILATION: {
    typeId: 'H_MINUS_25_ANNIHILATION',
    title: 'Annihilation (H -2.5)',
    visualFamily: 'GOALS',
    category: 'LEGACY_V9',
    scopeKind: 'TEAM',
    constructionFamilies: ['GOALS', 'SHOTS'],
    producedFamilies: ['GOALS', 'SHOTS', 'CORNERS'],
    nativeExpressions: ['TEAM_SUPPRESSION (SHOTS, CORNERS)', 'TEAM_EXPANSION (CORNERS, SHOTS)', 'H2H_STRICT_AND_CONDITIONAL (SHOTS)', 'TEAM_VS_TOTAL_CANCELLATION_WARNING'],
    complementaryMarkets: ['Handicap -1.5 / -2.5 Goals (non automatique)', 'Team Goals Favori', 'Under Outsider Goals'],
    possibleMechanisms: ['PASSING_AND_SHOTS', 'PASSING_ONLY', 'SHOTS_ONLY', 'KS_BLOCKED_ANNIHILATION', 'SHIELD_ONLY'],
    n1: 'Signal historique V9 d’asymétrie structurelle extrême (bouclier défensif favori + déficit de relance ou de volume tirs outsider). Porte d’entrée structurelle, jamais un pari automatique H -2.5.',
    n2: {
      objective: 'Identifier les confrontations à déséquilibre défensif et de contrôle maximal, puis distinguer si le phénomène s’exprime surtout par suppression adverse ou aussi par expansion du favori.',
      trigger: 'not kill_switch_active ET shield_fav >= 0.4238 ET (pass_out <= 0.010 OU shot_fav >= 0.370).',
      indicators: ['true_defensive_shield_gap (favori)', 'passing_proficiency_gap (outsider)', 'shot_volume_dominance_log_gap (favori)', 'kill_switch_active', 'contexte SHOTS du favori'],
      interpretation: 'PASSING_ONLY s’exprime surtout par suppression statistique de l’outsider ; PASSING_AND_SHOTS ajoute l’expansion du favori (Corners/Shots). Les deux effets peuvent s’annuler dans le Total.',
      contradictions: ['Kill-Switch actif (→ témoin KS_BLOCKED_ANNIHILATION)', 'Sur-pricing B1 sur favoris extrêmes', 'Annulation Team/Total (MD-2)'],
      limits: ['Seuil natif V9 conservé à parité ; enrichissement SS-3G exploratoire (jamais une admission automatique H -2.5).'],
    },
    n3: {
      formula: 'def_score = -0.60·xGA_pm + 0.25·(2·cs_rate) - 0.15·ln(1 + saves + ga_pm)\nshield_fav = sign·(def_H - def_A) ≥ 0.4238\npass_out = -sign·(pass_H - pass_A) ≤ 0.010  OU  shot_fav = sign·clip(ln(1+sh_H) - ln(1+sh_A), ±0.75) ≥ 0.370',
      units: 'Scores tactiques sans dimension ; écart log pour tirs ; ratios × réf. pour le contexte Shots.',
      graduation: 'ACTIVE_LEGACY → L2 ; KS_BLOCKED_ANNIHILATION / SHIELD_ONLY → NEAR_MISS_WITNESS (L1, non actif).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'Favori HOME : shield_fav = 0.512 (≥ 0.4238), pass_out = -0.068 (≤ 0.010), shot_fav = 0.440 (≥ 0.370), Kill-Switch inactif → ACTIVE_LEGACY branche PASSING_AND_SHOTS.',
      },
      experimental: 'Résultat exploratoire Week-03 (EXP-EXIST-2/3, non confirmatoire, PIT non vérifié) : sous PASSING_ONLY, suppression Shots adverse (-2,64) et Outsider ≤ 1 but à 92,3 %. Sous PASSING_AND_SHOTS après appariement verrouillé, Corners OVER favori et Shots/Corners UNDER adverse se maintiennent, tandis que Shots OVER favori bascule négatif apparié (7/16 appariés).',
      validation: 'Flag natif V9 (LEGACY_NATIVE_THRESHOLD). Enrichissement SS-3G non confirmatoire.',
      sources: ['inference_engine/titanium_engine_v9/risk_filters/fat_tails.py:823-835', 'feature_engineering/modules/etl/tactical_gold.py:445-505', 'tools/diagnostics/ss_3g/signals_synthesis.py:71-130,404-467'],
    },
    relatedGuideDocIds: ['native_14_mechanisms', 'md2_cancellation', 'graduation_l1_l2_l3'],
    ctsoLeads: [
      {
        axes: [1, 2, 5, 6, 7],
        hypothesis: 'Utiliser les branches d’Annihilation comme porte d’entrée (E1) pour distinguer suppression adverse robuste vs expansion du favori.',
        metrics: 'branch, shield_fav, passing_out, shot_volume_fav, ctx/λ_B1, Kill-Switch',
        event: 'Team Under Shots/Corners outsider ; Team Over Corners favori ; H2H strict favori',
        confounders: 'Sur-pricing B1 sur favoris extrêmes, censure Kill-Switch, game-state.',
        counters: 'SHOTS OVER apparié négatif (EXP-EXIST-3), résistance adverse.',
        limits: 'Aucune admission automatique H -2.5 ni Under favori.',
      },
    ],
  },
  U25_STERILE_DOMINATION: {
    typeId: 'U25_STERILE_DOMINATION',
    title: 'Sterile Domination (U2.5)',
    visualFamily: 'GOALS',
    category: 'LEGACY_V9',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['GOALS', 'SHOTS', 'SOT'],
    producedFamilies: ['GOALS', 'SHOTS', 'SOT'],
    nativeExpressions: ['CLASSIC_ANCHOR_DESCRIPTIVE (GOALS OPEN)', 'TEAM_SUPPRESSION (SHOTS si défenses solides)', 'TEAM_EXPANSION (SOT si ouvert/poreux)'],
    complementaryMarkets: ['Under 2.5 Goals (non automatique !)', 'Team Under Shots adverse si BOTH_SOLID_DEFENSES'],
    possibleMechanisms: [
      'BOTH_SOLID_DEFENSES__CLOSED_ENVIRONMENT',
      'BOTH_SOLID_DEFENSES__OPEN_ENVIRONMENT',
      'ONE_POROUS_DEFENSE__CLOSED_ENVIRONMENT',
      'ONE_POROUS_DEFENSE__OPEN_ENVIRONMENT',
      'BOTH_POROUS_DEFENSES__CLOSED_ENVIRONMENT',
      'BOTH_POROUS_DEFENSES__OPEN_ENVIRONMENT',
    ],
    n1: 'Domination territoriale et volumétrique à fort gaspillage offensif (≥ 0,10) dans un équilibre défensif (|shield_gap| ≤ 0,30). N’est PAS un signal automatique Under 2.5 Buts.',
    n2: {
      objective: 'Séparer le gaspillage offensif (4 facteurs) du régime orthogonal solidité défensive × ouverture du match.',
      trigger: 'max(h_waste, a_waste) >= 0.10 ET abs(true_defensive_shield_gap) <= 0.30 (non bloqué par Kill-Switch).',
      indicators: ['home/away_wastefulness_score', 'true_defensive_shield_gap', 'xGA L5 vs médiane ligue', 'match_openness_z_score (en z, jamais ×)'],
      interpretation: 'Deux défenses solides + environnement fermé soutiennent la compression statistique ; deux défenses poreuses ou un match ouvert contredisent l’étiquette historique U2.5.',
      contradictions: ['BOTH_POROUS_DEFENSES', 'OPEN_ENVIRONMENT (openness_z ≥ 0)', 'Biais d’ancrage lié au nom historique U25'],
      limits: ['La règle historique Under 2.5 automatique est réfutée sur défenses poreuses.'],
    },
    n3: {
      formula: 'control_f = clip((fcr - 0.50)/0.15, 0, 1) ; vol_f = clip(svg/0.30, 0, 1)\ndrop_f = clip((svg - stg)/0.20, 0, 1) ; conv_f = clip(-cm/0.30, 0, 1)\nwastefulness = round(control_f · vol_f · max(drop_f, conv_f), 3)\nDéclenchement : max(w_H, w_A) ≥ 0.10 ET |shield_gap| ≤ 0.30',
      units: 'Wastefulness [0, 1] ; xGA L5 en xGA/m ; ouverture strictement en z-score (z).',
      graduation: 'ACTIVE_LEGACY → L2 (non bloqué par Kill-Switch).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'h_waste = 0.162, a_waste = 0.000, |shield_gap| = 0.14, xGA L5 ≤ médiane des deux côtés et openness_z = -0.65 z → BOTH_SOLID_DEFENSES__CLOSED_ENVIRONMENT.',
      },
      experimental: 'Résultat exploratoire Week-03 (EXP-EXIST-2, n=19, non confirmatoire) : BOTH_POROUS_DEFENSES (n=4) = 5,00 buts/match (0 % U2.5, 100 % BTTS) contre BOTH_SOLID_DEFENSES (n=4) = 3,00 buts/match et Shots adverse -5,45. Les 3 cas Serie A taggés DEFENSE_VERROUILLEE ont fini O2.5.',
      validation: 'Flag natif V9 conservé à parité ; interprétation U2.5 automatique réfutée.',
      sources: ['inference_engine/titanium_engine_v9/main.py:139-165', 'inference_engine/titanium_engine_v9/math_core/poisson_glm.py:32-84', 'tools/diagnostics/ss_3g/signals_synthesis.py:133-173,469-519'],
    },
    relatedGuideDocIds: ['native_14_mechanisms', 'goals_vs_stats_isolation'],
    ctsoLeads: [
      {
        axes: [2, 6, 7],
        hypothesis: 'Conditionner systématiquement l’interprétation de Sterile Domination à la grille solidité × ouverture.',
        metrics: 'defensive_solidity_regime, openness_z_score, xGA L5, wastefulness 4 facteurs',
        event: 'Compression Shots adverse si BOTH_SOLID ; vigilance SOT/Over si OPEN/POROUS',
        confounders: 'Biais nominal U2.5, match ouvert masqué.',
        counters: 'BOTH_POROUS_DEFENSES ou openness_z ≥ 0.',
        limits: 'Aucun automatisme Under Goals.',
      },
    ],
  },
  O15_ELITE: {
    typeId: 'O15_ELITE',
    title: 'Over 1.5 Elite',
    visualFamily: 'GOALS',
    category: 'LEGACY_V9',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['GOALS'],
    producedFamilies: ['GOALS'],
    nativeExpressions: ['CLASSIC_ANCHOR_DESCRIPTIVE (GOALS OVER)'],
    complementaryMarkets: ['Over 1.5 / 2.5 Goals', 'BTTS', 'Volume Shots bilatéral (à étudier séparément)'],
    possibleMechanisms: ['LEGACY_O15_ELITE_MINIMAL_CARD'],
    n1: 'Signal historique V9 d’environnement offensif ouvert (ouverture ≥ médiane + 0,5), PROB_O15 ≥ 80 % et faible gaspillage bilatéral (≤ 0,05). Carte minimale en SS-3G.',
    n2: {
      objective: 'Conserver le repère historique Goals haute probabilité O1.5 tout en attendant la spécialisation Goals dédiée.',
      trigger: 'not kill_switch_active ET openness >= median_openness + 0.5 ET PROB_O15 >= 0.80 ET max(w_h, w_a) <= 0.05.',
      indicators: ['PROB_O15 (%)', 'match_openness_index', 'median_openness', 'max(w_h, w_a)'],
      interpretation: 'Repère descriptif Goals ; aucune décomposition SS-3G approfondie (O2.5 / Team Goals Alpha) n’est encore implémentée.',
      contradictions: ['Kill-Switch actif (désactive le flag)', 'Défenses solides non modélisées par le flag'],
      limits: ['Carte minimale TIER_3_DEFERRED_SLICE_2 (spécialisation Goals différée).'],
    },
    n3: {
      formula: 'not kill_switch_active && openness != null && openness ≥ (median_openness + 0.5) && PROB_O15 ≥ 0.80 && max(w_H, w_A) ≤ 0.05',
      units: 'PROB_O15 en % ; openness et wastefulness sans dimension.',
      graduation: 'ACTIVE_LEGACY → L2 (parité V9 conservée).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'openness = 3.35 (médiane 2.70, +0.65 ≥ 0.5), PROB_O15 = 84.2 %, max_waste = 0.012, Kill-Switch inactif → O15_ELITE actif.',
      },
      experimental: 'Aucun enrichissement statistique SS-3G qualifié à ce stade.',
      validation: 'Flag natif V9 (LEGACY_NATIVE_THRESHOLD) ; spécialisation Goals différée.',
      sources: ['inference_engine/titanium_engine_v9/risk_filters/fat_tails.py:810-819', 'tools/diagnostics/ss_3g/signals_synthesis.py:567-588'],
    },
    relatedGuideDocIds: ['goals_vs_stats_isolation', 'probabilities_discrete'],
    ctsoLeads: [
      {
        axes: [6, 7],
        hypothesis: 'Repère contextuel d’ouverture buts uniquement ; hors cœur statistique CTSO actuel.',
        metrics: 'PROB_O15, match_openness_index, max_waste',
        event: 'Contextualisation du rythme global du match',
        confounders: 'Spécialisation Goals non encore disponible.',
        counters: 'Kill-Switch ou faible activité statistique bilatérale.',
        limits: 'TIER_3_DEFERRED_SLICE_2.',
      },
    ],
  },
  O_SHOTS_ELITE: {
    typeId: 'O_SHOTS_ELITE',
    title: 'Shots Elite',
    visualFamily: 'SHOTS',
    category: 'LEGACY_V9',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['SHOTS'],
    producedFamilies: ['SHOTS'],
    nativeExpressions: ['TOTAL_BILATERAL (SHOTS OVER)'],
    complementaryMarkets: ['Team Shots Over du camp dominant', 'Team / Total SOT (vérifier précision MD-3)'],
    possibleMechanisms: ['BILATERAL_SHOTS_ELITE', 'UNILATERAL_OR_DIVERGENT_SHOTS_ELITE'],
    n1: 'Signal historique V9 de fort volume total de tirs (PROB_OVER_MEDIAN_SHOTS ≥ 60 %) à faible gaspillage (≤ 0,05), confronté au soutien bilatéral SS-3B.',
    n2: {
      objective: 'Distinguer un fort Total Shots bilatéral (deux équipes actives) d’un signal porté par un seul camp.',
      trigger: 'PROB_OVER_MEDIAN_SHOTS >= 0.60 ET max(w_h, w_a) <= 0.05.',
      indicators: ['PROB_OVER_MEDIAN_SHOTS (%)', 'max_waste', 'total_contextual_count (SS-3B)', 'both_above_reference'],
      interpretation: 'En mode unilatéral/divergent, le Total reste exposé à la faiblesse du second camp : examiner Team Shots et MD-2.',
      contradictions: ['UNILATERAL_OR_DIVERGENT_SHOTS_ELITE', 'Divergence entre stade V9_B1 et substitution FE-001 Total Shots'],
      limits: ['Le flag V9 est calculé sur V9_B1 avant substitution éventuelle FE-001.'],
    },
    n3: {
      formula: 'λ_shots = max(0.5, (μ_sh + z_H·σ_sh) + (μ_sh + z_A·σ_sh))\np_raw = PoissonSF(int(median_shots), λ_shots) (+ shrink Shots OM si p_raw ≥ 0.80 et λ/med ≥ 1.20)\nDéclenchement : PROB_OVER_MEDIAN_SHOTS ≥ 0.60 ET max(w_H, w_A) ≤ 0.05',
      units: 'Probabilité en % ; volumes en tirs/m ; ratio en × réf.',
      graduation: 'ACTIVE_LEGACY → L2 (parité V9 conservée).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'PROB_OVER_MEDIAN_SHOTS = 66.4 %, max_waste = 0.02, ctx_H = 15.8 > 13.5 et ctx_A = 12.6 > 11.2 → BILATERAL_SHOTS_ELITE.',
      },
      experimental: 'Parité technique SS-3B vérifiée ; qualification prospective ouverte.',
      validation: 'Flag natif V9 (LEGACY_NATIVE_THRESHOLD) ; enrichissement exploratoire.',
      sources: ['inference_engine/titanium_engine_v9/risk_filters/fat_tails.py:604-696', 'tools/diagnostics/ss_3g/signals_synthesis.py:544-565'],
    },
    relatedGuideDocIds: ['md2_cancellation', 'shots_sot_coupling'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Vérifier si le volume Total Elite provient des deux équipes (Total Over) ou d’un seul camp (Team Over / H2H).',
        metrics: 'both_above_reference, total_contextual_count, PROB_OVER_MEDIAN_SHOTS, FE001 vs V9_B1',
        event: 'Match Total Shots Over si bilatéral ; Team Shots Over si unilatéral',
        confounders: 'Substitution FE-001 Total Shots, shrink OM V9_B1.',
        counters: 'UNILATERAL_OR_DIVERGENT_SHOTS_ELITE, annulation MD-2.',
        limits: 'Qualification prospective ouverte.',
      },
    ],
  },
  O_CORNERS_ELITE: {
    typeId: 'O_CORNERS_ELITE',
    title: 'Corners Elite',
    visualFamily: 'CORNERS',
    category: 'LEGACY_V9',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['CORNERS'],
    producedFamilies: ['CORNERS'],
    nativeExpressions: ['TOTAL_BILATERAL (CORNERS OVER)'],
    complementaryMarkets: ['Team Corners Over des camps contributeurs', 'H2H Corners selon domination territoriale'],
    possibleMechanisms: ['BILATERAL_CORNERS_ELITE', 'UNILATERAL_OR_DIVERGENT_CORNERS_ELITE'],
    n1: 'Signal historique V9 de volume combiné élevé de corners (z_H + z_A ≥ 1,8), confronté au soutien bilatéral SS-3C et à la pression territoriale.',
    n2: {
      objective: 'Repérer les matchs à forte production combinée de corners et vérifier la contribution bilatérale réelle.',
      trigger: 'z_score_corners_for_home + z_score_corners_for_away >= 1.8 (somme bornée à ±3.0 car chaque z est borné à ±1.5).',
      indicators: ['z_score_corners_for_{home,away}', 'total_contextual_index (SS-3C)', 'paired_reference_rank', 'territorial_dominant_side'],
      interpretation: 'Atteindre +1,8 exige un apport positif des deux équipes (même à +1,5 saturé d’un côté, l’autre doit atteindre +0,3).',
      contradictions: ['Absence de prise en compte des concessions adverses dans le flag V9', 'Écart éventuel vs GLM FE-001 Corners'],
      limits: ['Le flag V9 utilise uniquement la production propre standardisée.'],
    },
    n3: {
      formula: 'z_s = round(clip((C_s - μ_C) / max(σ_C, σ_floor), -2.0, 2.0) · 0.75, 3)\nDéclenchement : z_H + z_A ≥ 1.8',
      units: 'Z-scores en σ ; volumes SS-3C en corners/m ; rang mid-rank [0, 1].',
      graduation: 'ACTIVE_LEGACY → L2 (parité V9 conservée).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'z_H = +1.25, z_A = +0.70 → somme = +1.95 (≥ 1.8). Si SS-3C confirme C2_H > R_H et C2_A > R_A → BILATERAL_CORNERS_ELITE.',
      },
      experimental: 'Parité technique SS-3C vérifiée ; qualification prospective ouverte.',
      validation: 'Flag natif V9 (LEGACY_NATIVE_THRESHOLD) ; enrichissement exploratoire.',
      sources: ['inference_engine/titanium_engine_v9/risk_filters/fat_tails.py:689-693', 'feature_engineering/modules/etl/tactical_gold.py:365-366', 'tools/diagnostics/ss_3g/signals_synthesis.py:521-542'],
    },
    relatedGuideDocIds: ['md1_compression', 'md2_cancellation'],
    ctsoLeads: [
      {
        axes: [2, 5, 6],
        hypothesis: 'Confronter le signal V9 fondé sur la production propre aux concessions adverses SS-3C et à la pression territoriale.',
        metrics: 'z_H + z_A, C2_H/C2_A, territorial_share, FE001_PUBLISHED vs V9_B1',
        event: 'Match Total Corners Over / Team Corners Over',
        confounders: 'Saturations MD-1 sur un camp, concessions adverses hermétiques.',
        counters: 'UNILATERAL_OR_DIVERGENT_CORNERS_ELITE.',
        limits: 'Flag V9 aveugle aux concessions adverses.',
      },
    ],
  },
  FAV_O25_STORM: {
    typeId: 'FAV_O25_STORM',
    title: 'Favorite Goals Storm',
    visualFamily: 'GOALS',
    category: 'LEGACY_V9',
    scopeKind: 'GLOBAL',
    enrichmentDeferred: true,
    enrichmentDeferredNote: 'Enrichissement SS-3G (OFFENSIVE_STORM) différé en Slice 2. Le contrat booléen natif V9 est maintenu intact à False pour compatibilité JSON.',
    constructionFamilies: ['GOALS'],
    producedFamilies: ['GOALS'],
    nativeExpressions: ['Contrat natif V9 préservé (False)'],
    complementaryMarkets: ['Aucun (spécialisation future OFFENSIVE_STORM différée)'],
    possibleMechanisms: ['DEFERRED_OFFENSIVE_STORM'],
    n1: 'Ancien flag V8.5 de tempête offensive du favori, maintenu à False dans le contrat natif V9 pour compatibilité JSON. Enrichissement SS-3G (OFFENSIVE_STORM) différé en Slice 2.',
    n2: {
      objective: 'Assurer la traçabilité historique du contrat natif 6-flags V9 sans confondre report d’enrichissement et activation.',
      trigger: 'V9 actuel : signals["FAV_O25_STORM"] = False (déprécié). Ancien V8.5 historique : openness ≥ 3.120 et trg_fav ≥ 0.290.',
      indicators: ['Contrat booléen V9 FAV_O25_STORM (False)'],
      interpretation: 'Le caractère différé concerne l’enrichissement SS-3G ; il ne remplace pas l’état d’activation natif V9.',
      contradictions: ['Ne pas afficher ni interpréter comme un signal actif'],
      limits: ['Enrichissement OFFENSIVE_STORM reporté en Slice 2 ; aucune refonte active dans V9.'],
    },
    n3: {
      formula: 'V9 (fat_tails.py:837) : signals["FAV_O25_STORM"] = False',
      units: 'Booléen de compatibilité JSON.',
      graduation: 'Contrat natif V9 (False) ; enrichissement SS-3G différé.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'Sur toute rencontre V9 courante, FAV_O25_STORM vaut False tout en restant présent dans native_super_signals_parity.',
      },
      experimental: 'Aucun résultat exploratoire SS-3G (reporté Slice 2).',
      validation: 'Déprécié V9, conservé pour compatibilité de schéma.',
      sources: ['inference_engine/titanium_engine_v9/risk_filters/fat_tails.py:836-837', 'tools/diagnostics/ss_3g/publisher.py:368'],
    },
    relatedGuideDocIds: ['goals_vs_stats_isolation'],
    ctsoLeads: [
      {
        axes: [7],
        hypothesis: 'Aucune piste active ; signal conservé pour traçabilité de contrat uniquement.',
        metrics: 'N/A',
        event: 'N/A (enrichissement différé)',
        confounders: 'N/A',
        counters: 'N/A',
        limits: 'Contrat booléen maintenu à False en V9.',
      },
    ],
  },

  // --- Monofamilles SIE — Team (HOME / AWAY symmetric) ---
  STAT_SHOTS_TEAM: {
    typeId: 'STAT_SHOTS_TEAM',
    title: 'Super Shots',
    visualFamily: 'SHOTS',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['SHOTS'],
    producedFamilies: ['SHOTS'],
    nativeExpressions: ['TEAM_EXPANSION (SHOTS OVER)', 'TEAM_SUPPRESSION (SHOTS UNDER)'],
    complementaryMarkets: ['H2H Shots', 'Team SOT (attention couplage MD-3)', 'Team Corners'],
    possibleMechanisms: ['JOINT_EXPANSION', 'OWN_PRODUCTION_REMARKABLE', 'ADVERSE_INDUCED_EXPANSION', 'SUPPRESSION', 'CONTEXTUAL_DIVERGENCE', 'NEUTRAL_OR_MIXED', 'INSUFFICIENT_SUPPORT'],
    n1: 'Mesure l’écart structurel du volume contextuel de tirs attendu d’une équipe (HOME à domicile ou AWAY à l’extérieur) face aux concessions adverses au lieu miroir.',
    n2: {
      objective: 'Séparer production propre, permissivité adverse, divergence et saturation B1 (MD-1). Définition symétrique HOME ↔ AWAY par inversion des historiques de lieu.',
      trigger: 'Support ≥ 5 (propre & adverse). L1 : rang ≥ 0,75 (exp), ≤ 0,25 (sup) ou divergence Q4×Q1. L2 : rang ≥ 0,85, ≤ 0,15, JOINT Q4 avec (ctx/ref ≥ 1,25 ou saturation B1), expansion Q4 avec saturation B1, ou suppression adverse ≤ 0,20.',
      indicators: ['own_production', 'opponent_concessions', 'venue_reference', 'contextual_estimator', 'adverse_increment', 'empirical_rank', 'b1_saturation_cap_hit'],
      interpretation: 'Distingue force propre, opportunité adverse (dominant_team=None) et suppression subie vs faiblesse propre.',
      contradictions: ['Couplage structurel SHOTS_SOT_COUPLED', 'Désaccord ctx vs λ_B1 ≠ edge garanti', 'Tirs périphériques (MD-5)'],
      limits: ['Seuils Q1/Q4/P15/P85 provisoires (non calibrés sur résultats cibles).'],
    },
    n3: {
      formula: 'ctx = own_mean × (opp_conceded_mean / venue_ref_mean)\nadverse_increment = ctx - own_mean\nrank = mid_rank_CDF(ctx, ref_pool_venue) ∈ [0, 1]',
      units: 'tirs/m ; ratio × réf. ; rang empirique mid-rank [0, 1].',
      graduation: 'L0 (central) / L1 (remarquable Q1/Q4 ou divergence) / L2 (queue P85/P15 ou renfort MD-1/ratio) / L3 (si qualifié par le producteur) / INSUFFICIENT_EVIDENCE (support < 5).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME : own = 16.4, AWAY conc. = 15.2, réf = 13.0 → ctx = 16.4 × (15.2/13.0) = 19.18 tirs/m (1.48×, Δ_adv = +2.78, rang = 0.91) → JOINT_EXPANSION (L2).',
      },
      experimental: 'Parité SS-3B à 1e-12. Résultat exploratoire Week-03 (EXP-EXIST-3, non confirmatoire) : incrément adverse parmi les séparateurs pré-match les plus cohérents sur Shots.',
      validation: 'Critères candidats provisoires (UNCALIBRATED_SHADOW_CONTINUOUS).',
      sources: ['tools/diagnostics/ss_3g/primitives.py:678-748', 'tools/diagnostics/ss_3g/signals_synthesis.py:176-206,610-810'],
    },
    relatedGuideDocIds: ['md1_compression', 'shots_sot_coupling', 'graduation_l1_l2_l3'],
    ctsoLeads: [
      {
        axes: [2, 3, 4, 5, 6, 7],
        hypothesis: 'Tester si la convergence propre + adverse et la compression MD-1 améliorent l’atteinte ou le dépassement de λ_Shots.',
        metrics: 'own_production, opponent_concessions, ctx, λ_B1, saturation_cap_hit, q50/q80, MD-5, MD-7',
        event: 'Team Shots Y ≥ ⌈λ⌉, Y ≥ ⌈λ + m⌉, lignes 10.5..20.5',
        confounders: 'Calendrier L5 faible (MD-7), effet score, petite fenêtre lieu.',
        counters: 'OPPONENT_RESISTANCE (Δ_adv < 0), q80 adverse bas, série exacte défavorable.',
        limits: 'Couplé à SOT ; désaccord vs B1 non causal.',
      },
    ],
  },
  STAT_SOT_TEAM: {
    typeId: 'STAT_SOT_TEAM',
    title: 'Super SOT',
    visualFamily: 'SOT',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['SHOTS', 'SOT'],
    producedFamilies: ['SOT'],
    nativeExpressions: ['TEAM_EXPANSION (SOT OVER)', 'TEAM_SUPPRESSION (SOT UNDER)'],
    complementaryMarkets: ['H2H SOT', 'Team Shots (couplé — ne pas compter 2 preuves indépendantes)'],
    possibleMechanisms: [
      'JOINT_VOLUME_AND_PRECISION_EXPANSION',
      'VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT',
      'VOLUME_DRIVEN_SOT_EXPANSION',
      'PRECISION_DRIVEN_SOT_EXPANSION',
      'CONDITIONAL_ACCURACY_SURGE',
      'PRECISION_DEFICIT_OVERRIDES_VOLUME',
      'ADVERSE_SOT_SUPPRESSION',
      'OWN_LOW_ABSOLUTE_SOT',
      'CONDITIONAL_WASTEFULNESS',
      'HIGH_VOLUME_ORDINARY_ACCURACY',
      'ORDINARY_PRECISION',
      'INSUFFICIENT_SUPPORT',
    ],
    n1: 'Couple le volume contextuel de tirs (SS-3B) et la précision conditionnelle régularisée (SS-3A / MD-3) pour isoler Volume Compensation, Precision Limitation et effets conjoints.',
    n2: {
      objective: 'Expliquer les tirs cadrés attendus par la décomposition exacte volume × précision. Symétrie HOME ↔ AWAY par lieu miroir.',
      trigger: 'Support ≥ 5 paires valides (SOT ≤ SHOTS). L1 : régime MD-3 actif (Q1/Q4) ou sensibilité LOO cohérente. L2 : rang couplé ≥ 0,85 / ≤ 0,15, JOINT_VOLUME_AND_PRECISION dès 0,75, ou ADVERSE_SOT_SUPPRESSION ≤ 0,20.',
      indicators: ['C0/C1/C2_precision (%)', 'contextual_precision_gap (pp)', 'contextual_gap_sensitivity (LOO)', 'coupled_expected_sot_md3', 'md3_decomposition (Δ_vol, Δ_prec, Δ_inter)', 'expected_non_sot_attrition_shots'],
      interpretation: 'Un déficit de précision seul ne justifie JAMAIS SOT Under si le volume de tirs porte les SOT couplés au-dessus de la référence (Volume Compensation).',
      contradictions: ['Couplage SHOTS_SOT_COUPLED', 'Résultats exploratoires Week-03 défavorables sur SOT', 'Dispersion V/μ élevée sous-performante'],
      limits: ['Extension expérimentale MD-3 : C2 MAE n’a pas battu B1 sur Week-03 et 5B SOT Over a montré un résidu négatif (-0,017).'],
    },
    n3: {
      formula: 'p = (ΣSOT + 0.5)/(ΣShots + 1.0) ; p2 = p·q·(1-r) / [p·q·(1-r) + (1-p)·(1-q)·r]\nSOT_coupled = V_ctx(SS3B) · p2  vs  Ref_comm = V_ref(SS3B) · r\nΔ_vol = (V_ctx - V_ref)·r ; Δ_prec = V_ref·(p2 - r) ; Δ_inter = (V_ctx - V_ref)·(p2 - r)',
      units: 'Précisions en % ; écarts/LOO en pp ; SOT couplés en sot/m ; rang [0, 1].',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'V_ctx = 18.0 (réf 13.0), p2 = 30.0 % (réf 34.0 %) → Ref_comm = 4.42, SOT_coupled = 5.40 (Δ_vol = +1.70, Δ_prec = -0.52, Δ_inter = -0.20) → VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT.',
      },
      experimental: 'Résultats exploratoires Week-03 DÉFAVORABLES préservés : C2 MAE n’a pas battu B1 ; 5B SOT Over résidu -0,017 (vs +0,025 en 5A) ; 5B SOT Under -0,032. Forte dispersion V/μ sous-performante.',
      validation: 'Extension expérimentale MD-3 avec réserves scientifiques explicites.',
      sources: ['tools/diagnostics/ss_3g/primitives.py:530-665', 'tools/diagnostics/ss_3g/signals_synthesis.py:225-275,815-967'],
    },
    relatedGuideDocIds: ['shots_sot_coupling', 'redundancy_and_dependency', 'graduation_l1_l2_l3'],
    ctsoLeads: [
      {
        axes: [2, 3, 4, 5, 6, 7],
        hypothesis: 'Isoler si l’attente SOT repose sur un levier volume, précision, ou les deux (priorité d’étude propriétaire CTSO Corners & SOT).',
        metrics: 'C0/C1/C2, LOO, Δ_vol/Δ_prec/Δ_inter, attrition non cadrée, MD-5, V/μ SOT',
        event: 'Team SOT Y ≥ ⌈λ⌉, Y ≥ ⌈λ + m⌉, lignes 3.5..7.5',
        confounders: 'Couplage SHOTS_SOT_COUPLED, tirs hors surface, variance discrète des petits compteurs.',
        counters: 'Résidu négatif Week-03 (5B), haute dispersion V/μ, PRECISION_DEFICIT_OVERRIDES_VOLUME.',
        limits: 'Déficit de précision seul ≠ SOT Under.',
      },
    ],
  },
  STAT_CORNERS_TEAM: {
    typeId: 'STAT_CORNERS_TEAM',
    title: 'Super Corners',
    visualFamily: 'CORNERS',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['CORNERS'],
    producedFamilies: ['CORNERS'],
    nativeExpressions: ['TEAM_EXPANSION (CORNERS OVER)', 'TEAM_SUPPRESSION (CORNERS UNDER)'],
    complementaryMarkets: ['H2H Corners', 'Match Total Corners (vérifier MD-2 et FE-001)'],
    possibleMechanisms: ['JOINT_EXPANSION', 'OWN_PRODUCTION_REMARKABLE', 'ADVERSE_INDUCED_EXPANSION', 'SUPPRESSION', 'CONTEXTUAL_DIVERGENCE', 'NEUTRAL_OR_MIXED', 'INSUFFICIENT_SUPPORT'],
    n1: 'Consensus médian lieu (C2 = (p + q) / 2) confrontant la production de corners propre aux concessions adverses miroirs, enrichi par la part territoriale indépendante.',
    n2: {
      objective: 'Mesurer la pression sur corners par médianes robustes et part de touches dans la surface adverse. Symétrie HOME ↔ AWAY.',
      trigger: 'Support ≥ 5. L1 : rang ≥ 0,75 / ≤ 0,25 ou divergence Q4×Q1. L2 : rang ≥ 0,85, ≤ 0,15, JOINT_EXPANSION avec territorial_share ≥ 55 %, expansion Q4 avec saturation B1, ou suppression adverse ≤ 0,20.',
      indicators: ['C0_production', 'Q_opponent_concessions', 'R_venue_median', 'C2_contextual_index', 'territorial_share', 'b1_saturation_cap_hit'],
      interpretation: 'La part territoriale (touches_opp_box) apporte un levier indépendant des compteurs de corners.',
      contradictions: ['Plafond q80 adverse bas sur lignes 6.5/7.5', 'MD-4 (blocs/arrêts) non causal'],
      limits: ['Médianes discrètes sensibles aux ex æquo (d’où mid-rank CDF).'],
    },
    n3: {
      formula: 'C1 = (p + r) / 2 ; C2 = (p + q) / 2 ; Δ_adv = C2 - C1 = (q - r) / 2\nterritorial_share = touches_opp_box_side / (touches_H + touches_A)',
      units: 'corners/m ; part territoriale en % ; rang [0, 1].',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME : p = 7.0, q = 6.5, r = 5.0 → C2 = 6.75 (1.35×, Δ_adv = +0.75, rang = 0.82), territorial_share = 61 % (≥ 55 %) → JOINT_EXPANSION (L2).',
      },
      experimental: 'Parité SS-3C à 1e-12. Résultat exploratoire Week-03 (EXP-EXIST-3, non confirmatoire) : territoire indépendant parmi les séparateurs pré-match les plus cohérents sur Corners ; résidu 5B OVER positif (+0,025..+0,037).',
      validation: 'Critères candidats provisoires (UNCALIBRATED_SHADOW_CONTINUOUS).',
      sources: ['tools/diagnostics/ss_3g/primitives.py:750-845', 'tools/diagnostics/ss_3g/signals_synthesis.py:610-810'],
    },
    relatedGuideDocIds: ['md1_compression', 'line_depth_4_5a_5b', 'match_dna'],
    ctsoLeads: [
      {
        axes: [2, 3, 4, 5, 6, 7],
        hypothesis: 'Priorité CTSO : vérifier si le territoire indépendant soutient l’atteinte et les extensions λ + m sur Corners.',
        metrics: 'C0, Q, C2, Δ_adv, territorial_share, q50/q80, MD-4, saturation B1',
        event: 'Team Corners Y ≥ ⌈λ⌉, Y ≥ ⌈λ + m⌉, lignes 4.5..7.5',
        confounders: 'Agrégats MD-4 non causaux, effet score, petite fenêtre.',
        counters: 'Low territory share (< 45 %) sur lignes profondes, résistance adverse.',
        limits: 'Seuils Q4/P85 non calibrés.',
      },
    ],
  },
  STAT_THROWS_TEAM: {
    typeId: 'STAT_THROWS_TEAM',
    title: 'Super Throws',
    visualFamily: 'THROWS',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['THROWS'],
    producedFamilies: ['THROWS'],
    nativeExpressions: ['TEAM_EXPANSION (THROWS OVER)', 'TEAM_SUPPRESSION (THROWS UNDER)', 'TEAM_VS_TOTAL_CANCELLATION_WARNING'],
    complementaryMarkets: ['Match Total Throws (attention découplage FE-001 vs V9)'],
    possibleMechanisms: ['JOINT_EXPANSION', 'OWN_PRODUCTION_REMARKABLE', 'ADVERSE_INDUCED_EXPANSION', 'SUPPRESSION', 'CONTEXTUAL_DIVERGENCE', 'NEUTRAL_OR_MIXED', 'INSUFFICIENT_SUPPORT'],
    n1: 'Estimateur non paramétrique robuste sur les touches (pseudomédianes de Walsh et milieu de Hodges-Lehmann) enrichi par la stabilité MAD et l’ouverture du match.',
    n2: {
      objective: 'Capturer le niveau de touches sans sensibilité excessive aux valeurs extrêmes. Symétrie HOME ↔ AWAY.',
      trigger: 'Support ≥ 5. L1 : rang ≥ 0,75 / ≤ 0,25 ou divergence Q4×Q1. L2 : rang ≥ 0,85, ≤ 0,15, JOINT_EXPANSION avec (MAD ≤ 3,0 OU openness_z < 0), ou suppression adverse ≤ 0,20. (Jamais de shrink B1 sur THROWS.)',
      indicators: ['production_only (Walsh)', 'opponent_concessions (Walsh)', 'contextual_location (Hodges-Lehmann)', 'throws_mad', 'variance_to_mean', 'stability_recent_minus_older'],
      interpretation: 'Famille CONTEXT_DEPENDENT : un volume élevé de touches décrit une fragmentation du jeu, jamais une dominance sportive. Aucun H2H natif produit.',
      contradictions: ['Découplage Team B1 vs Total FE-001 (c3_constant_freshness)', 'Fort taux de configurations mixtes 5B'],
      limits: ['Surdispersion modérée observée (V/μ ≈ 1,36) ; MD-6 repose sur des proxies indirects.'],
    },
    n3: {
      formula: 'Walsh(X) = med_{i≤j}((x_i + x_j)/2)\nctx = med_{a∈own, b∈adv}((a + b)/2) ; neutral = med_{a∈own, c∈ref}((a + c)/2)\nMAD = med(|x_i - med(X)|) ; Δ_adv = ctx - neutral ; B1: shrunk = False',
      units: 'touches/m ; MAD en touches ; openness en z-score.',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'p = 23.0, q = 22.5, r = 19.0, ctx = 22.8 (1.20×, rang = 0.81), MAD = 2.5 (≤ 3.0) → JOINT_EXPANSION (L2 stabilité).',
      },
      experimental: 'Parité SS-3D (7/7 tests techniques). Sur Week-03, dégradation des lignes hautes Throws sous ANNIHILATION.',
      validation: 'Critères candidats provisoires ; aucun H2H natif produit.',
      sources: ['tools/diagnostics/ss_3g/primitives.py:847-946', 'tools/diagnostics/ss_3g/signals_synthesis.py:610-810'],
    },
    relatedGuideDocIds: ['performance_superiority', 'mixed_evidence_ou'],
    ctsoLeads: [
      {
        axes: [2, 3, 5, 6, 7],
        hypothesis: 'Évaluer les touches comme régime de fragmentation latérale en séparant stabilité MAD et découplage FE-001 Total.',
        metrics: 'Walsh, Hodges-Lehmann, MAD, V/μ, openness_z, MD-6, FE001_PUBLISHED vs V9_B1',
        event: 'Team Throws Over/Under 12.5..24.5 (aucun H2H natif)',
        confounders: 'Proxies MD-6 indirects, surdispersion V/μ, game-state.',
        counters: 'MAD > 3.0, configurations mixtes 5B.',
        limits: 'H2H NOT_PRODUCED ; CONTEXT_DEPENDENT.',
      },
    ],
  },

  // --- Monofamilles SIE — Global (separate Team vs Global doc) ---
  STAT_SHOTS_GLOBAL: {
    typeId: 'STAT_SHOTS_GLOBAL',
    title: 'Super Shots (Global)',
    visualFamily: 'SHOTS',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['SHOTS'],
    producedFamilies: ['SHOTS'],
    nativeExpressions: ['TOTAL_BILATERAL (OVER/UNDER)', 'TEAM_VS_TOTAL_CANCELLATION_WARNING', 'H2H_STRICT_AND_CONDITIONAL'],
    complementaryMarkets: ['Match Total Shots', 'Basculer vers Team/H2H en cas d’annulation MD-2 ou concentration ≥ 62 %'],
    possibleMechanisms: ['BILATERAL_EXPANSION', 'BILATERAL_COMPRESSION', 'TEAM_TOTAL_CANCELLATION', 'ASYMMETRIC_UNILATERAL_CONCENTRATION'],
    n1: 'Analyse la résultante globale Shots du match (somme contextuelle H + A vs totaux historiques appariés), la concentration asymétrique (≥ 62 %) et l’annulation Team/Total (MD-2).',
    n2: {
      objective: 'Distinguer expansion/compression bilatérale réelle, annulation MD-2 masquée au Total, et concentration unilatérale.',
      trigger: 'Cascade stricte : (1) BILATERAL_EXPANSION (paired_rank ≥ 0,75 ; L2 ≥ 0,85), (2) BILATERAL_COMPRESSION (≤ 0,25 ; L2 ≤ 0,15), (3) TEAM_TOTAL_CANCELLATION (MD-2, amplitude ≥ 2,0, taux ≥ 65 % ; L2 ≥ 75 %), (4) ASYMMETRIC_UNILATERAL_CONCENTRATION (part ≥ 62 % & rang côté ≥ 0,75 ; L2 ≥ 0,85).',
      indicators: ['total_contextual_count', 'total_over_reference', 'paired_reference_rank', 'home/away_expected_share', 'asymmetric_cancellation_md2', 'native_total_producer'],
      interpretation: 'À la différence du scope Team, le scope Global évalue la géométrie combinée du match.',
      contradictions: ['Cascade if/elif : BILATERAL_EXPANSION masque un éventuel tag concentration (données brutes conservées)', 'FE001_PUBLISHED vs V9_B1'],
      limits: ['L’annulation MD-2 porte sur les espérances et ne prouve pas la supériorité économique sans cotes.'],
    },
    n3: {
      formula: 'paired_tot = [ref_H[k] + ref_A[k]] ; cancel_rate = (|ΔH|+|ΔA| - |ΔH+ΔA|) / (|ΔH|+|ΔA|)\nSeuil amplitude MD-2 SHOTS = 2.0 tirs ; part concentration ≥ 0.62',
      units: 'tirs/m ; taux d’annulation et parts en % ; rang apparié [0, 1].',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'Δ_H = +4.2, Δ_A = -3.8 → somme absolue 8.0 (≥ 2.0), net = +0.4 → cancel_rate = 95 % (≥ 75 %) → TEAM_TOTAL_CANCELLATION (L2).',
      },
      experimental: 'Introduit en Slice 2A ; validation technique complète.',
      validation: 'Critères candidats provisoires (UNCALIBRATED_SHADOW_CONTINUOUS).',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:972-1114', 'tools/diagnostics/ss_3g/match_dna.py:259-310'],
    },
    relatedGuideDocIds: ['md2_cancellation', 'market_comparison'],
    ctsoLeads: [
      {
        axes: [1, 2, 5, 6, 7],
        hypothesis: 'Différencier les matchs à Total véritablement porté (bilatéral) des Totaux neutralisés (MD-2) ou concentrés (Team/H2H).',
        metrics: 'paired_reference_rank, cancel_rate, shares H/A, FE001 vs V9_B1',
        event: 'Match Total Shots (bilatéral) vs dissociation Team Over/Under (MD-2)',
        confounders: 'Écart producteur FE-001 vs V9_B1.',
        counters: 'Cascade if/elif ; faible amplitude.',
        limits: 'Aucune preuve d’edge sans prix.',
      },
    ],
  },
  STAT_SOT_GLOBAL: {
    typeId: 'STAT_SOT_GLOBAL',
    title: 'Super SOT (Global)',
    visualFamily: 'SOT',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['SHOTS', 'SOT'],
    producedFamilies: ['SOT'],
    nativeExpressions: ['TOTAL_BILATERAL (OVER/UNDER)', 'TEAM_VS_TOTAL_CANCELLATION_WARNING', 'H2H_STRICT_AND_CONDITIONAL'],
    complementaryMarkets: ['Match Total SOT (prudent)', 'Team SOT / H2H en cas de MD-2 ou concentration'],
    possibleMechanisms: ['BILATERAL_EXPANSION', 'BILATERAL_COMPRESSION', 'TEAM_TOTAL_CANCELLATION', 'ASYMMETRIC_UNILATERAL_CONCENTRATION'],
    n1: 'Agrégation bilatérale des SOT couplés MD-3 (H + A) comparée aux totaux historiques appariés, avec détection MD-2 et concentration asymétrique.',
    n2: {
      objective: 'Évaluer la structure globale de tirs cadrés du match sans confondre volume et précision.',
      trigger: 'Même cascade GLOBAL : (1) BILATERAL_EXPANSION, (2) BILATERAL_COMPRESSION, (3) TEAM_TOTAL_CANCELLATION (seuil amplitude MD-2 SOT = 0.8), (4) ASYMMETRIC_UNILATERAL_CONCENTRATION (part ≥ 62 %).',
      indicators: ['total_coupled_sot', 'total_c2_at_b1_shots', 'paired_reference_rank', 'home/away_expected_share', 'asymmetric_cancellation_md2'],
      interpretation: 'Permet de repérer quand un Total SOT neutre cache un affrontement très asymétrique.',
      contradictions: ['Couplage SHOTS_SOT_COUPLED', 'Modèle probabiliste bilatéral GLOBAL SOT non finalisé (réserves SS-3A / EXP-EXIST-3)'],
      limits: ['Préserve explicitement les réserves scientifiques SOT (Week-03 C2 MAE).'],
    },
    n3: {
      formula: 'total_coupled_sot = SOT_coupled_H + SOT_coupled_A\nSeuil amplitude MD-2 SOT = 0.8 sot ; part concentration ≥ 0.62',
      units: 'sot/m ; taux MD-2 et parts en % ; rang apparié [0, 1].',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'SOT couplé H = 5.9, A = 5.2 vs réf H = 4.5, A = 3.8 → bilatéral > réf. ; si rang apparié = 0.88 → BILATERAL_EXPANSION (L2).',
      },
      experimental: 'Introduit en Slice 2A (146/146 AVAILABLE sur Week-03) ; réserves Week-03 SOT préservées.',
      validation: 'Extension expérimentale MD-3 ; modèle probabiliste bilatéral différé.',
      sources: ['tools/diagnostics/ss_3g/primitives.py:610-675', 'tools/diagnostics/ss_3g/signals_synthesis.py:972-1114'],
    },
    relatedGuideDocIds: ['shots_sot_coupling', 'md2_cancellation'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Identifier si la structure globale SOT provient d’une expansion bilatérale ou d’une compensation Team/Total.',
        metrics: 'total_coupled_sot, paired_reference_rank, cancel_rate, shares H/A',
        event: 'Match Total SOT vs Team SOT',
        confounders: 'Couplage SHOTS/SOT, petite échelle de compteurs.',
        counters: 'Réserves Week-03 SOT, concentration unilatérale.',
        limits: 'Modèle probabiliste bilatéral GLOBAL SOT différé.',
      },
    ],
  },
  STAT_CORNERS_GLOBAL: {
    typeId: 'STAT_CORNERS_GLOBAL',
    title: 'Super Corners (Global)',
    visualFamily: 'CORNERS',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['CORNERS'],
    producedFamilies: ['CORNERS'],
    nativeExpressions: ['TOTAL_BILATERAL (OVER/UNDER)', 'TEAM_VS_TOTAL_CANCELLATION_WARNING', 'H2H_STRICT_AND_CONDITIONAL'],
    complementaryMarkets: ['Match Total Corners', 'Team Corners / H2H en cas de MD-2 ou concentration ≥ 62 %'],
    possibleMechanisms: ['BILATERAL_EXPANSION', 'BILATERAL_COMPRESSION', 'TEAM_TOTAL_CANCELLATION', 'ASYMMETRIC_UNILATERAL_CONCENTRATION'],
    n1: 'Analyse la somme des indices contextuels Corners (H + A) face aux totaux historiques appariés, la concentration ≥ 62 % et l’annulation MD-2.',
    n2: {
      objective: 'Séparer les matchs à fort/faible volume bilatéral de corners des asymétries masquées au Total.',
      trigger: 'Cascade GLOBAL : (1) BILATERAL_EXPANSION, (2) BILATERAL_COMPRESSION, (3) TEAM_TOTAL_CANCELLATION (seuil amplitude MD-2 CORNERS = 1.0), (4) ASYMMETRIC_UNILATERAL_CONCENTRATION (≥ 62 %).',
      indicators: ['total_contextual_index', 'total_over_reference', 'paired_reference_rank', 'home/away_expected_share', 'asymmetric_cancellation_md2', 'native_total_producer'],
      interpretation: 'Toujours comparer au stade publié (V9_B1 vs FE001_PUBLISHED) pour éviter de confondre écart producteur et MD-2.',
      contradictions: ['FE001_PUBLISHED intégrant match_openness', 'Cascade if/elif'],
      limits: ['Critères candidats provisoires.'],
    },
    n3: {
      formula: 'total_contextual_index = C2_H + C2_A\nSeuil amplitude MD-2 CORNERS = 1.0 corner ; part concentration ≥ 0.62',
      units: 'corners/m ; taux MD-2 et parts en % ; rang apparié [0, 1].',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'C2_H = 7.4 (réf 5.2, +2.2) et C2_A = 2.9 (réf 4.8, -1.9) → somme absolue 4.1 (≥ 1.0), net +0.3 → cancel_rate = 92,7 % → TEAM_TOTAL_CANCELLATION (L2).',
      },
      experimental: 'Introduit en Slice 2A ; validation technique complète.',
      validation: 'Critères candidats provisoires (UNCALIBRATED_SHADOW_CONTINUOUS).',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:972-1114', 'tools/diagnostics/ss_3g/match_dna.py:259-310'],
    },
    relatedGuideDocIds: ['md2_cancellation', 'market_comparison'],
    ctsoLeads: [
      {
        axes: [1, 2, 5, 6, 7],
        hypothesis: 'Déterminer si la valeur analytique réside dans le Total Corners ou dans le duel Team/H2H masqué par MD-2.',
        metrics: 'total_contextual_index, paired_reference_rank, cancel_rate, shares, FE-001 vs B1',
        event: 'Match Total Corners vs Team Corners / H2H Corners',
        confounders: 'Substitution GLM FE-001.',
        counters: 'TEAM_TOTAL_CANCELLATION, faible amplitude.',
        limits: 'Sans prix bookmaker, aucune supériorité économique établie.',
      },
    ],
  },
  STAT_THROWS_GLOBAL: {
    typeId: 'STAT_THROWS_GLOBAL',
    title: 'Super Throws (Global)',
    visualFamily: 'THROWS',
    category: 'SIE_SINGLE_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['THROWS'],
    producedFamilies: ['THROWS'],
    nativeExpressions: ['TOTAL_BILATERAL (OVER/UNDER)', 'TEAM_VS_TOTAL_CANCELLATION_WARNING', 'H2H_STRICT_AND_CONDITIONAL'],
    complementaryMarkets: ['Match Total Throws (référence 2 × mean_throws − 1)', 'Team Throws si MD-2'],
    possibleMechanisms: ['BILATERAL_EXPANSION', 'BILATERAL_COMPRESSION', 'CLOSED_MATCH_TOTAL_THROWS_SURGE', 'TEAM_TOTAL_CANCELLATION', 'ASYMMETRIC_UNILATERAL_CONCENTRATION'],
    n1: 'Structure globale des touches (somme des localisations Hodges-Lehmann) incluant un 5ᵉ mécanisme exclusif : la poussée totale en match fermé (CLOSED_MATCH_TOTAL_THROWS_SURGE).',
    n2: {
      objective: 'Identifier les matchs à fort/faible volume bilatéral de touches, les poussées en match fermé, les annulations MD-2 et les concentrations asymétriques.',
      trigger: 'Cascade : (1) BILATERAL_EXPANSION, (2) BILATERAL_COMPRESSION, (3) CLOSED_MATCH_TOTAL_THROWS_SURGE (openness_z < 0 && paired_rank ≥ 0,75 ; L2 ≥ 0,85), (4) TEAM_TOTAL_CANCELLATION (seuil 2.5 touches), (5) ASYMMETRIC_UNILATERAL_CONCENTRATION (≥ 62 %).',
      indicators: ['total_contextual_location', 'paired_reference_rank', 'openness_z_score', 'asymmetric_cancellation_md2', 'native_total_producer (FE001 vs V9_FALLBACK)'],
      interpretation: 'Distingue le Total Throws (parfois FE001_PUBLISHED c3_constant_freshness) de la somme des localisations Team.',
      contradictions: ['Découplage fréquent Team vs Total FE-001', 'match_openness_defaulted inhibe le 3ᵉ mécanisme'],
      limits: ['Aucun H2H natif Throws produit ; famille CONTEXT_DEPENDENT.'],
    },
    n3: {
      formula: 'total_contextual_location = loc_H + loc_A\nRéf. native Total Throws = 2 · mean_throws − 1\nSeuil amplitude MD-2 THROWS = 2.5 touches',
      units: 'touches/m ; openness en z-score ; rang apparié [0, 1].',
      graduation: 'L0 / L1 / L2 / L3 (dynamique producteur) / INSUFFICIENT_EVIDENCE.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'openness_z = -0.78 z, paired_rank = 0.87 (une équipe légèrement sous réf. donc non bilatéral) → CLOSED_MATCH_TOTAL_THROWS_SURGE (L2).',
      },
      experimental: 'Introduit en Slice 2A ; validation technique complète.',
      validation: 'Critères candidats provisoires.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1032-1065', 'tools/diagnostics/ss_3g/match_dna.py:259-310'],
    },
    relatedGuideDocIds: ['md2_cancellation', 'performance_superiority'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Examiner si les matchs fermés amplifient durablement le Total Throws au-delà de 2 × mean_throws − 1.',
        metrics: 'openness_z, total_contextual_location, paired_rank, FE001 vs V9_FALLBACK, MD-6',
        event: 'Match Total Throws Over / Under (ligne native)',
        confounders: 'match_openness_defaulted, c3_constant_freshness divergent.',
        counters: 'TEAM_TOTAL_CANCELLATION, forte MAD.',
        limits: 'H2H NOT_PRODUCED.',
      },
    ],
  },

  // --- Cross-Market Team (6 types × H/A) ---
  CROSS_MULTIFAMILY_EXPANSION: {
    typeId: 'CROSS_MULTIFAMILY_EXPANSION',
    title: 'Multifamily Expansion',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'],
    producedFamilies: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'],
    nativeExpressions: ['TEAM_EXPANSION (familles en expansion Q4)'],
    complementaryMarkets: ['Team Over sur les familles convergentes (privilégier domaines distincts)', 'H2H'],
    possibleMechanisms: ['CONVERGENT_MULTI_FAMILY'],
    n1: 'Convergence d’expansion en quartile supérieur sur au moins 3 familles couvrant au moins 2 domaines distincts (SHOTS/SOT comptant pour 1 seul domaine couplé).',
    n2: {
      objective: 'Repérer les poussées statistiques multi-dimensionnelles pour une même équipe tout en gardant trace des dépendances.',
      trigger: 'len(expanding_families) >= 3 ET len(distinct_family_domains) >= 2. Toujours gradué L2 dès déclenchement.',
      indicators: ['expanding_families', 'distinct_family_domains', 'simultaneous_suppressed_families', 'dependency_guards'],
      interpretation: 'SHOTS + SOT ne valent qu’un seul domaine (SHOTS_SOT_COUPLED). Même entre domaines distincts, l’indépendance statistique n’est pas démontrée.',
      contradictions: ['Présence de simultaneous_suppressed_families', 'Redondance SHOTS/SOT'],
      limits: ['La convergence 3-familles n’est pas une condition universelle de valeur.'],
    },
    n3: {
      formula: 'len(exp_fams) ≥ 3 && len(domains(exp_fams)) ≥ 2\ndomains: {SHOTS, SOT} → SHOTS_SOT_COUPLED ; CORNERS → CORNERS ; THROWS → THROWS',
      units: 'Compteur de familles et de domaines distincts.',
      graduation: 'ACTIVE_STRUCTURAL_CANDIDATE (L2) dès déclenchement.',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'AWAY en expansion Q4 sur SHOTS, SOT et CORNERS → 3 familles, 2 domaines distincts → CONVERGENT_3_FAMILIES_2_DISTINCT_DOMAINS (L2).',
      },
      experimental: 'Exploratoire (UNCALIBRATED_SHADOW_CONTINUOUS).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:48-68,1116-1149'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'redundancy_and_dependency', 'shots_sot_coupling'],
    ctsoLeads: [
      {
        axes: [2, 4, 5, 7],
        hypothesis: 'Comparer la tenue de λ / λ + m sous convergence multi-domaines vs concentration sur 1 famille.',
        metrics: 'expanding_families, distinct_family_domains, simultaneous_suppressed_families',
        event: 'Team Over / λ + m évalué séparément par famille',
        confounders: 'Corrélation possession/territoire entre Shots et Corners ; couplage Shots/SOT.',
        counters: 'Familles simultanément supprimées.',
        limits: 'Indépendance entre domaines non prouvée.',
      },
    ],
  },
  CROSS_CONCENTRATED_EXPANSION: {
    typeId: 'CROSS_CONCENTRATED_EXPANSION',
    title: 'Concentrated Expansion',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'],
    producedFamilies: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'],
    nativeExpressions: ['TEAM_EXPANSION (1–2 familles ciblées)'],
    complementaryMarkets: ['Team Over ciblé et profondeur 4/5A/5B sur la famille en queue P85'],
    possibleMechanisms: ['CONCENTRATED_EXPANSION'],
    n1: 'Expansion marquée concentrée sur 1 ou 2 familles statistiques (sans exiger de convergence 3-familles), active L2 si queue haute P85 sur SHOTS, CORNERS ou THROWS.',
    n2: {
      objective: 'Ne pas passer à côté d’un signal très fort isolé sur une seule famille.',
      trigger: 'Hors MULTIFAMILY_EXPANSION. L1 : 2 familles / 2 domaines sans P85. L2 : 1–2 familles avec au moins SHOTS, CORNERS ou THROWS à rang ≥ 0,85.',
      indicators: ['expanding_families', 'deep_tail_families_p85', 'simultaneous_suppressed_families'],
      interpretation: 'SOT seul à P85 ne déclenche pas deep_single_fams (réservé à SHOTS/CORNERS/THROWS).',
      contradictions: ['Familles simultanément supprimées sur d’autres axes'],
      limits: ['Exploratoire ; vérifier les opérandes individuels de la famille concentrée.'],
    },
    n3: {
      formula: 'L2 si len(exp_fams) ∈ {1,2} && ∃f ∈ {SHOTS,CORNERS,THROWS} : rank(f) ≥ 0.85\nL1 si len(exp_fams) == 2 && len(domains) == 2 sans P85',
      units: 'Rang empirique [0, 1] ; compteur de familles.',
      graduation: 'L1 ou L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME en expansion sur CORNERS (rang 0.89 ≥ 0.85) seul → CONCENTRATED_CORNERS (L2).',
      },
      experimental: 'Exploratoire (UNCALIBRATED_SHADOW_CONTINUOUS).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1150-1174'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'line_depth_4_5a_5b'],
    ctsoLeads: [
      {
        axes: [2, 4, 5, 7],
        hypothesis: 'Étudier la robustesse des extensions de ligne sur une seule famille extrême (P85) sans convergence globale.',
        metrics: 'deep_tail_families_p85, simultaneous_suppressed_families, 5A/5B',
        event: 'Team Over / λ + m sur la famille concentrée',
        confounders: 'Bruit d’échantillonnage sur 1 seule famille.',
        counters: 'Supressions simultanées sur les autres familles.',
        limits: 'SOT seul exclu de deep_single_fams.',
      },
    ],
  },
  CROSS_OPPONENT_SUPPRESSION: {
    typeId: 'CROSS_OPPONENT_SUPPRESSION',
    title: 'Opponent / Statistical Suppression',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'],
    producedFamilies: ['CORNERS', 'SHOTS', 'SOT', 'THROWS'],
    nativeExpressions: ['TEAM_SUPPRESSION (≥ 2 familles)'],
    complementaryMarkets: ['Team Under Shots/Corners/SOT de la cible', 'H2H adversaire'],
    possibleMechanisms: ['OPPONENT_SUPPRESSION_MULTI'],
    n1: 'Suppression multi-familles (≥ 2 familles Q1 incluant SHOTS ou CORNERS), découvrable sans Annihilation V9. L2 exige un moteur adverse réel.',
    n2: {
      objective: 'Repérer la compression statistique subie par une équipe indépendamment des 6 flags historiques.',
      trigger: 'len(sup_fams) >= 2 && (SHOTS || CORNERS dans sup_fams). L2 : au moins 1 famille tirée par l’adversaire (opp_conc < ref && Δ_adv < 0) ET (≥ 2 domaines OU rang ≤ 0,15 sur cette famille). Sinon L1.',
      indicators: ['suppressed_families', 'adverse_driven_suppressed_families', 'suppression_driver', 'legacy_annihilation_active'],
      interpretation: 'Ne jamais attribuer le mérite à l’adversaire lorsque suppression_driver == OWN_PRODUCTION_WEAKNESS_ONLY (plafonné L1).',
      contradictions: ['Match ouvert (openness_z > 0)', 'Réponse statistique adverse'],
      limits: ['Politique CTSO : exclure le Team Under du favori statistique des propositions ; exiger une suppression identifiée à la ligne exacte pour l’outsider.'],
    },
    n3: {
      formula: 'adverse_sup(f) = (opp_conc < ref) && (adverse_increment < 0)\nL2 si ∃adverse_sup && (len(domains) ≥ 2 || ∃f∈adverse_sup : rank(f) ≤ 0.15)',
      units: 'Rang empirique [0, 1] ; compteur de familles supprimées.',
      graduation: 'L1 (faiblesse propre seule ou 1 domaine hors P15) / L2 (suppression adverse).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'AWAY supprimé sur SHOTS (rang 0.12, Δ_adv -2.4) et CORNERS (0.18, Δ_adv -1.1), sans Annihilation V9 → SUPPRESSED_CORNERS_SHOTS (L2, déclencheur HOME).',
      },
      experimental: 'Cohérent qualitativement avec la robustesse de la suppression adverse observée dans EXP-EXIST-2/3 (exploratoire).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1176-1225'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'contradiction_intelligence'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Tester la tenue de Team Under outsider sur suppression multi-familles adverse vs simple faiblesse propre.',
        metrics: 'suppression_driver, adverse_driven_suppressed_families, q20/q50, 5B UNDER',
        event: 'Team Under outsider à ligne exacte (jamais Team Under favori)',
        confounders: 'Faiblesse propre seule, match ouvert.',
        counters: 'OPPONENT_STATISTICAL_RESPONSE, BOTH_POROUS_DEFENSES.',
        limits: 'Simple infériorité H2H insuffisante.',
      },
    ],
  },
  CROSS_DIVERGENCE_SHOTS_SOT: {
    typeId: 'CROSS_DIVERGENCE_SHOTS_SOT',
    title: 'Divergence Shots / SOT',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['SHOTS', 'SOT'],
    producedFamilies: ['SHOTS', 'SOT'],
    nativeExpressions: ['TEAM_EXPANSION (SHOTS OVER)', 'TEAM_SUPPRESSION (SOT OPEN)'],
    complementaryMarkets: ['Team Shots Over (avec réserve SOT)', 'Éviter extrapolation aveugle vers SOT Over profond'],
    possibleMechanisms: ['SHOTS_EXPANSION_VS_SOT_PRECISION_LOSS'],
    n1: 'Divergence intra-domaine entre un fort volume de tirs (SHOTS Q4) et une dégradation de précision conditionnelle SOT.',
    n2: {
      objective: 'Empêcher de conclure automatiquement à SOT Over lorsque les tirs explosent mais que le cadrage s’érode.',
      trigger: 'SHOTS.remarkable_expansion && (SOT.remarkable_suppression || SOT.remarkable_divergence). L2 si SHOTS rank ≥ 0,85 ; sinon L1.',
      indicators: ['sous-objet shots', 'sous-objet sot', 'md3_decomposition', 'MD-5 (tirs hors surface)'],
      interpretation: 'Signal intra-domaine (SHOTS_SOT_COUPLED). Si SOT affiche VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT, ne pas conclure à SOT Under.',
      contradictions: ['Volume Compensation possible sur SOT'],
      limits: ['Réserves Week-03 SOT applicables ; dépendance structurelle Shots/SOT.'],
    },
    n3: {
      formula: 'SHOTS.rem_exp && (SOT.rem_sup || SOT.rem_div)\nL2 si SHOTS.empirical_rank ≥ 0.85',
      units: 'Shots (tirs/m, ratio ×), SOT (pp précision / rang [0, 1]).',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME SHOTS rank = 0.88 (JOINT_EXPANSION) et SOT PRECISION_DEFICIT_OVERRIDES_VOLUME (LOO négatif) → L2.',
      },
      experimental: 'Exploratoire ; réserves SOT Week-03 préservées.',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1227-1255'],
    },
    relatedGuideDocIds: ['shots_sot_coupling', 'contradiction_intelligence'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Éviter le biais de transfert automatique Shots → SOT lorsque la précision conditionnelle décroche.',
        metrics: 'shots, sot, Δ_vol/Δ_prec, MD-5 box_shot_share_l5',
        event: 'Sélection différentielle Team Shots vs abstention/prudence SOT',
        confounders: 'Tirs périphériques, variance discrète SOT.',
        counters: 'Volume Compensation maintenant SOT > réf.',
        limits: 'Domaine couplé unique.',
      },
    ],
  },
  CROSS_DIVERGENCE_SHOTS_CORNERS: {
    typeId: 'CROSS_DIVERGENCE_SHOTS_CORNERS',
    title: 'Divergence Shots / Corners',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['CORNERS', 'SHOTS'],
    producedFamilies: ['CORNERS', 'SHOTS'],
    nativeExpressions: ['Opposition directionnelle SHOTS vs CORNERS'],
    complementaryMarkets: ['Lecture séparée Team Shots vs Team Corners (aucun transfert aveugle)'],
    possibleMechanisms: ['SHOTS_UP_CORNERS_DOWN', 'CORNERS_UP_SHOTS_DOWN'],
    n1: 'Opposition franche entre volume de tirs et production de corners pour une même équipe (l’un en Q4, l’autre en Q1).',
    n2: {
      objective: 'Empêcher de confondre domination par frappes et domination par corners.',
      trigger: '(SHOTS Q4 && CORNERS Q1) OU (CORNERS Q4 && SHOTS Q1). L2 si au moins un rang ≥ 0,85 ou ≤ 0,15 ; sinon L1.',
      indicators: ['sous-objet shots', 'sous-objet corners', 'territorial_share', 'MD-5', 'MD-4'],
      interpretation: 'SHOTS_UP_CORNERS_DOWN évoque souvent des frappes lointaines ; CORNERS_UP_SHOTS_DOWN évoque des centres/pressions bloqués.',
      contradictions: ['Inversion de tendance récente L5 (MD-7)'],
      limits: ['Introduit en Slice 2A ; peut être absent d’un batch donné.'],
    },
    n3: {
      formula: '(SHOTS.rem_exp && CORNERS.rem_sup) || (CORNERS.rem_exp && SHOTS.rem_sup)\nL2 si rank(SHOTS) ou rank(CORNERS) dans {≤ 0.15, ≥ 0.85}',
      units: 'ratios × réf. et rangs [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'Équipe à SHOTS rank = 0.87 (faible part surface L5) et CORNERS rank = 0.19 → SHOTS_UP_CORNERS_DOWN (L2).',
      },
      experimental: 'Exploratoire (UNCALIBRATED_SHADOW_CONTINUOUS).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1257-1288'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'contradiction_intelligence'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Expliquer pourquoi deux indicateurs offensifs majeurs divergent via la pénétration surface (MD-5) et les déviations (MD-4).',
        metrics: 'shots, corners, territorial_share, MD-5, MD-4',
        event: 'Investigation sélective famille par famille',
        confounders: 'Bruit d’échantillonnage 5–8 matchs.',
        counters: 'Tendance L5 (MD-7) rééquilibrant la divergence.',
        limits: 'MD-4/MD-5 non causaux.',
      },
    ],
  },
  CROSS_DIVERGENCE_CORNERS_THROWS: {
    typeId: 'CROSS_DIVERGENCE_CORNERS_THROWS',
    title: 'Divergence Corners / Throws',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'TEAM',
    constructionFamilies: ['CORNERS', 'THROWS'],
    producedFamilies: ['CORNERS', 'THROWS'],
    nativeExpressions: ['Opposition directionnelle CORNERS vs THROWS'],
    complementaryMarkets: ['Lecture sélective Team Throws vs Team Corners selon profil tactique'],
    possibleMechanisms: ['THROWS_UP_CORNERS_DOWN', 'CORNERS_UP_THROWS_DOWN'],
    n1: 'Opposition entre activité latérale sur les touches (THROWS) et pression dans la surface (CORNERS) pour une même équipe.',
    n2: {
      objective: 'Séparer fragmentation latérale (touches) et siège de surface (corners).',
      trigger: '(THROWS Q4 && CORNERS Q1) OU (CORNERS Q4 && THROWS Q1). L2 si au moins un rang ≥ 0,85 ou ≤ 0,15 ; sinon L1.',
      indicators: ['sous-objet corners', 'sous-objet throws', 'MD-6 (fragmentation)', 'territorial_share'],
      interpretation: 'Deux domaines distincts mais pouvant partager un contexte de match fermé.',
      contradictions: ['Inversion de régime récent L5'],
      limits: ['Exploratoire ; MD-6 = proxies indirects.'],
    },
    n3: {
      formula: '(THROWS.rem_exp && CORNERS.rem_sup) || (CORNERS.rem_exp && THROWS.rem_sup)\nL2 si rank(CORNERS) ou rank(THROWS) dans {≤ 0.15, ≥ 0.85}',
      units: 'ratios × réf. et rangs [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME THROWS rank = 0.88 et CORNERS rank = 0.21 → THROWS_UP_CORNERS_DOWN (L2).',
      },
      experimental: 'Exploratoire (UNCALIBRATED_SHADOW_CONTINUOUS).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1290-1319'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'performance_superiority'],
    ctsoLeads: [
      {
        axes: [2, 5, 6, 7],
        hypothesis: 'Vérifier si la fragmentation latérale (touches) se substitue à la pression dans la surface (corners).',
        metrics: 'corners, throws, MD-6 (dégagements, directness, PPDA), openness_z',
        event: 'Lecture différenciée Team Throws vs Team Corners',
        confounders: 'Proxies MD-6 indirects, surdispersion Throws.',
        counters: 'Tendance L5 contraire.',
        limits: 'Aucune causalité prouvée.',
      },
    ],
  },

  // --- Cross-Market Global (5 types) ---
  CROSS_BILATERAL_EXPANSION: {
    typeId: 'CROSS_BILATERAL_EXPANSION',
    title: 'Bilateral Expansion',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['CORNERS', 'SHOTS', 'THROWS'],
    producedFamilies: ['CORNERS', 'SHOTS', 'THROWS'],
    nativeExpressions: ['TOTAL_BILATERAL (OVER sur ≥ 2 familles)'],
    complementaryMarkets: ['Match Total Over sur les familles concernées (comparer FE-001 vs V9_B1)'],
    possibleMechanisms: ['BILATERAL_UP_MULTI'],
    n1: 'Match statistiquement actif où les deux équipes dépassent simultanément leurs références de lieu sur au moins 2 familles (SHOTS, CORNERS, THROWS — hors SOT).',
    n2: {
      objective: 'Identifier les matchs à expansion globale partagée plutôt qu’unilatérale.',
      trigger: 'len(bilateral_above_ref) >= 2 (parmi SHOTS, CORNERS, THROWS). L2 si ≥ 2 domaines distincts ET ≥ 1 rang apparié ≥ 0,75 ; sinon L1.',
      indicators: ['families', 'total_contextual', 'total_over_reference', 'paired_reference_rank'],
      interpretation: 'Exclut SOT du comptage bilatéral. Ne garantit pas un match ouvert en buts (ex. CORNERS + THROWS).',
      contradictions: ['Divergence FE-001 vs SS-RCS sur Total'],
      limits: ['TIER_1_IMMEDIATE_STRUCTURAL (invariant structurel non calibré).'],
    },
    n3: {
      formula: 'len({f ∈ {SHOTS,CORNERS,THROWS} : H_f > ref_H && A_f > ref_A}) ≥ 2\nL2 si len(domains) ≥ 2 && ∃f : paired_rank(f) ≥ 0.75',
      units: 'ratios × réf. et rangs appariés [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'Deux équipes > réf. sur SHOTS (rang apparié 0.81) et CORNERS (0.72) → BILATERAL_UP_SHOTS_CORNERS (L2).',
      },
      experimental: 'Exploratoire (STRUCTURAL_INVARIANT_ONLY).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:283-286,1322-1342'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'market_comparison'],
    ctsoLeads: [
      {
        axes: [2, 5, 6],
        hypothesis: 'Étudier la tenue des Totaux Over lorsque la poussée est véritablement bilatérale et multi-domaines.',
        metrics: 'families, paired_reference_rank, PROB_OVER_MEDIAN_*, rangs Totaux 1–3',
        event: 'Match Total Over par famille concernée',
        confounders: 'Substitution FE-001 contradictoire.',
        counters: 'P(Total Over) ≤ 45 %, MD-2 sur une autre famille.',
        limits: 'SOT exclu du décompte bilatéral.',
      },
    ],
  },
  CROSS_LOW_GENERAL_ACTIVITY: {
    typeId: 'CROSS_LOW_GENERAL_ACTIVITY',
    title: 'Bilateral Low (Low General Activity)',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['CORNERS', 'SHOTS', 'THROWS'],
    producedFamilies: ['CORNERS', 'SHOTS', 'THROWS'],
    nativeExpressions: ['TOTAL_BILATERAL (UNDER sur ≥ 2 familles)'],
    complementaryMarkets: ['Match Total Under et lignes Team Under sur les familles comprimées'],
    possibleMechanisms: ['BILATERAL_DOWN_MULTI'],
    n1: 'Compression globale où les deux équipes se situent simultanément sous leurs références lieu sur au moins 2 familles (SHOTS, CORNERS, THROWS — hors SOT).',
    n2: {
      objective: 'Détecter les rencontres à faible intensité statistique généralisée.',
      trigger: 'len(bilateral_below_ref) >= 2 (parmi SHOTS, CORNERS, THROWS). L2 si ≥ 2 domaines distincts ET ≥ 1 rang apparié ≤ 0,25 ; sinon L1.',
      indicators: ['families', 'total_contextual', 'total_over_reference', 'paired_reference_rank'],
      interpretation: 'Exclut SOT. Vérifier l’absence de Total FE-001 haussier contredisant la compression SS-RCS.',
      contradictions: ['FE001_PUBLISHED au-dessus de la référence'],
      limits: ['TIER_1_IMMEDIATE_STRUCTURAL (non calibré).'],
    },
    n3: {
      formula: 'len({f ∈ {SHOTS,CORNERS,THROWS} : H_f < ref_H && A_f < ref_A}) ≥ 2\nL2 si len(domains) ≥ 2 && ∃f : paired_rank(f) ≤ 0.25',
      units: 'ratios × réf. et rangs appariés [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'Deux équipes < réf. sur SHOTS (0.19) et THROWS (0.28) → BILATERAL_DOWN_SHOTS_THROWS (L2).',
      },
      experimental: 'Exploratoire (STRUCTURAL_INVARIANT_ONLY).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:287-290,1344-1363'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'market_comparison'],
    ctsoLeads: [
      {
        axes: [2, 5, 6],
        hypothesis: 'Vérifier si la compression bilatérale multi-domaines renforce les Totaux Under.',
        metrics: 'families, paired_reference_rank, 1 - PROB_OVER_MEDIAN_*',
        event: 'Match Total Under sur familles comprimées',
        confounders: 'Match ouvert en buts ou carton rouge.',
        counters: 'FE-001 haussier.',
        limits: 'SOT exclu du décompte bilatéral.',
      },
    ],
  },
  CROSS_HOMOGENEOUS_DOMINANCE: {
    typeId: 'CROSS_HOMOGENEOUS_DOMINANCE',
    title: 'Homogeneous Dominance',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['SHOTS', 'CORNERS', 'TERRITORY', 'THROWS'],
    producedFamilies: ['SHOTS'],
    nativeExpressions: ['H2H_STRICT_AND_CONDITIONAL (SHOTS FAVORED_SIDE)'],
    complementaryMarkets: ['H2H Shots & Corners du camp dominant', 'Team Over dominant / Under adverse selon mécanismes individuels'],
    possibleMechanisms: ['HOMOGENEOUS'],
    n1: 'Un même camp domine simultanément SHOTS, CORNERS et TERRITOIRE (touches surface), couplé à au moins une asymétrie remarquable (Q4/Q1).',
    n2: {
      objective: 'Qualifier l’alignement multi-axes d’un leader statistique (à distinguer de la famille d’expression par défaut SHOTS).',
      trigger: 'dom(SHOTS) == dom(CORNERS) == dom(TERRITORY) ∈ {HOME, AWAY} ET ≥ 1 famille (SHOTS/CORNERS/THROWS) remarquable. L2 si queue extrême P85/P15.',
      indicators: ['dominant_sides (SHOTS, CORNERS, TERRITORY, THROWS)', 'rangs empiriques'],
      interpretation: 'Soutient la cohérence d’un H2H orienté — mais gagner le duel H2H n’implique pas automatiquement d’atteindre son lambda ! (Si THROWS va à l’adversaire, c’est fréquent et non contradictoire.)',
      contradictions: ['TIED_OR_INCOMPLETE non émis si un axe est à égalité/manquant', 'Égalités H2H (5–9,5 %) non modélisées par la logistique binaire V9'],
      limits: ['Familles de construction (SHOTS, CORNERS, TERRITOIRE, suivi THROWS) distinctes de l’expression native par défaut (SHOTS).'],
    },
    n3: {
      formula: 'len(core_dom) == 3 && len(set(core_dom)) == 1 && has_any_remarkable\ncore_dom = [dom(SHOTS), dom(CORNERS), dom(TERRITORY)]',
      units: 'Catégories HOME / AWAY / TIE + rangs [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME domine SHOTS, CORNERS et TERRITOIRE avec SHOTS HOME rang = 0.88 → HOMOGENEOUS (L2).',
      },
      experimental: 'Exploratoire ; qualification H2H ouverte sous EVAL-001/002.',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:291-304,1365-1392'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'market_comparison'],
    ctsoLeads: [
      {
        axes: [1, 3, 6, 7],
        hypothesis: 'Confronter la dominance homogène (E1) au favori H2H natif (E2 ≥ 55 %) et vérifier séparément l’atteinte du lambda.',
        metrics: 'dominant_sides, PROP_HOME_MORE_*, 1X2 favorite, V3/V1/V2 P4',
        event: 'H2H strict (égalité séparée !) vs atteinte λ',
        confounders: 'Égalités H2H, dominance à bas volume absolu.',
        counters: 'relative_dominance_without_lambda_attainment_risk.',
        limits: 'Note : TIED_OR_INCOMPLETE reste non émis (anomalie connue hors WEB-024).',
      },
    ],
  },
  CROSS_CROSSED_DOMINANCE: {
    typeId: 'CROSS_CROSSED_DOMINANCE',
    title: 'Crossed Dominance',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['SHOTS', 'CORNERS', 'TERRITORY', 'THROWS'],
    producedFamilies: ['SHOTS'],
    nativeExpressions: ['H2H_STRICT_AND_CONDITIONAL (SHOTS OPEN)'],
    complementaryMarkets: ['Investigation sélective par famille (éviter toute extrapolation H2H uniforme)'],
    possibleMechanisms: ['CROSSED'],
    n1: 'Les deux camps se partagent la tête entre SHOTS, CORNERS et TERRITOIRE, couplé à une asymétrie remarquable — alerte contre toute extrapolation uniforme.',
    n2: {
      objective: 'Signaler un profil de dominance croisée où un favori sur une famille peut être dominé sur une autre.',
      trigger: 'len(set(core_dom)) == 2 (les deux camps présents parmi SHOTS, CORNERS, TERRITOIRE) ET ≥ 1 famille remarquable. L2 si queue P85/P15.',
      indicators: ['dominant_sides (SHOTS, CORNERS, TERRITORY, THROWS)'],
      interpretation: 'Signal de nuance et de sélectivité (direction OPEN) — jamais une recommandation directionnelle globale.',
      contradictions: ['Divergence entre favori sportif et favori statistique'],
      limits: ['Expression par défaut SHOTS uniquement ; vérifier chaque axe individuellement.'],
    },
    n3: {
      formula: 'len(set([dom(SHOTS), dom(CORNERS), dom(TERRITORY)])) == 2 && has_any_remarkable',
      units: 'Catégories HOME / AWAY / TIE + rangs [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'HOME domine SHOTS (rang 0.87) tandis qu’AWAY domine CORNERS et TERRITOIRE → CROSSED (L2).',
      },
      experimental: 'Exploratoire (STRUCTURAL_INVARIANT_ONLY).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:291-304,1365-1392'],
    },
    relatedGuideDocIds: ['cross_family_intelligence', 'contradiction_intelligence'],
    ctsoLeads: [
      {
        axes: [1, 6, 7],
        hypothesis: 'Éviter l’extrapolation H2H d’une famille dominante vers une autre lorsqu’un désaccord structurel est présent.',
        metrics: 'dominant_sides, PROP_HOME_MORE_*, 1X2',
        event: 'Abstention d’extrapolation / choix sélectif par famille',
        confounders: 'Conflit entre style de jeu et efficacité territoriale.',
        counters: 'Alignement trompeur sur 1 seule métrique.',
        limits: 'Direction OPEN uniquement.',
      },
    ],
  },
  CROSS_CLOSED_GAME_EXPANSION: {
    typeId: 'CROSS_CLOSED_GAME_EXPANSION',
    title: 'Closed Game Expansion',
    visualFamily: 'CROSS_MARKET',
    category: 'SIE_CROSS_FAMILY',
    scopeKind: 'GLOBAL',
    constructionFamilies: ['CORNERS', 'THROWS'],
    producedFamilies: ['CORNERS', 'THROWS'],
    nativeExpressions: ['TEAM_EXPANSION (THROWS et/ou CORNERS)'],
    complementaryMarkets: ['Team Over Throws / Corners des couples indiqués', 'Match Total Throws (vérifier FE-001)'],
    possibleMechanisms: ['CLOSED_OPENNESS_WITH_STATISTICAL_EXPANSION'],
    n1: 'Expansion remarquable des THROWS et/ou CORNERS dans un match fermé en buts (openness_z < 0) : faible ouverture offensive ≠ faible activité statistique.',
    n2: {
      objective: 'Mettre en évidence la fragmentation latérale ou les corners sur attaques placées dans un environnement fermé en buts.',
      trigger: 'openness_regime == CLOSED_ENVIRONMENT (openness_z < 0, non defaulted) ET ≥ 1 couple (side, THROWS|CORNERS) en expansion Q4. L2 si queue haute P85.',
      indicators: ['openness_z_score (en z, jamais ×)', 'expanding_side_families (SIDE:FAM)'],
      interpretation: 'Ne se déclenche jamais si match_openness_defaulted est vrai. Évalue bien THROWS ET CORNERS.',
      contradictions: ['Découplage Team Throws vs FE-001 Total Throws', 'Surdispersion Throws (MAD)'],
      limits: ['Exploratoire ; MD-6 fournit des proxies indirects uniquement.'],
    },
    n3: {
      formula: 'openness_z < 0 && !openness_defaulted && ∃(s,f) ∈ {H,A}×{THROWS,CORNERS} : rem_exp(s,f)\nL2 si ∃(s,f) : rank(s,f) ≥ 0.85',
      units: 'openness strictement en z-score (z) ; rang [0, 1].',
      graduation: 'L1 / L2 (ACTIVE_STRUCTURAL_CANDIDATE).',
      example: {
        kind: 'EXEMPLE ILLUSTRATIF FICTIF',
        text: 'openness_z = -0.82 z et HOME:THROWS en expansion (rang 0.89) → CLOSED_OPENNESS_WITH_STATISTICAL_EXPANSION (L2).',
      },
      experimental: 'Exploratoire (UNCALIBRATED_SHADOW_CONTINUOUS).',
      validation: 'Candidat structurel non confirmatoire.',
      sources: ['tools/diagnostics/ss_3g/signals_synthesis.py:1394-1424'],
    },
    relatedGuideDocIds: ['native_14_mechanisms', 'performance_superiority'],
    ctsoLeads: [
      {
        axes: [2, 3, 5, 6],
        hypothesis: 'Tester si les matchs fermés favorisent l’expansion statistique sur les touches ou les corners placés.',
        metrics: 'openness_z, expanding_side_families, MAD (Throws), territorial_share (Corners), MD-6',
        event: 'Team Over Throws / Corners des couples indiqués',
        confounders: 'match_openness_defaulted, écart FE-001 Total Throws.',
        counters: 'MAD > 3.0, openness_z proche de 0.',
        limits: 'Proxies MD-6 indirects.',
      },
    ],
  },
});

const ID_TO_TYPE_MAP = Object.freeze({
  H_MINUS_25_ANNIHILATION: 'H_MINUS_25_ANNIHILATION',
  SS3G_HIST_ANNIHILATION: 'H_MINUS_25_ANNIHILATION',
  U25_STERILE_DOMINATION: 'U25_STERILE_DOMINATION',
  SS3G_HIST_STERILE_DOMINATION: 'U25_STERILE_DOMINATION',
  O15_ELITE: 'O15_ELITE',
  SS3G_HIST_O15_ELITE_CARD: 'O15_ELITE',
  O_SHOTS_ELITE: 'O_SHOTS_ELITE',
  SS3G_HIST_SHOTS_ELITE: 'O_SHOTS_ELITE',
  O_CORNERS_ELITE: 'O_CORNERS_ELITE',
  SS3G_HIST_CORNERS_ELITE: 'O_CORNERS_ELITE',
  FAV_O25_STORM: 'FAV_O25_STORM',

  SS3G_STAT_SHOTS_HOME: 'STAT_SHOTS_TEAM',
  SS3G_STAT_SHOTS_AWAY: 'STAT_SHOTS_TEAM',
  SS3G_STAT_SHOTS_GLOBAL: 'STAT_SHOTS_GLOBAL',
  SS3G_STAT_SOT_HOME: 'STAT_SOT_TEAM',
  SS3G_STAT_SOT_AWAY: 'STAT_SOT_TEAM',
  SS3G_STAT_SOT_GLOBAL: 'STAT_SOT_GLOBAL',
  SS3G_STAT_CORNERS_HOME: 'STAT_CORNERS_TEAM',
  SS3G_STAT_CORNERS_AWAY: 'STAT_CORNERS_TEAM',
  SS3G_STAT_CORNERS_GLOBAL: 'STAT_CORNERS_GLOBAL',
  SS3G_STAT_THROWS_HOME: 'STAT_THROWS_TEAM',
  SS3G_STAT_THROWS_AWAY: 'STAT_THROWS_TEAM',
  SS3G_STAT_THROWS_GLOBAL: 'STAT_THROWS_GLOBAL',

  SS3G_CROSS_MULTIFAMILY_EXPANSION_HOME: 'CROSS_MULTIFAMILY_EXPANSION',
  SS3G_CROSS_MULTIFAMILY_EXPANSION_AWAY: 'CROSS_MULTIFAMILY_EXPANSION',
  SS3G_CROSS_CONCENTRATED_EXPANSION_HOME: 'CROSS_CONCENTRATED_EXPANSION',
  SS3G_CROSS_CONCENTRATED_EXPANSION_AWAY: 'CROSS_CONCENTRATED_EXPANSION',
  SS3G_CROSS_OPPONENT_SUPPRESSION_HOME: 'CROSS_OPPONENT_SUPPRESSION',
  SS3G_CROSS_OPPONENT_SUPPRESSION_AWAY: 'CROSS_OPPONENT_SUPPRESSION',
  SS3G_CROSS_DIVERGENCE_SHOTS_SOT_HOME: 'CROSS_DIVERGENCE_SHOTS_SOT',
  SS3G_CROSS_DIVERGENCE_SHOTS_SOT_AWAY: 'CROSS_DIVERGENCE_SHOTS_SOT',
  SS3G_CROSS_DIVERGENCE_SHOTS_CORNERS_HOME: 'CROSS_DIVERGENCE_SHOTS_CORNERS',
  SS3G_CROSS_DIVERGENCE_SHOTS_CORNERS_AWAY: 'CROSS_DIVERGENCE_SHOTS_CORNERS',
  SS3G_CROSS_DIVERGENCE_CORNERS_THROWS_HOME: 'CROSS_DIVERGENCE_CORNERS_THROWS',
  SS3G_CROSS_DIVERGENCE_CORNERS_THROWS_AWAY: 'CROSS_DIVERGENCE_CORNERS_THROWS',

  SS3G_CROSS_BILATERAL_EXPANSION: 'CROSS_BILATERAL_EXPANSION',
  SS3G_CROSS_LOW_GENERAL_ACTIVITY: 'CROSS_LOW_GENERAL_ACTIVITY',
  SS3G_CROSS_HOMOGENEOUS_DOMINANCE: 'CROSS_HOMOGENEOUS_DOMINANCE',
  SS3G_CROSS_CROSSED_DOMINANCE: 'CROSS_CROSSED_DOMINANCE',
  SS3G_CROSS_CLOSED_GAME_EXPANSION: 'CROSS_CLOSED_GAME_EXPANSION',
});

const ENRICHED_ID_BY_LEGACY_FLAG = Object.freeze({
  H_MINUS_25_ANNIHILATION: 'SS3G_HIST_ANNIHILATION',
  U25_STERILE_DOMINATION: 'SS3G_HIST_STERILE_DOMINATION',
  O15_ELITE: 'SS3G_HIST_O15_ELITE_CARD',
  O_SHOTS_ELITE: 'SS3G_HIST_SHOTS_ELITE',
  O_CORNERS_ELITE: 'SS3G_HIST_CORNERS_ELITE',
  FAV_O25_STORM: null,
});

/**
 * P4 — Natural-language popover guides (N1), Decision-oriented reading blocks,
 * and structured Formula / Logic specifications for all 25 specialized records
 * (21 functional Super Signal types, Team vs Global separated).
 *
 * Strictly grounded in I0 verified producer contracts & CTSO EVAL-002.
 * Zero invented formulas, zero invented thresholds, zero automatic recommendations.
 */

export const ANALYTICAL_EXPRESSION_LABELS = Object.freeze({
  'TEAM_SUPPRESSION (SHOTS, CORNERS)': 'Compression attendue des tirs et corners de l’outsider',
  'TEAM_EXPANSION (CORNERS, SHOTS)': 'Hausse potentielle des corners et tirs du favori',
  'H2H_STRICT_AND_CONDITIONAL (SHOTS)': 'Duel H2H tirs en faveur de l’équipe dominante',
  'TEAM_VS_TOTAL_CANCELLATION_WARNING': 'Risque d’annulation entre les effets équipe et le total du match',
  'CLASSIC_ANCHOR_DESCRIPTIVE (GOALS OPEN)': 'Repère descriptif sur les buts (sans direction imposée)',
  'TEAM_SUPPRESSION (SHOTS si défenses solides)': 'Baisse possible des tirs si les deux défenses sont solides',
  'TEAM_EXPANSION (SOT si ouvert/poreux)': 'Exposition possible aux tirs cadrés si le match s’ouvre',
  'CLASSIC_ANCHOR_DESCRIPTIVE (GOALS OVER)': 'Repère descriptif d’ouverture offensive sur les buts',
  'TOTAL_BILATERAL (SHOTS OVER)': 'Orientation total tirs à la hausse si les deux camps portent le volume',
  'TOTAL_BILATERAL (CORNERS OVER)': 'Orientation total corners à la hausse si les deux camps contribuent',
  'Contrat natif V9 préservé (False)': 'Indicateur historique inactif (enrichissement reporté)',
  'TEAM_EXPANSION (SHOTS OVER)': 'Volume de tirs équipe supérieur à la référence de lieu',
  'TEAM_SUPPRESSION (SHOTS UNDER)': 'Volume de tirs équipe comprimé sous la référence de lieu',
  'TEAM_EXPANSION (SOT OVER)': 'Tirs cadrés équipe au-dessus de la référence couplée',
  'TEAM_SUPPRESSION (SOT UNDER)': 'Tirs cadrés équipe comprimés sous la référence couplée',
  'TEAM_EXPANSION (CORNERS OVER)': 'Corners équipe au-dessus de la référence médiane de lieu',
  'TEAM_SUPPRESSION (CORNERS UNDER)': 'Corners équipe comprimés sous la référence médiane de lieu',
  'TEAM_EXPANSION (THROWS OVER)': 'Touches équipe élevées (jeu fragmenté / latéral)',
  'TEAM_SUPPRESSION (THROWS UNDER)': 'Touches équipe faibles (jeu moins interrompu)',
  'TOTAL_BILATERAL (OVER/UNDER)': 'Lecture du total du match (selon expansion ou compression bilatérale)',
  'H2H_STRICT_AND_CONDITIONAL': 'Duel direct H2H entre les deux équipes',
  'TEAM_EXPANSION (familles en expansion Q4)': 'Expansion équipe sur au moins 3 familles convergentes',
  'TEAM_EXPANSION (1–2 familles ciblées)': 'Expansion équipe ciblée sur 1 ou 2 familles fortes',
  'TEAM_SUPPRESSION (≥ 2 familles)': 'Compression équipe simultanée sur au moins 2 familles',
  'TEAM_SUPPRESSION (SOT OPEN)': 'Précision de cadrage dégradée ou divergente',
  'Opposition directionnelle SHOTS vs CORNERS': 'Lecture séparée des tirs et des corners (pas de transfert direct)',
  'Opposition directionnelle CORNERS vs THROWS': 'Lecture séparée des corners et des touches',
  'TOTAL_BILATERAL (OVER sur ≥ 2 familles)': 'Activité totale du match élevée sur au moins 2 familles',
  'TOTAL_BILATERAL (UNDER sur ≥ 2 familles)': 'Activité totale du match faible sur au moins 2 familles',
  'H2H_STRICT_AND_CONDITIONAL (SHOTS FAVORED_SIDE)': 'Cohérence H2H multi-axes en faveur d’une seule équipe',
  'H2H_STRICT_AND_CONDITIONAL (SHOTS OPEN)': 'Dominance partagée entre les deux camps selon l’indicateur',
  'TEAM_EXPANSION (THROWS et/ou CORNERS)': 'Volume élevé de touches ou corners malgré un match fermé en buts',
});

export function humanizeExpressionLabel(raw) {
  if (!raw) return '';
  return ANALYTICAL_EXPRESSION_LABELS[raw] || raw;
}

export const POPOVER_GUIDE_BY_TYPE = Object.freeze({
  H_MINUS_25_ANNIHILATION: {
    meaning: 'Détecte une rencontre où le favori combine une défense nettement plus solide que l’adversaire et une supériorité nette dans la construction ou le volume de tirs.',
    reading: 'Indique un rapport de force asymétrique fort. Sert de point de départ pour regarder la baisse de production de l’outsider et la pression du favori sur les coups de pied arrêtés.',
    markets: 'Tirs et corners de l’outsider à la baisse ; corners du favori à la hausse ; duel H2H tirs.',
    caution: 'Malgré son nom historique, ce signal ne justifie jamais automatiquement un handicap -2.5 buts ni même un Over tirs du favori.',
  },
  U25_STERILE_DOMINATION: {
    meaning: 'Repère un match équilibré défensivement où au moins une équipe crée du volume sans le convertir efficacement en buts.',
    reading: 'Son interprétation dépend entièrement de la solidité réelle des deux défenses et de l’ouverture du match : deux défenses solides en match fermé vont vers un match comprimé.',
    markets: 'Compression des tirs adverses uniquement lorsque les deux défenses sont solides et le match fermé.',
    caution: 'Ne pas le lire comme un signal automatique Under 2.5 buts : avec deux défenses poreuses ou un match ouvert, le scénario s’inverse souvent.',
  },
  O15_ELITE: {
    meaning: 'Identifie un match historiquement jugé ouvert en buts, avec une probabilité modélisée d’au moins 80 % pour plus d’1.5 but et peu de gaspillage offensif.',
    reading: 'Donne un repère général d’environnement offensif favorable aux buts, utile pour contextualiser le rythme global de la rencontre.',
    markets: 'Repère descriptif sur les buts (Over 1.5 / contexte offensif).',
    caution: 'Il s’agit d’un indicateur historique simple : il ne détaille pas la solidité défensive adverse ni les marchés statistiques secondaires.',
  },
  O_SHOTS_ELITE: {
    meaning: 'Signale un total de tirs attendu nettement supérieur à la médiane habituelle de la ligue, avec des équipes peu sujettes au gaspillage.',
    reading: 'Utile pour repérer les matchs rythmés, mais il faut vérifier si les deux équipes contribuent réellement ou si une seule porte tout le volume.',
    markets: 'Total tirs du match (si bilatéral) ou tirs de l’équipe porteuse (si unilatéral).',
    caution: 'Un total élevé porté par un seul camp reste fragile si l’adversaire reste muet ; vérifier aussi la cohérence avec le modèle publié.',
  },
  O_CORNERS_ELITE: {
    meaning: 'Repère une rencontre où la somme des productions habituelles de corners des deux équipes est particulièrement élevée.',
    reading: 'Intéressant comme premier filtre de volume de corners, à confronter aussitôt à la perméabilité réelle des défenses adverses et à la pression dans la surface.',
    markets: 'Total corners du match ou corners de l’équipe la plus pressante.',
    caution: 'Ce repère historique ne tient pas compte des corners concédés par l’adversaire : une défense hermétique peut freiner l’élan attendu.',
  },
  FAV_O25_STORM: {
    meaning: 'Ancien indicateur historique de tempête offensive du favori, conservé pour assurer la continuité des historiques.',
    reading: 'Il n’émet plus aucune alerte dans le moteur actuel ; son éventuelle refonte statistique est reportée à une phase ultérieure.',
    markets: 'Aucune expression active actuellement.',
    caution: 'Ne pas confondre son maintien dans le catalogue avec un signal actif ou une opportunité cachée.',
  },
  STAT_SHOTS_TEAM: {
    meaning: 'Mesure si le volume de tirs attendu d’une équipe se démarque fortement de sa référence de lieu après prise en compte des concessions adverses.',
    reading: 'Permet de comprendre si le volume vient de la force propre de l’équipe, de la perméabilité adverse, ou d’une compression subie.',
    markets: 'Tirs de l’équipe (Over si expansion solide, Under uniquement si suppression claire).',
    caution: 'Ne jamais attribuer une baisse de tirs à la défense adverse sans vérifier le moteur exact ; les tirs lointains restent moins qualitatifs.',
  },
  STAT_SOT_TEAM: {
    meaning: 'Combine le volume de tirs attendu d’une équipe et sa précision de cadrage ajustée à l’adversaire pour estimer ses tirs cadrés.',
    reading: 'Permet de savoir si les tirs cadrés attendus sont portés par beaucoup d’occasions, par un cadrage supérieur, ou par les deux leviers à la fois.',
    markets: 'Tirs cadrés de l’équipe (Over / Under) et duel H2H tirs cadrés.',
    caution: 'Un mauvais pourcentage de cadrage ne suffit jamais à jouer Under si le volume de tirs est très élevé. Les résultats exploratoires sur SOT restent mitigés.',
  },
  STAT_CORNERS_TEAM: {
    meaning: 'Évalue la production attendue de corners d’une équipe en croisant sa médiane habituelle à ce lieu avec les corners concédés par l’adversaire.',
    reading: 'Très pertinent lorsqu’une forte présence dans la surface adverse confirme la pression offensive et dépasse le simple historique de corners.',
    markets: 'Corners de l’équipe (Over / Under) et duel H2H corners.',
    caution: 'Sur les lignes hautes (6.5 / 7.5), vérifier la distribution haute réelle des deux équipes et la résistance adverse avant toute conclusion.',
  },
  STAT_THROWS_TEAM: {
    meaning: 'Mesure de façon robuste si une équipe provoque ou subit un nombre inhabituel de touches, en limitant l’influence des matchs extrêmes.',
    reading: 'Met en évidence un jeu haché, direct ou très latéral. La stabilité d’une équipe d’un match à l’autre et un match fermé renforcent la lecture.',
    markets: 'Touches de l’équipe (Over / Under) ; aucun duel H2H natif.',
    caution: 'Beaucoup de touches ne signifient jamais qu’une équipe domine le jeu : elles décrivent une fragmentation latérale, pas une supériorité sportive.',
  },
  STAT_SHOTS_GLOBAL: {
    meaning: 'Examine le volume total de tirs du match (somme des deux équipes) face aux matchs comparables, en repérant les compensations cachées.',
    reading: 'Sert à choisir la bonne expression de marché : Total si les deux camps poussent ou baissent ensemble, Équipe/H2H si l’un compense l’autre.',
    markets: 'Total tirs du match, ou bascule vers les marchés équipe en cas d’annulation.',
    caution: 'Un total d’apparence banal peut masquer un très gros écart entre une équipe très haute et une autre fortement comprimée.',
  },
  STAT_SOT_GLOBAL: {
    meaning: 'Agrège les tirs cadrés couplés attendus des deux équipes pour qualifier le profil global de précision et de volume du match.',
    reading: 'Aide à distinguer un match véritablement ouvert en tirs cadrés d’un duel déséquilibré où un seul camp porte le total.',
    markets: 'Total tirs cadrés (avec prudence) ou marchés par équipe si forte asymétrie.',
    caution: 'Le volume de tirs et les tirs cadrés sont liés entre eux : ne pas additionner ces deux lectures comme deux preuves indépendantes.',
  },
  STAT_CORNERS_GLOBAL: {
    meaning: 'Compare la somme attendue des corners des deux équipes aux totaux de référence de la ligue et détecte les écarts opposés qui s’annulent.',
    reading: 'Permet de repérer quand un Total corners reflète un vrai match bilatéral, et quand il vaut mieux se tourner vers une seule équipe.',
    markets: 'Total corners du match (si bilatéral) ou corners équipe / H2H (si asymétrique).',
    caution: 'Toujours vérifier la cohérence avec le modèle publié (Total vs somme des deux équipes) avant d’interpréter une neutralité.',
  },
  STAT_THROWS_GLOBAL: {
    meaning: 'Qualifie l’intensité globale des touches du match, y compris lorsqu’un match fermé en buts génère beaucoup de jeu latéral.',
    reading: 'Révèle les rencontres fermées mais très interrompues sur les ailes, où les touches peuvent monter même sans occasions franches.',
    markets: 'Total touches du match (en vérifiant le producteur publié) ou touches équipe.',
    caution: 'Le modèle publié pour le Total touches peut diverger de la somme des équipes ; ce signal ne dit rien sur le vainqueur du match.',
  },
  CROSS_MULTIFAMILY_EXPANSION: {
    meaning: 'Repère une équipe en hausse simultanée sur au moins trois indicateurs statistiques couvrant au moins deux domaines différents.',
    reading: 'Décrit une activité offensive ou latérale large, moins dépendante d’un seul compteur isolé. Toujours important à confronter à la profondeur des lignes.',
    markets: 'Marchés équipe à la hausse sur les familles réellement en expansion.',
    caution: 'Tirs et tirs cadrés comptent comme un seul domaine lié ; même entre familles distinctes, une corrélation de match reste possible.',
  },
  CROSS_CONCENTRATED_EXPANSION: {
    meaning: 'Met en lumière une poussée particulièrement forte concentrée sur une ou deux familles statistiques précises, sans exiger un alignement global.',
    reading: 'Utile pour ne pas manquer un spécialiste très net (par exemple uniquement sur les corners ou les touches) malgré des autres chiffres calmes.',
    markets: 'Marché équipe ciblé sur la famille réellement extrême.',
    caution: 'Un pic isolé est plus sensible au bruit d’échantillonnage : vérifier s’il n’est pas contredit par d’autres familles en baisse.',
  },
  CROSS_OPPONENT_SUPPRESSION: {
    meaning: 'Détecte une équipe comprimée sur au moins deux familles statistiques (incluant tirs ou corners), même sans alerte historique d’Annihilation.',
    reading: 'Sert à isoler une compression subie réelle, en distinguant clairement la pression exercée par l’adversaire d’une simple faiblesse intrinsèque.',
    markets: 'Marchés équipe à la baisse sur l’équipe comprimée (en particulier l’outsider).',
    caution: 'Une faiblesse propre seule ne doit jamais être mise au crédit de la défense adverse ; vérifier la ligne exacte et le risque de match ouvert.',
  },
  CROSS_DIVERGENCE_SHOTS_SOT: {
    meaning: 'Signale une équipe qui tente beaucoup de tirs mais dont le cadrage baisse ou devient incohérent avec ce volume.',
    reading: 'Invite à séparer le volume brut de tentatives de la qualité réelle de finition avant de se positionner sur les tirs cadrés.',
    markets: 'Lecture distincte tirs vs tirs cadrés (prudence sur tirs cadrés Over).',
    caution: 'Ne justifie pas un pari tirs cadrés Under si le volume absolu de tirs compense encore le déficit de précision.',
  },
  CROSS_DIVERGENCE_SHOTS_CORNERS: {
    meaning: 'Met en évidence un désaccord net entre les tirs et les corners d’une équipe : l’un est très haut, l’autre très bas.',
    reading: 'Suggère un profil de jeu particulier (par exemple frappes lointaines peu déviées ou, à l’inverse, jeu d’ailes bloqué sans tirs).',
    markets: 'Analyse séparée de chaque famille, sans extrapolation d’une famille vers l’autre.',
    caution: 'Deux indicateurs offensifs majeurs ne racontent pas la même histoire : éviter de conclure à une domination uniforme.',
  },
  CROSS_DIVERGENCE_CORNERS_THROWS: {
    meaning: 'Signale un écart franc entre l’activité sur les touches (jeu latéral interrompu) et la production de corners (pression près de la surface).',
    reading: 'Aide à distinguer une équipe qui joue surtout dans les couloirs d’une équipe qui pèse véritablement dans la surface adverse.',
    markets: 'Choix sélectif entre touches et corners selon le profil tactique observé.',
    caution: 'Un match riche en touches ne produit pas nécessairement beaucoup de corners, et inversement.',
  },
  CROSS_BILATERAL_EXPANSION: {
    meaning: 'Repère un match où les deux équipes dépassent simultanément leurs repères habituels sur au moins deux familles (tirs, corners ou touches).',
    reading: 'Fournit un soutien naturel aux marchés Totaux à la hausse, puisque les deux camps participent à l’activité du match.',
    markets: 'Total du match à la hausse sur les familles réellement actives.',
    caution: 'N’inclut pas les tirs cadrés et ne signifie pas forcément un match spectaculaire en buts (ex. corners + touches).',
  },
  CROSS_LOW_GENERAL_ACTIVITY: {
    meaning: 'Signale une rencontre à faible activité attendue des deux côtés sur au moins deux familles statistiques (tirs, corners ou touches).',
    reading: 'Oriente l’attention vers une compression globale des volumes, cohérente avec des marchés Totaux à la baisse.',
    markets: 'Total du match à la baisse sur les familles concernées.',
    caution: 'Un scénario de match imprévu (but précoce, carton rouge) ou un modèle publié haussier peut rapidement invalider une lecture calme.',
  },
  CROSS_HOMOGENEOUS_DOMINANCE: {
    meaning: 'Indique qu’une même équipe mène simultanément sur les tirs, les corners et la présence dans la surface adverse, avec un écart marquant.',
    reading: 'Renforce la cohérence d’un duel direct (H2H) en faveur de l’équipe dominante plutôt qu’une lecture partagée.',
    markets: 'Duels H2H tirs et corners du camp dominant (vérifier séparément le volume absolu).',
    caution: 'Dominer l’adversaire en H2H ne garantit jamais d’atteindre sa propre moyenne absolue de tirs ou de corners.',
  },
  CROSS_CROSSED_DOMINANCE: {
    meaning: 'Montre que les deux équipes se partagent l’avantage selon l’indicateur regardé (par exemple l’une mène aux tirs, l’autre aux corners).',
    reading: 'Agit comme un signal de nuance : il oblige à étudier chaque marché séparément plutôt que de choisir un seul camp partout.',
    markets: 'Sélection au cas par cas famille par famille (aucune direction globale).',
    caution: 'Extrapoler la supériorité d’une équipe des tirs vers les corners ou le territoire est une erreur classique sur ce profil.',
  },
  CROSS_CLOSED_GAME_EXPANSION: {
    meaning: 'Identifie un match attendu fermé en buts mais accompagné d’une forte hausse sur les touches et/ou les corners.',
    reading: 'Rappelle qu’un match pauvre en buts peut rester très actif sur les côtés ou sur attaques placées.',
    markets: 'Touches et/ou corners de l’équipe concernée, selon le profil affiché.',
    caution: 'Faible ouverture en buts ne veut pas dire match calme partout ; vérifier aussi la stabilité des touches.',
  },
});

const D = (name, role) => ({ name, role });

export const DECISION_READING_BY_TYPE = Object.freeze({
  H_MINUS_25_ANNIHILATION: {
    supports: ['Écart structurel fort (bouclier défensif favori + déficit de relance ou de tirs outsider).', 'Distinction utile entre suppression adverse et expansion offensive du favori.'],
    orientations: ['Compression adverse (tirs/corners outsider)', 'Expansion corners du favori', 'Duel H2H tirs'],
    directMarkets: ['Tirs & corners outsider (Under)', 'Corners favori (Over)', 'H2H tirs favori'],
    confirmations: ['Vérifier la branche exacte (passes seules vs passes + tirs)', 'Confronter le niveau contextuel au λ natif B1', 'Vérifier l’absence de Kill-Switch et la profondeur q20/q80'],
    contradictions: ['Kill-Switch actif', 'Écart défensif contredit par des concessions récentes L5', 'Tirs Over favori négatif en apparié dans l’étude exploratoire Week-03'],
    conditionalConclusion: 'Si le Kill-Switch est inactif et que le mécanisme est confirmé sur les marchés équipe (surtout suppression adverse et corners favori), le profil mérite une investigation ciblée ; il ne valide jamais un handicap -2.5 buts automatique.',
    dimensions: [
      D('Dominance relative', 'Cœur du signal (bouclier et écart tirs)'),
      D('Production absolue', 'À vérifier via le contexte Tirs du favori'),
      D('Atteinte du λ', 'Non garantie — à confronter à λ B1'),
      D('Surperformance conditionnelle', 'Non évaluée par le flag V9'),
      D('Profondeur des lignes', 'Indispensable avant de regarder des lignes hautes'),
      D('Effets adverses', 'Très forts sous déficit de passes outsider'),
      D('Team vs Total', 'Risque d’annulation dans le Total (MD-2)'),
    ],
  },
  U25_STERILE_DOMINATION: {
    supports: ['Équilibre défensif combiné à un gaspillage offensif élevé.', 'Compression plausible des tirs uniquement dans le régime « deux défenses solides × match fermé ».'],
    orientations: ['Prudence sur les buts', 'Compression tirs adverse si défenses solides', 'Abstention si match ouvert ou poreux'],
    directMarkets: ['Tirs adverses (cas fermé/solide)', 'Observation buts Under 2.5 sans automatisme'],
    confirmations: ['Regarder impérativement le régime solidité défensive × ouverture', 'Vérifier les xGA L5 face aux médianes de ligue'],
    contradictions: ['Deux défenses poreuses (scénario opposé à Under 2.5)', 'Ouverture positive (risque de tirs cadrés)'],
    conditionalConclusion: 'Si les deux défenses sont solides dans un environnement fermé, la compression statistique est cohérente ; en cas de porosité ou d’ouverture positive, écarter toute lecture Under 2.5.',
    dimensions: [
      D('Dominance relative', 'Équilibre défensif (|écart bouclier| faible)'),
      D('Production absolue', 'Volume présent mais conversion dégradée'),
      D('Atteinte du λ', 'Non mesurée directement'),
      D('Surperformance conditionnelle', 'Gaspillage offensif mesuré à 4 facteurs'),
      D('Profondeur des lignes', 'À vérifier sur tirs et buts'),
      D('Effets adverses', 'Dépend des xGA L5 des deux équipes'),
      D('Team vs Total', 'Risque d’amalgame entre compression équipe et U2.5'),
    ],
  },
  O15_ELITE: {
    supports: ['Ouverture offensive élevée et probabilité modélisée O1.5 ≥ 80 % avec peu de gaspillage.'],
    orientations: ['Contexte global buts ouvert'],
    directMarkets: ['Repère descriptif Over 1.5 buts'],
    confirmations: ['Vérifier la forme défensive récente et l’absence de Kill-Switch', 'Consulter les volumes statistiques séparément'],
    contradictions: ['Forte solidité défensive non capturée par le repère historique', 'Faible activité tirs/corners'],
    conditionalConclusion: 'Sert de repère contextuel d’ouverture buts, mais doit être complété par des vérifications défensives et statistiques avant toute décision.',
    dimensions: [
      D('Dominance relative', 'Non ciblée'),
      D('Production absolue', 'Ouverture globale élevée'),
      D('Atteinte du λ', 'Basé sur la probabilité globale O1.5'),
      D('Surperformance conditionnelle', 'Faible gaspillage bilatéral'),
      D('Profondeur des lignes', 'Ancré uniquement à 1.5 but'),
      D('Effets adverses', 'Non détaillés en SS-3G'),
      D('Team vs Total', 'Total buts uniquement'),
    ],
  },
  O_SHOTS_ELITE: {
    supports: ['Probabilité élevée de dépasser la médiane de tirs avec faible gaspillage offensif.'],
    orientations: ['Total tirs Over si contribution bilatérale', 'Tirs équipe Over si portage unilatéral'],
    directMarkets: ['Total tirs du match', 'Tirs équipe du camp dominant'],
    confirmations: ['Vérifier si les deux équipes dépassent leur référence SS-3B', 'Comparer le modèle publié FE-001 vs V9 B1'],
    contradictions: ['Signal unilatéral ou divergent', 'Annulation Team/Total (MD-2)'],
    conditionalConclusion: 'Si les deux camps sont au-dessus de leur référence et que le modèle publié converge, le Total tirs est cohérent ; sinon privilégier l’analyse par équipe.',
    dimensions: [
      D('Dominance relative', 'Non ciblée directement'),
      D('Production absolue', 'Cœur du signal (volume combiné)'),
      D('Atteinte du λ', 'À confronter à la médiane et au λ publié'),
      D('Surperformance conditionnelle', 'Faible gaspillage requis'),
      D('Profondeur des lignes', 'Vérifier les lignes au-dessus de la médiane'),
      D('Effets adverses', 'Pris en compte uniquement via l’enrichissement SS-3B'),
      D('Team vs Total', 'Point clé : bilatéral vs unilatéral'),
    ],
  },
  O_CORNERS_ELITE: {
    supports: ['Somme des productions standardisées de corners nettement élevée (deux apports positifs requis).'],
    orientations: ['Total corners Over si soutenu par les concessions adverses', 'Corners équipe si pression unilatérale'],
    directMarkets: ['Total corners du match', 'Corners équipe'],
    confirmations: ['Contrôler les concessions adverses SS-3C', 'Vérifier la part de touches dans la surface adverse'],
    contradictions: ['Défenses adverses hermétiques non vues par le flag V9', 'Désaccord avec le GLM publié FE-001'],
    conditionalConclusion: 'Si la pression territoriale et les concessions adverses confirment le flag historique, le Total corners reste cohérent ; sinon cibler le camp réellement porteur.',
    dimensions: [
      D('Dominance relative', 'À vérifier via la part territoriale'),
      D('Production absolue', 'Cœur du signal (somme de z-scores propres)'),
      D('Atteinte du λ', 'À comparer au λ publié'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'Vérifier q50/q80 et lignes 8.5–11.5'),
      D('Effets adverses', 'Absents du flag V9, présents dans SS-3C'),
      D('Team vs Total', 'Comparer bilatéral vs unilatéral'),
    ],
  },
  FAV_O25_STORM: {
    supports: ['Aucun soutien actif : signal historique désactivé.'],
    orientations: ['Aucune orientation active'],
    directMarkets: ['Aucun'],
    confirmations: ['Vérifier uniquement la continuité du contrat historique'],
    contradictions: ['Toute interprétation active serait erronée'],
    conditionalConclusion: 'Signal conservé pour mémoire historique uniquement ; aucune utilisation décisionnelle.',
    dimensions: [
      D('Dominance relative', 'Non applicable'),
      D('Production absolue', 'Non applicable'),
      D('Atteinte du λ', 'Non applicable'),
      D('Surperformance conditionnelle', 'Non applicable'),
      D('Profondeur des lignes', 'Non applicable'),
      D('Effets adverses', 'Non applicable'),
      D('Team vs Total', 'Non applicable'),
    ],
  },
  STAT_SHOTS_TEAM: {
    supports: ['Volume de tirs contextuel (propre × concessions adverses) situé en queue haute ou basse de la référence de lieu.', 'Signal plus robuste lorsqu’expansion propre et perméabilité adverse convergent.'],
    orientations: ['Tirs équipe Over (expansion conjointe/propre)', 'Tirs équipe Under (suppression adverse identifiée)', 'Prudence (divergence)'],
    directMarkets: ['Team Shots Over / Under'],
    confirmations: ['Regarder l’incrément adverse exact et la saturation B1', 'Comparer au λ B1 et aux quartiles q50/q80', 'Vérifier la proportion de tirs dans la surface (MD-5)'],
    contradictions: ['Divergence propre vs adverse (plafonnée L1)', 'Faible qualité d’opposition L5 (MD-7)', 'Couplage tirs/tirs cadrés'],
    conditionalConclusion: 'Si la production propre, les concessions adverses et le λ B1 vont dans le même sens, la piste équipe est solide ; en cas de divergence ou de résistance adverse, rester sélectif.',
    dimensions: [
      D('Dominance relative', 'Complémentaire (à lire via H2H)'),
      D('Production absolue', 'Cœur du signal (volume contextuel)'),
      D('Atteinte du λ', 'À vérifier via l’écart vs λ natif B1'),
      D('Surperformance conditionnelle', 'À croiser avec les séries et lignes'),
      D('Profondeur des lignes', 'Indispensable sur lignes 10.5 à 20.5'),
      D('Effets adverses', 'Explicitement séparés (incrément adverse)'),
      D('Team vs Total', 'Portée équipe (ne suffit pas au Total)'),
    ],
  },
  STAT_SOT_TEAM: {
    supports: ['Décomposition explicite entre volume de tirs et précision de cadrage ajustée à l’adversaire.', 'Garde-fou contre les faux Under quand le volume compense la précision.'],
    orientations: ['SOT équipe Over (volume + précision ou volume compensateur)', 'SOT équipe Under (faible volume ou suppression adverse)'],
    directMarkets: ['Team SOT Over / Under', 'H2H SOT'],
    confirmations: ['Examiner séparément Δ volume, Δ précision et Δ interaction', 'Vérifier le nombre de paires Shots/SOT et la sensibilité leave-one-out', 'Contrôler la dispersion V/μ et la part de tirs dans la surface'],
    contradictions: ['Résultats exploratoires Week-03 défavorables (C2 MAE, 5B Over -0,017)', 'Dépendance directe avec SHOTS', 'Forte variance sur petits compteurs'],
    conditionalConclusion: 'Privilégier la lecture conjointe volume × précision avec prudence renforcée : ne jamais conclure à Under sur un simple déficit de précision si le volume attendu dépasse la référence.',
    dimensions: [
      D('Dominance relative', 'Secondaire (via H2H SOT)'),
      D('Production absolue', 'SOT couplés attendus (volume × précision)'),
      D('Atteinte du λ', 'À vérifier face au λ SOT natif'),
      D('Surperformance conditionnelle', 'Cœur du module précision (C2 vs C0)'),
      D('Profondeur des lignes', 'Exige prudence sur lignes 3.5 à 7.5'),
      D('Effets adverses', 'Mesurés via concessions et suppression adverse'),
      D('Team vs Total', 'Portée équipe (couplée aux tirs)'),
    ],
  },
  STAT_CORNERS_TEAM: {
    supports: ['Consensus médian robuste entre production propre et concessions adverses.', 'Appui territorial indépendant (part de touches dans la surface adverse).'],
    orientations: ['Corners équipe Over (surtout si territoire ≥ 55 %)', 'Corners équipe Under (suppression adverse)'],
    directMarkets: ['Team Corners Over / Under', 'H2H Corners'],
    confirmations: ['Vérifier la part territoriale indépendante', 'Comparer aux seuils q50/q80 adverses', 'Contrôler la saturation B1 (MD-1)'],
    contradictions: ['Faible pression dans la surface (< 45 %)', 'Déviations/centres non causaux (MD-4)'],
    conditionalConclusion: 'Lorsque l’expansion médiane de corners est confirmée par la présence dans la surface et les concessions adverses, la piste équipe est bien étayée ; sinon limiter l’amplitude attendue.',
    dimensions: [
      D('Dominance relative', 'Soutenue par la part territoriale'),
      D('Production absolue', 'Cœur du signal (médiane contextuelle C2)'),
      D('Atteinte du λ', 'À confronter au λ Corners natif'),
      D('Surperformance conditionnelle', 'À croiser avec les séries et lignes'),
      D('Profondeur des lignes', 'Clé sur lignes 4.5 à 7.5'),
      D('Effets adverses', 'Mesurés via la médiane concédée Q'),
      D('Team vs Total', 'Portée équipe uniquement'),
    ],
  },
  STAT_THROWS_TEAM: {
    supports: ['Estimation non paramétrique peu sensible aux matchs extrêmes (Walsh / Hodges-Lehmann).', 'Confirmation possible par la stabilité (MAD ≤ 3.0) ou un match fermé.'],
    orientations: ['Touches équipe Over (jeu fragmenté stable)', 'Touches équipe Under (jeu fluide)'],
    directMarkets: ['Team Throws Over / Under'],
    confirmations: ['Contrôler la stabilité MAD et la dispersion V/μ', 'Vérifier le score d’ouverture du match', 'Comparer avec le producteur publié sur le Total touches'],
    contradictions: ['Forte variabilité d’un match à l’autre (MAD > 3.0)', 'Découplage entre touches équipe et Total FE-001', 'Aucun H2H natif produit'],
    conditionalConclusion: 'Considérer ce signal comme un indicateur de rythme et de fragmentation latérale : pertinent si la stabilité et le contexte fermé le confirment, jamais comme preuve de dominance.',
    dimensions: [
      D('Dominance relative', 'Non applicable (CONTEXT_DEPENDENT)'),
      D('Production absolue', 'Cœur du signal (Hodges-Lehmann)'),
      D('Atteinte du λ', 'À confronter au λ Touches natif'),
      D('Surperformance conditionnelle', 'Stabilité suivie via MAD'),
      D('Profondeur des lignes', 'Sensible aux écarts sur lignes 12.5–24.5'),
      D('Effets adverses', 'Inclus via concessions adverses Walsh'),
      D('Team vs Total', 'Forte divergence possible vs Total FE-001'),
    ],
  },
  STAT_SHOTS_GLOBAL: {
    supports: ['Lecture synthétique du match complet (expansion/compression bilatérale, annulation MD-2 ou concentration ≥ 62 %).'],
    orientations: ['Total tirs Over/Under si bilatéral', 'Bascule Team/H2H si annulation ou concentration'],
    directMarkets: ['Match Total Shots', 'Team Shots / H2H selon le mécanisme'],
    confirmations: ['Regarder le taux d’annulation MD-2 et les parts H/A', 'Comparer le total contextuel au Total publié (FE-001 vs V9 B1)'],
    contradictions: ['Un mécanisme prioritaire (expansion bilatérale) peut masquer une concentration dans la cascade', 'Divergence FE-001 vs B1'],
    conditionalConclusion: 'Si les deux camps poussent ou compriment ensemble, étudier le Total ; en cas d’annulation MD-2 ou de concentration ≥ 62 %, se recentrer sur les marchés équipe.',
    dimensions: [
      D('Dominance relative', 'Repérée via la part attendue ≥ 62 %'),
      D('Production absolue', 'Total contextuel comparé aux matchs appariés'),
      D('Atteinte du λ', 'À vérifier face au Total publié'),
      D('Surperformance conditionnelle', 'Non évaluée ici'),
      D('Profondeur des lignes', 'À étudier sur les lignes Total'),
      D('Effets adverses', 'Agrégés dans les deux côtés'),
      D('Team vs Total', 'Cœur du signal (arbitrage MD-2)'),
    ],
  },
  STAT_SOT_GLOBAL: {
    supports: ['Vision combinée des tirs cadrés couplés (MD-3) des deux équipes et détection des annulations cachées.'],
    orientations: ['Total SOT (avec réserve) si bilatéral', 'Team SOT / H2H si annulation ou concentration'],
    directMarkets: ['Match Total SOT', 'Team SOT'],
    confirmations: ['Vérifier séparément les deux fiches Team SOT (volume vs précision)', 'Contrôler le taux d’annulation MD-2'],
    contradictions: ['Couplage SHOTS/SOT', 'Modèle probabiliste bilatéral GLOBAL SOT non finalisé', 'Réserves exploratoires Week-03 SOT'],
    conditionalConclusion: 'Sert avant tout à repérer les déséquilibres masqués dans le Total ; conserver une prudence marquée tant que les réserves sur SOT persistent.',
    dimensions: [
      D('Dominance relative', 'Repérée via la part attendue ≥ 62 %'),
      D('Production absolue', 'Somme des SOT couplés H + A'),
      D('Atteinte du λ', 'Modèle probabiliste bilatéral différé'),
      D('Surperformance conditionnelle', 'Portée par les composantes équipe'),
      D('Profondeur des lignes', 'Prudence sur lignes totales'),
      D('Effets adverses', 'Agrégés dans H + A'),
      D('Team vs Total', 'Cœur du signal (arbitrage MD-2)'),
    ],
  },
  STAT_CORNERS_GLOBAL: {
    supports: ['Arbitrage propre entre Total corners bilatéral, annulation MD-2 et concentration asymétrique.'],
    orientations: ['Total corners si bilatéral', 'Team corners / H2H si MD-2 ou concentration ≥ 62 %'],
    directMarkets: ['Match Total Corners', 'Team Corners / H2H'],
    confirmations: ['Comparer au modèle publié (V9 B1 vs FE-001)', 'Vérifier les deux fiches Team Corners et leur part territoriale'],
    contradictions: ['Substitution FE-001 incluant l’ouverture du match', 'Effet de cascade masquant un second mécanisme'],
    conditionalConclusion: 'Si le Total est porté bilatéralement et cohérent avec le modèle publié, regarder le Total ; sinon basculer vers le camp porteur en Team ou H2H.',
    dimensions: [
      D('Dominance relative', 'Via la part attendue ≥ 62 %'),
      D('Production absolue', 'Somme C2 H + A face aux totaux appariés'),
      D('Atteinte du λ', 'À confronter au Total publié'),
      D('Surperformance conditionnelle', 'Non évaluée ici'),
      D('Profondeur des lignes', 'À étudier sur les lignes Total corners'),
      D('Effets adverses', 'Agrégés des deux côtés'),
      D('Team vs Total', 'Cœur du signal (arbitrage MD-2)'),
    ],
  },
  STAT_THROWS_GLOBAL: {
    supports: ['Lecture combinée des touches, incluant le cas spécifique d’un match fermé à fort volume de jeu latéral.'],
    orientations: ['Total touches si bilatéral ou match fermé actif', 'Team touches si annulation MD-2'],
    directMarkets: ['Match Total Throws', 'Team Throws'],
    confirmations: ['Vérifier si le score d’ouverture n’est pas une valeur par défaut', 'Comparer avec le producteur publié FE-001 Total Throws'],
    contradictions: ['Écart fréquent entre somme des équipes et Total FE-001', 'Surdispersion globale'],
    conditionalConclusion: 'Si la poussée est bilatérale ou portée en match fermé stable, le Total touches est cohérent ; en cas de fort déséquilibre, préférer l’échelle équipe.',
    dimensions: [
      D('Dominance relative', 'Via la part attendue ≥ 62 % (sans H2H)'),
      D('Production absolue', 'Somme Hodges-Lehmann H + A'),
      D('Atteinte du λ', 'Comparer au Total FE-001 vs V9'),
      D('Surperformance conditionnelle', 'Non évaluée ici'),
      D('Profondeur des lignes', 'Sensible aux écarts Total'),
      D('Effets adverses', 'Agrégés des deux côtés'),
      D('Team vs Total', 'Cœur du signal (MD-2 + FE-001)'),
    ],
  },
  CROSS_MULTIFAMILY_EXPANSION: {
    supports: ['Alignement d’expansion Q4 sur ≥ 3 familles couvrant ≥ 2 domaines distincts.'],
    orientations: ['Team Over évalué séparément sur chaque famille convergente'],
    directMarkets: ['Team Over des familles convergentes'],
    confirmations: ['Vérifier les familles éventuellement supprimées en parallèle', 'Évaluer chaque ligne et son λ séparément'],
    contradictions: ['Redondance Shots/SOT (1 seul domaine)', 'Corrélation tactique résiduelle entre familles'],
    conditionalConclusion: 'La convergence renforce la cohérence d’activité de l’équipe, mais chaque famille doit encore être validée sur sa propre ligne et sans suppression contradictoire.',
    dimensions: [
      D('Dominance relative', 'Non directement mesurée'),
      D('Production absolue', 'Convergence Q4 multi-familles'),
      D('Atteinte du λ', 'À vérifier famille par famille'),
      D('Surperformance conditionnelle', 'Non évaluée globalement'),
      D('Profondeur des lignes', 'Propre à chaque famille'),
      D('Effets adverses', 'Dépendent des fiches monofamilles'),
      D('Team vs Total', 'Portée équipe uniquement'),
    ],
  },
  CROSS_CONCENTRATED_EXPANSION: {
    supports: ['Signal d’expansion isolé mais très marqué (P85) sur 1 ou 2 familles (Shots, Corners ou Throws).'],
    orientations: ['Investigation ciblée Team Over sur la seule famille extrême'],
    directMarkets: ['Marché équipe de la famille concentrée'],
    confirmations: ['Ouvrir la fiche monofamille correspondante', 'Vérifier l’absence de suppression contradictoire ailleurs'],
    contradictions: ['Sensibilité au bruit d’un signal isolé', 'SOT seul exclu du critère P85'],
    conditionalConclusion: 'Si la famille extrême est confirmée par ses propres primitives et la profondeur de ligne, une approche ciblée se justifie ; ne pas extrapoler aux autres familles.',
    dimensions: [
      D('Dominance relative', 'Non ciblée'),
      D('Production absolue', 'Forte concentration Q4/P85'),
      D('Atteinte du λ', 'À vérifier sur la famille ciblée'),
      D('Surperformance conditionnelle', 'Non mesurée'),
      D('Profondeur des lignes', 'Essentielle sur la famille concentrée'),
      D('Effets adverses', 'À vérifier dans la fiche monofamille'),
      D('Team vs Total', 'Portée équipe ciblée'),
    ],
  },
  CROSS_OPPONENT_SUPPRESSION: {
    supports: ['Suppression simultanée sur ≥ 2 familles (incluant Shots ou Corners), détectable sans Annihilation V9.'],
    orientations: ['Team Under sur l’équipe comprimée (surtout outsider)', 'Prudence si faiblesse propre seule'],
    directMarkets: ['Team Under Shots / Corners / SOT de la cible'],
    confirmations: ['Contrôler que le moteur est réellement adverse (et non faiblesse propre seule)', 'Vérifier la ligne exacte et la réponse adverse'],
    contradictions: ['Match ouvert en buts', 'Faiblesse propre plafonnée en L1', 'Politique CTSO : éviter Team Under du favori statistique'],
    conditionalConclusion: 'Si la suppression multi-familles est réellement induite par l’adversaire et confirmée à la ligne exacte (en particulier sur l’outsider), la piste Under est cohérente.',
    dimensions: [
      D('Dominance relative', 'Induite par la pression adverse'),
      D('Production absolue', 'Compression simultanée Q1/P15'),
      D('Atteinte du λ', 'À vérifier face aux lignes basses'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'Exiger la ligne exacte'),
      D('Effets adverses', 'Critère déterminant du niveau L2'),
      D('Team vs Total', 'Portée équipe cible uniquement'),
    ],
  },
  CROSS_DIVERGENCE_SHOTS_SOT: {
    supports: ['Alerte claire quand les tirs explosent mais que le cadrage décroche.'],
    orientations: ['Lecture séparée tirs vs tirs cadrés', 'Prudence sur SOT Over profond'],
    directMarkets: ['Team Shots (avec réserve)', 'Abstention / prudence SOT'],
    confirmations: ['Vérifier la décomposition volume × précision (MD-3)', 'Contrôler la part de tirs hors surface (MD-5)'],
    contradictions: ['Compensation par volume maintenant SOT au-dessus de la référence'],
    conditionalConclusion: 'Éviter tout transfert automatique d’un signal tirs vers un pari tirs cadrés Over ; ne pas basculer vers SOT Under sans vérifier le volume absolu.',
    dimensions: [
      D('Dominance relative', 'Non ciblée'),
      D('Production absolue', 'Tirs élevés vs cadrage en tension'),
      D('Atteinte du λ', 'À vérifier séparément'),
      D('Surperformance conditionnelle', 'Cœur de la divergence (précision)'),
      D('Profondeur des lignes', 'Risque sur lignes hautes SOT'),
      D('Effets adverses', 'À lire dans les fiches Shots/SOT'),
      D('Team vs Total', 'Portée équipe uniquement'),
    ],
  },
  CROSS_DIVERGENCE_SHOTS_CORNERS: {
    supports: ['Détection explicite d’un découplage entre volume de tirs et production de corners.'],
    orientations: ['Investigation strictement séparée par famille'],
    directMarkets: ['Team Shots et Team Corners lus indépendamment'],
    confirmations: ['Comparer la pénétration surface (MD-5), les blocs/arrêts (MD-4) et la forme L5'],
    contradictions: ['Possibilité de rééquilibrage récent en L5'],
    conditionalConclusion: 'Ne jamais déduire une forte production de corners d’un volume élevé de tirs (ni l’inverse) ; traiter chaque famille selon ses propres mécanismes.',
    dimensions: [
      D('Dominance relative', 'Non ciblée'),
      D('Production absolue', 'Opposition Q4 vs Q1'),
      D('Atteinte du λ', 'À vérifier séparément'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'Lecture distincte'),
      D('Effets adverses', 'À lire dans chaque fiche'),
      D('Team vs Total', 'Portée équipe uniquement'),
    ],
  },
  CROSS_DIVERGENCE_CORNERS_THROWS: {
    supports: ['Séparation analytique entre activité latérale (touches) et pression de surface (corners).'],
    orientations: ['Sélection par profil tactique (touches vs corners)'],
    directMarkets: ['Team Throws et Team Corners lus indépendamment'],
    confirmations: ['Examiner la fragmentation latérale (MD-6) et la part territoriale'],
    contradictions: ['Inversion de régime récente L5'],
    conditionalConclusion: 'Les touches et les corners répondent à des logiques tactiques différentes ; ne pas transférer un signal de l’une vers l’autre.',
    dimensions: [
      D('Dominance relative', 'Non applicable aux touches'),
      D('Production absolue', 'Opposition Q4 vs Q1'),
      D('Atteinte du λ', 'À vérifier séparément'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'Lecture distincte'),
      D('Effets adverses', 'À lire dans chaque fiche'),
      D('Team vs Total', 'Portée équipe uniquement'),
    ],
  },
  CROSS_BILATERAL_EXPANSION: {
    supports: ['Contribution au-dessus de la référence des deux équipes sur ≥ 2 familles (tirs, corners, touches).'],
    orientations: ['Total Over sur les familles réellement engagées'],
    directMarkets: ['Match Total Over (tirs, corners, touches)'],
    confirmations: ['Vérifier l’alignement avec le Total publié FE-001', 'Contrôler qu’une 3e famille ne présente pas d’annulation MD-2'],
    contradictions: ['Désaccord FE-001', 'N’inclut pas SOT ni les buts'],
    conditionalConclusion: 'Si le Total publié confirme la poussée multi-domaines, les marchés Totaux à la hausse sont cohérents ; sinon rester sur la famille la mieux alignée.',
    dimensions: [
      D('Dominance relative', 'Non ciblée (bilatéral)'),
      D('Production absolue', 'Cœur du signal (deux équipes actives)'),
      D('Atteinte du λ', 'À vérifier face aux lignes Total'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'À étudier par famille'),
      D('Effets adverses', 'Intégrés dans les deux côtés'),
      D('Team vs Total', 'Total bilatéral privilégié'),
    ],
  },
  CROSS_LOW_GENERAL_ACTIVITY: {
    supports: ['Compression bilatérale sous les références sur ≥ 2 familles (tirs, corners, touches).'],
    orientations: ['Total Under sur les familles comprimées'],
    directMarkets: ['Match Total Under (tirs, corners, touches)'],
    confirmations: ['Vérifier l’absence de Total publié haussier (FE-001)', 'Contrôler le risque de match ouvert en buts'],
    contradictions: ['Scénario de match perturbé (but rapide, rouge)', 'Modèle publié contradictoire'],
    conditionalConclusion: 'Si la compression est confirmée par le modèle publié et sans ouverture en buts marquée, la piste Total Under est cohérente.',
    dimensions: [
      D('Dominance relative', 'Non ciblée (bilatéral)'),
      D('Production absolue', 'Faible activité des deux camps'),
      D('Atteinte du λ', 'À vérifier face aux lignes Total basses'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'À étudier par famille'),
      D('Effets adverses', 'Intégrés dans les deux côtés'),
      D('Team vs Total', 'Total bilatéral privilégié'),
    ],
  },
  CROSS_HOMOGENEOUS_DOMINANCE: {
    supports: ['Un même camp mène sur les tirs, les corners et la présence surface, avec au moins une asymétrie marquante.'],
    orientations: ['Duel H2H orienté vers le camp dominant'],
    directMarkets: ['H2H tirs et corners du camp dominant'],
    confirmations: ['Vérifier séparément le volume absolu (H2H ≠ atteinte du λ)', 'Contrôler le risque d’égalité H2H'],
    contradictions: ['Dominance relative à faible volume absolu', 'Égalités H2H non capturées par la logistique binaire'],
    conditionalConclusion: 'Si le favori H2H natif va dans le même sens, la cohérence relative est forte ; vérifier toujours le volume absolu avant de regarder un Over équipe.',
    dimensions: [
      D('Dominance relative', 'Cœur du signal (alignement 3 axes)'),
      D('Production absolue', 'À vérifier séparément'),
      D('Atteinte du λ', 'Non garantie par la seule dominance'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'Hors périmètre H2H'),
      D('Effets adverses', 'Inclus via la comparaison directe'),
      D('Team vs Total', 'Duel direct H2H (non Total)'),
    ],
  },
  CROSS_CROSSED_DOMINANCE: {
    supports: ['Désaccord assumé entre les axes : les deux équipes se partagent le leadership selon la métrique.'],
    orientations: ['Nuance et sélectivité famille par famille (aucune direction globale)'],
    directMarkets: ['Marchés sélectionnés individuellement par axe'],
    confirmations: ['Identifier précisément quel camp mène sur chaque axe avant toute lecture'],
    contradictions: ['Tentative d’extrapoler la dominance d’une famille vers une autre'],
    conditionalConclusion: 'Utiliser ce signal comme un garde-fou : éviter toute thèse uniforme sur le match et étudier chaque famille séparément.',
    dimensions: [
      D('Dominance relative', 'Partagée / contradictoire selon l’axe'),
      D('Production absolue', 'À lire dans les fiches monofamilles'),
      D('Atteinte du λ', 'Non mesurée'),
      D('Surperformance conditionnelle', 'Non évaluée'),
      D('Profondeur des lignes', 'Indépendante par famille'),
      D('Effets adverses', 'Varient selon la famille'),
      D('Team vs Total', 'Lecture sélective uniquement'),
    ],
  },
  CROSS_CLOSED_GAME_EXPANSION: {
    supports: ['Forte activité statistique (touches et/ou corners) malgré un contexte fermé en buts.'],
    orientations: ['Team Over touches/corners sur les couples signalés'],
    directMarkets: ['Team Over Throws / Corners des couples actifs'],
    confirmations: ['Vérifier la stabilité MAD (pour les touches) ou la part territoriale (pour les corners)', 'Contrôler que l’indice d’ouverture n’est pas par défaut'],
    contradictions: ['Découplage Total Throws FE-001', 'Ouverture proche de zéro'],
    conditionalConclusion: 'Si le match est réellement fermé et le couple stable/territorial, la piste statistique reste pertinente malgré la faible ouverture en buts.',
    dimensions: [
      D('Dominance relative', 'Secondaire'),
      D('Production absolue', 'Queue haute sur touches ou corners'),
      D('Atteinte du λ', 'À vérifier face aux lignes de la famille'),
      D('Surperformance conditionnelle', 'Stabilité MAD / territoire'),
      D('Profondeur des lignes', 'À contrôler sur les lignes hautes'),
      D('Effets adverses', 'Inclus via la fiche monofamille'),
      D('Team vs Total', 'Couple équipe (comparer FE-001 si Total)'),
    ],
  },
});

export const FORMULA_SPECS_BY_TYPE = Object.freeze({
  H_MINUS_25_ANNIHILATION: {
    kind: 'formula',
    title: 'Score défensif & conditions d’Annihilation',
    expression: 'score_déf = −0,60 × xGA/m + 0,25 × (2 × taux_CS) − 0,15 × ln(1 + arrêts + buts_encaissés/m)\nÉcart bouclier (favori) = signe × (score_déf_H − score_déf_A) ≥ 0,4238\nCondition seconde : écart_passes_outsider ≤ 0,010  OU  log_écart_tirs_favori ≥ 0,370\nGarde-fou : Kill-Switch inactif',
    variables: [
      { symbol: 'score_déf', label: 'Indice de solidité défensive d’équipe', unit: 'sans dimension' },
      { symbol: 'xGA/m', label: 'Buts attendus concédés par match', unit: 'buts/match' },
      { symbol: 'taux_CS', label: 'Taux de matchs sans encaisser de but (clean sheet)', unit: '[0, 1]' },
      { symbol: 'écart_passes', label: 'Écart de maîtrise des passes de l’outsider', unit: 'sans dimension' },
      { symbol: 'log_écart_tirs', label: 'Écart logarithmique de volume de tirs (borné à ±0,75)', unit: 'log-ratio' },
    ],
    verbalExplanation: 'Le favori doit présenter un avantage défensif nettement marqué, doublé d’une défaillance de relance de l’outsider et/ou d’un avantage clair en volume de tirs. Si le Kill-Switch de sécurité est actif, le signal est bloqué et classé en Near Miss.',
    limits: 'Les seuils proviennent du contrat historique V9 ; aucune formule fermée ne garantit un handicap -2.5 buts.',
  },
  U25_STERILE_DOMINATION: {
    kind: 'formula',
    title: 'Indice de gaspillage offensif (4 facteurs)',
    expression: 'gaspillage = contrôle × volume × max(décrochage, conversion)\n  contrôle = borne((contrôle_terrain − 0,50) / 0,15 ; 0 ; 1)\n  volume = borne(écart_tirs / 0,30 ; 0 ; 1)\n  décrochage = borne((écart_tirs − écart_cadrés) / 0,20 ; 0 ; 1)\n  conversion = borne(−marge_conversion / 0,30 ; 0 ; 1)\nActivation : max(gaspillage_H, gaspillage_A) ≥ 0,10  ET  |écart_bouclier| ≤ 0,30',
    variables: [
      { symbol: 'gaspillage', label: 'Score de domination stérile par équipe (arrondi à 3 déc.)', unit: '[0, 1]' },
      { symbol: 'écart_bouclier', label: 'Écart de solidité défensive entre les deux équipes', unit: 'sans dimension' },
      { symbol: 'xGA L5', label: 'Buts attendus concédés sur les 5 derniers matchs (grille)', unit: 'xGA/match' },
      { symbol: 'ouverture_z', label: 'Indice d’ouverture du match standardisé', unit: 'z-score (σ)' },
    ],
    verbalExplanation: 'Le signal repère une équipe qui contrôle et tire beaucoup tout en convertissant mal ses occasions, dans un match où les défenses restent proches. La grille solidité × ouverture est ensuite appliquée pour nuancer la lecture.',
    limits: 'La formule ne prédit pas directement Under 2.5 buts ; deux défenses poreuses réfutent cette interprétation.',
  },
  O15_ELITE: {
    kind: 'logic',
    title: 'Conditions logiques historiques O1.5 Élite',
    expression: 'SI  Kill-Switch inactif\nET  ouverture_match ≥ médiane_ouverture + 0,5\nET  P(Over 1.5 buts) ≥ 80 %\nET  max(gaspillage_H, gaspillage_A) ≤ 0,05\nALORS  O1.5 Élite actif (carte minimale)',
    variables: [
      { symbol: 'ouverture_match', label: 'Indice global d’ouverture offensive du match', unit: 'sans dimension' },
      { symbol: 'P(Over 1.5)', label: 'Probabilité publiée d’au moins 2 buts', unit: '%' },
      { symbol: 'gaspillage', label: 'Score de stérilité offensive par équipe', unit: '[0, 1]' },
    ],
    verbalExplanation: 'Aucune équation fermée nouvelle : le drapeau vérifie simplement quatre conditions conjointes (sécurité, ouverture au-dessus de la médiane, probabilité élevée, faible gaspillage).',
    limits: 'Ne mesure ni les concessions défensives récentes ni la structure statistique détaillée.',
  },
  O_SHOTS_ELITE: {
    kind: 'formula',
    title: 'Total de tirs attendu & conditions Shots Élite',
    expression: 'λ_tirs = max(0,5 ; (μ_tirs + z_H × σ_tirs) + (μ_tirs + z_A × σ_tirs))\nP(tirs > médiane) = PoissonSF(partie_entière(médiane_tirs) ; λ_tirs)\nActivation : P(tirs > médiane) ≥ 60 %  ET  max(gaspillage_H, gaspillage_A) ≤ 0,05',
    variables: [
      { symbol: 'λ_tirs', label: 'Intensité totale de tirs estimée (modèle natif B1)', unit: 'tirs/match' },
      { symbol: 'z_H, z_A', label: 'Écarts standardisés de volume de tirs (domicile / extérieur)', unit: 'z-score (σ)' },
      { symbol: 'médiane_tirs', label: 'Médiane de référence de la ligue', unit: 'tirs/match' },
    ],
    verbalExplanation: 'Une loi de Poisson évalue la probabilité de dépasser la médiane de la ligue (avec un ajustement conservateur sur les valeurs extrêmes). L’enrichissement vérifie ensuite si les deux équipes dépassent individuellement leur référence.',
    limits: 'Le drapeau historique est calculé sur le modèle B1 avant une éventuelle substitution FE-001.',
  },
  O_CORNERS_ELITE: {
    kind: 'formula',
    title: 'Somme des z-scores de corners',
    expression: 'z_équipe = borne((corners_équipe − μ_corners) / max(σ_corners, σ_plancher) ; −2,0 ; 2,0) × 0,75\nActivation : z_domicile + z_extérieur ≥ 1,8',
    variables: [
      { symbol: 'z_équipe', label: 'Écart standardisé et plafonné de corners (borné à ±1,5)', unit: 'z-score (σ)' },
      { symbol: 'μ_corners', label: 'Moyenne de référence de la ligue', unit: 'corners/match' },
      { symbol: 'σ_plancher', label: 'Écart-type plancher évitant les divisions instables', unit: 'corners/match' },
    ],
    verbalExplanation: 'Chaque équipe étant plafonnée à +1,5, atteindre +1,8 impose une contribution positive des deux côtés. L’enrichissement vérifie ensuite si les concessions adverses confirment cet élan.',
    limits: 'Le drapeau V9 ne regarde que la production propre des équipes, pas les concessions adverses.',
  },
  FAV_O25_STORM: {
    kind: 'logic',
    title: 'Contrat historique maintenu inactif',
    expression: 'FAV_O25_STORM = Faux (verrouillé dans le moteur V9)\nEnrichissement statistique OFFENSIVE_STORM : différé (Slice 2)',
    variables: [
      { symbol: 'FAV_O25_STORM', label: 'Indicateur booléen historique V9', unit: 'booléen' },
    ],
    verbalExplanation: 'Cet ancien drapeau de version antérieure est maintenu à Faux afin de préserver la compatibilité des fichiers de données.',
    limits: 'Aucune formule active en production.',
  },
  STAT_SHOTS_TEAM: {
    kind: 'formula',
    title: 'Volume contextuel de tirs (ratio multiplicatif)',
    expression: 'tirs_contextuels = moy_propre × (moy_concédés_adversaire / moy_référence_lieu)\nincrément_adverse = tirs_contextuels − moy_propre\nrang = rang_empirique_médian(tirs_contextuels ; référence_lieu)',
    variables: [
      { symbol: 'moy_propre', label: 'Tirs tentés par l’équipe à ce lieu', unit: 'tirs/match' },
      { symbol: 'moy_concédés_adv', label: 'Tirs concédés par l’adversaire au lieu miroir', unit: 'tirs/match' },
      { symbol: 'moy_référence_lieu', label: 'Moyenne de la ligue à ce lieu', unit: 'tirs/match' },
      { symbol: 'rang', label: 'Position relative dans la distribution de référence', unit: '[0, 1]' },
    ],
    verbalExplanation: 'On ajuste la moyenne de tirs de l’équipe par le facteur de permissivité défensive de son adversaire. L’incrément adverse indique exactement combien de tirs supplémentaires (ou en moins) l’adversaire explique.',
    limits: 'Exige au moins 5 matchs valides des deux côtés ; les seuils de quartile/centile restent provisoires.',
  },
  STAT_SOT_TEAM: {
    kind: 'formula',
    title: 'Couplage Volume × Précision conditionnelle (MD-3)',
    expression: 'p_rég = (∑SOT + 0,5) / (∑Tirs + 1,0)\np2 = [p × q × (1 − r)] / [p × q × (1 − r) + (1 − p) × (1 − q) × r]\nSOT_couplé = tirs_contextuels × p2   vs   Réf_commune = tirs_réf × r\nΔ_vol = (tirs_ctx − tirs_réf) × r   |   Δ_préc = tirs_réf × (p2 − r)   |   Δ_inter = (tirs_ctx − tirs_réf) × (p2 − r)',
    variables: [
      { symbol: 'p, q, r', label: 'Taux de cadrage régularisés (équipe, adversaire, ligue)', unit: 'proportion' },
      { symbol: 'p2', label: 'Précision attendue ajustée au duel (rapport de cotes)', unit: 'proportion' },
      { symbol: 'SOT_couplé', label: 'Tirs cadrés attendus après couplage volume × précision', unit: 'SOT/match' },
      { symbol: 'Δ_vol, Δ_préc, Δ_inter', label: 'Parts exactes du volume, de la précision et de leur croisement', unit: 'SOT/match' },
    ],
    verbalExplanation: 'La formule sépare exactement ce qui vient du nombre de tirs (Δ_vol) et ce qui vient de l’efficacité de cadrage (Δ_préc). Même si la précision baisse, un fort volume peut maintenir SOT_couplé au-dessus de la référence.',
    limits: 'Extension expérimentale : sur Week-03, l’estimateur de précision C2 n’a pas battu B1 en MAE et le test 5B SOT Over a présenté un résidu négatif (-0,017).',
  },
  STAT_CORNERS_TEAM: {
    kind: 'formula',
    title: 'Consensus médian & appui territorial',
    expression: 'C1 = (p + r) / 2   |   C2 = (p + q) / 2   |   Δ_adverse = C2 − C1 = (q − r) / 2\npart_territoriale = touches_surface_équipe / (touches_surface_H + touches_surface_A)',
    variables: [
      { symbol: 'p', label: 'Médiane de corners obtenus par l’équipe à ce lieu', unit: 'corners/match' },
      { symbol: 'q', label: 'Médiane de corners concédés par l’adversaire au lieu miroir', unit: 'corners/match' },
      { symbol: 'r', label: 'Médiane de référence de la ligue à ce lieu', unit: 'corners/match' },
      { symbol: 'part_territoriale', label: 'Part des touches dans la surface adverse', unit: '%' },
    ],
    verbalExplanation: 'En prenant la moyenne des médianes (production propre et concessions adverses), l’indice limite l’effet des matchs exceptionnels. La part territoriale apporte une confirmation indépendante de la pression offensive.',
    limits: 'Les médianes discrètes comportent des ex æquo (d’où l’usage d’un rang médian) ; les seuils Q4/P85 restent provisoires.',
  },
  STAT_THROWS_TEAM: {
    kind: 'formula',
    title: 'Pseudomédiane de Walsh & Hodges-Lehmann',
    expression: 'Walsh(X) = médiane_{i ≤ j}((x_i + x_j) / 2)\nlocalisation_ctx = médiane_{a ∈ propre, b ∈ adv}((a + b) / 2)\nMAD = médiane(|x_i − médiane(X)|)   |   Δ_adverse = ctx − neutre',
    variables: [
      { symbol: 'Walsh(X)', label: 'Estimateur central robuste peu sensible aux extrêmes', unit: 'touches/match' },
      { symbol: 'localisation_ctx', label: 'Centre attendu croisant l’équipe et l’adversaire', unit: 'touches/match' },
      { symbol: 'MAD', label: 'Écart absolu médian (mesure de stabilité)', unit: 'touches' },
    ],
    verbalExplanation: 'Au lieu d’une simple moyenne influençable par un match atypique, le moteur croise par paires les historiques propres et adverses. La stabilité MAD vérifie si cette tendance est régulière.',
    limits: 'Aucune compression B1 n’est appliquée aux touches ; la famille reste fortement dépendante du contexte de match.',
  },
  STAT_SHOTS_GLOBAL: {
    kind: 'formula',
    title: 'Cascade globale & taux d’annulation MD-2',
    expression: 'taux_annulation = [(|ΔH| + |ΔA|) − |ΔH + ΔA|] / (|ΔH| + |ΔA|)\nSeuil d’amplitude minimale (tirs) : |ΔH| + |ΔA| ≥ 2,0 tirs\nConcentration unilatérale : max(part_H, part_A) ≥ 62 %',
    variables: [
      { symbol: 'ΔH, ΔA', label: 'Écarts contextuels de chaque équipe face à sa référence', unit: 'tirs/match' },
      { symbol: 'taux_annulation', label: 'Part des écarts opposés qui s’annulent dans le Total', unit: '%' },
      { symbol: 'part_H, part_A', label: 'Part du total attendu portée par chaque équipe', unit: '%' },
    ],
    verbalExplanation: 'Le moteur teste dans l’ordre : expansion bilatérale, compression bilatérale, annulation Team/Total (MD-2), puis concentration unilatérale. Dès qu’un niveau s’applique, les suivants ne sont pas affichés.',
    limits: 'Une annulation sur les espérances ne prouve pas un avantage économique sans cotes.',
  },
  STAT_SOT_GLOBAL: {
    kind: 'formula',
    title: 'Somme des SOT couplés & annulation MD-2',
    expression: 'SOT_total_couplé = SOT_couplé_H + SOT_couplé_A\nSeuil d’amplitude minimale MD-2 (SOT) : |ΔH| + |ΔA| ≥ 0,8 SOT\nConcentration unilatérale : max(part_H, part_A) ≥ 62 %',
    variables: [
      { symbol: 'SOT_total_couplé', label: 'Somme des tirs cadrés attendus après couplage MD-3', unit: 'SOT/match' },
      { symbol: 'ΔH, ΔA', label: 'Écarts contextuels par rapport à la référence', unit: 'SOT/match' },
    ],
    verbalExplanation: 'Même cascade de priorité que pour les tirs globaux, adaptée à l’échelle plus réduite des tirs cadrés (seuil d’amplitude à 0,8 SOT).',
    limits: 'Le modèle probabiliste bilatéral spécifique à SOT Global n’est pas encore finalisé.',
  },
  STAT_CORNERS_GLOBAL: {
    kind: 'formula',
    title: 'Total corners contextuel & annulation MD-2',
    expression: 'Total_C2 = C2_domicile + C2_extérieur\nSeuil d’amplitude minimale MD-2 (corners) : |ΔH| + |ΔA| ≥ 1,0 corner\nConcentration unilatérale : max(part_H, part_A) ≥ 62 %',
    variables: [
      { symbol: 'Total_C2', label: 'Somme des indices médians contextuels des deux équipes', unit: 'corners/match' },
      { symbol: 'ΔH, ΔA', label: 'Écarts contextuels face aux médianes de lieu', unit: 'corners/match' },
    ],
    verbalExplanation: 'Distingue un Total corners véritablement porté des deux côtés d’un Total neutre qui masque une forte opposition entre un camp très haut et un camp très bas.',
    limits: 'Comparer systématiquement au modèle publié FE-001 qui intègre aussi l’ouverture du match.',
  },
  STAT_THROWS_GLOBAL: {
    kind: 'formula',
    title: 'Total touches robuste, match fermé & MD-2',
    expression: 'Total_HL = localisation_H + localisation_A\nRéférence native Total touches = 2 × moyenne_touches − 1\nPoussée en match fermé : ouverture_z < 0  ET  rang_apparié ≥ 0,75 (L2 ≥ 0,85)\nSeuil d’amplitude minimale MD-2 (touches) : |ΔH| + |ΔA| ≥ 2,5 touches',
    variables: [
      { symbol: 'Total_HL', label: 'Somme des localisations Hodges-Lehmann des deux équipes', unit: 'touches/match' },
      { symbol: 'ouverture_z', label: 'Indice d’ouverture offensive en buts', unit: 'z-score (σ)' },
      { symbol: 'rang_apparié', label: 'Rang du total attendu dans l’historique apparié', unit: '[0, 1]' },
    ],
    verbalExplanation: 'En plus des quatre cas globaux communs, les touches détectent explicitement les matchs fermés en buts qui génèrent beaucoup de jeu latéral et de remises en jeu.',
    limits: 'Si le score d’ouverture est absent/par défaut, la règle de match fermé est désactivée.',
  },
  CROSS_MULTIFAMILY_EXPANSION: {
    kind: 'logic',
    title: 'Règles de convergence multi-familles',
    expression: 'SI  nombre(familles_en_expansion_Q4) ≥ 3\nET  nombre(domaines_distincts) ≥ 2   (Tirs et Tirs cadrés = 1 seul domaine lié)\nALORS  Expansion multi-familles active (toujours L2)',
    variables: [
      { symbol: 'familles_Q4', label: 'Familles classées dans le quartile supérieur (≥ 75e centile)', unit: 'compteur' },
      { symbol: 'domaines_distincts', label: 'Groupes indépendants : {Tirs/SOT}, {Corners}, {Touches}', unit: 'compteur' },
    ],
    verbalExplanation: 'Il n’y a pas de formule numérique composite : le signal exige simplement une convergence large sur trois familles réparties dans au moins deux domaines distincts.',
    limits: 'Le regroupement Shots/SOT évite le double comptage mais ne prouve pas l’indépendance entre Corners et Tirs.',
  },
  CROSS_CONCENTRATED_EXPANSION: {
    kind: 'logic',
    title: 'Règles de concentration ciblée (1–2 familles)',
    expression: 'Hors convergence 3 familles :\n• Niveau L2 SI 1–2 familles en Q4 ET (Tirs, Corners ou Touches) ≥ 85e centile\n• Niveau L1 SI 2 familles / 2 domaines sans atteindre le 85e centile',
    variables: [
      { symbol: '85e centile (P85)', label: 'Queue supérieure profonde dans la distribution de référence', unit: 'rang ≥ 0,85' },
    ],
    verbalExplanation: 'Condition purement logique permettant d’isoler un pic statistique fort sur une seule discipline sans attendre l’alignement des autres.',
    limits: 'Les tirs cadrés seuls au 85e centile ne suffisent pas à déclencher le niveau L2.',
  },
  CROSS_OPPONENT_SUPPRESSION: {
    kind: 'logic',
    title: 'Règles de suppression multi-familles',
    expression: 'SI  nombre(familles_comprimées_Q1) ≥ 2  ET  (Tirs ou Corners présent)\n• Niveau L2 SI au moins 1 famille tirée par l’adversaire ET (≥ 2 domaines OU rang ≤ 0,15)\n• Niveau L1 SI faiblesse propre seule ou un seul domaine hors P15',
    variables: [
      { symbol: 'moteur adverse', label: 'Concessions adverses < référence ET incrément adverse négatif', unit: 'condition' },
      { symbol: 'rang ≤ 0,15', label: 'Queue inférieure profonde (15e centile)', unit: 'rang' },
    ],
    verbalExplanation: 'Filtre logique distinguant une vraie compression exercée par l’adversaire (pouvant passer en L2) d’une équipe simplement faible intrinsèquement (limitée à L1).',
    limits: 'Ne constitue pas une formule de prédiction Under automatique.',
  },
  CROSS_DIVERGENCE_SHOTS_SOT: {
    kind: 'logic',
    title: 'Condition de divergence Tirs vs Tirs cadrés',
    expression: 'SI  Tirs en expansion (Q4)\nET  Tirs cadrés en suppression ou en divergence\nALORS  alerte active  (L2 si rang Tirs ≥ 0,85 ; sinon L1)',
    variables: [
      { symbol: 'rang Tirs', label: 'Position relative du volume de tirs attendu', unit: '[0, 1]' },
    ],
    verbalExplanation: 'Règle logique intra-domaine conçue pour freiner les extrapolations rapides d’un gros volume de tirs vers un fort nombre de tirs cadrés.',
    limits: 'Dépend directement des deux estimateurs Tirs et SOT (fortement liés).',
  },
  CROSS_DIVERGENCE_SHOTS_CORNERS: {
    kind: 'logic',
    title: 'Condition de divergence Tirs vs Corners',
    expression: 'SI  (Tirs Q4 ET Corners Q1)  OU  (Corners Q4 ET Tirs Q1)\nALORS  divergence active  (L2 si un des deux rangs ≥ 0,85 ou ≤ 0,15 ; sinon L1)',
    variables: [
      { symbol: 'Q4 / Q1', label: 'Quartiles extrêmes opposés (≥ 0,75 vs ≤ 0,25)', unit: 'rang' },
    ],
    verbalExplanation: 'Opposition logique directe entre deux indicateurs offensifs qui évoluent en sens contraire pour la même équipe.',
    limits: 'Ne désigne pas quelle famille a « raison » : invite à regarder la nature des tirs et des centres.',
  },
  CROSS_DIVERGENCE_CORNERS_THROWS: {
    kind: 'logic',
    title: 'Condition de divergence Corners vs Touches',
    expression: 'SI  (Touches Q4 ET Corners Q1)  OU  (Corners Q4 ET Touches Q1)\nALORS  divergence active  (L2 si un des deux rangs ≥ 0,85 ou ≤ 0,15 ; sinon L1)',
    variables: [
      { symbol: 'Q4 / Q1', label: 'Quartiles extrêmes opposés (≥ 0,75 vs ≤ 0,25)', unit: 'rang' },
    ],
    verbalExplanation: 'Opposition logique entre une forte activité latérale (touches) et une pression dans la surface (corners).',
    limits: 'Décrit deux dynamiques de jeu différentes sans imposer de hiérarchie causale.',
  },
  CROSS_BILATERAL_EXPANSION: {
    kind: 'logic',
    title: 'Conditions d’expansion bilatérale multi-familles',
    expression: 'Sur {Tirs, Corners, Touches} (hors Tirs cadrés) :\nSI  ≥ 2 familles ont les DEUX équipes > référence de lieu\n• Niveau L2 SI ≥ 2 domaines distincts ET ≥ 1 rang apparié ≥ 0,75\n• Niveau L1 sinon',
    variables: [
      { symbol: 'rang apparié', label: 'Rang du total H + A face à l’historique apparié', unit: '[0, 1]' },
    ],
    verbalExplanation: 'Vérifie que les deux équipes tirent vers le haut au moins deux familles statistiques, sans dépendre d’un seul camp.',
    limits: 'Ne prend pas en compte les tirs cadrés.',
  },
  CROSS_LOW_GENERAL_ACTIVITY: {
    kind: 'logic',
    title: 'Conditions de compression bilatérale multi-familles',
    expression: 'Sur {Tirs, Corners, Touches} (hors Tirs cadrés) :\nSI  ≥ 2 familles ont les DEUX équipes < référence de lieu\n• Niveau L2 SI ≥ 2 domaines distincts ET ≥ 1 rang apparié ≤ 0,25\n• Niveau L1 sinon',
    variables: [
      { symbol: 'rang apparié', label: 'Rang du total H + A face à l’historique apparié', unit: '[0, 1]' },
    ],
    verbalExplanation: 'Symétrique de l’expansion bilatérale : repère un match où les deux équipes restent simultanément sous leurs repères habituels.',
    limits: 'Ne prend pas en compte les tirs cadrés.',
  },
  CROSS_HOMOGENEOUS_DOMINANCE: {
    kind: 'logic',
    title: 'Condition de dominance homogène 3 axes',
    expression: 'SI  leader(Tirs) == leader(Corners) == leader(Territoire) ∈ {HOME, AWAY}\nET  au moins 1 famille présente un écart remarquable (Q4 ou Q1)\nALORS  dominance homogène  (L2 si queue P85 ou P15 ; sinon L1)',
    variables: [
      { symbol: 'Territoire', label: 'Équipe comptant la plus forte part de touches dans la surface adverse', unit: 'HOME / AWAY' },
    ],
    verbalExplanation: 'Contrôle logique vérifiant que les trois indicateurs majeurs pointent tous vers le même camp.',
    limits: 'N’évalue pas la capacité à atteindre un seuil absolu (λ).',
  },
  CROSS_CROSSED_DOMINANCE: {
    kind: 'logic',
    title: 'Condition de dominance croisée',
    expression: 'SI  les 2 camps (HOME et AWAY) apparaissent parmi les leaders {Tirs, Corners, Territoire}\nET  au moins 1 famille présente un écart remarquable (Q4 ou Q1)\nALORS  dominance croisée  (L2 si queue P85 ou P15 ; sinon L1)',
    variables: [
      { symbol: 'leaders', label: 'Camp en tête sur Tirs, Corners et Touches surface', unit: 'HOME / AWAY' },
    ],
    verbalExplanation: 'Alerte logique signalant qu’aucune équipe ne domine l’ensemble des indicateurs statistiques du match.',
    limits: 'Direction neutre (OPEN) : sert uniquement à nuancer l’analyse.',
  },
  CROSS_CLOSED_GAME_EXPANSION: {
    kind: 'logic',
    title: 'Conditions d’expansion en match fermé',
    expression: 'SI  ouverture_z < 0 (non remplacée par une valeur par défaut)\nET  au moins 1 couple (équipe, Touches ou Corners) est en expansion Q4\nALORS  expansion en match fermé  (L2 si rang ≥ 0,85 ; sinon L1)',
    variables: [
      { symbol: 'ouverture_z', label: 'Indice d’ouverture offensive en buts', unit: 'z-score (σ)' },
      { symbol: 'couple actif', label: 'Équipe et discipline (Touches ou Corners) concernées', unit: 'paire' },
    ],
    verbalExplanation: 'Règle logique associant un match attendu fermé en buts à une hausse remarquable de touches ou de corners.',
    limits: 'Désactivée dès que la valeur d’ouverture du match est manquante ou par défaut.',
  },
});

const EXTRA_RATIONALE_TRANSLATIONS = Object.freeze({
  'Flag V9 natif = False.': 'Indicateur historique V9 inactif sur cette rencontre.',
  'Flag V9 natif = False (enrichissement SS-3G différé).': 'Indicateur historique V9 inactif (enrichissement statistique reporté).',
  'Flag V9 natif = False ; détails Near Miss SS-3G non encore chargés.': 'Indicateur historique inactif ; détails des cas proches (Near Miss) non encore chargés.',
  'Bundle détaillé de la ligue non chargé — aucune évaluation L0 supposée.': 'Détails statistiques de la ligue non chargés — aucun état ordinaire supposé.',
  'Absence d’entrée explicite dans signal_gate_audit pour ce scope.': 'Aucune entrée explicite fournie par le producteur pour cette portée.',
  'Signal interfamille non émis dans le bundle SS-3G chargé (le producteur ne publie pas d’entrée L0 explicite par interfamille).': 'Non émis pour cette rencontre dans le fichier chargé (aucun statut ordinaire explicite publié par le moteur).',
  'PASSING_AND_SHOTS': 'Asymétrie confirmée à la fois sur le déficit de passes adverse et sur le volume de tirs du favori.',
  'PASSING_ONLY': 'Asymétrie portée par le déficit de passes de l’outsider (sans écart suffisant sur le volume de tirs).',
  'SHOTS_ONLY': 'Asymétrie portée par le volume de tirs du favori (résistance de passes adverse préservée).',
  'KS_BLOCKED_ANNIHILATION': 'Critères structurels réunis, mais indicateur neutralisé par le Kill-Switch de sécurité.',
  'SHIELD_ONLY': 'Bouclier défensif asymétrique seul, insuffisant pour déclencher le signal complet.',
  'LEGACY_NATIVE_THRESHOLD': 'Seuil historique natif V9 atteint.',
  'NEAR_MISS_WITNESS': 'Cas proche conservé à titre informatif (non actif).',
});

/**
 * Translates producer graduation rationales into faithful French while preserving
 * the raw technical code for inspection inside secondary technical details.
 */
export function translateProducerRationale(raw) {
  if (!raw) return { text: null, raw: null, isTranslated: false };
  const s = String(raw).trim();
  if (!s) return { text: null, raw: null, isTranslated: false };
  if (EXTRA_RATIONALE_TRANSLATIONS[s]) {
    return { text: EXTRA_RATIONALE_TRANSLATIONS[s], raw: s, isTranslated: true };
  }
  const fromPres = formatSignalGateReason(s);
  if (fromPres && fromPres !== s) {
    return { text: fromPres, raw: s, isTranslated: true };
  }
  return { text: s, raw: s, isTranslated: false };
}

/**
 * Returns the exact French title from the Knowledge Guide registry (zero raw snake_case slugs).
 */
export function getGuideDocTitle(docId) {
  if (!docId) return 'Guide analytique';
  const entry = getDocEntry(docId);
  if (entry?.title) return entry.title;
  return String(docId).replace(/_/g, ' ');
}

/**
 * Family-specific labels for generic `intensity.absolute_level` & `relative_level_vs_reference`
 * so the Inspector never shows a vague "Niveau absolu" when the real producer metric is known.
 */
export function getIntensityMetricLabels(entry) {
  const typeId = entry?.typeId || '';
  if (typeId === 'O15_ELITE') {
    return { absLabel: 'Probabilité Over 1.5 buts', absUnit: '%', relLabel: 'Écart vs référence', relKind: 'ratio' };
  }
  if (typeId === 'U25_STERILE_DOMINATION') {
    return { absLabel: 'Gaspillage offensif max', absUnit: '', relLabel: 'Ouverture du match', relKind: 'z' };
  }
  if (typeId === 'O_SHOTS_ELITE' || typeId === 'STAT_SHOTS_TEAM' || typeId === 'STAT_SHOTS_GLOBAL') {
    return {
      absLabel: typeId === 'STAT_SHOTS_GLOBAL' ? 'Total tirs attendu (contextuel)' : 'Tirs attendus (contextuel)',
      absUnit: 'tirs/m',
      relLabel: 'Rapport vs référence de lieu',
      relKind: 'ratio',
    };
  }
  if (typeId === 'STAT_SOT_TEAM' || typeId === 'STAT_SOT_GLOBAL') {
    return {
      absLabel: typeId === 'STAT_SOT_GLOBAL' ? 'Total SOT attendu (couplé)' : 'Tirs cadrés attendus (couplé)',
      absUnit: 'SOT/m',
      relLabel: 'Rapport vs référence commune',
      relKind: 'ratio',
    };
  }
  if (typeId === 'O_CORNERS_ELITE' || typeId === 'STAT_CORNERS_TEAM' || typeId === 'STAT_CORNERS_GLOBAL') {
    return {
      absLabel: typeId === 'STAT_CORNERS_GLOBAL' ? 'Total corners attendu (C2)' : 'Corners attendus (indice C2)',
      absUnit: 'corners/m',
      relLabel: 'Rapport vs référence médiane',
      relKind: 'ratio',
    };
  }
  if (typeId === 'STAT_THROWS_TEAM' || typeId === 'STAT_THROWS_GLOBAL') {
    return {
      absLabel: typeId === 'STAT_THROWS_GLOBAL' ? 'Total touches attendu (HL)' : 'Touches attendues (HL)',
      absUnit: 'touches/m',
      relLabel: 'Rapport vs référence de lieu',
      relKind: 'ratio',
    };
  }
  if (typeId === 'CROSS_CLOSED_GAME_EXPANSION') {
    return { absLabel: 'Niveau mesuré', absUnit: '', relLabel: 'Ouverture du match', relKind: 'z' };
  }
  return { absLabel: 'Valeur principale émise', absUnit: '', relLabel: 'Rapport vs référence', relKind: 'ratio' };
}

/**
 * Full 35-entry catalog derived directly from CANONICAL_SUPER_SIGNALS_CATALOG
 * (zero competing ID list) enriched with documentary knowledge.
 */
export const SUPER_SIGNALS_KNOWLEDGE_CATALOG = Object.freeze(
  CANONICAL_SUPER_SIGNALS_CATALOG.map(base => {
    const typeKey = ID_TO_TYPE_MAP[base.id];
    const type = SUPER_SIGNAL_TYPES[typeKey];
    const defaultScope = base.id === 'H_MINUS_25_ANNIHILATION' ? 'TEAM_FAV' : (base.scopes[0] || 'GLOBAL');
    const enrichedId = base.category === 'LEGACY_V9' ? (ENRICHED_ID_BY_LEGACY_FLAG[base.id] ?? null) : base.id;
    const visualFamily = type?.visualFamily || (base.category === 'SIE_CROSS_FAMILY' ? 'CROSS_MARKET' : (base.families[0] || 'CROSS_MARKET'));
    const popover = POPOVER_GUIDE_BY_TYPE[typeKey] || null;
    const decisionReading = DECISION_READING_BY_TYPE[typeKey] || null;
    const formulaSpec = FORMULA_SPECS_BY_TYPE[typeKey] || null;

    return Object.freeze({
      id: base.id,
      enrichedId,
      typeId: type?.typeId || base.id,
      label: base.label,
      shortLabel: base.shortLabel,
      category: base.category,
      coreGroup: getSignalCoreGroupId(base),
      scope: defaultScope,
      scopes: [...base.scopes],
      // Filter-level families preserved verbatim from CANONICAL_SUPER_SIGNALS_CATALOG (Amendment A1)
      filterFamilies: [...base.families],
      // Documentary metadata clearly separated
      constructionFamilies: [...(type?.constructionFamilies || base.families)],
      producedFamilies: [...(type?.producedFamilies || base.families)],
      nativeExpressions: [...(type?.nativeExpressions || [])],
      complementaryMarkets: [...(type?.complementaryMarkets || [])],
      visualFamily,
      enrichmentDeferred: Boolean(type?.enrichmentDeferred),
      enrichmentDeferredNote: type?.enrichmentDeferredNote || null,
      legacyDeferredFlag: Boolean(base.deferred),
      possibleMechanisms: [...(type?.possibleMechanisms || [])],
      n1: popover?.meaning || type?.n1 || NATIVE_V9_SUPER_SIGNAL_META[base.id]?.desc || '',
      popover,
      n2: type?.n2 || null,
      n3: type?.n3 ? { ...type.n3, formulaSpec } : null,
      decisionReading,
      relatedGuideDocIds: [...(type?.relatedGuideDocIds || [])],
      ctsoLeads: [...(type?.ctsoLeads || [])],
    });
  })
);

const CATALOG_BY_ID = new Map(SUPER_SIGNALS_KNOWLEDGE_CATALOG.map(entry => [entry.id, entry]));

/**
 * Resolves the knowledge card for any signal ID (legacy V9, enriched SS3G_*, or future unknown ID).
 * Never invents documentation for unknown future signals.
 */
export function getSuperSignalKnowledge(signalId, legacyFlagBinding = null) {
  if (legacyFlagBinding && CATALOG_BY_ID.has(legacyFlagBinding)) {
    return { ...CATALOG_BY_ID.get(legacyFlagBinding), isUnknown: false };
  }
  if (signalId && CATALOG_BY_ID.has(signalId)) {
    return { ...CATALOG_BY_ID.get(signalId), isUnknown: false };
  }
  const typeKey = signalId && ID_TO_TYPE_MAP[signalId];
  if (typeKey) {
    const matchEntry = SUPER_SIGNALS_KNOWLEDGE_CATALOG.find(e => e.typeId === typeKey);
    if (matchEntry) return { ...matchEntry, isUnknown: false };
  }
  const rawId = String(signalId || 'UNKNOWN_SIGNAL');
  return {
    id: rawId,
    enrichedId: rawId,
    typeId: rawId,
    label: rawId.replace(/^SS3G_(HIST|STAT|CROSS)_/, '').replace(/_/g, ' ').trim() || rawId,
    shortLabel: rawId.replace(/^SS3G_(HIST|STAT|CROSS)_/, '').replace(/_/g, ' ').trim() || rawId,
    category: rawId.startsWith('SS3G_CROSS_') ? 'SIE_CROSS_FAMILY' : rawId.startsWith('SS3G_HIST_') ? 'LEGACY_V9' : 'SIE_SINGLE_FAMILY',
    coreGroup: rawId.startsWith('SS3G_CROSS_') ? 'CROSS_GLOBAL' : rawId.startsWith('SS3G_HIST_') ? 'CLASSIC' : 'STAT_GLOBAL',
    scope: 'GLOBAL',
    scopes: ['GLOBAL'],
    filterFamilies: [],
    constructionFamilies: [],
    producedFamilies: [],
    nativeExpressions: [],
    complementaryMarkets: [],
    visualFamily: 'CROSS_MARKET',
    enrichmentDeferred: false,
    enrichmentDeferredNote: null,
    legacyDeferredFlag: false,
    possibleMechanisms: [],
    n1: 'Signal non répertorié dans cette version du référentiel pédagogique. Aucune documentation ni règle d’activation n’est inventée.',
    popover: null,
    n2: null,
    n3: null,
    decisionReading: null,
    relatedGuideDocIds: [],
    ctsoLeads: [],
    isUnknown: true,
  };
}

export function getFamilyStyle(visualFamily) {
  return SUPER_SIGNAL_FAMILY_STYLES[String(visualFamily || '').toUpperCase()] || SUPER_SIGNAL_FAMILY_STYLES.CROSS_MARKET;
}

export function getOrientationStyle(scope) {
  const key = String(scope || 'GLOBAL').toUpperCase();
  return SUPER_SIGNAL_ORIENTATION_STYLES[key] || SUPER_SIGNAL_ORIENTATION_STYLES.GLOBAL;
}

/**
 * Resolves the exact visual & factual state of one catalog cell for a given match.
 * Strictly reads producer outputs — NEVER recalculates triggers and NEVER infers L0
 * from absence in the lightweight CORE summary or unloaded league bundles.
 */
export function resolveCatalogCellState(entry, context = {}) {
  const {
    match = null,
    detailedSs3gMatch = null,
    isLeagueLoaded = false,
    sieStatus = 'UNAVAILABLE',
    extraRecords = [],
  } = context;

  const id = entry.id;
  const enrichedId = entry.enrichedId;
  const isLegacy = entry.category === 'LEGACY_V9';

  // Index records from detailed bundle when loaded
  const records = Array.isArray(detailedSs3gMatch?.super_signals_enriched)
    ? detailedSs3gMatch.super_signals_enriched
    : [];

  const matchedRecord = records.find(r => {
    const rid = r?.identity?.signal_id;
    const binding = r?.identity?.legacy_flag_binding;
    return rid === id || (enrichedId && rid === enrichedId) || (isLegacy && binding === id);
  }) || extraRecords.find(r => r?.identity?.signal_id === id || (isLegacy && r?.identity?.legacy_flag_binding === id)) || null;

  // Check active signal from CORE summary attachment
  const summaryActiveList =
    match?.sie_signals?.status === 'AVAILABLE' && Array.isArray(match.sie_signals.activeSignals)
      ? match.sie_signals.activeSignals
      : [];
  const matchedSummaryActive = summaryActiveList.find(s =>
    s?.signal_id === id || (enrichedId && s?.signal_id === enrichedId) || (isLegacy && s?.legacy_flag_binding === id)
  ) || null;

  // 1. If detailed SS-3G record exists, it is authoritative
  if (matchedRecord) {
    const ident = matchedRecord.identity || {};
    const grad = matchedRecord.graduation_level || null;
    const actState = ident.activation_state || null;
    const isActive = ident.active === true;
    const ori = matchedRecord.orientation || {};
    const mechTag = matchedRecord.mechanism_tag || '';
    const scope = ori.scope || (entry.scopes[0] || 'GLOBAL');

    let stateKey = 'NOT_EMITTED';
    if (grad === 'L3_QUALIFIED_SUPER_SIGNAL' && isActive) stateKey = 'L3_ACTIVE';
    else if (actState === 'NEAR_MISS_WITNESS') stateKey = 'NEAR_MISS';
    else if (actState === 'INSUFFICIENT_EVIDENCE' || grad === 'INSUFFICIENT_EVIDENCE') stateKey = 'INSUFFICIENT_EVIDENCE';
    else if (isActive && actState === 'ACTIVE_LEGACY') stateKey = 'V9_ACTIVE';
    else if (isActive && grad === 'L2_CANDIDATE_SUPER_SIGNAL') stateKey = 'L2_ACTIVE';
    else if (isActive) stateKey = 'L2_ACTIVE';
    else if (grad === 'L1_REMARKABLE_STRUCTURE' || actState === 'REMARKABLE_STRUCTURE_L1') stateKey = 'L1_REMARKABLE';
    else if (grad === 'L0_ORDINARY') stateKey = 'L0_ORDINARY';

    return {
      stateKey,
      meta: CATALOG_STATE_META[stateKey],
      enrichmentDeferred: Boolean(entry.enrichmentDeferred),
      scope,
      triggerSide: ori.trigger_side || 'NONE',
      affectedSides: ori.affected_sides || 'NONE',
      dominantTeam: ori.dominant_team || null,
      targetTeam: ori.target_team || null,
      mechanismTag: mechTag,
      graduationLevel: grad,
      graduationRationale: matchedRecord.graduation_rationale || null,
      activationState: actState,
      record: matchedRecord,
      source: 'SS3G_DETAILED',
    };
  }

  // 2. Active signal present in lightweight CORE summary (even before league bundle finishes loading)
  if (matchedSummaryActive && matchedSummaryActive.active === true) {
    const grad = matchedSummaryActive.graduation_level || null;
    const actState = matchedSummaryActive.activation_state || null;
    let stateKey = 'L2_ACTIVE';
    if (grad === 'L3_QUALIFIED_SUPER_SIGNAL') stateKey = 'L3_ACTIVE';
    else if (actState === 'ACTIVE_LEGACY' || isLegacy) stateKey = 'V9_ACTIVE';

    return {
      stateKey,
      meta: CATALOG_STATE_META[stateKey],
      enrichmentDeferred: Boolean(entry.enrichmentDeferred),
      scope: matchedSummaryActive.scope || (entry.scopes[0] || 'GLOBAL'),
      triggerSide: matchedSummaryActive.trigger_side || 'NONE',
      affectedSides: matchedSummaryActive.affected_sides || 'NONE',
      dominantTeam: matchedSummaryActive.dominant_team || null,
      targetTeam: matchedSummaryActive.target_team || null,
      mechanismTag: matchedSummaryActive.mechanism_tag || '',
      graduationLevel: grad,
      graduationRationale: null,
      activationState: actState,
      record: null,
      source: 'SIE_SUMMARY',
    };
  }

  // 3. Classic V9 flags: native boolean contract always available from match.Super_Signals
  if (isLegacy) {
    const nativeVal = match?.Super_Signals?.[id];
    const parityVal = detailedSs3gMatch?.native_super_signals_parity?.[id];
    const isNativeTrue = nativeVal === true || parityVal === true;
    const fallbackFav = id === 'H_MINUS_25_ANNIHILATION'
      ? (match?.Standard_Handicaps?.favorite === 'HOME' || match?.Standard_Handicaps?.favorite === 'AWAY'
        ? match.Standard_Handicaps.favorite
        : 'GLOBAL')
      : 'GLOBAL';

    if (isNativeTrue) {
      return {
        stateKey: 'V9_ACTIVE',
        meta: CATALOG_STATE_META.V9_ACTIVE,
        enrichmentDeferred: Boolean(entry.enrichmentDeferred),
        scope: fallbackFav,
        triggerSide: fallbackFav === 'GLOBAL' ? 'NONE' : fallbackFav,
        affectedSides: 'NONE',
        dominantTeam: null,
        targetTeam: null,
        mechanismTag: '',
        graduationLevel: null,
        graduationRationale: null,
        activationState: 'ACTIVE_LEGACY',
        record: null,
        source: 'NATIVE_V9',
      };
    }

    // Native false: when detailed bundle isn't loaded for ANNIHILATION, we can't know Near Miss!
    if (id === 'H_MINUS_25_ANNIHILATION' && !isLeagueLoaded && (sieStatus === 'AVAILABLE' || sieStatus === 'LOADING')) {
      return {
        stateKey: 'UNEVALUATED',
        meta: CATALOG_STATE_META.UNEVALUATED,
        enrichmentDeferred: false,
        scope: fallbackFav,
        triggerSide: 'NONE',
        affectedSides: 'NONE',
        dominantTeam: null,
        targetTeam: null,
        mechanismTag: '',
        graduationLevel: null,
        graduationRationale: 'Flag V9 natif = False ; détails Near Miss SS-3G non encore chargés.',
        activationState: null,
        record: null,
        source: 'NATIVE_V9_PARTIAL',
      };
    }

    return {
      stateKey: 'NOT_EMITTED',
      meta: CATALOG_STATE_META.NOT_EMITTED,
      enrichmentDeferred: Boolean(entry.enrichmentDeferred),
      scope: entry.scopes[0] || 'GLOBAL',
      triggerSide: 'NONE',
      affectedSides: 'NONE',
      dominantTeam: null,
      targetTeam: null,
      mechanismTag: '',
      graduationLevel: null,
      graduationRationale: entry.enrichmentDeferred
        ? 'Flag natif V9 = False (enrichissement SS-3G différé).'
        : 'Flag natif V9 = False.',
      activationState: null,
      record: null,
      source: 'NATIVE_V9',
    };
  }

  // 4. Non-legacy SIE signals when detailed bundle is NOT loaded or unavailable -> UNEVALUATED (NEVER L0!)
  if (!isLeagueLoaded || !detailedSs3gMatch) {
    return {
      stateKey: 'UNEVALUATED',
      meta: CATALOG_STATE_META.UNEVALUATED,
      enrichmentDeferred: Boolean(entry.enrichmentDeferred),
      scope: entry.scopes[0] || 'GLOBAL',
      triggerSide: 'NONE',
      affectedSides: 'NONE',
      dominantTeam: null,
      targetTeam: null,
      mechanismTag: '',
      graduationLevel: null,
      graduationRationale: sieStatus !== 'AVAILABLE'
        ? `Source SS-3G indisponible (${sieStatus}) — aucune évaluation L0 supposée.`
        : 'Bundle détaillé de la ligue non chargé — aucune évaluation L0 supposée.',
      activationState: null,
      record: null,
      source: 'UNLOADED',
    };
  }

  // 5. Monofamilles: explicit L0_ORDINARY or INSUFFICIENT_EVIDENCE from producer signal_gate_audit
  const monoMatch = id.match(/^SS3G_STAT_(SHOTS|SOT|CORNERS|THROWS)_(HOME|AWAY|GLOBAL)$/);
  if (monoMatch) {
    const [, fam, scope] = monoMatch;
    const auditCell = detailedSs3gMatch?.statistical_model_diagnostic?.signal_gate_audit?.families?.[fam]?.[scope];
    if (auditCell && typeof auditCell === 'object') {
      const grad = auditCell.graduation_level || null;
      const reason = auditCell.reason || auditCell.rationale || null;
      const mechTag = auditCell.mechanism_tag || '';
      if (grad === 'INSUFFICIENT_EVIDENCE') {
        return {
          stateKey: 'INSUFFICIENT_EVIDENCE',
          meta: CATALOG_STATE_META.INSUFFICIENT_EVIDENCE,
          enrichmentDeferred: false,
          scope,
          triggerSide: 'NONE',
          affectedSides: 'NONE',
          dominantTeam: null,
          targetTeam: null,
          mechanismTag: mechTag,
          graduationLevel: grad,
          graduationRationale: reason,
          activationState: 'INSUFFICIENT_EVIDENCE',
          record: null,
          auditCell,
          source: 'SIGNAL_GATE_AUDIT',
        };
      }
      if (grad === 'L0_ORDINARY') {
        return {
          stateKey: 'L0_ORDINARY',
          meta: CATALOG_STATE_META.L0_ORDINARY,
          enrichmentDeferred: false,
          scope,
          triggerSide: 'NONE',
          affectedSides: 'NONE',
          dominantTeam: null,
          targetTeam: null,
          mechanismTag: mechTag,
          graduationLevel: grad,
          graduationRationale: reason,
          activationState: 'INACTIVE',
          record: null,
          auditCell,
          source: 'SIGNAL_GATE_AUDIT',
        };
      }
    }
    return {
      stateKey: 'UNEVALUATED',
      meta: CATALOG_STATE_META.UNEVALUATED,
      enrichmentDeferred: false,
      scope,
      triggerSide: 'NONE',
      affectedSides: 'NONE',
      dominantTeam: null,
      targetTeam: null,
      mechanismTag: '',
      graduationLevel: null,
      graduationRationale: 'Absence d’entrée explicite dans signal_gate_audit pour ce scope.',
      activationState: null,
      record: null,
      source: 'AUDIT_MISSING',
    };
  }

  // 6. Cross-family absent from loaded bundle: NOT_EMITTED (never claimed as L0_ORDINARY!)
  return {
    stateKey: 'NOT_EMITTED',
    meta: CATALOG_STATE_META.NOT_EMITTED,
    enrichmentDeferred: Boolean(entry.enrichmentDeferred),
    scope: entry.scopes[0] || 'GLOBAL',
    triggerSide: 'NONE',
    affectedSides: 'NONE',
    dominantTeam: null,
    targetTeam: null,
    mechanismTag: '',
    graduationLevel: null,
    graduationRationale: 'Signal interfamille non émis dans le bundle SS-3G chargé (le producteur ne publie pas d’entrée L0 explicite par interfamille).',
    activationState: null,
    record: null,
    source: 'SS3G_DETAILED_ABSENT',
  };
}

/**
 * Compact search across signal ID, labels, families, scope, mechanism tags & N1 text.
 */
export function matchesCatalogSearch(entry, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  const haystacks = [
    entry.id,
    entry.enrichedId,
    entry.label,
    entry.shortLabel,
    entry.scope,
    ...(entry.scopes || []),
    ...(entry.filterFamilies || []),
    ...(entry.constructionFamilies || []),
    entry.n1,
    ...(entry.possibleMechanisms || []).flatMap(tag => {
      const m = getMechanismKnowledge(tag);
      return [tag, m?.label, m?.shortDesc];
    }),
  ];
  return haystacks.some(item => item && String(item).toLowerCase().includes(q));
}

/**
 * Collects any future unknown active/emitted signal IDs present on the current match
 * so they remain visible in the Catalog with a faithful fallback card.
 */
export function collectUnknownMatchSignals(context = {}) {
  const { match = null, detailedSs3gMatch = null } = context;
  const seen = new Set();
  const unknowns = [];

  const checkSignal = (sigId, binding, scope) => {
    if (!sigId || seen.has(sigId)) return;
    if (CATALOG_BY_ID.has(sigId) || (binding && CATALOG_BY_ID.has(binding))) return;
    seen.add(sigId);
    const card = getSuperSignalKnowledge(sigId, binding);
    unknowns.push({ ...card, scope: scope || 'GLOBAL', scopes: [scope || 'GLOBAL'], isUnknown: true });
  };

  for (const r of Array.isArray(detailedSs3gMatch?.super_signals_enriched) ? detailedSs3gMatch.super_signals_enriched : []) {
    checkSignal(r?.identity?.signal_id, r?.identity?.legacy_flag_binding, r?.orientation?.scope);
  }
  for (const s of Array.isArray(match?.sie_signals?.activeSignals) ? match.sie_signals.activeSignals : []) {
    checkSignal(s?.signal_id, s?.legacy_flag_binding, s?.scope);
  }
  return unknowns;
}
