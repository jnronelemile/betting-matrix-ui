/**
 * TITANIUM WEB — CTSO Structured Intelligence Selectors & Filters (WEB-025)
 *
 * Pure read-only indexing, faithful French display labels and combinable filters
 * directly mapped to the authoritative Python contract fields
 * (`tools/diagnostics/ctso_structured_intelligence_contract.py`).
 *
 * Invariants:
 * - Zero recalculation of probabilities, lambdas, deltas, edges or analytical conclusions.
 * - Zero composite confidence score.
 * - Zero hiding, demotion or reordering based on Series confirmation status.
 * - Unannotated findings (and RESERVE matches / abstentions) remain visible by default.
 */

import { CTSO_FAMILIES, CTSO_SCOPES, CTSO_SIDES } from './ctsoIntelligenceLoader.js';
import { getTeamDisplayName } from './teamDisplayNames.js';
import { getMarketFamilyMeta } from './ticketFilters.js';

export { CTSO_FAMILIES, CTSO_SCOPES, CTSO_SIDES };

export const CTSO_FAMILY_LABELS = Object.freeze({
  CORNERS: 'Corners',
  SHOTS: 'Tirs',
  SOT: 'Cadrés',
  THROWS: 'Touches',
});

/**
 * Libellés hybrides compatibles bookmaker (1xBet) pour les titres de tickets CTSO.
 */
export const CTSO_TICKET_FAMILY_LABELS = Object.freeze({
  CORNERS: 'Corners',
  SHOTS: 'Shots',
  SOT: 'SOT',
  THROWS: 'Throw-ins',
});

/**
 * Réutilise directement les palettes officielles des tickets Singles de TITANIUM
 * (`ticketFilters.js::getMarketFamilyMeta`).
 */
export function getCtsoTicketMarketMeta(market) {
  if (market === 'H2H') {
    return getMarketFamilyMeta('Prop H2H');
  }
  if (market === 'TOTAL') {
    return getMarketFamilyMeta('Prop Totaux');
  }
  // TEAM : palette Team / Teal des tickets TITANIUM
  return getMarketFamilyMeta('Team Goals');
}

export const CTSO_SCOPE_LABELS = Object.freeze({
  COMMON: 'Commun (L1/L2)',
  H2H: 'H2H',
  TEAM_HOME: 'Team HOME',
  TEAM_AWAY: 'Team AWAY',
  TOTAL: 'Total',
});

export const CTSO_PHENOMENA_META = Object.freeze({
  rapport_de_force: { label: 'Rapport de force', group: 'structure' },
  amplitude: { label: 'Amplitude', group: 'structure' },
  alternance: { label: 'Alternance', group: 'structure' },
  interaction: { label: 'Interaction', group: 'structure' },
  production: { label: 'Production', group: 'production' },
  expansion: { label: 'Expansion', group: 'production' },
  suppression: { label: 'Suppression', group: 'production' },
  resistance: { label: 'Résistance', group: 'production' },
  compression: { label: 'Compression', group: 'production' },
  dilution: { label: 'Dilution', group: 'production' },
  compensation: { label: 'Compensation', group: 'production' },
  profondeur: { label: 'Profondeur', group: 'depth_series' },
  atteinte_lambda: { label: 'Atteinte λ', group: 'depth_series' },
  depassement_lambda: { label: 'Dépassement λ', group: 'depth_series' },
  surperformance: { label: 'Surperformance', group: 'depth_series' },
  confrontation_series: { label: 'Confrontation Series', group: 'depth_series' },
});

export const CTSO_PHENOMENA_GROUPS = Object.freeze([
  {
    id: 'structure',
    label: 'Rapport de force & structure',
    codes: ['rapport_de_force', 'amplitude', 'alternance', 'interaction'],
  },
  {
    id: 'production',
    label: 'Dynamique de production',
    codes: ['production', 'expansion', 'suppression', 'resistance', 'compression', 'dilution', 'compensation'],
  },
  {
    id: 'depth_series',
    label: 'Profondeur, Lambda & Series',
    codes: ['profondeur', 'atteinte_lambda', 'depassement_lambda', 'surperformance', 'confrontation_series'],
  },
]);

export const CTSO_QUALIFICATIONS_META = Object.freeze({
  dominance_native: { label: 'Dominance native', group: 'dominance', tone: 'neutral' },
  dominance_corroboree: { label: 'Dominance corroborée', group: 'dominance', tone: 'emerald' },
  dominance_fragilisee: { label: 'Dominance fragilisée', group: 'dominance', tone: 'amber' },
  dominance_contredite: { label: 'Dominance contredite', group: 'dominance', tone: 'indigo' },
  dominance: { label: 'Dominance', group: 'dominance', tone: 'neutral' },
  equilibre: { label: 'Équilibre', group: 'structure', tone: 'sky' },
  convergence: { label: 'Convergence', group: 'structure', tone: 'emerald' },
  resistance: { label: 'Résistance', group: 'structure', tone: 'amber' },
  contradiction: { label: 'Contradiction', group: 'structure', tone: 'indigo' },
  interaction: { label: 'Interaction', group: 'structure', tone: 'sky' },
  condition: { label: 'Condition', group: 'structure', tone: 'amber' },
  limite: { label: 'Limite', group: 'structure', tone: 'neutral' },
  confirmation: { label: 'Confirmation', group: 'structure', tone: 'emerald' },
});

export const CTSO_RELATIONS_META = Object.freeze({
  alternative: 'Alternative',
  equivalence: 'Équivalence',
  interaction: 'Interaction',
  condition: 'Condition',
  contradiction: 'Contradiction',
  compensation: 'Compensation',
});

export const CTSO_SERIES_CHANGE_META = Object.freeze({
  'renforcé': { label: 'Renforcé', tone: 'emerald' },
  maintenu: { label: 'Maintenu', tone: 'neutral' },
  'nuancé': { label: 'Nuancé', tone: 'amber' },
  'révisé': { label: 'Révisé', tone: 'indigo' },
  confrontation_indisponible: { label: 'Confrontation indisponible', tone: 'muted' },
});

export const CTSO_SERIES_STATUS_META = Object.freeze({
  QUALIFIED: {
    label: 'QUALIFIED',
    description: 'Qualification de la preuve événementielle sur l’expression exacte (ne signifie pas une confirmation directionnelle).',
  },
  AVAILABLE: {
    label: 'AVAILABLE',
    description: 'Preuve historique disponible sur le périmètre.',
  },
  PARTIAL: {
    label: 'PARTIAL',
    description: 'Couverture historique partielle sur le périmètre.',
  },
  INSUFFICIENT: {
    label: 'INSUFFICIENT',
    description: 'Observations historiques insuffisantes pour conclure (aucun déclassement automatique).',
  },
});

export const CTSO_DEPTH_BUCKETS = Object.freeze([
  { id: 'ALL', label: 'Toutes profondeurs λ' },
  { id: 'LAMBDA_ATTAINMENT', label: 'Atteinte λ (native)' },
  { id: 'LAMBDA_EXCESS', label: 'Dépassement λ (+1/+2/+3)' },
]);

export const CTSO_MARKET_OPTIONS = Object.freeze([
  { id: 'ALL', label: 'Tous marchés' },
  { id: 'H2H', label: 'Duel H2H' },
  { id: 'TEAM', label: 'Équipe (Team)' },
  { id: 'TOTAL', label: 'Total match' },
  { id: 'COMMON', label: 'Global (Match / Famille)' },
]);

export const CTSO_DIRECTION_OPTIONS = Object.freeze([
  { id: 'ALL', label: 'Toutes orientations' },
  { id: 'V1', label: 'V1 · Domicile' },
  { id: 'V2', label: 'V2 · Extérieur' },
  { id: '1X', label: '1X · Domicile ou Nul' },
  { id: 'X2', label: 'X2 · Extérieur ou Nul' },
  { id: 'OVER', label: 'Over · Plus de' },
  { id: 'UNDER', label: 'Under · Moins de' },
]);

export const CTSO_MIN_PROB_OPTIONS = Object.freeze([
  { id: 'ALL', label: 'Toutes probas' },
  { id: '0.55', label: '≥ 55 % (hors H2H)' },
  { id: '0.60', label: '≥ 60 % (hors H2H)' },
  { id: '0.65', label: '≥ 65 % (hors H2H)' },
]);

export const CTSO_UNIT_OPTIONS = Object.freeze([
  { id: 'ALL', label: 'Tous niveaux' },
  { id: 'l1', label: 'Match · L1' },
  { id: 'l2', label: 'Famille · L2' },
  { id: 'l3', label: 'Initial · L3' },
  { id: 'l4', label: 'Final · L4' },
]);

export const CTSO_STANCE_FILTER_OPTIONS = Object.freeze([
  { id: 'ALL', label: 'Toutes dispositions' },
  { id: 'retained', label: 'Retenues' },
  { id: 'alternative', label: 'Alternatives' },
  { id: 'abstention', label: 'Abstentions' },
]);

export const CTSO_ACTION_LABELS = Object.freeze({
  poursuivre: 'Poursuivre',
  cibler: 'Cibler',
  conclure: 'Conclure',
  'différer': 'Différer',
  interrompre: 'Interrompre',
  suspendre: 'Suspendre',
});

export const CTSO_INITIAL_FILTERS = Object.freeze({
  search: '',
  league: 'ALL',
  family: 'ALL',
  market: 'ALL',        // ALL | H2H | TEAM | TOTAL | COMMON
  direction: 'ALL',     // ALL | V1 | V2 | OVER | UNDER
  scope: 'ALL',         // conservé pour compatibilité tests / ciblage fin
  side: 'ALL',
  unit: 'ALL',          // ALL | l1 | l2 | l3 | l4 (Par Connaissances)
  stance: 'ALL',        // ALL | retained | alternative | abstention (Par Connaissances)
  minNativeProb: 'ALL', // ALL | '0.55' | '0.60' | '0.65' (Sélections, hors H2H binaire)
  selectionStatus: 'ALL',
  expertiseScope: 'ALL', // ALL | EXPERTISED_ONLY | WITHOUT_EXPERTISE
  phenomenon: 'ALL',
  qualification: 'ALL',
  relation: 'ALL',
  depthBucket: 'ALL',
  seriesChange: 'ALL',
  seriesStatus: 'ALL',
  onlyWithContradictions: false,
});

export function sanitizeFiltersForLens(filters, lens = 'selections') {
  const f = { ...CTSO_INITIAL_FILTERS, ...(filters || {}) };
  if (lens === 'selections') {
    return {
      ...f,
      family: f.family === 'MATCH' ? 'ALL' : f.family,
      market: f.market === 'COMMON' ? 'ALL' : f.market,
      unit: 'ALL',
      stance: 'ALL',
      expertiseScope: 'ALL',
      selectionStatus: 'ALL',
      scope: f.scope === 'COMMON' ? 'ALL' : f.scope,
      relation: 'ALL',
      seriesStatus: 'ALL',
    };
  }
  if (lens === 'matches') {
    return {
      ...f,
      league: 'ALL',
      unit: 'ALL',
      stance: 'ALL',
      minNativeProb: 'ALL',
    };
  }
  return {
    ...f,
    minNativeProb: 'ALL',
  };
}

export function countActiveAdvancedFilters(filters, lens = 'selections') {
  if (!filters) return 0;
  const f = sanitizeFiltersForLens(filters, lens);
  let count = 0;
  if (lens === 'selections') {
    if (f.minNativeProb && f.minNativeProb !== 'ALL') count += 1;
    if (f.depthBucket && f.depthBucket !== 'ALL') count += 1;
    if (f.phenomenon && f.phenomenon !== 'ALL') count += 1;
    if (f.qualification && f.qualification !== 'ALL') count += 1;
    if (f.seriesChange && f.seriesChange !== 'ALL') count += 1;
    if (f.onlyWithContradictions) count += 1;
    return count;
  }
  if (lens === 'knowledge') {
    if (f.direction && f.direction !== 'ALL') count += 1;
    if (f.stance && f.stance !== 'ALL') count += 1;
    if (f.phenomenon && f.phenomenon !== 'ALL') count += 1;
    if (f.qualification && f.qualification !== 'ALL') count += 1;
    if (f.relation && f.relation !== 'ALL') count += 1;
    if (f.depthBucket && f.depthBucket !== 'ALL') count += 1;
    if (f.seriesChange && f.seriesChange !== 'ALL') count += 1;
    if (f.seriesStatus && f.seriesStatus !== 'ALL') count += 1;
    if (f.selectionStatus && f.selectionStatus !== 'ALL') count += 1;
    if (f.onlyWithContradictions) count += 1;
    return count;
  }
  // matches
  if (f.phenomenon && f.phenomenon !== 'ALL') count += 1;
  if (f.qualification && f.qualification !== 'ALL') count += 1;
  if (f.relation && f.relation !== 'ALL') count += 1;
  if (f.depthBucket && f.depthBucket !== 'ALL') count += 1;
  if (f.seriesChange && f.seriesChange !== 'ALL') count += 1;
  if (f.selectionStatus && f.selectionStatus !== 'ALL') count += 1;
  if (f.onlyWithContradictions) count += 1;
  return count;
}

/**
 * Retourne la liste structurée des filtres actifs pour affichage en pilules
 * avec suppression individuelle (`resetPatch`). Source unique de `describeActiveFilters`.
 */
export function describeActiveFilterEntries(filters, lens = 'selections') {
  const f = sanitizeFiltersForLens(filters, lens);
  const entries = [];
  if (f.search?.trim()) {
    entries.push({ key: 'search', label: `« ${f.search.trim()} »`, resetPatch: { search: '' } });
  }
  if (f.league !== 'ALL') {
    entries.push({ key: 'league', label: f.league, resetPatch: { league: 'ALL' } });
  }
  if (f.family !== 'ALL') {
    entries.push({
      key: 'family',
      label: f.family === 'MATCH' ? 'Match global' : (CTSO_FAMILY_LABELS[f.family] || f.family),
      resetPatch: { family: 'ALL' },
    });
  }
  if (f.unit !== 'ALL') {
    entries.push({
      key: 'unit',
      label: CTSO_UNIT_OPTIONS.find(o => o.id === f.unit)?.label || f.unit.toUpperCase(),
      resetPatch: { unit: 'ALL' },
    });
  }
  if (f.market !== 'ALL') {
    entries.push({
      key: 'market',
      label: CTSO_MARKET_OPTIONS.find(o => o.id === f.market)?.label || f.market,
      resetPatch: { market: 'ALL' },
    });
  }
  if (f.direction !== 'ALL') {
    entries.push({
      key: 'direction',
      label: CTSO_DIRECTION_OPTIONS.find(o => o.id === f.direction)?.label || f.direction,
      resetPatch: { direction: 'ALL' },
    });
  }
  if (f.stance !== 'ALL') {
    entries.push({
      key: 'stance',
      label: CTSO_STANCE_FILTER_OPTIONS.find(o => o.id === f.stance)?.label || f.stance,
      resetPatch: { stance: 'ALL' },
    });
  }
  if (f.minNativeProb !== 'ALL') {
    const pctNum = Math.round(Number(f.minNativeProb) * 100);
    const presetLabel = CTSO_MIN_PROB_OPTIONS.find(o => o.id === f.minNativeProb)?.label;
    entries.push({
      key: 'minNativeProb',
      label: presetLabel || (Number.isFinite(pctNum) ? `≥ ${pctNum} % (hors H2H)` : `≥ ${f.minNativeProb}`),
      resetPatch: { minNativeProb: 'ALL' },
    });
  }
  if (f.depthBucket !== 'ALL') {
    entries.push({
      key: 'depthBucket',
      label: CTSO_DEPTH_BUCKETS.find(o => o.id === f.depthBucket)?.label || f.depthBucket,
      resetPatch: { depthBucket: 'ALL' },
    });
  }
  if (f.phenomenon !== 'ALL') {
    entries.push({
      key: 'phenomenon',
      label: CTSO_PHENOMENA_META[f.phenomenon]?.label || f.phenomenon,
      resetPatch: { phenomenon: 'ALL' },
    });
  }
  if (f.qualification !== 'ALL') {
    entries.push({
      key: 'qualification',
      label: CTSO_QUALIFICATIONS_META[f.qualification]?.label || f.qualification,
      resetPatch: { qualification: 'ALL' },
    });
  }
  if (f.relation !== 'ALL') {
    entries.push({
      key: 'relation',
      label: CTSO_RELATIONS_META[f.relation] || f.relation,
      resetPatch: { relation: 'ALL' },
    });
  }
  if (f.seriesChange !== 'ALL') {
    entries.push({
      key: 'seriesChange',
      label: `Series : ${CTSO_SERIES_CHANGE_META[f.seriesChange]?.label || f.seriesChange}`,
      resetPatch: { seriesChange: 'ALL' },
    });
  }
  if (f.seriesStatus !== 'ALL') {
    entries.push({
      key: 'seriesStatus',
      label: `Preuve : ${f.seriesStatus}`,
      resetPatch: { seriesStatus: 'ALL' },
    });
  }
  if (f.selectionStatus !== 'ALL') {
    entries.push({
      key: 'selectionStatus',
      label: f.selectionStatus === 'PRIORITY' ? 'Prioritaires' : 'Réserve',
      resetPatch: { selectionStatus: 'ALL' },
    });
  }
  if (f.scope !== 'ALL') {
    entries.push({
      key: 'scope',
      label: CTSO_SCOPE_LABELS[f.scope] || f.scope,
      resetPatch: { scope: 'ALL' },
    });
  }
  if (f.side !== 'ALL') {
    entries.push({ key: 'side', label: f.side, resetPatch: { side: 'ALL' } });
  }
  if (f.onlyWithContradictions) {
    entries.push({
      key: 'onlyWithContradictions',
      label: 'Avec contradictions',
      resetPatch: { onlyWithContradictions: false },
    });
  }
  return entries;
}

export function describeActiveFilters(filters, lens = 'selections') {
  return describeActiveFilterEntries(filters, lens).map(e => e.label);
}

export function hasAnyActiveFilter(filters, lens = 'selections') {
  return describeActiveFilters(filters, lens).length > 0;
}

export function formatBytesCompact(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1_000_000).toFixed(2).replace('.', ',')} Mo`;
}

export function formatNativeProb(value, decimals = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(decimals).replace('.', ',')} %`;
}

export function formatNativeNumber(value, decimals = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toFixed(decimals).replace('.', ',');
}

export function formatNativeDelta(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  if (unit === 'probability') {
    return `${sign}${(value * 100).toFixed(2).replace('.', ',')} pts`;
  }
  if (unit === 'rank' || unit === 'matches') {
    return `${sign}${Number.isInteger(value) ? value : value.toFixed(1).replace('.', ',')}`;
  }
  if (unit === 'z_score' || unit === 'native_score') {
    return `${sign}${value.toFixed(3).replace('.', ',')}`;
  }
  return `${sign}${value.toFixed(2).replace('.', ',')}`;
}

export function formatPredicateReadable(predicate) {
  if (!Array.isArray(predicate) || predicate.length < 3) return '';
  const [operand, op, threshold] = predicate;
  const opMap = { GE: '≥', GT: '>', LE: '≤', LT: '<', EQ: '=' };
  return `${operand} ${opMap[op] || op} ${threshold}`;
}

export function isCtsoDoubleChance(expression) {
  if (!expression || expression.market !== 'H2H') return false;
  return (
    expression.direction === 'MORE_OR_TIE' ||
    expression.event_id === 'h2h_1x' ||
    expression.event_id === 'h2h_x2'
  );
}

export function formatExpressionLabel(expression) {
  if (!expression) return '';
  const side = expression.side === 'HOME' ? 'HOME' : expression.side === 'AWAY' ? 'AWAY' : 'GLOBAL';
  if (expression.market === 'H2H') {
    if (isCtsoDoubleChance(expression)) {
      const code = expression.side === 'AWAY' ? 'X2' : '1X';
      return `H2H ${code} (${formatPredicateReadable(expression.predicate) || expression.direction || ''})`.trim();
    }
    return `H2H ${side} (${formatPredicateReadable(expression.predicate) || expression.direction || ''})`.trim();
  }
  if (expression.market === 'TOTAL') {
    const dir = expression.direction || '';
    const line = expression.line !== null && expression.line !== undefined ? String(expression.line).replace('.', ',') : '';
    return `Total ${dir} ${line}`.trim();
  }
  if (expression.market === 'LAMBDA') {
    const conv = expression.convention || expression.event_id || '';
    const line = expression.line !== null && expression.line !== undefined ? String(expression.line).replace('.', ',') : '';
    return `${side} ${conv} ${line ? `(${line})` : ''}`.trim();
  }
  const dir = expression.direction || '';
  const line = expression.line !== null && expression.line !== undefined ? String(expression.line).replace('.', ',') : '';
  return `${side} ${dir} ${line}`.trim();
}

export const CTSO_DISPOSITIONS = Object.freeze(['retained', 'alternative', 'abstention']);

export const CTSO_STANCE_LABELS = Object.freeze({
  retained: 'Retenue',
  alternative: 'Alternative',
  abstention: 'Abstention',
});

/**
 * Valide strictement une disposition analytique scellée CTSO V2.
 * Retourne `null` lorsque la valeur est absente ou hors contrat.
 */
export function normalizeCtsoDisposition(value) {
  if (value === 'retained' || value === 'alternative' || value === 'abstention') {
    return value;
  }
  return null;
}

/**
 * Résout la disposition scellée d'un constat L3/L4 et sa provenance,
 * sans jamais inférer de classement depuis le texte libre.
 */
export function resolveFindingDisposition(finding, receipt = null) {
  const direct = normalizeCtsoDisposition(finding?.disposition);
  if (direct) {
    return {
      disposition: direct,
      stance: direct,
      status: 'SEALED',
      unit: finding?.disposition_source?.unit || finding?.unit || null,
      resultId: finding?.disposition_source?.result_id || finding?.result_id || null,
    };
  }
  const fromReceipt = normalizeCtsoDisposition(receipt?.disposition);
  if (fromReceipt) {
    return {
      disposition: fromReceipt,
      stance: fromReceipt,
      status: 'SEALED',
      unit: receipt?.unit || finding?.unit || null,
      resultId: finding?.result_id || null,
    };
  }
  return {
    disposition: null,
    stance: null,
    status: 'ABSENT_IN_RECEIPT',
    unit: finding?.unit || null,
    resultId: finding?.result_id || null,
  };
}

/**
 * Résout la disposition autoritaire d'une expression exacte depuis les champs
 * scellés du dataset C5 (`disposition`, `disposition_provenance`, reçus L3/L4).
 * Pour les reçus historiques sans disposition explicite, retourne
 * `disposition: null` et `stance: null` sans inventer de classement.
 */
export function resolveExpressionDisposition(expr, receiptsMap = null) {
  const l3Id = expr?.l3_result_id || expr?.l3Finding?.result_id || null;
  const l4Id = expr?.l4_result_id || expr?.l4Finding?.result_id || null;
  const l3Receipt = l3Id && receiptsMap ? receiptsMap[l3Id] || null : null;
  const l4Receipt = l4Id && receiptsMap ? receiptsMap[l4Id] || null : null;
  const l3Disp =
    normalizeCtsoDisposition(expr?.disposition_provenance?.l3_disposition) ||
    normalizeCtsoDisposition(expr?.l3Finding?.disposition) ||
    normalizeCtsoDisposition(l3Receipt?.disposition);
  const l4Disp =
    normalizeCtsoDisposition(expr?.disposition_provenance?.l4_disposition) ||
    normalizeCtsoDisposition(expr?.l4Finding?.disposition) ||
    normalizeCtsoDisposition(l4Receipt?.disposition);
  const direct = normalizeCtsoDisposition(expr?.disposition);
  const effective = direct || l4Disp || (!l4Id ? l3Disp : null);
  const prov = expr?.disposition_provenance || null;

  if (effective) {
    const authUnit = prov?.authoritative_unit || (l4Disp ? 'l4' : l3Disp ? 'l3' : null);
    const authId = prov?.authoritative_result_id || (authUnit === 'l4' ? l4Id : authUnit === 'l3' ? l3Id : null);
    const changed = Boolean(
      prov?.changed_in_l4 ?? (l3Disp && l4Disp && l3Disp !== l4Disp)
    );
    const changeReason =
      prov?.change_reason || (changed ? l4Receipt?.disposition_change_reason || null : null);
    return {
      disposition: effective,
      stance: effective,
      isExplicit: true,
      provenance: {
        status: 'SEALED',
        authoritative_unit: authUnit,
        authoritative_result_id: authId,
        l3_disposition: l3Disp,
        l3_result_id: l3Id,
        l4_disposition: l4Disp,
        l4_result_id: l4Id,
        changed_in_l4: changed,
        change_reason: changeReason,
      },
    };
  }

  return {
    disposition: null,
    stance: null,
    isExplicit: false,
    provenance: {
      status: 'ABSENT_IN_RECEIPT',
      authoritative_unit: null,
      authoritative_result_id: null,
      l3_disposition: null,
      l3_result_id: l3Id,
      l4_disposition: null,
      l4_result_id: l4Id,
      changed_in_l4: false,
      change_reason: null,
    },
  };
}

/**
 * Résout strictement la disposition scellée sans aucune promotion lexicale
 * (« garder », « envisageable », « route conditionnelle », etc.).
 * Les reçus dépourvus de disposition explicite retournent `null`.
 */
export function classifyConclusionStance(input, explicitDisposition = null) {
  const fromArg = normalizeCtsoDisposition(explicitDisposition);
  if (fromArg) return fromArg;
  if (input && typeof input === 'object') {
    const direct = normalizeCtsoDisposition(input.disposition);
    if (direct) return direct;
    const fromL4 = normalizeCtsoDisposition(input.l4Finding?.disposition);
    if (fromL4) return fromL4;
    if (!input.l4Finding && !input.l4_result_id) {
      const fromL3 = normalizeCtsoDisposition(input.l3Finding?.disposition);
      if (fromL3) return fromL3;
    }
  }
  return null;
}

/**
 * Agrège les effectifs sur les trois catégories analytiques explicites
 * (`retained`, `alternative`, `abstention`), sans jamais attribuer
 * artificiellement de disposition aux reçus historiques qui en sont dépourvus.
 */
export function summarizeCtsoSelectionCounts(rows) {
  let retained = 0;
  let alternative = 0;
  let abstention = 0;
  for (const r of rows || []) {
    if (r?.stance === 'retained') retained += 1;
    else if (r?.stance === 'alternative') alternative += 1;
    else if (r?.stance === 'abstention') abstention += 1;
  }
  return {
    retained,
    alternative,
    abstention,
    all: (rows || []).length,
  };
}

function formatLineDot(line) {
  if (line === null || line === undefined || line === '') return '';
  return String(line).replace(',', '.');
}

/**
 * Résout les noms courts canoniques TITANIUM Web (même registre que les Singles).
 * N'altère jamais `identity.teams` brut ni les jointures par `match_id`.
 */
export function resolveCtsoDisplayTeams(identity, leagueName = null) {
  const ctx = leagueName || identity?.league || null;
  const homeRaw = identity?.teams?.HOME || '';
  const awayRaw = identity?.teams?.AWAY || '';
  return {
    HOME: getTeamDisplayName(homeRaw, ctx) || homeRaw || 'Domicile',
    AWAY: getTeamDisplayName(awayRaw, ctx) || awayRaw || 'Extérieur',
  };
}

/**
 * Libellé exact de sélection en vocabulaire hybride compatible 1xBet :
 * - V1 — <Équipe HOME courte> (<Famille>)
 * - V2 — <Équipe AWAY courte> (<Famille>)
 * - <Équipe courte> — Over/Under <Ligne> <Famille>
 * - Total <Famille> — Over/Under <Ligne>
 * Aucune formulation narrative (« devant », « plafond Team », « compteur propre »).
 */
export function formatHumanSelectionLabel(expression, identity, displayTeams = null) {
  if (!expression) return '';
  const resolved = displayTeams || resolveCtsoDisplayTeams(identity);
  const home = resolved.HOME || 'Domicile';
  const away = resolved.AWAY || 'Extérieur';
  const famLabel = CTSO_TICKET_FAMILY_LABELS[expression.family] || expression.family || '';
  const line = formatLineDot(expression.line);
  const dir =
    expression.direction === 'OVER'
      ? 'Over'
      : expression.direction === 'UNDER'
        ? 'Under'
        : expression.direction || '';

  if (expression.market === 'H2H') {
    if (isCtsoDoubleChance(expression)) {
      if (expression.side === 'HOME') {
        return `1X — ${home} ou Nul (${famLabel})`;
      }
      if (expression.side === 'AWAY') {
        return `X2 — ${away} ou Nul (${famLabel})`;
      }
    }
    if (expression.side === 'HOME') {
      return `V1 — ${home} (${famLabel})`;
    }
    if (expression.side === 'AWAY') {
      return `V2 — ${away} (${famLabel})`;
    }
    return `Égalité — ${famLabel}`;
  }
  if (expression.market === 'TOTAL') {
    return `Total ${famLabel} — ${dir} ${line}`.trim();
  }
  const team = expression.side === 'HOME' ? home : expression.side === 'AWAY' ? away : '';
  return `${team} — ${dir} ${line} ${famLabel}`.trim();
}

export function getRelevantLambdaInfo(expression, familyObj) {
  const homeLam = familyObj?.lambda?.HOME?.native ?? null;
  const awayLam = familyObj?.lambda?.AWAY?.native ?? null;
  if (!expression) return { display: '—', shortLabel: 'λ' };
  if (expression.market === 'TEAM') {
    if (expression.side === 'HOME') {
      return {
        shortLabel: 'λ',
        display: formatNativeNumber(homeLam, 2),
        home: homeLam,
        away: awayLam,
      };
    }
    if (expression.side === 'AWAY') {
      return {
        shortLabel: 'λ',
        display: formatNativeNumber(awayLam, 2),
        home: homeLam,
        away: awayLam,
      };
    }
  }
  if (expression.market === 'TOTAL') {
    const totalVal = typeof expression.lambda_native === 'number' ? expression.lambda_native : null;
    return {
      shortLabel: 'λ Total',
      display:
        totalVal !== null
          ? formatNativeNumber(totalVal, 2)
          : `${formatNativeNumber(homeLam, 2)} / ${formatNativeNumber(awayLam, 2)}`,
      total: totalVal,
      home: homeLam,
      away: awayLam,
    };
  }
  return {
    shortLabel: 'λ V1/V2',
    display: `${formatNativeNumber(homeLam, 2)} / ${formatNativeNumber(awayLam, 2)}`,
    home: homeLam,
    away: awayLam,
  };
}

/**
 * Repère mathématique factuel de profondeur (λ), sans libellé narratif.
 * Retourne null lorsque aucun repère λ explicite n'est associé.
 */
export function getDepthReadableLabel(expression, lambdaTags = [], annotations = []) {
  if (!expression || expression.market === 'H2H') return null;
  if (lambdaTags.some(t => t === 'scientific_plus_3' || t === 'operational_plus_3')) {
    return 'λ +3';
  }
  if (lambdaTags.some(t => t === 'scientific_plus_2' || t === 'operational_plus_2')) {
    return 'λ +2';
  }
  if (lambdaTags.some(t => t === 'scientific_plus_1' || t === 'operational_plus_1')) {
    return 'λ +1';
  }
  if (
    lambdaTags.some(t => t === 'scientific_attainment' || t === 'operational_half_up') ||
    annotations.some(a => a.phenomenon === 'atteinte_lambda')
  ) {
    return 'Atteinte λ';
  }
  if (lambdaTags.some(t => t === 'scientific_strict_excess') || annotations.some(a => a.phenomenon === 'depassement_lambda')) {
    return '> λ';
  }
  return null;
}

function detectLambdaEquivalenceTags(expression, predicatesMap, expressionsMap) {
  if (!expression?.predicate_id) return { tags: [], equivalentExpressions: [] };
  const pred = predicatesMap?.[expression.predicate_id];
  const ids = Array.isArray(pred?.expression_ids) ? pred.expression_ids : [];
  const tags = [];
  const equivalentExpressions = [];
  for (const eid of ids) {
    if (eid === expression.event_id || eid === `${expression.match_id}|${expression.family}|${expression.event_id}`) {
      continue;
    }
    const target = expressionsMap?.[eid];
    if (!target) continue;
    equivalentExpressions.push({ expressionId: eid, expression: target });
    if (target.market === 'LAMBDA' && target.convention) {
      tags.push(target.convention);
    }
  }
  return { tags, equivalentExpressions };
}

function getDepthBucketsForEntry(expression, lambdaTags, annotations) {
  const buckets = new Set();
  if (expression) {
    if (expression.market === 'H2H') buckets.add('H2H');
    else if (expression.market === 'TOTAL') buckets.add('TOTAL');
    else if (expression.market === 'TEAM') {
      if (expression.direction === 'OVER') buckets.add('TEAM_OVER');
      if (expression.direction === 'UNDER') buckets.add('TEAM_UNDER');
    }
  }
  const hasAttainmentTag = lambdaTags.some(
    t => t === 'scientific_attainment' || t === 'operational_half_up'
  );
  const hasExcessTag = lambdaTags.some(
    t =>
      t === 'scientific_strict_excess' ||
      t.startsWith('scientific_plus_') ||
      t.startsWith('operational_plus_')
  );
  if (hasAttainmentTag || annotations.some(a => a.phenomenon === 'atteinte_lambda')) {
    buckets.add('LAMBDA_ATTAINMENT');
  }
  if (hasExcessTag || annotations.some(a => a.phenomenon === 'depassement_lambda')) {
    buckets.add('LAMBDA_EXCESS');
  }
  return buckets;
}

function sortDeterministicFindings(a, b) {
  const order = { l1: 1, l2: 2, l3: 3, l4: 4 };
  const ua = order[a.unit] || 9;
  const ub = order[b.unit] || 9;
  if (ua !== ub) return ua - ub;
  const fa = CTSO_FAMILIES.indexOf(a.family);
  const fb = CTSO_FAMILIES.indexOf(b.family);
  if (fa !== fb) return (fa === -1 ? -1 : fa) - (fb === -1 ? -1 : fb);
  return String(a.findingId).localeCompare(String(b.findingId));
}

function inferMarketFromScope(expr, scope) {
  if (expr?.market) return expr.market;
  if (scope === 'H2H') return 'H2H';
  if (scope === 'TOTAL') return 'TOTAL';
  if (scope === 'TEAM_HOME' || scope === 'TEAM_AWAY') return 'TEAM';
  return 'COMMON';
}

function matchesMarket(market, scope, expr, filterMarket) {
  if (!filterMarket || filterMarket === 'ALL') return true;
  const resolved = market || inferMarketFromScope(expr, scope);
  return resolved === filterMarket;
}

function matchesDirection(entry, filterDirection) {
  if (!filterDirection || filterDirection === 'ALL') return true;
  const expr = entry?.expression || (entry?.market ? entry : null);
  const market = entry?.market || inferMarketFromScope(expr, entry?.scope);
  const side = entry?.side ?? expr?.side ?? null;
  const dir = expr?.direction ?? entry?.direction ?? null;
  const doubleChance =
    Boolean(entry?.isDoubleChance) ||
    isCtsoDoubleChance(expr || { market, direction: dir, event_id: entry?.event_id });
  if (filterDirection === 'V1') {
    return market === 'H2H' && side === 'HOME' && !doubleChance;
  }
  if (filterDirection === 'V2') {
    return market === 'H2H' && side === 'AWAY' && !doubleChance;
  }
  if (filterDirection === '1X') {
    return doubleChance && side === 'HOME';
  }
  if (filterDirection === 'X2') {
    return doubleChance && side === 'AWAY';
  }
  if (filterDirection === 'OVER') {
    return dir === 'OVER';
  }
  if (filterDirection === 'UNDER') {
    return dir === 'UNDER';
  }
  return true;
}

function matchesMinNativeProb(entry, minNativeProb) {
  if (!minNativeProb || minNativeProb === 'ALL') return true;
  const thr = Number(minNativeProb);
  if (!Number.isFinite(thr)) return true;
  const market = entry?.market || entry?.expression?.market || null;
  // Un label binaire H2H n'est jamais comparé à un seuil de probabilité de victoire stricte
  if (market === 'H2H') return false;
  const prob = typeof entry?.probability === 'number'
    ? entry.probability
    : typeof entry?.expression?.probability === 'number'
      ? entry.expression.probability
      : null;
  return prob !== null && prob >= thr;
}

/**
 * Évalue les filtres d'annotation sur la MÊME annotation (évite les faux positifs croisés
 * sur les constats portant plusieurs annotations non cartésiennes).
 */
export function annotationsMatchFilters(annotations, filters) {
  const phen = filters?.phenomenon || 'ALL';
  const qual = filters?.qualification || 'ALL';
  const rel = filters?.relation || 'ALL';
  if (phen === 'ALL' && qual === 'ALL' && rel === 'ALL') return true;
  if (!Array.isArray(annotations) || annotations.length === 0) return false;
  return annotations.some(a => {
    if (phen !== 'ALL' && a.phenomenon !== phen) return false;
    if (qual !== 'ALL' && a.qualification !== qual) return false;
    if (rel !== 'ALL' && a.relation !== rel) return false;
    return true;
  });
}

function hasDetailFilter(f) {
  return (
    f.market !== 'ALL' ||
    f.direction !== 'ALL' ||
    f.scope !== 'ALL' ||
    f.side !== 'ALL' ||
    f.unit !== 'ALL' ||
    f.stance !== 'ALL' ||
    f.phenomenon !== 'ALL' ||
    f.qualification !== 'ALL' ||
    f.relation !== 'ALL' ||
    f.depthBucket !== 'ALL' ||
    f.seriesChange !== 'ALL' ||
    f.seriesStatus !== 'ALL' ||
    Boolean(f.onlyWithContradictions)
  );
}

function knowledgeRowMatchesDetailFilters(r, f) {
  if (f.family !== 'ALL') {
    if (f.family === 'MATCH') {
      if (r.family !== null) return false;
    } else if (r.family !== f.family) {
      return false;
    }
  }
  if (f.unit !== 'ALL' && r.unit !== f.unit) return false;
  if (f.stance !== 'ALL' && r.stance !== f.stance) return false;
  if (!matchesMarket(r.market, r.scope, r.expression, f.market)) return false;
  if (!matchesDirection(r, f.direction)) return false;
  if (f.scope !== 'ALL' && r.scope !== f.scope) return false;
  if (f.side !== 'ALL' && r.side !== f.side) return false;
  if (!annotationsMatchFilters(r.annotations, f)) return false;
  if (f.depthBucket !== 'ALL' && !r.depthBuckets.has(f.depthBucket)) return false;
  if (f.seriesChange !== 'ALL' && (r.unit !== 'l4' || r.series?.change !== f.seriesChange)) return false;
  if (f.seriesStatus !== 'ALL' && (r.unit !== 'l4' || r.series?.status !== f.seriesStatus)) return false;
  if (f.onlyWithContradictions && !r.hasContradictions) return false;
  return true;
}

/**
 * Pure O(N) indexer for one verified CTSO league document.
 * Preserves all native facts, findings (annotated or not), RESERVE matches,
 * abstentions, predicate equivalences and provenance pointers without mutation.
 */
export function indexCtsoLeagueDocument(doc, leaguePath) {
  const leagueName = doc?.league || leaguePath;
  const annotationsByFindingId = new Map();
  const annotationsByMatchId = new Map();
  const incomingAlternativesByExprId = new Map();

  for (const [annId, ann] of Object.entries(doc?.annotations || {})) {
    const row = { ...ann, annotationId: annId };
    if (!annotationsByFindingId.has(ann.finding_id)) {
      annotationsByFindingId.set(ann.finding_id, []);
    }
    annotationsByFindingId.get(ann.finding_id).push(row);

    if (!annotationsByMatchId.has(ann.match_id)) {
      annotationsByMatchId.set(ann.match_id, []);
    }
    annotationsByMatchId.get(ann.match_id).push(row);

    if (
      (ann.relation === 'alternative' || ann.relation === 'condition') &&
      Array.isArray(ann.expression_ids) &&
      ann.expression_ids.length > 0
    ) {
      const sourceFinding = doc?.findings?.[ann.finding_id];
      const sourceExprId = sourceFinding?.expression_id || null;
      if (sourceExprId) {
        for (const targetId of ann.expression_ids) {
          if (!incomingAlternativesByExprId.has(targetId)) {
            incomingAlternativesByExprId.set(targetId, []);
          }
          incomingAlternativesByExprId.get(targetId).push({
            expressionId: sourceExprId,
            relation: ann.relation,
          });
        }
      }
    }
  }

  const findingsByMatch = new Map();
  const findingsByExpr = new Map();
  for (const [fid, f] of Object.entries(doc?.findings || {})) {
    const entry = {
      ...f,
      findingId: fid,
      annotations: annotationsByFindingId.get(fid) || [],
    };
    if (!findingsByMatch.has(f.match_id)) findingsByMatch.set(f.match_id, []);
    findingsByMatch.get(f.match_id).push(entry);

    if (f.expression_id) {
      if (!findingsByExpr.has(f.expression_id)) findingsByExpr.set(f.expression_id, {});
      findingsByExpr.get(f.expression_id)[f.unit] = entry;
    }
  }

  const familiesByMatch = new Map();
  for (const [familyId, fam] of Object.entries(doc?.families || {})) {
    if (!familiesByMatch.has(fam.match_id)) familiesByMatch.set(fam.match_id, {});
    familiesByMatch.get(fam.match_id)[fam.family] = { ...fam, familyId };
  }

  const expressionsByMatchFamily = new Map();
  for (const [exprId, expr] of Object.entries(doc?.expressions || {})) {
    const key = `${expr.match_id}|${expr.family}`;
    if (!expressionsByMatchFamily.has(key)) expressionsByMatchFamily.set(key, []);
    const series = doc?.series?.[exprId] || null;
    const exprFindings = findingsByExpr.get(exprId) || {};
    const { tags: lambdaTags, equivalentExpressions } = detectLambdaEquivalenceTags(
      expr,
      doc?.predicates,
      doc?.expressions
    );
    const enrichedExpr = {
      ...expr,
      expressionId: exprId,
      series,
      l3Finding: exprFindings.l3 || null,
      l4Finding: exprFindings.l4 || null,
      lambdaTags,
      equivalentExpressions,
    };
    const resolvedDisp = resolveExpressionDisposition(enrichedExpr, doc?.receipts);
    enrichedExpr.disposition = resolvedDisp.disposition;
    enrichedExpr.disposition_provenance = resolvedDisp.provenance;
    enrichedExpr.stance = resolvedDisp.stance;
    expressionsByMatchFamily.get(key).push(enrichedExpr);
  }

  const signalsByMatch = new Map();
  for (const [sigKey, sig] of Object.entries(doc?.signals || {})) {
    if (!signalsByMatch.has(sig.match_id)) signalsByMatch.set(sig.match_id, []);
    signalsByMatch.get(sig.match_id).push({ ...sig, signalKey: sigKey });
  }

  const resolutionByMatch = new Map();
  for (const item of doc?.resolution || []) {
    if (!resolutionByMatch.has(item.match_id)) resolutionByMatch.set(item.match_id, []);
    resolutionByMatch.get(item.match_id).push(item);
  }

  // Matches ordered strictly by kickoff_utc then match_id (never by Series confirmation)
  const matchesList = Object.entries(doc?.matches || {})
    .map(([matchId, rawMatch]) => {
      const mFindings = (findingsByMatch.get(matchId) || []).sort(sortDeterministicFindings);
      const mAnnotations = annotationsByMatchId.get(matchId) || [];
      const famMap = familiesByMatch.get(matchId) || {};

      const l1Findings = mFindings.filter(f => f.unit === 'l1');
      const l2FindingsByFamily = {};
      const expertisedByFamily = {};
      const nativeCatalogByFamily = {};
      let expertisedTotal = 0;
      let l3OnlyCount = 0;
      let l3L4Count = 0;

      for (const famCode of CTSO_FAMILIES) {
        l2FindingsByFamily[famCode] = mFindings.filter(f => f.unit === 'l2' && f.family === famCode);
        const allExprs = expressionsByMatchFamily.get(`${matchId}|${famCode}`) || [];
        const expertised = allExprs
          .filter(e => e.expertise !== 'NOT_EXPERTISED')
          .sort((a, b) => {
            const scopeOrder = { H2H: 0, TEAM_HOME: 1, TEAM_AWAY: 2, TOTAL: 3 };
            const sa = scopeOrder[a.scope] ?? 9;
            const sb = scopeOrder[b.scope] ?? 9;
            if (sa !== sb) return sa - sb;
            return String(a.event_id).localeCompare(String(b.event_id));
          });
        const nativeOnly = allExprs
          .filter(e => e.expertise === 'NOT_EXPERTISED')
          .sort((a, b) => String(a.event_id).localeCompare(String(b.event_id)));

        expertisedByFamily[famCode] = expertised;
        nativeCatalogByFamily[famCode] = nativeOnly;
        expertisedTotal += expertised.length;
        for (const e of expertised) {
          if (e.expertise === 'L3_L4') l3L4Count += 1;
          else if (e.expertise === 'L3_ONLY') l3OnlyCount += 1;
        }
      }

      // Collect filterable facets directly from existing fields
      const familiesWithFindings = new Set(mFindings.map(f => f.family).filter(Boolean));
      const scopesWithFindings = new Set(mFindings.map(f => f.scope).filter(Boolean));
      const sidesWithFindings = new Set(mFindings.map(f => f.side).filter(Boolean));
      const phenomena = new Set(mAnnotations.map(a => a.phenomenon).filter(Boolean));
      const qualifications = new Set(mAnnotations.map(a => a.qualification).filter(Boolean));
      const relations = new Set(mAnnotations.map(a => a.relation).filter(Boolean));
      const seriesChanges = new Set();
      const seriesStatuses = new Set();
      const depthBuckets = new Set();
      let hasContradictions = false;

      for (const f of mFindings) {
        if (Array.isArray(f.text?.contradictions) && f.text.contradictions.length > 0) {
          hasContradictions = true;
        }
      }
      for (const famCode of CTSO_FAMILIES) {
        for (const e of expertisedByFamily[famCode]) {
          if (e.series?.change) seriesChanges.add(e.series.change);
          if (e.series?.status) seriesStatuses.add(e.series.status);
          const exprAnns = [
            ...(e.l3Finding?.annotations || []),
            ...(e.l4Finding?.annotations || []),
          ];
          for (const b of getDepthBucketsForEntry(e, e.lambdaTags, exprAnns)) {
            depthBuckets.add(b);
          }
        }
      }

      const identity = rawMatch.identity || { match_id: matchId, league: leagueName };
      const displayTeams = resolveCtsoDisplayTeams(identity, leagueName);
      const displayFixture = `${displayTeams.HOME} vs ${displayTeams.AWAY}`;

      const searchBlob = [
        matchId,
        rawMatch.identity?.fixture,
        rawMatch.identity?.teams?.HOME,
        rawMatch.identity?.teams?.AWAY,
        displayTeams.HOME,
        displayTeams.AWAY,
        leagueName,
        ...mFindings.map(f => `${f.text?.phenomenon || ''} ${f.text?.conclusion || ''}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return {
        matchId,
        league: leagueName,
        leaguePath,
        raw: rawMatch,
        identity,
        displayTeams,
        displayFixture,
        selectionStatus: rawMatch.selection_status || 'UNKNOWN',
        nativeH2hCoherence: rawMatch.native_h2h_coherence || null,
        familiesByCode: famMap,
        l1Findings,
        l2FindingsByFamily,
        findings: mFindings,
        annotations: mAnnotations,
        expertisedByFamily,
        nativeCatalogByFamily,
        expertisedTotal,
        l3OnlyCount,
        l3L4Count,
        retainedCount: CTSO_FAMILIES.reduce(
          (acc, fc) =>
            acc +
            (expertisedByFamily[fc] || []).filter(
              e => resolveExpressionDisposition(e, doc?.receipts).stance === 'retained'
            ).length,
          0
        ),
        signals: signalsByMatch.get(matchId) || [],
        resolution: resolutionByMatch.get(matchId) || [],
        facets: {
          familiesWithFindings,
          scopesWithFindings,
          sidesWithFindings,
          phenomena,
          qualifications,
          relations,
          seriesChanges,
          seriesStatuses,
          depthBuckets,
          hasContradictions,
        },
        searchBlob,
      };
    })
    .sort((a, b) => {
      const ka = a.identity?.kickoff_utc || '';
      const kb = b.identity?.kickoff_utc || '';
      if (ka !== kb) return ka.localeCompare(kb);
      return a.matchId.localeCompare(b.matchId);
    });

  const matchesById = new Map(matchesList.map(m => [m.matchId, m]));

  // Flat knowledge ledger rows (includes L1, L2, L3, L4, annotated & unannotated, abstentions)
  const knowledgeRows = [];
  for (const m of matchesList) {
    for (const f of m.findings) {
      const expr = f.expression_id ? doc?.expressions?.[f.expression_id] || null : null;
      const series = f.expression_id ? doc?.series?.[f.expression_id] || null : null;
      const { tags: lambdaTags, equivalentExpressions } = detectLambdaEquivalenceTags(
        expr,
        doc?.predicates,
        doc?.expressions
      );
      const phenomena = new Set(f.annotations.map(a => a.phenomenon).filter(Boolean));
      const qualifications = new Set(f.annotations.map(a => a.qualification).filter(Boolean));
      const relations = new Set(f.annotations.map(a => a.relation).filter(Boolean));
      const depthBuckets = getDepthBucketsForEntry(expr, lambdaTags, f.annotations);
      const hasContradictions =
        Array.isArray(f.text?.contradictions) && f.text.contradictions.length > 0;
      const dispInfo = expr ? resolveFindingDisposition(f, doc?.receipts?.[f.result_id]) : null;
      const rowStance = dispInfo ? dispInfo.stance : null;
      const isAbstention = rowStance === 'abstention';

      const rowMarket = inferMarketFromScope(expr, f.scope);

      knowledgeRows.push({
        findingId: f.findingId,
        resultId: f.result_id,
        unit: f.unit,
        matchId: m.matchId,
        fixture: m.identity?.fixture || m.matchId,
        displayFixture: m.displayFixture || m.identity?.fixture || m.matchId,
        displayTeams: m.displayTeams,
        kickoffUtc: m.identity?.kickoff_utc || null,
        league: leagueName,
        leaguePath,
        selectionStatus: m.selectionStatus,
        family: f.family,
        scope: f.scope,
        side: f.side,
        market: rowMarket,
        direction: expr?.direction || null,
        disposition: dispInfo?.disposition || null,
        dispositionSource: dispInfo,
        stance: rowStance,
        expressionId: f.expression_id,
        expression: expr,
        selectionLabel: expr ? formatHumanSelectionLabel(expr, m.identity, m.displayTeams) : null,
        series,
        lambdaTags,
        equivalentExpressions,
        finding: f,
        text: f.text || {},
        annotations: f.annotations,
        isAnnotated: f.annotations.length > 0,
        isAbstention,
        hasContradictions,
        phenomena,
        qualifications,
        relations,
        depthBuckets,
        searchBlob: [
          m.identity?.fixture,
          m.displayFixture,
          m.displayTeams?.HOME,
          m.displayTeams?.AWAY,
          m.matchId,
          leagueName,
          f.family,
          f.scope,
          f.expression_id,
          expr ? formatHumanSelectionLabel(expr, m.identity, m.displayTeams) : null,
          f.text?.phenomenon,
          f.text?.conclusion,
          series?.reason,
          ...f.annotations.map(a => a.quote),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase(),
      });
    }
  }

  // Rattache directement les knowledgeRows à chaque rencontre pour évaluation conjointe exacte
  const knowledgeByMatchId = new Map();
  for (const r of knowledgeRows) {
    if (!knowledgeByMatchId.has(r.matchId)) knowledgeByMatchId.set(r.matchId, []);
    knowledgeByMatchId.get(r.matchId).push(r);
  }
  for (const m of matchesList) {
    m.knowledgeRows = knowledgeByMatchId.get(m.matchId) || [];
  }

  // Flat selection rows: 1 row per expertised expression (deterministic match order, never sorted by Series)
  const selectionRows = [];
  for (const m of matchesList) {
    const l1Conclusion = m.l1Findings?.[0]?.text?.conclusion || null;
    for (const famCode of CTSO_FAMILIES) {
      const famObj = m.familiesByCode?.[famCode] || null;
      const l2Findings = m.l2FindingsByFamily?.[famCode] || [];
      for (const expr of m.expertisedByFamily?.[famCode] || []) {
        const finalFinding = expr.l4Finding || expr.l3Finding;
        const conclusion = finalFinding?.text?.conclusion || '';
        const {
          disposition,
          stance,
          isExplicit: isExplicitDisposition,
          provenance: dispositionProvenance,
        } = resolveExpressionDisposition(expr, doc?.receipts);
        const combinedAnns = [];
        const seenAnn = new Set();
        for (const a of [
          ...(expr.l4Finding?.annotations || []),
          ...(expr.l3Finding?.annotations || []),
        ]) {
          if (!seenAnn.has(a.annotationId)) {
            seenAnn.add(a.annotationId);
            combinedAnns.push(a);
          }
        }
        const phenomena = new Set(combinedAnns.map(a => a.phenomenon).filter(Boolean));
        const qualifications = new Set(combinedAnns.map(a => a.qualification).filter(Boolean));
        const relations = new Set(combinedAnns.map(a => a.relation).filter(Boolean));
        const relationLinks = combinedAnns.filter(
          a => a.relation && Array.isArray(a.expression_ids) && a.expression_ids.length > 0
        );
        const conditionQuotes = [];
        const seenCondQuotes = new Set();
        for (const a of combinedAnns) {
          if (
            (a.qualification === 'condition' || a.qualification === 'limite') &&
            a.quote &&
            a.quote.trim() !== conclusion.trim() &&
            !seenCondQuotes.has(a.quote.trim())
          ) {
            seenCondQuotes.add(a.quote.trim());
            conditionQuotes.push(a.quote.trim());
          }
        }
        const relatedAlternatives = [];
        const seenRelIds = new Set();
        for (const a of relationLinks) {
          if (a.relation !== 'alternative' && a.relation !== 'condition') continue;
          for (const targetId of a.expression_ids || []) {
            if (targetId === expr.expressionId || seenRelIds.has(targetId)) continue;
            const targetExpr = doc?.expressions?.[targetId];
            if (!targetExpr) continue;
            seenRelIds.add(targetId);
            relatedAlternatives.push({
              expressionId: targetId,
              relation: a.relation,
              label: formatHumanSelectionLabel(targetExpr, m.identity, m.displayTeams),
            });
          }
        }
        for (const incoming of incomingAlternativesByExprId.get(expr.expressionId) || []) {
          if (incoming.expressionId === expr.expressionId || seenRelIds.has(incoming.expressionId)) continue;
          const sourceExpr = doc?.expressions?.[incoming.expressionId];
          if (!sourceExpr) continue;
          seenRelIds.add(incoming.expressionId);
          relatedAlternatives.push({
            expressionId: incoming.expressionId,
            relation: incoming.relation,
            label: formatHumanSelectionLabel(sourceExpr, m.identity, m.displayTeams),
          });
        }
        const depthBuckets = getDepthBucketsForEntry(expr, expr.lambdaTags || [], combinedAnns);
        const depthLabel = getDepthReadableLabel(expr, expr.lambdaTags || [], combinedAnns);
        const relevantLambda = getRelevantLambdaInfo(expr, famObj);
        const nativeBinary = famObj?.native_dominance?.observation || null;
        const contradictions = [
          ...(finalFinding?.text?.contradictions || []),
          ...(expr.l3Finding && expr.l4Finding ? expr.l3Finding.text?.contradictions || [] : []),
        ];
        const seenContr = new Set();
        const uniqueContradictions = contradictions.filter(c => {
          const t = c?.text || '';
          if (!t || seenContr.has(t)) return false;
          seenContr.add(t);
          return true;
        });
        const uncertainty = finalFinding?.text?.uncertainty || null;
        const selectionLabel = formatHumanSelectionLabel(expr, m.identity, m.displayTeams);

        selectionRows.push({
          expressionId: expr.expressionId,
          matchId: m.matchId,
          matchEntry: m,
          fixture: m.identity?.fixture || m.matchId,
          displayFixture: m.displayFixture || m.identity?.fixture || m.matchId,
          teams: m.identity?.teams || {},
          displayTeams: m.displayTeams,
          kickoffUtc: m.identity?.kickoff_utc || null,
          matchDate: m.identity?.match_date || null,
          league: leagueName,
          leaguePath,
          selectionStatus: m.selectionStatus,
          family: famCode,
          familyObj: famObj,
          scope: expr.scope,
          side: expr.side,
          market: expr.market,
          direction: expr.direction,
          line: expr.line,
          isDoubleChance: isCtsoDoubleChance(expr),
          derivedFrom: Array.isArray(expr.derived_from) ? expr.derived_from : null,
          probability: typeof expr.probability === 'number' ? expr.probability : null,
          nativeBinaryHomeProb:
            expr.market === 'H2H' && !isCtsoDoubleChance(expr) && typeof nativeBinary?.p_home === 'number'
              ? expr.side === 'AWAY'
                ? nativeBinary.p_home_complement
                : nativeBinary.p_home
              : null,
          nativeBinaryIsComplement:
            expr.market === 'H2H' && !isCtsoDoubleChance(expr) && expr.side === 'AWAY',
          relevantLambda,
          selectionLabel,
          depthLabel,
          depthBuckets,
          disposition,
          isExplicitDisposition,
          dispositionProvenance,
          archiveProfile: doc?.profile || null,
          stance,
          conclusion,
          l1Conclusion,
          l2Conclusions: l2Findings.map(f => f.text?.conclusion).filter(Boolean),
          findingId: finalFinding?.findingId || null,
          l3Conclusion: expr.l3Finding?.text?.conclusion || null,
          l4Conclusion: expr.l4Finding?.text?.conclusion || null,
          contradictions: uniqueContradictions,
          hasContradictions: uniqueContradictions.length > 0,
          uncertainty,
          conditionQuotes,
          relatedAlternatives,
          series: expr.series || null,
          phenomena,
          qualifications,
          relations,
          relationLinks,
          annotations: combinedAnns,
          signals: m.signals || [],
          searchBlob: [
            m.identity?.fixture,
            m.displayFixture,
            m.displayTeams?.HOME,
            m.displayTeams?.AWAY,
            m.matchId,
            leagueName,
            famCode,
            CTSO_FAMILY_LABELS[famCode],
            selectionLabel,
            conclusion,
            depthLabel,
            expr.series?.reason,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase(),
        });
      }
    }
  }

  return {
    league: leagueName,
    leaguePath,
    doc,
    matchesList,
    matchesById,
    knowledgeRows,
    selectionRows,
    coverage: doc?.coverage || null,
    receipts: doc?.receipts || {},
    references: doc?.references || {},
    expressions: doc?.expressions || {},
    predicates: doc?.predicates || {},
    series: doc?.series || {},
    resolution: doc?.resolution || [],
  };
}

/**
 * Retourne les constats/expressions exacts qui justifient la présence d'une rencontre
 * face aux filtres analytiques actifs (évaluation conjointe sans faux positif croisé).
 */
export function getMatchFilterReasons(matchEntry, filters = CTSO_INITIAL_FILTERS) {
  const f = { ...CTSO_INITIAL_FILTERS, ...filters };
  const detailActive = hasDetailFilter(f);
  const familyActive = f.family && f.family !== 'ALL';
  if (!detailActive && !familyActive) {
    return {
      isFiltered: false,
      matchingFindings: [],
      matchingExpressionIds: new Set(),
      matchingFamilies: [],
      primaryFamily: null,
      primaryFindingId: null,
      primaryReasonLabel: null,
    };
  }
  const rows = matchEntry?.knowledgeRows || [];
  const matchingFindings = rows.filter(r => knowledgeRowMatchesDetailFilters(r, f));
  const matchingExpressionIds = new Set(matchingFindings.map(r => r.expressionId).filter(Boolean));
  const famSet = new Set(matchingFindings.map(r => r.family).filter(Boolean));
  const matchingFamilies = CTSO_FAMILIES.filter(code => famSet.has(code));
  // Préférence : L4 > L3 > L2 > L1 pour le lien direct
  const order = { l4: 0, l3: 1, l2: 2, l1: 3 };
  const sorted = [...matchingFindings].sort((a, b) => (order[a.unit] ?? 9) - (order[b.unit] ?? 9));
  const primary = sorted[0] || null;

  let primaryReasonLabel = null;
  if (primary) {
    const famLabel = primary.family ? (CTSO_FAMILY_LABELS[primary.family] || primary.family) : 'Match';
    if (primary.selectionLabel) {
      primaryReasonLabel = `${famLabel} · ${primary.selectionLabel}`;
    } else {
      primaryReasonLabel = `${famLabel} · ${primary.unit.toUpperCase()}`;
    }
    if (f.seriesChange !== 'ALL' && primary.series?.change === f.seriesChange) {
      primaryReasonLabel += ` · Series ${CTSO_SERIES_CHANGE_META[f.seriesChange]?.label || f.seriesChange}`;
    } else if (f.depthBucket !== 'ALL') {
      primaryReasonLabel += ` · ${CTSO_DEPTH_BUCKETS.find(b => b.id === f.depthBucket)?.label || f.depthBucket}`;
    }
  } else if (familyActive && !detailActive) {
    primaryReasonLabel = f.family === 'MATCH' ? 'Match global' : (CTSO_FAMILY_LABELS[f.family] || f.family);
  }

  return {
    isFiltered: true,
    matchingFindings: sorted,
    matchingExpressionIds,
    matchingFamilies,
    primaryFamily: primary?.family || (familyActive && f.family !== 'MATCH' ? f.family : null),
    primaryFindingId: primary?.findingId || null,
    primaryReasonLabel,
  };
}

/**
 * Filter indexed matches with strict joint co-occurrence on the SAME finding/expression.
 * Preserves deterministic order and never hides RESERVE entries when no detail filter is active.
 */
export function filterCtsoMatches(matches, filters = CTSO_INITIAL_FILTERS) {
  const f = { ...CTSO_INITIAL_FILTERS, ...filters };
  const q = String(f.search || '').trim().toLowerCase();
  const detailActive = hasDetailFilter(f);

  return (matches || []).filter(m => {
    if (f.league !== 'ALL' && m.league !== f.league && m.leaguePath !== f.league) return false;
    if (f.selectionStatus !== 'ALL' && m.selectionStatus !== f.selectionStatus) return false;
    if (f.expertiseScope === 'EXPERTISED_ONLY' && m.expertisedTotal === 0) return false;
    if (f.expertiseScope === 'WITHOUT_EXPERTISE' && m.expertisedTotal > 0) return false;
    if (q && !m.searchBlob.includes(q)) return false;

    if (!detailActive) {
      if (f.family === 'ALL') return true;
      if (f.family === 'MATCH') return m.l1Findings.length > 0;
      return Boolean(m.familiesByCode?.[f.family]) || m.facets.familiesWithFindings.has(f.family);
    }

    // Évaluation conjointe stricte sur la MÊME unité (constat ou expression)
    const rows = m.knowledgeRows || [];
    return rows.some(r => knowledgeRowMatchesDetailFilters(r, f));
  });
}

/**
 * Filter flat knowledge rows (`L1`, `L2`, `L3`, `L4`).
 * Never excludes unannotated findings unless an annotation filter is explicitly active.
 * Checks co-occurrence on the SAME annotation when phenomenon + qualification/relation are combined.
 */
export function filterCtsoKnowledgeRows(rows, filters = CTSO_INITIAL_FILTERS) {
  const f = { ...CTSO_INITIAL_FILTERS, ...filters };
  const q = String(f.search || '').trim().toLowerCase();

  return (rows || []).filter(r => {
    if (f.league !== 'ALL' && r.league !== f.league && r.leaguePath !== f.league) return false;
    if (f.selectionStatus !== 'ALL' && r.selectionStatus !== f.selectionStatus) return false;
    if (f.expertiseScope === 'EXPERTISED_ONLY' && !r.expressionId) return false;
    if (f.expertiseScope === 'WITHOUT_EXPERTISE' && Boolean(r.expressionId)) return false;
    if (q && !r.searchBlob.includes(q)) return false;
    return knowledgeRowMatchesDetailFilters(r, f);
  });
}

/**
 * Filter selection rows for the primary Singles-inspired view.
 * `stanceScope`: 'retained' (default) | 'alternative' | 'abstention' | null
 * Never mixes abstentions or historical receipts without explicit disposition
 * into retained/alternative/abstention tabs, and never requires Series confirmation.
 */
export function filterCtsoSelectionRows(rows, filters = CTSO_INITIAL_FILTERS, stanceScope = 'retained') {
  const f = { ...CTSO_INITIAL_FILTERS, ...filters };
  const q = String(f.search || '').trim().toLowerCase();

  return (rows || []).filter(r => {
    if (stanceScope === 'retained' && r.stance !== 'retained') return false;
    if (stanceScope === 'alternative' && r.stance !== 'alternative') return false;
    if (stanceScope === 'abstention' && r.stance !== 'abstention') return false;
    if (f.league !== 'ALL' && r.league !== f.league && r.leaguePath !== f.league) return false;
    if (f.selectionStatus !== 'ALL' && r.selectionStatus !== f.selectionStatus) return false;
    if (q && !r.searchBlob.includes(q)) return false;
    if (f.family !== 'ALL') {
      if (f.family === 'MATCH') return false;
      if (r.family !== f.family) return false;
    }
    if (!matchesMarket(r.market, r.scope, r, f.market)) return false;
    if (!matchesDirection(r, f.direction)) return false;
    if (!matchesMinNativeProb(r, f.minNativeProb)) return false;
    if (f.scope !== 'ALL' && r.scope !== f.scope) return false;
    if (f.side !== 'ALL' && r.side !== f.side) return false;
    if (!annotationsMatchFilters(r.annotations, f)) return false;
    if (f.depthBucket !== 'ALL' && !r.depthBuckets.has(f.depthBucket)) return false;
    if (f.seriesChange !== 'ALL' && r.series?.change !== f.seriesChange) return false;
    if (f.seriesStatus !== 'ALL' && r.series?.status !== f.seriesStatus) return false;
    if (f.onlyWithContradictions && !r.hasContradictions) return false;
    return true;
  });
}

/**
 * Checks whether a single expression card matches the currently active analytical filters
 * (used for exact focus/highlight inside a selected match).
 */
export function expressionMatchesFilters(expr, filters = CTSO_INITIAL_FILTERS) {
  const f = { ...CTSO_INITIAL_FILTERS, ...filters };
  const anns = [
    ...(expr.l3Finding?.annotations || []),
    ...(expr.l4Finding?.annotations || []),
  ];
  if (!matchesMarket(expr.market, expr.scope, expr, f.market)) return false;
  if (!matchesDirection(expr, f.direction)) return false;
  if (f.scope !== 'ALL' && expr.scope !== f.scope) return false;
  if (f.side !== 'ALL' && expr.side !== f.side) return false;
  if (!annotationsMatchFilters(anns, f)) return false;
  if (f.depthBucket !== 'ALL') {
    const buckets = getDepthBucketsForEntry(expr, expr.lambdaTags || [], anns);
    if (!buckets.has(f.depthBucket)) return false;
  }
  if (f.seriesChange !== 'ALL' && expr.series?.change !== f.seriesChange) return false;
  if (f.seriesStatus !== 'ALL' && expr.series?.status !== f.seriesStatus) return false;
  if (f.onlyWithContradictions) {
    const hasC =
      (Array.isArray(expr.l3Finding?.text?.contradictions) && expr.l3Finding.text.contradictions.length > 0) ||
      (Array.isArray(expr.l4Finding?.text?.contradictions) && expr.l4Finding.text.contradictions.length > 0);
    if (!hasC) return false;
  }
  return true;
}

/**
 * Extrait le profil tactique, motivation, points L5 et xG L5 déjà présents dans CTSO (34/34 matchs).
 * Lecture pure sans aucun recalcul ni score composite.
 */
export function extractCtsoMatchTacticalProfile(matchEntry) {
  const raw = matchEntry?.raw || {};
  const regime = raw.match_dna?.value?.team_contextual_regime || {};
  const teamsCtx = raw.teams || {};
  const trg = raw.trg_quality?.value?.raw_operands || {};
  const shotsMech = matchEntry?.familiesByCode?.SHOTS?.mechanisms || {};
  const cornersMech = matchEntry?.familiesByCode?.CORNERS?.mechanisms || {};

  const openness = cornersMech.match_openness?.value?.transformed_score
    || shotsMech.match_openness?.value?.transformed_score
    || null;
  const passing = shotsMech.passing_proficiency?.value || cornersMech.passing_proficiency?.value || null;
  const pressing = shotsMech.pressing?.value || cornersMech.pressing?.value || null;
  const shield = shotsMech.defensive_shield?.value || cornersMech.defensive_shield?.value || null;
  const setPiece = cornersMech.set_piece_mismatch?.value?.transformed_score || null;
  const penHome = shotsMech.penetration_home?.value || null;
  const penAway = shotsMech.penetration_away?.value || null;

  return {
    formLast5Pts: {
      HOME: regime.HOME?.form_last_5_pts ?? null,
      AWAY: regime.AWAY?.form_last_5_pts ?? null,
    },
    objective: {
      HOME: teamsCtx.HOME?.context?.objective ?? regime.HOME?.objective ?? null,
      AWAY: teamsCtx.AWAY?.context?.objective ?? regime.AWAY?.objective ?? null,
    },
    motivation: {
      HOME: regime.HOME?.motivation_factor_raw ?? null,
      AWAY: regime.AWAY?.motivation_factor_raw ?? null,
      homeDamped: regime.HOME?.motivation_factor_v9_damped ?? null,
      awayDamped: regime.AWAY?.motivation_factor_v9_damped ?? null,
    },
    trgXgL5: trg.home_trg || trg.away_trg ? {
      HOME: trg.home_trg ? {
        wmaFor: trg.home_trg.wma_for ?? null,
        wmaAgainst: trg.home_trg.wma_against ?? null,
        xgDiff: trg.home_trg.xg_diff ?? null,
        support: trg.home_trg.support ?? null,
      } : null,
      AWAY: trg.away_trg ? {
        wmaFor: trg.away_trg.wma_for ?? null,
        wmaAgainst: trg.away_trg.wma_against ?? null,
        xgDiff: trg.away_trg.xg_diff ?? null,
        support: trg.away_trg.support ?? null,
      } : null,
    } : null,
    openness: openness ? {
      index: openness.match_openness_index ?? null,
      zScore: openness.match_openness_z_score ?? null,
      defaulted: Boolean(openness.match_openness_defaulted),
    } : null,
    possession: passing?.raw_operands ? {
      HOME: passing.raw_operands.home_possession_avg ?? null,
      AWAY: passing.raw_operands.away_possession_avg ?? null,
      passAccHome: passing.raw_operands.home_pass_accuracy_pct ?? null,
      passAccAway: passing.raw_operands.away_pass_accuracy_pct ?? null,
      gap: passing.transformed_score?.passing_proficiency_gap_home_minus_away ?? null,
    } : null,
    pressing: pressing?.raw_operands ? {
      ppdaHome: pressing.raw_operands.home_ppda_l5_wma_league ?? null,
      ppdaAway: pressing.raw_operands.away_ppda_l5_wma_league ?? null,
      oppPassHome: pressing.raw_operands.home_opp_pass_accuracy_pct ?? null,
      oppPassAway: pressing.raw_operands.away_opp_pass_accuracy_pct ?? null,
      gap: pressing.transformed_score?.high_press_intensity_gap_raw_oriented ?? null,
    } : null,
    defensiveShield: shield?.raw_operands ? {
      xgaHome: shield.raw_operands.home_xga ?? null,
      xgaAway: shield.raw_operands.away_xga ?? null,
      goalsConcededHome: shield.raw_operands.home_goals_conceded ?? null,
      goalsConcededAway: shield.raw_operands.away_goals_conceded ?? null,
      savesHome: shield.raw_operands.home_saves ?? null,
      savesAway: shield.raw_operands.away_saves ?? null,
      cleanSheetsHome: shield.raw_operands.home_clean_sheets ?? null,
      cleanSheetsAway: shield.raw_operands.away_clean_sheets ?? null,
      gap: shield.transformed_score?.true_defensive_shield_gap_home_minus_away ?? null,
    } : null,
    penetration: penHome || penAway ? {
      HOME: penHome ? {
        insideBoxWma: penHome.absolute_volumes_wma_league?.shots_inside_box_for ?? null,
        outsideBoxWma: penHome.absolute_volumes_wma_league?.shots_outside_box_for ?? null,
        boxShareL5: penHome.ratios?.box_shot_share_l5 ?? null,
        touchesPerShotL5: penHome.ratios?.box_touches_per_shot_l5 ?? null,
      } : null,
      AWAY: penAway ? {
        insideBoxWma: penAway.absolute_volumes_wma_league?.shots_inside_box_for ?? null,
        outsideBoxWma: penAway.absolute_volumes_wma_league?.shots_outside_box_for ?? null,
        boxShareL5: penAway.ratios?.box_shot_share_l5 ?? null,
        touchesPerShotL5: penAway.ratios?.box_touches_per_shot_l5 ?? null,
      } : null,
    } : null,
    setPieceGap: setPiece?.set_piece_mismatch_gap_home_minus_away ?? null,
  };
}

/**
 * Unifie le contexte Elo/FI avec traçabilité explicite de la source.
 * Ne présente jamais un FI non lié au reçu L1 archivé comme une preuve utilisée par CTSO.
 */
export function resolveMatchEloContext(matchEntry, fiMatchResult = null) {
  const ctsoFi = matchEntry?.raw?.football_intelligence || null;
  const ctsoAvailable = ctsoFi?.status === 'AVAILABLE';
  const ctsoReason = ctsoFi?.reason || null;
  const comps = matchEntry?.raw?.comparisons || {};
  const fiTarget = fiMatchResult?.matched === true
    ? (fiMatchResult.association?.target || fiMatchResult.association?.targetMatch || null)
    : null;
  const fiUnavailableReason = fiMatchResult && !fiMatchResult.matched
    ? (fiMatchResult.reason || fiMatchResult.status || 'UNAVAILABLE')
    : null;

  if (ctsoAvailable) {
    const hElo = comps.rating_pre_match?.home ?? null;
    const aElo = comps.rating_pre_match?.away ?? null;
    const fiDiff = fiTarget?.team_strength?.diff_home_minus_away ?? null;
    return {
      available: hElo !== null && aElo !== null,
      source: 'CTSO_ARCHIVED',
      ctsoBoundAtL1: true,
      ctsoReason: null,
      supplementSource: fiTarget ? 'FI_NATIVE_WEB' : null,
      ratingHome: hElo,
      ratingAway: aElo,
      rankHome: comps.rank_in_league?.home ?? fiTarget?.team_strength?.home?.rank_in_league ?? null,
      rankAway: comps.rank_in_league?.away ?? fiTarget?.team_strength?.away?.rank_in_league ?? null,
      diffHomeMinusAway: comps.rating_pre_match?.home_minus_away ?? fiDiff,
      activeLeagueMean: fiTarget?.active_league_mean ?? null,
      activeLeagueMeanStatus: fiTarget?.active_league_mean_status ?? null,
      expectedScoreHome: fiTarget?.team_strength?.expected_score_home ?? null,
      expectedScoreAway: fiTarget?.team_strength?.expected_score_away ?? null,
      oppL5Home: comps.opp_strength_l5_avg?.home ?? null,
      oppL5Away: comps.opp_strength_l5_avg?.away ?? null,
      nOppHome: comps.n_opponents_observed?.home ?? null,
      nOppAway: comps.n_opponents_observed?.away ?? null,
      scheduleDiffHome: fiTarget?.opponent_quality?.home?.schedule_difficulty_vs_active_mean ?? null,
      scheduleDiffAway: fiTarget?.opponent_quality?.away?.schedule_difficulty_vs_active_mean ?? null,
      rivalry: fiTarget?.rivalry_intelligence?.is_rivalry ? fiTarget.rivalry_intelligence : null,
      cutoff: ctsoFi?.cutoff || fiMatchResult?.dataset?.metadata?.cutoff || null,
      reason: null,
    };
  }

  if (fiTarget?.team_strength) {
    const hElo = fiTarget.team_strength.home?.rating_pre_match ?? null;
    const aElo = fiTarget.team_strength.away?.rating_pre_match ?? null;
    return {
      available: hElo !== null && aElo !== null,
      source: 'FI_NATIVE_WEB',
      ctsoBoundAtL1: false,
      ctsoReason: ctsoReason || 'FI_NOT_BOUND_IN_ARCHIVE',
      supplementSource: null,
      ratingHome: hElo,
      ratingAway: aElo,
      rankHome: fiTarget.team_strength.home?.rank_in_league ?? null,
      rankAway: fiTarget.team_strength.away?.rank_in_league ?? null,
      diffHomeMinusAway: fiTarget.team_strength.diff_home_minus_away ?? null,
      activeLeagueMean: fiTarget.active_league_mean ?? null,
      activeLeagueMeanStatus: fiTarget.active_league_mean_status ?? null,
      expectedScoreHome: fiTarget.team_strength.expected_score_home ?? null,
      expectedScoreAway: fiTarget.team_strength.expected_score_away ?? null,
      oppL5Home: fiTarget.opponent_quality?.home?.opp_strength_l5_avg ?? null,
      oppL5Away: fiTarget.opponent_quality?.away?.opp_strength_l5_avg ?? null,
      nOppHome: fiTarget.opponent_quality?.home?.n_opponents_observed ?? null,
      nOppAway: fiTarget.opponent_quality?.away?.n_opponents_observed ?? null,
      scheduleDiffHome: fiTarget.opponent_quality?.home?.schedule_difficulty_vs_active_mean ?? null,
      scheduleDiffAway: fiTarget.opponent_quality?.away?.schedule_difficulty_vs_active_mean ?? null,
      rivalry: fiTarget.rivalry_intelligence?.is_rivalry ? fiTarget.rivalry_intelligence : null,
      cutoff: fiTarget.date || fiMatchResult?.dataset?.metadata?.cutoff || null,
      reason: null,
    };
  }

  return {
    available: false,
    source: 'UNAVAILABLE',
    ctsoBoundAtL1: false,
    ctsoReason: ctsoReason || 'FI_NOT_BOUND_IN_ARCHIVE',
    supplementSource: null,
    ratingHome: null,
    ratingAway: null,
    rankHome: null,
    rankAway: null,
    diffHomeMinusAway: null,
    activeLeagueMean: null,
    activeLeagueMeanStatus: null,
    expectedScoreHome: null,
    expectedScoreAway: null,
    oppL5Home: null,
    oppL5Away: null,
    nOppHome: null,
    nOppAway: null,
    scheduleDiffHome: null,
    scheduleDiffAway: null,
    rivalry: null,
    cutoff: null,
    reason: fiUnavailableReason || ctsoReason || 'UNAVAILABLE',
  };
}

/**
 * Résout le favori sportif natif (même convention seuil > 0.03 que Statistical Intelligence).
 * Priorise Core V9 `True_Probabilities`, puis `sporting_1x2.value.probabilities` CTSO.
 */
export function resolveCtsoNativeFavorite(matchEntry, coreMatch = null) {
  const tp = coreMatch?.True_Probabilities;
  if (tp && typeof tp.Home_Win === 'number' && typeof tp.Away_Win === 'number') {
    if (tp.Home_Win > tp.Away_Win + 0.03) return 'HOME';
    if (tp.Away_Win > tp.Home_Win + 0.03) return 'AWAY';
    return null;
  }
  const p = matchEntry?.raw?.sporting_1x2?.value?.probabilities;
  if (p && typeof p.PROB_1 === 'number' && typeof p.PROB_2 === 'number') {
    if (p.PROB_1 > p.PROB_2 + 0.03) return 'HOME';
    if (p.PROB_2 > p.PROB_1 + 0.03) return 'AWAY';
  }
  return null;
}

/**
 * Extrait les métriques natives Justice `position_diff` et `points_diff` depuis Core V9
 * (`Risk_Management_Context.Situational_Narrative.{Home_Team|Away_Team}.performance_analysis`,
 * avec repli par champ sur `Analytical_Signals.justice_intelligence.{home|away}`).
 * Conventions natives :
 * - `position_diff = expected_rank − actual_rank` (négatif : classée plus bas qu'attendu)
 * - `points_diff = xpts − actual_points` (positif : déficit de points vs attendu)
 */
export function extractCoreJusticePerformance(coreMatch, matchEntry) {
  if (!coreMatch || !matchEntry || coreMatch.Match_ID !== matchEntry.matchId) {
    return null;
  }
  const sn = coreMatch.Risk_Management_Context?.Situational_Narrative || {};
  const ji = coreMatch.Analytical_Signals?.justice_intelligence || {};
  const buildSide = (perf, justice) => {
    if (!perf && !justice) return null;
    const actualPos = perf?.actual_league_position ?? justice?.actual_position ?? null;
    const positionDiff = perf?.position_diff ?? justice?.position_diff ?? null;
    const pointsDiff = perf?.points_diff ?? justice?.points_diff ?? null;
    const goalsForDiff = perf?.goals_for_diff ?? justice?.goals_for_diff ?? null;
    const goalsAgainstDiff = perf?.goals_against_diff ?? justice?.goals_against_diff ?? null;
    if (
      actualPos === null &&
      positionDiff === null &&
      pointsDiff === null &&
      goalsForDiff === null &&
      goalsAgainstDiff === null
    ) {
      return null;
    }
    return {
      actualPos,
      positionDiff,
      pointsDiff,
      goalsForDiff,
      goalsAgainstDiff,
    };
  };
  const HOME = buildSide(sn.Home_Team?.performance_analysis || null, ji.home || null);
  const AWAY = buildSide(sn.Away_Team?.performance_analysis || null, ji.away || null);
  if (!HOME && !AWAY) return null;
  return { HOME, AWAY };
}

/**
 * Formate le badge compact d'écart de position pour LUCKY / UNDERVALUED uniquement.
 * Préserve strictement le signe natif (`position_diff = expected_rank − actual_rank`).
 */
export function formatJusticePositionDiffTag(justiceStatus, positionDiff) {
  if (typeof positionDiff !== 'number' || !Number.isFinite(positionDiff)) return null;
  const st = String(justiceStatus || '').trim().toUpperCase();
  if (st !== 'LUCKY' && st !== 'UNDERVALUED') return null;
  const sign = positionDiff > 0 ? '+' : '';
  return `${sign}${positionDiff} pl.`;
}

/**
 * Extrait les compléments Core V9 déjà chargés en mémoire (vérifie Match_ID fail-closed).
 */
export function extractCoreSupplementalContext(coreMatch, matchEntry) {
  if (!coreMatch || !matchEntry || coreMatch.Match_ID !== matchEntry.matchId) {
    return null;
  }
  const rmc = coreMatch.Risk_Management_Context || {};
  const anchors = rmc.League_Anchors || null;
  const xPointsSeason = extractCoreJusticePerformance(coreMatch, matchEntry);
  const ks = rmc.Kill_Switch_Diagnostics || null;
  const flags = rmc.Tactical_Red_Flags || null;
  const cal = coreMatch.Calibration_Diagnostics || null;
  const numOrNull = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const blocked = Array.isArray(rmc.Operational_Restrictions?.blocked_markets)
    ? rmc.Operational_Restrictions.blocked_markets
    : [];

  const hasMultipliers = Boolean(
    cal &&
    (numOrNull(cal.trg_multiplier_home) !== null ||
      numOrNull(cal.press_mult_home) !== null ||
      numOrNull(cal.conv_mult_home) !== null ||
      numOrNull(cal.sp_mult_home) !== null ||
      numOrNull(cal.trajectory_home) !== null)
  );

  return {
    source: 'CORE_V9',
    leagueAnchors: anchors ? {
      CORNERS: anchors.median_corners ?? null,
      SHOTS: anchors.median_shots ?? null,
      SOT: anchors.median_sot ?? null,
      THROWS: anchors.mean_throws ?? null,
      FOULS: anchors.median_fouls ?? null,
    } : null,
    xPointsSeason,
    killSwitch: ks ? {
      active: Boolean(ks.active),
      inputValue: ks.input_value ?? null,
      medianOpenness: ks.median_openness ?? null,
      threshold: ks.threshold ?? null,
      margin: ks.margin ?? null,
      defaulted: Boolean(ks.match_openness_defaulted),
    } : null,
    tacticalFlags: flags ? {
      matchOpennessIndex: numOrNull(flags.match_openness_index),
      wastefulnessHome: numOrNull(flags.home_wastefulness_score),
      wastefulnessAway: numOrNull(flags.away_wastefulness_score),
      falseFavoriteScore: numOrNull(flags.false_favorite_score),
      isFalseFavorite: Boolean(flags.IS_FALSE_FAVORITE),
    } : null,
    multipliers: hasMultipliers ? {
      trg: { home: numOrNull(cal.trg_multiplier_home), away: numOrNull(cal.trg_multiplier_away) },
      pressing: { home: numOrNull(cal.press_mult_home), away: numOrNull(cal.press_mult_away) },
      conversion: { home: numOrNull(cal.conv_mult_home), away: numOrNull(cal.conv_mult_away) },
      freeKicks: { home: numOrNull(cal.sp_mult_home), away: numOrNull(cal.sp_mult_away) },
      trajectory: { home: numOrNull(cal.trajectory_home), away: numOrNull(cal.trajectory_away) },
      homeFortress: numOrNull(cal.home_fortress_multiplier),
      defensiveShield: numOrNull(cal.defensive_shield),
      efficiencyBiasCorrection: numOrNull(cal.efficiency_bias_correction),
      lambdaHome: numOrNull(cal.lambda_home),
      lambdaAway: numOrNull(cal.lambda_away),
      rhoDynamic: numOrNull(cal.rho_dynamic),
      confidenceIndex: numOrNull(cal.confidence_index),
    } : null,
    blockedMarkets: blocked,
  };
}

/**
 * Extrait le classement analytique Total (`ANALYTICAL_PRIORITY_ONLY`) et xPts L5
 * depuis Prediction Intelligence avec validation fail-closed `match_id` + `run_id`.
 * Ne fabrique aucun rang pour Team ou H2H.
 */
export function extractPiMatchRankingContext(piMatch, piIndex, expectedRunId, matchEntry) {
  if (!piMatch || !piIndex || !matchEntry) {
    return { available: false, reason: 'ABSENT', entries: [], xptsL5: null, role: null };
  }
  if (expectedRunId && piIndex.run_id !== expectedRunId) {
    return { available: false, reason: 'RUN_ID_MISMATCH', entries: [], xptsL5: null, role: null };
  }
  if (piMatch.match_id !== matchEntry.matchId) {
    return { available: false, reason: 'MATCH_ID_MISMATCH', entries: [], xptsL5: null, role: null };
  }
  const gr = piMatch.match_total_overview?.global_ranking || null;
  const entries = Array.isArray(gr?.entries)
    ? [...gr.entries]
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .map(e => ({
        rank: e.rank,
        family: e.family,
        status: e.status || 'RANKED',
        direction: e.direction,
        probability: typeof e.probability === 'number' ? e.probability : null,
        probabilityUnder: typeof e.probability_under === 'number' ? e.probability_under : null,
        overMinCount: e.event?.over_min_count ?? null,
        underMaxCount: e.event?.under_max_count ?? null,
        leagueAnchor: e.event?.league_anchor ?? null,
        referenceConvention: e.event?.reference_convention ?? null,
      }))
    : [];

  const homeXpts = piMatch.match_context_and_dynamics?.teams_agg_l5?.home?.metrics?.xpts || null;
  const awayXpts = piMatch.match_context_and_dynamics?.teams_agg_l5?.away?.metrics?.xpts || null;

  return {
    available: entries.length > 0 || Boolean(homeXpts || awayXpts),
    source: 'PREDICTION_INTELLIGENCE',
    runId: piIndex.run_id,
    role: gr?.role || 'ANALYTICAL_PRIORITY_ONLY',
    version: gr?.version || null,
    entries,
    entriesByFamily: Object.fromEntries(entries.map(e => [e.family, e])),
    xptsL5: homeXpts || awayXpts ? {
      HOME: homeXpts ? { wma: homeXpts.wma_league ?? homeXpts.wma ?? null, avg: homeXpts.avg_league ?? null } : null,
      AWAY: awayXpts ? { wma: awayXpts.wma_league ?? awayXpts.wma ?? null, avg: awayXpts.avg_league ?? null } : null,
    } : null,
    reason: null,
  };
}

/**
 * Extracts compact bilateral comparison rows from `matches[id].comparisons`
 * preserving exact native operands, units, HOME-minus-AWAY deltas and fallback flags.
 */
export const CTSO_COMPARISON_SPECS = Object.freeze([
  { key: 'sporting_1x2', label: '1X2 (P1 / P2)', group: 'Sportif & Classements', format: 'prob' },
  { key: 'rating_pre_match', label: 'Elo pré-match (FI)', group: 'Sportif & Classements', format: 'num2' },
  { key: 'rank_in_league', label: 'Rang Elo ligue (FI)', group: 'Sportif & Classements', format: 'int' },
  { key: 'rank_global', label: 'Rang global', group: 'Sportif & Classements', format: 'int' },
  { key: 'rank_home', label: 'Rang domicile', group: 'Sportif & Classements', format: 'int' },
  { key: 'rank_away', label: 'Rang extérieur', group: 'Sportif & Classements', format: 'int' },
  { key: 'opp_strength_l5_avg', label: 'Opposition L5 (Elo moy.)', group: 'Opposition & Rendement', format: 'num2' },
  { key: 'n_opponents_observed', label: 'Adversaires L5 observés', group: 'Opposition & Rendement', format: 'int' },
  { key: 'ppg_at_venue', label: 'PPG au lieu', group: 'Opposition & Rendement', format: 'num2' },
  { key: 'ppg_global', label: 'PPG global', group: 'Opposition & Rendement', format: 'num2' },
  { key: 'ppg_home', label: 'PPG domicile', group: 'Opposition & Rendement', format: 'num2' },
  { key: 'ppg_away', label: 'PPG extérieur', group: 'Opposition & Rendement', format: 'num2' },
  { key: 'justice_z_score', label: 'Justice z-score', group: 'Justice, Momentum & Combos', format: 'num3' },
  { key: 'raw_justice_status', label: 'Statut Justice', group: 'Justice, Momentum & Combos', format: 'cat' },
  { key: 'momentum_score', label: 'Momentum score', group: 'Justice, Momentum & Combos', format: 'num3' },
  { key: 'raw_momentum_status', label: 'Statut Momentum', group: 'Justice, Momentum & Combos', format: 'cat' },
  { key: 'canonical_15_combo', label: 'Combo 15', group: 'Justice, Momentum & Combos', format: 'cat' },
]);

export const CTSO_LAMBDA_CONVENTION_LABELS = Object.freeze({
  scientific_attainment: 'Atteinte λ',
  operational_half_up: 'Seuil opérationnel λ',
  scientific_strict_excess: 'Dépassement strict λ',
  scientific_plus_1: 'λ +1',
  scientific_plus_2: 'λ +2',
  scientific_plus_3: 'λ +3',
  operational_plus_1: 'λ +1 (opér.)',
  operational_plus_2: 'λ +2 (opér.)',
  operational_plus_3: 'λ +3 (opér.)',
});

export const CTSO_REPRESENTATION_LABELS = Object.freeze({
  NATIVE_PUBLISHED: 'Publié natif',
  COMPLEMENT: 'Complément',
  EQUIVALENT_LAMBDA: 'Repère λ équivalent',
  BINARY_LABEL: 'Label binaire H2H',
});

export const CTSO_PRODUCER_LABELS = Object.freeze({
  V9_TEAM_B1: 'Modèle équipe B1',
  V9_B1: 'Modèle B1',
  V9_B1_POISSON: 'Modèle Poisson B1',
  V9_B1_SHOTS_SHRUNK: 'Modèle Tirs B1',
  V9_FALLBACK: 'Modèle V9 standard',
  V9_H2H_LOGISTIC: 'Label binaire H2H',
  FE001_CHALLENGER_SUBSTITUTED: 'Modèle FE-001',
  NOT_PRODUCED: 'Non produit',
  RECONCILED: 'Réconcilié',
  HOMOGENEOUS_HOME: 'Domination homogène dom.',
  HOMOGENEOUS_AWAY: 'Domination homogène ext.',
  CROSSED_DOMINANCE: 'Dominance croisée',
  EQUILIBRIUM: 'Équilibre',
  PRIORITY: 'Prioritaire',
  RESERVE: 'Réserve',
  ORDINARY: 'Ordinaire',
  UNAVAILABLE: 'Indisponible',
});

export function formatCtsoProducerLabel(code) {
  if (!code) return '—';
  return CTSO_PRODUCER_LABELS[code] || String(code).replace(/_/g, ' ');
}

export function formatCtsoRepresentationLabel(rep, stage = null) {
  if (rep && CTSO_REPRESENTATION_LABELS[rep]) return CTSO_REPRESENTATION_LABELS[rep];
  if (stage && CTSO_PRODUCER_LABELS[stage]) return CTSO_PRODUCER_LABELS[stage];
  if (rep) return String(rep).replace(/_/g, ' ');
  if (stage) return String(stage).replace(/_/g, ' ');
  return '';
}

/**
 * Libellé lisible utilisateur pour une entrée du catalogue natif L0 (aucun `event_id` technique).
 * Conserve le prédicat exact sans altérer la sémantique.
 */
export function formatNativeCatalogLabel(item, identity, displayTeams = null) {
  if (!item) return '';
  if (item.market === 'LAMBDA') {
    const resolved = displayTeams || resolveCtsoDisplayTeams(identity);
    const team = item.side === 'HOME' ? resolved.HOME : item.side === 'AWAY' ? resolved.AWAY : '';
    const famLabel = CTSO_TICKET_FAMILY_LABELS[item.family] || item.family || '';
    const conv = CTSO_LAMBDA_CONVENTION_LABELS[item.convention] || String(item.convention || 'Repère λ').replace(/_/g, ' ');
    const line = item.line !== null && item.line !== undefined ? ` (${formatLineDot(item.line)})` : '';
    return `${team ? `${team} — ` : ''}${conv} ${famLabel}${line}`.trim();
  }
  return formatHumanSelectionLabel(item, identity, displayTeams);
}

/**
 * Formate un libellé de prédicat lisible en remplaçant les codes bruts par du français concis.
 */
export function formatPredicateHuman(predicate, displayTeams = null) {
  if (!Array.isArray(predicate) || predicate.length < 3) return '';
  const [operand, op, threshold] = predicate;
  const opMap = { GE: '≥', GT: '>', LE: '≤', LT: '<', EQ: '=' };
  const opStr = opMap[op] || op;
  const opLower = String(operand || '').toLowerCase();
  if (opLower === 'home_minus_away' && threshold === 0) {
    const home = displayTeams?.HOME || 'Dom.';
    const away = displayTeams?.AWAY || 'Ext.';
    if (op === 'GT') return `${home} > ${away}`;
    if (op === 'LT') return `${away} > ${home}`;
    if (op === 'EQ') return `${home} = ${away}`;
    if (op === 'GE') return `${home} ≥ ${away}`;
    if (op === 'LE') return `${away} ≥ ${home}`;
  }
  if (opLower.includes('home_more')) {
    return `${displayTeams?.HOME || 'V1'} > ${displayTeams?.AWAY || 'V2'}`;
  }
  if (opLower.includes('away_more')) {
    return `${displayTeams?.AWAY || 'V2'} > ${displayTeams?.HOME || 'V1'}`;
  }
  if (opLower.startsWith('team_home') || opLower.startsWith('home_')) {
    return `${displayTeams?.HOME || 'Dom.'} ${opStr} ${threshold}`;
  }
  if (opLower.startsWith('team_away') || opLower.startsWith('away_')) {
    return `${displayTeams?.AWAY || 'Ext.'} ${opStr} ${threshold}`;
  }
  if (opLower.startsWith('total_') || opLower.startsWith('match_')) {
    return `Total ${opStr} ${threshold}`;
  }
  return `${opStr} ${threshold}`;
}

/**
 * Libellé lisible des codes d'échelle `lambdaTags` (remplace `scientific_plus_1`, etc.).
 */
export function formatLambdaTagLabel(tag) {
  return CTSO_LAMBDA_CONVENTION_LABELS[tag] || String(tag || '').replace(/_/g, ' ');
}

export function formatComparisonOperand(value, format) {
  if (value === null || value === undefined || value === '') return '—';
  if (format === 'cat') return String(value);
  if (format === 'prob') return formatNativeProb(value, 2);
  if (format === 'int') return typeof value === 'number' ? String(value) : String(value);
  if (format === 'num3') return formatNativeNumber(value, 3);
  return formatNativeNumber(value, 2);
}
