import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSearch,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';
import { SS3G_FAMILIES } from '../../utils/statisticalIntelligenceLoader';
import {
  COMPARATIVE_COLOR_MODES,
  METRIC_ORIENTATIONS,
  resolveDynamicComparativeState,
  SCANNER_METRIC_KINDS
} from '../../utils/statisticalIntelligenceMetricRegistry';
import {
  buildDominanceDifferential,
  buildDumbbellDataset,
  buildGroupedBarDataset,
  buildMarketComparisonRows,
  buildQuantilePlotDataset,
  buildRadarProfile,
  buildTripleEstimatorRadars,
  extractConditionalExpressionsView,
  extractTimeSeriesFromSeriesDoc,
  loadSeriesHistoryForMatch
} from '../../utils/statisticalIntelligenceInvestigation';
import { buildScannerRow } from '../../utils/statisticalIntelligenceScanner';
import {
  COMPARATIVE_COLOR_MODE_META,
  formatAdaptiveMetricPair,
  formatBytesCompact,
  formatKickoffTooltip,
  formatLocalKickoffCompact,
  formatMetricNum,
  formatSignedDelta,
  getCaptureCategoryMeta,
  getConditionalDriverLabel,
  getContextSideBadgeMeta,
  getJusticeColorClass,
  getMomentumColorClass,
  getToneCssVar,
  RADAR_MODE_META,
  TRIPLE_RADAR_REF_MODE_META,
  TRIPLE_RADAR_REF_MODES
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiFilterChip,
  PiPrimaryButton,
  PiSecondaryButton,
  PiSurfacePanel,
  PiWarningBadge
} from '../predictionIntelligence/piPrimitives';
import { LightMatchIdentity } from '../predictionIntelligence/PiLightShared';
import { ComparativeHeatmap } from './charts/ComparativeHeatmap';
import { DivergingBarChart } from './charts/DivergingBarChart';
import { ComparativeRadarChart } from './charts/ComparativeRadarChart';
import { GroupedBarChart } from './charts/GroupedBarChart';
import { DumbbellChart } from './charts/DumbbellChart';
import { QuantilePlot } from './charts/QuantilePlot';
import { TimeSeriesChart } from './charts/TimeSeriesChart';
import { SiEvidenceMechanismsView } from './SiEvidenceMechanismsView';
import { SiResearchComparisonView } from './SiResearchComparisonView';
import { SiDocInfoButton } from './SiDocumentationPanel';
import { SiAdaptiveToolbar } from './SiAdaptiveToolbar';
import { EVIDENCE_PERSPECTIVES } from '../../utils/statisticalIntelligenceEvidence';
import { loadSeriesV9DiagnosticForMatch } from '../../utils/seriesV9DiagnosticLoader';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

function formatPctProb(prob) {
  if (!isFiniteNum(prob)) return 'N/D';
  return `${(prob * 100).toFixed(1)}%`;
}

export function SiMatchInvestigationView({
  index,
  analyticalDocs = {},
  selectedLedgerRow = null,
  selectedDetailedJoin = null,
  compareLedgerRow = null,
  compareDetailedJoin = null,
  allLedgerRows = [],
  visibleLedgerRows = [],
  loadedLeagues = {},
  leagueErrors = {},
  loadingLeaguePath = '',
  coreSession = null,
  filters,
  onChangeFilters,
  radarMode = 'statistical_strength',
  onChangeRadarMode,
  tripleRefMode = TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE,
  onChangeTripleRefMode,
  investigationSectionControlled = undefined,
  onChangeInvestigationSection = undefined,
  onSelectCompareMatchB = null,
  onSwapCompareMatches = null,
  onRemoveCompareMatchB = null,
  onExitComparison = null,
  onSelectMatch,
  onLoadLeague,
  onOpenDiagnostics,
  onOpenGuide = null,
  stickyDockTop = '44px',
  dockMode = 'auto',
  onChangeDockMode,
  initialSeriesState = null,
  initialInvestigationSection = 'comparative',
  initialEvidencePerspective = 'convergence',
  initialSeriesV9State = null
}) {
  const [toolbarCompact, setToolbarCompact] = useState(false);
  const [internalInvestigationSection, setInternalInvestigationSection] = useState(initialInvestigationSection);
  const investigationSection =
    investigationSectionControlled !== undefined
      ? investigationSectionControlled
      : internalInvestigationSection;
  const setInvestigationSection = nextVal => {
    const resolved = typeof nextVal === 'function' ? nextVal(investigationSection) : nextVal;
    if (onChangeInvestigationSection) onChangeInvestigationSection(resolved);
    else setInternalInvestigationSection(resolved);
  };

  const [evidencePerspective, setEvidencePerspective] = useState(initialEvidencePerspective);
  const [radarFocus, setRadarFocus] = useState(false);
  const [groupedVariant, setGroupedVariant] = useState('prod_vs_concessions');
  const [dumbbellVariant, setDumbbellVariant] = useState('b1_vs_contextual');
  const [tsWindowScope, setTsWindowScope] = useState('venue');
  const [tsMetric, setTsMetric] = useState('own_for');
  const [seriesState, setSeriesState] = useState(
    initialSeriesState || { matchId: '', status: 'IDLE', doc: null, reason: null, url: null }
  );
  // Strictly isolated on-demand Series↔V9 states for Comparison A and Comparison B (session-scoped!)
  const activeSessionKey = index?.diagnostic_id || index?.run_id || '';
  const [seriesV9CompareA, setSeriesV9CompareA] = useState({ sessionKey: '', matchId: '', status: 'IDLE' });
  const [seriesV9CompareB, setSeriesV9CompareB] = useState({ sessionKey: '', matchId: '', status: 'IDLE' });

  const seriesCacheRef = useRef(new Map());
  const seriesEpochRef = useRef(0);
  const seriesV9CompareEpochARef = useRef(0);
  const seriesV9CompareEpochBRef = useRef(0);

  useEffect(() => {
    seriesV9CompareEpochARef.current += 1;
    seriesV9CompareEpochBRef.current += 1;
    setSeriesV9CompareA({ sessionKey: activeSessionKey, matchId: '', status: 'IDLE' });
    setSeriesV9CompareB({ sessionKey: activeSessionKey, matchId: '', status: 'IDLE' });
  }, [activeSessionKey]);

  const ss3gMatch = selectedDetailedJoin?.ss3gMatch || null;
  const coreMatch = selectedDetailedJoin?.coreMatch || selectedLedgerRow?.coreMatch || null;
  const activeColorMode = filters?.colorMode || COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE;
  const activeMetricKind = filters?.metricKind || 'contextual_estimator';
  const focusedFamily = filters?.family || 'ALL';
  const activeSingleFamily = SS3G_FAMILIES.includes(focusedFamily) ? focusedFamily : 'SHOTS';

  const fixtureParts = (selectedLedgerRow?.fixture || ss3gMatch?.fixture || '').split(' vs ');
  const homeTeamName = fixtureParts[0]?.trim() || 'HOME';
  const awayTeamName = fixtureParts[1]?.trim() || 'AWAY';

  // On-demand single-match Time Series loading (strictly for currently selected match, validated & cached)
  useEffect(() => {
    if (initialSeriesState && initialSeriesState.matchId === selectedLedgerRow?.matchId) {
      setSeriesState(initialSeriesState);
      return;
    }
    const matchId = selectedLedgerRow?.matchId || '';
    if (!matchId || !coreMatch) {
      setSeriesState({ matchId: '', status: 'IDLE', doc: null, reason: null, url: null });
      return;
    }
    if (seriesCacheRef.current.has(matchId)) {
      setSeriesState(seriesCacheRef.current.get(matchId));
      return;
    }
    const epoch = ++seriesEpochRef.current;
    setSeriesState({ matchId, status: 'LOADING', doc: null, reason: null, url: null });
    loadSeriesHistoryForMatch(coreMatch, {
      sessionId: coreSession?.sessionId || index?.run_id || '',
      runId: coreSession?.runId || ''
    }).then(res => {
      if (epoch !== seriesEpochRef.current) return;
      const nextState = { matchId, ...res };
      if (res.status === 'AVAILABLE') {
        seriesCacheRef.current.set(matchId, nextState);
      }
      setSeriesState(nextState);
    });
  }, [selectedLedgerRow?.matchId, coreMatch, coreSession?.sessionId, coreSession?.runId, index?.run_id, initialSeriesState]);

  const handleReloadSeries = () => {
    const matchId = selectedLedgerRow?.matchId || '';
    if (!matchId || !coreMatch) return;
    seriesCacheRef.current.delete(matchId);
    const epoch = ++seriesEpochRef.current;
    setSeriesState({ matchId, status: 'LOADING', doc: null, reason: null, url: null });
    loadSeriesHistoryForMatch(coreMatch, {
      sessionId: coreSession?.sessionId || index?.run_id || '',
      runId: coreSession?.runId || ''
    }).then(res => {
      if (epoch !== seriesEpochRef.current) return;
      const nextState = { matchId, ...res };
      if (res.status === 'AVAILABLE') seriesCacheRef.current.set(matchId, nextState);
      setSeriesState(nextState);
    });
  };

  // Prev / Next match quick navigation
  const navInfo = useMemo(() => {
    if (!selectedLedgerRow || !Array.isArray(visibleLedgerRows) || visibleLedgerRows.length === 0) {
      return { prev: null, next: null, position: 0, total: visibleLedgerRows?.length || 0 };
    }
    const idx = visibleLedgerRows.findIndex(r => r.matchId === selectedLedgerRow.matchId);
    if (idx < 0) return { prev: null, next: null, position: 0, total: visibleLedgerRows.length };
    return {
      prev: idx > 0 ? visibleLedgerRows[idx - 1] : null,
      next: idx < visibleLedgerRows.length - 1 ? visibleLedgerRows[idx + 1] : null,
      position: idx + 1,
      total: visibleLedgerRows.length
    };
  }, [selectedLedgerRow, visibleLedgerRows]);

  const scannerRow = useMemo(() => {
    if (!selectedLedgerRow || !ss3gMatch) return null;
    return buildScannerRow(selectedLedgerRow, ss3gMatch, { metricKind: activeMetricKind });
  }, [selectedLedgerRow, ss3gMatch, activeMetricKind]);

  const radarProfile = useMemo(
    () => buildRadarProfile(ss3gMatch, radarMode, activeColorMode),
    [ss3gMatch, radarMode, activeColorMode]
  );

  const tripleRadars = useMemo(
    () => buildTripleEstimatorRadars(ss3gMatch, { referenceMode: tripleRefMode, colorMode: activeColorMode }),
    [ss3gMatch, tripleRefMode, activeColorMode]
  );

  const dominanceRows = useMemo(
    () => buildDominanceDifferential(ss3gMatch, { metricKind: activeMetricKind, colorMode: activeColorMode }),
    [ss3gMatch, activeMetricKind, activeColorMode]
  );

  const groupedData = useMemo(
    () => buildGroupedBarDataset(ss3gMatch, groupedVariant, focusedFamily),
    [ss3gMatch, groupedVariant, focusedFamily]
  );

  const dumbbellData = useMemo(
    () => buildDumbbellDataset(ss3gMatch, dumbbellVariant, activeColorMode, focusedFamily),
    [ss3gMatch, dumbbellVariant, activeColorMode, focusedFamily]
  );

  const quantileData = useMemo(
    () => buildQuantilePlotDataset(ss3gMatch, activeSingleFamily),
    [ss3gMatch, activeSingleFamily]
  );

  const marketRows = useMemo(() => buildMarketComparisonRows(ss3gMatch), [ss3gMatch]);

  const conditionalView = useMemo(
    () => extractConditionalExpressionsView(ss3gMatch, activeSingleFamily),
    [ss3gMatch, activeSingleFamily]
  );

  const timeSeriesData = useMemo(() => {
    if (seriesState.status !== 'AVAILABLE' || !seriesState.doc) return null;
    return extractTimeSeriesFromSeriesDoc(seriesState.doc, {
      family: activeSingleFamily,
      windowScope: tsWindowScope,
      metric: tsMetric
    });
  }, [seriesState.status, seriesState.doc, activeSingleFamily, tsWindowScope, tsMetric]);

  const updateFilter = (key, value) => {
    onChangeFilters?.(prev => ({ ...prev, [key]: value }));
  };

  const handleLoadSeriesV9ForCompareSlot = (slot, targetCoreMatch, targetMatchId) => {
    if (!targetCoreMatch || !targetMatchId) return;
    const isA = slot === 'A';
    const epochRef = isA ? seriesV9CompareEpochARef : seriesV9CompareEpochBRef;
    const setState = isA ? setSeriesV9CompareA : setSeriesV9CompareB;
    const epoch = ++epochRef.current;
    const snapSession = activeSessionKey;
    setState({ sessionKey: snapSession, matchId: targetMatchId, status: 'LOADING' });
    loadSeriesV9DiagnosticForMatch(targetCoreMatch, {
      sessionId: coreSession?.sessionId || index?.run_id || '',
      runId: coreSession?.runId || ''
    })
      .then(res => {
        if (epoch !== epochRef.current) return;
        setState({ sessionKey: snapSession, matchId: targetMatchId, ...(res || { status: 'UNAVAILABLE' }) });
      })
      .catch(e => {
        if (epoch !== epochRef.current) return;
        setState({ sessionKey: snapSession, matchId: targetMatchId, status: 'ERROR', error: e?.message || String(e) });
      });
  };

  const effectiveSeriesV9CompareA =
    seriesV9CompareA.sessionKey === activeSessionKey &&
    seriesV9CompareA.matchId === (selectedLedgerRow?.matchId || '')
      ? seriesV9CompareA
      : { sessionKey: activeSessionKey, matchId: selectedLedgerRow?.matchId || '', status: 'IDLE' };

  const effectiveSeriesV9CompareB =
    seriesV9CompareB.sessionKey === activeSessionKey &&
    seriesV9CompareB.matchId === (compareLedgerRow?.matchId || '')
      ? seriesV9CompareB
      : { sessionKey: activeSessionKey, matchId: compareLedgerRow?.matchId || '', status: 'IDLE' };

  const handleSelectMatchById = matchIdToSelect => {
    if (!matchIdToSelect || !onSelectMatch) return;
    const found = (visibleLedgerRows || []).find(r => r.matchId === matchIdToSelect);
    if (found) onSelectMatch(found);
  };

  // Empty / Unselected match state (preserves 0-league startup budget; STILL allows A/B Comparison if active with unloaded/errored A!)
  if (!selectedLedgerRow || !ss3gMatch) {
    if (investigationSection === 'comparison' && (selectedLedgerRow || compareLedgerRow)) {
      return (
        <div className="flex flex-col gap-2" data-testid="si-space-investigation">
          <SiResearchComparisonView
            ledgerRowA={selectedLedgerRow}
            detailedJoinA={selectedDetailedJoin}
            ledgerRowB={compareLedgerRow}
            detailedJoinB={compareDetailedJoin}
            loadingLeaguePath={loadingLeaguePath}
            leagueErrors={leagueErrors}
            allLedgerRows={allLedgerRows.length > 0 ? allLedgerRows : visibleLedgerRows}
            metricKind={activeMetricKind}
            colorMode={activeColorMode}
            radarMode={radarMode}
            onChangeRadarMode={onChangeRadarMode}
            focusedFamily={activeSingleFamily}
            onChangeFocusedFamily={fam => updateFilter('family', fam)}
            seriesV9StateA={effectiveSeriesV9CompareA}
            seriesV9StateB={effectiveSeriesV9CompareB}
            onLoadSeriesV9A={() =>
              handleLoadSeriesV9ForCompareSlot('A', coreMatch, selectedLedgerRow?.matchId)
            }
            onLoadSeriesV9B={() =>
              handleLoadSeriesV9ForCompareSlot(
                'B',
                compareDetailedJoin?.coreMatch || compareLedgerRow?.coreMatch,
                compareLedgerRow?.matchId
              )
            }
            onSelectCompareMatchB={onSelectCompareMatchB}
            onSwapMatches={onSwapCompareMatches}
            onRemoveMatchB={onRemoveCompareMatchB}
            onExitComparison={() => {
              if (onExitComparison) onExitComparison();
              else setInvestigationSection('comparative');
            }}
            onOpenGuide={onOpenGuide}
          />
        </div>
      );
    }
    const isSelectedLoading = Boolean(
      selectedLedgerRow?.leaguePath && loadingLeaguePath === selectedLedgerRow.leaguePath
    );
    return (
      <div className="flex flex-col gap-2" data-testid="si-space-investigation">
        <PiSurfacePanel className="p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[var(--pi-text-primary)] font-bold">
              {isSelectedLoading ? (
                <Loader2 size={15} className="animate-spin text-[var(--pi-tab-active)]" />
              ) : (
                <FileSearch size={15} className="text-[var(--pi-tab-active)]" />
              )}
              <span>
                {isSelectedLoading
                  ? `Chargement de la ligue pour ${selectedLedgerRow.fixture}…`
                  : 'Match Investigation — Sélectionnez une rencontre pour ouvrir le Comparative Radar'}
              </span>
            </div>
            <span className="si-milestone-tag">WEB-019 · J3</span>
          </div>

          <p className="text-[11px] text-[var(--pi-text-muted)]">
            Aucune ligue n’est préchargée au démarrage. Cliquez sur une rencontre dans le rail gauche, dans le Statistical Scanner, ou sélectionnez directement une ligue ci-dessous pour charger la première rencontre et afficher immédiatement le Radar comparatif 8 modes et la triade d’estimateurs.
          </p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
            {(index?.leagues || []).map(lg => {
              const isLoading = loadingLeaguePath === lg.path;
              const isLoaded = Boolean(loadedLeagues[lg.path]);
              const bytes = analyticalDocs[lg.path]?.bytes;
              return (
                <button
                  key={lg.path}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onLoadLeague?.(lg.path, { autoSelectFirst: true })}
                  className="px-2.5 py-1.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] hover:border-[var(--pi-tab-active)] text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <LeagueLogo league={lg.league} size="xs" className="shrink-0" />
                    <span className="text-[11px] font-semibold text-[var(--pi-text-primary)] truncate">
                      {getLeagueDisplayName(lg.league)}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-[var(--pi-text-muted)] shrink-0">
                    {isLoading ? '…' : isLoaded ? `✓ ${lg.match_count}m` : `${lg.match_count}m · ${formatBytesCompact(bytes)}`}
                  </span>
                </button>
              );
            })}
          </div>
        </PiSurfacePanel>
      </div>
    );
  }

  const dna = ss3gMatch.statistical_match_dna || {};
  const dnaL1H = dna.team_statistical_dna?.HOME || {};
  const dnaL1A = dna.team_statistical_dna?.AWAY || {};
  const dnaL2H = dna.team_contextual_regime?.HOME || {};
  const dnaL2A = dna.team_contextual_regime?.AWAY || {};
  const dnaL3HA = dna.opponent_interaction?.HOME_ATTACK_VS_AWAY_DEFENSE?.families || {};
  const dnaL3AH = dna.opponent_interaction?.AWAY_ATTACK_VS_HOME_DEFENSE?.families || {};
  const dnaL4 = dna.resultant_match_structure || {};
  const cc = ss3gMatch.contextual_confrontation || {};
  const goalsIsolation = ss3gMatch.statistical_model_diagnostic?.goals_l3_auc_regulator_applicable === false;
  const capMeta = getCaptureCategoryMeta(selectedLedgerRow.captureCategory);
  const homeCtxBadge = getContextSideBadgeMeta(cc.home);
  const awayCtxBadge = getContextSideBadgeMeta(cc.away);
  const activeColorMeta =
    COMPARATIVE_COLOR_MODE_META[activeColorMode] ||
    COMPARATIVE_COLOR_MODE_META[COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE];

  const invActiveMetricLabel =
    SCANNER_METRIC_KINDS.find(m => m.id === activeMetricKind)?.label || activeMetricKind;
  const invCompactSummary = (
    <>
      <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-[var(--pi-text-primary)] truncate max-w-[230px]" title={selectedLedgerRow.fixture}>
        <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: 'var(--si-team-home)' }} />
        <span className="truncate">{homeTeamName}</span>
        <span className="text-[var(--pi-text-dim)] font-normal">vs</span>
        <span className="truncate">{awayTeamName}</span>
        <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: 'var(--si-team-away)' }} />
      </span>
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={!navInfo.prev}
          onClick={() => navInfo.prev && onSelectMatch?.(navInfo.prev)}
          className="si-icon-action w-[24px] h-[24px]"
          title={navInfo.prev ? `Précédent : ${navInfo.prev.fixture}` : 'Première rencontre'}
          aria-label="Rencontre précédente"
        >
          <ChevronLeft size={12} aria-hidden="true" />
        </button>
        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)] tabular-nums px-0.5">
          {navInfo.position > 0 ? `${navInfo.position}/${navInfo.total}` : '—'}
        </span>
        <button
          type="button"
          disabled={!navInfo.next}
          onClick={() => navInfo.next && onSelectMatch?.(navInfo.next)}
          className="si-icon-action w-[24px] h-[24px]"
          title={navInfo.next ? `Suivant : ${navInfo.next.fixture}` : 'Dernière rencontre'}
          aria-label="Rencontre suivante"
        >
          <ChevronRight size={12} aria-hidden="true" />
        </button>
      </div>
      <PiFilterChip
        selected={investigationSection === 'comparative'}
        onClick={() => setInvestigationSection('comparative')}
        className="si-control-h text-[10px]"
      >
        Profile
      </PiFilterChip>
      <PiFilterChip
        selected={investigationSection === 'evidence'}
        onClick={() => setInvestigationSection('evidence')}
        className="si-control-h text-[10px]"
      >
        Evidence (8)
      </PiFilterChip>
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] whitespace-nowrap">
        {focusedFamily === 'ALL' ? '4 fam.' : focusedFamily}
      </span>
      <span className="hidden xl:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] whitespace-nowrap" title={invActiveMetricLabel}>
        {activeColorMeta.shortLabel}
      </span>
      <button
        type="button"
        onClick={() => onOpenDiagnostics?.()}
        className="si-icon-action"
        title="Ouvrir Unified Model Diagnostics"
        aria-label="Model Diagnostics"
      >
        <SlidersHorizontal size={12} aria-hidden="true" />
      </button>
    </>
  );

  return (
    <div className="flex flex-col gap-2" data-testid="si-space-investigation">
      {/* 1. Adaptive Sticky Match Header + Synchronized Controls (PI Parity) */}
      <SiAdaptiveToolbar
        stickyDockTop={stickyDockTop}
        dockMode={dockMode}
        onChangeDockMode={onChangeDockMode}
        compactControlled={toolbarCompact}
        onChangeCompact={setToolbarCompact}
        compactSummary={invCompactSummary}
        activeFilterCount={focusedFamily !== 'ALL' ? 1 : 0}
        testId="si-investigation-toolbar"
        ariaLabel="Contrôles de Match Investigation"
      >
        <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <LightMatchIdentity
              matchup={selectedLedgerRow.fixture}
              matchId={selectedLedgerRow.matchId}
              league={selectedLedgerRow.league}
              kickoffUtc={null}
              size="sm"
            />
            {formatLocalKickoffCompact(selectedLedgerRow.kickoffUtc) && (
              <span
                className="font-mono text-[10px] text-[var(--pi-text-muted)] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] tabular-nums whitespace-nowrap"
                title={formatKickoffTooltip(selectedLedgerRow.kickoffUtc)}
                data-testid="si-inv-kickoff"
              >
                {formatLocalKickoffCompact(selectedLedgerRow.kickoffUtc)}
              </span>
            )}
            <PiAnalyticalBadge tone={selectedDetailedJoin?.status === 'MATCHED' ? 'strong' : 'conditional'}>
              Core 1:1 : {selectedDetailedJoin?.status || selectedLedgerRow.joinStatus}
            </PiAnalyticalBadge>
            <PiAnalyticalBadge tone={capMeta.tone} title={capMeta.description}>
              {capMeta.shortLabel}
            </PiAnalyticalBadge>
            {ss3gMatch.kill_switch_active && (
              <PiWarningBadge>KILL-SWITCH ACTIF</PiWarningBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!navInfo.prev}
              onClick={() => navInfo.prev && onSelectMatch?.(navInfo.prev)}
              className="si-icon-action"
              title={navInfo.prev ? `Précédent : ${navInfo.prev.fixture}` : 'Première rencontre'}
              aria-label="Rencontre précédente"
            >
              <ChevronLeft size={13} aria-hidden="true" />
            </button>
            <span className="font-mono text-[10px] text-[var(--pi-text-muted)] px-1 tabular-nums">
              {navInfo.position > 0 ? `${navInfo.position}/${navInfo.total}` : '—'}
            </span>
            <button
              type="button"
              disabled={!navInfo.next}
              onClick={() => navInfo.next && onSelectMatch?.(navInfo.next)}
              className="si-icon-action"
              title={navInfo.next ? `Suivant : ${navInfo.next.fixture}` : 'Dernière rencontre'}
              aria-label="Rencontre suivante"
            >
              <ChevronRight size={13} aria-hidden="true" />
            </button>
            <PiSecondaryButton
              onClick={() => onOpenDiagnostics?.()}
              className="si-control-h px-2 text-[10px] ml-1"
              title="Basculer vers Unified Model Diagnostics en conservant la rencontre et les filtres"
            >
              <SlidersHorizontal size={11} />
              <span>Model Diagnostics</span>
            </PiSecondaryButton>
          </div>
        </div>

        {/* Persistent Synchronized Family / Color Mode / Metric Kind / Team Identity Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--pi-border-subtle)] text-[10.5px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1" role="group" aria-label="Famille synchronisée">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Famille :
              </span>
              {['ALL', ...SS3G_FAMILIES].map(fam => (
                <PiFilterChip
                  key={fam}
                  selected={focusedFamily === fam}
                  onClick={() => updateFilter('family', fam)}
                >
                  {fam === 'ALL' ? 'Toutes' : fam}
                </PiFilterChip>
              ))}
            </div>

            <span className="text-[var(--pi-border-strong)]">|</span>

            <div className="flex items-center gap-1" role="group" aria-label="Mode couleur comparative">
              {Object.values(COMPARATIVE_COLOR_MODES).map(mode => (
                <PiFilterChip
                  key={mode}
                  selected={activeColorMode === mode}
                  onClick={() => updateFilter('colorMode', mode)}
                  title={COMPARATIVE_COLOR_MODE_META[mode].description}
                >
                  {COMPARATIVE_COLOR_MODE_META[mode].shortLabel}
                </PiFilterChip>
              ))}
            </div>

            <select
              aria-label="Métrique différentiel et heatmap"
              value={activeMetricKind}
              onChange={e => updateFilter('metricKind', e.target.value)}
              className="si-filter-select"
            >
              {SCANNER_METRIC_KINDS.map(m => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--si-team-home)' }}>
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--si-team-home)' }} />
              {homeTeamName}
            </span>
            <span className="text-[var(--pi-text-dim)]">vs</span>
            <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--si-team-away)' }}>
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--si-team-away)' }} />
              {awayTeamName}
            </span>
          </div>
        </div>

        {/* Internal Match Investigation Layer Switcher: Comparative Profile (J3) <-> Evidence & Mechanisms (J5) <-> A/B Comparison (J6-B) */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--pi-border-subtle)]"
          data-testid="si-investigation-layer-bar"
        >
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Couches d'analyse Match Investigation">
            <PiFilterChip
              selected={investigationSection === 'comparative'}
              onClick={() => setInvestigationSection('comparative')}
              data-testid="si-layer-comparative"
            >
              Comparative Profile (Radar · DNA · Marchés)
            </PiFilterChip>
            <PiFilterChip
              selected={investigationSection === 'evidence'}
              onClick={() => setInvestigationSection('evidence')}
              data-testid="si-layer-evidence"
            >
              Evidence &amp; Mechanisms (8 perspectives)
            </PiFilterChip>
            <PiFilterChip
              selected={investigationSection === 'comparison'}
              onClick={() => setInvestigationSection('comparison')}
              data-testid="si-layer-comparison"
            >
              Comparaison A vs B{compareLedgerRow ? ' (2)' : ''}
            </PiFilterChip>
          </div>

          {investigationSection === 'comparative' && (
            <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-mono">
              <span className="text-[var(--pi-text-muted)]">Accès direct J5 :</span>
              {EVIDENCE_PERSPECTIVES.slice(0, 4).map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setEvidencePerspective(p.id);
                    setInvestigationSection('evidence');
                  }}
                  className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] hover:border-[var(--pi-tab-active)] hover:text-[var(--pi-text-primary)]"
                >
                  {p.shortLabel}
                </button>
              ))}
            </div>
          )}
        </div>
        </div>
      </SiAdaptiveToolbar>

      {/* J6-B LAYER: COMPARATIVE RESEARCH WORKSPACE (Match A vs Match B, inside Match Investigation) */}
      {investigationSection === 'comparison' ? (
        <SiResearchComparisonView
          ledgerRowA={selectedLedgerRow}
          detailedJoinA={selectedDetailedJoin}
          ledgerRowB={compareLedgerRow}
          detailedJoinB={compareDetailedJoin}
          loadingLeaguePath={loadingLeaguePath}
          leagueErrors={leagueErrors}
          allLedgerRows={allLedgerRows.length > 0 ? allLedgerRows : visibleLedgerRows}
          metricKind={activeMetricKind}
          colorMode={activeColorMode}
          radarMode={radarMode}
          onChangeRadarMode={onChangeRadarMode}
          focusedFamily={activeSingleFamily}
          onChangeFocusedFamily={fam => updateFilter('family', fam)}
          seriesV9StateA={effectiveSeriesV9CompareA}
          seriesV9StateB={effectiveSeriesV9CompareB}
          onLoadSeriesV9A={() =>
            handleLoadSeriesV9ForCompareSlot('A', coreMatch, selectedLedgerRow?.matchId)
          }
          onLoadSeriesV9B={() =>
            handleLoadSeriesV9ForCompareSlot(
              'B',
              compareDetailedJoin?.coreMatch || compareLedgerRow?.coreMatch,
              compareLedgerRow?.matchId
            )
          }
          onSelectCompareMatchB={onSelectCompareMatchB}
          onSwapMatches={onSwapCompareMatches}
          onRemoveMatchB={onRemoveCompareMatchB}
          onExitComparison={() => {
            if (onExitComparison) onExitComparison();
            else setInvestigationSection('comparative');
          }}
          onOpenGuide={onOpenGuide}
        />
      ) : investigationSection === 'evidence' ? (
        <SiEvidenceMechanismsView
          selectedLedgerRow={selectedLedgerRow}
          selectedDetailedJoin={selectedDetailedJoin}
          loadedLeagues={loadedLeagues}
          coreSession={coreSession}
          index={index}
          focusedFamily={focusedFamily}
          onChangeFocusedFamily={fam => updateFilter('family', fam)}
          onSelectMatchById={handleSelectMatchById}
          activePerspective={evidencePerspective}
          onChangePerspective={setEvidencePerspective}
          initialSeriesV9State={initialSeriesV9State}
        />
      ) : (
      <>
      {/* 2. P0 HERO STAGE: Comparative Statistical Radar (8 Modes + Focus Mode) + Dominance Differential & Heatmap */}
      <div
        className="si-inv-hero-grid"
        data-radar-focus={radarFocus ? 'true' : 'false'}
        data-testid="si-investigation-hero"
      >
        {/* Left: Comparative Statistical Radar P0 */}
        <PiDomainCard
          domain="pi"
          title={`Comparative Statistical Radar — ${radarProfile.title}`}
          headerRight={
            <div className="flex items-center gap-2">
              <SiDocInfoButton docId="radar_8_modes" onOpenGuide={onOpenGuide} />
              <span className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                max {radarProfile.maxPlotValue.toFixed(1)}× · {activeColorMeta.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => setRadarFocus(prev => !prev)}
                data-testid="si-radar-focus-toggle"
                aria-pressed={radarFocus}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] hover:border-[var(--pi-tab-active)]"
                title={radarFocus ? 'Revenir à la vue côte à côte' : 'Agrandir le Radar en mode Focus'}
              >
                {radarFocus ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                <span>{radarFocus ? 'Réduire' : 'Focus'}</span>
              </button>
            </div>
          }
        >
          <div className="p-2.5 flex flex-col gap-2.5 si-radar-card-body">
            {/* 8 Radar Modes Selector */}
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Modes du Comparative Radar">
              {RADAR_MODE_META.map(m => (
                <PiFilterChip
                  key={m.id}
                  selected={radarMode === m.id}
                  onClick={() => onChangeRadarMode?.(m.id)}
                  title={m.description}
                >
                  {m.shortLabel}
                </PiFilterChip>
              ))}
            </div>

            <div className="si-radar-stage" data-focus={radarFocus ? 'true' : 'false'}>
              <div className="flex items-center justify-center min-w-0">
                <ComparativeRadarChart
                  axes={radarProfile.axes}
                  maxPlotValue={radarProfile.maxPlotValue}
                  referenceBaseline={radarProfile.referenceBaseline}
                  homeLabel={homeTeamName}
                  awayLabel={awayTeamName}
                  colorMode={activeColorMode}
                  focusedFamily={focusedFamily}
                  onSelectFamily={fam => updateFilter('family', focusedFamily === fam ? 'ALL' : fam)}
                  size={radarFocus ? 390 : 336}
                  isDefensiveNativeRatio={radarProfile.isDefensiveNativeRatio}
                  testId="si-primary-radar"
                />
              </div>

              {/* Adaptive Axis Reference & Provenance Table (right when space allows, stacked underneath when narrow) */}
              <div className="flex flex-col gap-2 min-w-0">
                <p className="text-[11px] text-[var(--pi-text-secondary)] leading-snug">
                  {radarProfile.subtitle}
                </p>
                <div className="overflow-x-auto rounded-md border border-[var(--pi-border-subtle)]">
                  <table className="si-compact-table">
                    <thead>
                      <tr>
                        <th>Axe</th>
                        <th className="text-right">HOME</th>
                        <th className="text-right">AWAY</th>
                        <th className="text-right">Réf. H/A</th>
                        <th className="text-right">Ratio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {radarProfile.axes.map(ax => (
                        <tr
                          key={ax.id}
                          data-selected={focusedFamily !== 'ALL' && ax.family === focusedFamily ? 'true' : 'false'}
                        >
                          <td className="font-semibold text-[var(--pi-text-primary)] whitespace-nowrap" title={`${ax.label} · ${ax.producer} · ${ax.horizon}`}>
                            {ax.shortLabel}
                          </td>
                          <td
                            className={`text-right font-mono tabular-nums ${ax.comparativeState.homeTone === 'better' ? 'font-bold' : ''}`}
                            style={{ color: getToneCssVar(ax.comparativeState.homeTone) }}
                          >
                            {isFiniteNum(ax.homeValue) ? formatMetricNum(ax.homeValue, ax.unit?.includes('ratio') ? 3 : 1) : 'N/D'}
                          </td>
                          <td
                            className={`text-right font-mono tabular-nums ${ax.comparativeState.awayTone === 'better' ? 'font-bold' : ''}`}
                            style={{ color: getToneCssVar(ax.comparativeState.awayTone) }}
                          >
                            {isFiniteNum(ax.awayValue) ? formatMetricNum(ax.awayValue, ax.unit?.includes('ratio') ? 3 : 1) : 'N/D'}
                          </td>
                          <td
                            className="text-right font-mono tabular-nums text-[10px] text-[var(--pi-text-muted)] whitespace-nowrap"
                            title={`${ax.referenceLabel} · ${ax.horizon}`}
                          >
                            {formatMetricNum(ax.homeRef, 1)}/{formatMetricNum(ax.awayRef, 1)}
                          </td>
                          <td className="text-right font-mono tabular-nums text-[10px] whitespace-nowrap">
                            {isFiniteNum(ax.homePlot) ? `${ax.homePlot.toFixed(2)}×` : 'N/D'} / {isFiniteNum(ax.awayPlot) ? `${ax.awayPlot.toFixed(2)}×` : 'N/D'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {radarProfile.warnings.map((w, idx) => (
                  <div key={idx} className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded px-2 py-1 leading-snug">
                    {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </PiDomainCard>

        {/* Right: Detailed Comparative Heatmap + Dominance Differential */}
        <PiDomainCard
          domain="pi"
          title="Dominance Differential & Comparative Heatmap"
          headerRight={
            <span className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">
              Linéaire |H−A|/(|H|+|A|) · sans cap
            </span>
          }
        >
          <div className="p-2 flex flex-col gap-2.5">
            {/* Immediate Comparative Heatmap (clickable to focus family) */}
            {scannerRow && (
              <div className="flex flex-col gap-1">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                  Heatmap 4 familles (cliquer pour synchroniser)
                </div>
                <ComparativeHeatmap
                  row={scannerRow}
                  colorMode={activeColorMode}
                  focusedFamily={focusedFamily}
                  onSelectFamily={fam => updateFilter('family', focusedFamily === fam ? 'ALL' : fam)}
                />
              </div>
            )}

            {/* Dominance Differential Diverging Bars across all 4 families */}
            <div className="flex flex-col divide-y divide-[var(--pi-border-subtle)] rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]" data-testid="si-dominance-differential">
              {dominanceRows.map(item => {
                const isFocused = focusedFamily === item.family;
                return (
                  <div
                    key={item.family}
                    onClick={() => updateFilter('family', isFocused ? 'ALL' : item.family)}
                    className={`px-2 py-1.5 flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                      isFocused ? 'bg-[var(--pi-bg-row-selected)]' : 'hover:bg-[var(--pi-bg-row-hover)]'
                    }`}
                  >
                    <div className="min-w-[68px] flex flex-col">
                      <span className="text-[10.5px] font-bold text-[var(--pi-text-primary)]">{item.label}</span>
                      <span className="text-[9px] font-mono text-[var(--pi-text-muted)]">
                        Δ{formatSignedDelta(item.state.delta, 1)}
                        {isFiniteNum(item.state.relativeSpread) ? ` (${(item.state.relativeSpread * 100).toFixed(1)}%)` : ''}
                      </span>
                    </div>

                    <DivergingBarChart
                      homeValue={item.pair.homeValue}
                      awayValue={item.pair.awayValue}
                      comparativeState={item.state}
                      unit={item.unit}
                      label={item.label}
                      width={136}
                    />

                    <div className="text-right font-mono text-[9.5px] text-[var(--pi-text-muted)] tabular-nums min-w-[78px]">
                      <div>
                        G: <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(item.pair.globalValue, 1)}</strong>
                      </div>
                      <div>réf {formatMetricNum(item.pair.globalRef, 1)}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Compact Context Regimes Snapshot */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
              <div className="px-2 py-1 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                <div className="font-bold truncate" style={{ color: 'var(--si-team-home)' }}>
                  H · {homeTeamName}
                </div>
                <div title="Régime contextuel uniquement (aucune recommandation décisionnelle)">
                  <span className={getJusticeColorClass(homeCtxBadge.rawJustice, cc.home?.is_fallback_zero_justice)}>
                    {homeCtxBadge.rawJustice || 'N/D'}
                  </span>
                  <span className="text-[var(--pi-text-dim)]"> · </span>
                  <span className={getMomentumColorClass(homeCtxBadge.rawMomentum, cc.home?.is_fallback_zero_momentum)}>
                    {homeCtxBadge.rawMomentum || 'N/D'}
                  </span>
                </div>
                <div className="text-[9px] text-[var(--pi-text-muted)]">
                  Rang #{cc.home?.rank_global ?? '—'} · Elo {formatMetricNum(cc.home?.elo_pre_match, 0)} · Jz {formatSignedDelta(cc.home?.justice_z_score, 2)}
                </div>
              </div>
              <div className="px-2 py-1 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                <div className="font-bold truncate" style={{ color: 'var(--si-team-away)' }}>
                  A · {awayTeamName}
                </div>
                <div title="Régime contextuel uniquement (aucune recommandation décisionnelle)">
                  <span className={getJusticeColorClass(awayCtxBadge.rawJustice, cc.away?.is_fallback_zero_justice)}>
                    {awayCtxBadge.rawJustice || 'N/D'}
                  </span>
                  <span className="text-[var(--pi-text-dim)]"> · </span>
                  <span className={getMomentumColorClass(awayCtxBadge.rawMomentum, cc.away?.is_fallback_zero_momentum)}>
                    {awayCtxBadge.rawMomentum || 'N/D'}
                  </span>
                </div>
                <div className="text-[9px] text-[var(--pi-text-muted)]">
                  Rang #{cc.away?.rank_global ?? '—'} · Elo {formatMetricNum(cc.away?.elo_pre_match, 0)} · Jz {formatSignedDelta(cc.away?.justice_z_score, 2)}
                </div>
              </div>
            </div>
          </div>
        </PiDomainCard>
      </div>

      {/* 3. TRIPLE RADAR — ESTIMATOR COMPARISON (Historical × Native Model B1 × Contextual) */}
      <PiDomainCard
        domain="pi"
        title="Triple Radar — Estimator Comparison (Historical × Native Model B1 × Contextual)"
        headerRight={
          <div className="flex items-center gap-1" role="group" aria-label="Mode de référence Triple Radar">
            {Object.values(TRIPLE_RADAR_REF_MODES).map(rm => (
              <PiFilterChip
                key={rm}
                selected={tripleRefMode === rm}
                onClick={() => onChangeTripleRefMode?.(rm)}
                title={TRIPLE_RADAR_REF_MODE_META[rm].description}
              >
                {TRIPLE_RADAR_REF_MODE_META[rm].shortLabel}
              </PiFilterChip>
            ))}
          </div>
        }
      >
        <div className="p-2 flex flex-col gap-2" data-testid="si-triple-radar-panel" data-ref-mode={tripleRefMode}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono px-1">
            <span className="text-[var(--pi-text-secondary)]">{tripleRadars.guardNote}</span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]">
              {tripleRadars.scalesSynchronized
                ? `Échelles synchronisées : max ${tripleRadars.sharedMaxPlotValue.toFixed(1)}×`
                : 'Échelles natives par producteur (non forcées)'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
            {tripleRadars.radars.map(r => (
              <div
                key={r.id}
                className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col items-center gap-1.5"
                data-testid={`si-triple-radar-${r.id}`}
              >
                <div className="w-full flex items-center justify-between gap-1.5">
                  <span className="text-[11.5px] font-bold text-[var(--pi-text-primary)]">{r.title}</span>
                  <span
                    className={
                      r.id === 'nativeModel'
                        ? 'si-badge si-badge-native'
                        : r.id === 'contextual'
                          ? 'si-badge si-badge-contextual'
                          : 'si-badge si-badge-historical'
                    }
                  >
                    {r.producerTag}
                  </span>
                </div>
                <ComparativeRadarChart
                  axes={r.axes}
                  maxPlotValue={r.maxPlotValue}
                  referenceBaseline={1.0}
                  homeLabel={homeTeamName}
                  awayLabel={awayTeamName}
                  colorMode={activeColorMode}
                  focusedFamily={focusedFamily}
                  onSelectFamily={fam => updateFilter('family', focusedFamily === fam ? 'ALL' : fam)}
                  size={248}
                  compact={true}
                  testId={`si-radar-${r.id}`}
                />
                <div className="w-full text-[9.5px] text-[var(--pi-text-muted)] text-center border-t border-[var(--pi-border-subtle)] pt-1">
                  <span className="font-mono">{r.horizonTag}</span> · {r.referenceNote}
                </div>
              </div>
            ))}
          </div>

          {/* Explicit Native Anchor Comparison Strip (always transparent!) */}
          <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)]">
            <table className="si-compact-table" data-testid="si-triple-ref-audit">
              <thead>
                <tr>
                  <th>Famille</th>
                  <th>Unité</th>
                  <th>Réf. Historique (venue / direct SOT)</th>
                  <th>Ancre Native B1 (league_mean_anchor)</th>
                  <th>Réf. Contextuelle (venue / common SOT)</th>
                  <th>Compatibilité réf. commune</th>
                </tr>
              </thead>
              <tbody>
                {tripleRadars.referenceAuditRows.map(row => (
                  <tr key={row.family}>
                    <td className="font-bold text-[var(--pi-text-primary)]">{row.family}</td>
                    <td className="font-mono text-[10px]">{row.unit}</td>
                    <td className="font-mono text-[10px] tabular-nums">
                      {row.nativeRefs.historical.name}: {formatMetricNum(row.nativeRefs.historical.home, 2)} / {formatMetricNum(row.nativeRefs.historical.away, 2)}
                    </td>
                    <td className="font-mono text-[10px] tabular-nums">
                      {row.nativeRefs.nativeModel.name}: {formatMetricNum(row.nativeRefs.nativeModel.home, 2)} / {formatMetricNum(row.nativeRefs.nativeModel.away, 2)}
                    </td>
                    <td className="font-mono text-[10px] tabular-nums">
                      {row.nativeRefs.contextual.name}: {formatMetricNum(row.nativeRefs.contextual.home, 2)} / {formatMetricNum(row.nativeRefs.contextual.away, 2)}
                    </td>
                    <td className="font-mono text-[10px]">
                      {row.commonEligible ? (
                        <span className="text-emerald-600 dark:text-emerald-400">✓ {row.commonRefName}</span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">Non éligible</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </PiDomainCard>

      {/* 4. TEAM COMPARISON: Grouped Bars + Dumbbells + Quantile Plot + On-Demand Time Series */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2" data-testid="si-team-comparison-section">
        {/* Left: Grouped Bars + Dumbbell Charts */}
        <div className="flex flex-col gap-2">
          <PiDomainCard
            domain="pi"
            title={groupedData.title}
            headerRight={
              <div className="flex items-center gap-1">
                <PiFilterChip selected={groupedVariant === 'prod_vs_concessions'} onClick={() => setGroupedVariant('prod_vs_concessions')}>
                  Prod vs Conc
                </PiFilterChip>
                <PiFilterChip selected={groupedVariant === 'venue_vs_l5'} onClick={() => setGroupedVariant('venue_vs_l5')}>
                  Saison vs L5
                </PiFilterChip>
                <PiFilterChip selected={groupedVariant === 'estimators'} onClick={() => setGroupedVariant('estimators')}>
                  Estimateurs
                </PiFilterChip>
              </div>
            }
          >
            <div className="p-2 flex flex-col gap-1.5">
              <p className="text-[10px] text-[var(--pi-text-muted)]">{groupedData.subtitle}</p>
              <GroupedBarChart groups={groupedData.groups} />
              {groupedData.warning && (
                <div className="text-[9.5px] font-mono text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded px-2 py-1">
                  {groupedData.warning}
                </div>
              )}
            </div>
          </PiDomainCard>

          <PiDomainCard
            domain="pi"
            title={dumbbellData.title}
            headerRight={
              <div className="flex items-center gap-1">
                <PiFilterChip selected={dumbbellVariant === 'b1_vs_contextual'} onClick={() => setDumbbellVariant('b1_vs_contextual')}>
                  B1 vs Ctx
                </PiFilterChip>
                <PiFilterChip selected={dumbbellVariant === 'pre_vs_b1'} onClick={() => setDumbbellVariant('pre_vs_b1')}>
                  Pré-Comp vs B1
                </PiFilterChip>
                <PiFilterChip selected={dumbbellVariant === 'structural_profile'} onClick={() => setDumbbellVariant('structural_profile')}>
                  Structurel &amp; MD-5
                </PiFilterChip>
              </div>
            }
          >
            <div className="p-2 flex flex-col gap-1.5">
              <p className="text-[10px] text-[var(--pi-text-muted)]">{dumbbellData.subtitle}</p>
              <DumbbellChart
                rows={dumbbellData.rows}
                leftLegend={dumbbellData.leftLegend}
                rightLegend={dumbbellData.rightLegend}
                perRowScale={Boolean(dumbbellData.perRowScale)}
              />
            </div>
          </PiDomainCard>
        </div>

        {/* Right: Historical Quantiles + On-Demand Chronological Time Series */}
        <div className="flex flex-col gap-2">
          <PiDomainCard
            domain="pi"
            title={`Quantiles Historiques (q20 / q50 / q80) — ${activeSingleFamily}`}
            headerRight={
              <div className="flex items-center gap-1">
                {SS3G_FAMILIES.map(f => (
                  <PiFilterChip
                    key={f}
                    selected={activeSingleFamily === f}
                    onClick={() => updateFilter('family', f)}
                  >
                    {f}
                  </PiFilterChip>
                ))}
              </div>
            }
          >
            <div className="p-2">
              <QuantilePlot dataset={quantileData} />
            </div>
          </PiDomainCard>

          <PiDomainCard
            domain="pi"
            title={`Séries Chronologiques (${tsWindowScope.toUpperCase()}) — ${activeSingleFamily}`}
            headerRight={
              <div className="flex flex-wrap items-center gap-1">
                <PiFilterChip selected={tsWindowScope === 'venue'} onClick={() => setTsWindowScope('venue')}>
                  VENUE
                </PiFilterChip>
                <PiFilterChip selected={tsWindowScope === 'overall'} onClick={() => setTsWindowScope('overall')}>
                  OVERALL
                </PiFilterChip>
                <span className="text-[var(--pi-border-strong)]">|</span>
                <PiFilterChip selected={tsMetric === 'own_for'} onClick={() => setTsMetric('own_for')}>
                  Pour
                </PiFilterChip>
                <PiFilterChip selected={tsMetric === 'own_against'} onClick={() => setTsMetric('own_against')}>
                  Concédés
                </PiFilterChip>
                <button
                  type="button"
                  onClick={handleReloadSeries}
                  className="p-1 rounded text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
                  title="Recharger serie_stats pour cette rencontre"
                  aria-label="Recharger la série chronologique"
                >
                  <RefreshCw size={11} />
                </button>
              </div>
            }
          >
            <div className="p-2" data-testid="si-time-series-panel">
              {seriesState.status === 'LOADING' ? (
                <div className="p-4 flex items-center gap-2 text-xs text-[var(--pi-text-muted)]">
                  <Loader2 size={14} className="animate-spin text-[var(--pi-tab-active)]" />
                  <span>Chargement à la demande et validation métadonnées de serie_stats…</span>
                </div>
              ) : seriesState.status === 'AVAILABLE' && timeSeriesData ? (
                <TimeSeriesChart
                  seriesData={timeSeriesData}
                  homeLabel={homeTeamName}
                  awayLabel={awayTeamName}
                  homeRef={quantileData.rows[0]?.refMarker}
                  awayRef={quantileData.rows[2]?.refMarker}
                  unit={quantileData.unit}
                />
              ) : (
                <div className="p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--pi-text-muted)]">
                  <span>
                    {seriesState.status === 'INVALID_CONTRACT'
                      ? `Contrat serie_stats rejeté (fail-closed) : ${seriesState.reason}`
                      : seriesState.reason || 'Série chronologique non disponible pour cette rencontre.'}
                  </span>
                  <PiSecondaryButton onClick={handleReloadSeries} className="px-2 py-0.5 text-[10px]">
                    <Download size={11} />
                    <span>Réessayer</span>
                  </PiSecondaryButton>
                </div>
              )}
            </div>
          </PiDomainCard>
        </div>
      </div>

      {/* 5. MARKET COMPARISON (Team vs Total vs H2H) + Goals vs Stats Separation */}
      <PiDomainCard
        domain="pi"
        title="Market Comparison — Team B1 vs Match Total vs H2H"
        headerRight={
          <div className="flex items-center gap-1.5 text-[9.5px] font-mono">
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]">
              Favori Goals λ (séparé) : <strong>{dnaL4.sporting_favorite_goals_lambda || '—'}</strong>
            </span>
            {goalsIsolation && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
                goals_l3_auc_regulator_applicable=false
              </span>
            )}
          </div>
        }
      >
        <div className="p-2 flex flex-col gap-1.5" data-testid="si-market-comparison">
          <div className="overflow-x-auto">
            <table className="si-compact-table">
              <thead>
                <tr>
                  <th>Famille</th>
                  <th>Team B1 (H + A = Somme)</th>
                  <th>Total V9 B1</th>
                  <th>Total Publié (Prod. / Δ FE-001)</th>
                  <th>Ligne &amp; P(O/U)</th>
                  <th>Total Contextuel / Réf.</th>
                  <th>Annulation MD-2</th>
                  <th>H2H Natif vs Ctx</th>
                </tr>
              </thead>
              <tbody>
                {marketRows.map(mr => {
                  const h2hConflict =
                    mr.h2hFavoredNative &&
                    mr.h2hContextualDominant &&
                    mr.h2hFavoredNative !== mr.h2hContextualDominant;
                  return (
                    <tr
                      key={mr.family}
                      data-selected={focusedFamily === mr.family ? 'true' : 'false'}
                    >
                      <td className="font-bold text-[var(--pi-text-primary)]">{mr.label}</td>
                      <td className="font-mono tabular-nums whitespace-nowrap">
                        <span style={{ color: 'var(--si-team-home)' }}>{formatMetricNum(mr.homeB1, 2)}</span>
                        {' + '}
                        <span style={{ color: 'var(--si-team-away)' }}>{formatMetricNum(mr.awayB1, 2)}</span>
                        {' = '}
                        <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(mr.teamB1Sum, 2)}</strong>
                      </td>
                      <td className="font-mono tabular-nums">{formatMetricNum(mr.v9B1Total, 2)}</td>
                      <td className="font-mono tabular-nums whitespace-nowrap">
                        <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(mr.publishedTotal, 2)}</strong>{' '}
                        <span
                          className={
                            mr.publishedProducer === 'FE001_PUBLISHED'
                              ? 'si-badge si-badge-published'
                              : 'si-badge si-badge-native'
                          }
                        >
                          {mr.publishedProducer || '—'}
                        </span>
                        {isFiniteNum(mr.fe001Delta) && Math.abs(mr.fe001Delta) > 1e-4 && (
                          <span className="ml-1 text-[9.5px] text-[var(--pi-text-muted)]">
                            Δ{formatSignedDelta(mr.fe001Delta, 2)}
                          </span>
                        )}
                      </td>
                      <td className="font-mono tabular-nums whitespace-nowrap text-[var(--pi-text-primary)]">
                        {isFiniteNum(mr.eventLine) ? (
                          <>
                            <strong>{mr.eventLine}</strong> · O:{formatPctProb(mr.probOverPublished)} / U:{formatPctProb(mr.probUnderPublished)}
                          </>
                        ) : (
                          'N/D'
                        )}
                      </td>
                      <td className="font-mono tabular-nums whitespace-nowrap">
                        <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(mr.contextualTotal, 2)}</strong>{' '}
                        <span className="text-[var(--pi-text-muted)]">/ {formatMetricNum(mr.referenceSum, 1)}</span>
                      </td>
                      <td className="font-mono tabular-nums whitespace-nowrap">
                        {mr.md2Substantive ? (
                          <span className="si-badge si-badge-contradiction">
                            MD-2 {(mr.md2CancellationRate * 100).toFixed(0)}% (H:{formatSignedDelta(mr.md2SignedHome, 1)} / A:{formatSignedDelta(mr.md2SignedAway, 1)})
                          </span>
                        ) : (
                          <span className="text-[var(--pi-text-muted)]">
                            {isFiniteNum(mr.md2CancellationRate) ? `${(mr.md2CancellationRate * 100).toFixed(0)}%` : '—'}
                          </span>
                        )}
                      </td>
                      <td className="font-mono text-[10px] whitespace-nowrap" title={mr.h2hTiesGuard}>
                        {h2hConflict ? (
                          <span className="si-badge si-badge-contradiction">
                            Natif:{mr.h2hFavoredNative} ({formatPctProb(mr.h2hHomeProb)} H) ≠ Ctx:{mr.h2hContextualDominant}
                          </span>
                        ) : (
                          <span>
                            Natif:{mr.h2hFavoredNative || 'N/D'} ({formatPctProb(mr.h2hHomeProb)} H) · Ctx:{mr.h2hContextualDominant || 'N/D'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">
            Garde-fou H2H : le modèle binaire V9 H2H ne modélise pas les égalités statistiques séparément (taux historique d’égalité 5,0 %–9,5 % réglé en perte dans EVAL-001 E2). Séparation stricte Goals vs Marchés Statistiques maintenue.
          </div>
        </div>
      </PiDomainCard>

      {/* 6. STATISTICAL MATCH DNA (4 Couches — Comparative Analytical Matrices) */}
      <PiDomainCard
        domain="pi"
        title="Statistical Match DNA — 4 Couches"
        headerRight={
          <div className="flex items-center gap-1.5 text-[10px]">
            <SiDocInfoButton docId="match_dna" onOpenGuide={onOpenGuide} />
            <span className="si-badge si-badge-historical">{dna.availability_status || '—'}</span>
            <span className="si-badge si-badge-contextual">{dnaL4.domination_pattern || '—'}</span>
          </div>
        }
      >
        <div className="p-2.5 grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-[11px]" data-testid="si-match-dna">
          {/* L1: Team Statistical DNA (+ MD-5 Box Penetration) — Comparative HOME | Metric | AWAY Matrix */}
          <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[var(--pi-text-primary)] inline-flex items-center gap-1.5">
                <Layers size={13} className="text-[var(--pi-tab-active)]" />
                L1 — Team Statistical DNA (+ MD-5 Box Penetration)
              </span>
              <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                Matchs venue : H={dnaL1H.season_venue_matches_played ?? '—'} · A={dnaL1A.season_venue_matches_played ?? '—'}
              </span>
            </div>

            <div className="si-table-scroll rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
              <table className="si-compact-table" data-testid="si-dna-l1-matrix">
                <thead>
                  <tr>
                    <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                    <th className="text-center">Dimension (MD-5 / Structurel)</th>
                    <th className="text-center">Δ (H−A)</th>
                    <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      label: 'Box Shot Share (L5)',
                      unit: '%',
                      deltaUnit: 'pp',
                      h: isFiniteNum(dnaL1H.box_penetration_md5?.ratios?.box_shot_share_l5) ? dnaL1H.box_penetration_md5.ratios.box_shot_share_l5 * 100 : null,
                      a: isFiniteNum(dnaL1A.box_penetration_md5?.ratios?.box_shot_share_l5) ? dnaL1A.box_penetration_md5.ratios.box_shot_share_l5 * 100 : null,
                      ori: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
                      digits: 1
                    },
                    {
                      label: 'Shots Inside Box (WMA L5)',
                      unit: ' tirs/m',
                      deltaUnit: '',
                      h: dnaL1H.box_penetration_md5?.absolute_volumes_wma_league?.shots_inside_box_for,
                      a: dnaL1A.box_penetration_md5?.absolute_volumes_wma_league?.shots_inside_box_for,
                      ori: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
                      digits: 1
                    },
                    {
                      label: 'Touches Opp. Box (WMA L5)',
                      unit: '/m',
                      deltaUnit: '',
                      h: dnaL1H.box_penetration_md5?.absolute_volumes_wma_league?.touches_opp_box_for,
                      a: dnaL1A.box_penetration_md5?.absolute_volumes_wma_league?.touches_opp_box_for,
                      ori: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
                      digits: 1
                    },
                    {
                      label: 'Touches / Tir Box (L5)',
                      unit: '',
                      deltaUnit: '',
                      h: dnaL1H.box_penetration_md5?.ratios?.box_touches_per_shot_l5,
                      a: dnaL1A.box_penetration_md5?.ratios?.box_touches_per_shot_l5,
                      ori: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
                      digits: 2
                    },
                    {
                      label: 'Possession (Saison)',
                      unit: '%',
                      deltaUnit: 'pp',
                      h: dnaL1H.structural_profile?.possession_avg_season,
                      a: dnaL1A.structural_profile?.possession_avg_season,
                      ori: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
                      digits: 1
                    },
                    {
                      label: 'Field Tilt (L5)',
                      unit: '%',
                      deltaUnit: 'pp',
                      h: dnaL1H.structural_profile?.field_tilt_l5,
                      a: dnaL1A.structural_profile?.field_tilt_l5,
                      ori: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
                      digits: 1
                    },
                    {
                      label: 'PPDA (L5 WMA · plus bas = pressing)',
                      unit: '',
                      deltaUnit: '',
                      h: dnaL1H.structural_profile?.ppda_l5_wma_league,
                      a: dnaL1A.structural_profile?.ppda_l5_wma_league,
                      ori: METRIC_ORIENTATIONS.LOWER_IS_BETTER,
                      digits: 2
                    }
                  ].map(item => {
                    const hVal = isFiniteNum(item.h) ? item.h : null;
                    const aVal = isFiniteNum(item.a) ? item.a : null;
                    const st = resolveDynamicComparativeState({
                      homeValue: hVal,
                      awayValue: aVal,
                      orientation: item.ori,
                      colorMode: activeColorMode
                    });
                    const fmt = formatAdaptiveMetricPair(hVal, aVal, item.digits, 4);
                    const rawDelta = hVal !== null && aVal !== null ? hVal - aVal : null;
                    const deltaStr =
                      rawDelta === null
                        ? 'N/D'
                        : `${rawDelta > 0 ? '+' : ''}${rawDelta.toFixed(fmt.digits)}${item.deltaUnit ? ` ${item.deltaUnit}` : ''}`;
                    const tooltip = [
                      `${item.label} (${item.ori})`,
                      `Brut HOME : ${hVal !== null ? hVal : 'N/D'}`,
                      `Brut AWAY : ${aVal !== null ? aVal : 'N/D'}`,
                      rawDelta !== null ? `Écart exact H−A : ${rawDelta > 0 ? '+' : ''}${rawDelta.toFixed(4)}${item.deltaUnit ? ` ${item.deltaUnit}` : ''}` : null,
                      st.note
                    ]
                      .filter(Boolean)
                      .join('\n');

                    return (
                      <tr key={item.label} title={tooltip}>
                        <td className="text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={st.homeTone === 'better' ? 'font-bold' : ''}
                            style={{ color: getToneCssVar(st.homeTone) }}
                          >
                            {fmt.hText !== 'N/D' ? `${fmt.hText}${item.unit}` : 'N/D'}
                          </span>
                        </td>
                        <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">
                          {item.label}
                        </td>
                        <td className="text-center font-mono tabular-nums text-[10px] text-[var(--pi-text-muted)] whitespace-nowrap">
                          {deltaStr}
                        </td>
                        <td className="text-left font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={st.awayTone === 'better' ? 'font-bold' : ''}
                            style={{ color: getToneCssVar(st.awayTone) }}
                          >
                            {fmt.aText !== 'N/D' ? `${fmt.aText}${item.unit}` : 'N/D'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* L2: Contextual Regime (FE + V9 + MD-7) — Comparative Shared-Row Matrix */}
          <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-bold text-[var(--pi-text-primary)]">
                L2 — Contextual Regime (FE + V9 + MD-7)
              </span>
              <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                Net Justice Tension : <strong className="text-[var(--pi-text-primary)]">{formatSignedDelta(cc.net_justice_tension_raw, 2)}</strong> (V9: {formatSignedDelta(cc.net_justice_tension_v9_damped, 2)})
              </span>
            </div>

            <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
              <table className="si-compact-table" data-testid="si-dna-l2-matrix">
                <thead>
                  <tr>
                    <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                    <th className="text-center">Régime / Contexte</th>
                    <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-right font-mono text-[10px]">
                      <strong className="text-[var(--pi-text-primary)]">{dnaL2H.justice_status_raw || 'N/D'}</strong>{' '}
                      <span className="text-[var(--pi-text-muted)]">z={formatSignedDelta(dnaL2H.justice_z_score, 2)} ({formatSignedDelta(dnaL2H.justice_gap, 1)})</span>
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Justice</td>
                    <td className="text-left font-mono text-[10px]">
                      <strong className="text-[var(--pi-text-primary)]">{dnaL2A.justice_status_raw || 'N/D'}</strong>{' '}
                      <span className="text-[var(--pi-text-muted)]">z={formatSignedDelta(dnaL2A.justice_z_score, 2)} ({formatSignedDelta(dnaL2A.justice_gap, 1)})</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-right font-mono text-[10px]">
                      <strong className="text-[var(--pi-text-primary)]">{dnaL2H.momentum_status_raw || 'N/D'}</strong>{' '}
                      <span className="text-[var(--pi-text-muted)]">{dnaL2H.form_last_5_pts ?? '—'} pts ({formatMetricNum(dnaL2H.momentum_score, 2)})</span>
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Momentum L5</td>
                    <td className="text-left font-mono text-[10px]">
                      <strong className="text-[var(--pi-text-primary)]">{dnaL2A.momentum_status_raw || 'N/D'}</strong>{' '}
                      <span className="text-[var(--pi-text-muted)]">{dnaL2A.form_last_5_pts ?? '—'} pts ({formatMetricNum(dnaL2A.momentum_score, 2)})</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-right font-mono text-[10px] text-[var(--pi-text-primary)]">
                      {dnaL2H.canonical_15_combo || `${dnaL2H.justice_status_raw} + ${dnaL2H.momentum_status_raw}`}
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Combo 15</td>
                    <td className="text-left font-mono text-[10px] text-[var(--pi-text-primary)]">
                      {dnaL2A.canonical_15_combo || `${dnaL2A.justice_status_raw} + ${dnaL2A.momentum_status_raw}`}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-right font-mono text-[10px]">
                      #{cc.home?.rank_global ?? dnaL2H.rank_global ?? '—'} · PPG H:{formatMetricNum(cc.home?.ppg_home, 2)}
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Classement &amp; PPG</td>
                    <td className="text-left font-mono text-[10px]">
                      #{cc.away?.rank_global ?? dnaL2A.rank_global ?? '—'} · PPG A:{formatMetricNum(cc.away?.ppg_away, 2)}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-right font-mono tabular-nums text-[10px] font-semibold text-[var(--pi-text-primary)]">
                      {formatMetricNum(dnaL2H.statistical_acceleration_and_schedule_md7?.schedule_context?.elo_pre_match ?? cc.home?.elo_pre_match, 0)}
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Elo pré-match</td>
                    <td className="text-left font-mono tabular-nums text-[10px] font-semibold text-[var(--pi-text-primary)]">
                      {formatMetricNum(dnaL2A.statistical_acceleration_and_schedule_md7?.schedule_context?.elo_pre_match ?? cc.away?.elo_pre_match, 0)}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-right font-mono tabular-nums text-[10px]">
                      {formatMetricNum(dnaL2H.statistical_acceleration_and_schedule_md7?.schedule_context?.opponent_elo_l5_avg, 0)}{' '}
                      <span className="text-[var(--pi-text-muted)]">
                        ({formatSignedDelta(dnaL2H.statistical_acceleration_and_schedule_md7?.schedule_context?.opp_elo_delta_vs_league_active, 1)})
                      </span>
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Opponent Elo L5</td>
                    <td className="text-left font-mono tabular-nums text-[10px]">
                      {formatMetricNum(dnaL2A.statistical_acceleration_and_schedule_md7?.schedule_context?.opponent_elo_l5_avg, 0)}{' '}
                      <span className="text-[var(--pi-text-muted)]">
                        ({formatSignedDelta(dnaL2A.statistical_acceleration_and_schedule_md7?.schedule_context?.opp_elo_delta_vs_league_active, 1)})
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-right font-mono text-[10px]">
                      {dnaL2H.objective || '—'} · {formatMetricNum(dnaL2H.motivation_factor_raw, 2)}
                      <span className="text-[var(--pi-text-muted)]"> (V9:{formatMetricNum(dnaL2H.motivation_factor_v9_damped, 2)})</span>
                    </td>
                    <td className="text-center text-[10.5px] text-[var(--pi-text-secondary)] font-medium">Objectif &amp; Mot.</td>
                    <td className="text-left font-mono text-[10px]">
                      {dnaL2A.objective || '—'} · {formatMetricNum(dnaL2A.motivation_factor_raw, 2)}
                      <span className="text-[var(--pi-text-muted)]"> (V9:{formatMetricNum(dnaL2A.motivation_factor_v9_damped, 2)})</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* L3: Opponent Interaction — Explicit Amplification / Resistance Badges */}
          <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col gap-2">
            <div className="font-bold text-[var(--pi-text-primary)]">
              L3 — Opponent Interaction (Attaque vs Défense miroir)
            </div>
            <div className="si-table-scroll rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
              <table className="si-compact-table" data-testid="si-dna-l3-matrix">
                <thead>
                  <tr>
                    <th>Famille</th>
                    <th>HOME Att. vs AWAY Déf.</th>
                    <th>AWAY Att. vs HOME Déf.</th>
                  </tr>
                </thead>
                <tbody>
                  {SS3G_FAMILIES.map(fam => {
                    const ha = dnaL3HA[fam] || {};
                    const ah = dnaL3AH[fam] || {};
                    const renderDir = obj => {
                      const dir = obj.interaction_direction || 'NEUTRAL';
                      const isAmp = dir === 'AMPLIFICATION';
                      const isRes = dir === 'RESISTANCE';
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                          <span
                            className={`si-badge ${
                              isAmp
                                ? 'si-badge-contextual'
                                : isRes
                                  ? 'si-badge-contradiction'
                                  : 'si-badge-historical'
                            }`}
                          >
                            {isAmp ? '▲ AMPLIFICATION' : isRes ? '▼ RESISTANCE' : dir}
                          </span>
                          <span className="tabular-nums font-semibold text-[var(--pi-text-primary)]">
                            {formatSignedDelta(obj.adverse_increment, 2)}
                          </span>
                          {obj.b1_saturation_cap_hit && (
                            <span className="si-badge si-badge-diagnostic" title="Alerte diagnostique MD-1 (saturation cap B1)">
                              MD-1 Cap
                            </span>
                          )}
                        </div>
                      );
                    };
                    return (
                      <tr key={fam}>
                        <td className="font-bold text-[var(--pi-text-primary)]">{fam}</td>
                        <td>{renderDir(ha)}</td>
                        <td>{renderDir(ah)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* L4: Resultant Match Structure — Harmonized Badges + Separated Descriptive Hypotheses */}
          <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-bold text-[var(--pi-text-primary)]">L4 — Resultant Match Structure</span>
              <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                Ligue : goals {formatMetricNum(cc.league_profile?.goal_environment, 2)} · comp. {formatMetricNum(cc.league_profile?.competitiveness_index, 3)}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Régimes observés coexistants
              </span>
              <div className="flex flex-wrap gap-1">
                {(dnaL4.coexisting_global_regimes || []).map(reg => {
                  const isCancel = reg.includes('CANCELLATION');
                  const isConc = reg.includes('CONCENTRATION');
                  return (
                    <span
                      key={reg}
                      title={reg}
                      className={`si-badge ${
                        isCancel
                          ? 'si-badge-contradiction'
                          : isConc
                            ? 'si-badge-native'
                            : 'si-badge-historical'
                      }`}
                    >
                      {reg.replace(/_/g, ' ')}
                    </span>
                  );
                })}
              </div>
            </div>

            {Array.isArray(dnaL4.contextual_interaction_hypotheses) && dnaL4.contextual_interaction_hypotheses.length > 0 && (
              <div className="flex flex-col gap-1 pt-1 border-t border-[var(--pi-border-subtle)]">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                  Hypothèses descriptives (non-veto)
                </span>
                {dnaL4.contextual_interaction_hypotheses.map((hyp, i) => (
                  <div
                    key={i}
                    className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] px-2.5 py-1.5 flex flex-col gap-0.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold text-[11px] text-[var(--pi-text-primary)]">
                        {String(hyp.hypothesis || '').replace(/_/g, ' ')}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="si-badge si-badge-historical"
                          style={{
                            color: hyp.oriented_side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)'
                          }}
                        >
                          {hyp.oriented_side}
                        </span>
                        <span className="si-badge si-badge-derivation">{hyp.status}</span>
                      </div>
                    </div>
                    <p className="text-[10.5px] text-[var(--pi-text-muted)] leading-snug">{hyp.rationale}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </PiDomainCard>

      {/* 7. CONDITIONAL EXPRESSIONS (Matrice Axe F — Strict Native Published vs Analytical Derivation) */}
      <PiDomainCard
        domain="pi"
        title={`Conditional Expressions (Matrice Axe F) — ${activeSingleFamily}`}
        headerRight={
          <div className="flex items-center gap-1">
            <SiDocInfoButton docId="conditional_expressions" onOpenGuide={onOpenGuide} />
            {SS3G_FAMILIES.map(f => (
              <PiFilterChip
                key={f}
                selected={activeSingleFamily === f}
                onClick={() => updateFilter('family', f)}
              >
                {f}
              </PiFilterChip>
            ))}
          </div>
        }
      >
        <div className="p-2 flex flex-col gap-2" data-testid="si-conditional-expressions">
          <div className="text-[10.5px] text-[var(--pi-text-muted)] px-0.5">
            Les seuils d’atteinte et de surperformance (+1/+2/+3) sont exprimés <strong>relativement au λ natif Team B1 propre à chaque équipe</strong> (aucune probabilité recalculée côté client).
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {[
              {
                side: 'HOME',
                label: homeTeamName,
                color: 'var(--si-team-home)',
                data: conditionalView.sides.HOME,
                nativeLambda: marketRows.find(m => m.family === activeSingleFamily)?.homeB1 ?? null
              },
              {
                side: 'AWAY',
                label: awayTeamName,
                color: 'var(--si-team-away)',
                data: conditionalView.sides.AWAY,
                nativeLambda: marketRows.find(m => m.family === activeSingleFamily)?.awayB1 ?? null
              }
            ].map(panel => {
              // Merge lambda_attainment & lambda_strict_outperformance visually ONLY when strictly identical events
              const rawRungs = panel.data?.rungs || [];
              const attRung = rawRungs.find(r => r.id === 'lambda_attainment');
              const strictRung = rawRungs.find(r => r.id === 'lambda_strict_outperformance');
              const canMergeAttStrict = Boolean(
                attRung &&
                  strictRung &&
                  attRung.eventDefinition === strictRung.eventDefinition &&
                  attRung.equivalentHalfLine === strictRung.equivalentHalfLine &&
                  attRung.probabilityOver === strictRung.probabilityOver &&
                  attRung.probabilityUnder === strictRung.probabilityUnder &&
                  attRung.probabilitySource === strictRung.probabilitySource
              );
              const displayRungs = canMergeAttStrict
                ? rawRungs
                    .filter(r => r.id !== 'lambda_strict_outperformance')
                    .map(r =>
                      r.id === 'lambda_attainment'
                        ? {
                            ...r,
                            label: 'Atteinte λ / Dépassement strict',
                            mergedEvents: `${attRung.rule || 'Y >= ceil(λ)'} ≡ ${strictRung.rule || 'Y > λ'}`
                          }
                        : r
                    )
                : rawRungs;

              return (
              <div key={panel.side} className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
                  <span className="font-bold" style={{ color: panel.color }}>
                    {panel.side} · {panel.label}
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]">
                      λ B1 = <strong>{formatMetricNum(panel.nativeLambda, 2)}</strong>
                    </span>
                    <span className="text-[9.5px] text-[var(--pi-text-muted)]">
                      {panel.data?.availability || 'UNAVAILABLE'}
                    </span>
                  </div>
                </div>

                {displayRungs.length > 0 ? (
                  <div className="si-table-scroll">
                    <table className="si-compact-table">
                      <thead>
                        <tr>
                          <th>Expression</th>
                          <th>Événement</th>
                          <th className="text-right">P(Over)</th>
                          <th className="text-right">P(Under)</th>
                          <th>Source</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayRungs.map(rung => (
                          <tr
                            key={rung.id}
                            data-merged-events={rung.mergedEvents || ''}
                            title={rung.mergedEvents ? `Expressions sources équivalentes conservées : ${rung.mergedEvents}` : rung.rule || ''}
                          >
                            <td className="font-semibold text-[var(--pi-text-primary)]">
                              {rung.label}
                            </td>
                            <td className="font-mono text-[10px]">
                              {rung.eventDefinition} ({isFiniteNum(rung.equivalentHalfLine) ? `>${rung.equivalentHalfLine}` : '—'})
                            </td>
                            <td className="text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)]">
                              {formatPctProb(rung.probabilityOver)}
                            </td>
                            <td className="text-right font-mono tabular-nums text-[var(--pi-text-muted)]">
                              {formatPctProb(rung.probabilityUnder)}
                            </td>
                            <td>
                              <span
                                data-prob-source={rung.probabilitySource}
                                title={
                                  rung.isNativePublished
                                    ? 'NATIVE_PUBLISHED_TEAM_B1 — Probabilité native publiée par le modèle Team B1'
                                    : 'ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED — Dérivation analytique non publiée nativement'
                                }
                                className={`si-badge ${
                                  rung.isNativePublished
                                    ? 'si-badge-native'
                                    : 'si-badge-derivation'
                                }`}
                              >
                                {rung.isNativePublished ? 'Natif B1' : 'Dérivé non publié'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-[10.5px] font-mono text-[var(--si-sup-muted)]">
                    Aucune expression conditionnelle disponible pour {panel.side}.
                  </div>
                )}

                {/* Readable Upside Drivers & Downside Risks (raw technical code preserved in title tooltip) */}
                {(panel.data?.upsideDrivers?.length > 0 || panel.data?.downsideRisks?.length > 0) && (
                  <div className="flex flex-col gap-1 pt-1.5 border-t border-[var(--pi-border-subtle)] text-[10px]">
                    {panel.data.upsideDrivers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {panel.data.upsideDrivers.map(d => (
                          <span
                            key={d}
                            data-code={d}
                            title={`Code source : ${d}`}
                            className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25"
                          >
                            + {getConditionalDriverLabel(d)}
                          </span>
                        ))}
                      </div>
                    )}
                    {panel.data.downsideRisks.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {panel.data.downsideRisks.map(r => (
                          <span
                            key={r}
                            data-code={r}
                            title={`Code source : ${r}`}
                            className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25"
                          >
                            − {getConditionalDriverLabel(r)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--pi-text-muted)]">
            <span>
              <ShieldCheck size={11} className="inline mr-1 text-emerald-500" />
              {conditionalView.guard || 'Aucune probabilité calibrée recalculée dans React · decision_effect=NONE.'}
            </span>
            <button
              type="button"
              onClick={() => {
                setEvidencePerspective('convergence');
                setInvestigationSection('evidence');
              }}
              className="text-[var(--pi-tab-active)] hover:underline font-semibold"
            >
              Ouvrir Evidence &amp; Mechanisms (J5) →
            </button>
          </div>
        </div>
      </PiDomainCard>
      </>
      )}
    </div>
  );
}
