/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J2)
 * Metric Semantic Registry & Dynamic Comparative Color Engine
 *
 * Strictly grounded in `ss_3g_shadow/2.0` contracts.
 * Enforces:
 * - Strict SOT separation: direct SOT counts from `arms.volume_carried_sot_md3`,
 *   never reading `unified.opponent_concessions` (which is a precision ratio) as a count.
 * - Three explicit comparative color modes: VOLUME_DOMINANCE, PERFORMANCE_SUPERIORITY, MATCHUP_SUPPORT.
 * - Zero arbitrary thresholds presented as scientifically validated.
 * - Zero predictive recalculation; missing values are never coerced to 0.
 */

import { SS3G_FAMILIES } from './statisticalIntelligenceLoader.js';

export const METRIC_ORIENTATIONS = Object.freeze({
  HIGHER_IS_BETTER: 'HIGHER_IS_BETTER',
  LOWER_IS_BETTER: 'LOWER_IS_BETTER',
  CONTEXT_DEPENDENT: 'CONTEXT_DEPENDENT',
  DESCRIPTIVE_ONLY: 'DESCRIPTIVE_ONLY',
  NOT_COMPARABLE: 'NOT_COMPARABLE'
});

export const COMPARATIVE_COLOR_MODES = Object.freeze({
  VOLUME_DOMINANCE: 'VOLUME_DOMINANCE',
  PERFORMANCE_SUPERIORITY: 'PERFORMANCE_SUPERIORITY',
  MATCHUP_SUPPORT: 'MATCHUP_SUPPORT'
});

export const SCANNER_METRIC_KINDS = Object.freeze([
  { id: 'contextual_estimator', label: 'Estimateur Contextuel (SS-RCS / MD-3)' },
  { id: 'own_production', label: 'Production Propre (Saison Venue)' },
  { id: 'b1_lambda', label: 'Lambda Natif Team B1 (V9)' },
  { id: 'opponent_concessions', label: 'Concessions Adverses (Opportunité Miroir)' }
]);

const isFiniteNum = value => typeof value === 'number' && Number.isFinite(value);

/**
 * Canonical Metric Semantic Registry (J2 core metrics, extensible for J3–J5).
 */
export const METRIC_SEMANTIC_REGISTRY = Object.freeze({
  // --- SHOTS ---
  'SHOTS.own_production': {
    id: 'SHOTS.own_production',
    family: 'SHOTS',
    kind: 'own_production',
    label: 'Shots — Production propre',
    producer: 'SS_RCS_SERIES',
    jsonPath: 'family_primitives.SHOTS.orientations.{SIDE}.unified.own_production',
    unit: 'shots/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference (Series venue baseline)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'SHOTS.opponent_concessions': {
    id: 'SHOTS.opponent_concessions',
    family: 'SHOTS',
    kind: 'opponent_concessions',
    label: 'Shots — Concessions adverses (opportunité)',
    producer: 'SS_RCS_SERIES',
    jsonPath: 'family_primitives.SHOTS.orientations.{SIDE}.unified.opponent_concessions',
    unit: 'shots/match',
    scope: 'OPPONENT_MIRROR',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference (Series mirror venue)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['opponent_concessions', 'contextual_estimator'],
    availableInJ2: true
  },
  'SHOTS.contextual_estimator': {
    id: 'SHOTS.contextual_estimator',
    family: 'SHOTS',
    kind: 'contextual_estimator',
    label: 'Shots — Estimateur contextuel SS-3B',
    producer: 'SS_RCS_CONTEXTUAL',
    jsonPath: 'family_primitives.SHOTS.orientations.{SIDE}.unified.contextual_estimator',
    unit: 'shots/match',
    scope: 'TEAM_VS_OPPONENT',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'SHOTS.b1_lambda': {
    id: 'SHOTS.b1_lambda',
    family: 'SHOTS',
    kind: 'b1_lambda',
    label: 'Shots — Lambda natif Team B1',
    producer: 'V9_TEAM_B1',
    jsonPath: 'statistical_model_diagnostic.families.SHOTS.{SIDE}.lambda_and_compression_md1.lambda_published_team_b1',
    unit: 'lambda (shots/match)',
    scope: 'TEAM',
    horizon: 'PRE_MATCH_NATIVE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },

  // --- SOT (Strict separation: direct counts vs precision ratios!) ---
  'SOT.own_production': {
    id: 'SOT.own_production',
    family: 'SOT',
    kind: 'own_production',
    label: 'SOT — Production propre directe (MD-3)',
    producer: 'SS_RCS_MD3_DIRECT',
    jsonPath: 'family_primitives.SOT.orientations.{SIDE}.arms.volume_carried_sot_md3.own_direct_mean_sot',
    unit: 'sot/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'direct_reference_mean_sot',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'SOT.opponent_concessions': {
    id: 'SOT.opponent_concessions',
    family: 'SOT',
    kind: 'opponent_concessions',
    label: 'SOT — Concessions adverses directes (MD-3)',
    producer: 'SS_RCS_MD3_DIRECT',
    jsonPath: 'family_primitives.SOT.orientations.{SIDE}.arms.volume_carried_sot_md3.adverse_direct_conceded_mean_sot',
    unit: 'sot/match',
    scope: 'OPPONENT_MIRROR',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'direct_reference_mean_sot',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF',
    estimatorCompatibility: ['opponent_concessions', 'contextual_estimator'],
    availableInJ2: true,
    scientificGuard: 'Strict direct SOT count from volume_carried_sot_md3; never unified.opponent_concessions (precision ratio).'
  },
  'SOT.contextual_estimator': {
    id: 'SOT.contextual_estimator',
    family: 'SOT',
    kind: 'contextual_estimator',
    label: 'SOT — Volume-Carried Coupled SOT (MD-3)',
    producer: 'SS_RCS_MD3_COUPLED',
    jsonPath: 'family_primitives.SOT.orientations.{SIDE}.unified.coupled_expected_sot',
    unit: 'sot/match',
    scope: 'TEAM_VS_OPPONENT',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'common_reference_sot (SS-3B shots * SS-3A C0 precision)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'SOT.b1_lambda': {
    id: 'SOT.b1_lambda',
    family: 'SOT',
    kind: 'b1_lambda',
    label: 'SOT — Lambda natif Team B1',
    producer: 'V9_TEAM_B1',
    jsonPath: 'statistical_model_diagnostic.families.SOT.{SIDE}.lambda_and_compression_md1.lambda_published_team_b1',
    unit: 'lambda (sot/match)',
    scope: 'TEAM',
    horizon: 'PRE_MATCH_NATIVE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'SOT.precision_c1': {
    id: 'SOT.precision_c1',
    family: 'SOT',
    kind: 'precision_ratio',
    label: 'SOT — Précision conditionnelle C1 (ratio SOT/Shots)',
    producer: 'SS_3A_PRECISION',
    jsonPath: 'family_primitives.SOT.orientations.{SIDE}.arms.C1_precision',
    unit: 'ratio [0,1]',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'C0_precision (venue precision anchor)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'NATIVE_BOUNDED_0_1',
    estimatorCompatibility: ['precision_ratio'],
    availableInJ2: true
  },
  'SOT.opponent_conceded_precision': {
    id: 'SOT.opponent_conceded_precision',
    family: 'SOT',
    kind: 'precision_ratio',
    label: 'SOT — Précision adverse concédée (ratio, NON compteur)',
    producer: 'SS_3A_PRECISION',
    jsonPath: 'family_primitives.SOT.orientations.{SIDE}.unified.opponent_concessions',
    unit: 'ratio [0,1]',
    scope: 'OPPONENT_MIRROR',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'C0_precision',
    orientation: METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY,
    normalizationType: 'NATIVE_BOUNDED_0_1',
    estimatorCompatibility: ['precision_ratio'],
    availableInJ2: true,
    scientificGuard: 'Ratio de précision SOT/Shots concédé par l’adversaire — ne jamais interpréter comme un compteur de tirs cadrés.'
  },

  // --- CORNERS ---
  'CORNERS.own_production': {
    id: 'CORNERS.own_production',
    family: 'CORNERS',
    kind: 'own_production',
    label: 'Corners — Production propre',
    producer: 'SS_3C_SERIES',
    jsonPath: 'family_primitives.CORNERS.orientations.{SIDE}.unified.own_production',
    unit: 'corners/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference (Series venue median)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'CORNERS.opponent_concessions': {
    id: 'CORNERS.opponent_concessions',
    family: 'CORNERS',
    kind: 'opponent_concessions',
    label: 'Corners — Concessions adverses (opportunité)',
    producer: 'SS_3C_SERIES',
    jsonPath: 'family_primitives.CORNERS.orientations.{SIDE}.unified.opponent_concessions',
    unit: 'corners/match',
    scope: 'OPPONENT_MIRROR',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['opponent_concessions', 'contextual_estimator'],
    availableInJ2: true
  },
  'CORNERS.contextual_estimator': {
    id: 'CORNERS.contextual_estimator',
    family: 'CORNERS',
    kind: 'contextual_estimator',
    label: 'Corners — Estimateur contextuel SS-3C',
    producer: 'SS_RCS_CONTEXTUAL',
    jsonPath: 'family_primitives.CORNERS.orientations.{SIDE}.unified.contextual_estimator',
    unit: 'corners/match',
    scope: 'TEAM_VS_OPPONENT',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'CORNERS.b1_lambda': {
    id: 'CORNERS.b1_lambda',
    family: 'CORNERS',
    kind: 'b1_lambda',
    label: 'Corners — Lambda natif Team B1',
    producer: 'V9_TEAM_B1',
    jsonPath: 'statistical_model_diagnostic.families.CORNERS.{SIDE}.lambda_and_compression_md1.lambda_published_team_b1',
    unit: 'lambda (corners/match)',
    scope: 'TEAM',
    horizon: 'PRE_MATCH_NATIVE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },

  // --- THROWS (strictly CONTEXT_DEPENDENT in Performance Superiority; comparable in Volume Dominance!) ---
  'THROWS.own_production': {
    id: 'THROWS.own_production',
    family: 'THROWS',
    kind: 'own_production',
    label: 'Throws — Production propre (Walsh)',
    producer: 'SS_3D_SERIES',
    jsonPath: 'family_primitives.THROWS.orientations.{SIDE}.unified.own_production',
    unit: 'throws/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true,
    scientificGuard: 'Un volume élevé de touches est contextuel (style/fragmentation), non une meilleure qualité footballistique.'
  },
  'THROWS.opponent_concessions': {
    id: 'THROWS.opponent_concessions',
    family: 'THROWS',
    kind: 'opponent_concessions',
    label: 'Throws — Concessions adverses (miroir contextuel)',
    producer: 'SS_3D_SERIES',
    jsonPath: 'family_primitives.THROWS.orientations.{SIDE}.unified.opponent_concessions',
    unit: 'throws/match',
    scope: 'OPPONENT_MIRROR',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['opponent_concessions', 'contextual_estimator'],
    availableInJ2: true
  },
  'THROWS.contextual_estimator': {
    id: 'THROWS.contextual_estimator',
    family: 'THROWS',
    kind: 'contextual_estimator',
    label: 'Throws — Estimateur contextuel SS-3D',
    producer: 'SS_RCS_CONTEXTUAL',
    jsonPath: 'family_primitives.THROWS.orientations.{SIDE}.unified.contextual_estimator',
    unit: 'throws/match',
    scope: 'TEAM_VS_OPPONENT',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'RATIO_TO_REF_OR_EMPIRICAL_RANK',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  'THROWS.b1_lambda': {
    id: 'THROWS.b1_lambda',
    family: 'THROWS',
    kind: 'b1_lambda',
    label: 'Throws — Lambda natif Team B1',
    producer: 'V9_TEAM_B1',
    jsonPath: 'statistical_model_diagnostic.families.THROWS.{SIDE}.lambda_and_compression_md1.lambda_published_team_b1',
    unit: 'lambda (throws/match)',
    scope: 'TEAM',
    horizon: 'PRE_MATCH_NATIVE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['own_production', 'b1_lambda', 'contextual_estimator'],
    availableInJ2: true
  },
  // --- J3 Defensive Own-Concessions & Pre-Compression & L5 WMA Registry Entries ---
  'SHOTS.own_concessions': {
    id: 'SHOTS.own_concessions',
    family: 'SHOTS',
    kind: 'own_concessions',
    label: 'Shots — Concessions propres (défense subie)',
    producer: 'SS_RCS_SERIES',
    jsonPath: 'family_primitives.SHOTS.orientations.{OPPOSITE_SIDE}.unified.opponent_concessions',
    unit: 'shots/match',
    scope: 'TEAM_DEFENSE',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference (mirror defender venue)',
    orientation: METRIC_ORIENTATIONS.LOWER_IS_BETTER,
    normalizationType: 'NATIVE_RATIO_TO_REF',
    estimatorCompatibility: ['own_concessions'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Attribué strictement à l’équipe qui subit les tirs (orientation LOWER_IS_BETTER, sans transformation 2 - r).'
  },
  'SOT.own_concessions': {
    id: 'SOT.own_concessions',
    family: 'SOT',
    kind: 'own_concessions',
    label: 'SOT — Concessions propres directes (MD-3)',
    producer: 'SS_RCS_MD3_DIRECT',
    jsonPath: 'family_primitives.SOT.orientations.{OPPOSITE_SIDE}.arms.volume_carried_sot_md3.adverse_direct_conceded_mean_sot',
    unit: 'sot/match',
    scope: 'TEAM_DEFENSE',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'direct_reference_mean_sot',
    orientation: METRIC_ORIENTATIONS.LOWER_IS_BETTER,
    normalizationType: 'NATIVE_RATIO_TO_REF',
    estimatorCompatibility: ['own_concessions'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Compteur direct MD-3 attribué à l’équipe qui subit les tirs cadrés (LOWER_IS_BETTER).'
  },
  'CORNERS.own_concessions': {
    id: 'CORNERS.own_concessions',
    family: 'CORNERS',
    kind: 'own_concessions',
    label: 'Corners — Concessions propres (défense subie)',
    producer: 'SS_3C_SERIES',
    jsonPath: 'family_primitives.CORNERS.orientations.{OPPOSITE_SIDE}.unified.opponent_concessions',
    unit: 'corners/match',
    scope: 'TEAM_DEFENSE',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference (mirror defender venue)',
    orientation: METRIC_ORIENTATIONS.LOWER_IS_BETTER,
    normalizationType: 'NATIVE_RATIO_TO_REF',
    estimatorCompatibility: ['own_concessions'],
    availableInJ2: false,
    availableInJ3: true
  },
  'THROWS.own_concessions': {
    id: 'THROWS.own_concessions',
    family: 'THROWS',
    kind: 'own_concessions',
    label: 'Throws — Concessions propres (contextuel)',
    producer: 'SS_3D_SERIES',
    jsonPath: 'family_primitives.THROWS.orientations.{OPPOSITE_SIDE}.unified.opponent_concessions',
    unit: 'throws/match',
    scope: 'TEAM_DEFENSE',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'venue_reference (mirror defender venue)',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'NATIVE_RATIO_TO_REF',
    estimatorCompatibility: ['own_concessions'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Les touches concédées restent contextuelles (non orientées en Performance Superiority).'
  },
  'SHOTS.l5_wma': {
    id: 'SHOTS.l5_wma',
    family: 'SHOTS',
    kind: 'l5_wma',
    label: 'Shots — Forme récente L5 WMA (Ligue)',
    producer: 'FE_TACTICAL_GOLD_L5',
    jsonPath: 'statistical_model_diagnostic.families.SHOTS.{SIDE}.source_production.recent_l5_production.wma_league_l5',
    unit: 'shots/match',
    scope: 'TEAM',
    horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['l5_wma', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true
  },
  'SOT.l5_wma': {
    id: 'SOT.l5_wma',
    family: 'SOT',
    kind: 'l5_wma',
    label: 'SOT — Forme récente L5 WMA (Ligue)',
    producer: 'FE_TACTICAL_GOLD_L5',
    jsonPath: 'statistical_model_diagnostic.families.SOT.{SIDE}.source_production.recent_l5_production.wma_league_l5',
    unit: 'sot/match',
    scope: 'TEAM',
    horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['l5_wma', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true
  },
  'CORNERS.l5_wma': {
    id: 'CORNERS.l5_wma',
    family: 'CORNERS',
    kind: 'l5_wma',
    label: 'Corners — Forme récente L5 WMA (Ligue)',
    producer: 'FE_TACTICAL_GOLD_L5',
    jsonPath: 'statistical_model_diagnostic.families.CORNERS.{SIDE}.source_production.recent_l5_production.wma_league_l5',
    unit: 'corners/match',
    scope: 'TEAM',
    horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['l5_wma', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true
  },
  'THROWS.l5_wma': {
    id: 'THROWS.l5_wma',
    family: 'THROWS',
    kind: 'l5_wma',
    label: 'Throws — Forme récente L5 WMA (Ligue)',
    producer: 'FE_TACTICAL_GOLD_L5',
    jsonPath: 'statistical_model_diagnostic.families.THROWS.{SIDE}.source_production.recent_l5_production.wma_league_l5',
    unit: 'throws/match',
    scope: 'TEAM',
    horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['l5_wma', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true
  },
  'SHOTS.pre_compression_raw': {
    id: 'SHOTS.pre_compression_raw',
    family: 'SHOTS',
    kind: 'pre_compression_raw',
    label: 'Shots — Moyenne source pré-compression (MD-1)',
    producer: 'FE_TACTICAL_GOLD_PRE_B1',
    jsonPath: 'statistical_model_diagnostic.families.SHOTS.{SIDE}.lambda_and_compression_md1.counterfactual_pre_compression.raw_source_mean_intensity',
    unit: 'shots/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['pre_compression_raw', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Intensité contrefactuelle diagnostique pré-compression ; NON une prédiction validée.'
  },
  'SOT.pre_compression_raw': {
    id: 'SOT.pre_compression_raw',
    family: 'SOT',
    kind: 'pre_compression_raw',
    label: 'SOT — Moyenne source pré-compression (MD-1)',
    producer: 'FE_TACTICAL_GOLD_PRE_B1',
    jsonPath: 'statistical_model_diagnostic.families.SOT.{SIDE}.lambda_and_compression_md1.counterfactual_pre_compression.raw_source_mean_intensity',
    unit: 'sot/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['pre_compression_raw', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Intensité contrefactuelle diagnostique pré-compression ; NON une prédiction validée.'
  },
  'CORNERS.pre_compression_raw': {
    id: 'CORNERS.pre_compression_raw',
    family: 'CORNERS',
    kind: 'pre_compression_raw',
    label: 'Corners — Moyenne source pré-compression (MD-1)',
    producer: 'FE_TACTICAL_GOLD_PRE_B1',
    jsonPath: 'statistical_model_diagnostic.families.CORNERS.{SIDE}.lambda_and_compression_md1.counterfactual_pre_compression.raw_source_mean_intensity',
    unit: 'corners/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['pre_compression_raw', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Intensité contrefactuelle diagnostique pré-compression ; NON une prédiction validée.'
  },
  'THROWS.pre_compression_raw': {
    id: 'THROWS.pre_compression_raw',
    family: 'THROWS',
    kind: 'pre_compression_raw',
    label: 'Throws — Moyenne source pré-compression (MD-1)',
    producer: 'FE_TACTICAL_GOLD_PRE_B1',
    jsonPath: 'statistical_model_diagnostic.families.THROWS.{SIDE}.lambda_and_compression_md1.counterfactual_pre_compression.raw_source_mean_intensity',
    unit: 'throws/match',
    scope: 'TEAM',
    horizon: 'CURRENT_SEASON_VENUE',
    referencePopulation: 'league_mean_anchor (FE Tactical Gold)',
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    normalizationType: 'RATIO_TO_ANCHOR',
    estimatorCompatibility: ['pre_compression_raw', 'b1_lambda'],
    availableInJ2: false,
    availableInJ3: true,
    scientificGuard: 'Intensité contrefactuelle diagnostique pré-compression ; NON une prédiction validée.'
  }
});

export function getMetricMeta(family, metricKind) {
  return METRIC_SEMANTIC_REGISTRY[`${family}.${metricKind}`] || null;
}

/**
 * Pure extractor for one (family, metricKind) on a detailed SS-3G match.
 * Enforces strict SOT separation (direct counts from volume_carried_sot_md3 vs precision ratios).
 * Never coerces missing values to 0.
 */
export function extractMatchFamilyMetricPair(ss3gMatch, family, metricKind = 'contextual_estimator') {
  const meta = getMetricMeta(family, metricKind);
  if (!ss3gMatch || !meta || !SS3G_FAMILIES.includes(family)) {
    return {
      available: false,
      family,
      metricKind,
      meta,
      homeValue: null,
      awayValue: null,
      homeRef: null,
      awayRef: null,
      globalValue: null,
      globalNativeLambda: null,
      globalRef: null,
      homeShare: null,
      awayShare: null,
      delta: null,
      relativeAsymmetry: null,
      diagnosticAlerts: [],
      hasContradiction: false,
      contradictionReasons: []
    };
  }

  const fp = ss3gMatch.family_primitives?.[family] || null;
  const diagFam = ss3gMatch.statistical_model_diagnostic?.families?.[family] || null;
  const qv = ss3gMatch.analyst_quick_view || {};

  const readSide = side => {
    const ori = fp?.orientations?.[side] || null;
    const u = ori?.unified || null;
    const dSide = diagFam?.[side] || null;

    if (metricKind === 'b1_lambda') {
      const val = dSide?.lambda_and_compression_md1?.lambda_published_team_b1;
      const ref = dSide?.anchors_and_standardization?.league_mean_anchor;
      return {
        value: isFiniteNum(val) ? val : null,
        ref: isFiniteNum(ref) ? ref : null,
        rank: null
      };
    }

    if (metricKind === 'pre_compression_raw') {
      const val = dSide?.lambda_and_compression_md1?.counterfactual_pre_compression?.raw_source_mean_intensity;
      const ref = dSide?.anchors_and_standardization?.league_mean_anchor;
      return {
        value: isFiniteNum(val) ? val : null,
        ref: isFiniteNum(ref) ? ref : null,
        rank: null
      };
    }

    if (metricKind === 'l5_wma') {
      const val = dSide?.source_production?.recent_l5_production?.wma_league_l5;
      const ref = dSide?.anchors_and_standardization?.league_mean_anchor;
      return {
        value: isFiniteNum(val) ? val : null,
        ref: isFiniteNum(ref) ? ref : null,
        rank: null
      };
    }

    if (metricKind === 'own_concessions') {
      // STRICT DEFENSIVE ATTRIBUTION:
      // HOME's own concessions = what AWAY attacks against HOME = orientations.AWAY mirror opponent_concessions!
      // AWAY's own concessions = what HOME attacks against AWAY = orientations.HOME mirror opponent_concessions!
      const oppositeSide = side === 'HOME' ? 'AWAY' : 'HOME';
      const oppOri = fp?.orientations?.[oppositeSide] || null;
      const oppU = oppOri?.unified || null;
      if (family === 'SOT') {
        const md3 = oppOri?.arms?.volume_carried_sot_md3 || null;
        return {
          value: isFiniteNum(md3?.adverse_direct_conceded_mean_sot) ? md3.adverse_direct_conceded_mean_sot : null,
          ref: isFiniteNum(md3?.direct_reference_mean_sot) ? md3.direct_reference_mean_sot : null,
          rank: null
        };
      }
      return {
        value: isFiniteNum(oppU?.opponent_concessions) ? oppU.opponent_concessions : null,
        ref: isFiniteNum(oppU?.venue_reference) ? oppU.venue_reference : null,
        rank: isFiniteNum(oppU?.concession_empirical_rank) ? oppU.concession_empirical_rank : null
      };
    }

    if (family === 'SOT') {
      const md3 = ori?.arms?.volume_carried_sot_md3 || null;
      if (metricKind === 'own_production') {
        return {
          value: isFiniteNum(md3?.own_direct_mean_sot) ? md3.own_direct_mean_sot : null,
          ref: isFiniteNum(md3?.direct_reference_mean_sot) ? md3.direct_reference_mean_sot : null,
          rank: null
        };
      }
      if (metricKind === 'opponent_concessions') {
        // Strictly direct SOT count conceded, NEVER unified.opponent_concessions (precision ratio)!
        return {
          value: isFiniteNum(md3?.adverse_direct_conceded_mean_sot) ? md3.adverse_direct_conceded_mean_sot : null,
          ref: isFiniteNum(md3?.direct_reference_mean_sot) ? md3.direct_reference_mean_sot : null,
          rank: null
        };
      }
      if (metricKind === 'contextual_estimator') {
        return {
          value: isFiniteNum(u?.coupled_expected_sot) ? u.coupled_expected_sot : null,
          ref: isFiniteNum(md3?.common_reference_sot) ? md3.common_reference_sot : null,
          rank: isFiniteNum(u?.empirical_rank) ? u.empirical_rank : null
        };
      }
    }

    if (metricKind === 'own_production') {
      return {
        value: isFiniteNum(u?.own_production) ? u.own_production : null,
        ref: isFiniteNum(u?.venue_reference) ? u.venue_reference : null,
        rank: isFiniteNum(u?.own_empirical_rank) ? u.own_empirical_rank : null
      };
    }
    if (metricKind === 'opponent_concessions') {
      return {
        value: isFiniteNum(u?.opponent_concessions) ? u.opponent_concessions : null,
        ref: isFiniteNum(u?.venue_reference) ? u.venue_reference : null,
        rank: isFiniteNum(u?.concession_empirical_rank) ? u.concession_empirical_rank : null
      };
    }
    // contextual_estimator (SHOTS, CORNERS, THROWS)
    return {
      value: isFiniteNum(u?.contextual_estimator) ? u.contextual_estimator : null,
      ref: isFiniteNum(u?.venue_reference) ? u.venue_reference : null,
      rank: isFiniteNum(u?.empirical_rank) ? u.empirical_rank : null
    };
  };

  const home = readSide('HOME');
  const away = readSide('AWAY');
  const glob = fp?.GLOBAL || null;
  const mirror = qv?.mirror_by_family?.[family] || null;

  const globalContextual = isFiniteNum(mirror?.GLOBAL_contextual) ? mirror.GLOBAL_contextual : null;
  const globalNativeLambda = isFiniteNum(mirror?.GLOBAL_native_published)
    ? mirror.GLOBAL_native_published
    : isFiniteNum(glob?.native?.lambda)
      ? glob.native.lambda
      : null;
  const globalRef = isFiniteNum(glob?.reference_sum)
    ? glob.reference_sum
    : isFiniteNum(glob?.native?.reference)
      ? glob.native.reference
      : null;

  const available = home.value !== null && away.value !== null;
  const delta = available ? home.value - away.value : null;
  const denom = available ? Math.abs(home.value) + Math.abs(away.value) : 0;
  // Pure descriptive dimensionless asymmetry in [-1, +1]: (H - A) / (|H| + |A|)
  // Scale-invariant across nonnegative count families (SHOTS, SOT, CORNERS, THROWS).
  const relativeAsymmetry = available && denom > 0 ? delta / denom : available ? 0 : null;

  // Separate diagnostic alerts (MD-1 saturation is a compression warning, NOT automatically a contradiction)
  // from documented contradictions (MD-2 total cancellation, H2H vs contextual dominant side divergence).
  const diagnosticAlerts = [];
  const satAlerts = Array.isArray(qv.b1_saturation_alerts) ? qv.b1_saturation_alerts : [];
  if (satAlerts.some(tag => tag.startsWith(`${family}:`))) {
    diagnosticAlerts.push('MD1_B1_SATURATION');
  }

  const contradictionReasons = [];
  const cancelAlerts = Array.isArray(qv.total_cancellation_alerts) ? qv.total_cancellation_alerts : [];
  if (cancelAlerts.includes(family)) {
    contradictionReasons.push('MD2_TOTAL_CANCELLATION');
  }
  // Check H2H native vs contextual dominant side divergence when both exist
  const h2hFav = glob?.h2h?.favored_side || null;
  const ctxDom = glob?.dominant_contextual_side || null;
  if (h2hFav && ctxDom && (h2hFav === 'HOME' || h2hFav === 'AWAY') && (ctxDom === 'HOME' || ctxDom === 'AWAY') && h2hFav !== ctxDom) {
    contradictionReasons.push('H2H_VS_CONTEXTUAL_SIDE_DIVERGENCE');
  }

  return {
    available,
    family,
    metricKind,
    meta,
    homeValue: home.value,
    awayValue: away.value,
    homeRef: home.ref,
    awayRef: away.ref,
    homeRank: home.rank,
    awayRank: away.rank,
    globalValue: metricKind === 'b1_lambda' ? globalNativeLambda : globalContextual,
    globalNativeLambda,
    globalRef,
    globalProducer: mirror?.GLOBAL_producer || glob?.native?.stage || null,
    homeShare: isFiniteNum(glob?.home_expected_share) ? glob.home_expected_share : null,
    awayShare: isFiniteNum(glob?.away_expected_share) ? glob.away_expected_share : null,
    delta,
    relativeAsymmetry,
    diagnosticAlerts,
    hasContradiction: contradictionReasons.length > 0,
    contradictionReasons
  };
}

/**
 * Dynamic Comparative Color resolver supporting all 3 canonical modes:
 * - VOLUME_DOMINANCE: higher numerical volume wins dynamically (including THROWS).
 * - PERFORMANCE_SUPERIORITY: strictly honors HIGHER_IS_BETTER / LOWER_IS_BETTER; neutral on CONTEXT_DEPENDENT / DESCRIPTIVE_ONLY.
 * - MATCHUP_SUPPORT: surfaces documented contradictions (amber) and comparative excess over reference.
 *
 * Never assigns green statically to HOME or AWAY.
 * Never presents a visual tolerance as a scientific qualification.
 */
export function resolveDynamicComparativeState({
  homeValue,
  awayValue,
  homeRef = null,
  awayRef = null,
  orientation = METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY,
  colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
  hasContradiction = false,
  contradictionReasons = [],
  equalityEpsilon = 1e-6
} = {}) {
  if (!isFiniteNum(homeValue) || !isFiniteNum(awayValue)) {
    return {
      status: 'UNAVAILABLE',
      winner: null,
      homeTone: 'muted',
      awayTone: 'muted',
      dominantTone: 'muted',
      delta: null,
      amplitude: null,
      relativeSpread: null,
      note: 'Donnée manquante (jamais assimilée à zéro).'
    };
  }

  if (orientation === METRIC_ORIENTATIONS.NOT_COMPARABLE) {
    return {
      status: 'NOT_COMPARABLE',
      winner: null,
      homeTone: 'muted',
      awayTone: 'muted',
      dominantTone: 'muted',
      delta: null,
      amplitude: null,
      relativeSpread: null,
      note: 'Grandeurs non comparables.'
    };
  }

  const delta = homeValue - awayValue;
  const amplitude = Math.abs(delta);
  const scaleDenom = Math.abs(homeValue) + Math.abs(awayValue);
  const relativeSpread = scaleDenom > 0 ? amplitude / scaleDenom : 0;

  // Mode 3: MATCHUP_SUPPORT
  if (colorMode === COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT) {
    if (hasContradiction) {
      const winnerByVal = amplitude <= equalityEpsilon ? null : delta > 0 ? 'HOME' : 'AWAY';
      return {
        status: 'CONTRADICTION',
        winner: winnerByVal,
        homeTone: 'warning',
        awayTone: 'warning',
        dominantTone: 'warning',
        delta,
        amplitude,
        relativeSpread,
        note: `Contradiction documentée (${contradictionReasons.join(', ') || 'CONFLICT'}).`
      };
    }

    // Compare relative excess vs each side's reference when both references are valid positive numbers.
    // Strictly honor LOWER_IS_BETTER (e.g. own defensive concessions, PPDA): lower vs reference = stronger support/resistance!
    const hasRefs = isFiniteNum(homeRef) && homeRef > 0 && isFiniteNum(awayRef) && awayRef > 0;
    const hSupport = hasRefs ? (homeValue - homeRef) / homeRef : homeValue;
    const aSupport = hasRefs ? (awayValue - awayRef) / awayRef : awayValue;
    const isLowerBetter = orientation === METRIC_ORIENTATIONS.LOWER_IS_BETTER;
    const supDiff = isLowerBetter ? aSupport - hSupport : hSupport - aSupport;

    if (Math.abs(supDiff) <= equalityEpsilon) {
      return {
        status: 'EQUAL',
        winner: null,
        homeTone: 'equal',
        awayTone: 'equal',
        dominantTone: 'equal',
        delta,
        amplitude,
        relativeSpread,
        note: 'Soutien contextuel équilibré entre HOME et AWAY.'
      };
    }
    const winner = supDiff > 0 ? 'HOME' : 'AWAY';
    return {
      status: 'COMPARED',
      winner,
      homeTone: winner === 'HOME' ? 'better' : 'worse',
      awayTone: winner === 'AWAY' ? 'better' : 'worse',
      dominantTone: 'better',
      delta,
      amplitude,
      relativeSpread,
      note: isLowerBetter
        ? hasRefs
          ? `Résistance défensive relative vs référence supérieure côté ${winner} (LOWER_IS_BETTER, descriptif).`
          : `Concessions / métrique plus faibles côté ${winner} (LOWER_IS_BETTER, descriptif).`
        : hasRefs
          ? `Soutien contextuel relatif vs référence supérieur côté ${winner} (descriptif, non confirmatoire).`
          : `Soutien supérieur côté ${winner} (descriptif).`
    };
  }

  // Mode 2: PERFORMANCE_SUPERIORITY
  if (colorMode === COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY) {
    if (
      orientation !== METRIC_ORIENTATIONS.HIGHER_IS_BETTER &&
      orientation !== METRIC_ORIENTATIONS.LOWER_IS_BETTER
    ) {
      return {
        status: 'NON_ORIENTED',
        winner: null,
        homeTone: 'muted',
        awayTone: 'muted',
        dominantTone: 'muted',
        delta,
        amplitude,
        relativeSpread,
        note: `Orientation ${orientation} : aucune couleur favorable/défavorable appliquée en mode Performance Superiority.`
      };
    }
    if (amplitude <= equalityEpsilon) {
      return {
        status: 'EQUAL',
        winner: null,
        homeTone: 'equal',
        awayTone: 'equal',
        dominantTone: 'equal',
        delta: 0,
        amplitude: 0,
        relativeSpread: 0,
        note: 'Égalité numérique exacte.'
      };
    }
    const homeWins = orientation === METRIC_ORIENTATIONS.HIGHER_IS_BETTER ? delta > 0 : delta < 0;
    const winner = homeWins ? 'HOME' : 'AWAY';
    return {
      status: 'COMPARED',
      winner,
      homeTone: homeWins ? 'better' : 'worse',
      awayTone: homeWins ? 'worse' : 'better',
      dominantTone: 'better',
      delta,
      amplitude,
      relativeSpread,
      note: `Supériorité relative (${orientation}) côté ${winner} — descriptive, non assimilable à un edge.`
    };
  }

  // Mode 1: VOLUME_DOMINANCE (includes THROWS!)
  if (amplitude <= equalityEpsilon) {
    return {
      status: 'EQUAL',
      winner: null,
      homeTone: 'equal',
      awayTone: 'equal',
      dominantTone: 'equal',
      delta: 0,
      amplitude: 0,
      relativeSpread: 0,
      note: 'Volumes égaux entre HOME et AWAY.'
    };
  }
  const winner = delta > 0 ? 'HOME' : 'AWAY';
  return {
    status: 'COMPARED',
    winner,
    homeTone: winner === 'HOME' ? 'better' : 'worse',
    awayTone: winner === 'AWAY' ? 'better' : 'worse',
    dominantTone: 'better',
    delta,
    amplitude,
    relativeSpread,
    note: `Volume descriptif supérieur côté ${winner} (sans implication de qualité ni d'edge).`
  };
}
