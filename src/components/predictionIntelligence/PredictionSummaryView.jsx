import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Info,
  Search
} from 'lucide-react';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  STATISTICAL_MARKET_FAMILIES,
  formatNativeProbability,
  normalizePredictionIntelligenceIndex,
  normalizePredictionIntelligenceSummary
} from '../../utils/predictionIntelligenceLoader';
import {
  formatReadableMarketLabel,
  getTierBadgeMeta,
  getAlignmentSummaryMeta
} from '../../utils/predictionIntelligencePresentation';

export function PredictionSummaryView({
  indexPayload,
  summaryPayload,
  selectedPredictionKey,
  onSelectExtract,
  onInspectInExplorer,
  onGoToExplorer,
  onGoToExpert = null,
  onGoToTickets = null,
  onGoToPortfolio = null
}) {
  const [summaryListTab, setSummaryListTab] = useState('well_supported'); // 'well_supported' | 'fragile' | 'divergences'
  const [summaryScopeFilter, setSummaryScopeFilter] = useState('ALL'); // 'ALL' | 'STATISTICAL' | 'CLASSIC'
  const [summaryQuery, setSummaryQuery] = useState('');
  const [showRunTech, setShowRunTech] = useState(false);

  const normIndex = useMemo(() => normalizePredictionIntelligenceIndex(indexPayload), [indexPayload]);
  const normSummary = useMemo(
    () => normalizePredictionIntelligenceSummary(summaryPayload, indexPayload),
    [summaryPayload, indexPayload]
  );

  const binding = normSummary?.postInferenceBinding || normIndex?.postInferenceBinding || {};
  const coverage = normSummary?.coverageAndMechanisms || {};
  const seriesCounts = coverage.series_signal_state_counts || {};
  const feCounts = coverage.fe001_decision_counts || {};
  const provCounts = coverage.parameter_provenance_counts || {};

  const seriesStats = useMemo(() => {
    const fav = seriesCounts.FAVORABLE_SIGNAL || 0;
    const neu = seriesCounts.NEUTRAL_SIGNAL || 0;
    const unfav = seriesCounts.UNFAVORABLE_SIGNAL || 0;
    const miss = seriesCounts.MISSING_DATA || 0;
    const total = Math.max(1, fav + neu + unfav + miss);
    return {
      fav,
      neu,
      unfav,
      miss,
      total: fav + neu + unfav + miss,
      favPct: (fav / total) * 100,
      neuPct: (neu / total) * 100,
      unfavPct: (unfav / total) * 100,
      missPct: (miss / total) * 100
    };
  }, [seriesCounts]);

  const summaryItems = useMemo(() => {
    if (!normSummary) return [];
    let raw = [];
    if (summaryListTab === 'well_supported') raw = normSummary.wellSupportedCandidates || [];
    else if (summaryListTab === 'fragile') raw = normSummary.fragileOrContradictedHighNominal || [];
    else raw = normSummary.postInferenceDivergences || [];

    const q = summaryQuery.trim().toLowerCase();
    return raw.filter((item) => {
      if (summaryScopeFilter === 'STATISTICAL' && !STATISTICAL_MARKET_FAMILIES.includes(item.market_family)) {
        return false;
      }
      if (summaryScopeFilter === 'CLASSIC' && STATISTICAL_MARKET_FAMILIES.includes(item.market_family)) {
        return false;
      }
      if (q) {
        const hay = [item.matchup, item.league, item.market, item.entity_or_side, item.prediction_key]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [normSummary, summaryListTab, summaryScopeFilter, summaryQuery]);

  const poolCount = binding.validated_pool_count ?? 0;
  const choixCount = binding.choix_finaux_count ?? 0;
  const filteredOutCount = Math.max(0, poolCount - choixCount);
  const campaignSummary = normIndex?.isConsolidated ? summaryPayload?.pi_campaign_summary || null : null;
  const campaignCounts = campaignSummary?.counts || normIndex?.counts || null;
  const campaignWarnings = Array.isArray(campaignSummary?.warnings) ? campaignSummary.warnings : [];

  return (
    <div className="flex flex-col gap-4">
      {/* Bandeau synthétique Campagne Experte / A-B-C / Portefeuille (contrat consolidé uniquement, 0 octet réseau supplémentaire) */}
      {campaignSummary && campaignCounts && (
        <div className="bg-white dark:bg-slate-900 border border-indigo-500/30 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Campagne Consolidée — Expert, Tickets A/B/C &amp; Portefeuille
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                decision_authority: NONE
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {campaignWarnings.map((w) => (
                <span
                  key={w}
                  className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-mono text-[9.5px] font-bold"
                >
                  {w}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Couverture Experte</div>
              <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 flex flex-wrap gap-x-2 gap-y-0.5">
                <span><strong className="text-emerald-600 dark:text-emerald-400">{campaignCounts.composed_in_generations ?? 0}</strong> composés</span>
                <span><strong className="text-amber-600 dark:text-amber-400">{campaignCounts.sealed_not_composed ?? 0}</strong> scellés non comp.</span>
                <span><strong>{campaignCounts.pending_in_scope ?? 0}</strong> en attente</span>
                <span><strong>{campaignCounts.outside_scope ?? 0}</strong> hors scope</span>
              </div>
              {onGoToExpert && (
                <button
                  type="button"
                  onClick={onGoToExpert}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline self-start"
                >
                  <span>Ouvrir Campagne Experte</span>
                  <ArrowRight size={12} />
                </button>
              )}
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Voies A / B / C &amp; Découvertes</div>
              <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 flex flex-wrap gap-x-2.5 gap-y-0.5">
                <span>Baseline A: <strong>{campaignCounts.baseline_a_operational_tickets ?? '—'}</strong></span>
                <span>B/C uniques: <strong className="text-indigo-600 dark:text-indigo-400">{campaignCounts.unique_bc_tickets ?? 0}</strong></span>
                <span>Découv. C: <strong>{campaignCounts.discoveries_selected ?? 0}</strong> sel. / <strong>{campaignCounts.discoveries_qualified ?? 0}</strong> qual.</span>
              </div>
              {onGoToTickets && (
                <button
                  type="button"
                  onClick={onGoToTickets}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline self-start"
                >
                  <span>Ouvrir Tickets A/B/C &amp; Découvertes</span>
                  <ArrowRight size={12} />
                </button>
              )}
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Portefeuille Consultatif</div>
              <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 flex flex-wrap gap-x-2.5 gap-y-0.5">
                <span>Générations: <strong>{campaignCounts.verified_generations ?? 0}</strong></span>
                <span>Inter-vagues: <strong className="text-amber-600 dark:text-amber-400">{campaignSummary.cross_wave_portfolio_status || 'NOT_CHAINED'}</strong></span>
                <span>Hist.: <strong>{campaignCounts.historical_singles ?? 0}</strong></span>
              </div>
              {onGoToPortfolio && (
                <button
                  type="button"
                  onClick={onGoToPortfolio}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline self-start"
                >
                  <span>Ouvrir Portefeuille</span>
                  <ArrowRight size={12} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 4 tuiles KPI analytiques compactes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col justify-between gap-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Couverture du RUN</div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {normIndex?.matchCount ?? 0}
            </span>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              matchs · <strong>{normIndex?.leagues?.length ?? 0}</strong> ligues
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToExplorer}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline self-start"
          >
            <span>Explorer les ligues</span>
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col justify-between gap-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Sélection Post-Inférence</div>
          <div className="flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-extrabold text-slate-900 dark:text-white">{poolCount}</span>
            <span className="text-xs text-slate-400">→</span>
            <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">{choixCount}</span>
            <span className="text-[11px] font-sans text-slate-500">CHOIX_FINAUX</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Pool validé → sélection finale ({filteredOutCount} écarté(s) en aval)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Signaux Diagnostic Series</span>
            <span className="font-mono">{seriesStats.total.toLocaleString('fr-FR')}</span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
            <div style={{ width: `${seriesStats.favPct}%` }} className="bg-emerald-500" title={`Favorable: ${seriesStats.fav}`} />
            <div style={{ width: `${seriesStats.neuPct}%` }} className="bg-slate-400" title={`Neutre: ${seriesStats.neu}`} />
            <div style={{ width: `${seriesStats.unfavPct}%` }} className="bg-rose-500" title={`Défavorable: ${seriesStats.unfav}`} />
            <div style={{ width: `${seriesStats.missPct}%` }} className="bg-slate-200 dark:bg-slate-700" title={`Absent: ${seriesStats.miss}`} />
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
            <span><strong className="text-emerald-600 dark:text-emerald-400">{seriesStats.fav.toLocaleString('fr-FR')}</strong> Fav</span>
            <span><strong>{seriesStats.neu.toLocaleString('fr-FR')}</strong> Neu</span>
            <span><strong className="text-rose-600 dark:text-rose-400">{seriesStats.unfav.toLocaleString('fr-FR')}</strong> Déf</span>
            <span><strong>{seriesStats.miss.toLocaleString('fr-FR')}</strong> Abs</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col justify-between gap-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">FE-001 &amp; Provenance</div>
          <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 flex items-center justify-between">
            <span>FE-001 Substitué / V9</span>
            <strong>{(feCounts.SUBSTITUTED ?? 0)} / {(feCounts.V9_FALLBACK ?? 0)}</strong>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 flex items-center justify-between">
            <span>Capture V3 / Snapshot</span>
            <strong>
              {(provCounts.NATIVE_CAPTURE_V3 ?? 0).toLocaleString('fr-FR')} / {(provCounts.VERIFIED_SNAPSHOT_RECONSTRUCTED ?? 0).toLocaleString('fr-FR')}
            </strong>
          </div>
        </div>
      </div>

      {/* Détails techniques du RUN repliés par défaut (L3 AUC + limites épistémiques) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 shadow-sm">
        <button
          type="button"
          onClick={() => setShowRunTech((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
        >
          {showRunTech ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Info size={13} />
          <span>
            Détails techniques du RUN : opérandes L3 AUC (buts) &amp; limites épistémiques ({normSummary?.informationalLimits?.length || 0})
          </span>
        </button>

        {showRunTech && (
          <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Opérandes L3 AUC — Marchés de buts uniquement (dépendance stat. : NONE)
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px] bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
                {Object.entries(coverage.l3_goal_auc_operand_categories || {}).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="truncate text-slate-600 dark:text-slate-400" title={k}>{k}</span>
                    <strong className="text-slate-900 dark:text-slate-100">{v}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Limites informationnelles du RUN
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {(normSummary?.informationalLimits || []).map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Table analytique des extraits synthétiques non exhaustifs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Extraits partiels du rapport (non exhaustifs)
              </h2>
              <p className="text-[11px] text-slate-500">
                Sélection synthétique du consolidateur (statistiques en tête). Pour consulter l&apos;analyse exhaustive des {indexPayload?.leagues?.length ?? 0} ligues, utilisez l&apos;Explorateur.
              </p>
            </div>
            <div className="relative w-full md:w-64">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={summaryQuery}
                onChange={(e) => setSummaryQuery(e.target.value)}
                placeholder="Filtrer les extraits..."
                aria-label="Filtrer les extraits de la synthèse"
                className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'well_supported', label: `Bien soutenus (${normSummary?.wellSupportedCandidates?.length || 0})` },
                { id: 'fragile', label: `Nominaux fragiles (${normSummary?.fragileOrContradictedHighNominal?.length || 0})` },
                { id: 'divergences', label: `Divergences Post-Inférence (${normSummary?.postInferenceDivergences?.length || 0})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSummaryListTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    summaryListTab === tab.id
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {[
                { id: 'ALL', label: 'Tous' },
                { id: 'STATISTICAL', label: 'Statistiques' },
                { id: 'CLASSIC', label: 'Classiques' }
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSummaryScopeFilter(s.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                    summaryScopeFilter === s.id
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Vue tableau desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3">Match &amp; Ligue</th>
                <th className="py-2.5 px-3">Marché / Cible</th>
                <th className="py-2.5 px-3">Dir. / Ligne</th>
                <th className="py-2.5 px-3 text-right">Prob. native</th>
                <th className="py-2.5 px-3">Soutien</th>
                <th className="py-2.5 px-3">Post-Inférence</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {summaryItems.map((item) => {
                const prob = formatNativeProbability(item.probability);
                const tierMeta = getTierBadgeMeta(item.qualitative_tier);
                const alignMeta = getAlignmentSummaryMeta(
                  item.alignment_category,
                  item.in_validated_pool,
                  item.in_choix_finaux
                );
                const isSelected = selectedPredictionKey === item.prediction_key;

                return (
                  <tr
                    key={item.prediction_key}
                    onClick={() => onSelectExtract(item)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-500/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <LeagueLogo league={item.league} size="xs" className="shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
                            {item.matchup}
                          </div>
                          <div className="text-[10px] text-slate-500">{getLeagueDisplayName(item.league)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatReadableMarketLabel(item.market)}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {item.entity_or_side} · {item.probabilistic_stage}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.direction}{item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap" title={prob.rawText}>
                      {prob.percentText}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.className}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${tierMeta.dotClass}`} />
                        {tierMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${alignMeta.className}`}>
                        {alignMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectInExplorer(item);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        <span>Inspecter dans la ligue</span>
                        <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Vue mobile compacte */}
        <div className="md:hidden divide-y divide-slate-200/80 dark:divide-slate-800">
          {summaryItems.map((item) => {
            const prob = formatNativeProbability(item.probability);
            const tierMeta = getTierBadgeMeta(item.qualitative_tier);
            const alignMeta = getAlignmentSummaryMeta(
              item.alignment_category,
              item.in_validated_pool,
              item.in_choix_finaux
            );

            return (
              <div
                key={item.prediction_key}
                onClick={() => onSelectExtract(item)}
                className="p-3 flex flex-col gap-1.5 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 truncate">
                      {getLeagueDisplayName(item.league)} · {item.matchup}
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {formatReadableMarketLabel(item.market)} · {item.entity_or_side} · {item.direction}
                      {item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-slate-100 shrink-0">
                    {prob.percentText}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.className}`}>
                      {tierMeta.label}
                    </span>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${alignMeta.className}`}>
                      {alignMeta.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectInExplorer(item);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400"
                  >
                    <span>Explorer</span>
                    <ArrowRight size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {summaryItems.length === 0 && (
          <div className="p-6 text-center text-xs text-slate-500">
            Aucun extrait ne correspond à ce filtre.
          </div>
        )}
      </div>
    </div>
  );
}
