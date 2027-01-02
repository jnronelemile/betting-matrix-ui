import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  Download,
  ExternalLink,
  Info,
  Loader2,
  PanelLeftOpen,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  getCtsoLeagueEntries,
  getOrCreateCtsoSessionStore,
  joinCtsoMatchWithCore,
  resolveCtsoLeaguePath,
  summarizeCtsoIndexCoverage,
  validateCtsoIndex,
} from '../../utils/ctsoIntelligenceLoader';
import {
  countActiveAdvancedFilters,
  CTSO_DEPTH_BUCKETS,
  CTSO_DIRECTION_OPTIONS,
  CTSO_FAMILIES,
  CTSO_FAMILY_LABELS,
  CTSO_INITIAL_FILTERS,
  CTSO_MARKET_OPTIONS,
  CTSO_MIN_PROB_OPTIONS,
  CTSO_PHENOMENA_GROUPS,
  CTSO_PHENOMENA_META,
  CTSO_QUALIFICATIONS_META,
  CTSO_RELATIONS_META,
  CTSO_SERIES_CHANGE_META,
  CTSO_SERIES_STATUS_META,
  CTSO_STANCE_FILTER_OPTIONS,
  CTSO_UNIT_OPTIONS,
  describeActiveFilters,
  extractCoreSupplementalContext,
  extractPiMatchRankingContext,
  filterCtsoKnowledgeRows,
  filterCtsoMatches,
  filterCtsoSelectionRows,
  formatBytesCompact,
  getMatchFilterReasons,
  hasAnyActiveFilter,
  indexCtsoLeagueDocument,
  sanitizeFiltersForLens,
} from '../../utils/ctsoIntelligenceSelectors';
import { loadFootballIntelligenceForMatch } from '../../utils/footballIntelligenceLoader';
import {
  loadPredictionIntelligenceIndex,
  loadPredictionIntelligenceLeague,
  verifyCorePiSessionCompatibility,
} from '../../utils/predictionIntelligenceLoader';
import { groupSs3gLeaguesCanonically } from '../../utils/statisticalIntelligencePresentation';
import {
  clampRailLeaguesRatio,
  clampRailWidth,
} from '../../utils/statisticalIntelligencePreferences';
import {
  SiHorizontalResizeHandle,
} from '../statisticalIntelligence/SiResizableWorkspace';
import { CtsoFilterRail } from './CtsoFilterRail';
import { TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { getMatchScheduleDetails } from '../../utils/matchSchedule';
import { CtsoForceBalancePanel } from './CtsoForceBalancePanel';
import { CtsoFamilyIntelligencePanel } from './CtsoFamilyIntelligencePanel';
import { CtsoKnowledgeLedgerView } from './CtsoKnowledgeLedgerView';
import { CtsoSelectionsView } from './CtsoSelectionsView';
import { CtsoFiltersBar } from './CtsoFiltersBar';
import '../predictionIntelligence/piTheme.css';
import '../statisticalIntelligence/siTheme.css';

function formatMatchTime(identity, coreMatch) {
  const schedule = getMatchScheduleDetails(
    coreMatch || {
      Match_Date: identity?.match_date,
      kickoff_utc: identity?.kickoff_utc,
    }
  );
  return schedule?.time || identity?.match_date || '';
}

export function CtsoIntelligenceView({
  index,
  coreSession,
  ss3gIndex = null,
  coreMatches = [],
  initialNavigation = null,
  onConsumeInitialNavigation = null,
  onNavigateToCoreMatch = null,
  onOpenInSie = null,
  onOpenSuperSignalsCatalog = null,
}) {
  // Fail-closed validation of index against Core session (+ optional SS-3G diagnostic_id)
  const validation = useMemo(() => {
    try {
      const validIndex = validateCtsoIndex(index, coreSession, ss3gIndex);
      return { ok: true, index: validIndex, error: null };
    } catch (err) {
      return { ok: false, index: null, error: err?.message || String(err) };
    }
  }, [index, coreSession?.runId, coreSession?.sessionId, coreSession?.sourceMatrixSha256, coreSession?.sourceBatchSha256, ss3gIndex?.diagnostic_id]);

  // Session-scoped persistent store (survives unmount/remount on same RUN/generation/source identity)
  const sessionStore = useMemo(
    () => (validation.ok ? getOrCreateCtsoSessionStore(validation.index) : null),
    [
      validation.ok,
      validation.index?.generation_id,
      validation.index?.binding?.run_id,
      validation.index?.binding?.matrix_sha256,
      validation.index?.binding?.batch_sha256,
      validation.index?.binding?.diagnostic_id,
    ]
  );

  const client = sessionStore?.client || null;

  const leagueEntries = useMemo(
    () => (validation.ok ? getCtsoLeagueEntries(validation.index) : []),
    [validation.ok, validation.index]
  );

  const globalCoverage = useMemo(
    () => (validation.ok ? summarizeCtsoIndexCoverage(validation.index) : null),
    [validation.ok, validation.index]
  );

  const coreByMatchId = useMemo(() => {
    const map = new Map();
    for (const m of coreMatches || []) {
      if (m?.Match_ID) map.set(m.Match_ID, m);
    }
    return map;
  }, [coreMatches]);

  const savedUi = sessionStore?.uiState || {};
  const [lens, setLens] = useState(savedUi.lens || 'selections'); // 'selections' | 'matches' | 'knowledge'
  const [stanceScope, setStanceScope] = useState(savedUi.stanceScope || 'retained');
  const [selectedLeaguePath, setSelectedLeaguePath] = useState(savedUi.selectedLeaguePath || '');
  const [selectedMatchId, setSelectedMatchId] = useState(savedUi.selectedMatchId || '');
  const [activeFamily, setActiveFamily] = useState(savedUi.activeFamily || 'SHOTS');
  const [highlightedFindingId, setHighlightedFindingId] = useState(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showProvenance, setShowProvenance] = useState(false);
  const [filters, setFilters] = useState(savedUi.filters || CTSO_INITIAL_FILTERS);
  const [railWidth, setRailWidth] = useState(() => clampRailWidth(savedUi.railWidth || 296, typeof window !== 'undefined' ? window.innerWidth : 1440));
  const [railLeaguesRatio, setRailLeaguesRatio] = useState(() => clampRailLeaguesRatio(savedUi.railLeaguesRatio || 0.34));
  const [railOpen, setRailOpen] = useState(savedUi.railOpen !== undefined ? Boolean(savedUi.railOpen) : true);
  const [railDensity, setRailDensity] = useState(savedUi.railDensity === 'compact' ? 'compact' : 'analytical');
  const [railMatchSearch, setRailMatchSearch] = useState(savedUi.railMatchSearch || '');
  const [viewportWidth, setViewportWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1440);
  const railRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setViewportWidth(window.innerWidth || 1440);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [loadedLeagues, setLoadedLeagues] = useState(() => ({ ...(sessionStore?.indexedLeagues || {}) }));
  const [loadingPaths, setLoadingPaths] = useState({});
  const [leagueErrors, setLeagueErrors] = useState(() => ({ ...(sessionStore?.leagueErrors || {}) }));
  const activeClientRef = useRef(client);
  activeClientRef.current = client;
  const activeStoreRef = useRef(sessionStore);
  activeStoreRef.current = sessionStore;
  const prevStoreKeyRef = useRef(sessionStore?.key || null);

  // Persist UI state back into the session store so leaving/returning restores exact workspace
  useEffect(() => {
    const store = activeStoreRef.current;
    if (!store) return;
    store.uiState = {
      lens,
      stanceScope,
      selectedLeaguePath,
      selectedMatchId,
      activeFamily,
      filters,
      railWidth,
      railLeaguesRatio,
      railOpen,
      railDensity,
      railMatchSearch,
    };
  }, [lens, stanceScope, selectedLeaguePath, selectedMatchId, activeFamily, filters, railWidth, railLeaguesRatio, railOpen, railDensity, railMatchSearch]);

  const ensureLeagueLoaded = useCallback(async (relPath) => {
    const store = activeStoreRef.current;
    if (!relPath || !activeClientRef.current || !store) return null;
    if (store.indexedLeagues[relPath]) {
      setLoadedLeagues(prev => (prev[relPath] ? prev : { ...prev, [relPath]: store.indexedLeagues[relPath] }));
      return store.indexedLeagues[relPath];
    }
    setLoadingPaths(prev => ({ ...prev, [relPath]: true }));
    setLeagueErrors(prev => {
      if (!prev[relPath]) return prev;
      const next = { ...prev };
      delete next[relPath];
      return next;
    });
    delete store.leagueErrors[relPath];
    const currentClient = activeClientRef.current;
    try {
      const doc = await currentClient.loadLeague(relPath);
      if (activeClientRef.current !== currentClient) return null;
      const indexed = indexCtsoLeagueDocument(doc, relPath);
      store.indexedLeagues[relPath] = indexed;
      setLoadedLeagues(prev => ({ ...prev, [relPath]: indexed }));
      return indexed;
    } catch (err) {
      if (activeClientRef.current === currentClient) {
        const msg = err?.message || String(err);
        store.leagueErrors[relPath] = msg;
        setLeagueErrors(prev => ({ ...prev, [relPath]: msg }));
      }
      return null;
    } finally {
      if (activeClientRef.current === currentClient) {
        setLoadingPaths(prev => {
          const next = { ...prev };
          delete next[relPath];
          return next;
        });
      }
    }
  }, []);

  // Only reset when sessionStore.key ACTUALLY changes (new RUN / generation / matrix / batch)
  useEffect(() => {
    const nextKey = sessionStore?.key || null;
    if (prevStoreKeyRef.current === nextKey) return;
    prevStoreKeyRef.current = nextKey;
    setLoadedLeagues({ ...(sessionStore?.indexedLeagues || {}) });
    setLoadingPaths({});
    setLeagueErrors({ ...(sessionStore?.leagueErrors || {}) });
    setFiCacheByMatchId({ ...(sessionStore?.fiCacheByMatchId || {}) });
    setPiIndexState(sessionStore?.piIndexState || { status: 'IDLE', index: null, reason: null });
    setPiLeaguesByName({ ...(sessionStore?.piLeaguesByName || {}) });
    piRunKeyRef.current =
      sessionStore?.piIndexState?.status === 'READY' || sessionStore?.piIndexState?.status === 'INCOMPATIBLE'
        ? sessionStore.runId
        : null;
    setSelectedLeaguePath(sessionStore?.uiState?.selectedLeaguePath || '');
    setSelectedMatchId(sessionStore?.uiState?.selectedMatchId || '');
    setActiveFamily(sessionStore?.uiState?.activeFamily || 'SHOTS');
    setLens(sessionStore?.uiState?.lens || 'selections');
    setStanceScope(sessionStore?.uiState?.stanceScope || 'retained');
    setFilters(sessionStore?.uiState?.filters || CTSO_INITIAL_FILTERS);
    setRailOpen(sessionStore?.uiState?.railOpen !== undefined ? Boolean(sessionStore.uiState.railOpen) : true);
    setRailDensity(sessionStore?.uiState?.railDensity === 'compact' ? 'compact' : 'analytical');
    setRailMatchSearch(sessionStore?.uiState?.railMatchSearch || '');
    setHighlightedFindingId(null);
  }, [sessionStore]);

  // Initial selective load: only ONE league (from deep-link or first league in index)
  useEffect(() => {
    if (!validation.ok || leagueEntries.length === 0) return;

    if (initialNavigation?.matchId) {
      const targetPath =
        resolveCtsoLeaguePath(validation.index, initialNavigation.leaguePath || initialNavigation.league) ||
        leagueEntries[0].path;
      setLens('matches');
      setSelectedLeaguePath(targetPath);
      setSelectedMatchId(initialNavigation.matchId);
      setMobileDetailOpen(true);
      ensureLeagueLoaded(targetPath);
      onConsumeInitialNavigation?.(initialNavigation);
      return;
    }

    if (!selectedLeaguePath) {
      const firstPath = leagueEntries[0].path;
      setSelectedLeaguePath(firstPath);
      ensureLeagueLoaded(firstPath);
    }
  }, [validation.ok, leagueEntries, initialNavigation, selectedLeaguePath, ensureLeagueLoaded, onConsumeInitialNavigation]);

  const handleSelectLeague = useCallback((relPath) => {
    setSelectedLeaguePath(relPath);
    setSelectedMatchId('');
    setHighlightedFindingId(null);
    ensureLeagueLoaded(relPath);
  }, [ensureLeagueLoaded]);

  const handleLoadRemainingLeagues = useCallback(async () => {
    if (!client) return;
    const unloaded = leagueEntries.filter(e => !loadedLeagues[e.path]).map(e => e.path);
    if (unloaded.length === 0) return;
    const nextLoading = {};
    for (const p of unloaded) nextLoading[p] = true;
    setLoadingPaths(prev => ({ ...prev, ...nextLoading }));
    const { loaded, errors } = await client.loadMany(unloaded);
    if (activeClientRef.current !== client) return;
    const store = activeStoreRef.current;
    const nextIndexed = {};
    for (const [p, doc] of Object.entries(loaded)) {
      const indexed = indexCtsoLeagueDocument(doc, p);
      nextIndexed[p] = indexed;
      if (store) store.indexedLeagues[p] = indexed;
    }
    setLoadedLeagues(prev => ({ ...prev, ...nextIndexed }));
    if (Object.keys(errors).length > 0) {
      if (store) Object.assign(store.leagueErrors, errors);
      setLeagueErrors(prev => ({ ...prev, ...errors }));
    }
    setLoadingPaths(prev => {
      const copy = { ...prev };
      for (const p of unloaded) delete copy[p];
      return copy;
    });
  }, [client, leagueEntries, loadedLeagues]);

  const activeLeague = loadedLeagues[selectedLeaguePath] || null;
  const activeLeagueLoading = Boolean(loadingPaths[selectedLeaguePath]);
  const activeLeagueError = leagueErrors[selectedLeaguePath] || null;

  const activeMatchFilters = useMemo(() => sanitizeFiltersForLens(filters, 'matches'), [filters]);
  const activeSelectionFilters = useMemo(() => sanitizeFiltersForLens(filters, 'selections'), [filters]);
  const activeKnowledgeFilters = useMemo(() => sanitizeFiltersForLens(filters, 'knowledge'), [filters]);

  const filteredMatches = useMemo(
    () => filterCtsoMatches(activeLeague?.matchesList || [], activeMatchFilters),
    [activeLeague, activeMatchFilters]
  );

  const matchReasonsById = useMemo(() => {
    const map = new Map();
    for (const m of filteredMatches) {
      map.set(m.matchId, getMatchFilterReasons(m, activeMatchFilters));
    }
    return map;
  }, [filteredMatches, activeMatchFilters]);

  // Auto-select first matching match in loaded league (never stuck on a filtered-out match)
  useEffect(() => {
    if (!activeLeague) return;
    if (selectedMatchId && filteredMatches.some(m => m.matchId === selectedMatchId)) return;
    if (filteredMatches.length > 0) {
      setSelectedMatchId(filteredMatches[0].matchId);
    } else if (activeLeague.matchesList.length > 0 && !hasAnyActiveFilter(activeMatchFilters, 'matches')) {
      setSelectedMatchId(activeLeague.matchesList[0].matchId);
    }
  }, [activeLeague, selectedMatchId, filteredMatches, activeMatchFilters]);

  const selectedMatch = activeLeague?.matchesById.get(selectedMatchId) || null;
  const selectedMatchReasons = selectedMatch ? (matchReasonsById.get(selectedMatch.matchId) || null) : null;

  // Auto-switch activeFamily to matching family when a detail filter is active in Par Rencontres
  useEffect(() => {
    if (lens !== 'matches' || !selectedMatch) return;
    if (selectedMatchReasons?.isFiltered && selectedMatchReasons.primaryFamily) {
      if (activeFamily !== selectedMatchReasons.primaryFamily) {
        setActiveFamily(selectedMatchReasons.primaryFamily);
      }
      return;
    }
    if (highlightedFindingId) return;
    if ((selectedMatch.expertisedByFamily?.[activeFamily] || []).length > 0) return;
    const firstWithExp = CTSO_FAMILIES.find(
      f => (selectedMatch.expertisedByFamily?.[f] || []).length > 0
    );
    if (firstWithExp) setActiveFamily(firstWithExp);
  }, [lens, selectedMatch?.matchId, selectedMatchReasons?.isFiltered, selectedMatchReasons?.primaryFamily]);

  const joinResult = useMemo(
    () => (selectedMatch ? joinCtsoMatchWithCore(selectedMatch.raw, coreByMatchId) : null),
    [selectedMatch, coreByMatchId]
  );

  // Chargement sélectif à la demande de Football Intelligence (persisté dans sessionStore)
  const [fiCacheByMatchId, setFiCacheByMatchId] = useState(() => ({ ...(sessionStore?.fiCacheByMatchId || {}) }));
  useEffect(() => {
    if (lens !== 'matches' || !selectedMatch || !validation.ok) return;
    const matchId = selectedMatch.matchId;
    const store = activeStoreRef.current;
    if (store?.fiCacheByMatchId[matchId]) {
      setFiCacheByMatchId(prev => (prev[matchId] ? prev : { ...prev, [matchId]: store.fiCacheByMatchId[matchId] }));
      return;
    }
    if (fiCacheByMatchId[matchId]) return;
    let cancelled = false;
    const webMatch = joinResult?.coreMatch || {
      Match_ID: matchId,
      League: selectedMatch.league,
      Match_Date: selectedMatch.identity?.match_date,
      Matchup: selectedMatch.identity?.fixture,
    };
    loadFootballIntelligenceForMatch(webMatch).then(res => {
      if (cancelled) return;
      const declaredRun = res?.dataset?.metadata?.run_id;
      const expectedRun = validation.index.binding.run_id;
      const entry = declaredRun && declaredRun !== expectedRun
        ? {
            available: false,
            matched: false,
            status: 'RUN_ID_MISMATCH',
            reason: `FI run_id incompatible (${declaredRun})`,
          }
        : res;
      if (store) store.fiCacheByMatchId[matchId] = entry;
      setFiCacheByMatchId(prev => ({ ...prev, [matchId]: entry }));
    }).catch(err => {
      if (cancelled) return;
      const entry = { available: false, matched: false, status: 'ERROR', reason: err?.message || 'Erreur FI' };
      if (store) store.fiCacheByMatchId[matchId] = entry;
      setFiCacheByMatchId(prev => ({ ...prev, [matchId]: entry }));
    });
    return () => { cancelled = true; };
  }, [lens, selectedMatch?.matchId, validation.ok, validation.index?.binding?.run_id]);

  // Chargement sélectif à la demande de Prediction Intelligence (persisté dans sessionStore)
  const [piIndexState, setPiIndexState] = useState(
    () => sessionStore?.piIndexState || { status: 'IDLE', index: null, reason: null }
  );
  const [piLeaguesByName, setPiLeaguesByName] = useState(
    () => ({ ...(sessionStore?.piLeaguesByName || {}) })
  );
  const piRunKeyRef = useRef(
    sessionStore?.piIndexState?.status === 'READY' || sessionStore?.piIndexState?.status === 'INCOMPATIBLE'
      ? sessionStore.runId
      : null
  );

  useEffect(() => {
    if (lens !== 'matches' || !validation.ok) return;
    const expectedRun = validation.index.binding.run_id;
    const store = activeStoreRef.current;
    if (piRunKeyRef.current === expectedRun) return;
    if (store?.piIndexState?.status === 'READY' || store?.piIndexState?.status === 'INCOMPATIBLE') {
      piRunKeyRef.current = expectedRun;
      setPiIndexState(store.piIndexState);
      return;
    }
    piRunKeyRef.current = expectedRun;
    let cancelled = false;
    const loadingState = { status: 'LOADING', index: null, reason: null };
    if (store) store.piIndexState = loadingState;
    setPiIndexState(loadingState);
    loadPredictionIntelligenceIndex()
      .then(piIdx => {
        if (cancelled) return;
        let nextState;
        if (piIdx.run_id !== expectedRun) {
          nextState = { status: 'INCOMPATIBLE', index: null, reason: 'RUN_ID_MISMATCH' };
        } else if (coreSession && verifyCorePiSessionCompatibility(coreSession, piIdx).status === 'MISMATCH') {
          nextState = { status: 'INCOMPATIBLE', index: null, reason: verifyCorePiSessionCompatibility(coreSession, piIdx).code || 'SESSION_MISMATCH' };
        } else {
          nextState = { status: 'READY', index: piIdx, reason: null };
        }
        if (store) store.piIndexState = nextState;
        setPiIndexState(nextState);
      })
      .catch(err => {
        if (cancelled) return;
        piRunKeyRef.current = null;
        const errState = { status: 'ERROR', index: null, reason: err?.message || 'PI indisponible' };
        if (store) store.piIndexState = errState;
        setPiIndexState(errState);
      });
    return () => { cancelled = true; };
  }, [lens, validation.ok, validation.index?.binding?.run_id, coreSession]);

  useEffect(() => {
    if (lens !== 'matches' || !selectedMatch || piIndexState.status !== 'READY' || !piIndexState.index) return;
    const lg = selectedMatch.league;
    const store = activeStoreRef.current;
    if (store?.piLeaguesByName[lg]) {
      setPiLeaguesByName(prev => (prev[lg] ? prev : { ...prev, [lg]: store.piLeaguesByName[lg] }));
      return;
    }
    if (piLeaguesByName[lg]) return;
    let cancelled = false;
    loadPredictionIntelligenceLeague(piIndexState.index, lg)
      .then(leagueDoc => {
        if (cancelled) return;
        const byMatch = {};
        for (const m of leagueDoc.matches || []) {
          if (m?.match_id) byMatch[m.match_id] = m;
        }
        if (store) store.piLeaguesByName[lg] = byMatch;
        setPiLeaguesByName(prev => ({ ...prev, [lg]: byMatch }));
      })
      .catch(() => {
        if (cancelled) return;
        if (store) store.piLeaguesByName[lg] = {};
        setPiLeaguesByName(prev => ({ ...prev, [lg]: {} }));
      });
    return () => { cancelled = true; };
  }, [lens, selectedMatch?.league, piIndexState.status, piIndexState.index, piLeaguesByName]);

  const activeFiResult = selectedMatch ? (fiCacheByMatchId[selectedMatch.matchId] || null) : null;
  const activeCoreSupplemental = useMemo(
    () => (selectedMatch ? extractCoreSupplementalContext(joinResult?.coreMatch || null, selectedMatch) : null),
    [selectedMatch, joinResult?.coreMatch]
  );
  const activePiContext = useMemo(() => {
    if (!selectedMatch || piIndexState.status !== 'READY' || !piIndexState.index) return null;
    const piMatch = piLeaguesByName[selectedMatch.league]?.[selectedMatch.matchId] || null;
    return extractPiMatchRankingContext(piMatch, piIndexState.index, validation.index?.binding?.run_id, selectedMatch);
  }, [selectedMatch, piIndexState, piLeaguesByName, validation.index?.binding?.run_id]);

  // All loaded leagues combined for Knowledge & Selections lenses
  const loadedLeagueValues = useMemo(() => Object.values(loadedLeagues), [loadedLeagues]);
  const loadedLeagueNames = useMemo(() => loadedLeagueValues.map(l => l.league), [loadedLeagueValues]);
  const loadedMatchesCount = useMemo(
    () => loadedLeagueValues.reduce((acc, l) => acc + (l.matchesList?.length || 0), 0),
    [loadedLeagueValues]
  );
  const unloadedLeagueEntries = useMemo(
    () => leagueEntries.filter(e => !loadedLeagues[e.path]),
    [leagueEntries, loadedLeagues]
  );
  const remainingBytes = useMemo(
    () => unloadedLeagueEntries.reduce((acc, e) => acc + (e.bytes || 0), 0),
    [unloadedLeagueEntries]
  );

  const allLoadedKnowledgeRows = useMemo(
    () => loadedLeagueValues.flatMap(l => l.knowledgeRows),
    [loadedLeagueValues]
  );

  const knowledgeRows = useMemo(
    () => filterCtsoKnowledgeRows(allLoadedKnowledgeRows, activeKnowledgeFilters),
    [allLoadedKnowledgeRows, activeKnowledgeFilters]
  );

  const allSelectionRows = useMemo(
    () => loadedLeagueValues.flatMap(l => l.selectionRows || []),
    [loadedLeagueValues]
  );

  const selectionCounts = useMemo(() => {
    const baseFiltered = filterCtsoSelectionRows(allSelectionRows, activeSelectionFilters, null);
    let retained = 0;
    let alternative = 0;
    let abstention = 0;
    for (const r of baseFiltered) {
      if (r.stance === 'retained') retained += 1;
      else if (r.stance === 'alternative') alternative += 1;
      else abstention += 1;
    }
    return { retained, alternative, abstention, all: baseFiltered.length };
  }, [allSelectionRows, activeSelectionFilters]);

  const visibleSelectionRows = useMemo(
    () => filterCtsoSelectionRows(allSelectionRows, activeSelectionFilters, stanceScope),
    [allSelectionRows, activeSelectionFilters, stanceScope]
  );

  const handleOpenMatchFromSelection = useCallback((row) => {
    setSelectedLeaguePath(row.leaguePath);
    setSelectedMatchId(row.matchId);
    if (row.family) setActiveFamily(row.family);
    setHighlightedFindingId(row.findingId || null);
    setLens('matches');
    setMobileDetailOpen(true);
    setTimeout(() => {
      if (row.expressionId) {
        const domId = `ctso-expr-${row.expressionId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
        document.getElementById(domId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  }, []);

  const currentLensFilters = lens === 'selections' ? activeSelectionFilters : lens === 'matches' ? activeMatchFilters : activeKnowledgeFilters;
  const activeAdvancedCount = useMemo(() => countActiveAdvancedFilters(filters, lens), [filters, lens]);
  const activeFilterTags = useMemo(() => describeActiveFilters(filters, lens), [filters, lens]);
  const hasAnnotationFilter =
    filters.phenomenon !== 'ALL' || filters.qualification !== 'ALL' || filters.relation !== 'ALL';

  const handleSelectKnowledgeRow = useCallback((row) => {
    setSelectedLeaguePath(row.leaguePath);
    setSelectedMatchId(row.matchId);
    if (row.family) setActiveFamily(row.family);
    setHighlightedFindingId(row.findingId);
    setLens('matches');
    setMobileDetailOpen(true);
    setTimeout(() => {
      if (row.expressionId) {
        const domId = `ctso-expr-${row.expressionId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
        document.getElementById(domId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  }, []);

  if (!validation.ok) {
    return (
      <div className="max-w-3xl mx-auto mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300 space-y-2">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle size={16} />
          <span>CTSO Intelligence indisponible (contrôle de session)</span>
        </div>
        <p className="text-xs font-mono leading-relaxed">{validation.error}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Le bundle <code className="font-mono">public/data/titanium_v2/ctso/</code> doit correspondre exactement à la matrice et au batch actifs.
        </p>
      </div>
    );
  }

  const binding = validation.index.binding;
  const isAnyLoading = Object.keys(loadingPaths).length > 0;
  const loadedLeaguesCount = loadedLeagueValues.length;
  const headerCounterText =
    lens === 'selections'
      ? `${visibleSelectionRows.length} affichée${visibleSelectionRows.length > 1 ? 's' : ''} · ${selectionCounts.retained} retenue${selectionCounts.retained > 1 ? 's' : ''} sur ${loadedMatchesCount} matchs chargés (${loadedLeaguesCount}/${leagueEntries.length} ligues)`
      : lens === 'matches'
        ? `${filteredMatches.length}/${activeLeague?.matchesList.length || 0} rencontres (${activeLeague ? getLeagueDisplayName(activeLeague.league) : '—'}) · ${loadedLeaguesCount}/${leagueEntries.length} ligues chargées`
        : `${knowledgeRows.length}/${allLoadedKnowledgeRows.length} constats chargés (${loadedLeaguesCount}/${leagueEntries.length} ligues)`;

  const filtersBarElement = (
    <CtsoFiltersBar
      lens={lens}
      filters={filters}
      currentLensFilters={currentLensFilters}
      onUpdateFilters={setFilters}
      onResetAll={() => setFilters(CTSO_INITIAL_FILTERS)}
      loadedLeagueNames={loadedLeagueNames}
      loadedLeaguesCount={loadedLeaguesCount}
      filteredCount={
        lens === 'selections'
          ? visibleSelectionRows.length
          : lens === 'matches'
            ? filteredMatches.length
            : knowledgeRows.length
      }
      filteredUnitLabel={
        lens === 'selections'
          ? 'sél.'
          : lens === 'matches'
            ? 'rencontres'
            : 'constats'
      }
      showAdvancedFilters={showAdvancedFilters}
      onToggleAdvancedFilters={() => setShowAdvancedFilters(prev => !prev)}
      activeAdvancedCount={activeAdvancedCount}
    />
  );

  return (
    <div className="max-w-[1600px] mx-auto space-y-3 pb-6">
      {/* En-tête compact sur une ligne */}
      <header className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
              CTSO Intelligence
            </h2>
            <p className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
              {headerCounterText}
            </p>
          </div>

          {/* Sélecteur des vues : Sélections (défaut) · Par Rencontres · Par Connaissances */}
          <div
            className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5"
            role="tablist"
            aria-label="Vue CTSO"
          >
            <button
              type="button"
              role="tab"
              aria-selected={lens === 'selections'}
              onClick={() => setLens('selections')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                lens === 'selections'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Sélections
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lens === 'matches'}
              onClick={() => setLens('matches')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                lens === 'matches'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Par Rencontres
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lens === 'knowledge'}
              onClick={() => setLens('knowledge')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                lens === 'knowledge'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Par Connaissances
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {unloadedLeagueEntries.length > 0 && (
            <button
              type="button"
              disabled={isAnyLoading}
              onClick={handleLoadRemainingLeagues}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300 disabled:opacity-50 transition-colors"
              title="Charger les ligues restantes pour l’exploration multi-ligues"
            >
              {isAnyLoading ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
              <span>Charger tout ({unloadedLeagueEntries.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowProvenance(prev => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
              showProvenance
                ? 'border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Info size={12} />
            <span>Provenance</span>
          </button>
        </div>
      </header>

      {/* Tiroir Provenance, Diagnostics & JSON bruts techniques (replié par défaut) */}
      {showProvenance && (() => {
        const cacheMetrics = client?.getStats?.() || null;
        const totalBundleBytes = leagueEntries.reduce((acc, e) => acc + (e.bytes || 0), 0);
        const mechEntriesForDiag = selectedMatch?.familiesByCode?.[activeFamily]?.mechanisms
          ? Object.entries(selectedMatch.familiesByCode[activeFamily].mechanisms)
          : [];
        return (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 px-3.5 py-2.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
              <div><span className="text-slate-400">generation_id :</span> {validation.index.generation_id.slice(0, 16)}…</div>
              <div><span className="text-slate-400">profile :</span> {binding.profile}</div>
              <div><span className="text-slate-400">decision_effect :</span> {validation.index.decision_effect}</div>
              <div className="truncate"><span className="text-slate-400">run_id :</span> {binding.run_id}</div>
              <div><span className="text-slate-400">matrix_sha256 :</span> {binding.matrix_sha256.slice(0, 16)}…</div>
              <div><span className="text-slate-400">batch_sha256 :</span> {binding.batch_sha256 ? `${binding.batch_sha256.slice(0, 16)}…` : '—'}</div>
              <div><span className="text-slate-400">Couverture :</span> {globalCoverage?.findingsAnnotated}/{globalCoverage?.findings} constats annotés ({globalCoverage?.findingsUnannotated} non annotés)</div>
              <div><span className="text-slate-400">Taille bundle :</span> {formatBytesCompact(totalBundleBytes)} (restant : {formatBytesCompact(remainingBytes)})</div>
              {cacheMetrics && (
                <div><span className="text-slate-400">Cache session :</span> {loadedLeaguesCount} ligue(s) · {cacheMetrics.networkRequests} req. réseau · {cacheMetrics.cacheHits} hit(s)</div>
              )}
              <div><span className="text-slate-400">Temporalité :</span> PRE_KICKOFF_PIT_UNVERIFIED · PIT_UNVERIFIED</div>
              <div><span className="text-slate-400">Période :</span> PERIOD_UNVERIFIED</div>
            </div>

            {lens === 'matches' && mechEntriesForDiag.length > 0 && (
              <details className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <summary className="cursor-pointer text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">
                  Diagnostic technique — Blocs JSON bruts ({selectedMatch?.displayFixture} · {CTSO_FAMILY_LABELS[activeFamily]} · {mechEntriesForDiag.length})
                </summary>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {mechEntriesForDiag.map(([key, val]) => (
                    <details
                      key={key}
                      className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2.5 py-1.5 text-[10.5px]"
                    >
                      <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">{key}</summary>
                      <pre className="mt-1.5 max-h-44 overflow-auto text-[10px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap break-all">
                        {JSON.stringify(val?.value ?? val, null, 2)}
                      </pre>
                    </details>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })()}

      {/* Barre de filtres CTSO — pleine largeur de l'espace de travail pour Sélections et Par Connaissances
          (dans Par Rencontres, elle est positionnée exclusivement dans la colonne principale pour ne jamais
          consommer l'espace vertical du Filter Rail ni le recouvrir) */}
      {lens !== 'matches' && filtersBarElement}

      {/* Corps selon la vue active */}
      {lens === 'selections' ? (
        <CtsoSelectionsView
          rows={visibleSelectionRows}
          totalCounts={selectionCounts}
          stanceScope={stanceScope}
          onChangeStanceScope={setStanceScope}
          leagueEntries={leagueEntries}
          loadedLeagues={loadedLeagues}
          loadingPaths={loadingPaths}
          coreByMatchId={coreByMatchId}
          onToggleLeague={ensureLeagueLoaded}
          onOpenMatch={handleOpenMatchFromSelection}
          onNavigateToCoreMatch={onNavigateToCoreMatch}
        />
      ) : lens === 'knowledge' ? (
        <CtsoKnowledgeLedgerView
          rows={knowledgeRows}
          allLoadedRows={allLoadedKnowledgeRows}
          filters={filters}
          onUpdateFilters={setFilters}
          loadedLeagueNames={loadedLeagueValues.map(l => l.league)}
          unloadedLeagueEntries={unloadedLeagueEntries}
          hasAnnotationFilter={hasAnnotationFilter}
          onSelectRow={handleSelectKnowledgeRow}
          onLoadLeague={ensureLeagueLoaded}
        />
      ) : (
        <div
          className="pi-terminal si-lab"
          style={{ minHeight: 'auto', padding: 0, background: 'transparent' }}
        >
          <div
            className="si-workspace-grid"
            data-rail-open={railOpen ? 'true' : 'false'}
            style={{ '--si-rail-width': `${clampRailWidth(railWidth, viewportWidth)}px` }}
          >
            {/* Filter Rail officiel Statistical Intelligence adapté à CTSO */}
            {railOpen && (
              <CtsoFilterRail
                railRef={railRef}
                leagueEntries={leagueEntries}
                loadedLeagues={loadedLeagues}
                loadingPaths={loadingPaths}
                selectedLeaguePath={selectedLeaguePath}
                onSelectLeague={handleSelectLeague}
                activeLeagueLabel={activeLeague ? getLeagueDisplayName(activeLeague.league) : '—'}
                matches={filteredMatches}
                coreByMatchId={coreByMatchId}
                matchReasonsById={matchReasonsById}
                selectedMatchId={selectedMatchId}
                onSelectMatch={(m) => {
                  setSelectedMatchId(m.matchId);
                  setHighlightedFindingId(null);
                  setMobileDetailOpen(true);
                }}
                activeLeagueLoading={activeLeagueLoading}
                activeLeagueError={activeLeagueError}
                onRetryLeague={() => ensureLeagueLoaded(selectedLeaguePath)}
                activeFilterTags={activeFilterTags}
                onResetMainFilters={() => setFilters(CTSO_INITIAL_FILTERS)}
                railMatchSearch={railMatchSearch}
                onChangeRailMatchSearch={setRailMatchSearch}
                railDensity={railDensity}
                onToggleRailDensity={() => setRailDensity(d => (d === 'analytical' ? 'compact' : 'analytical'))}
                railLeaguesRatio={railLeaguesRatio}
                onChangeRailLeaguesRatio={setRailLeaguesRatio}
                onResetRailLeaguesRatio={() => setRailLeaguesRatio(0.34)}
                onCloseRail={() => setRailOpen(false)}
                className={mobileDetailOpen ? 'max-[1199px]:!hidden' : 'order-2 min-[1200px]:order-none'}
              />
            )}

            {/* Poignée horizontale SI (redimensionnement largeur du rail, desktop >= 1200px) */}
            {railOpen && (
              <div className="hidden min-[1200px]:flex items-stretch justify-center h-[calc(100vh-86px)] sticky top-2">
                <SiHorizontalResizeHandle
                  railWidth={clampRailWidth(railWidth, viewportWidth)}
                  viewportWidth={viewportWidth}
                  onChangeWidth={setRailWidth}
                  onResetWidth={() => setRailWidth(296)}
                />
              </div>
            )}

            {/* Canevas principal (barre de filtres dans son propre espace de travail + 3 niveaux progressifs) */}
            <div className="si-main-col min-w-0 space-y-3 order-1 min-[1200px]:order-none">
              {filtersBarElement}

              <div className={mobileDetailOpen ? 'space-y-3' : 'max-[1199px]:hidden space-y-3'}>
                <button
                  type="button"
                  onClick={() => setMobileDetailOpen(false)}
                  className="min-[1200px]:hidden inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-400"
                >
                  <ChevronLeft size={14} />
                  <span>Rencontres</span>
                </button>

              {activeLeagueLoading && !selectedMatch ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 size={15} className="animate-spin text-sky-500" />
                  <span>Chargement sélectif de la ligue…</span>
                </div>
              ) : !selectedMatch ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  {!railOpen && (
                    <button
                      type="button"
                      onClick={() => setRailOpen(true)}
                      className="hidden min-[1200px]:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:border-sky-500/50"
                      data-testid="ctso-open-rail"
                    >
                      <PanelLeftOpen size={13} />
                      <span>Afficher le rail</span>
                    </button>
                  )}
                  <div>Sélectionnez une rencontre pour explorer ses rapports de force et son intelligence statistique CTSO.</div>
                </div>
              ) : (
                <>
                  {/* En-tête rencontre compact + ponts discrets + réouverture rail */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      {!railOpen && (
                        <button
                          type="button"
                          onClick={() => setRailOpen(true)}
                          className="hidden min-[1200px]:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                          title="Afficher le rail de navigation ligues / rencontres"
                          aria-label="Afficher le rail de navigation"
                          data-testid="ctso-open-rail"
                        >
                          <PanelLeftOpen size={13} />
                          <span>Rail</span>
                        </button>
                      )}
                      <div className="flex items-center gap-2 min-w-0">
                      <TeamLogo teamName={selectedMatch.identity?.teams?.HOME} league={selectedMatch.league} size="w-7 h-7" />
                      <span
                        className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate"
                        title={selectedMatch.identity?.teams?.HOME}
                      >
                        {selectedMatch.displayTeams?.HOME || selectedMatch.identity?.teams?.HOME}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">vs</span>
                      <span
                        className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate"
                        title={selectedMatch.identity?.teams?.AWAY}
                      >
                        {selectedMatch.displayTeams?.AWAY || selectedMatch.identity?.teams?.AWAY}
                      </span>
                      <TeamLogo teamName={selectedMatch.identity?.teams?.AWAY} league={selectedMatch.league} size="w-7 h-7" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                      <span>{getLeagueDisplayName(selectedMatch.league)}</span>
                      <span>·</span>
                      <span>{formatMatchTime(selectedMatch.identity, joinResult?.coreMatch)}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                        selectedMatch.selectionStatus === 'PRIORITY'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}>
                        {selectedMatch.selectionStatus}
                      </span>
                      {selectedMatch.nativeH2hCoherence?.badge && (
                        <span className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 text-[10px]">
                          {selectedMatch.nativeH2hCoherence.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {joinResult?.status === 'CONTRADICTORY_IDENTITY' && (
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-mono border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                        title={joinResult.reason}
                      >
                        Jointure Core incohérente
                      </span>
                    )}
                    {onNavigateToCoreMatch && joinResult?.coreMatch && (
                      <button
                        type="button"
                        onClick={() => onNavigateToCoreMatch(joinResult.coreMatch)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                      >
                        <ExternalLink size={11} />
                        <span>Singles</span>
                      </button>
                    )}
                    {onOpenInSie && joinResult?.coreMatch && (
                      <button
                        type="button"
                        onClick={() => onOpenInSie(joinResult.coreMatch)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                      >
                        <ExternalLink size={11} />
                        <span>Stat. Intel</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Repère de justification du filtre actif */}
                {selectedMatchReasons?.isFiltered && selectedMatchReasons.primaryReasonLabel && (
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/[0.08] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-sky-800 dark:text-sky-200 font-medium">
                      Correspondance filtre : <strong className="font-mono">{selectedMatchReasons.primaryReasonLabel}</strong>
                      {selectedMatchReasons.matchingFindings.length > 1 && (
                        <span className="ml-1.5 font-mono text-[10px] opacity-80">
                          (+{selectedMatchReasons.matchingFindings.length - 1} autre{selectedMatchReasons.matchingFindings.length > 2 ? 's' : ''})
                        </span>
                      )}
                    </span>
                    {selectedMatchReasons.primaryFindingId && (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedMatchReasons.primaryFamily) setActiveFamily(selectedMatchReasons.primaryFamily);
                          setHighlightedFindingId(selectedMatchReasons.primaryFindingId);
                        }}
                        className="text-sky-700 dark:text-sky-300 font-semibold hover:underline"
                      >
                        Cibler le constat
                      </button>
                    )}
                  </div>
                )}

                {/* Niveau 1 — Rapports de force + Elo/FI + Tactique + Ancres + Rang PI Total */}
                <CtsoForceBalancePanel
                  matchEntry={selectedMatch}
                  fiMatchResult={activeFiResult}
                  coreMatch={joinResult?.coreMatch || null}
                  piMatchContext={activePiContext}
                  piStatus={piIndexState}
                  activeFamily={activeFamily}
                  onSelectFamily={(fam) => {
                    setActiveFamily(fam);
                    setHighlightedFindingId(null);
                  }}
                  highlightedFindingId={highlightedFindingId}
                />

                {/* Niveau 2 & 3 — Familles, Expressions, Series, Catalogue L0, Mécanismes */}
                <CtsoFamilyIntelligencePanel
                  matchEntry={selectedMatch}
                  activeFamily={activeFamily}
                  onSelectFamily={(fam) => {
                    setActiveFamily(fam);
                    setHighlightedFindingId(null);
                  }}
                  filters={activeMatchFilters}
                  allExpressions={activeLeague?.expressions}
                  receipts={activeLeague?.receipts}
                  references={activeLeague?.references}
                  highlightedFindingId={highlightedFindingId}
                  leagueAnchor={activeCoreSupplemental?.leagueAnchors?.[activeFamily] ?? null}
                  onOpenSuperSignalsCatalog={
                    onOpenSuperSignalsCatalog && joinResult?.coreMatch
                      ? (signalId) => onOpenSuperSignalsCatalog(joinResult.coreMatch, signalId, 'match')
                      : null
                  }
                />
              </>
            )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
