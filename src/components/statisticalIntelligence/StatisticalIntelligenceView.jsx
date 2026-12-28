import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  FileSearch,
  GitCompare,
  Info,
  Keyboard,
  Loader2,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';
import {
  buildSourceAvailabilityMatrix,
  createStatisticalIntelligenceClient,
  indexSs3gLeagueMatches,
  joinDetailedSs3gMatchWithCore,
  joinLedgerWithCoreMatches,
  resolveSs3gLeagueEntry,
  validateSs3gIndex
} from '../../utils/statisticalIntelligenceLoader';
import {
  buildScannerRows,
  INITIAL_SCANNER_FILTERS
} from '../../utils/statisticalIntelligenceScanner';
import {
  clampRailLeaguesRatio,
  clampRailWidth,
  getDefaultWorkspacePreferences,
  isEditableOrMenuTarget,
  loadWorkspacePreferences,
  resetWorkspacePreferences,
  saveWorkspacePreferences
} from '../../utils/statisticalIntelligencePreferences';
import { SiScannerView } from './SiScannerView';
import { SiMatchInvestigationView } from './SiMatchInvestigationView';
import { SiModelDiagnosticsView } from './SiModelDiagnosticsView';
import {
  SiHorizontalResizeHandle,
  SiKeyboardShortcutsDialog,
  SiVerticalRailResizer
} from './SiResizableWorkspace';
import { SiDocInfoButton, SiDocumentationPanel } from './SiDocumentationPanel';
import {
  formatBytesCompact,
  formatContextStatusLabel,
  formatKickoffTooltip,
  formatLocalKickoffCompact,
  formatShortSha,
  formatUtcCompact,
  getCaptureCategoryMeta,
  getJusticeColorClass,
  getMomentumColorClass,
  getSourceStatusMeta,
  groupSs3gLeaguesCanonically,
  parseSs3gRunLabel,
  SI_WORKSPACE_TABS,
  TRIPLE_RADAR_REF_MODES
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiSurfacePanel,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from '../predictionIntelligence/piPrimitives';
import '../predictionIntelligence/piTheme.css';
import './siTheme.css';

function resolveNativeFavorite(ledgerRow, ss3gMatch) {
  const dnaFav = ss3gMatch?.statistical_match_dna?.resultant_match_structure?.sporting_favorite_goals_lambda;
  if (dnaFav === 'HOME' || dnaFav === 'AWAY') return dnaFav;
  const tp = ledgerRow?.coreMatch?.True_Probabilities;
  if (tp && typeof tp.Home_Win === 'number' && typeof tp.Away_Win === 'number') {
    if (tp.Home_Win > tp.Away_Win + 0.03) return 'HOME';
    if (tp.Away_Win > tp.Home_Win + 0.03) return 'AWAY';
  }
  return null;
}

const SiRailMatchItem = React.memo(function SiRailMatchItem({
  row,
  ss3gMatch,
  sRow,
  isSelected,
  isCompareTarget,
  railDensity,
  onSelectMatch,
  onAddToComparison
}) {
  const isLoaded = Boolean(ss3gMatch);
  const parts = (row.fixture || '').split(' vs ');
  const hName = parts[0]?.trim() || row.fixture;
  const aName = parts[1]?.trim() || '';
  const nativeFav = resolveNativeFavorite(row, ss3gMatch);
  const kickoffStr = formatLocalKickoffCompact(row.kickoffUtc);
  const kickoffTip = formatKickoffTooltip(row.kickoffUtc);

  return (
    <div
      className={`si-rail-match-item group w-full px-2 py-1.5 rounded-md text-left border transition-colors flex flex-col gap-1 ${
        isSelected
          ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)] shadow-sm'
          : isCompareTarget
            ? 'bg-amber-500/10 border-amber-500/45'
            : 'border-transparent hover:bg-[var(--pi-bg-row-hover)] hover:border-[var(--pi-border-subtle)]'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelectMatch(row)}
        data-match-id={row.matchId}
        data-selected={isSelected ? 'true' : 'false'}
        data-loaded={isLoaded ? 'true' : 'false'}
        aria-current={isSelected ? 'true' : undefined}
        className="w-full text-left flex flex-col gap-1"
      >
        {/* Line 1: Readable Team Names stacked with Logos & Rank */}
        <div className="flex flex-col gap-0.5 text-[11px] leading-tight">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <TeamLogo teamName={hName} league={row.league} size="w-[18px] h-[18px]" className="shrink-0" />
              <span className="font-semibold text-[var(--pi-text-primary)] truncate" title={hName}>
                {hName}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
              {isLoaded && sRow?.context?.home?.rankGlobal && (
                <span className="text-[var(--pi-text-dim)]">#{sRow.context.home.rankGlobal}</span>
              )}
              {nativeFav === 'HOME' && (
                <span
                  className="px-1 rounded text-[8.5px] font-bold border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]"
                  style={{ color: 'var(--si-team-home)' }}
                  title="Favori sportif natif (Goals λ / True Probabilities) : HOME"
                >
                  Fav.
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <TeamLogo teamName={aName} league={row.league} size="w-[18px] h-[18px]" className="shrink-0" />
              <span className="font-semibold text-[var(--pi-text-primary)] truncate" title={aName}>
                {aName}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
              {isLoaded && sRow?.context?.away?.rankGlobal && (
                <span className="text-[var(--pi-text-dim)]">#{sRow.context.away.rankGlobal}</span>
              )}
              {nativeFav === 'AWAY' && (
                <span
                  className="px-1 rounded text-[8.5px] font-bold border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]"
                  style={{ color: 'var(--si-team-away)' }}
                  title="Favori sportif natif (Goals λ / True Probabilities) : AWAY"
                >
                  Fav.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Line 2: League + Local Kickoff + Load Status */}
        <div className="flex items-center justify-between gap-1 text-[9.5px] text-[var(--pi-text-muted)]">
          <span className="truncate" title={kickoffTip || undefined}>
            {getLeagueDisplayName(row.league)}
            {kickoffStr ? ` · ${kickoffStr}` : ''}
          </span>
          {!isLoaded && (
            <span className="text-[8.5px] font-mono text-[var(--pi-text-dim)] shrink-0" title="Ligue SS-3G non encore chargée — cliquer pour charger">
              Non chargé
            </span>
          )}
        </div>

        {/* Analytical Enrichment Rows (only when railDensity === 'analytical'; ZERO stat market badges) */}
        {railDensity === 'analytical' && (
          <div className="flex flex-col gap-1 pt-1 border-t border-[var(--pi-border-subtle)]/60">
            {isLoaded && sRow ? (
              <>
                <div className="flex flex-col gap-0.5 text-[9.5px]">
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <span className="font-semibold shrink-0" style={{ color: 'var(--si-team-home)' }}>HOME</span>
                    <span className="truncate" title="Régime contextuel uniquement (aucune recommandation décisionnelle)">
                      <span className={getJusticeColorClass(sRow.context.home.rawJustice, sRow.context.home.isFallbackZeroJustice)}>
                        {formatContextStatusLabel(sRow.context.home.rawJustice)}
                      </span>
                      <span className="text-[var(--pi-text-dim)]"> · </span>
                      <span className={getMomentumColorClass(sRow.context.home.rawMomentum, sRow.context.home.isFallbackZeroMomentum)}>
                        {formatContextStatusLabel(sRow.context.home.rawMomentum)}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <span className="font-semibold shrink-0" style={{ color: 'var(--si-team-away)' }}>AWAY</span>
                    <span className="truncate" title="Régime contextuel uniquement (aucune recommandation décisionnelle)">
                      <span className={getJusticeColorClass(sRow.context.away.rawJustice, sRow.context.away.isFallbackZeroJustice)}>
                        {formatContextStatusLabel(sRow.context.away.rawJustice)}
                      </span>
                      <span className="text-[var(--pi-text-dim)]"> · </span>
                      <span className={getMomentumColorClass(sRow.context.away.rawMomentum, sRow.context.away.isFallbackZeroMomentum)}>
                        {formatContextStatusLabel(sRow.context.away.rawMomentum)}
                      </span>
                    </span>
                  </div>
                </div>

                {(sRow.l2Count > 0 || sRow.activeLegacyFlags.length > 0 || sRow.md1Alerts.length > 0 || sRow.md2Alerts.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1 font-mono text-[8.5px]">
                    {sRow.l2Count > 0 && (
                      <span className="px-1.5 py-px rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30 font-bold">
                        L2: {sRow.l2Count}
                      </span>
                    )}
                    {sRow.activeLegacyFlags.length > 0 && (
                      <span
                        className="px-1.5 py-px rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold"
                        title={sRow.activeLegacyFlags.join(', ')}
                      >
                        SS: {sRow.activeLegacyFlags.length}
                      </span>
                    )}
                    {sRow.md1Alerts.length > 0 && (
                      <span
                        className="px-1 py-px rounded bg-slate-500/15 text-[var(--pi-text-secondary)] border border-slate-500/30"
                        title={`Alerte diagnostique MD-1 : ${sRow.md1Alerts.join(', ')}`}
                      >
                        MD1: {sRow.md1Alerts.length}
                      </span>
                    )}
                    {sRow.md2Alerts.length > 0 && (
                      <span
                        className="px-1 py-px rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-bold"
                        title={`Annulation asymétrique MD-2 : ${sRow.md2Alerts.join(', ')}`}
                      >
                        MD2: {sRow.md2Alerts.length}
                      </span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-between text-[9px] text-[var(--pi-text-dim)]">
                <span>{sRow?.activeLegacyFlags?.length > 0 ? `Super Signals natifs : ${sRow.activeLegacyFlags.length}` : 'Core prêt'}</span>
                <span>Cliquer pour charger</span>
              </div>
            )}
          </div>
        )}
      </button>

      {/* Quick Add-to-Comparison action (J6-B, does not alter Scanner filters or Match A) */}
      <div className="flex items-center justify-between gap-1 pt-0.5">
        <span className="text-[8.5px] font-mono text-[var(--pi-text-dim)]">
          {isSelected ? 'Actif (A)' : isCompareTarget ? 'Comparé (B)' : ''}
        </span>
        {onAddToComparison && !isSelected && (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onAddToComparison(row);
            }}
            data-testid={`si-rail-compare-${row.matchId}`}
            className="text-[9px] font-mono px-1.5 py-px rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-secondary)] hover:border-[var(--pi-tab-active)] hover:text-[var(--pi-tab-active)]"
            title={`Ajouter ${row.fixture} comme Rencontre B dans la comparaison inter-rencontres`}
          >
            {isCompareTarget ? '✓ Comp. B' : '+ Comp. B'}
          </button>
        )}
      </div>
    </div>
  );
});

export function StatisticalIntelligenceView({
  index,
  coreSession,
  coreMatches = [],
  piLightIndex = null,
  piAdvancedIndex = null,
  tpiStatus = null,
  initialTab = 'scanner',
  initialBootstrap = null,
  initialNavigation = null,
  onConsumeInitialNavigation = null
}) {
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [prefs, setPrefs] = useState(() => loadWorkspacePreferences());
  const updatePrefs = useCallback(
    updater => {
      setPrefs(prev => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        return saveWorkspacePreferences(next, undefined, viewportWidth);
      });
    },
    [viewportWidth]
  );

  const [activeTab, setActiveTab] = useState(initialTab);
  const [workspaceFocus, setWorkspaceFocus] = useState(false);
  const [showProvenance, setShowProvenance] = useState(false);
  const [showSourcesTable, setShowSourcesTable] = useState(false);
  const [stickyNavHeight, setStickyNavHeight] = useState(44);

  // J6-C Documentation & Keyboard Shortcuts modal states
  const [docPanelOpen, setDocPanelOpen] = useState(false);
  const [docPanelTargetId, setDocPanelTargetId] = useState(null);
  const [docPanelSection, setDocPanelSection] = useState('catalog');
  const [shortcutsDialogOpen, setShortcutsDialogOpen] = useState(false);

  // J6-B Comparative Research Workspace states (Match B strictly isolated from Match A & Scanner filters)
  const [compareMatchId, setCompareMatchId] = useState('');
  const [investigationSection, setInvestigationSection] = useState('comparative');

  const railOpen = workspaceFocus ? false : prefs.railOpen;
  const railDensity = prefs.railDensity;
  const dockMode = prefs.dockMode;
  const railWidth = clampRailWidth(prefs.railWidth, viewportWidth);
  const railLeaguesRatio = clampRailLeaguesRatio(prefs.railLeaguesRatio);

  const handleSetRailOpen = useCallback(
    nextVal => {
      updatePrefs(prev => ({
        ...prev,
        railOpen: typeof nextVal === 'function' ? nextVal(prev.railOpen) : Boolean(nextVal)
      }));
    },
    [updatePrefs]
  );

  const handleSetRailDensity = useCallback(
    nextVal => {
      updatePrefs(prev => ({
        ...prev,
        railDensity: typeof nextVal === 'function' ? nextVal(prev.railDensity) : nextVal
      }));
    },
    [updatePrefs]
  );

  const handleChangeDockMode = useCallback(
    nextMode => {
      const safeMode = nextMode === 'pinned' || nextMode === 'free' ? nextMode : 'auto';
      updatePrefs(prev => ({ ...prev, dockMode: safeMode }));
    },
    [updatePrefs]
  );

  const handleChangeRailWidth = useCallback(
    nextW => {
      updatePrefs(prev => ({ ...prev, railWidth: clampRailWidth(nextW, viewportWidth) }));
    },
    [updatePrefs, viewportWidth]
  );

  const handleResetRailWidth = useCallback(() => {
    const def = getDefaultWorkspacePreferences(viewportWidth);
    updatePrefs(prev => ({ ...prev, railWidth: def.railWidth }));
  }, [updatePrefs, viewportWidth]);

  const handleChangeRailLeaguesRatio = useCallback(
    nextRatio => {
      updatePrefs(prev => ({ ...prev, railLeaguesRatio: clampRailLeaguesRatio(nextRatio) }));
    },
    [updatePrefs]
  );

  const handleResetRailLeaguesRatio = useCallback(() => {
    const def = getDefaultWorkspacePreferences(viewportWidth);
    updatePrefs(prev => ({ ...prev, railLeaguesRatio: def.railLeaguesRatio }));
  }, [updatePrefs, viewportWidth]);

  const handleChangeScannerDensity = useCallback(
    nextDensity => {
      updatePrefs(prev => ({ ...prev, scannerDensity: nextDensity === 'compact' ? 'compact' : 'standard' }));
    },
    [updatePrefs]
  );

  const handleChangeScannerColumns = useCallback(
    nextCols => {
      updatePrefs(prev => ({
        ...prev,
        scannerColumns: typeof nextCols === 'function' ? nextCols(prev.scannerColumns) : nextCols
      }));
    },
    [updatePrefs]
  );

  const handleResetAllPrefs = useCallback(() => {
    setPrefs(resetWorkspacePreferences(undefined, viewportWidth));
  }, [viewportWidth]);

  const handleOpenGuide = useCallback((docId = null, section = 'catalog') => {
    setDocPanelTargetId(docId);
    setDocPanelSection(section);
    setDocPanelOpen(true);
  }, []);

  const [bootstrap, setBootstrap] = useState(initialBootstrap);
  const [bootstrapLoading, setBootstrapLoading] = useState(false);
  const [bootstrapError, setBootstrapError] = useState(null);

  const [selectedLeaguePath, setSelectedLeaguePath] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [matchSearch, setMatchSearch] = useState('');

  const [loadedLeagues, setLoadedLeagues] = useState({});
  const [loadingLeaguePath, setLoadingLeaguePath] = useState('');
  const [leagueErrors, setLeagueErrors] = useState({});
  const [batchScanState, setBatchScanState] = useState({ active: false, completed: 0, total: 0 });
  const [scannerFilters, setScannerFilters] = useState(INITIAL_SCANNER_FILTERS);
  const [radarMode, setRadarMode] = useState('statistical_strength');
  const [tripleRefMode, setTripleRefMode] = useState(TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE);

  const [provenanceDoc, setProvenanceDoc] = useState(null);
  const [provenanceLoading, setProvenanceLoading] = useState(false);
  const [provenanceError, setProvenanceError] = useState(null);
  const [statsSnapshot, setStatsSnapshot] = useState(null);

  const epochRef = useRef(0);
  const leagueSelectionEpochRef = useRef(0);
  const compareSelectionEpochRef = useRef(0);
  const loadedLeaguesRef = useRef(loadedLeagues);
  loadedLeaguesRef.current = loadedLeagues;
  const selectedMatchIdRef = useRef(selectedMatchId);
  selectedMatchIdRef.current = selectedMatchId;
  const railContainerRef = useRef(null);
  const railLeaguesScrollRef = useRef(null);
  const railMatchesScrollRef = useRef(null);
  const railSearchInputRef = useRef(null);
  const scannerSearchInputRef = useRef(null);
  const prevRailLeagueRef = useRef('');
  const stickyNavRef = useRef(null);

  // Track viewport width for resolution-safe rail clamping
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setViewportWidth(window.innerWidth || 1440);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Measure Layer 1 sticky top navigation bar height for flush Layer 2 Adaptive Toolbar docking
  useEffect(() => {
    const el = stickyNavRef.current;
    if (!el || typeof window === 'undefined') return undefined;
    const measure = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setStickyNavHeight(h);
    };
    measure();
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeTab, railOpen, workspaceFocus]);

  const stickyDockTop = `calc(${stickyNavHeight}px - var(--si-scroll-pad-top, 12px) + 4px)`;

  const clientResult = useMemo(() => {
    if (!index) return { error: 'Index SS-3G absent.' };
    if (coreSession?.loading) return { loadingCore: true };
    try {
      validateSs3gIndex(index, coreSession);
      return { value: createStatisticalIntelligenceClient(index, { maxConcurrency: 2 }) };
    } catch (e) {
      return { error: e.message };
    }
  }, [
    index,
    coreSession?.loading,
    coreSession?.runId,
    coreSession?.sessionId,
    coreSession?.sourceMatrixSha256
  ]);

  // Reset state cleanly if bundle/session changes (never silently restore a match from another session!)
  useEffect(() => {
    epochRef.current += 1;
    leagueSelectionEpochRef.current += 1;
    compareSelectionEpochRef.current += 1;
    if (!initialBootstrap) {
      setBootstrap(null);
    }
    setBootstrapError(null);
    setSelectedLeaguePath('');
    setSelectedMatchId('');
    setCompareMatchId('');
    setInvestigationSection('comparative');
    setLoadedLeagues({});
    setLeagueErrors({});
    setLoadingLeaguePath('');
    setBatchScanState({ active: false, completed: 0, total: 0 });
    setScannerFilters(INITIAL_SCANNER_FILTERS);
    setProvenanceDoc(null);
    setProvenanceError(null);
    setStatsSnapshot(clientResult.value ? clientResult.value.getStats() : null);
  }, [clientResult.value]);

  // Bootstrap lightweight metadata only (0 league requests at startup!)
  useEffect(() => {
    if (!clientResult.value || bootstrap) return;
    const epoch = epochRef.current;
    setBootstrapLoading(true);
    setBootstrapError(null);

    clientResult.value
      .loadBootstrap()
      .then(data => {
        if (epoch !== epochRef.current) return;
        setBootstrap(data);
        setStatsSnapshot(clientResult.value.getStats());
      })
      .catch(e => {
        if (epoch !== epochRef.current) return;
        setBootstrapError(e?.message || String(e));
      })
      .finally(() => {
        if (epoch === epochRef.current) setBootstrapLoading(false);
      });
  }, [clientResult.value, bootstrap]);

  // On-demand single-league loader (verified SHA-256 + cached + stale-selection epoch protection)
  const handleLoadLeague = useCallback(
    async (leaguePath, { autoSelectFirst = false, targetMatchId = null } = {}) => {
      if (!clientResult.value || !leaguePath) return null;
      const sessionEpoch = epochRef.current;
      const selEpoch = ++leagueSelectionEpochRef.current;
      setSelectedLeaguePath(leaguePath);
      if (targetMatchId) {
        setSelectedMatchId(targetMatchId);
      }

      const cached = loadedLeaguesRef.current[leaguePath];
      if (cached) {
        if (autoSelectFirst && !targetMatchId && !selectedMatchIdRef.current) {
          const firstMatch = cached.doc?.matches?.[0]?.match_id;
          if (firstMatch) setSelectedMatchId(firstMatch);
        }
        setLoadingLeaguePath(cur => (cur === leaguePath ? '' : cur));
        setStatsSnapshot(clientResult.value.getStats());
        return { doc: cached.doc, stale: false, selEpoch };
      }

      setLoadingLeaguePath(leaguePath);
      setLeagueErrors(prev => {
        const next = { ...prev };
        delete next[leaguePath];
        return next;
      });
      try {
        const doc = await clientResult.value.loadLeague(leaguePath);
        if (sessionEpoch !== epochRef.current) return null;
        // Cache verified document even if user moved on, so returning later is instant
        setLoadedLeagues(prev => ({
          ...prev,
          [leaguePath]: { doc, byMatchId: indexSs3gLeagueMatches(doc) }
        }));
        setStatsSnapshot(clientResult.value.getStats());
        // Never allow an older async response to overwrite a newer selection!
        const isCurrentSelection = selEpoch === leagueSelectionEpochRef.current;
        if (isCurrentSelection && autoSelectFirst && !targetMatchId) {
          const firstMatch = doc?.matches?.[0]?.match_id;
          if (firstMatch) setSelectedMatchId(firstMatch);
        }
        return { doc, stale: !isCurrentSelection, selEpoch };
      } catch (e) {
        if (sessionEpoch !== epochRef.current) return null;
        setLeagueErrors(prev => ({ ...prev, [leaguePath]: e?.message || String(e) }));
        setStatsSnapshot(clientResult.value.getStats());
        return null;
      } finally {
        if (sessionEpoch === epochRef.current && selEpoch === leagueSelectionEpochRef.current) {
          setLoadingLeaguePath(cur => (cur === leaguePath ? '' : cur));
        }
      }
    },
    [clientResult.value]
  );

  const handleResetRailLeague = useCallback(() => {
    leagueSelectionEpochRef.current += 1;
    setSelectedLeaguePath('');
    setLoadingLeaguePath('');
  }, []);

  const lastHandledNavigationRef = useRef(null);

  // Consume one-shot external match navigation (WEB-020 CORE -> SI) after reset effect & handleLoadLeague init
  useEffect(() => {
    if (!initialNavigation?.matchId || !clientResult.value || !index) return;
    if (lastHandledNavigationRef.current === initialNavigation) return;
    const leagueTarget = initialNavigation.leaguePath || initialNavigation.league;
    const entry = leagueTarget ? resolveSs3gLeagueEntry(index, leagueTarget) : null;
    if (!entry?.path) return;
    lastHandledNavigationRef.current = initialNavigation;

    let cancelled = false;
    const targetTab = initialNavigation.tab || 'investigation';
    handleLoadLeague(entry.path, { targetMatchId: initialNavigation.matchId }).then(res => {
      if (cancelled) return;
      if (!res || !res.stale) {
        setSelectedMatchId(initialNavigation.matchId);
        setActiveTab(targetTab);
      }
      onConsumeInitialNavigation?.(initialNavigation);
    });

    return () => {
      cancelled = true;
    };
  }, [initialNavigation, clientResult.value, index, handleLoadLeague, onConsumeInitialNavigation]);

  // Opt-in multi-league bounded scan (maxConcurrency=2) with stale-session epoch protection
  const handleLoadManyLeagues = useCallback(
    async pathsToLoad => {
      if (!clientResult.value || !Array.isArray(pathsToLoad) || pathsToLoad.length === 0) return;
      const epoch = epochRef.current;
      setBatchScanState({ active: true, completed: 0, total: pathsToLoad.length });
      setLeagueErrors(prev => {
        const next = { ...prev };
        for (const p of pathsToLoad) delete next[p];
        return next;
      });
      try {
        const { loaded, errors } = await clientResult.value.loadMany(pathsToLoad, {
          onProgress: ({ completed, total }) => {
            if (epoch !== epochRef.current) return;
            setBatchScanState({ active: true, completed, total });
          }
        });
        if (epoch !== epochRef.current) return;
        if (Object.keys(loaded).length > 0) {
          setLoadedLeagues(prev => {
            const next = { ...prev };
            for (const [p, doc] of Object.entries(loaded)) {
              next[p] = { doc, byMatchId: indexSs3gLeagueMatches(doc) };
            }
            return next;
          });
        }
        if (Object.keys(errors).length > 0) {
          setLeagueErrors(prev => ({ ...prev, ...errors }));
        }
        setStatsSnapshot(clientResult.value.getStats());
      } finally {
        if (epoch === epochRef.current) {
          setBatchScanState(prev => ({ ...prev, active: false }));
        }
      }
    },
    [clientResult.value]
  );

  const handleLoadAllLeagues = useCallback(() => {
    const missingPaths = (index?.leagues || [])
      .map(lg => lg.path)
      .filter(p => !loadedLeagues[p]);
    return handleLoadManyLeagues(missingPaths);
  }, [index?.leagues, loadedLeagues, handleLoadManyLeagues]);

  const handleRetryFailedLeagues = useCallback(() => {
    return handleLoadManyLeagues(Object.keys(leagueErrors));
  }, [leagueErrors, handleLoadManyLeagues]);

  const handleOpenMatchInTab = useCallback(
    async (row, targetTab) => {
      if (!row) return;
      if (row.leaguePath) {
        const res = await handleLoadLeague(row.leaguePath, { targetMatchId: row.matchId });
        if (res && res.stale) return;
      } else {
        setSelectedMatchId(row.matchId);
      }
      setActiveTab(targetTab);
    },
    [handleLoadLeague]
  );

  const handleOpenScannerInvestigation = useCallback(
    row => {
      setInvestigationSection('comparative');
      handleOpenMatchInTab(row, 'investigation');
    },
    [handleOpenMatchInTab]
  );

  const handleOpenScannerDiagnostics = useCallback(
    row => handleOpenMatchInTab(row, 'diagnostics'),
    [handleOpenMatchInTab]
  );

  const handleResetScannerFilters = useCallback(() => {
    setScannerFilters(INITIAL_SCANNER_FILTERS);
  }, []);

  // On-demand provenance.json loader
  const handleToggleProvenance = useCallback(async () => {
    const nextOpen = !showProvenance;
    setShowProvenance(nextOpen);
    if (nextOpen && !provenanceDoc && clientResult.value && !provenanceLoading) {
      const epoch = epochRef.current;
      setProvenanceLoading(true);
      setProvenanceError(null);
      try {
        const doc = await clientResult.value.loadProvenance();
        if (epoch !== epochRef.current) return;
        setProvenanceDoc(doc);
        setStatsSnapshot(clientResult.value.getStats());
      } catch (e) {
        if (epoch !== epochRef.current) return;
        setProvenanceError(e?.message || String(e));
      } finally {
        if (epoch === epochRef.current) setProvenanceLoading(false);
      }
    }
  }, [showProvenance, provenanceDoc, clientResult.value, provenanceLoading]);

  const joinSummary = useMemo(() => {
    if (!bootstrap?.captureLedger) return null;
    return joinLedgerWithCoreMatches(bootstrap.captureLedger, coreMatches, index);
  }, [bootstrap?.captureLedger, coreMatches, index]);

  const allScannerRows = useMemo(() => {
    if (!joinSummary?.rows) return [];
    return buildScannerRows(joinSummary.rows, loadedLeagues, leagueErrors, scannerFilters.metricKind);
  }, [joinSummary?.rows, loadedLeagues, leagueErrors, scannerFilters.metricKind]);

  const scannerRowByMatchId = useMemo(() => {
    const map = new Map();
    for (const r of allScannerRows) map.set(r.matchId, r);
    return map;
  }, [allScannerRows]);

  const coreByMatchId = useMemo(() => {
    const map = new Map();
    for (const m of Array.isArray(coreMatches) ? coreMatches : []) {
      if (m?.Match_ID) map.set(m.Match_ID, m);
    }
    return map;
  }, [coreMatches]);

  const groupedLeagues = useMemo(
    () => groupSs3gLeaguesCanonically(index?.leagues || []),
    [index?.leagues]
  );

  const visibleLedgerRows = useMemo(() => {
    const rows = joinSummary?.rows || [];
    const q = matchSearch.trim().toLowerCase();
    return rows.filter(r => {
      if (selectedLeaguePath && r.leaguePath !== selectedLeaguePath) return false;
      if (q && !r.fixture.toLowerCase().includes(q) && !r.league.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [joinSummary, selectedLeaguePath, matchSearch]);

  const selectedLedgerRow = useMemo(() => {
    if (!selectedMatchId || !joinSummary?.byMatchId) return null;
    return joinSummary.byMatchId.get(selectedMatchId) || null;
  }, [selectedMatchId, joinSummary]);

  const selectedDetailedJoin = useMemo(() => {
    if (!selectedLedgerRow?.leaguePath) return null;
    const bundle = loadedLeagues[selectedLedgerRow.leaguePath];
    if (!bundle) return null;
    const ss3gMatch = bundle.byMatchId.get(selectedLedgerRow.matchId) || null;
    if (!ss3gMatch) return null;
    return joinDetailedSs3gMatchWithCore(ss3gMatch, coreByMatchId);
  }, [selectedLedgerRow, loadedLeagues, coreByMatchId]);

  // J6-B: Strictly isolated Match B selection & lazy league loading (never alters Match A or Scanner filters)
  const compareLedgerRow = useMemo(() => {
    if (!compareMatchId || !joinSummary?.byMatchId) return null;
    return joinSummary.byMatchId.get(compareMatchId) || null;
  }, [compareMatchId, joinSummary]);

  const compareDetailedJoin = useMemo(() => {
    if (!compareLedgerRow?.leaguePath) return null;
    const bundle = loadedLeagues[compareLedgerRow.leaguePath];
    if (!bundle) return null;
    const ss3gMatch = bundle.byMatchId.get(compareLedgerRow.matchId) || null;
    if (!ss3gMatch) return null;
    return joinDetailedSs3gMatchWithCore(ss3gMatch, coreByMatchId);
  }, [compareLedgerRow, loadedLeagues, coreByMatchId]);

  const loadLeagueIsolated = useCallback(
    async leaguePath => {
      if (!clientResult.value || !leaguePath) return null;
      const sessionEpoch = epochRef.current;
      const cached = loadedLeaguesRef.current[leaguePath];
      if (cached) return cached.doc;
      setLoadingLeaguePath(leaguePath);
      try {
        const doc = await clientResult.value.loadLeague(leaguePath);
        if (sessionEpoch !== epochRef.current) return null;
        setLoadedLeagues(prev => ({
          ...prev,
          [leaguePath]: { doc, byMatchId: indexSs3gLeagueMatches(doc) }
        }));
        setStatsSnapshot(clientResult.value.getStats());
        return doc;
      } catch (e) {
        if (sessionEpoch !== epochRef.current) return null;
        setLeagueErrors(prev => ({ ...prev, [leaguePath]: e?.message || String(e) }));
        setStatsSnapshot(clientResult.value.getStats());
        return null;
      } finally {
        if (sessionEpoch === epochRef.current) {
          setLoadingLeaguePath(cur => (cur === leaguePath ? '' : cur));
        }
      }
    },
    [clientResult.value]
  );

  const handleSelectCompareMatchB = useCallback(
    async row => {
      if (!row || !row.matchId) return;
      const cmpEpoch = ++compareSelectionEpochRef.current;
      // If no Match A is selected yet, set first loaded match (or this one) without clobbering existing A
      if (!selectedMatchIdRef.current) {
        setSelectedMatchId(row.matchId);
        if (row.leaguePath) await loadLeagueIsolated(row.leaguePath);
        setActiveTab('investigation');
        setInvestigationSection('comparison');
        return;
      }
      setCompareMatchId(row.matchId);
      setActiveTab('investigation');
      setInvestigationSection('comparison');
      if (row.leaguePath && !loadedLeaguesRef.current[row.leaguePath]) {
        await loadLeagueIsolated(row.leaguePath);
        if (cmpEpoch !== compareSelectionEpochRef.current) return;
      }
    },
    [loadLeagueIsolated]
  );

  const handleSwapCompareMatches = useCallback(() => {
    if (!selectedMatchId || !compareMatchId) return;
    const prevA = selectedMatchId;
    const prevB = compareMatchId;
    setSelectedMatchId(prevB);
    setCompareMatchId(prevA);
  }, [selectedMatchId, compareMatchId]);

  const handleRemoveCompareMatchB = useCallback(() => {
    compareSelectionEpochRef.current += 1;
    setCompareMatchId('');
  }, []);

  const handleExitComparison = useCallback(() => {
    setInvestigationSection('comparative');
  }, []);

  const handleSelectMatch = useCallback(
    async row => {
      if (!row) return;
      if (row.leaguePath) {
        await handleLoadLeague(row.leaguePath, { targetMatchId: row.matchId });
      } else {
        setSelectedMatchId(row.matchId);
      }
    },
    [handleLoadLeague]
  );

  // J6-A5: Accessible Desktop Keyboard Navigation (never intercepts editable fields, selects or menus)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onKeyDown = e => {
      if (e.defaultPrevented) return;

      // Escape always closes active overlays / dialogs / Focus mode cleanly
      if (e.key === 'Escape') {
        if (docPanelOpen) {
          e.preventDefault();
          setDocPanelOpen(false);
          return;
        }
        if (shortcutsDialogOpen) {
          e.preventDefault();
          setShortcutsDialogOpen(false);
          return;
        }
        if (workspaceFocus && !isEditableOrMenuTarget(e.target)) {
          e.preventDefault();
          setWorkspaceFocus(false);
        }
        return;
      }

      if (isEditableOrMenuTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey) return;

      // Prev / Next match: j/k or Alt+ArrowDown/Alt+ArrowUp
      const isNext = (!e.altKey && e.key === 'j') || (e.altKey && e.key === 'ArrowDown');
      const isPrev = (!e.altKey && e.key === 'k') || (e.altKey && e.key === 'ArrowUp');
      if (isNext || isPrev) {
        if (visibleLedgerRows.length === 0) return;
        e.preventDefault();
        const idx = visibleLedgerRows.findIndex(r => r.matchId === selectedMatchIdRef.current);
        const nextIdx = isNext
          ? idx < 0
            ? 0
            : Math.min(visibleLedgerRows.length - 1, idx + 1)
          : idx <= 0
            ? 0
            : idx - 1;
        const target = visibleLedgerRows[nextIdx];
        if (target && target.matchId !== selectedMatchIdRef.current) {
          handleSelectMatch(target);
        }
        return;
      }

      if (e.altKey) return;

      if (e.key === '1') {
        e.preventDefault();
        setActiveTab('scanner');
      } else if (e.key === '2') {
        e.preventDefault();
        setActiveTab('investigation');
      } else if (e.key === '3') {
        e.preventDefault();
        setActiveTab('diagnostics');
      } else if (e.key === '/') {
        e.preventDefault();
        if (activeTab === 'scanner' && scannerSearchInputRef.current) {
          scannerSearchInputRef.current.focus();
        } else if (railSearchInputRef.current) {
          railSearchInputRef.current.focus();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setWorkspaceFocus(prev => !prev);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        if (workspaceFocus) {
          setWorkspaceFocus(false);
          handleSetRailOpen(true);
        } else {
          handleSetRailOpen(prev => !prev);
        }
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setActiveTab('investigation');
        setInvestigationSection(prev => (prev === 'comparison' ? 'comparative' : 'comparison'));
      } else if (e.key === '?') {
        e.preventDefault();
        handleOpenGuide(null, 'catalog');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    docPanelOpen,
    shortcutsDialogOpen,
    workspaceFocus,
    visibleLedgerRows,
    activeTab,
    handleSelectMatch,
    handleSetRailOpen,
    handleOpenGuide
  ]);

  // Sync rail scroll position: reset match list to top on effective league change & keep active league visible
  useEffect(() => {
    if (prevRailLeagueRef.current !== selectedLeaguePath) {
      prevRailLeagueRef.current = selectedLeaguePath;
      if (railMatchesScrollRef.current && typeof railMatchesScrollRef.current.scrollTop === 'number') {
        railMatchesScrollRef.current.scrollTop = 0;
      }
    }
    if (selectedLeaguePath && railLeaguesScrollRef.current && typeof railLeaguesScrollRef.current.querySelector === 'function') {
      const activeBtn = railLeaguesScrollRef.current.querySelector(
        `[data-league-path="${selectedLeaguePath.replace(/"/g, '\\"')}"]`
      );
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedLeaguePath, railOpen]);

  const activeRailLeagueObj = useMemo(() => {
    if (!selectedLeaguePath) return null;
    return (index?.leagues || []).find(lg => lg.path === selectedLeaguePath) || null;
  }, [selectedLeaguePath, index?.leagues]);

  const activeRailLeagueLabel = activeRailLeagueObj
    ? getLeagueDisplayName(activeRailLeagueObj.league)
    : 'Toutes';

  const selectedMatchOutsideActiveLeague = Boolean(
    selectedMatchId &&
      selectedLeaguePath &&
      selectedLedgerRow &&
      selectedLedgerRow.leaguePath &&
      selectedLedgerRow.leaguePath !== selectedLeaguePath
  );

  const sourceMatrix = useMemo(
    () =>
      buildSourceAvailabilityMatrix({
        coreMatches,
        ss3gIndex: index,
        runReport: bootstrap?.runReport || null,
        ledgerDoc: bootstrap?.captureLedger || null,
        joinSummary,
        piLightIndex,
        piAdvancedIndex,
        tpiStatus
      }),
    [
      coreMatches,
      index,
      bootstrap?.runReport,
      bootstrap?.captureLedger,
      joinSummary,
      piLightIndex,
      piAdvancedIndex,
      tpiStatus
    ]
  );

  // Capture category summary (Mitigation MAJOR-2)
  const captureCounts =
    bootstrap?.captureLedger?.capture_category_counts ||
    index?.execution_metadata?.capture_category_counts ||
    {};
  const dominantCaptureCategory = Object.entries(captureCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const captureMeta = getCaptureCategoryMeta(dominantCaptureCategory);
  const prospectiveAdmissibleCount =
    bootstrap?.captureLedger?.prospective_admissible_fixture_count ?? 0;

  if (clientResult.loadingCore) {
    return (
      <div className="pi-terminal si-lab">
        <PiSurfacePanel className="p-6 flex items-center gap-3 text-xs text-[var(--pi-text-secondary)]">
          <Loader2 size={16} className="animate-spin text-[var(--pi-tab-active)]" />
          <span>Synchronisation de la session Core V9 avant validation SS-3G…</span>
        </PiSurfacePanel>
      </div>
    );
  }

  if (clientResult.error) {
    return (
      <div className="pi-terminal si-lab">
        <PiSurfacePanel domain="risk" className="p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-rose-500 font-bold text-xs uppercase tracking-wider">
            <ShieldAlert size={16} />
            <span>Validation fail-closed Statistical Intelligence échouée</span>
          </div>
          <p className="text-xs text-[var(--pi-text-secondary)] font-mono">{clientResult.error}</p>
        </PiSurfacePanel>
      </div>
    );
  }

  const runReport = bootstrap?.runReport || null;
  const analyticalDocs = bootstrap?.analyticalIndex?.documents || {};
  const l3Count = runReport?.graduation_summary?.qualified_l3_signals_count ?? 0;
  const loadedLeaguesCount = Object.keys(loadedLeagues).length;
  const totalLeaguesCount = index?.leagues?.length || 0;

  const focusSpaceLabel =
    activeTab === 'scanner'
      ? 'Scanner Focus'
      : activeTab === 'investigation'
        ? 'Investigation Focus'
        : 'Diagnostics Focus';

  return (
    <div
      className="pi-terminal si-lab"
      data-testid="statistical-intelligence-workspace"
      data-focus-mode={workspaceFocus ? 'true' : 'false'}
    >
      {/* 1. Ultra-Compact Workspace Header OR Focus Mode Epistemic Strip */}
      {workspaceFocus ? (
        <div className="si-focus-banner" data-testid="si-focus-banner">
          <div className="flex flex-wrap items-center gap-2 min-w-0 text-[11px]">
            <span className="font-bold text-[var(--pi-tab-active)] uppercase tracking-wider font-mono text-[10px]">
              {focusSpaceLabel}
            </span>
            <PiWarningBadge
              title={`ANALYTICAL_SHADOW · NOT_CONFIRMATORY · decision_effect=NONE · Production NO_CHANGE · L3 qualifiés : ${l3Count}`}
            >
              ANALYTICAL_SHADOW · NOT_CONFIRMATORY
            </PiWarningBadge>
            <PiAnalyticalBadge tone={captureMeta.tone} title={captureMeta.description}>
              {captureMeta.shortLabel} ({prospectiveAdmissibleCount} prospectif)
            </PiAnalyticalBadge>
            {selectedLedgerRow && (
              <span className="font-semibold text-[var(--pi-text-primary)] truncate max-w-[260px]">
                {selectedLedgerRow.fixture}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenGuide()}
              className="si-icon-action px-2"
              title="Ouvrir Statistical Intelligence Knowledge Guide (?)"
            >
              <BookOpen size={12} aria-hidden="true" />
              <span>Guide</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceFocus(false)}
              className="si-icon-action px-2.5"
              data-active="true"
              data-testid="si-exit-focus-btn"
              title="Quitter le mode Focus Workspace (Échap ou F)"
            >
              <Minimize2 size={12} aria-hidden="true" />
              <span>Quitter Focus (Esc)</span>
            </button>
          </div>
        </div>
      ) : (
      <header className="si-epistemic-bar flex flex-wrap items-center justify-between gap-2" data-testid="si-compact-header">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[13px] font-bold tracking-tight text-[var(--pi-text-primary)] whitespace-nowrap">
            Statistical Intelligence
          </span>
          <span className="text-[11px] font-medium text-[var(--pi-text-muted)] whitespace-nowrap">
            {parseSs3gRunLabel(index.run_id)}
          </span>
          <span
            className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]"
            title="Couverture des ligues SS-3G chargées en mémoire (0 ligue préchargée au démarrage)"
          >
            Ligues <strong className="text-[var(--pi-text-primary)]">{loadedLeaguesCount}/{totalLeaguesCount}</strong>
          </span>
          <PiWarningBadge
            title={`ANALYTICAL_SHADOW · NOT_CONFIRMATORY · decision_effect=NONE · Production NO_CHANGE · L3 qualifiés : ${l3Count}`}
          >
            ANALYTICAL_SHADOW · NOT_CONFIRMATORY
          </PiWarningBadge>
          <PiAnalyticalBadge
            tone={captureMeta.tone}
            title={captureMeta.description}
          >
            {captureMeta.shortLabel} ({prospectiveAdmissibleCount} prospectif)
          </PiAnalyticalBadge>
          <SiDocInfoButton docId="epistemic_shadow_markers" onOpenGuide={handleOpenGuide} align="left" />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenGuide()}
            className="si-icon-action px-2"
            data-testid="si-header-guide-btn"
            title="Ouvrir Statistical Intelligence Knowledge Guide (?)"
          >
            <BookOpen size={12} aria-hidden="true" />
            <span className="hidden xl:inline">Guide</span>
          </button>
          <PiTechnicalButton expanded={showProvenance} onClick={handleToggleProvenance}>
            Provenance &amp; Audit
          </PiTechnicalButton>
        </div>
      </header>
      )}

      {/* Expandable Provenance & Audit Panel (governance, telemetry & cryptographic integrity) */}
      {showProvenance && (
        <PiSurfacePanel domain="audit" className="p-3 text-xs flex flex-col gap-2" data-testid="si-provenance-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pi-border-subtle)] pb-2">
            <div className="flex items-center gap-2 font-bold text-[var(--pi-text-primary)]">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span>Provenance cryptographique, Gouvernance &amp; Télémétrie</span>
              <span className="si-milestone-tag">WEB-019 · J5</span>
            </div>
            <div className="text-[10.5px] font-mono text-[var(--pi-text-muted)]">
              schema={index.schema_version} · engine={index.signal_engine_version} · diagnostic_id={formatShortSha(index.diagnostic_id, 16)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
            <PiAnalyticalBadge tone="insufficient">decision_effect=NONE</PiAnalyticalBadge>
            <PiAnalyticalBadge tone="insufficient">Production NO_CHANGE</PiAnalyticalBadge>
            <PiAnalyticalBadge tone="insufficient">L3 qualifiés : {l3Count}</PiAnalyticalBadge>
            <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-muted)]">
              Req: {statsSnapshot?.networkRequests ?? 0} · Cache: {statsSnapshot?.cacheHits ?? 0} · Volume: {formatBytesCompact(statsSnapshot?.bytesTransferred ?? 0)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 text-[11px] font-mono">
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">RUN ID</div>
              <div className="truncate text-[var(--pi-text-primary)]" title={index.run_id}>{index.run_id}</div>
            </PiWell>
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">Matrix SHA-256 (Vérifié Core)</div>
              <div className="text-emerald-500" title={index.matrix_sha256}>{formatShortSha(index.matrix_sha256, 20)}…</div>
            </PiWell>
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">Scellement SS-3G (UTC)</div>
              <div className="text-[var(--pi-text-primary)]">{formatUtcCompact(index.execution_metadata?.ss3g_wall_clock_sealed_at_utc)}</div>
            </PiWell>
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">Sources immuables scellées</div>
              <div className="text-[var(--pi-text-primary)]">
                {provenanceLoading
                  ? 'Chargement provenance.json…'
                  : provenanceError
                    ? `Erreur : ${provenanceError}`
                    : provenanceDoc
                      ? `${provenanceDoc.immutable_sources_count} fichiers (unchanged=${String(provenanceDoc.before_after_immutable_sources_identical)})`
                      : 'Prêt'}
              </div>
            </PiWell>
          </div>
        </PiSurfacePanel>
      )}

      {bootstrapError && (
        <PiSurfacePanel domain="risk" className="p-3 text-xs text-rose-500 flex items-center gap-2">
          <AlertTriangle size={14} />
          <span>Erreur de chargement du socle SS-3G : {bootstrapError}</span>
        </PiSurfacePanel>
      )}

      {/* 2. Desktop-First Resizable Two-Pane Quantitative Workspace */}
      <div
        className="si-workspace-grid"
        data-rail-open={railOpen ? 'true' : 'false'}
        style={{ '--si-rail-width': `${railWidth}px` }}
      >
        {/* Left Navigation & Quick Match Rail (2 independent resizable scrollable panes, fixed non-overlapping headers) */}
        {railOpen && (
        <aside
          ref={railContainerRef}
          className="si-rail"
          style={{ '--si-rail-leagues-pct': `${Math.round(railLeaguesRatio * 100)}%` }}
          aria-label="Sélecteur ligues et rencontres Statistical Intelligence"
        >
          <div
            className="si-rail-section-header px-2 py-1.5 border-b border-[var(--pi-border-subtle)] flex items-center justify-between gap-2"
            data-testid="si-rail-leagues-header"
          >
            <span
              className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]"
              title="Filtre de la liste latérale et chargement unitaire d'une ligue — ne modifie pas le périmètre global du Scanner."
            >
              Filtre rail ({totalLeaguesCount} ligues)
            </span>
            <div className="flex items-center gap-1.5">
              {selectedLeaguePath && (
                <button
                  type="button"
                  onClick={handleResetRailLeague}
                  className="text-[10px] font-semibold text-[var(--pi-tab-active)] hover:underline"
                >
                  Toutes
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSetRailOpen(false)}
                className="text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)] p-0.5 rounded"
                title="Replier le rail gauche pour élargir la surface analytique (raccourci b)"
                aria-label="Replier le rail gauche"
              >
                <PanelLeftClose size={13} />
              </button>
            </div>
          </div>

          {/* Independent Scroll Pane 1: League Selector (loads single league strictly on click) */}
          <div
            ref={railLeaguesScrollRef}
            data-testid="si-rail-leagues-scroll"
            className="si-rail-leagues-scroll p-2 border-b border-[var(--pi-border-subtle)] custom-scrollbar flex flex-col gap-1.5"
          >
            {groupedLeagues.map(group => (
              <div key={group.id} className="flex flex-col gap-0.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] px-1">
                  {group.label}
                </div>
                {group.leagues.map(lg => {
                  const isSelected = selectedLeaguePath === lg.path;
                  const isLoaded = Boolean(loadedLeagues[lg.path]);
                  const isLoading = loadingLeaguePath === lg.path;
                  const rawBytes = analyticalDocs[lg.path]?.bytes;
                  return (
                    <button
                      key={lg.path}
                      type="button"
                      data-league-path={lg.path}
                      data-selected={isSelected ? 'true' : 'false'}
                      data-loaded={isLoaded ? 'true' : 'false'}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => handleLoadLeague(lg.path)}
                      className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] transition-colors text-left border ${
                        isSelected
                          ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)] text-[var(--pi-text-primary)] font-semibold'
                          : 'border-transparent text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)]'
                      }`}
                      title={`${getLeagueDisplayName(lg.league)} · ${lg.match_count} matchs · ${isLoaded ? 'Chargée (SHA-256 vérifié)' : 'Non chargée'}${rawBytes ? ` · ${formatBytesCompact(rawBytes)} brut` : ''}`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <LeagueLogo league={lg.league} size="xs" className="shrink-0" />
                        <span className="truncate">{getLeagueDisplayName(lg.league)}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                        {isLoading ? (
                          <Loader2 size={11} className="animate-spin text-[var(--pi-tab-active)]" />
                        ) : isLoaded ? (
                          <CheckCircle2 size={11} className="text-emerald-500" title="Ligue chargée et vérifiée SHA-256" />
                        ) : null}
                        <span className="text-[var(--pi-text-muted)]">{lg.match_count}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Accessible Vertical Resizer separating Leagues and Matches panes */}
          <SiVerticalRailResizer
            ratio={railLeaguesRatio}
            railRef={railContainerRef}
            onChangeRatio={handleChangeRailLeaguesRatio}
            onResetRatio={handleResetRailLeaguesRatio}
          />

          {/* Fixed Non-Overlapping Header for Matches Pane */}
          <div
            className="si-rail-section-header px-2 py-1.5 border-b border-[var(--pi-border-subtle)] flex flex-col gap-1.5"
            data-testid="si-rail-matches-header"
          >
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span
                className="font-bold uppercase tracking-wider text-[var(--pi-text-muted)] truncate"
                title={`Rencontres affichées pour : ${activeRailLeagueLabel} (${visibleLedgerRows.length})`}
              >
                Rencontres — {activeRailLeagueLabel} ({visibleLedgerRows.length})
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSetRailDensity(d => (d === 'analytical' ? 'compact' : 'analytical'))}
                  className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] hover:border-[var(--pi-tab-active)]"
                  title="Basculer entre vue Compacte et Analytique enrichie dans le rail"
                  data-testid="si-rail-density-toggle"
                >
                  {railDensity === 'analytical' ? 'Analytique' : 'Compact'}
                </button>
              </div>
            </div>
            {joinSummary && (
              <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-[var(--pi-text-muted)]">
                <span className="text-emerald-600 dark:text-emerald-400" title="Jointure exacte Core V9">
                  Core 1:1 ({joinSummary.matchedCount}/{joinSummary.totalLedgerFixtures})
                </span>
                {selectedMatchOutsideActiveLeague && (
                  <button
                    type="button"
                    onClick={() => handleLoadLeague(selectedLedgerRow.leaguePath, { targetMatchId: selectedMatchId })}
                    className="text-amber-600 dark:text-amber-400 hover:underline truncate max-w-[140px]"
                    title={`La rencontre active (${selectedLedgerRow.fixture}) appartient à ${getLeagueDisplayName(selectedLedgerRow.league)} — cliquer pour y revenir.`}
                    data-testid="si-rail-outside-match-notice"
                  >
                    Match actif : {getLeagueDisplayName(selectedLedgerRow.league)}
                  </button>
                )}
              </div>
            )}
            <div className="relative">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)]" />
              <input
                ref={railSearchInputRef}
                type="text"
                value={matchSearch}
                onChange={e => setMatchSearch(e.target.value)}
                placeholder="Filtrer une rencontre… (/)"
                className="w-full pl-7 pr-2 py-1 rounded text-[11px] bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] placeholder:text-[var(--pi-text-dim)] focus:outline-none focus:border-[var(--pi-tab-active)]"
              />
            </div>
          </div>

          {/* Independent Scroll Pane 2: Analytical Match List (React.memo items for J6-D) */}
          <div
            ref={railMatchesScrollRef}
            className="si-rail-scroll custom-scrollbar p-1.5 flex flex-col gap-1"
            data-testid="si-analytical-match-list"
            data-density={railDensity}
          >
            {bootstrapLoading ? (
              <div className="p-3 text-[11px] text-[var(--pi-text-muted)] flex items-center gap-2">
                <Loader2 size={13} className="animate-spin" />
                <span>Chargement du registre des rencontres…</span>
              </div>
            ) : visibleLedgerRows.length === 0 ? (
              <div className="p-3 text-[11px] text-[var(--pi-text-muted)] text-center">
                Aucune rencontre pour ce filtre de rail.
              </div>
            ) : (
              visibleLedgerRows.map(row => {
                const leagueBundle = row.leaguePath ? loadedLeagues[row.leaguePath] : null;
                const ss3gMatch = leagueBundle?.byMatchId?.get(row.matchId) || null;
                return (
                  <SiRailMatchItem
                    key={row.matchId}
                    row={row}
                    ss3gMatch={ss3gMatch}
                    sRow={scannerRowByMatchId.get(row.matchId) || null}
                    isSelected={selectedMatchId === row.matchId}
                    isCompareTarget={compareMatchId === row.matchId}
                    railDensity={railDensity}
                    onSelectMatch={handleSelectMatch}
                    onAddToComparison={handleSelectCompareMatchB}
                  />
                );
              })
            )}
          </div>
        </aside>
        )}

        {/* Accessible Horizontal Rail Resizer */}
        {railOpen && (
          <SiHorizontalResizeHandle
            railWidth={railWidth}
            viewportWidth={viewportWidth}
            onChangeWidth={handleChangeRailWidth}
            onResetWidth={handleResetRailWidth}
          />
        )}

        {/* Main Desktop Workspace Column */}
        <section className="si-main-col min-w-0 flex flex-col gap-1.5">
          {/* Layer 1 Sticky Top Sub-Navigation (3 Spaces + Rail Toggle + Compact Epistemic Pill + Icon Actions) */}
          <div
            ref={stickyNavRef}
            className="si-sticky-top-nav px-2 py-1.5 flex flex-wrap items-center justify-between gap-1.5"
            data-testid="si-sticky-top-nav"
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {!railOpen && (
                <button
                  type="button"
                  onClick={() => {
                    if (workspaceFocus) setWorkspaceFocus(false);
                    handleSetRailOpen(true);
                  }}
                  className="si-icon-action px-1.5"
                  title="Afficher le rail de navigation ligues / rencontres (raccourci b)"
                  aria-label="Afficher le rail de navigation"
                  data-testid="si-open-rail"
                >
                  <PanelLeftOpen size={13} aria-hidden="true" />
                  <span className="hidden xl:inline">Rail</span>
                </button>
              )}
              <div role="tablist" aria-label="Espaces Statistical Intelligence" className="flex flex-wrap items-center gap-1">
                {SI_WORKSPACE_TABS.map(tab => (
                  <PiTabButton
                    key={tab.id}
                    active={activeTab === tab.id}
                    shortLabel={tab.shortLabel}
                    onClick={() => {
                      if ((tab.id === 'investigation' || tab.id === 'diagnostics') && !selectedMatchId) {
                        const firstLoadedPath = Object.keys(loadedLeagues)[0];
                        const firstMatch = firstLoadedPath ? loadedLeagues[firstLoadedPath]?.doc?.matches?.[0]?.match_id : '';
                        if (firstMatch) setSelectedMatchId(firstMatch);
                      }
                      setActiveTab(tab.id);
                    }}
                  >
                    {tab.label}
                  </PiTabButton>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span
                className="hidden 2xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                title={`ANALYTICAL_SHADOW · NOT_CONFIRMATORY · PIT_UNVERIFIED · decision_effect=NONE · Production NO_CHANGE · L3 qualifiés : ${l3Count}`}
              >
                SHADOW · NC
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('investigation');
                  setInvestigationSection('comparison');
                }}
                data-active={activeTab === 'investigation' && investigationSection === 'comparison' ? 'true' : 'false'}
                className="si-icon-action px-1.5"
                title="Ouvrir la comparaison inter-rencontres A vs B dans Match Investigation (raccourci c)"
                aria-label="Comparaison inter-rencontres A vs B"
                data-testid="si-nav-compare-btn"
              >
                <GitCompare size={12} aria-hidden="true" />
                <span className="hidden xl:inline text-[10px]">A/B</span>
                {compareMatchId && <span className="si-badge-count">2</span>}
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceFocus(prev => !prev)}
                aria-pressed={workspaceFocus}
                data-active={workspaceFocus ? 'true' : 'false'}
                className="si-icon-action px-1.5"
                title={workspaceFocus ? 'Quitter le mode Focus Workspace (F ou Esc)' : `Activer ${focusSpaceLabel} pour maximiser la surface analytique (raccourci f)`}
                aria-label={workspaceFocus ? 'Quitter le mode Focus' : 'Activer le mode Focus'}
                data-testid="si-workspace-focus-toggle"
              >
                {workspaceFocus ? <Minimize2 size={12} aria-hidden="true" /> : <Maximize2 size={12} aria-hidden="true" />}
                <span className="hidden xl:inline text-[10px]">Focus</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenGuide()}
                aria-expanded={docPanelOpen}
                data-active={docPanelOpen ? 'true' : 'false'}
                className="si-icon-action"
                title="Ouvrir Statistical Intelligence Knowledge Guide (raccourci ?)"
                aria-label="Documentation Statistical Intelligence"
                data-testid="si-nav-docs-btn"
              >
                <BookOpen size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setShortcutsDialogOpen(prev => !prev)}
                aria-expanded={shortcutsDialogOpen}
                data-active={shortcutsDialogOpen ? 'true' : 'false'}
                className="si-icon-action"
                title="Afficher les raccourcis clavier et la réinitialisation du layout"
                aria-label="Raccourcis clavier"
                data-testid="si-nav-shortcuts-btn"
              >
                <Keyboard size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleToggleProvenance}
                aria-expanded={showProvenance}
                data-active={showProvenance ? 'true' : 'false'}
                className="si-icon-action"
                title="Afficher ou masquer Provenance cryptographique, Gouvernance & Télémétrie"
                aria-label="Provenance et audit"
                data-testid="si-nav-provenance-btn"
              >
                <Info size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setShowSourcesTable(prev => !prev)}
                aria-expanded={showSourcesTable}
                data-active={showSourcesTable ? 'true' : 'false'}
                className="si-icon-action px-2"
                title={`Matrice de disponibilité des sources (${sourceMatrix.filter(s => s.status === 'AVAILABLE').length}/${sourceMatrix.length} disponibles)`}
                aria-label="Disponibilité des sources"
                data-testid="si-nav-sources-btn"
              >
                <Database size={12} aria-hidden="true" />
                <span className="font-mono text-[10px]">
                  {sourceMatrix.filter(s => s.status === 'AVAILABLE').length}/{sourceMatrix.length}
                </span>
              </button>
            </div>
          </div>

          {/* Explicit Cross-Source Availability Matrix (Mitigation MAJOR-3) */}
          {showSourcesTable && (
            <PiDomainCard domain="audit" title="Matrice de disponibilité & autorité des sources (RUN courant)">
              <div className="si-table-scroll">
                <table className="si-compact-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Statut</th>
                      <th>Couverture réelle</th>
                      <th>Autorité / Périmètre</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sourceMatrix.map(src => {
                      const sm =
                        src.status === 'INTEGRITY_ERROR'
                          ? { label: 'Erreur intégrité', tone: 'contradicted' }
                          : src.status === 'LOADING'
                            ? { label: 'Chargement…', tone: 'conditional' }
                            : src.status === 'IDLE'
                              ? { label: 'Non chargé', tone: 'insufficient' }
                              : getSourceStatusMeta(src.status);
                      return (
                        <tr key={src.id}>
                          <td className="font-semibold text-[var(--pi-text-primary)] whitespace-nowrap">{src.label}</td>
                          <td>
                            <PiAnalyticalBadge tone={sm.tone}>{sm.label}</PiAnalyticalBadge>
                          </td>
                          <td className="font-mono">{src.coverageText}</td>
                          <td className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">{src.authority}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </PiDomainCard>
          )}

          {/* Error banner if a league load failed */}
          {Object.keys(leagueErrors).length > 0 && (
            <PiSurfacePanel domain="risk" className="p-2.5 text-xs text-rose-500 flex items-center gap-2">
              <AlertTriangle size={14} />
              <span>
                Échec chargement ligue : {Object.entries(leagueErrors).map(([k, v]) => `${k} (${v})`).join(' · ')}
              </span>
            </PiSurfacePanel>
          )}

          {/* SPACE 1: STATISTICAL SCANNER (J2 Comparative Surface + J6-A Personalization & J6-B Compare) */}
          {activeTab === 'scanner' && (
            <SiScannerView
              index={index}
              runReport={runReport}
              analyticalDocs={analyticalDocs}
              allScannerRows={allScannerRows}
              loadedLeagues={loadedLeagues}
              leagueErrors={leagueErrors}
              loadingLeaguePath={loadingLeaguePath}
              batchScanState={batchScanState}
              filters={scannerFilters}
              onChangeFilters={setScannerFilters}
              onResetFilters={handleResetScannerFilters}
              selectedMatchId={selectedMatchId}
              compareMatchId={compareMatchId}
              railLeaguePath={selectedLeaguePath}
              stickyDockTop={stickyDockTop}
              dockMode={dockMode}
              onChangeDockMode={handleChangeDockMode}
              scannerDensity={prefs.scannerDensity}
              onChangeScannerDensity={handleChangeScannerDensity}
              scannerColumns={prefs.scannerColumns}
              onChangeScannerColumns={handleChangeScannerColumns}
              workspaceFocus={workspaceFocus}
              searchInputRef={scannerSearchInputRef}
              onLoadLeague={handleLoadLeague}
              onLoadAllLeagues={handleLoadAllLeagues}
              onRetryFailedLeagues={handleRetryFailedLeagues}
              onOpenInvestigation={handleOpenScannerInvestigation}
              onOpenDiagnostics={handleOpenScannerDiagnostics}
              onAddToComparison={handleSelectCompareMatchB}
              onOpenGuide={handleOpenGuide}
            />
          )}

          {/* SPACE 2: MATCH INVESTIGATION (J3 Comparative Intelligence + J5 Evidence + J6-B A/B Comparison) */}
          {activeTab === 'investigation' && (
            <SiMatchInvestigationView
              index={index}
              analyticalDocs={analyticalDocs}
              selectedLedgerRow={selectedLedgerRow}
              selectedDetailedJoin={selectedDetailedJoin}
              compareLedgerRow={compareLedgerRow}
              compareDetailedJoin={compareDetailedJoin}
              allLedgerRows={joinSummary?.rows || []}
              visibleLedgerRows={visibleLedgerRows}
              loadedLeagues={loadedLeagues}
              leagueErrors={leagueErrors}
              loadingLeaguePath={loadingLeaguePath}
              coreSession={coreSession}
              filters={scannerFilters}
              onChangeFilters={setScannerFilters}
              radarMode={radarMode}
              onChangeRadarMode={setRadarMode}
              tripleRefMode={tripleRefMode}
              onChangeTripleRefMode={setTripleRefMode}
              investigationSectionControlled={investigationSection}
              onChangeInvestigationSection={setInvestigationSection}
              onSelectCompareMatchB={handleSelectCompareMatchB}
              onSwapCompareMatches={handleSwapCompareMatches}
              onRemoveCompareMatchB={handleRemoveCompareMatchB}
              onExitComparison={handleExitComparison}
              stickyDockTop={stickyDockTop}
              dockMode={dockMode}
              onChangeDockMode={handleChangeDockMode}
              onSelectMatch={handleSelectMatch}
              onLoadLeague={handleLoadLeague}
              onOpenDiagnostics={() => setActiveTab('diagnostics')}
              onOpenGuide={handleOpenGuide}
            />
          )}

          {/* SPACE 3: UNIFIED MODEL DIAGNOSTICS (J4 Comparative Model Diagnostics Workspace) */}
          {activeTab === 'diagnostics' && (
            <SiModelDiagnosticsView
              index={index}
              analyticalDocs={analyticalDocs}
              selectedLedgerRow={selectedLedgerRow}
              selectedDetailedJoin={selectedDetailedJoin}
              visibleLedgerRows={visibleLedgerRows}
              loadedLeagues={loadedLeagues}
              loadingLeaguePath={loadingLeaguePath}
              filters={scannerFilters}
              onChangeFilters={setScannerFilters}
              stickyDockTop={stickyDockTop}
              dockMode={dockMode}
              onChangeDockMode={handleChangeDockMode}
              onSelectMatch={handleSelectMatch}
              onLoadLeague={handleLoadLeague}
              onOpenInvestigation={() => setActiveTab('investigation')}
              onOpenGuide={handleOpenGuide}
            />
          )}
        </section>
      </div>

      {/* Level 3 Knowledge Guide Drawer (J6-C) */}
      <SiDocumentationPanel
        open={docPanelOpen}
        initialDocId={docPanelTargetId}
        initialSection={docPanelSection}
        onClose={() => setDocPanelOpen(false)}
      />

      {/* Keyboard Shortcuts & Workspace Preferences Reset Dialog (J6-A5) */}
      <SiKeyboardShortcutsDialog
        open={shortcutsDialogOpen}
        onClose={() => setShortcutsDialogOpen(false)}
        onResetLayout={handleResetAllPrefs}
      />
    </div>
  );
}
