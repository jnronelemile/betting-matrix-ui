import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileCode2,
  GitCompare,
  Info,
  Lock,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Users
} from 'lucide-react';
import {
  DIAGNOSTIC_FAMILIES,
  DIAGNOSTIC_FAMILY_META,
  formatDiagCount,
  formatDiagLambda,
  formatDiagMetric,
  formatDiagProbPercent,
  formatDiagProbRaw,
  formatDiagQuantile,
  formatDiagTrendRatio,
  isValidDiagNumber
} from '../../utils/seriesV9DiagnosticLoader.js';

/**
 * Recherche ascendante du conteneur réel de défilement vertical.
 */
function getScrollParent(node) {
  if (typeof window === 'undefined' || !node) return null;
  let parent = node.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return window;
}

const SCOPE_ORDER = {
  OVERALL: 0,
  VENUE_HOME: 1,
  VENUE_AWAY: 2
};

const FAMILY_READABLE_LABELS = {
  TEAM_CORNERS: {
    short: 'Corners',
    full: 'Corners d’équipe',
    unit: 'corners'
  },
  TEAM_SOT: {
    short: 'Tirs cadrés (SOT)',
    full: 'Tirs cadrés d’équipe (SOT)',
    unit: 'tirs cadrés'
  },
  TEAM_SHOTS: {
    short: 'Tirs totaux',
    full: 'Tirs totaux d’équipe',
    unit: 'tirs'
  },
  TEAM_THROWS: {
    short: 'Touches',
    full: 'Touches d’équipe (Throws)',
    unit: 'touches'
  }
};

const SCOPE_READABLE_LABELS = {
  OVERALL: {
    title: 'Historique global (Tous lieux)',
    subtitle: '10 derniers matchs de championnat (domicile et extérieur confondus)'
  },
  VENUE_HOME: {
    title: 'Historique à domicile',
    subtitle: '10 derniers matchs disputés à domicile'
  },
  VENUE_AWAY: {
    title: 'Historique à l’extérieur',
    subtitle: '10 derniers matchs disputés à l’extérieur'
  }
};

const TREND_STATUS_LABELS = {
  AVAILABLE: 'Tendance qualifiée (fenêtre de 5 à 10 matchs ≥ 70% alignée avec le dernier match)',
  NO_QUALIFYING_TREND: 'Aucune fenêtre récente (5 à 10 matchs) n’atteint ≥ 70% dans le sens du dernier match',
  INSUFFICIENT_HISTORY: 'Historique insuffisant (< 5 observations récentes valides)',
  MISSING_RECENT_VALUE: 'Au moins une valeur récente est manquante',
  INVALID_IDENTITY: 'Identité d’équipe absente ou invalide'
};

const PROFILE_STATUS_LABELS = {
  AVAILABLE: 'Profil complet sur la fenêtre récente',
  PARTIAL_INSUFFICIENT_COUNT: 'Profil partiel (1 seule observation : variance et dispersion non définies)',
  INSUFFICIENT_HISTORY: 'Aucune observation valide disponible',
  MISSING_RECENT_VALUE: 'Fenêtre récente incomplète (valeur manquante)',
  INVALID_RECENT_VALUE: 'Valeur récente invalide détectée',
  INVALID_IDENTITY: 'Identité ou orientation historique invalide'
};

const UNAVAILABLE_REASON_META = {
  MISSING_SERIES_RECORD: {
    label: 'MISSING_SERIES_RECORD',
    desc: 'Demi-ligne présente dans le catalogue V9 mais hors des seuils fixes suivis par Series.'
  },
  SERIES_TREND_UNAVAILABLE: {
    label: 'SERIES_TREND_UNAVAILABLE',
    desc: 'Ligne commune évaluée, mais la tendance Series n’est pas qualifiée (ex. NO_QUALIFYING_TREND).'
  },
  V9_FAMILY_UNAVAILABLE: {
    label: 'V9_FAMILY_UNAVAILABLE',
    desc: 'Famille statistique non calculée ou indisponible côté V9.'
  },
  SERIES_PROFILE_UNAVAILABLE: {
    label: 'SERIES_PROFILE_UNAVAILABLE',
    desc: 'Profil de distribution Series indisponible pour ce contexte.'
  },
  DUPLICATE_SERIES_RECORD: {
    label: 'DUPLICATE_SERIES_RECORD',
    desc: 'Doublon détecté dans les enregistrements Series.'
  },
  INVALID_V9_EVENT_CONTRACT: {
    label: 'INVALID_V9_EVENT_CONTRACT',
    desc: 'Contrat d’événement V9 invalide sur la ligne.'
  },
  EMPTY_V9_LINES: {
    label: 'EMPTY_V9_LINES',
    desc: 'Aucune ligne valide présente dans la famille V9.'
  }
};

/**
 * Sous-composant rendant une sous-section historique (`OVERALL` ou `VENUE_HOME`/`VENUE_AWAY`)
 * à l'intérieur d'un des deux grands panneaux de la Zone C.
 */
function HistoricalContextSubSection({ ctx, activeLine }) {
  const trend = ctx.trend || null;
  const prof = ctx.distribution_profile || null;
  const trendAvailable = trend?.status === 'AVAILABLE';
  const profAvailable =
    prof?.status === 'AVAILABLE' || prof?.status === 'PARTIAL_INSUFFICIENT_COUNT';
  const hasZeros = isValidDiagNumber(prof?.zero_count) && prof.zero_count > 0;
  const ctxKey = `${ctx.role}__${ctx.history_scope}`;
  const scopeMeta = SCOPE_READABLE_LABELS[ctx.history_scope] || {
    title: ctx.history_scope,
    subtitle: 'Échantillon historique récent'
  };

  return (
    <article
      data-testid={`diag-context-card-${ctxKey}`}
      className="p-4 sm:p-5 rounded-xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80 flex flex-col gap-4 min-w-0"
    >
      {/* En-tête de la sous-section : Périmètre + Effectif de l'échantillon */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-sans font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white">
            {scopeMeta.title}
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {ctx.history_scope}
          </span>
        </div>

        <div
          data-testid={`diag-profile-counts-${ctxKey}`}
          className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-400"
        >
          <span>
            Échantillon :{' '}
            <strong
              data-testid={`diag-profile-valid-count-${ctxKey}`}
              className="text-slate-900 dark:text-white tabular-nums"
            >
              {formatDiagCount(prof?.valid_count)}
            </strong>
            /<span className="tabular-nums">{formatDiagCount(prof?.recent_count)}</span> matchs
          </span>
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Hist. extrait : <span className="tabular-nums">{formatDiagCount(prof?.history_count)}</span>
          </span>
        </div>
      </div>

      {/* Bloc 1 : Tendance descriptive vs Probabilité V9 correspondante */}
      <div
        data-testid={`diag-trend-block-${ctxKey}`}
        className="grid grid-cols-1 md:grid-cols-2 gap-3"
      >
        {/* Colonne Gauche : Fréquence historique (Tendance descriptive) */}
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400">
              Tendance historique (5–10 matchs)
            </span>
            <span
              data-testid={`diag-trend-status-${ctxKey}`}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                trendAvailable
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {trend?.status || 'UNAVAILABLE'}
            </span>
          </div>

          {trendAvailable ? (
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  data-testid={`diag-trend-direction-${ctxKey}`}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-black tracking-wide shrink-0 ${
                    trend.direction === 'OVER'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-sky-600 text-white'
                  }`}
                >
                  {trend.direction} {formatDiagQuantile(activeLine)}
                </span>
                <span
                  data-testid={`diag-trend-label-${ctxKey}`}
                  className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate"
                  title={trend.label || ''}
                >
                  {trend.label || '—'}
                </span>
              </div>
              <div className="text-right shrink-0">
                <div
                  data-testid={`diag-trend-ratio-${ctxKey}`}
                  className="font-mono tabular-nums font-black text-xl sm:text-2xl text-slate-900 dark:text-white leading-none"
                >
                  {formatDiagTrendRatio(trend)}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                  Fréquence observée
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-1 space-y-1">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Aucune tendance qualifiée (seuil ≥ 70%)
                </span>
                <span
                  data-testid={`diag-trend-ratio-${ctxKey}`}
                  className="font-mono tabular-nums font-bold text-lg text-slate-400 dark:text-slate-500"
                >
                  —
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                {TREND_STATUS_LABELS[trend?.status] || 'Aucune série récente qualifiée.'}
              </p>
            </div>
          )}

          <div
            data-testid={`diag-trend-counts-${ctxKey}`}
            className="pt-2 border-t border-slate-100 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400"
          >
            <span>Fenêtre retenue : <span className="tabular-nums">{formatDiagCount(trend?.window)}</span> matchs</span>
            <span>Récents valides : <span className="tabular-nums">{formatDiagCount(trend?.usable_recent_count)}</span>/10</span>
          </div>
        </div>

        {/* Colonne Droite : Probabilité V9 dans la direction de la tendance */}
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-sans font-semibold text-indigo-600 dark:text-indigo-400">
              Probabilité V9 (direction de tendance)
            </span>
            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
              Modèle Poisson
            </span>
          </div>

          {trendAvailable && isValidDiagNumber(ctx.probability_for_trend_direction) ? (
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                P<sub>V9</sub>({trend.direction} {formatDiagQuantile(activeLine)}) :
              </div>
              <div className="text-right">
                <span
                  data-testid={`diag-trend-prob-pct-${ctxKey}`}
                  className="font-mono tabular-nums font-black text-xl sm:text-2xl text-indigo-600 dark:text-indigo-400 leading-none"
                >
                  {formatDiagProbPercent(ctx.probability_for_trend_direction)}
                </span>
                <span
                  data-testid={`diag-trend-prob-raw-${ctxKey}`}
                  className="block text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1"
                >
                  Valeur exacte : {formatDiagProbRaw(ctx.probability_for_trend_direction)}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Non applicable sans tendance qualifiée
              </span>
              <span
                data-testid={`diag-trend-prob-pct-${ctxKey}`}
                className="font-mono tabular-nums font-bold text-lg text-slate-400 dark:text-slate-500"
              >
                —
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/70 text-[11px] text-slate-500 dark:text-slate-400">
            Distincte de la fréquence descriptive ({trendAvailable ? formatDiagTrendRatio(trend) : '—'})
          </div>
        </div>
      </div>

      {/* Bloc 2 : Distribution descriptive (Moyenne, Médiane et Quantiles Q20 / Q50 / Q80) */}
      <div
        data-testid={`diag-profile-block-${ctxKey}`}
        className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-sans font-bold text-slate-800 dark:text-slate-200">
            Distribution empirique & Plage interquantile descriptive (Q20 – Q50 – Q80)
          </span>
          <span
            data-testid={`diag-profile-status-${ctxKey}`}
            className="text-[10px] font-mono text-slate-500 dark:text-slate-400"
          >
            {prof?.status || ctx.profile_unavailable_reason || 'UNAVAILABLE'}
          </span>
        </div>

        {profAvailable ? (
          <>
            {/* Grille principale à 4 indicateurs prioritaires : Moyenne, Q20, Médiane Q50, Q80 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                <div className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                  Moyenne (μ)
                </div>
                <div
                  data-testid={`diag-profile-mean-${ctxKey}`}
                  className="text-base sm:text-lg font-black tabular-nums text-slate-900 dark:text-white mt-0.5"
                >
                  {formatDiagMetric(prof.mean)}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                <div className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                  Quantile Q20
                </div>
                <div
                  data-testid={`diag-profile-q20-${ctxKey}`}
                  className="text-base sm:text-lg font-bold tabular-nums text-slate-800 dark:text-slate-200 mt-0.5"
                >
                  {formatDiagQuantile(prof.quantiles?.q20)}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/25">
                <div className="text-[10px] font-sans font-bold text-indigo-700 dark:text-indigo-300">
                  Médiane (Q50)
                </div>
                <div
                  data-testid={`diag-profile-q50-${ctxKey}`}
                  className="text-base sm:text-lg font-black tabular-nums text-indigo-700 dark:text-indigo-300 mt-0.5"
                >
                  {formatDiagQuantile(prof.quantiles?.q50)}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                <div className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                  Quantile Q80
                </div>
                <div
                  data-testid={`diag-profile-q80-${ctxKey}`}
                  className="text-base sm:text-lg font-bold tabular-nums text-slate-800 dark:text-slate-200 mt-0.5"
                >
                  {formatDiagQuantile(prof.quantiles?.q80)}
                </div>
              </div>
            </div>

            {/* Ligne secondaire discrète : Écart-type, Variance, Dispersion et Qualité des observations */}
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Écart-type (s) :{' '}
                  <strong
                    data-testid={`diag-profile-std-${ctxKey}`}
                    className="text-slate-700 dark:text-slate-300 tabular-nums"
                  >
                    {formatDiagMetric(prof.standard_deviation)}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Variance (s²) :{' '}
                  <strong
                    data-testid={`diag-profile-var-${ctxKey}`}
                    className="text-slate-700 dark:text-slate-300 tabular-nums"
                  >
                    {formatDiagMetric(prof.variance)}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Dispersion (s²/μ) :{' '}
                  <strong
                    data-testid={`diag-profile-disp-${ctxKey}`}
                    className="text-slate-700 dark:text-slate-300 tabular-nums"
                  >
                    {formatDiagMetric(prof.dispersion_index)}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Manquants : <strong className="tabular-nums">{formatDiagCount(prof.missing_count)}</strong>
                </span>
                <span>•</span>
                <span>
                  Zéros observés :{' '}
                  <strong
                    data-testid={`diag-profile-zero-count-${ctxKey}`}
                    className={hasZeros ? 'text-amber-600 dark:text-amber-400 font-black tabular-nums' : 'text-slate-700 dark:text-slate-300 tabular-nums'}
                  >
                    {formatDiagCount(prof.zero_count)}
                  </strong>
                </span>
                {prof.zero_provenance && (
                  <span
                    data-testid={`diag-profile-zero-prov-${ctxKey}`}
                    title="zero_provenance: UNVERIFIED indique que les valeurs 0 sont conservées dans l'échantillon sans preuve indépendante distinguant un 0 réellement observé d'un 0 imputé en amont."
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      hasZeros
                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    zero_provenance: {prof.zero_provenance}
                  </span>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400 italic py-2">
            {PROFILE_STATUS_LABELS[prof?.status] || 'Profil de distribution indisponible pour ce contexte.'}
          </div>
        )}
      </div>
    </article>
  );
}

export default function TabSeriesV9Diagnostic({
  match,
  diagnosticState,
  loading = false,
  isActiveTab = true
}) {
  const [selectedFamily, setSelectedFamily] = useState('TEAM_CORNERS');
  const [selectedSide, setSelectedSide] = useState('HOME');
  const [selectedLine, setSelectedLine] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [unavReasonFilter, setUnavReasonFilter] = useState('ALL');
  const [unavFamilyFilter, setUnavFamilyFilter] = useState('ALL');

  // Références et état pour le dock sticky de diagnostic
  const rootRef = useRef(null);
  const filtersContainerRef = useRef(null);
  const [isStickyDockVisible, setIsStickyDockVisible] = useState(false);
  const [dockHost, setDockHost] = useState(null);

  const matchDiag = diagnosticState?.matchDiagnostic || null;
  const indexMeta = diagnosticState?.indexMeta || null;

  const comparisons = useMemo(
    () => (Array.isArray(matchDiag?.comparisons) ? matchDiag.comparisons : []),
    [matchDiag]
  );

  // Compteur de lignes par famille pour le côté actif
  const familyCounts = useMemo(() => {
    const counts = {};
    DIAGNOSTIC_FAMILIES.forEach(fam => {
      counts[fam] = comparisons.filter(c => c.family === fam && c.fixture_side === selectedSide).length;
    });
    return counts;
  }, [comparisons, selectedSide]);

  // Famille effective
  const effectiveFamily = useMemo(() => {
    if (comparisons.some(c => c.family === selectedFamily)) {
      return selectedFamily;
    }
    const firstWithData = DIAGNOSTIC_FAMILIES.find(fam => comparisons.some(c => c.family === fam));
    return firstWithData || 'TEAM_CORNERS';
  }, [comparisons, selectedFamily]);

  // Lignes disponibles pour (effectiveFamily, selectedSide)
  const availableLines = useMemo(() => {
    const lines = comparisons
      .filter(c => c.family === effectiveFamily && c.fixture_side === selectedSide)
      .map(c => c.line)
      .filter(isValidDiagNumber);
    return Array.from(new Set(lines)).sort((a, b) => a - b);
  }, [comparisons, effectiveFamily, selectedSide]);

  // Ligne effective
  const effectiveLine = useMemo(() => {
    if (selectedLine !== null && availableLines.includes(selectedLine)) {
      return selectedLine;
    }
    return availableLines.length > 0 ? availableLines[0] : null;
  }, [selectedLine, availableLines]);

  // Comparaison active
  const activeComparison = useMemo(() => {
    if (effectiveLine === null) return null;
    return (
      comparisons.find(
        c =>
          c.family === effectiveFamily &&
          c.fixture_side === selectedSide &&
          c.line === effectiveLine
      ) || null
    );
  }, [comparisons, effectiveFamily, selectedSide, effectiveLine]);

  // Séparation stricte des 4 contextes en 2 groupes (ne jamais les fusionner) :
  // Panneau 1 : TARGET_OWN_COUNTS (OVERALL puis VENUE_*)
  // Panneau 2 : OPPONENT_CONCESSIONS (OVERALL puis VENUE_*)
  const ownContexts = useMemo(() => {
    if (!Array.isArray(activeComparison?.descriptive_contexts)) return [];
    return activeComparison.descriptive_contexts
      .filter(ctx => ctx.role === 'TARGET_OWN_COUNTS')
      .sort((a, b) => (SCOPE_ORDER[a.history_scope] ?? 99) - (SCOPE_ORDER[b.history_scope] ?? 99));
  }, [activeComparison]);

  const opponentContexts = useMemo(() => {
    if (!Array.isArray(activeComparison?.descriptive_contexts)) return [];
    return activeComparison.descriptive_contexts
      .filter(ctx => ctx.role === 'OPPONENT_CONCESSIONS')
      .sort((a, b) => (SCOPE_ORDER[a.history_scope] ?? 99) - (SCOPE_ORDER[b.history_scope] ?? 99));
  }, [activeComparison]);

  // Agrégation des indisponibilités du match
  const unavailableList = useMemo(
    () => (Array.isArray(matchDiag?.unavailable) ? matchDiag.unavailable : []),
    [matchDiag]
  );

  const unavailableSummary = useMemo(() => {
    const byReason = {};
    unavailableList.forEach(item => {
      const r = item?.reason || 'UNKNOWN';
      byReason[r] = (byReason[r] || 0) + 1;
    });
    return byReason;
  }, [unavailableList]);

  const filteredUnavailable = useMemo(() => {
    return unavailableList.filter(item => {
      if (unavReasonFilter !== 'ALL' && item.reason !== unavReasonFilter) return false;
      if (unavFamilyFilter !== 'ALL' && item.family !== unavFamilyFilter) return false;
      return true;
    });
  }, [unavailableList, unavReasonFilter, unavFamilyFilter]);

  // Détection de visibilité pour la barre sticky de diagnostic
  const checkStickyVisibility = useCallback(() => {
    if (!isActiveTab) {
      setIsStickyDockVisible(false);
      return;
    }

    const filtersEl = filtersContainerRef.current;
    const hostEl =
      dockHost ||
      (typeof document !== 'undefined'
        ? document.getElementById('series-diagnostic-sticky-dock')
        : null);

    if (!filtersEl || !hostEl) {
      setIsStickyDockVisible(false);
      return;
    }

    if (!dockHost) {
      setDockHost(hostEl);
    }

    const stickyHeader = hostEl.closest('.sticky') || hostEl.parentElement;
    const headerRect = stickyHeader?.getBoundingClientRect();
    const filtersRect = filtersEl.getBoundingClientRect();
    const rootRect = rootRef.current?.getBoundingClientRect();

    if (!headerRect || !rootRect) return;

    const dockHeight = hostEl.offsetHeight || 0;
    const baseHeaderBottom = headerRect.bottom - dockHeight;

    setIsStickyDockVisible(prevVisible => {
      // Seuil d'apparition : la barre originale est passée sous l'en-tête sticky
      // Hystérésis de 6px pour éviter tout clignotement
      const isPastFilters = prevVisible
        ? filtersRect.bottom < baseHeaderBottom + 6
        : filtersRect.bottom <= baseHeaderBottom;

      // Sortie basse : le contenu de diagnostic est encore dans le viewport
      const isInsideRoot = rootRect.bottom > baseHeaderBottom + 60;

      return isPastFilters && isInsideRoot;
    });
  }, [isActiveTab, dockHost]);

  useEffect(() => {
    if (!isActiveTab) {
      setIsStickyDockVisible(false);
      return;
    }

    const scrollParent = getScrollParent(filtersContainerRef.current || rootRef.current);
    const onScroll = () => {
      checkStickyVisibility();
    };

    checkStickyVisibility();

    if (scrollParent && scrollParent.addEventListener) {
      scrollParent.addEventListener('scroll', onScroll, { passive: true });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (scrollParent && scrollParent.removeEventListener) {
        scrollParent.removeEventListener('scroll', onScroll);
      }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isActiveTab, loading, checkStickyVisibility]);

  // --------------------------------------------------------------------------
  // État 1 : Chargement en cours
  // --------------------------------------------------------------------------
  if (loading || !diagnosticState) {
    return (
      <div
        data-testid="series-v9-diagnostic-loading"
        className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs animate-pulse space-y-4"
      >
        <div className="h-5 w-64 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-24 w-full bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
          <div className="h-64 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // État 2 : Diagnostic non disponible / Ligue non couverte / Refus / Erreur
  // --------------------------------------------------------------------------
  if (!diagnosticState.matched || !matchDiag) {
    const status = diagnosticState.status || 'UNAVAILABLE';
    const isUnsupportedLeague = status === 'UNSUPPORTED_LEAGUE';
    const isContradictory =
      status === 'CONTRADICTORY_IDENTITY' ||
      status === 'AMBIGUOUS_IDENTITY' ||
      status === 'SESSION_MISMATCH' ||
      status === 'INVALID_CONTRACT';

    return (
      <div
        data-testid="series-v9-diagnostic-empty"
        data-diagnostic-status={status}
        className="flex flex-col gap-4"
      >
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitCompare size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="font-sans font-bold text-sm text-slate-900 dark:text-white">
              Diagnostic Série ↔ V9
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Analyse expérimentale — disponibilité temporelle PIT non vérifiée — aucune autorité décisionnelle
          </span>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            isContradictory
              ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
              : 'bg-slate-100/80 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {isContradictory ? (
              <ShieldAlert size={20} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Info size={20} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-sans font-bold text-sm sm:text-base">
                  {isUnsupportedLeague
                    ? 'Ligue hors périmètre du diagnostic Series ↔ V9'
                    : isContradictory
                      ? 'Rejet contractuel ou contradiction de provenance / identité'
                      : 'Diagnostic Series ↔ V9 non disponible pour cette rencontre'}
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                  {status}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-mono break-words">
                {diagnosticState.reason || 'Aucun enregistrement diagnostique disponible.'}
              </p>

              {diagnosticState.refusal && (
                <div className="mt-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 font-mono text-xs">
                  <div className="font-bold text-rose-700 dark:text-rose-300">
                    Motif de refus pipeline : {diagnosticState.refusal.reason}
                  </div>
                </div>
              )}

              {indexMeta && Array.isArray(indexMeta.leagues) && indexMeta.leagues.length > 0 && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/70 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold">Ligues synchronisées dans ce run ({indexMeta.leagues.length}) : </span>
                  <span className="font-mono">
                    {indexMeta.leagues.map(l => `${l.league} (${l.match_count} matchs)`).join(' • ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // État 3 : Match apparié et validé — Organisation UX/UI en 4 Zones (A, B, C, D)
  // --------------------------------------------------------------------------
  const identity = matchDiag.identity || {};
  const join = matchDiag.join || {};
  const v9Block = matchDiag.v9_block || {};
  const v9Prov = matchDiag.v9_provenance || {};
  const seriesMeta = matchDiag.series_metadata || {};
  const descMeta = matchDiag.descriptive_metadata || {};
  const profMeta = matchDiag.profile_metadata || {};

  const v9Data = activeComparison?.v9 || null;
  const lineRecord = v9Data?.line_record || null;
  const lambdaFormatted = formatDiagLambda(v9Data?.lambda);

  const familyReadable = FAMILY_READABLE_LABELS[effectiveFamily] || {
    short: effectiveFamily,
    full: effectiveFamily,
    unit: ''
  };

  const targetTeamName = selectedSide === 'HOME' ? identity.home : identity.away;
  const opponentTeamName = selectedSide === 'HOME' ? identity.away : identity.home;
  const opponentSide = selectedSide === 'HOME' ? 'AWAY' : 'HOME';

  return (
    <div
      ref={rootRef}
      data-testid="series-v9-diagnostic-root"
      data-match-id={identity.match_id}
      className="flex flex-col gap-5 min-w-0"
    >
      {/* =====================================================================
          ZONE A — MATCH ET SÉLECTION DU MARCHÉ
         ===================================================================== */}
      <section
        data-testid="diag-level-1-header"
        aria-label="Zone A : Match et sélection du marché"
        className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3"
      >
        {/* Bandeau supérieur : Résumé du match et marché actif + Mention expérimentale discrète mais explicite */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <GitCompare size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h2 className="font-sans font-bold text-sm sm:text-base text-slate-900 dark:text-white tracking-tight">
              {identity.home} <span className="text-slate-400 font-normal">vs</span> {identity.away}
            </h2>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              {familyReadable.full} — {targetTeamName} ({selectedSide}) — Ligne {formatDiagQuantile(effectiveLine)}
            </span>
          </div>

          {/* Mention principale discrète mais explicite */}
          <div
            data-testid="diag-governance-badges"
            title={`${indexMeta?.classification || 'EXPERIMENTAL_DESCRIPTIVE_ONLY'} • decision_authority: ${indexMeta?.decision_authority || 'NONE'} • ${v9Block.Operational_Status || 'INTERNAL_RESEARCH_ONLY'} • ${join.pit_status || 'PIT_UNVERIFIED'}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25 text-[11px] font-medium shrink-0 self-start xl:self-auto"
          >
            <AlertTriangle size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Analyse expérimentale — disponibilité temporelle PIT non vérifiée — aucune autorité décisionnelle
            </span>
            {/* Attributs techniques invisibles visuellement mais accessibles aux tests contractuels du DOM */}
            <span className="sr-only" data-testid="diag-pit-status-badge">
              {indexMeta?.classification || 'EXPERIMENTAL_DESCRIPTIVE_ONLY'} decision_authority: {indexMeta?.decision_authority || 'NONE'} {v9Block.Operational_Status || 'INTERNAL_RESEARCH_ONLY'} {join.pit_status || 'PIT_UNVERIFIED'}
            </span>
          </div>
        </div>

        {/* Barre de filtres desktop et mobile harmonisée */}
        <div
          ref={filtersContainerRef}
          data-testid="diag-level-2-filters"
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-3"
        >
          {/* 1. Famille statistique */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <label className="text-[11px] font-sans font-semibold text-slate-600 dark:text-slate-400">
              Famille statistique
            </label>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5" role="group" aria-label="Famille statistique">
              {DIAGNOSTIC_FAMILIES.map(fam => {
                const readable = FAMILY_READABLE_LABELS[fam] || { short: fam };
                const isSelected = effectiveFamily === fam;
                const count = familyCounts[fam] || 0;
                return (
                  <button
                    key={fam}
                    type="button"
                    data-no-swipe="true"
                    data-testid={`diag-filter-family-${fam}`}
                    onClick={() => setSelectedFamily(fam)}
                    className={`h-9 px-3 rounded-xl text-xs transition-all border flex items-center justify-between sm:justify-start gap-1.5 whitespace-nowrap cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-slate-900 dark:border-white font-bold shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/70 font-medium'
                    }`}
                  >
                    <span>{readable.short}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        isSelected
                          ? 'bg-slate-700 text-slate-200 dark:bg-slate-200 dark:text-slate-800'
                          : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full lg:w-auto">
            {/* 2. Sélection HOME / AWAY */}
            <div className="flex flex-col gap-1.5 min-w-0 w-full sm:w-auto">
              <label className="text-[11px] font-sans font-semibold text-slate-600 dark:text-slate-400">
                Équipe cible
              </label>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5" role="group" aria-label="Équipe cible">
                {[
                  { side: 'HOME', teamName: identity.home || 'Domicile' },
                  { side: 'AWAY', teamName: identity.away || 'Extérieur' }
                ].map(item => {
                  const isSelected = selectedSide === item.side;
                  return (
                    <button
                      key={item.side}
                      type="button"
                      data-no-swipe="true"
                      data-testid={`diag-filter-side-${item.side}`}
                      onClick={() => setSelectedSide(item.side)}
                      className={`h-9 px-3 rounded-xl text-xs transition-all border flex items-center justify-between sm:justify-start gap-2 whitespace-nowrap cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 font-bold shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/70 font-medium'
                      }`}
                    >
                      <span className="font-sans truncate max-w-[100px] sm:max-w-[130px]">{item.teamName}</span>
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          isSelected
                            ? 'bg-indigo-700 text-indigo-100'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.side}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Ligne sélectionnée */}
            <div className="flex flex-col gap-1.5 min-w-0 w-full sm:w-auto">
              <label className="text-[11px] font-sans font-semibold text-slate-600 dark:text-slate-400">
                Ligne sélectionnée
              </label>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Demi-ligne de marché">
                {availableLines.length > 0 ? (
                  availableLines.map(lineVal => {
                    const isSelected = effectiveLine === lineVal;
                    return (
                      <button
                        key={lineVal}
                        type="button"
                        data-no-swipe="true"
                        data-testid={`diag-filter-line-${lineVal}`}
                        onClick={() => setSelectedLine(lineVal)}
                        className={`h-9 flex-1 sm:flex-initial min-w-[56px] px-3 rounded-xl font-mono tabular-nums text-xs transition-all border text-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 font-black shadow-2xs'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/70 font-semibold'
                        }`}
                      >
                        {formatDiagQuantile(lineVal)}
                      </button>
                    );
                  })
                ) : (
                  <div className="h-9 flex items-center text-xs font-mono text-slate-400">Aucune ligne commune</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {activeComparison ? (
        <>
          {/* =================================================================
              ZONE B — MODÈLE V9 (PANNEAU SYNTHÉTIQUE PLEINE LARGEUR)
             ================================================================= */}
          <section
            data-testid="diag-level-3-v9-panel"
            aria-label="Zone B : Modèle V9"
            className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* 1. Marché, ligne et loi Poisson (4 cols) */}
              <div className="lg:col-span-4 space-y-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Modèle V9 ({lineRecord?.Distribution || 'POISSON'})
                  </span>
                  <span
                    data-testid="diag-v9-family-status"
                    className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    {v9Data?.family_status || 'CALCULATED'}
                  </span>
                </div>
                <h3 className="font-sans font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                  {activeComparison.team} ({activeComparison.fixture_side}) — {familyReadable.full}
                </h3>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                  <span>
                    Seuil :{' '}
                    <strong data-testid="diag-v9-line" className="text-slate-800 dark:text-slate-200">
                      Ligne {formatDiagQuantile(lineRecord?.Line)} (Over ≥ {formatDiagCount(lineRecord?.Over_Event_Min_Count)})
                    </strong>
                  </span>
                  <span>•</span>
                  <span>Catalogue : {lineRecord?.Line_Source || 'INTERNAL_CATALOGUE'}</span>
                </div>
              </div>

              {/* 2. Intensité Poisson Lambda (3 cols) */}
              <div className="lg:col-span-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-sans font-semibold text-slate-600 dark:text-slate-300">
                    Intensité λ (Poisson)
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                    Exact : <span data-testid="diag-v9-lambda-exact" className="tabular-nums">{lambdaFormatted.exact}</span>
                  </div>
                </div>
                <div
                  data-testid="diag-v9-lambda-short"
                  className="font-mono tabular-nums font-black text-2xl sm:text-3xl text-indigo-600 dark:text-indigo-400 tracking-tight"
                >
                  {lambdaFormatted.short}
                </div>
              </div>

              {/* 3. Probabilités Over / Under (5 cols) */}
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Over */}
                <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 font-mono">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      Over {formatDiagQuantile(lineRecord?.Line)}
                    </span>
                    <div className="text-right">
                      <span
                        data-testid="diag-v9-prob-over-pct"
                        className="text-lg sm:text-xl font-black tabular-nums text-emerald-700 dark:text-emerald-300"
                      >
                        {formatDiagProbPercent(lineRecord?.Probability_Over)}
                      </span>
                      <span
                        data-testid="diag-v9-prob-over-raw"
                        className="ml-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400"
                      >
                        ({formatDiagProbRaw(lineRecord?.Probability_Over)})
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{
                        width: isValidDiagNumber(lineRecord?.Probability_Over)
                          ? `${Math.min(100, Math.max(0, lineRecord.Probability_Over * 100))}%`
                          : '0%'
                      }}
                    />
                  </div>
                </div>

                {/* Under */}
                <div className="p-3.5 rounded-xl bg-sky-500/5 border border-sky-500/20 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 font-mono">
                    <span className="text-xs font-bold text-sky-800 dark:text-sky-300">
                      Under {formatDiagQuantile(lineRecord?.Line)}
                    </span>
                    <div className="text-right">
                      <span
                        data-testid="diag-v9-prob-under-pct"
                        className="text-lg sm:text-xl font-black tabular-nums text-sky-700 dark:text-sky-300"
                      >
                        {formatDiagProbPercent(lineRecord?.Probability_Under)}
                      </span>
                      <span
                        data-testid="diag-v9-prob-under-raw"
                        className="ml-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400"
                      >
                        ({formatDiagProbRaw(lineRecord?.Probability_Under)})
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full transition-all duration-300"
                      style={{
                        width: isValidDiagNumber(lineRecord?.Probability_Under)
                          ? `${Math.min(100, Math.max(0, lineRecord.Probability_Under * 100))}%`
                          : '0%'
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================================
              ZONE C — OBSERVATIONS HISTORIQUES (DEUX GRANDS PANNEAUX)
             ================================================================= */}
          <section
            data-testid="diag-level-4-series-panel"
            aria-label="Zone C : Observations historiques Series en deux grands panneaux"
            className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start min-w-0"
          >
            {/* GRAND PANNEAU 1 : PRODUCTION STATISTIQUE DE L'ÉQUIPE CIBLE (TARGET_OWN_COUNTS) */}
            <div
              data-testid="diag-panel-TARGET_OWN_COUNTS"
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col gap-4 min-w-0"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0 mt-0.5">
                    <TrendingUp size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-sans font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                      1. Production statistique de {targetTeamName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Statistiques réalisées par l’équipe cible ({selectedSide}) — <code className="font-mono">TARGET_OWN_COUNTS</code> (<code className="font-mono">TEAM</code>)
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {ownContexts.map(ctx => (
                  <HistoricalContextSubSection
                    key={`${ctx.role}__${ctx.history_scope}`}
                    ctx={ctx}
                    activeLine={activeComparison.line}
                  />
                ))}
              </div>
            </div>

            {/* GRAND PANNEAU 2 : STATISTIQUES CONCÉDÉES PAR L'ADVERSAIRE (OPPONENT_CONCESSIONS) */}
            <div
              data-testid="diag-panel-OPPONENT_CONCESSIONS"
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col gap-4 min-w-0"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0 mt-0.5">
                    <Users size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-sans font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                      2. Statistiques concédées par {opponentTeamName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Statistiques concédées par l’adversaire ({opponentSide}) — <code className="font-mono">OPPONENT_CONCESSIONS</code> (<code className="font-mono">OPPONENT</code>)
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {opponentContexts.map(ctx => (
                  <HistoricalContextSubSection
                    key={`${ctx.role}__${ctx.history_scope}`}
                    ctx={ctx}
                    activeLine={activeComparison.line}
                  />
                ))}
              </div>
            </div>
          </section>
        </>
      ) : (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center font-mono text-xs text-slate-500">
          Aucune comparaison disponible pour la sélection courante.
        </div>
      )}

      {/* =====================================================================
          ZONE D — DÉTAILS AVANCÉS (ACCORDÉON D'AUDIT, STATUTS & INDISPONIBILITÉS)
         ===================================================================== */}
      <section
        data-testid="diag-level-5-advanced"
        aria-label="Zone D : Détails avancés, statuts de jointure, provenance et indisponibilités"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden"
      >
        <button
          type="button"
          data-no-swipe="true"
          data-testid="diag-advanced-toggle"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced(prev => !prev)}
          className="w-full p-4 sm:px-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Database size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
            <div className="min-w-0">
              <span className="font-sans font-bold text-xs sm:text-sm text-slate-900 dark:text-white block">
                Détails avancés : Statuts de jointure, Provenance V9/Series, SHA-256 & Journal des indisponibilités
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                {join.identity_status || 'IDENTITY_MATCHED'} • {join.session_status || 'PATH_SESSION_MATCHED'} • {join.cutoff_status || 'DATE_MATCHED'} • Indisponibilités ({unavailableList.length}) • Refus ({indexMeta?.refusals?.length || 0})
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 font-mono text-xs text-indigo-600 dark:text-indigo-400 font-bold">
            <span>{showAdvanced ? 'Masquer' : 'Déplier'}</span>
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </button>

        {showAdvanced && (
          <div
            data-testid="diag-advanced-content"
            className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 space-y-5 text-xs"
          >
            {/* 1. Bandeau des statuts contractuels exacts (Jointure & Gouvernance) */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-3">
              <div
                data-testid="diag-join-statuses"
                className="flex flex-wrap items-center gap-2 font-mono text-[11px]"
              >
                <span className="text-slate-500 dark:text-slate-400 font-sans font-semibold mr-1">
                  Statuts de jointure :
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-bold">
                  <CheckCircle2 size={11} className="shrink-0" />
                  {join.identity_status || 'IDENTITY_MATCHED'}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {join.session_status || 'PATH_SESSION_MATCHED'}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {join.cutoff_status || 'DATE_MATCHED'}
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-bold">
                  {join.pit_status || 'PIT_UNVERIFIED'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold">
                  {indexMeta?.classification || 'EXPERIMENTAL_DESCRIPTIVE_ONLY'}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                  decision_authority: {indexMeta?.decision_authority || 'NONE'}
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 font-bold">
                  {v9Block.Operational_Status || 'INTERNAL_RESEARCH_ONLY'}
                </span>
              </div>
            </div>

            {/* 2. Provenance V9, Series, Identifiants techniques & Pointeurs JSON */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Identifiants & Provenance V9 */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 space-y-1.5 font-mono">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                  <FileCode2 size={12} /> Identité & Provenance V9
                </div>
                <div className="text-[11px] space-y-1 break-all">
                  <div>
                    <span className="text-slate-400">match_id:</span>{' '}
                    <span data-testid="diag-identity-match-id">{identity.match_id || '—'}</span>
                  </div>
                  <div><span className="text-slate-400">run_id:</span> {v9Prov.run_id || '—'}</div>
                  <div><span className="text-slate-400">feature_event_cutoff:</span> {v9Prov.feature_event_cutoff || '—'}</div>
                  <div><span className="text-slate-400">kickoff_utc:</span> {v9Prov.kickoff_utc || '—'}</div>
                  <div><span className="text-slate-400">prediction_generated_at:</span> {v9Prov.prediction_generated_at || '—'}</div>
                  <div><span className="text-slate-400">input_snapshot_id:</span> {v9Prov.input_snapshot_id || '—'}</div>
                  <div><span className="text-slate-400">matrix_pointer:</span> {matchDiag.matrix_pointer || '—'}</div>
                </div>
              </div>

              {/* Provenance Series & Paramètres de distribution */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 space-y-1.5 font-mono">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <FileCode2 size={12} /> Provenance Series & Contrats
                </div>
                <div className="text-[11px] space-y-1 break-all">
                  <div><span className="text-slate-400">cutoff_date_exclusive:</span> {descMeta.cutoff_date_exclusive || '—'}</div>
                  <div><span className="text-slate-400">season_start:</span> {descMeta.season_start || seriesMeta.target_season_start || '—'}</div>
                  <div><span className="text-slate-400">series_generated_at:</span> {seriesMeta.generated_at || '—'}</div>
                  <div><span className="text-slate-400">source:</span> {seriesMeta.source || '—'}</div>
                  <div>
                    <span className="text-slate-400">profile_metadata:</span> ddof={formatDiagCount(profMeta.variance_ddof)} • quantile={profMeta.quantile_method || '—'}
                  </div>
                  <div><span className="text-slate-400">series_sha256:</span> {matchDiag.series_source?.sha256 || '—'}</div>
                </div>
              </div>

              {/* Pointeurs JSON & Synthèse du Run */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/70 space-y-1.5 font-mono">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <FileCode2 size={12} /> Pointeurs JSON & Synthèse Run
                </div>
                <div className="text-[11px] space-y-1 break-all">
                  <div><span className="text-slate-400">v9.pointer:</span> {v9Data?.pointer || '—'}</div>
                  <div><span className="text-slate-400">mean_anchor:</span> {v9Data?.input_provenance?.mean_anchor || '—'}</div>
                  <div><span className="text-slate-400">std_anchor:</span> {v9Data?.input_provenance?.std_anchor || '—'}</div>
                  <div><span className="text-slate-400">z_scores:</span> {v9Data?.input_provenance?.home_z_score || '—'} / {v9Data?.input_provenance?.away_z_score || '—'}</div>
                  <div><span className="text-slate-400">diagnostic_id:</span> {indexMeta?.diagnostic_id || '—'}</div>
                  <div>
                    <span className="text-slate-400">Run summary:</span> {formatDiagCount(indexMeta?.summary?.identity_matched_count)}/{formatDiagCount(indexMeta?.summary?.matrix_match_count)} matchs • {formatDiagCount(indexMeta?.summary?.comparison_count)} comp. • {formatDiagCount(indexMeta?.summary?.refusal_count)} refus
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Journal détaillé des indisponibilités (unavailable[]) */}
            <div className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h4 className="font-sans font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                    Journal des indisponibilités statistiques du match (<code className="font-mono">unavailable[]</code> : {unavailableList.length})
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Distinction entre les demi-lignes V9 non suivies par Series (<code className="font-mono">MISSING_SERIES_RECORD</code>) et les lignes sans tendance qualifiée (<code className="font-mono">SERIES_TREND_UNAVAILABLE</code>).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    data-no-swipe="true"
                    onClick={() => setUnavReasonFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                      unavReasonFilter === 'ALL'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-slate-900 dark:border-white font-bold'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    Tous ({unavailableList.length})
                  </button>
                  {Object.entries(unavailableSummary).map(([reasonKey, count]) => (
                    <button
                      key={reasonKey}
                      type="button"
                      data-no-swipe="true"
                      data-testid={`diag-unav-filter-${reasonKey}`}
                      onClick={() => setUnavReasonFilter(reasonKey)}
                      className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                        unavReasonFilter === reasonKey
                          ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {reasonKey} ({count})
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {Object.entries(unavailableSummary).map(([reasonKey, count]) => {
                  const meta = UNAVAILABLE_REASON_META[reasonKey] || {
                    label: reasonKey,
                    desc: 'Indisponibilité enregistrée lors du rapprochement.'
                  };
                  return (
                    <div
                      key={reasonKey}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/70 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                          {meta.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {meta.desc}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md font-mono font-black text-xs bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 shrink-0">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span className="text-slate-400 mr-1">Famille :</span>
                {['ALL', ...DIAGNOSTIC_FAMILIES].map(fam => (
                  <button
                    key={fam}
                    type="button"
                    data-no-swipe="true"
                    onClick={() => setUnavFamilyFilter(fam)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      unavFamilyFilter === fam
                        ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 border-slate-800 dark:border-slate-200 font-bold'
                        : 'bg-transparent text-slate-500 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {fam}
                  </button>
                ))}
              </div>

              <div
                data-no-swipe="true"
                className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800"
              >
                <table className="w-full text-left font-mono text-[11px] border-collapse">
                  <thead className="bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 sticky top-0">
                    <tr>
                      <th className="py-2 px-2.5">Famille</th>
                      <th className="py-2 px-2.5">Cible</th>
                      <th className="py-2 px-2.5">Ligne</th>
                      <th className="py-2 px-2.5">Contexte / Détenteur</th>
                      <th className="py-2 px-2.5">Motif (reason)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                    {filteredUnavailable.slice(0, 50).map((u, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                        <td className="py-1.5 px-2.5 font-semibold">{u.family || '—'}</td>
                        <td className="py-1.5 px-2.5">
                          {u.team || '—'} ({u.fixture_side || '—'})
                        </td>
                        <td className="py-1.5 px-2.5">{isValidDiagNumber(u.line) ? formatDiagQuantile(u.line) : '—'}</td>
                        <td className="py-1.5 px-2.5">
                          {u.context || '—'} • {u.owner || '—'} ({u.stat_scope || '—'})
                        </td>
                        <td className="py-1.5 px-2.5">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{u.reason}</span>
                          {u.source_status && (
                            <span className="ml-1 text-slate-400">({u.source_status})</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredUnavailable.length > 50 && (
                  <div className="p-2 text-center font-mono text-[10px] text-slate-400 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
                    Affichage des 50 premières entrées sur {filteredUnavailable.length} filtrées.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          ZONE STICKY DOCK (ACTIVATION AU DÉFILEMENT VIA PORTAL DANS MATCHDASHBOARD)
         ===================================================================== */}
      {isStickyDockVisible && isActiveTab && dockHost && createPortal(
        <div
          data-testid="diag-sticky-bar"
          data-no-swipe="true"
          data-sub-swipe-ignore="true"
          className="w-full px-3 py-1.5 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80 shadow-2xs select-none animate-in fade-in duration-150"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 max-w-full">
            {/* 1. Sélecteur Famille compact */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
              <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1 hidden sm:inline">
                Marché
              </span>
              {DIAGNOSTIC_FAMILIES.map(fam => {
                const readable = FAMILY_READABLE_LABELS[fam] || { short: fam };
                const isSelected = effectiveFamily === fam;
                const count = familyCounts[fam] || 0;
                return (
                  <button
                    key={fam}
                    type="button"
                    data-no-swipe="true"
                    data-testid={`diag-sticky-filter-family-${fam}`}
                    onClick={() => setSelectedFamily(fam)}
                    className={`h-7 px-2.5 rounded-lg text-xs transition-all border flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-slate-900 dark:border-white font-bold shadow-2xs'
                        : 'bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                    }`}
                  >
                    <span>{readable.short}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isSelected ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 2. Sélecteur Équipe Cible & Ligne compacts */}
            <div className="flex items-center gap-2 py-0.5">
              <div className="flex items-center gap-1" role="group" aria-label="Équipe cible sticky">
                {[
                  { side: 'HOME', teamName: identity.home || 'Domicile' },
                  { side: 'AWAY', teamName: identity.away || 'Extérieur' }
                ].map(item => {
                  const isSelected = selectedSide === item.side;
                  return (
                    <button
                      key={item.side}
                      type="button"
                      data-no-swipe="true"
                      data-testid={`diag-sticky-filter-side-${item.side}`}
                      onClick={() => setSelectedSide(item.side)}
                      className={`h-7 px-2.5 rounded-lg text-xs transition-all border flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 font-bold shadow-2xs'
                          : 'bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                      }`}
                    >
                      <span className="font-sans truncate max-w-[85px] sm:max-w-[120px]">{item.teamName}</span>
                      <span
                        className={`font-mono text-[9px] px-1 py-0.2 rounded font-bold ${
                          isSelected
                            ? 'bg-indigo-700 text-indigo-100'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.side}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="text-slate-300 dark:text-slate-700">•</span>

              <div className="flex items-center gap-1" role="group" aria-label="Ligne sélectionnée sticky">
                {availableLines.map(lineVal => {
                  const isSelected = effectiveLine === lineVal;
                  return (
                    <button
                      key={lineVal}
                      type="button"
                      data-no-swipe="true"
                      data-testid={`diag-sticky-filter-line-${lineVal}`}
                      onClick={() => setSelectedLine(lineVal)}
                      className={`h-7 px-2.5 rounded-lg font-mono tabular-nums text-xs transition-all border text-center cursor-pointer min-w-[44px] ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 font-black shadow-2xs'
                          : 'bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold'
                      }`}
                    >
                      {formatDiagQuantile(lineVal)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
        dockHost
      )}
    </div>
  );
}
