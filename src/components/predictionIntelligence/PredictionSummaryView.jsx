import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  STATISTICAL_MARKET_FAMILIES,
  formatNativeProbability,
  normalizePredictionIntelligenceIndex,
  normalizePredictionIntelligenceSummary
} from '../../utils/predictionIntelligenceLoader';
import {
  formatReadableMarketLabel,
  formatPlainProbabilityPercent,
  getTierBadgeMeta,
  getAlignmentSummaryMeta,
  mapTierToAnalyticalTone,
  mapAlignmentToOperationalTone
} from '../../utils/predictionIntelligencePresentation';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiFilterChip,
  PiInspectButton,
  PiLocalProposalBadge,
  PiNativeProbability,
  PiOperationalBadge,
  PiPrimaryButton,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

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
  const hasCampaign = Boolean(campaignSummary && campaignCounts);

  const wellSupportedCount = normSummary?.wellSupportedCandidates?.length || 0;
  const fragileCount = normSummary?.fragileOrContradictedHighNominal?.length || 0;
  const divergencesCount = normSummary?.postInferenceDivergences?.length || 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Hero analytique 2 colonnes Desktop (RUN déterministe à gauche + Campagne Consolidée à droite si disponible) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className={hasCampaign ? 'xl:col-span-7 flex' : 'xl:col-span-12 flex'}>
          <PiDomainCard
            domain="pi"
            title="Synthèse analytique du RUN"
            headerRight={
              <PiPrimaryButton onClick={onGoToExplorer} className="px-2.5 py-1 text-[11px]">
                <span>Explorer les ligues</span>
                <ArrowRight size={12} />
              </PiPrimaryButton>
            }
            className="w-full flex flex-col"
          >
            <div className="p-3.5 flex-1 flex flex-col divide-y divide-[var(--pi-border-subtle)] text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-3 sm:divide-x sm:divide-[var(--pi-border-subtle)]">
                <div className="flex flex-col justify-between gap-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Couverture du RUN
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-extrabold font-mono tabular-nums text-[var(--pi-text-primary)]">
                      {normIndex?.matchCount ?? 0}
                    </span>
                    <span className="text-[11.5px] text-[var(--pi-text-secondary)]">
                      matchs · <strong>{normIndex?.leagues?.length ?? 0}</strong> ligues
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">
                    Couverture analytique exhaustive
                  </div>
                </div>

                <div className="sm:pl-4 flex flex-col justify-between gap-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Qualité du soutien (non calibré)
                  </div>
                  <div className="font-mono tabular-nums text-[12px] text-[var(--pi-text-secondary)] flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      <strong className="text-[var(--pi-st-strong-text)]">{wellSupportedCount}</strong> sout.
                    </span>
                    <span>
                      <strong className="text-[var(--pi-st-frag-text)]">{fragileCount}</strong> frag.
                    </span>
                    <span>
                      <strong className="text-[var(--pi-st-contra-text)]">{divergencesCount}</strong> div.
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">
                    Descripteurs qualitatifs — non prédictifs
                  </div>
                </div>

                <div className="sm:pl-4 flex flex-col justify-between gap-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Sélection Post-Inférence
                  </div>
                  <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span className="text-lg font-extrabold text-[var(--pi-text-primary)]">{poolCount}</span>
                    <span className="text-xs text-[var(--pi-text-muted)]">→</span>
                    <span className="text-lg font-extrabold text-[var(--pi-op-retain-text)]">{choixCount}</span>
                    <span className="text-[10px] font-sans font-semibold text-[var(--pi-text-muted)]">CHOIX_FINAUX</span>
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">
                    Pool validé → finale ({filteredOutCount} écarté(s))
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 sm:divide-x sm:divide-[var(--pi-border-subtle)]">
                <div className="flex flex-col justify-between gap-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    <span>Signaux Diagnostic Series</span>
                    <span className="font-mono tabular-nums text-[var(--pi-text-primary)]">
                      {seriesStats.total.toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[11.5px] font-mono tabular-nums text-[var(--pi-text-secondary)]">
                    <span><strong className="text-[var(--pi-st-strong-text)]">{seriesStats.fav.toLocaleString('fr-FR')}</strong> Fav</span>
                    <span><strong>{seriesStats.neu.toLocaleString('fr-FR')}</strong> Neu</span>
                    <span><strong className="text-[var(--pi-st-contra-text)]">{seriesStats.unfav.toLocaleString('fr-FR')}</strong> Déf</span>
                    <span><strong className="text-[var(--pi-text-muted)]">{seriesStats.miss.toLocaleString('fr-FR')}</strong> Abs</span>
                  </div>
                </div>

                <div className="sm:pl-4 flex flex-col justify-between gap-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    FE-001 &amp; Provenance
                  </div>
                  <div className="text-[11.5px] font-mono tabular-nums text-[var(--pi-text-secondary)] flex items-center justify-between">
                    <span>FE-001 Substitué / V9</span>
                    <strong className="text-[var(--pi-text-primary)]">
                      {feCounts.SUBSTITUTED ?? 0} / {feCounts.V9_FALLBACK ?? 0}
                    </strong>
                  </div>
                  <div className="text-[11.5px] font-mono tabular-nums text-[var(--pi-text-secondary)] flex items-center justify-between">
                    <span>Capture V3 / Snapshot</span>
                    <strong className="text-[var(--pi-text-primary)]">
                      {(provCounts.NATIVE_CAPTURE_V3 ?? 0).toLocaleString('fr-FR')} / {(provCounts.VERIFIED_SNAPSHOT_RECONSTRUCTED ?? 0).toLocaleString('fr-FR')}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </PiDomainCard>
        </div>

        {hasCampaign && (
          <div className="xl:col-span-5 flex">
            <PiDomainCard
              domain="expert"
              title="Campagne Consolidée — Expert, Tickets & Portefeuille"
              className="w-full flex flex-col"
            >
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2 text-xs">
                <div className="flex flex-col divide-y divide-[var(--pi-border-subtle)]">
                  <div className="pb-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                        Couverture Experte
                      </div>
                      <div className="font-mono text-[11px] text-[var(--pi-text-secondary)] flex flex-wrap gap-x-2.5 gap-y-0.5 mt-0.5">
                        <span><strong className="text-[var(--pi-st-strong-text)]">{campaignCounts.composed_in_generations ?? 0}</strong> comp.</span>
                        <span><strong className="text-[var(--pi-warn-text)]">{campaignCounts.sealed_not_composed ?? 0}</strong> scellés</span>
                        <span><strong>{campaignCounts.pending_in_scope ?? 0}</strong> attente</span>
                        <span><strong>{campaignCounts.outside_scope ?? 0}</strong> hors scope</span>
                      </div>
                    </div>
                    {onGoToExpert && (
                      <PiSecondaryButton onClick={onGoToExpert} className="px-2.5 py-1 text-[11px] shrink-0">
                        <span>Campagne</span>
                        <ArrowRight size={11} />
                      </PiSecondaryButton>
                    )}
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                        Voies A / B / C &amp; Découvertes
                      </div>
                      <div className="font-mono text-[11px] text-[var(--pi-text-secondary)] flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-0.5">
                        <span>Baseline A: <strong className="text-[var(--pi-text-primary)]">{campaignCounts.baseline_a_operational_tickets ?? '—'}</strong></span>
                        <PiLocalProposalBadge>
                          B/C uniques: {campaignCounts.unique_bc_tickets ?? 0}
                        </PiLocalProposalBadge>
                        <span>
                          Découv. C: <strong>{campaignCounts.discoveries_selected ?? 0}</strong>/{campaignCounts.discoveries_qualified ?? 0}
                        </span>
                      </div>
                    </div>
                    {onGoToTickets && (
                      <PiSecondaryButton onClick={onGoToTickets} className="px-2.5 py-1 text-[11px] shrink-0">
                        <span>Tickets</span>
                        <ArrowRight size={11} />
                      </PiSecondaryButton>
                    )}
                  </div>

                  <div className="pt-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                        Portefeuille Consultatif
                      </div>
                      <div className="font-mono text-[11px] text-[var(--pi-text-secondary)] flex flex-wrap gap-x-2.5 gap-y-0.5 mt-0.5">
                        <span>Générations: <strong className="text-[var(--pi-text-primary)]">{campaignCounts.verified_generations ?? 0}</strong></span>
                        <span>Inter-vagues: <strong className="text-[var(--pi-warn-text)]">{campaignSummary.cross_wave_portfolio_status || 'NOT_CHAINED'}</strong></span>
                        <span>Hist.: <strong>{campaignCounts.historical_singles ?? 0}</strong></span>
                      </div>
                    </div>
                    {onGoToPortfolio && (
                      <PiSecondaryButton onClick={onGoToPortfolio} className="px-2.5 py-1 text-[11px] shrink-0">
                        <span>Portefeuille</span>
                        <ArrowRight size={11} />
                      </PiSecondaryButton>
                    )}
                  </div>
                </div>

                {campaignWarnings.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-2 border-t border-[var(--pi-border-subtle)] font-mono text-[10px] text-[var(--pi-warn-text)]">
                    {campaignWarnings.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>
                )}
              </div>
            </PiDomainCard>
          </div>
        )}
      </div>

      {/* Détails techniques du RUN (Niveau 4 replié par défaut) */}
      <PiSurfacePanel className="px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <PiTechnicalButton expanded={showRunTech} onClick={() => setShowRunTech((prev) => !prev)}>
            <span>
              Détails techniques du RUN : opérandes L3 AUC (buts) &amp; limites épistémiques ({normSummary?.informationalLimits?.length || 0})
            </span>
          </PiTechnicalButton>
        </div>

        {showRunTech && (
          <div className="mt-2.5 pt-2.5 border-t border-[var(--pi-border-subtle)] grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
            <PiWell className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1.5">
                Opérandes L3 AUC — Marchés de buts uniquement (dépendance stat. : NONE)
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                {Object.entries(coverage.l3_goal_auc_operand_categories || {}).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[var(--pi-text-muted)]" title={k}>{k}</span>
                    <strong className="text-[var(--pi-text-primary)]">{v}</strong>
                  </div>
                ))}
              </div>
            </PiWell>

            <PiWell className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1.5">
                Limites informationnelles du RUN
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[var(--pi-text-secondary)]">
                {(normSummary?.informationalLimits || []).map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </PiWell>
          </div>
        )}
      </PiSurfacePanel>

      {/* Table analytique des extraits synthétiques non exhaustifs */}
      <PiDomainCard
        domain="det"
        title="Extraits analytiques du RUN (non exhaustifs)"
        headerRight={
          <span className="text-[11px] font-mono text-[var(--pi-text-muted)]">
            {summaryItems.length} affiché(s)
          </span>
        }
        className="overflow-hidden"
      >
        <div className="p-3 border-b border-[var(--pi-border-subtle)] flex flex-col gap-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--pi-text-muted)]">
              Sélection synthétique du consolidateur (statistiques en tête). Pour consulter l&apos;analyse exhaustive des{' '}
              <strong className="text-[var(--pi-text-primary)]">{indexPayload?.leagues?.length ?? 0}</strong> ligues, utilisez l&apos;Explorateur.
            </p>
            <div className="relative w-full md:w-64 shrink-0">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
              <input
                type="text"
                value={summaryQuery}
                onChange={(e) => setSummaryQuery(e.target.value)}
                placeholder="Filtrer les extraits..."
                aria-label="Filtrer les extraits de la synthèse"
                className="pi-control-field w-full h-8 pl-8 pr-2.5 text-xs placeholder:text-[var(--pi-text-dim)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Catégories d'extraits" className="pi-tab-list inline-flex flex-wrap items-center gap-0.5">
              {[
                { id: 'well_supported', label: 'Bien soutenus', count: wellSupportedCount },
                { id: 'fragile', label: 'Nominaux fragiles', count: fragileCount },
                { id: 'divergences', label: 'Divergences Post-Inférence', count: divergencesCount }
              ].map((tab) => (
                <PiTabButton
                  key={tab.id}
                  active={summaryListTab === tab.id}
                  count={tab.count}
                  onClick={() => setSummaryListTab(tab.id)}
                  className="px-2.5 py-1 text-xs"
                >
                  {tab.label}
                </PiTabButton>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { id: 'ALL', label: 'Tous' },
                { id: 'STATISTICAL', label: 'Statistiques' },
                { id: 'CLASSIC', label: 'Classiques' }
              ].map((s) => (
                <PiFilterChip
                  key={s.id}
                  selected={summaryScopeFilter === s.id}
                  onClick={() => setSummaryScopeFilter(s.id)}
                  className="px-2.5 py-1 text-[11px]"
                >
                  {s.label}
                </PiFilterChip>
              ))}
            </div>
          </div>
        </div>

        {/* Vue tableau desktop (colonnes calibrées : zéro troncature sur la colonne Action, 0 overflow >= 1280px) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="pi-table-head text-[10px] font-bold uppercase tracking-wider">
                <th className="py-2 px-1.5 2xl:px-2">Match &amp; Ligue</th>
                <th className="py-2 px-1.5 2xl:px-2">Marché / Cible</th>
                <th className="py-2 px-1.5 2xl:px-2 whitespace-nowrap">Dir. / Ligne</th>
                <th className="py-2 px-1.5 2xl:px-2 text-right whitespace-nowrap">Prob. native</th>
                <th className="py-2 px-1.5 2xl:px-2">Soutien</th>
                <th className="py-2 px-1.5 2xl:px-2">Post-Inférence</th>
                <th className="py-2 px-1.5 2xl:px-2 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pi-border-subtle)]">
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
                    className={`pi-table-row cursor-pointer ${isSelected ? 'pi-row-selected' : ''}`}
                  >
                    <td className="py-2 px-1.5 2xl:px-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <LeagueLogo league={item.league} size="xs" className="shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--pi-text-primary)] truncate max-w-[230px] xl:max-w-[280px] 2xl:max-w-[340px]" title={item.matchup}>
                            {item.matchup}
                          </div>
                          <div className="text-[10px] text-[var(--pi-text-muted)] truncate max-w-[230px] xl:max-w-[280px] 2xl:max-w-[340px]">
                            {getLeagueDisplayName(item.league)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-1.5 2xl:px-2">
                      <div className="font-semibold text-[var(--pi-text-primary)] truncate max-w-[160px] xl:max-w-[190px] 2xl:max-w-[220px]">
                        {formatReadableMarketLabel(item.market)}
                      </div>
                      <div
                        className="text-[10px] font-mono text-[var(--pi-text-muted)] truncate max-w-[160px] xl:max-w-[190px] 2xl:max-w-[220px]"
                        title={`${item.entity_or_side} · ${item.probabilistic_stage}`}
                      >
                        {item.entity_or_side} · {item.probabilistic_stage}
                      </div>
                    </td>
                    <td className="py-2 px-1.5 2xl:px-2 font-mono font-semibold text-[var(--pi-text-secondary)] whitespace-nowrap">
                      {item.direction}{item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                    </td>
                    <td className="py-2 px-1.5 2xl:px-2 text-right whitespace-nowrap">
                      <span
                        className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)]"
                        title={`Probabilité native : ${prob.rawText}`}
                      >
                        {formatPlainProbabilityPercent(item.probability)}
                      </span>
                    </td>
                    <td className="py-2 px-1.5 2xl:px-2 whitespace-nowrap">
                      <span
                        className="text-[11px] font-semibold"
                        style={{
                          color:
                            mapTierToAnalyticalTone(item.qualitative_tier) === 'strong'
                              ? 'var(--pi-st-strong-text)'
                              : mapTierToAnalyticalTone(item.qualitative_tier) === 'conditional'
                                ? 'var(--pi-st-cond-text)'
                                : mapTierToAnalyticalTone(item.qualitative_tier) === 'fragile'
                                  ? 'var(--pi-st-frag-text)'
                                  : mapTierToAnalyticalTone(item.qualitative_tier) === 'contradicted'
                                    ? 'var(--pi-st-contra-text)'
                                    : 'var(--pi-st-insuff-text)'
                        }}
                      >
                        {tierMeta.label}
                      </span>
                    </td>
                    <td className="py-2 px-1.5 2xl:px-2 whitespace-nowrap">
                      <span
                        className="block truncate max-w-[130px] 2xl:max-w-[190px] text-[11px] font-semibold"
                        title={alignMeta.label}
                        style={{
                          color:
                            mapAlignmentToOperationalTone(item.alignment_category, item.in_choix_finaux) === 'retain'
                              ? 'var(--pi-op-retain-text)'
                              : mapAlignmentToOperationalTone(item.alignment_category, item.in_choix_finaux) === 'refuse'
                                ? 'var(--pi-op-refuse-text)'
                                : 'var(--pi-text-muted)'
                        }}
                      >
                        {alignMeta.label}
                      </span>
                    </td>
                    <td className="py-2 px-1.5 2xl:px-2 text-right whitespace-nowrap">
                      <PiInspectButton
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectInExplorer(item);
                        }}
                        title="Inspecter dans la ligue"
                        className="px-2 py-1 text-[11px]"
                      >
                        Explorer
                      </PiInspectButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Vue mobile compacte */}
        <div className="md:hidden divide-y divide-[var(--pi-border-subtle)]">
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
              <div
                key={item.prediction_key}
                onClick={() => onSelectExtract(item)}
                className={`p-3 flex flex-col gap-1.5 ${isSelected ? 'pi-row-selected' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-[var(--pi-text-muted)] truncate">
                      {getLeagueDisplayName(item.league)} · {item.matchup}
                    </div>
                    <div className="text-xs font-bold text-[var(--pi-text-primary)]">
                      {formatReadableMarketLabel(item.market)} · {item.entity_or_side} · {item.direction}
                      {item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                    </div>
                  </div>
                  <PiNativeProbability valueText={prob.percentText} className="text-sm shrink-0" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <PiAnalyticalBadge tone={mapTierToAnalyticalTone(item.qualitative_tier)}>
                      {tierMeta.label}
                    </PiAnalyticalBadge>
                    <PiOperationalBadge tone={mapAlignmentToOperationalTone(item.alignment_category, item.in_choix_finaux)}>
                      {alignMeta.label}
                    </PiOperationalBadge>
                  </div>
                  <PiInspectButton
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectInExplorer(item);
                    }}
                    className="px-2 py-0.5 text-[11px]"
                  >
                    Explorer
                  </PiInspectButton>
                </div>
              </div>
            );
          })}
        </div>

        {summaryItems.length === 0 && (
          <div className="p-6 text-center text-xs text-[var(--pi-text-muted)]">
            Aucun extrait ne correspond à ce filtre.
          </div>
        )}
      </PiDomainCard>
    </div>
  );
}