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
