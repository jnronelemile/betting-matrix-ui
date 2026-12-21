import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X
} from 'lucide-react';
import {
  buildReadableReferenceChips,
  classifyLightMarket,
  formatLightProbability,
  formatLightSelectionSummary,
  formatLightUtcTimestamp,
  formatScalar,
  getAiVerdictMeta,
  getLightDiscoveryDecisionMeta,
  getLightDiscoveryPolicyLabel,
  getLightDiscoveryReasonLabel
} from '../../utils/piLightPresentation';
import {
  buildLightAnalyticalFilterChips,
  computeAnalyticalWhatIfCounts,
  countActiveAnalyticalFilters,
  discoveryRowPassesFilters,
  ESTIMATED_LIVE_WINDOW_MINUTES,
  hasLightEventTemporalInfo,
  INITIAL_LIGHT_DISCOVERY_FILTERS
} from '../../utils/piLightFilters';
import { buildSeriesDiagnosticTableModel } from '../../utils/predictionIntelligencePresentation';
import { getLeagueDisplayName } from '../../utils/teamLogos';
import { PiLightAnalyticalFiltersDrawer } from './PiLightAnalyticalFiltersDrawer';
import {
  PiAnalyticalBadge,
  PiInspectButton,
  PiLocalProposalBadge,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';
import {
  LightDataTable,
  LightLeagueSelector,
  LightMarketFamilyIcon,
  LightMatchIdentity,
  LightMetricTile,
  LightReferenceChip,
  LightStackedBar,
  LightStructuredFields,
  PiDockModeControls,
  useIsDesktopXl,
  usePiExplorerDock
} from './PiLightShared';

function DecisionBadge({ decision }) {
  const meta = getLightDiscoveryDecisionMeta(decision);
  if (meta.kind === 'proposal') {
    return <PiLocalProposalBadge title={meta.code}>{meta.shortLabel}</PiLocalProposalBadge>;
  }
  if (meta.kind === 'warning') {
    return <PiWarningBadge title={meta.code}>{meta.shortLabel}</PiWarningBadge>;
  }
  return (
    <PiOperationalBadge tone={meta.kind === 'refuse' ? 'refuse' : 'none'} title={meta.code}>
      {meta.shortLabel}
    </PiOperationalBadge>
  );
}

function DiscoveryInspectorPanel({
  row,
  judgments,
  resolvedEvents,
  loadingPath,
  onLoadJudgments,
  onClose,
  onOpenInLeagues,
  onReference,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  currentIndex,
  totalCount,
  mode = 'inline'
}) {
  const [showN4, setShowN4] = useState(false);

  useEffect(() => {
    setShowN4(false);
  }, [row?.id]);

  useEffect(() => {
    if (!row) return;
    const onKey = e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && hasPrev) {
        e.preventDefault();
        onPrev?.();
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && hasNext) {
        e.preventDefault();
        onNext?.();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [row, hasPrev, hasNext, onClose, onPrev, onNext]);

  const supportingArgs = useMemo(() => {
    if (!row) return [];
    const reqIds = Array.isArray(row.support?.requests) ? row.support.requests : [];
    const argIds = Array.isArray(row.support?.supporting_arguments) ? row.support.supporting_arguments : [];
    return argIds.map(argId => {
      let found = null;
      for (const reqId of reqIds) {
        const entry = judgments?.independent_arguments?.[reqId]?.[argId];
        if (entry) {
          found = entry;
          break;
        }
      }
      return { id: argId, entry: found };
    });
  }, [row, judgments]);

  if (!row) return null;

  const ev = row.event || null;
  const cls = ev ? classifyLightMarket(ev) : null;
  const probDisp = formatLightProbability(ev?.prediction?.probability, 2);
  const supportVerdictMeta = row.support?.verdict ? getAiVerdictMeta(row.support.verdict) : null;
  const reasons = Array.isArray(row.reasons) ? row.reasons : row.reason ? [row.reason] : [];
  const seriesTable = row.series_observation ? buildSeriesDiagnosticTableModel(row.series_observation) : null;

  const body = (
    <>
      <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-prop-text)]">
            Inspecteur Découverte C
          </span>
          {totalCount > 0 && currentIndex >= 0 && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10.5px] font-mono text-[var(--pi-text-secondary)]">
              {currentIndex + 1}/{totalCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {(hasPrev || hasNext) && (
            <>
              <PiSecondaryButton disabled={!hasPrev} onClick={onPrev} aria-label="Découverte précédente" className="p-1.5">
                <ChevronLeft size={14} />
              </PiSecondaryButton>
              <PiSecondaryButton disabled={!hasNext} onClick={onNext} aria-label="Découverte suivante" className="p-1.5">
                <ChevronRight size={14} />
              </PiSecondaryButton>
            </>
          )}
          <PiSecondaryButton onClick={onClose} aria-label="Fermer l'inspecteur découverte" className="p-1.5 ml-1">
            <X size={14} />
          </PiSecondaryButton>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 flex flex-col gap-4 custom-scrollbar text-xs">
        {/* N1 — Statut & Décision */}
        <section className="flex flex-col gap-2.5">
          <span className="pi-level-tag">N1 · Décision &amp; Politique Voie C</span>

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {ev ? (
                <>
                  <LightMatchIdentity
                    matchup={row.matchName}
                    matchId={ev.identity?.match_id}
                    league={ev.identity?.league}
                    kickoffUtc={ev.temporal_status?.kickoff_utc}
                    size="xs"
                  />
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--pi-text-primary)] mt-1.5">
                    <LightMarketFamilyIcon family={cls.family} size={12} className="shrink-0 text-[var(--pi-text-muted)]" />
                    <span>
                      {cls.marketLabel} · <span className="font-mono">{formatLightSelectionSummary(ev)}</span>
                    </span>
                  </div>
                </>
              ) : (
                <LightMatchIdentity
                  matchup={null}
                  unresolvedHint="Identité du match disponible après chargement de la ligue"
                />
              )}
            </div>

            {ev && (
              <div className="text-right shrink-0">
                <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Prob. native</div>
                <PiNativeProbability
                  valueText={probDisp.text}
                  rawTitle={probDisp.raw ? `Exact : ${probDisp.raw}` : undefined}
                  className="text-lg"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
            <DecisionBadge decision={row.decision} />
            {supportVerdictMeta && (
              <PiAnalyticalBadge tone={supportVerdictMeta.tone} title={`Soutien IA : ${supportVerdictMeta.code}`}>
                IA : {supportVerdictMeta.label}
              </PiAnalyticalBadge>
            )}
            {row.policy && (
              <PiOperationalBadge tone="none" title={`Politique : ${row.policy}`}>
                {getLightDiscoveryPolicyLabel(row.policy)}
              </PiOperationalBadge>
            )}
            <PiOperationalBadge tone={row.qualified ? 'retain' : 'none'}>
              Qualifié : {row.qualified ? 'Oui' : 'Non'}
            </PiOperationalBadge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ev ? (
              <PiSecondaryButton onClick={() => onOpenInLeagues(row.path, row.id, 'Découvertes')}>
                <ExternalLink size={12} /> Ouvrir dans Ligues
              </PiSecondaryButton>
            ) : (
              <PiSecondaryButton onClick={() => onReference(row.id)}>
                <Link2 size={12} /> Résoudre l&apos;événement
              </PiSecondaryButton>
            )}
          </div>
        </section>

        {/* N2 — Motifs, Évaluation & Soutien */}
        <section className="flex flex-col gap-2.5 pt-3 border-t border-[var(--pi-border-strong)]">
          <span className="pi-level-tag">N2 · Motifs &amp; Arguments de soutien</span>

          {reasons.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {reasons.map(reason => (
                <div
                  key={reason}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-2 flex flex-col gap-0.5"
                >
                  <div className="font-semibold text-[var(--pi-text-primary)]">
                    {getLightDiscoveryReasonLabel(reason)}
                  </div>
                  <div className="font-mono text-[10px] text-[var(--pi-text-muted)]">{reason}</div>
                </div>
              ))}
            </div>
          ) : (
            <PiWell className="p-2.5 text-[11px] text-[var(--pi-text-muted)]">
              Aucun motif de refus ou d&apos;abstention enregistré.
            </PiWell>
          )}

          {row.evaluation && (
            <PiWell className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span>
                Évaluation : <strong>{formatScalar(row.evaluation.decision)}</strong>
              </span>
              {row.evaluation.reason && (
                <span className="font-mono text-[10.5px] text-[var(--pi-text-secondary)]">
                  {getLightDiscoveryReasonLabel(row.evaluation.reason)}
                </span>
              )}
              {row.evaluation.conflict === true && <PiWarningBadge>Conflit directionnel</PiWarningBadge>}
            </PiWell>
          )}

          {/* Références de soutien */}
          {row.support && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                  Références de soutien
                </span>
                {!judgments && supportingArgs.length > 0 && (
                  <PiSecondaryButton
                    disabled={loadingPath === 'catalogues/judgments.json'}
                    onClick={onLoadJudgments}
                    className="px-2 py-0.5 text-[10.5px]"
                  >
                    {loadingPath === 'catalogues/judgments.json' ? 'Chargement…' : 'Charger le texte des arguments'}
                  </PiSecondaryButton>
                )}
              </div>

              {row.support.model_fact && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <LightReferenceChip reference={row.support.model_fact} onReference={onReference} />
                </div>
              )}

              {supportingArgs.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {supportingArgs.map(({ id, entry }) => {
                    const argChips = entry?.evidence_ids
                      ? buildReadableReferenceChips(entry.evidence_ids, { resolvedEvents })
                      : [];
                    return (
                      <PiWell key={id} className="p-2.5 space-y-1">
                        {entry?.claim ? (
                          <p className="text-[11.5px] leading-relaxed text-[var(--pi-text-primary)]">{entry.claim}</p>
                        ) : (
                          <div className="text-[11px] text-[var(--pi-text-muted)]">
                            Argument analytique non chargé en mémoire (réf. {id}).
                          </div>
                        )}
                        {argChips.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {argChips.map(chip => (
                              <LightReferenceChip
                                key={chip.ref}
                                reference={chip.ref}
                                label={chip.label}
                                onReference={onReference}
                              />
                            ))}
                          </div>
                        )}
                      </PiWell>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* N3 — Observation Series */}
        {seriesTable && (
          <section className="flex flex-col gap-2 pt-3 border-t border-[var(--pi-border-strong)]">
            <div className="flex items-center justify-between gap-2">
              <span className="pi-level-tag">N3 · Observation Diagnostic Series</span>
              <PiAnalyticalBadge
                tone={seriesTable.signalState === 'FAVORABLE_SIGNAL' ? 'strong' : 'insufficient'}
                className="text-[10px]"
              >
                {seriesTable.signalState}
              </PiAnalyticalBadge>
            </div>
            {seriesTable.contextRows.length > 0 && (
              <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
                <table className="w-full text-left text-[10.5px] border-collapse">
                  <thead className="pi-table-head">
                    <tr>
                      <th className="px-2 py-1 font-bold uppercase text-[9.5px]">Contexte</th>
                      <th className="px-2 py-1 font-bold uppercase text-[9.5px] text-right">Moy.</th>
                      <th className="px-2 py-1 font-bold uppercase text-[9.5px] text-right">Q20/Q50/Q80</th>
                      <th className="px-2 py-1 font-bold uppercase text-[9.5px]">Tendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                    {seriesTable.contextRows.map(ctx => (
                      <tr key={ctx.id}>
                        <td className="px-2 py-1">
                          <div className="font-semibold text-[var(--pi-text-primary)]">{ctx.roleLabel}</div>
                          <div className="text-[9.5px] text-[var(--pi-text-muted)]">{ctx.scopeLabel}</div>
                        </td>
                        <td className="px-2 py-1 text-right font-mono tabular-nums">{ctx.profileMean}</td>
                        <td className="px-2 py-1 text-right font-mono tabular-nums text-[var(--pi-text-muted)]">
                          {ctx.q20}/{ctx.q50}/{ctx.q80}
                        </td>
                        <td className="px-2 py-1 text-[var(--pi-text-secondary)]">
                          {ctx.trendLabel || ctx.trendStatus || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* N4 — Preuves & Contrat brut */}
        <section className="flex flex-col gap-2 pt-3 border-t border-[var(--pi-border-strong)]">
          {row.proof?.cutoff_utc && (
            <div className="text-[10.5px] font-mono text-[var(--pi-text-muted)]">
              Cutoff preuve : {formatLightUtcTimestamp(row.proof.cutoff_utc)}
            </div>
          )}
          <PiTechnicalButton expanded={showN4} onClick={() => setShowN4(prev => !prev)}>
            Preuves &amp; contrat brut Voie C (N4)
          </PiTechnicalButton>
          {showN4 && (
            <PiWell className="p-2.5">
              <LightStructuredFields value={row} onReference={onReference} />
            </PiWell>
          )}
        </section>
      </div>
    </>
  );

  if (mode === 'inline') {
    return (
      <aside
        aria-label="Inspecteur Découverte C Split View"
        className="pi-inspector-surface pi-split-inspector flex flex-col overflow-hidden max-h-[calc(100vh-140px)]"
        style={{ top: '124px' }}
      >
        {body}
      </aside>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur Découverte C"
    >
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside className="pi-inspector-surface relative z-10 w-full sm:w-[500px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>
        {body}
      </aside>
    </div>
  );
}

export function PiLightDiscoveriesView({
  indexProfile = '1.0',
  eventIndex = null,
  eventIndexLoading = false,
  discoveries,
  judgments,
  leagueOptions = [],
  loadedDocs = {},
  loadingPath = '',
  loadingPaths = null,
  failedPaths = {},
  resolvedEvents = {},
  eventHintsById = null,
  filters,
  onChangeFilters,
  onResetFilters,
  onLoadLeagueOnDemand,
  onLoadJudgments,
  onOpenInLeagues,
  onReference,
  stickyDockTop = '42px',
  nowMs = Date.now()
}) {
  const [selectedLeagueQuick, setSelectedLeagueQuick] = useState('');
  const [leagueSelectorOpen, setLeagueSelectorOpen] = useState(false);
  const [selectedDiscoveryId, setSelectedDiscoveryId] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDesktopXl = useIsDesktopXl();
  const {
    dockRef,
    dockMode,
    dockCollapsed,
    handleSelectDockMode,
    handleToggleDockCollapsed,
    dockEventHandlers
  } = usePiExplorerDock({ isPaused: drawerOpen || leagueSelectorOpen });

  const loadedLeaguesCount = useMemo(
    () => leagueOptions.filter(opt => Boolean(loadedDocs[opt.path])).length,
    [leagueOptions, loadedDocs]
  );

  const allRows = useMemo(
    () =>
      Object.entries(discoveries?.events || {}).map(([id, value]) => {
        const detailedEvent = resolvedEvents[id] || null;
        const compactEvent = !detailedEvent ? eventIndex?.eventsById?.get?.(id) || null : null;
        const ev = detailedEvent || compactEvent;
        const hint = !ev ? eventHintsById?.get?.(id) || null : null;
        return {
          key: id,
          id,
          ...value,
          event: ev,
          detailedEvent,
          isLeagueLoaded: Boolean(detailedEvent),
          hint,
          matchName: ev?.matchName || hint?.matchName || null,
          path: detailedEvent?.path || compactEvent?.leaguePath || hint?.leaguePath || ''
        };
      }),
    [discoveries, resolvedEvents, eventIndex, eventHintsById]
  );

  // Auto-chargement du document détaillé de la ligue exacte à l'ouverture d'une découverte
  useEffect(() => {
    if (!selectedDiscoveryId || !onLoadLeagueOnDemand) return;
    const row = allRows.find(r => r.id === selectedDiscoveryId);
    if (!row || row.isLeagueLoaded || !row.path) return;
    if (loadedDocs[row.path] || loadingPaths?.has?.(row.path)) return;
    onLoadLeagueOnDemand(row.path);
  }, [selectedDiscoveryId, allRows, loadedDocs, loadingPaths, onLoadLeagueOnDemand]);

  const handleSelectLeagueImmediate = path => {
    setSelectedLeagueQuick(path);
    if (path && !loadedDocs[path] && onLoadLeagueOnDemand) {
      onLoadLeagueOnDemand(path);
    }
  };

  const stats = useMemo(() => {
    const byDecision = { SELECTED: 0, REFUSED: 0, QUALIFIED: 0, OTHER: 0 };
    const policies = new Set();
    const verdicts = new Set();
    const reasonCounts = new Map();

    for (const r of allRows) {
      if (r.decision === 'SELECTED') byDecision.SELECTED += 1;
      else if (r.decision === 'REFUSED') byDecision.REFUSED += 1;
      else if (r.decision === 'QUALIFIED') byDecision.QUALIFIED += 1;
      else byDecision.OTHER += 1;

      if (r.policy) policies.add(r.policy);
      if (r.support?.verdict) verdicts.add(r.support.verdict);
      for (const reason of Array.isArray(r.reasons) ? r.reasons : []) {
        reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
      }
    }

    return {
      byDecision,
      policies: [...policies].sort(),
      verdicts: [...verdicts].sort(),
      reasons: [...reasonCounts.entries()].sort((a, b) => b[1] - a[1])
    };
  }, [allRows]);

  const evalRow = useMemo(
    () => (row, testFilters) => discoveryRowPassesFilters(row, testFilters, { nowMs }),
    [nowMs]
  );

  const filteredRows = useMemo(
    () => allRows.filter(row => evalRow(row, filters)),
    [allRows, filters, evalRow]
  );

  const hasTemporalData = useMemo(
    () => allRows.some(r => r.event && hasLightEventTemporalInfo(r.event)),
    [allRows]
  );

  const liveWhatIfCount = useMemo(
    () =>
      hasTemporalData
        ? computeAnalyticalWhatIfCounts(allRows, filters, evalRow, 'liveEstimatedOnly', [true])[true] ?? 0
        : 0,
    [allRows, filters, evalRow, hasTemporalData]
  );

  const drawerOptions = useMemo(() => {
    const decisions = new Set();
    const leagues = new Set();
    const matches = new Map();
    const families = new Set();
    const scopes = new Set();
    const directions = new Set();
    const lines = new Set();
    const pyTiers = new Set();

    for (const r of allRows) {
      if (r.decision) decisions.add(r.decision);
      if (r.event) {
        const cls = classifyLightMarket(r.event);
        if (r.event.identity?.league) leagues.add(r.event.identity.league);
        if (r.event.identity?.match_id && !matches.has(r.event.identity.match_id)) {
          matches.set(r.event.identity.match_id, {
            id: r.event.identity.match_id,
            match_id: r.event.identity.match_id,
            matchup: r.matchName || r.event.identity.match_id,
            label: r.matchName || r.event.identity.match_id,
            league: r.event.identity.league || '',
            kickoff_utc: r.event.temporal_status?.kickoff_utc || r.event.matchKickoffUtc || null,
            match_date: r.event.matchDate || null
          });
        }
        if (cls.family) families.add(cls.family);
        if (cls.scope) scopes.add(cls.scope);
        if (r.event.identity?.direction) directions.add(r.event.identity.direction);
        if (r.event.identity?.line !== null && r.event.identity?.line !== undefined) lines.add(r.event.identity.line);
        if (r.event.analyst_python?.qualitative_tier) pyTiers.add(r.event.analyst_python.qualitative_tier);
      }
    }

    const decList = [...decisions].sort();
    const decisionCounts = computeAnalyticalWhatIfCounts(allRows, filters, evalRow, 'decisions', decList);

    return {
      decisions: decList,
      decisionCounts,
      policies: stats.policies,
      supportVerdicts: stats.verdicts,
      reasons: stats.reasons.map(([code]) => code),
      leagues: [...leagues].sort((a, b) => getLeagueDisplayName(a).localeCompare(getLeagueDisplayName(b), 'fr')),
      matches: [...matches.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr')),
      families: ['SHOTS', 'SOT', 'CORNERS', 'THROWS', 'CLASSIC'].filter(f => families.has(f)),
      scopes: ['MATCH_TOTAL', 'H2H_STATS', 'TEAM_HOME', 'TEAM_AWAY', 'CLASSIC'].filter(s => scopes.has(s)),
      directions: [...directions].sort(),
      lines: [...lines].sort((a, b) => Number(a) - Number(b)),
      pyTiers: [...pyTiers].sort()
    };
  }, [allRows, stats, filters, evalRow]);

  const matchNamesMap = useMemo(
    () => Object.fromEntries(drawerOptions.matches.map(m => [m.id, m.label])),
    [drawerOptions.matches]
  );

  const toggleDecision = d => {
    onChangeFilters(prev => {
      const cur = prev.decisions || [];
      return { ...prev, decisions: cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d] };
    });
  };

  const selectedRow = useMemo(
    () => (selectedDiscoveryId ? allRows.find(r => r.id === selectedDiscoveryId) || null : null),
    [allRows, selectedDiscoveryId]
  );

  const selectedIndex = selectedDiscoveryId ? filteredRows.findIndex(r => r.id === selectedDiscoveryId) : -1;

  const columns = useMemo(
    () => [
      {
        key: 'event',
        label: 'Événement / Match',
        value: r => r.matchName || r.id,
        render: r => (
          <div className="min-w-[180px] max-w-[270px]">
            {r.event ? (
              <>
                <LightMatchIdentity
                  matchup={r.matchName}
                  matchId={r.event.identity?.match_id}
                  league={r.event.identity?.league}
                  size="xs"
                  showLeague={false}
                  compact
                />
                <div className="inline-flex items-center gap-1 text-[10.5px] text-[var(--pi-text-muted)] mt-0.5">
                  <LightMarketFamilyIcon family={classifyLightMarket(r.event).family} size={11} className="shrink-0" />
                  <span>
                    {classifyLightMarket(r.event).marketLabel} ·{' '}
                    <span className="font-mono">{formatLightSelectionSummary(r.event)}</span>
                  </span>
                </div>
              </>
            ) : (
              <LightMatchIdentity matchup={null} unresolvedHint="Ligue non chargée" />
            )}
          </div>
        )
      },
      {
        key: 'probability',
        label: 'Prob.',
        align: 'right',
        defaultDir: -1,
        value: r => r.event?.prediction?.probability,
        render: r => {
          const p = formatLightProbability(r.event?.prediction?.probability, 2);
          return <PiNativeProbability valueText={p.text} rawTitle={p.raw || undefined} />;
        }
      },
      {
        key: 'decision',
        label: 'Décision C',
        value: r => r.decision,
        render: r => <DecisionBadge decision={r.decision} />
      },
      {
        key: 'verdict',
        label: 'Soutien IA',
        value: r => r.support?.verdict || '',
        render: r => {
          if (!r.support?.verdict) return <span className="text-[var(--pi-text-dim)]">—</span>;
          const m = getAiVerdictMeta(r.support.verdict);
          return (
            <PiAnalyticalBadge tone={m.tone} title={m.code} className="text-[10px]">
              {m.label}
            </PiAnalyticalBadge>
          );
        }
      },
      {
        key: 'policy',
        label: 'Politique',
        value: r => r.policy || '',
        render: r => (
          <span className="text-[11px] text-[var(--pi-text-secondary)]" title={r.policy || ''}>
            {getLightDiscoveryPolicyLabel(r.policy)}
          </span>
        )
      },
      {
        key: 'reasons',
        label: 'Motifs',
        value: r => (r.reasons || []).join(' '),
        render: r => {
          const list = Array.isArray(r.reasons) ? r.reasons : [];
          if (!list.length) return <span className="text-[10.5px] text-[var(--pi-text-dim)]">—</span>;
          return (
            <div className="flex flex-wrap gap-1 max-w-[260px]">
              {list.map(code => (
                <span
                  key={code}
                  title={code}
                  className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10px] text-[var(--pi-text-secondary)] truncate max-w-[240px]"
                >
                  {getLightDiscoveryReasonLabel(code)}
                </span>
              ))}
            </div>
          );
        }
      },
      {
        key: 'action',
        label: '',
        sortable: false,
        align: 'right',
        render: r => (
          <PiInspectButton
            icon={false}
            onClick={e => {
              e.stopPropagation();
              setSelectedDiscoveryId(r.id);
            }}
            className="px-2 py-0.5 text-[10.5px]"
          >
            {selectedDiscoveryId === r.id ? 'Actif' : 'Inspecter'}
          </PiInspectButton>
        )
      }
    ],
    [selectedDiscoveryId]
  );

  const activeFilterCount = useMemo(
    () => countActiveAnalyticalFilters(filters, INITIAL_LIGHT_DISCOVERY_FILTERS),
    [filters]
  );

  const activeChips = useMemo(
    () => buildLightAnalyticalFilterChips(filters, { matchNames: matchNamesMap, formatLeague: getLeagueDisplayName }),
    [filters, matchNamesMap]
  );

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* Bandeau synthèse Voie C */}
      <PiSurfacePanel className={`relative p-3.5 flex flex-col gap-3 ${leagueSelectorOpen ? 'z-[35]' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles size={14} className="text-[var(--pi-prop-text)]" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)]">
              Découvertes analytiques — Voie C
            </h2>
            {discoveries?.c_enabled ? (
              <PiLocalProposalBadge>Voie C activée</PiLocalProposalBadge>
            ) : (
              <PiWarningBadge>Voie C désactivée</PiWarningBadge>
            )}
          </div>
          <span className="text-[10.5px] text-[var(--pi-text-muted)]">
            Propositions de découverte distinctes du flux natif Baseline A
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <LightMetricTile label="Candidats évalués" value={allRows.length} />
          <LightMetricTile
            label="Sélectionnés"
            value={stats.byDecision.SELECTED}
            note="SELECTED"
            accentClass="text-[var(--pi-prop-text)]"
            active={(filters.decisions || []).includes('SELECTED')}
            onClick={() => toggleDecision('SELECTED')}
          />
          <LightMetricTile
            label="Refusés"
            value={stats.byDecision.REFUSED}
            note="REFUSED"
            accentClass="text-[var(--pi-st-contra-text)]"
            active={(filters.decisions || []).includes('REFUSED')}
            onClick={() => toggleDecision('REFUSED')}
          />
          <LightMetricTile
            label="Qualifiés · Abstention"
            value={stats.byDecision.QUALIFIED}
            note="QUALIFIED"
            accentClass="text-[var(--pi-warn-text)]"
            active={(filters.decisions || []).includes('QUALIFIED')}
            onClick={() => toggleDecision('QUALIFIED')}
          />
        </div>

        {allRows.length > 0 && (
          <LightStackedBar
            label="Issue d'évaluation Voie C"
            total={allRows.length}
            segments={[
              { key: 'SELECTED', label: 'Sélectionnés', value: stats.byDecision.SELECTED, color: 'var(--pi-prop-bd)' },
              { key: 'QUALIFIED', label: 'Qualifiés (abst.)', value: stats.byDecision.QUALIFIED, color: 'var(--pi-warn-bd)' },
              { key: 'REFUSED', label: 'Refusés', value: stats.byDecision.REFUSED, color: 'var(--pi-st-contra-text)' }
            ]}
          />
        )}

        {/* Enrichissement sélectif automatique par ligue (zéro double clic « Charger ») */}
        {allRows.some(r => !r.event) && (
          <div className="pt-2.5 border-t border-[var(--pi-border-subtle)] flex flex-col gap-2">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--pi-text-secondary)]">
                Sélectionnez une ligue pour la charger immédiatement et enrichir ses découvertes avec le match, le
                marché et la probabilité native ({loadedLeaguesCount}/{leagueOptions.length} ligue(s) chargée(s)).
              </span>
              <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
                <div className="flex-1 md:w-72">
                  <LightLeagueSelector
                    leagueOptions={leagueOptions}
                    selectedPath={selectedLeagueQuick}
                    loadedPaths={loadedDocs}
                    loadingPath={loadingPath}
                    onSelect={handleSelectLeagueImmediate}
                    onOpenChange={setLeagueSelectorOpen}
                    placeholder="Sélectionner une ligue (chargement auto)…"
                    ariaLabel="Charger automatiquement une ligue dans Découvertes"
                  />
                </div>
                {loadingPaths && loadingPaths.size > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[11px] font-mono text-[var(--pi-text-muted)] shrink-0">
                    <Loader2 size={12} className="animate-spin text-[var(--pi-tab-active)]" />
                    <span>{loadingPaths.size} en cours…</span>
                  </span>
                )}
              </div>
            </div>
            {Object.keys(failedPaths || {}).length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-rose-600 dark:text-rose-300">
                {Object.entries(failedPaths).map(([p, msg]) => (
                  <span
                    key={p}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30"
                  >
                    <span>Échec {p} : {msg}</span>
                    <button
                      type="button"
                      onClick={() => onLoadLeagueOnDemand(p)}
                      className="underline font-bold"
                    >
                      Réessayer
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </PiSurfacePanel>

      {/* États vides explicites */}
      {!discoveries?.c_enabled && allRows.length === 0 ? (
        <PiSurfacePanel className="p-8 text-center flex flex-col items-center gap-2">
          <AlertTriangle size={20} className="text-[var(--pi-warn-bd)]" />
          <div className="font-bold text-sm text-[var(--pi-text-primary)]">
            Voie C désactivée sur cette génération
          </div>
          <p className="text-[11.5px] text-[var(--pi-text-muted)] max-w-md">
            La Voie C est désactivée sur cette génération. Aucune découverte n&apos;a été évaluée ni publiée.
          </p>
        </PiSurfacePanel>
      ) : allRows.length === 0 ? (
        <PiSurfacePanel className="p-8 text-center flex flex-col items-center gap-2">
          <Sparkles size={20} className="text-[var(--pi-text-muted)]" />
          <div className="font-bold text-sm text-[var(--pi-text-primary)]">
            Aucune découverte publiée
          </div>
          <p className="text-[11.5px] text-[var(--pi-text-muted)] max-w-md">
            La Voie C est activée mais aucun événement candidat n&apos;est présent pour cette génération.
          </p>
        </PiSurfacePanel>
      ) : (
        <>
          {/* Filtres Découvertes */}
          <section
            ref={dockRef}
            {...dockEventHandlers}
            style={{ top: stickyDockTop }}
            className="md:sticky z-[25] focus-within:z-[35] pi-dock-surface p-2 sm:p-2.5 flex flex-col gap-2"
          >
            {dockCollapsed ? (
              <div className="pi-dock-animate-in flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-bold text-[var(--pi-text-primary)]">Découvertes C</span>
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono font-bold shrink-0"
                    style={
                      activeFilterCount > 0
                        ? {
                            backgroundColor: 'var(--pi-filter-active-bg)',
                            color: 'var(--pi-filter-active-text)',
                            border: '1px solid var(--pi-filter-active-bd)'
                          }
                        : {
                            backgroundColor: 'var(--pi-bg-well)',
                            color: 'var(--pi-text-muted)',
                            border: '1px solid var(--pi-border-subtle)'
                          }
                    }
                  >
                    <SlidersHorizontal size={10} />
                    <span>{activeFilterCount} filtre{activeFilterCount > 1 ? 's' : ''}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--pi-text-muted)]">
                    · <strong className="text-[var(--pi-text-primary)]">{filteredRows.length}</strong> / {allRows.length} découvertes
                  </span>
                </div>
                <PiDockModeControls
                  dockMode={dockMode}
                  dockCollapsed={dockCollapsed}
                  onSelectMode={handleSelectDockMode}
                  onToggleCollapsed={handleToggleDockCollapsed}
                  contextLabel="panneau de contrôle Découvertes"
                  className="ml-auto"
                />
              </div>
            ) : (
              <div className="pi-dock-animate-in flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
                <input
                  aria-label="Rechercher une découverte"
                  className="pi-control-field w-full h-9 pl-8 pr-2.5 text-xs"
                  value={filters.search || ''}
                  onChange={e => onChangeFilters({ search: e.target.value })}
                  placeholder="Match, marché, motif ou ID…"
                />
              </div>

              {hasTemporalData && (
                <button
                  type="button"
                  aria-pressed={Boolean(filters.liveEstimatedOnly)}
                  onClick={() => onChangeFilters(prev => ({ ...prev, liveEstimatedOnly: !prev.liveEstimatedOnly }))}
                  title={`LIVE estimé (0–${ESTIMATED_LIVE_WINDOW_MINUTES} min) sur les ${loadedLeaguesCount}/${leagueOptions.length} ligue(s) chargée(s).`}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-colors ${
                    filters.liveEstimatedOnly
                      ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                      : liveWhatIfCount > 0
                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/35 hover:bg-rose-500/20'
                        : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)] border-[var(--pi-border-subtle)] hover:text-[var(--pi-text-primary)]'
                  }`}
                >
                  <Radio size={12} />
                  <span>LIVE estimé</span>
                  <span className="font-mono text-[10.5px] opacity-90">({liveWhatIfCount})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  activeFilterCount > 0
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40'
                    : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)] hover:border-emerald-500/40'
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Filtres avancés</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-[10px] leading-none">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <select
                aria-label="Filtrer par enrichissement ligue"
                className="pi-control-field h-9 px-2 text-xs"
                value={filters.enrichment || 'ALL'}
                onChange={e => onChangeFilters({ enrichment: e.target.value })}
              >
                <option value="ALL">Tous (enrichis + bruts)</option>
                <option value="LOADED">Ligue chargée uniquement</option>
                <option value="UNLOADED">Ligue non chargée uniquement</option>
              </select>

              <span className="pi-cmd-sep hidden sm:inline-block" aria-hidden="true" />

              <PiDockModeControls
                dockMode={dockMode}
                dockCollapsed={dockCollapsed}
                onSelectMode={handleSelectDockMode}
                onToggleCollapsed={handleToggleDockCollapsed}
                contextLabel="panneau de contrôle Découvertes"
                className="ml-auto"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-[var(--pi-border-subtle)]">
              <button
                type="button"
                aria-pressed={(filters.decisions?.length || 0) === 0}
                data-selected={(filters.decisions?.length || 0) === 0 ? 'true' : 'false'}
                onClick={() => onChangeFilters({ decisions: [] })}
                className="pi-filter-chip px-2 py-1 text-[11px]"
              >
                Toutes décisions
              </button>
              {[
                { id: 'SELECTED', label: 'Sélectionnés (SELECTED)' },
                { id: 'REFUSED', label: 'Refusés (REFUSED)' },
                ...(stats.byDecision.QUALIFIED > 0 ? [{ id: 'QUALIFIED', label: 'Qualifiés (QUALIFIED)' }] : [])
              ].map(chip => {
                const selected = (filters.decisions || []).includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={selected}
                    data-selected={selected ? 'true' : 'false'}
                    onClick={() => toggleDecision(chip.id)}
                    className="pi-filter-chip px-2 py-1 text-[11px] inline-flex items-center gap-1"
                  >
                    <span>{chip.label}</span>
                    <span className="font-mono text-[10px] opacity-75">
                      ({drawerOptions.decisionCounts?.[chip.id] ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
                <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)] mr-1">
                  {filteredRows.length} / {allRows.length} découvertes
                </span>
                {activeChips.map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => onChangeFilters(prev => chip.remove(prev))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-[11px] font-medium text-[var(--pi-text-primary)] hover:bg-emerald-500/20"
                  >
                    <span>{chip.label}</span>
                    <X size={10} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-[var(--pi-text-muted)] hover:text-rose-500"
                >
                  <RotateCcw size={10} /> Tout réinitialiser
                </button>
              </div>
            )}
              </div>
            )}
          </section>

          <PiLightAnalyticalFiltersDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            mode="discoveries"
            filters={filters}
            onChangeFilters={onChangeFilters}
            onReset={onResetFilters}
            options={drawerOptions}
            activeChips={activeChips}
            totalCount={allRows.length}
            filteredCount={filteredRows.length}
            loadedLeaguesCount={loadedLeaguesCount}
            totalLeaguesCount={leagueOptions.length}
            liveCount={liveWhatIfCount}
            hasTemporalData={hasTemporalData}
            nowMs={nowMs}
          />

          <div
            className={
              selectedRow
                ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_460px] gap-3 items-start'
                : 'flex flex-col gap-3'
            }
          >
            <div className="min-w-0">
              <LightDataTable
                rows={filteredRows}
                columns={columns}
                resetKey={JSON.stringify(filters)}
                pageSize={25}
                selectedRowKey={selectedDiscoveryId || null}
                onRowClick={row => setSelectedDiscoveryId(row.id)}
                empty="Aucune découverte ne correspond aux filtres sélectionnés."
                ariaLabel="Tableau des découvertes Voie C"
              />
            </div>

            {selectedRow && isDesktopXl && (
              <DiscoveryInspectorPanel
                mode="inline"
                row={selectedRow}
                judgments={judgments}
                resolvedEvents={resolvedEvents}
                loadingPath={loadingPath}
                onLoadJudgments={onLoadJudgments}
                onClose={() => setSelectedDiscoveryId('')}
                onOpenInLeagues={onOpenInLeagues}
                onReference={onReference}
                hasPrev={selectedIndex > 0}
                hasNext={selectedIndex >= 0 && selectedIndex < filteredRows.length - 1}
                onPrev={() => selectedIndex > 0 && setSelectedDiscoveryId(filteredRows[selectedIndex - 1].id)}
                onNext={() =>
                  selectedIndex >= 0 &&
                  selectedIndex < filteredRows.length - 1 &&
                  setSelectedDiscoveryId(filteredRows[selectedIndex + 1].id)
                }
                currentIndex={selectedIndex}
                totalCount={filteredRows.length}
              />
            )}
          </div>

          {selectedRow && !isDesktopXl && (
            <DiscoveryInspectorPanel
              mode="overlay"
              row={selectedRow}
              judgments={judgments}
              resolvedEvents={resolvedEvents}
              loadingPath={loadingPath}
              onLoadJudgments={onLoadJudgments}
              onClose={() => setSelectedDiscoveryId('')}
              onOpenInLeagues={onOpenInLeagues}
              onReference={onReference}
              hasPrev={selectedIndex > 0}
              hasNext={selectedIndex >= 0 && selectedIndex < filteredRows.length - 1}
              onPrev={() => selectedIndex > 0 && setSelectedDiscoveryId(filteredRows[selectedIndex - 1].id)}
              onNext={() =>
                selectedIndex >= 0 &&
                selectedIndex < filteredRows.length - 1 &&
                setSelectedDiscoveryId(filteredRows[selectedIndex + 1].id)
              }
              currentIndex={selectedIndex}
              totalCount={filteredRows.length}
            />
          )}
        </>
      )}
    </div>
  );
}
