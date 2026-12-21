import React, { useEffect, useMemo, useState } from 'react';
import {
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
  X
} from 'lucide-react';
import {
  classifyLightMarket,
  formatLightProbability,
  formatLightSelectionSummary,
  getAiVerdictMeta,
  getConfrontationMeta,
  getHubLinkMeta,
  getNativeAdmissionMeta,
  getPythonTierMeta
} from '../../utils/piLightPresentation';
import {
  buildLightAnalyticalFilterChips,
  computeAnalyticalWhatIfCounts,
  countActiveAnalyticalFilters,
  ESTIMATED_LIVE_WINDOW_MINUTES,
  hasLightEventTemporalInfo,
  INITIAL_LIGHT_JUDGMENT_FILTERS,
  isLightEventLive,
  judgmentRowPassesFilters
} from '../../utils/piLightFilters';
import { getLeagueDisplayName, LeagueLogo } from '../../utils/teamLogos';
import { PiLightAnalyticalFiltersDrawer } from './PiLightAnalyticalFiltersDrawer';
import {
  PiAnalyticalBadge,
  PiInspectButton,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTabButton,
  PiTechnicalButton,
  PiWell
} from './piPrimitives';
import {
  LightAiArgumentsBlock,
  LightComparisonCard,
  LightDataTable,
  LightLeagueSelector,
  LightMarketFamilyIcon,
  LightMatchIdentity,
  LightMetricTile,
  LightStackedBar,
  LightStructuredFields,
  PiDockModeControls,
  useIsDesktopXl,
  usePiExplorerDock
} from './PiLightShared';

const VERDICT_CHIPS = [
  { id: 'ALL', label: 'Tous verdicts' },
  { id: 'SUPPORTED', label: 'Soutenu' },
  { id: 'CONDITIONAL', label: 'Conditionnel' },
  { id: 'MIXED', label: 'Mixte' },
  { id: 'CONTRADICTED', label: 'Contredit' },
  { id: 'ABSTAINED', label: 'Abstention' }
];

function JudgmentInspectorPanel({
  row,
  judgments,
  resolvedEvents,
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

  if (!row) return null;

  const ev = row.event || null;
  const hint = row.hint || null;
  const cls = ev ? classifyLightMarket(ev) : null;
  // Séparation stricte des probabilités : prediction.probability uniquement pour la probabilité analytique.
  const probDisp = ev ? formatLightProbability(ev.prediction?.probability, 2) : null;
  const ticketProbDisp = !ev && hint?.ticketLegProbability != null ? formatLightProbability(hint.ticketLegProbability, 2) : null;
  const p1Meta = getAiVerdictMeta(row.independent_verdict);
  const effMeta = getAiVerdictMeta(ev?.analyst_ai?.effective_verdict || row.independent_verdict, ev?.analyst_ai?.coverage);
  const pyMeta = getPythonTierMeta(row.python_tier || ev?.analyst_python?.qualitative_tier);
  const hubMeta = getHubLinkMeta(row.hub_event_link_status);
  const nativeMeta = ev?.native_admission ? getNativeAdmissionMeta(ev.native_admission) : null;

  const rowComparisons = (ev?.alternatives?.comparisons || []).map(cid => [cid, judgments?.comparisons?.[cid]]);

  const body = (
    <>
      <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-dom-expert)]">
            Inspecteur Jugement P1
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
              <PiSecondaryButton disabled={!hasPrev} onClick={onPrev} aria-label="Jugement précédent" className="p-1.5">
                <ChevronLeft size={14} />
              </PiSecondaryButton>
              <PiSecondaryButton disabled={!hasNext} onClick={onNext} aria-label="Jugement suivant" className="p-1.5">
                <ChevronRight size={14} />
              </PiSecondaryButton>
            </>
          )}
          <PiSecondaryButton onClick={onClose} aria-label="Fermer l'inspecteur jugement" className="p-1.5 ml-1">
            <X size={14} />
          </PiSecondaryButton>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 flex flex-col gap-4 custom-scrollbar text-xs">
        {/* N1 — Synthèse jugement */}
        <section className="flex flex-col gap-2.5">
          <span className="pi-level-tag">N1 · Synthèse P1 / P0 / HUB</span>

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
              ) : hint ? (
                <>
                  <LightMatchIdentity
                    matchup={hint.matchName}
                    matchId={hint.matchId}
                    league={hint.league}
                    kickoffUtc={hint.kickoffUtc}
                    size="xs"
                  />
                  <div className="text-xs font-bold text-[var(--pi-text-primary)] mt-1.5">
                    {hint.marketLabel}
                  </div>
                  <div className="text-[10.5px] text-sky-700 dark:text-sky-300 mt-1 flex items-center gap-1.5">
                    <Loader2 size={11} className="animate-spin shrink-0" />
                    <span>Identité résolue par jointure Bet_ID · chargement automatique de la ligue en cours…</span>
                  </div>
                </>
              ) : (
                <LightMatchIdentity
                  matchup={null}
                  unresolvedHint="Identité du match disponible après chargement de la ligue"
                />
              )}
            </div>

            {probDisp && (
              <div className="text-right shrink-0">
                <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Prob. native</div>
                <PiNativeProbability
                  valueText={probDisp.text}
                  rawTitle={probDisp.raw ? `Exact : ${probDisp.raw}` : undefined}
                  className="text-lg"
                />
              </div>
            )}
            {ticketProbDisp && (
              <div className="text-right shrink-0">
                <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Prob. ticket</div>
                <span
                  className="font-mono text-sm font-bold text-[var(--pi-text-secondary)]"
                  title={`legs[].Prob = ${ticketProbDisp.raw} (distincte de prediction.probability)`}
                >
                  {ticketProbDisp.text}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
            <PiAnalyticalBadge tone={p1Meta.tone} title={`Verdict indépendant P1 : ${p1Meta.code}`}>
              P1 : {p1Meta.label}
            </PiAnalyticalBadge>
            {ev?.analyst_ai?.effective_verdict && ev.analyst_ai.effective_verdict !== row.independent_verdict && (
              <PiAnalyticalBadge tone={effMeta.tone} title={`Verdict effectif : ${effMeta.code}`}>
                Effectif : {effMeta.label}
              </PiAnalyticalBadge>
            )}
            <PiAnalyticalBadge tone={pyMeta.tone} title={`Python P0 : ${pyMeta.code}`}>
              P0 : {pyMeta.label}
            </PiAnalyticalBadge>
            <PiOperationalBadge tone={hubMeta.tone} title={`Liaison HUB : ${hubMeta.code}`}>
              HUB : {hubMeta.label}
            </PiOperationalBadge>
            {nativeMeta && (
              <PiOperationalBadge tone={nativeMeta.tone} title={nativeMeta.code}>
                {nativeMeta.shortLabel}
              </PiOperationalBadge>
            )}
            {ev && (
              <PiOperationalBadge tone={ev.admitted ? 'retain' : 'none'}>
                P3 : {ev.admitted ? 'Sélectionné' : 'Hors P3'}
              </PiOperationalBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ev ? (
              <PiSecondaryButton onClick={() => onOpenInLeagues(row.path, row.id, 'Jugements')}>
                <ExternalLink size={12} /> Ouvrir dans Ligues
              </PiSecondaryButton>
            ) : (
              <PiSecondaryButton onClick={() => onReference(row.id)}>
                <Link2 size={12} /> Résoudre l&apos;événement
              </PiSecondaryButton>
            )}
            <PiSecondaryButton onClick={() => onReference(`hub.${row.id}`)} title={`hub.${row.id}`}>
              <Link2 size={12} /> Voir la liaison HUB
            </PiSecondaryButton>
          </div>
        </section>

        {/* N2 — Arguments structurés & Confrontation */}
        <section className="flex flex-col gap-2.5 pt-3 border-t border-[var(--pi-border-strong)]">
          <span className="pi-level-tag">N2 · Arguments, Mécanismes &amp; Confrontation</span>

          {ev ? (
            <LightAiArgumentsBlock
              analystAi={ev.analyst_ai}
              judgments={judgments}
              resolvedEvents={resolvedEvents}
              onReference={onReference}
            />
          ) : (
            <PiWell className="p-3 space-y-2 text-[11px] text-[var(--pi-text-secondary)]">
              <p>
                Cet événement appartient à une ligue non encore chargée. Utilisez le sélecteur de ligue dans la barre
                supérieure pour charger sa ligue à la demande et consulter l&apos;ensemble des arguments, contre-signaux,
                limitations, dépendances et confrontations.
              </p>
              <PiSecondaryButton onClick={() => onReference(row.id)}>
                Résoudre l&apos;événement (inter-ligues)
              </PiSecondaryButton>
            </PiWell>
          )}
        </section>

        {/* N3 — Comparaisons liées */}
        {rowComparisons.length > 0 && (
          <section className="flex flex-col gap-2 pt-3 border-t border-[var(--pi-border-strong)]">
            <span className="pi-level-tag">N3 · Comparaisons liées ({rowComparisons.length})</span>
            {rowComparisons.map(([cid, comp]) => {
              const arg = comp ? judgments?.independent_arguments?.[comp.request_id]?.[comp.argument] : null;
              return (
                <LightComparisonCard
                  key={cid}
                  compId={cid}
                  comp={comp}
                  arg={arg}
                  judgments={judgments}
                  resolvedEvents={resolvedEvents}
                  onReference={onReference}
                  onOpenInLeagues={onOpenInLeagues}
                />
              );
            })}
          </section>
        )}

        {/* N4 — Contrat brut */}
        <section className="flex flex-col gap-2 pt-3 border-t border-[var(--pi-border-strong)]">
          <PiTechnicalButton expanded={showN4} onClick={() => setShowN4(prev => !prev)}>
            Identifiants &amp; détails contractuels bruts (N4)
          </PiTechnicalButton>
          {showN4 && (
            <PiWell className="p-2.5">
              <LightStructuredFields
                value={{
                  event_id: row.id,
                  python_tier: row.python_tier,
                  independent_verdict: row.independent_verdict,
                  hub_event_link_status: row.hub_event_link_status,
                  hub: row.hub,
                  analyst_ai: ev?.analyst_ai ?? null
                }}
                onReference={onReference}
              />
            </PiWell>
          )}
        </section>
      </div>
    </>
  );

  if (mode === 'inline') {
    return (
      <aside
        aria-label="Inspecteur jugement P1 Split View"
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
      aria-label="Inspecteur jugement P1"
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

export function PiLightJudgmentsView({
  indexProfile = '1.0',
  eventIndex = null,
  eventIndexLoading = false,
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
  onLoadLeaguesOnDemand = null,
  onOpenInLeagues,
  onReference,
  stickyDockTop = '42px',
  nowMs = Date.now()
}) {
  const [subTab, setSubTab] = useState('judgments'); // 'judgments' | 'comparisons'
  const [selectedLeagueQuick, setSelectedLeagueQuick] = useState('');
  const [leagueSelectorOpen, setLeagueSelectorOpen] = useState(false);
  const [selectedJudgmentId, setSelectedJudgmentId] = useState('');
  const [compSearch, setCompSearch] = useState('');
  const [compPage, setCompPage] = useState(0);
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

  const loadedLeagues = useMemo(
    () => leagueOptions.filter(opt => Boolean(loadedDocs[opt.path])),
    [leagueOptions, loadedDocs]
  );

  const allJudgmentRows = useMemo(
    () =>
      Object.entries(judgments?.p1_comparison?.events || {}).map(([id, item]) => {
        const detailedEvent = resolvedEvents[id] || null;
        const compactEvent = !detailedEvent ? eventIndex?.eventsById?.get?.(id) || null : null;
        const ev = detailedEvent || compactEvent;
        const hint = !ev ? eventHintsById?.get?.(id) || null : null;
        return {
          key: id,
          id,
          ...item,
          event: ev,
          detailedEvent,
          isLeagueLoaded: Boolean(detailedEvent),
          hint,
          confrontation: item.confrontation || ev?.analyst_ai?.confrontation || null,
          matchName: ev?.matchName || hint?.matchName || null,
          path: detailedEvent?.path || compactEvent?.leaguePath || hint?.leaguePath || ''
        };
      }),
    [judgments, resolvedEvents, eventIndex, eventHintsById]
  );

  const hintResolvedCount = useMemo(
    () => allJudgmentRows.filter(r => !r.event && Boolean(r.hint)).length,
    [allJudgmentRows]
  );

  // Chargement automatique du document détaillé de la ligue exacte à l'ouverture d'un jugement
  useEffect(() => {
    if (!selectedJudgmentId || !onLoadLeagueOnDemand) return;
    const row = allJudgmentRows.find(r => r.id === selectedJudgmentId);
    if (!row || row.isLeagueLoaded || !row.path) return;
    if (loadedDocs[row.path] || loadingPaths?.has?.(row.path)) return;
    onLoadLeagueOnDemand(row.path);
  }, [selectedJudgmentId, allJudgmentRows, loadedDocs, loadingPaths, onLoadLeagueOnDemand]);

  const handleSelectLeagueImmediate = path => {
    setSelectedLeagueQuick(path);
    if (path && !loadedDocs[path] && onLoadLeagueOnDemand) {
      onLoadLeagueOnDemand(path);
    }
  };

  // Compteurs globaux P1 (sur tout le catalogue judgments.json)
  const verdictCounts = useMemo(() => {
    const counts = { SUPPORTED: 0, CONDITIONAL: 0, MIXED: 0, CONTRADICTED: 0, ABSTAINED: 0, MATCHED: 0 };
    for (const row of allJudgmentRows) {
      if (row.independent_verdict && Object.hasOwn(counts, row.independent_verdict)) {
        counts[row.independent_verdict] += 1;
      }
      if (row.hub_event_link_status === 'MATCHED') counts.MATCHED += 1;
    }
    return counts;
  }, [allJudgmentRows]);

  const evalRow = useMemo(
    () => (row, testFilters) => judgmentRowPassesFilters(row, testFilters, { nowMs }),
    [nowMs]
  );

  const filteredRows = useMemo(
    () => allJudgmentRows.filter(row => evalRow(row, filters)),
    [allJudgmentRows, filters, evalRow]
  );

  const hasTemporalData = useMemo(
    () => allJudgmentRows.some(r => r.event && hasLightEventTemporalInfo(r.event)),
    [allJudgmentRows]
  );

  const liveWhatIfCount = useMemo(
    () =>
      hasTemporalData
        ? computeAnalyticalWhatIfCounts(allJudgmentRows, filters, evalRow, 'liveEstimatedOnly', [true])[true] ?? 0
        : 0,
    [allJudgmentRows, filters, evalRow, hasTemporalData]
  );

  const drawerOptions = useMemo(() => {
    const independentVerdicts = new Set();
    const pyTiers = new Set();
    const hubLinkStatuses = new Set();
    const leagues = new Set();
    const matches = new Map();
    const families = new Set();
    const scopes = new Set();
    const directions = new Set();
    const lines = new Set();
    const aiCoverages = new Set();
    const aiEffectiveVerdicts = new Set();
    const nativeAdmissions = new Set();

    for (const r of allJudgmentRows) {
      if (r.independent_verdict) independentVerdicts.add(r.independent_verdict);
      const tier = r.python_tier || r.event?.analyst_python?.qualitative_tier;
      if (tier) pyTiers.add(tier);
      const hub = r.hub_event_link_status || r.event?.native_path?.link_status;
      if (hub) hubLinkStatuses.add(hub);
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
        if (r.event.analyst_ai?.coverage) aiCoverages.add(r.event.analyst_ai.coverage);
        if (r.event.analyst_ai?.effective_verdict) aiEffectiveVerdicts.add(r.event.analyst_ai.effective_verdict);
        if (typeof r.event.native_admission === 'string') nativeAdmissions.add(r.event.native_admission);
      }
    }

    const indList = [...independentVerdicts].sort();
    const verdictWhatIf = computeAnalyticalWhatIfCounts(allJudgmentRows, filters, evalRow, 'independentVerdicts', indList);

    return {
      independentVerdicts: indList,
      verdictCounts: verdictWhatIf,
      pyTiers: [...pyTiers].sort(),
      hubLinkStatuses: [...hubLinkStatuses].sort(),
      leagues: [...leagues].sort((a, b) => getLeagueDisplayName(a).localeCompare(getLeagueDisplayName(b), 'fr')),
      matches: [...matches.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr')),
      families: ['SHOTS', 'SOT', 'CORNERS', 'THROWS', 'CLASSIC'].filter(f => families.has(f)),
      scopes: ['MATCH_TOTAL', 'H2H_STATS', 'TEAM_HOME', 'TEAM_AWAY', 'CLASSIC'].filter(s => scopes.has(s)),
      directions: [...directions].sort(),
      lines: [...lines].sort((a, b) => Number(a) - Number(b)),
      aiCoverages: [...aiCoverages].sort(),
      aiEffectiveVerdicts: [...aiEffectiveVerdicts].sort(),
      nativeAdmissions: [...nativeAdmissions].sort()
    };
  }, [allJudgmentRows, filters, evalRow]);

  const matchNamesMap = useMemo(
    () => Object.fromEntries(drawerOptions.matches.map(m => [m.id, m.label])),
    [drawerOptions.matches]
  );

  const toggleVerdict = v => {
    onChangeFilters(prev => {
      const cur = prev.independentVerdicts || [];
      return { ...prev, independentVerdicts: cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v] };
    });
  };

  const selectedRow = useMemo(
    () => (selectedJudgmentId ? allJudgmentRows.find(r => r.id === selectedJudgmentId) || null : null),
    [allJudgmentRows, selectedJudgmentId]
  );

  const selectedIndex = selectedJudgmentId ? filteredRows.findIndex(r => r.id === selectedJudgmentId) : -1;

  const comparisonEntries = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return Object.entries(judgments?.comparisons || {})
      .map(([compId, comp]) => {
        const arg = judgments?.independent_arguments?.[comp.request_id]?.[comp.argument] || null;
        return { compId, comp, arg };
      })
      .filter(({ compId, comp, arg }) => {
        if (!q) return true;
        const hay = [
          compId,
          comp.argument,
          arg?.claim,
          ...(comp.event_ids || []).map(eid => `${eid} ${resolvedEvents[eid]?.matchName || ''}`)
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
  }, [judgments, compSearch, resolvedEvents]);

  useEffect(() => {
    setCompPage(0);
  }, [compSearch]);

  const columns = useMemo(
    () => [
      {
        key: 'event',
        label: 'Événement / Match',
        value: row => row.matchName || row.id,
        render: row => (
          <div className="min-w-[180px] max-w-[270px]">
            {row.event ? (
              <>
                <LightMatchIdentity
                  matchup={row.matchName}
                  matchId={row.event.identity?.match_id}
                  league={row.event.identity?.league}
                  size="xs"
                  showLeague={false}
                  compact
                />
                <div className="inline-flex items-center gap-1 text-[10.5px] text-[var(--pi-text-muted)] mt-0.5">
                  <LightMarketFamilyIcon family={classifyLightMarket(row.event).family} size={11} className="shrink-0" />
                  <span>
                    {classifyLightMarket(row.event).marketLabel} ·{' '}
                    <span className="font-mono">{formatLightSelectionSummary(row.event)}</span>
                  </span>
                </div>
              </>
            ) : row.hint ? (
              <>
                <LightMatchIdentity
                  matchup={row.hint.matchName}
                  matchId={row.hint.matchId}
                  league={row.hint.league}
                  size="xs"
                  showLeague={false}
                  compact
                />
                <div className="text-[10.5px] text-[var(--pi-text-muted)] mt-0.5 flex items-center gap-1.5">
                  <span className="truncate">{row.hint.marketLabel}</span>
                  <span
                    className="px-1 py-0.2 rounded bg-sky-500/12 text-sky-700 dark:text-sky-300 text-[9.5px] font-semibold shrink-0"
                    title="Identité résolue par jointure exacte Bet_ID (tickets.json). Cliquer charge la ligue complète."
                  >
                    Bet_ID
                  </span>
                </div>
              </>
            ) : (
              <LightMatchIdentity
                matchup={null}
                unresolvedHint="Ligue non chargée"
              />
            )}
          </div>
        )
      },
      {
        key: 'prob',
        label: 'Prob.',
        align: 'right',
        defaultDir: -1,
        value: row => row.event?.prediction?.probability,
        render: row => {
          if (row.event) {
            const p = formatLightProbability(row.event.prediction?.probability, 2);
            return <PiNativeProbability valueText={p.text} rawTitle={p.raw || undefined} />;
          }
          if (row.hint?.ticketLegProbability != null) {
            const tp = formatLightProbability(row.hint.ticketLegProbability, 2);
            return (
              <span
                className="font-mono text-[10.5px] text-[var(--pi-text-muted)]"
                title={`Probabilité jambe ticket (legs[].Prob = ${tp.raw}) — probabilité analytique non disponible sans ligue`}
              >
                T:{tp.text}
              </span>
            );
          }
          return <span className="text-[var(--pi-text-dim)]">—</span>;
        }
      },
      {
        key: 'python_tier',
        label: 'Python P0',
        value: row => row.python_tier || row.event?.analyst_python?.qualitative_tier,
        render: row => {
          const meta = getPythonTierMeta(row.python_tier || row.event?.analyst_python?.qualitative_tier);
          return (
            <PiAnalyticalBadge tone={meta.tone} title={meta.code} className="text-[10px]">
              {meta.label}
            </PiAnalyticalBadge>
          );
        }
      },
      {
        key: 'independent_verdict',
        label: 'Verdict P1',
        value: row => row.independent_verdict,
        render: row => {
          const meta = getAiVerdictMeta(row.independent_verdict);
          return (
            <PiAnalyticalBadge tone={meta.tone} title={meta.code} className="text-[10px]">
              {meta.label}
            </PiAnalyticalBadge>
          );
        }
      },
      {
        key: 'confrontation',
        label: 'Confrontation',
        value: row => row.event?.analyst_ai?.confrontation?.position || '',
        render: row => {
          const conf = row.event?.analyst_ai?.confrontation;
          if (!conf) return <span className="text-[10.5px] text-[var(--pi-text-dim)]">{row.event ? 'Aucune' : '—'}</span>;
          const meta = getConfrontationMeta(conf.position);
          return (
            <div className="flex flex-wrap items-center gap-1">
              <PiAnalyticalBadge tone={meta.tone} title={conf.position} className="text-[10px]">
                {meta.label}
              </PiAnalyticalBadge>
              {conf.revision && (
                <span className="font-mono text-[9.5px] px-1 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                  → {conf.revision}
                </span>
              )}
            </div>
          );
        }
      },
      {
        key: 'hub_link',
        label: 'HUB / P3',
        value: row => `${row.hub_event_link_status || ''}_${row.event?.admitted ? '1' : '0'}`,
        render: row => {
          const hubMeta = getHubLinkMeta(row.hub_event_link_status);
          return (
            <div className="flex flex-wrap items-center gap-1">
              <PiOperationalBadge tone={hubMeta.tone} title={hubMeta.code}>
                {hubMeta.label}
              </PiOperationalBadge>
              {row.event?.admitted && <PiOperationalBadge tone="retain">P3</PiOperationalBadge>}
            </div>
          );
        }
      },
      {
        key: 'inspect',
        label: '',
        sortable: false,
        align: 'right',
        render: row => (
          <PiInspectButton
            icon={false}
            onClick={e => {
              e.stopPropagation();
              setSelectedJudgmentId(row.id);
            }}
            className="px-2 py-0.5 text-[10.5px]"
          >
            {selectedJudgmentId === row.id ? 'Actif' : 'Lire'}
          </PiInspectButton>
        )
      }
    ],
    [selectedJudgmentId]
  );

  const activeFiltersCount = useMemo(
    () => countActiveAnalyticalFilters(filters, INITIAL_LIGHT_JUDGMENT_FILTERS),
    [filters]
  );

  const activeChips = useMemo(
    () => buildLightAnalyticalFilterChips(filters, { matchNames: matchNamesMap, formatLeague: getLeagueDisplayName }),
    [filters, matchNamesMap]
  );

  const compPageSize = 20;
  const compTotalPages = Math.max(1, Math.ceil(comparisonEntries.length / compPageSize));

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* Bandeau synthèse + Chargement sélectif ergonomique par sélecteur de ligue */}
      <PiSurfacePanel className={`relative p-3.5 flex flex-col gap-3 ${leagueSelectorOpen ? 'z-[35]' : ''}`}>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          <LightMetricTile label="Jugements P1" value={allJudgmentRows.length} note="Revue analytique P1" />
          <LightMetricTile
            label="Soutenus (P1)"
            value={verdictCounts.SUPPORTED}
            accentClass="text-[var(--pi-st-strong-text)]"
            active={(filters.independentVerdicts || []).includes('SUPPORTED')}
            onClick={() => toggleVerdict('SUPPORTED')}
          />
          <LightMetricTile
            label="Conditionnels"
            value={verdictCounts.CONDITIONAL}
            accentClass="text-[var(--pi-st-cond-text)]"
            active={(filters.independentVerdicts || []).includes('CONDITIONAL')}
            onClick={() => toggleVerdict('CONDITIONAL')}
          />
          <LightMetricTile
            label="Liés au HUB"
            value={verdictCounts.MATCHED}
            note={`Statut : ${judgments?.p1_comparison?.hub_binding?.status || '—'}`}
            accentClass="text-[var(--pi-op-retain-text)]"
          />
          <LightMetricTile
            label="Ligues enrichies"
            value={`${loadedLeagues.length} / ${leagueOptions.length}`}
            note="Chargement explicite"
          />
        </div>

        <LightStackedBar
          label="Répartition des verdicts indépendants P1"
          total={allJudgmentRows.length}
          segments={[
            { key: 'SUPPORTED', label: 'Soutenu', value: verdictCounts.SUPPORTED, color: 'var(--pi-st-strong-text)' },
            { key: 'CONDITIONAL', label: 'Conditionnel', value: verdictCounts.CONDITIONAL, color: 'var(--pi-st-cond-text)' },
            { key: 'MIXED', label: 'Mixte', value: verdictCounts.MIXED, color: 'var(--pi-st-frag-text)' },
            { key: 'CONTRADICTED', label: 'Contredit', value: verdictCounts.CONTRADICTED, color: 'var(--pi-st-contra-text)' },
            { key: 'ABSTAINED', label: 'Abstention', value: verdictCounts.ABSTAINED, color: 'var(--pi-border-strong)' }
          ]}
        />

        {/* Sélecteur de ligue à chargement automatique (zéro double clic « Charger ») */}
        <div className="pt-2.5 border-t border-[var(--pi-border-subtle)] flex flex-col gap-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="text-[11px] text-[var(--pi-text-secondary)]">
              <strong className="text-[var(--pi-text-primary)]">Enrichissement sélectif automatique :</strong>{' '}
              sélectionnez une ligue pour la charger immédiatement sans second clic.
              {hintResolvedCount > 0 && (
                <span className="ml-1 text-sky-700 dark:text-sky-300">
                  ({hintResolvedCount} jugement(s) déjà identifiés par jointure exacte Bet_ID.)
                </span>
              )}
            </div>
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
                  ariaLabel="Sélectionner une ligue à charger automatiquement dans Jugements"
                  showReviewCounts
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

          {loadedLeagues.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="text-[var(--pi-text-muted)] font-semibold">En mémoire :</span>
              {loadedLeagues.map(opt => (
                <span
                  key={opt.path}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]"
                >
                  <LeagueLogo league={opt.league} size="xs" />
                  <span>{getLeagueDisplayName(opt.league)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </PiSurfacePanel>

      {/* Sous-onglets Jugements vs Comparaisons */}
      <div className="pi-panel p-2 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Sous-vues Jugements" className="pi-tab-list pi-subtab-list">
          <PiTabButton
            active={subTab === 'judgments'}
            onClick={() => setSubTab('judgments')}
            count={filteredRows.length}
            alwaysShowCount
          >
            Jugements P1 &amp; Confrontations
          </PiTabButton>
          <PiTabButton
            active={subTab === 'comparisons'}
            onClick={() => setSubTab('comparisons')}
            count={comparisonEntries.length}
            alwaysShowCount
          >
            Comparaisons publiées
          </PiTabButton>
        </div>

        {subTab === 'judgments' && activeFiltersCount > 0 && (
          <PiSecondaryButton onClick={onResetFilters} className="px-2 py-1 text-[11px]">
            <RotateCcw size={11} /> Réinitialiser ({activeFiltersCount})
          </PiSecondaryButton>
        )}
      </div>

      {/* SOUS-ONGLET 1 : JUGEMENTS */}
      {subTab === 'judgments' && (
        <>
          <section
            ref={dockRef}
            {...dockEventHandlers}
            style={{ top: stickyDockTop }}
            className="md:sticky z-[25] focus-within:z-[35] pi-dock-surface p-2 sm:p-2.5 flex flex-col gap-2"
          >
            {dockCollapsed ? (
              <div className="pi-dock-animate-in flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-bold text-[var(--pi-text-primary)]">Jugements P1</span>
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono font-bold shrink-0"
                    style={
                      activeFiltersCount > 0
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
                    <span>{activeFiltersCount} filtre{activeFiltersCount > 1 ? 's' : ''}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--pi-text-muted)]">
                    · <strong className="text-[var(--pi-text-primary)]">{filteredRows.length}</strong> / {allJudgmentRows.length} jugements
                  </span>
                </div>
                <PiDockModeControls
                  dockMode={dockMode}
                  dockCollapsed={dockCollapsed}
                  onSelectMode={handleSelectDockMode}
                  onToggleCollapsed={handleToggleDockCollapsed}
                  contextLabel="panneau de contrôle Jugements"
                  className="ml-auto"
                />
              </div>
            ) : (
              <div className="pi-dock-animate-in flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
                <input
                  aria-label="Rechercher un jugement"
                  className="pi-control-field w-full h-9 pl-8 pr-2.5 text-xs placeholder:text-[var(--pi-text-dim)]"
                  value={filters.search || ''}
                  onChange={e => onChangeFilters({ search: e.target.value })}
                  placeholder="Match, équipe, marché, verdict ou ID…"
                />
              </div>

              {hasTemporalData && (
                <button
                  type="button"
                  aria-pressed={Boolean(filters.liveEstimatedOnly)}
                  onClick={() => onChangeFilters(prev => ({ ...prev, liveEstimatedOnly: !prev.liveEstimatedOnly }))}
                  title={`LIVE estimé (0–${ESTIMATED_LIVE_WINDOW_MINUTES} min) sur les ${loadedLeagues.length}/${leagueOptions.length} ligue(s) chargée(s).`}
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
                  activeFiltersCount > 0
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40'
                    : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)] hover:border-emerald-500/40'
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Filtres avancés</span>
                {activeFiltersCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-[10px] leading-none">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              <select
                aria-label="Filtrer par état de chargement ligue"
                className="pi-control-field h-9 px-2 text-xs"
                value={filters.enrichment || 'ALL'}
                onChange={e => onChangeFilters({ enrichment: e.target.value })}
              >
                <option value="ALL">Tous états</option>
                <option value="LOADED">Ligue chargée</option>
                <option value="UNLOADED">Catalogue P1 seul</option>
              </select>

              <span className="pi-cmd-sep hidden sm:inline-block" aria-hidden="true" />

              <PiDockModeControls
                dockMode={dockMode}
                dockCollapsed={dockCollapsed}
                onSelectMode={handleSelectDockMode}
                onToggleCollapsed={handleToggleDockCollapsed}
                contextLabel="panneau de contrôle Jugements"
                className="ml-auto"
              />
            </div>

            {/* Filtres rapides : Verdicts indépendants P1 */}
            <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-[var(--pi-border-subtle)]">
              <button
                type="button"
                aria-pressed={(filters.independentVerdicts?.length || 0) === 0}
                data-selected={(filters.independentVerdicts?.length || 0) === 0 ? 'true' : 'false'}
                onClick={() => onChangeFilters({ independentVerdicts: [] })}
                className="pi-filter-chip px-2 py-1 text-[11px]"
              >
                Tous verdicts
              </button>
              {VERDICT_CHIPS.filter(c => c.id !== 'ALL').map(chip => {
                const selected = (filters.independentVerdicts || []).includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={selected}
                    data-selected={selected ? 'true' : 'false'}
                    onClick={() => toggleVerdict(chip.id)}
                    className="pi-filter-chip px-2 py-1 text-[11px] inline-flex items-center gap-1"
                  >
                    <span>{chip.label}</span>
                    <span className="font-mono text-[10px] opacity-75">
                      ({drawerOptions.verdictCounts?.[chip.id] ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
                <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)] mr-1">
                  {filteredRows.length} / {allJudgmentRows.length} jugements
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
            mode="judgments"
            filters={filters}
            onChangeFilters={onChangeFilters}
            onReset={onResetFilters}
            options={drawerOptions}
            activeChips={activeChips}
            totalCount={allJudgmentRows.length}
            filteredCount={filteredRows.length}
            loadedLeaguesCount={loadedLeagues.length}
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
                selectedRowKey={selectedJudgmentId || null}
                onRowClick={row => setSelectedJudgmentId(row.id)}
                ariaLabel="Tableau des jugements P1"
              />
            </div>

            {selectedRow && isDesktopXl && (
              <JudgmentInspectorPanel
                mode="inline"
                row={selectedRow}
                judgments={judgments}
                resolvedEvents={resolvedEvents}
                onClose={() => setSelectedJudgmentId('')}
                onOpenInLeagues={onOpenInLeagues}
                onReference={onReference}
                hasPrev={selectedIndex > 0}
                hasNext={selectedIndex >= 0 && selectedIndex < filteredRows.length - 1}
                onPrev={() => selectedIndex > 0 && setSelectedJudgmentId(filteredRows[selectedIndex - 1].id)}
                onNext={() =>
                  selectedIndex >= 0 &&
                  selectedIndex < filteredRows.length - 1 &&
                  setSelectedJudgmentId(filteredRows[selectedIndex + 1].id)
                }
                currentIndex={selectedIndex}
                totalCount={filteredRows.length}
              />
            )}
          </div>

          {selectedRow && !isDesktopXl && (
            <JudgmentInspectorPanel
              mode="overlay"
              row={selectedRow}
              judgments={judgments}
              resolvedEvents={resolvedEvents}
              onClose={() => setSelectedJudgmentId('')}
              onOpenInLeagues={onOpenInLeagues}
              onReference={onReference}
              hasPrev={selectedIndex > 0}
              hasNext={selectedIndex >= 0 && selectedIndex < filteredRows.length - 1}
              onPrev={() => selectedIndex > 0 && setSelectedJudgmentId(filteredRows[selectedIndex - 1].id)}
              onNext={() =>
                selectedIndex >= 0 &&
                selectedIndex < filteredRows.length - 1 &&
                setSelectedJudgmentId(filteredRows[selectedIndex + 1].id)
              }
              currentIndex={selectedIndex}
              totalCount={filteredRows.length}
            />
          )}
        </>
      )}

      {/* SOUS-ONGLET 2 : COMPARAISONS PUBLIÉES */}
      {subTab === 'comparisons' && (
        <PiSurfacePanel className="p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-[var(--pi-text-muted)]">
              Comparaisons inter-lignes et inter-marchés publiées par P1. Cliquez sur un événement ou une preuve pour
              résoudre sa référence.
            </div>
            <div className="relative w-full sm:w-72">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
              <input
                aria-label="Rechercher une comparaison"
                className="pi-control-field w-full h-8 pl-8 pr-2.5 text-xs"
                value={compSearch}
                onChange={e => setCompSearch(e.target.value)}
                placeholder="Match, argument ou identifiant…"
              />
            </div>
          </div>

          {comparisonEntries.length === 0 ? (
            <PiWell className="p-6 text-center text-[var(--pi-text-muted)]">
              Aucune comparaison publiée ne correspond à cette recherche.
            </PiWell>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {comparisonEntries.slice(compPage * compPageSize, (compPage + 1) * compPageSize).map(({ compId, comp, arg }) => (
                  <LightComparisonCard
                    key={compId}
                    compId={compId}
                    comp={comp}
                    arg={arg}
                    judgments={judgments}
                    resolvedEvents={resolvedEvents}
                    compactEventsById={eventIndex?.eventsById || null}
                    eventHintsById={eventHintsById}
                    loadingPaths={loadingPaths}
                    onLoadLeaguesOnDemand={onLoadLeaguesOnDemand}
                    onReference={onReference}
                    onOpenInLeagues={onOpenInLeagues}
                  />
                ))}
              </div>

              {compTotalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[var(--pi-text-muted)]">
                  <span className="font-mono tabular-nums">
                    {compPage * compPageSize + 1}–{Math.min((compPage + 1) * compPageSize, comparisonEntries.length)} /{' '}
                    {comparisonEntries.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <PiSecondaryButton disabled={compPage === 0} onClick={() => setCompPage(p => Math.max(0, p - 1))}>
                      <ChevronLeft size={12} /> Précédent
                    </PiSecondaryButton>
                    <PiSecondaryButton
                      disabled={compPage + 1 >= compTotalPages}
                      onClick={() => setCompPage(p => Math.min(compTotalPages - 1, p + 1))}
                    >
                      Suivant <ChevronRight size={12} />
                    </PiSecondaryButton>
                  </div>
                </div>
              )}
            </>
          )}
        </PiSurfacePanel>
      )}
    </div>
  );
}
