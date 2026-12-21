/**
 * Adaptateur pur de présentation — Prediction Intelligence Light (WEB-018 J2/J3)
 *
 * Zéro recalcul métier, zéro score artificiel, zéro altération de statut natif.
 * Transforme les codes contractuels en libellés analytiques lisibles tout en
 * préservant systématiquement les codes originaux et les valeurs sources exactes.
 */

import {
  formatDiscoveryAdmissionLabel,
  formatDiscoveryReasonLabel,
  formatReadableMarketLabel,
  formatUtcShortDateTime,
  getTierBadgeMeta,
  mapTierToAnalyticalTone,
  parseMatchupTeams
} from './predictionIntelligencePresentation.js';
import { parseLightReference } from './piLightLoader.js';

export function formatScalar(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return String(value);
}

export function formatBytesMb(bytes) {
  if (!Number.isFinite(bytes)) return 'taille inconnue';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

/**
 * Formate une probabilité source [0, 1] en pourcentage à 2 décimales par défaut,
 * tout en retournant la valeur source exacte pour l'infobulle et les détails N4.
 */
export function formatLightProbability(prob, decimals = 2) {
  if (prob === null || prob === undefined) {
    return { text: '—', raw: null, isNumeric: false };
  }
  if (typeof prob === 'string') {
    if (prob === 'NOT_AVAILABLE') {
      return { text: 'Non disponible', raw: prob, isNumeric: false };
    }
    const parsed = Number(prob);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      return {
        text: `${(parsed * 100).toFixed(decimals)} %`,
        raw: prob,
        isNumeric: true
      };
    }
    return { text: prob, raw: prob, isNumeric: false };
  }
  if (typeof prob !== 'number' || !Number.isFinite(prob)) {
    return { text: String(prob), raw: String(prob), isNumeric: false };
  }
  if (prob >= 0 && prob <= 1) {
    return {
      text: `${(prob * 100).toFixed(decimals)} %`,
      raw: String(prob),
      isNumeric: true
    };
  }
  return { text: String(prob), raw: String(prob), isNumeric: true };
}

export function formatLightOdds(odds) {
  if (odds === null || odds === undefined) {
    return { text: '—', raw: null };
  }
  if (typeof odds === 'number' && Number.isFinite(odds)) {
    return { text: odds.toFixed(2), raw: String(odds) };
  }
  return { text: String(odds), raw: String(odds) };
}

export function formatShortHash(value, length = 12) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > length ? `${value.slice(0, length)}…` : value;
}

/**
 * Extrait un titre humain lisible depuis un run_id TITANIUM sans altérer l'ID source.
 */
export function parseLightRunTitle(runId) {
  if (!runId || typeof runId !== 'string') {
    return { title: 'RUN inconnu', subtitle: null, raw: runId || '' };
  }
  const stripped = runId.replace(/^Run_matches-to-predict_/, '');
  const [labelPart, stampPart] = stripped.split('___');
  const cleanLabel = (labelPart || stripped).replace(/_/g, ' ');
  const cleanStamp = stampPart ? stampPart.replace(/_/g, ' · ') : null;
  return {
    title: cleanLabel,
    subtitle: cleanStamp,
    raw: runId
  };
}

export function formatLightUtcTimestamp(isoUtc) {
  if (!isoUtc || typeof isoUtc !== 'string') return '—';
  return formatUtcShortDateTime(isoUtc) || isoUtc;
}

/**
 * Taxonomie visuelle des marchés Light (purement présentationnelle).
 */
export function classifyLightMarket(event) {
  const market = String(event?.identity?.market || '');
  const side = String(event?.identity?.side || '').toUpperCase();
  const upper = market.toUpperCase();

  let family = 'CLASSIC';
  let familyLabel = 'Classiques & Buts';
  if (upper.includes('CORNERS')) {
    family = 'CORNERS';
    familyLabel = 'Corners';
  } else if (upper.includes('SOT')) {
    family = 'SOT';
    familyLabel = 'Tirs cadrés (SOT)';
  } else if (upper.includes('SHOTS')) {
    family = 'SHOTS';
    familyLabel = 'Tirs (Shots)';
  } else if (upper.includes('THROWS')) {
    family = 'THROWS';
    familyLabel = 'Touches (Throws)';
  }

  let scope = 'CLASSIC';
  let scopeLabel = 'Marchés classiques';
  if (upper.startsWith('TOTAL_')) {
    scope = 'MATCH_TOTAL';
    scopeLabel = 'Match Total';
  } else if (upper.startsWith('H2H_')) {
    scope = 'H2H_STATS';
    scopeLabel = 'H2H Statistiques';
  } else if (upper.startsWith('TEAM_')) {
    if (side === 'AWAY') {
      scope = 'TEAM_AWAY';
      scopeLabel = 'Team Stats · Extérieur';
    } else {
      scope = 'TEAM_HOME';
      scopeLabel = 'Team Stats · Domicile';
    }
  }

  return {
    family,
    familyLabel,
    scope,
    scopeLabel,
    marketLabel: formatReadableMarketLabel(market),
    marketCode: market
  };
}

export function formatLightSelectionSummary(event) {
  const identity = event?.identity || {};
  const parts = [];
  if (identity.direction) parts.push(identity.direction);
  if (identity.line !== null && identity.line !== undefined) parts.push(String(identity.line));
  const target = identity.team || (identity.side && identity.side !== 'MATCH' ? identity.side : null);
  if (target) parts.push(target);
  return parts.join(' · ') || '—';
}

/**
 * Verdicts IA P1 / effectifs (préserve le code exact).
 */
export function getAiVerdictMeta(verdict, coverage = null) {
  const code = verdict || coverage || 'NOT_REVIEWED';
  switch (code) {
    case 'SUPPORTED':
      return { code, label: 'Soutenu', shortLabel: 'Soutenu', tone: 'strong' };
    case 'CONDITIONAL':
      return { code, label: 'Conditionnel', shortLabel: 'Condit.', tone: 'conditional' };
    case 'MIXED':
      return { code, label: 'Mixte', shortLabel: 'Mixte', tone: 'fragile' };
    case 'CONTRADICTED':
      return { code, label: 'Contredit', shortLabel: 'Contredit', tone: 'contradicted' };
    case 'ABSTAINED':
      return { code, label: 'Abstention IA', shortLabel: 'Abstention', tone: 'insufficient' };
    case 'REVIEWED':
      return { code, label: 'Examiné', shortLabel: 'Examiné', tone: 'conditional' };
    case 'NOT_REVIEWED':
    default:
      return { code, label: 'Non examiné', shortLabel: 'Non exam.', tone: 'insufficient' };
  }
}

export function getPythonTierMeta(tier) {
  if (!tier) {
    return { code: 'NONE', label: 'Non renseigné', tone: 'insufficient' };
  }
  const base = getTierBadgeMeta(tier);
  return {
    code: tier,
    label: base.label,
    tone: mapTierToAnalyticalTone(tier)
  };
}

export function getNativeAdmissionMeta(code) {
  switch (code) {
    case 'VERIFIED_EXACT_ADMISSION':
      return { code, label: 'Admission exacte', shortLabel: 'Admis exact', tone: 'retain' };
    case 'EXACT_EVENT_NOT_ADMITTED':
      return { code, label: 'Hors admission native', shortLabel: 'Non admis', tone: 'none' };
    case 'EXACT_EVENT_SOURCE_MISMATCH':
      return { code, label: 'Écart source exacte', shortLabel: 'Écart source', tone: 'refuse' };
    case 'STREAK_WARNING':
      return { code, label: 'STREAK_WARNING', shortLabel: 'STREAK_WARNING', tone: 'refuse' };
    default:
      return { code: code || 'UNKNOWN', label: code || '—', shortLabel: code || '—', tone: 'none' };
  }
}

export function getConfrontationMeta(position) {
  switch (position) {
    case 'NUANCE':
      return { code: 'NUANCE', label: 'Nuance P1/P0', tone: 'conditional' };
    case 'CONTEST':
      return { code: 'CONTEST', label: 'Contestation P1/P0', tone: 'contradicted' };
    case 'CONFIRM':
    case 'AGREE':
      return { code: position, label: 'Convergence P1/P0', tone: 'strong' };
    default:
      return { code: position || 'NONE', label: position || 'Aucune', tone: 'insufficient' };
  }
}

export function getHubLinkMeta(status) {
  switch (status) {
    case 'MATCHED':
      return { code: 'MATCHED', label: 'Lié HUB', tone: 'retain' };
    case 'UNESTABLISHED':
      return { code: 'UNESTABLISHED', label: 'Non établi', tone: 'none' };
    default:
      return { code: status || 'UNKNOWN', label: status || '—', tone: 'none' };
  }
}

export function getArgumentRoleMeta(role) {
  switch (role) {
    case 'mechanism':
      return {
        role,
        label: 'Mécanisme principal',
        accent: 'var(--pi-dom-pi)',
        wash: 'var(--pi-dom-pi-wash)'
      };
    case 'supporting':
      return {
        role,
        label: 'Arguments de soutien',
        accent: 'var(--pi-st-strong-text)',
        wash: 'var(--pi-st-strong-bg)'
      };
    case 'counter_signals':
      return {
        role,
        label: 'Contre-signaux',
        accent: 'var(--pi-st-contra-text)',
        wash: 'var(--pi-st-contra-bg)'
      };
    case 'limitations':
      return {
        role,
        label: 'Limitations structurelles',
        accent: 'var(--pi-st-frag-text)',
        wash: 'var(--pi-st-frag-bg)'
      };
    case 'dependencies':
      return {
        role,
        label: 'Dépendances & conditions',
        accent: 'var(--pi-dom-expert)',
        wash: 'var(--pi-dom-expert-wash)'
      };
    default:
      return {
        role,
        label: role,
        accent: 'var(--pi-text-secondary)',
        wash: 'var(--pi-bg-well)'
      };
  }
}

const POPULATION_META = Object.freeze({
  NATIVE_SUPPORTED: {
    label: 'Natif · Soutenu P1',
    group: 'native',
    tone: 'strong',
    note: 'Événements admis nativement et soutenus en revue P1.'
  },
  NATIVE_CONDITIONAL: {
    label: 'Natif · Conditionnel P1',
    group: 'native',
    tone: 'conditional',
    note: 'Événements natifs avec verdict conditionnel P1.'
  },
  NATIVE_CONTRADICTED: {
    label: 'Natif · Contredit P1',
    group: 'native',
    tone: 'contradicted',
    note: 'Événements natifs contredits par l’analyse P1.'
  },
  NATIVE_WITHOUT_ESTABLISHED_JUDGMENT: {
    label: 'Natif · Sans jugement établi',
    group: 'native',
    tone: 'insufficient',
    note: 'Événements natifs sans disposition IA établie.'
  },
  NATIVE_LINK_INDETERMINATE: {
    label: 'Natif · Liaison indéterminée',
    group: 'native',
    tone: 'fragile',
    note: 'Liaison exacte au HUB non établie de manière univoque.'
  },
  ANALYTICAL_CANDIDATE: {
    label: 'Candidats analytiques',
    group: 'analytical',
    tone: 'conditional',
    note: 'Événements éligibles à l’examen analytique P1.'
  },
  COMPARATIVE_REVIEW: {
    label: 'Revues comparatives',
    group: 'analytical',
    tone: 'strong',
    note: 'Événements inclus dans des comparaisons entre lignes/marchés.'
  },
  PI_DISCOVERY: {
    label: 'Population Découverte (C)',
    group: 'analytical',
    tone: 'conditional',
    note: 'Événements évalués par la voie découverte C.'
  },
  P0_ONLY_PREQUALIFICATION: {
    label: 'Préqualification P0 seule',
    group: 'analytical',
    tone: 'insufficient',
    note: 'Couverture déterministe Python P0 uniquement.'
  },
  OUTSIDE_NATIVE: {
    label: 'Hors sélection native',
    group: 'analytical',
    tone: 'insufficient',
    note: 'Événements publiés en dehors du flux natif HUB.'
  }
});

export function getPopulationMeta(code) {
  return (
    POPULATION_META[code] || {
      label: code.replace(/_/g, ' '),
      group: 'analytical',
      tone: 'insufficient',
      note: ''
    }
  );
}

const LIGHT_DISCOVERY_REASONS = Object.freeze({
  PI_DISCOVERY_TOTAL_UNDER_RISK_GATE: 'Filtre de risque Total Under (gate natif)',
  PI_DISCOVERY_TOTAL_UNDER_EXACT_SERIES_REQUIRED: 'Série exacte requise pour Total Under',
  PI_DISCOVERY_TOTAL_MARKET_RESTRICTED_OR_UNAVAILABLE: 'Marché Total restreint ou indisponible en découverte',
  PI_LIGHT_NATIVE_RISK_REFUSAL: 'Refus observé par le Risk Manager natif',
  PRODUCTION_AND_CONCESSION_OPPOSE: 'Production équipe et concessions adverses opposées',
  MIXED_DIRECTIONAL_SUPPORT: 'Soutien directionnel mixte',
  STREAK_WARNING: 'STREAK_WARNING (alerte de série)'
});

export function getLightDiscoveryReasonLabel(reason) {
  if (!reason || typeof reason !== 'string') return '—';
  if (LIGHT_DISCOVERY_REASONS[reason]) return LIGHT_DISCOVERY_REASONS[reason];
  return formatDiscoveryReasonLabel(reason);
}

export function getLightDiscoveryDecisionMeta(decision) {
  switch (decision) {
    case 'SELECTED':
      return { code: 'SELECTED', label: 'Sélectionné (Voie C)', shortLabel: 'SELECTED', kind: 'proposal' };
    case 'QUALIFIED':
      return { code: 'QUALIFIED', label: 'Qualifié · Abstention', shortLabel: 'QUALIFIED', kind: 'warning' };
    case 'REFUSED':
      return { code: 'REFUSED', label: 'Refusé (Voie C)', shortLabel: 'REFUSED', kind: 'refuse' };
    case 'NOT_REQUESTED':
      return { code: 'NOT_REQUESTED', label: 'Non sollicité', shortLabel: 'Non sollicité', kind: 'none' };
    default:
      return {
        code: decision || 'UNKNOWN',
        label: formatDiscoveryAdmissionLabel(decision),
        shortLabel: decision || '—',
        kind: 'none'
      };
  }
}

export function getLightProductMeta(code) {
  switch (code) {
    case 'SINGLE_1':
      return { code, label: 'Simple (1 jambe)', shortLabel: 'SINGLE_1' };
    case 'MICRO_2':
      return { code, label: 'Micro Combiné (2 jambes)', shortLabel: 'MICRO_2' };
    default:
      return { code: code || 'UNKNOWN', label: code || 'Produit', shortLabel: code || '—' };
  }
}

export function getLightLaneMeta(code) {
  const c = String(code || '').toLowerCase();
  switch (c) {
    case 'a':
      return {
        code: 'a',
        upper: 'A',
        label: 'Voie A · Baseline',
        shortLabel: 'Voie A',
        description: 'Référence opérationnelle native (Baseline A).'
      };
    case 'b':
      return {
        code: 'b',
        upper: 'B',
        label: 'Voie B · Convergence',
        shortLabel: 'Voie B',
        description: 'Propositions alignées par convergence analytique.'
      };
    case 'c':
      return {
        code: 'c',
        upper: 'C',
        label: 'Voie C · Découverte',
        shortLabel: 'Voie C',
        description: 'Propositions issues des découvertes analytiques Voie C.'
      };
    default:
      return { code: c, upper: c.toUpperCase(), label: `Voie ${c.toUpperCase()}`, shortLabel: `Voie ${c.toUpperCase()}`, description: '' };
  }
}

export function getPortfolioVerdictMeta(verdict, reason) {
  if (verdict === 'NOT_EVALUABLE') {
    return {
      code: verdict,
      label: 'Portefeuille non évaluable',
      tone: 'warning',
      explanation:
        reason === 'NO_EXPLICIT_SELECTION'
          ? 'Aucun ticket n’a été explicitement sélectionné dans selected_ticket_ids : aucune évaluation de risque portefeuille n’est active. Les tableaux ci-dessous décrivent uniquement les chevauchements structurels entre les tickets proposés.'
          : `Évaluation portefeuille non réalisable (${reason || 'motif non précisé'}).`
    };
  }
  if (verdict === 'UNCONFIGURED') {
    return {
      code: verdict,
      label: 'Politique non configurée',
      tone: 'warning',
      explanation: 'Aucune politique de seuils portefeuille n’est configurée pour cette génération.'
    };
  }
  return {
    code: verdict || 'UNKNOWN',
    label: verdict || 'Statut inconnu',
    tone: 'none',
    explanation: reason || ''
  };
}

/**
 * Agrège `coverage.by_league_market` par ligue sans charger aucun fichier `leagues/*.json`.
 */
const normalizeKey = value =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function buildCoverageByLeagueMap(coverage, leaguePaths = [], documents = {}) {
  const rows = Array.isArray(coverage?.by_league_market) ? coverage.by_league_market : [];
  const statsByNorm = new Map();

  for (const row of rows) {
    const key = normalizeKey(row.league);
    if (!key) continue;
    const prev = statsByNorm.get(key) || {
      league: row.league,
      total: 0,
      reviewed: 0,
      abstained: 0,
      notReviewed: 0,
      markets: 0
    };
    prev.total += Number(row.total || 0);
    prev.reviewed += Number(row.REVIEWED || 0);
    prev.abstained += Number(row.ABSTAINED || 0);
    prev.notReviewed += Number(row.NOT_REVIEWED || 0);
    prev.markets += 1;
    statsByNorm.set(key, prev);
  }

  return leaguePaths.map(path => {
    const slug = path.slice(8, -5);
    const stat = statsByNorm.get(normalizeKey(slug)) || {
      league: slug,
      total: 0,
      reviewed: 0,
      abstained: 0,
      notReviewed: 0,
      markets: 0
    };
    return {
      path,
      slug,
      league: stat.league || slug,
      total: stat.total,
      reviewed: stat.reviewed,
      abstained: stat.abstained,
      notReviewed: stat.notReviewed,
      markets: stat.markets,
      bytes: documents[path]?.bytes ?? null
    };
  });
}

const SCOPE_ORDER = Object.freeze({
  MATCH_TOTAL: 0,
  H2H_STATS: 1,
  TEAM_HOME: 2,
  TEAM_AWAY: 3,
  CLASSIC: 4
});

const FAMILY_ORDER = Object.freeze({
  SHOTS: 0,
  SOT: 1,
  CORNERS: 2,
  THROWS: 3,
  CLASSIC: 4
});

/**
 * Regroupe les événements filtrés d'une ligue par Match -> Scope -> Groupe de lignes (`line_group`),
 * sans plafond arbitraire ni altération des identités contractuelles.
 */
export function groupLightLeagueEvents(entries = [], matchById = new Map()) {
  const matchMap = new Map();
  const matchOrder = [];

  for (const [id, ev] of entries) {
    const matchId = ev?.identity?.match_id || 'UNKNOWN_MATCH';
    let matchGroup = matchMap.get(matchId);
    if (!matchGroup) {
      const matchObj = matchById.get(matchId) || null;
      const matchup = matchObj?.matchup || matchId;
      const { homeTeam, awayTeam } = parseMatchupTeams(matchup);
      matchGroup = {
        matchId,
        matchup,
        homeTeam,
        awayTeam,
        league: ev?.identity?.league || matchObj?.league || '',
        kickoffUtc: matchObj?.kickoff_utc || ev?.temporal_status?.kickoff_utc || null,
        matchDate: matchObj?.match_date || null,
        matchObj,
        totalCount: 0,
        reviewedCount: 0,
        admittedCount: 0,
        scopesMap: new Map()
      };
      matchMap.set(matchId, matchGroup);
      matchOrder.push(matchGroup);
    }

    const cls = classifyLightMarket(ev);
    matchGroup.totalCount += 1;
    if (ev?.analyst_ai?.coverage === 'REVIEWED') matchGroup.reviewedCount += 1;
    if (ev?.admitted) matchGroup.admittedCount += 1;

    const scopeKey =
      cls.scope === 'TEAM_HOME' || cls.scope === 'TEAM_AWAY'
        ? `${cls.scope}::${ev?.identity?.team || cls.scopeLabel}`
        : cls.scope;

    let scopeBucket = matchGroup.scopesMap.get(scopeKey);
    if (!scopeBucket) {
      scopeBucket = {
        key: `${matchId}::${scopeKey}`,
        scope: cls.scope,
        title:
          cls.scope === 'TEAM_HOME' || cls.scope === 'TEAM_AWAY'
            ? `${cls.scopeLabel} · ${ev?.identity?.team || ''}`.trim()
            : cls.scopeLabel,
        team: ev?.identity?.team || null,
        lineGroupsMap: new Map()
      };
      matchGroup.scopesMap.set(scopeKey, scopeBucket);
    }

    const lgId =
      ev?.alternatives?.line_group ||
      `${ev?.identity?.market || 'MARKET'}::${ev?.identity?.side || 'MATCH'}::${ev?.identity?.team || ''}`;

    let lineGroup = scopeBucket.lineGroupsMap.get(lgId);
    if (!lineGroup) {
      lineGroup = {
        key: `${matchId}::${lgId}`,
        lineGroupId: ev?.alternatives?.line_group || null,
        market: ev?.identity?.market || '',
        marketLabel: cls.marketLabel,
        family: cls.family,
        team: ev?.identity?.team || null,
        side: ev?.identity?.side || null,
        items: []
      };
      scopeBucket.lineGroupsMap.set(lgId, lineGroup);
    }

    lineGroup.items.push({ id, event: ev, classification: cls });
  }

  return matchOrder.map(m => {
    const scopes = [...m.scopesMap.values()]
      .sort((a, b) => (SCOPE_ORDER[a.scope] ?? 9) - (SCOPE_ORDER[b.scope] ?? 9))
      .map(scope => {
        const lineGroups = [...scope.lineGroupsMap.values()]
          .sort((a, b) => {
            const famDiff = (FAMILY_ORDER[a.family] ?? 9) - (FAMILY_ORDER[b.family] ?? 9);
            if (famDiff !== 0) return famDiff;
            return a.marketLabel.localeCompare(b.marketLabel, 'fr');
          })
          .map(lg => ({
            ...lg,
            items: [...lg.items].sort((a, b) => {
              const lineA = typeof a.event?.identity?.line === 'number' ? a.event.identity.line : Number.POSITIVE_INFINITY;
              const lineB = typeof b.event?.identity?.line === 'number' ? b.event.identity.line : Number.POSITIVE_INFINITY;
              if (lineA !== lineB) return lineA - lineB;
              return String(a.event?.identity?.direction || '').localeCompare(String(b.event?.identity?.direction || ''));
            })
          }));
        return {
          ...scope,
          lineGroups,
          count: lineGroups.reduce((acc, g) => acc + g.items.length, 0)
        };
      });

    return {
      ...m,
      scopes
    };
  });
}

const FACT_CATEGORY_LABELS = Object.freeze({
  model: { category: 'model', label: 'Preuve du modèle', shortTag: 'Modèle' },
  series: { category: 'series', label: 'Diagnostic Series', shortTag: 'Series' },
  l5: { category: 'l5', label: 'Forme L5', shortTag: 'L5' },
  line_history: { category: 'line_history', label: 'Historique de ligne L5', shortTag: 'Hist. L5' },
  observations: { category: 'observations', label: 'Observations statistiques', shortTag: 'Observ.' },
  mechanisms: { category: 'mechanisms', label: 'Mécanismes analytiques', shortTag: 'Mécan.' },
  goal_model: { category: 'goal_model', label: 'Modèle de buts', shortTag: 'Buts' },
  total_context: { category: 'total_context', label: 'Contexte Match Total', shortTag: 'Contexte' },
  tactical: { category: 'tactical', label: 'Indicateurs tactiques', shortTag: 'Tactique' },
  fi: { category: 'fi', label: 'Football Intelligence', shortTag: 'FI' },
  fixture: { category: 'fixture', label: 'Fiche match', shortTag: 'Match' },
  contextual_tables: { category: 'contextual_tables', label: 'Tables contextuelles', shortTag: 'Tables' }
});

/**
 * Traduit une référence contractuelle Light en libellé métier lisible,
 * tout en préservant l'identifiant technique exact (`raw`).
 */
export function formatLightReferenceLabel(ref, { resolvedEvents = {}, indexHint = null } = {}) {
  if (!ref || typeof ref !== 'string') {
    return { label: 'Référence', category: 'unknown', shortTag: 'REF', raw: ref || '' };
  }
  const parsed = parseLightReference(ref);
  if (!parsed) {
    return { label: ref, category: 'unknown', shortTag: 'REF', raw: ref };
  }

  const suffix = Number.isInteger(indexHint) && indexHint > 0 ? ` #${indexHint}` : '';

  if (parsed.kind === 'event') {
    const ev = resolvedEvents[parsed.eventId];
    if (ev?.identity?.market) {
      const mkt = formatReadableMarketLabel(ev.identity.market);
      const sel = formatLightSelectionSummary(ev);
      return {
        label: `${mkt} · ${sel}`,
        category: 'event',
        shortTag: 'Événement',
        raw: ref
      };
    }
    return {
      label: `Voir l'événement${suffix}`,
      category: 'event',
      shortTag: 'Événement',
      raw: ref
    };
  }

  if (parsed.kind === 'p0') {
    return {
      label: `Analyse Python P0${suffix}`,
      category: 'p0',
      shortTag: 'Python P0',
      raw: ref
    };
  }

  if (parsed.kind === 'hub') {
    return {
      label: `Liaison HUB${suffix}`,
      category: 'hub',
      shortTag: 'HUB',
      raw: ref
    };
  }

  const meta = FACT_CATEGORY_LABELS[parsed.factType] || {
    category: parsed.factType,
    label: parsed.factType.replace(/_/g, ' '),
    shortTag: parsed.factType.toUpperCase()
  };

  return {
    label: `${meta.label}${suffix}`,
    category: meta.category,
    shortTag: meta.shortTag,
    raw: ref
  };
}

/**
 * Déduplique les références identiques, exclut optionnellement les événements déjà
 * affichés en cartes comparatives, et numérote proprement les preuves distinctes
 * d'une même catégorie (ex. "Preuve du modèle #1", "Preuve du modèle #2").
 */
export function buildReadableReferenceChips(refs = [], { resolvedEvents = {}, excludeEventIds = [] } = {}) {
  if (!Array.isArray(refs) || refs.length === 0) return [];
  const excluded = new Set(excludeEventIds || []);
  const seen = new Set();
  const unique = [];

  for (const r of refs) {
    if (typeof r !== 'string' || !r) continue;
    if (excluded.has(r) || seen.has(r)) continue;
    seen.add(r);
    unique.push(r);
  }

  const categoryTotals = new Map();
  const parsedItems = unique.map(ref => {
    const base = formatLightReferenceLabel(ref, { resolvedEvents });
    const isResolvedEvent = base.category === 'event' && Boolean(resolvedEvents[ref]?.identity?.market);
    const key = isResolvedEvent ? `resolved_${ref}` : base.category;
    categoryTotals.set(key, (categoryTotals.get(key) || 0) + 1);
    return { ref, key, isResolvedEvent };
  });

  const categoryIndex = new Map();
  return parsedItems.map(({ ref, key, isResolvedEvent }) => {
    const total = categoryTotals.get(key) || 1;
    const nextIdx = (categoryIndex.get(key) || 0) + 1;
    categoryIndex.set(key, nextIdx);
    const info = formatLightReferenceLabel(ref, {
      resolvedEvents,
      indexHint: !isResolvedEvent && total > 1 ? nextIdx : null
    });
    return {
      ref,
      label: info.label,
      category: info.category,
      shortTag: info.shortTag
    };
  });
}

export function getLightDiscoveryPolicyLabel(policy) {
  switch (policy) {
    case 'strict_v1':
      return 'Règles strictes V1';
    case 'NATIVE_TOTAL_UNDER_RULES':
      return 'Règles natives Total Under';
    default:
      return policy || '—';
  }
}

/**
 * Regroupe les incompatibilités Builder (`builder_pair_conflicts`) par match puis
 * par sélection pivot commune, sans transformer ces paires en corrélation statistique.
 */
export function groupBuilderConflictsByMatch(conflicts = [], matchInfoById = new Map(), betLabelFn = id => id) {
  if (!Array.isArray(conflicts) || conflicts.length === 0) return [];
  const byMatch = new Map();

  for (const row of conflicts) {
    const matchId = row?.match_id || 'UNKNOWN_MATCH';
    const pair = Array.isArray(row?.bet_ids) ? row.bet_ids : [];
    let bucket = byMatch.get(matchId);
    if (!bucket) {
      const info = matchInfoById.get(matchId);
      bucket = {
        matchId,
        matchup: info?.matchup || matchId,
        league: info?.league || '',
        pairs: [],
        byBetMap: new Map(),
        uniqueBets: new Set()
      };
      byMatch.set(matchId, bucket);
    }

    bucket.pairs.push(pair);
    if (pair.length >= 2) {
      const [b1, b2] = pair;
      bucket.uniqueBets.add(b1);
      bucket.uniqueBets.add(b2);

      if (!bucket.byBetMap.has(b1)) bucket.byBetMap.set(b1, new Set());
      if (!bucket.byBetMap.has(b2)) bucket.byBetMap.set(b2, new Set());
      bucket.byBetMap.get(b1).add(b2);
      bucket.byBetMap.get(b2).add(b1);
    } else {
      for (const b of pair) bucket.uniqueBets.add(b);
    }
  }

  return [...byMatch.values()]
    .map(m => {
      const bySelection = [...m.byBetMap.entries()]
        .map(([betId, peersSet]) => {
          const conflictingBets = [...peersSet]
            .map(peerId => ({ betId: peerId, label: betLabelFn(peerId) }))
            .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
          return {
            betId,
            label: betLabelFn(betId),
            conflictCount: conflictingBets.length,
            conflictingBets
          };
        })
        .sort((a, b) => b.conflictCount - a.conflictCount || a.label.localeCompare(b.label, 'fr'));

      return {
        matchId: m.matchId,
        matchup: m.matchup,
        league: m.league,
        pairCount: m.pairs.length,
        uniqueBetCount: m.uniqueBets.size,
        bySelection,
        pairs: m.pairs
      };
    })
    .sort((a, b) => b.pairCount - a.pairCount || a.matchup.localeCompare(b.matchup, 'fr'));
}
