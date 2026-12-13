import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Brain,
  ChevronDown,
  ChevronRight,
  Clock,
  Info,
  Database,
  Radio
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  INITIAL_PI_FILTERS,
  STATISTICAL_MARKET_FAMILIES,
  loadPredictionIntelligenceIndex,
  loadPredictionIntelligenceSummary,
  loadPredictionIntelligenceLeague,
  getPublicationIdentity,
  normalizePredictionIntelligenceIndex,
  normalizePredictionIntelligenceSummary,
  verifyCorePiSessionCompatibility,
  resolveLeagueEntry,
  detectAnalyticalSource,
  classifyMatchTemporalStatus,
  filterMatchesByTemporalMode,
  computeTemporalCounts,
  flattenLeaguePredictions,
  filterPredictionItems
} from '../../utils/predictionIntelligenceLoader';
import {
  groupPredictionsForComparison,
  parseMatchupTeams
} from '../../utils/predictionIntelligencePresentation';
import { PredictionSummaryView } from './PredictionSummaryView';
import { PredictionSelectorsBar } from './PredictionSelectorsBar';
import {
  PredictionFiltersBar,
  PredictionMobileSecondaryFilters,
  usePredictionFilterOptions
} from './PredictionFiltersBar';
import { PredictionAdvancedFiltersDrawer } from './PredictionAdvancedFiltersDrawer';
import { PredictionComparisonTable } from './PredictionComparisonTable';
import { PredictionInspectorDrawer } from './PredictionInspectorDrawer';
import { MatchIntelligenceHeader } from './MatchIntelligenceHeader';
import { MatchTotalLinePolicyPanel } from './MatchTotalLinePolicyPanel';
import {
  resolvePredictionTargetInLeague,
  isDirectTargetValidForContext,
  buildMatchTotalLinePolicyModel
} from '../../utils/predictionIntelligencePostInference';
import {
  loadConsolidatedArtifact
} from '../../utils/predictionIntelligenceConsolidatedLoader';
import {
  indexSealedReviews,
  indexCatalogueB,
  indexCatalogueC,
  indexDiscoveries,
  resolvePredictionExpertContext,
  resolveMatchTotalExpertOverlay
} from '../../utils/predictionIntelligenceExpertModels';
import { ExpertCampaignView } from './ExpertCampaignView';
import { ExpertReviewDrawer } from './ExpertReviewDrawer';
import { TicketIntelligenceView } from './TicketIntelligenceView';
import { PortfolioIntelligenceView } from './PortfolioIntelligenceView';
import './piTheme.css';
import {
  PiDomainCard,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

const PAGE_SIZE = 40;

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

export function PredictionIntelligenceView({
  coreSession = null,
  onNavigateToCoreTickets = null
} = {}) {
  const [activeSubView, setActiveSubView] = useState('summary'); // 'summary' | 'explore' | 'expert' | 'tickets' | 'portfolio'
  const [showProvenancePanel, setShowProvenancePanel] = useState(false);

  const [indexPayload, setIndexPayload] = useState(null);
  const [summaryPayload, setSummaryPayload] = useState(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [initialError, setInitialError] = useState(null);

  const [selectedSlug, setSelectedSlug] = useState('');
  const [leaguePayload, setLeaguePayload] = useState(null);
  const [loadingLeague, setLoadingLeague] = useState(false);
  const [leagueError, setLeagueError] = useState(null);

  const [artifactsState, setArtifactsState] = useState({});
  const [reviewedMatchTarget, setReviewedMatchTarget] = useState(null);

  const [filters, setFilters] = useState(INITIAL_PI_FILTERS);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [showLeagueContext, setShowLeagueContext] = useState(false);
  const [showMatchContext, setShowMatchContext] = useState(false);
  const [showLinePolicy, setShowLinePolicy] = useState(false);
  const [focusedLineFamily, setFocusedLineFamily] = useState(null);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [focusedPredictionKey, setFocusedPredictionKey] = useState(null);

  const [inspectedPredictionKey, setInspectedPredictionKey] = useState(null);
  const [inspectedDirectTarget, setInspectedDirectTarget] = useState(null); // { item, inFiltered, inDisplayed }
  const [targetResolutionNotice, setTargetResolutionNotice] = useState(null);
  const [inspectedExtractItem, setInspectedExtractItem] = useState(null);

  const [nowMs, setNowMs] = useState(() => Date.now());

  const indexReqIdRef = useRef(0);
  const leagueReqIdRef = useRef(0);
  const leagueAbortRef = useRef(null);
  const artifactAbortsRef = useRef({});
  const artifactReqIdsRef = useRef({});
  const activePubRef = useRef({ runId: null, publicationId: null });
  const loadedLeagueMetaRef = useRef({ slug: null, runId: null, publicationId: null });

  const coreSessionKey = coreSession
    ? `${coreSession.sessionId || coreSession.runId || ''}::${coreSession.sourceMatrix || ''}::${coreSession.sourceMatrixSha256 || ''}::${coreSession.attemptId || ''}`
    : 'standalone';

  // Actualisation dynamique de l'horloge pour le filtrage temporel tant que la page reste ouverte
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Chargement initial strictement limité à index.json et run_summary.json
  useEffect(() => {
    const reqId = ++indexReqIdRef.current;
    const controller = new AbortController();

    // Invalide toute requête ou donnée ligue en cours lors d'un changement de session Core
    if (leagueAbortRef.current) {
      leagueAbortRef.current.abort();
      leagueAbortRef.current = null;
    }
    for (const ctrl of Object.values(artifactAbortsRef.current)) {
      ctrl?.abort?.();
    }
    artifactAbortsRef.current = {};
    artifactReqIdsRef.current = {};
    setArtifactsState({});
    setReviewedMatchTarget(null);
    leagueReqIdRef.current += 1;
    loadedLeagueMetaRef.current = { slug: null, runId: null, publicationId: null };
    setLeaguePayload(null);
    setLeagueError(null);
    setLoadingLeague(false);
    setShowMatchContext(false);
    setShowLinePolicy(false);
    setFocusedLineFamily(null);
    setFocusedPredictionKey(null);
    setInspectedPredictionKey(null);
    setInspectedDirectTarget(null);
    setTargetResolutionNotice(null);
    setInspectedExtractItem(null);

    async function init() {
      setLoadingInitial(true);
      setInitialError(null);
      try {
        const idx = await loadPredictionIntelligenceIndex({
          signal: controller.signal,
          sessionKey: coreSessionKey
        });
        if (indexReqIdRef.current !== reqId) return;

        const idxId = getPublicationIdentity(idx);
        activePubRef.current = { runId: idxId.runId, publicationId: idxId.publicationId };
        setIndexPayload(idx);

        const sum = await loadPredictionIntelligenceSummary(idx, { signal: controller.signal });
        const sumId = getPublicationIdentity(sum);
        if (
          indexReqIdRef.current !== reqId ||
          activePubRef.current.runId !== sumId.runId ||
          activePubRef.current.publicationId !== sumId.publicationId
        ) {
          return;
        }
        setSummaryPayload(sum);

        if (idx.leagues?.length > 0) {
          setSelectedSlug((prev) => (prev && idx.leagues.some((l) => l.slug === prev) ? prev : idx.leagues[0].slug));
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (indexReqIdRef.current === reqId) {
          setInitialError(err?.message || 'Impossible de charger Prediction Intelligence.');
        }
      } finally {
        if (indexReqIdRef.current === reqId) {
          setLoadingInitial(false);
        }
      }
    }

    init();
    return () => {
      controller.abort();
    };
  }, [coreSessionKey]);

  const normalizedIndex = useMemo(
    () => normalizePredictionIntelligenceIndex(indexPayload),
    [indexPayload]
  );

  const normalizedSummary = useMemo(
    () => normalizePredictionIntelligenceSummary(summaryPayload, indexPayload),
    [summaryPayload, indexPayload]
  );

  const coreCompatibility = useMemo(() => {
    if (!coreSession || !normalizedIndex) return null;
    return verifyCorePiSessionCompatibility(coreSession, normalizedIndex, normalizedSummary);
  }, [coreSession, normalizedIndex, normalizedSummary]);

  const isCoreBlocked =
    Boolean(coreCompatibility) &&
    (coreCompatibility.status === 'MISMATCH' || coreCompatibility.status === 'PENDING');

  const isConsolidated = Boolean(normalizedIndex?.isConsolidated);

  // Chargeur paresseux sécurisé (fail-closed + anti-race) pour les 8 artefacts consolidés Lot 3
  const loadArtifact = useCallback(
    async (artifactKey, { forceReload = false } = {}) => {
      if (!indexPayload || !isConsolidated || isCoreBlocked) return null;
      const existing = artifactsState[artifactKey];
      if (!forceReload && (existing?.loading || existing?.data || existing?.error)) {
        return existing?.data || null;
      }

      if (artifactAbortsRef.current[artifactKey]) {
        artifactAbortsRef.current[artifactKey].abort();
      }
      const controller = new AbortController();
      artifactAbortsRef.current[artifactKey] = controller;
      const reqId = (artifactReqIdsRef.current[artifactKey] || 0) + 1;
      artifactReqIdsRef.current[artifactKey] = reqId;

      const expectedRunId = activePubRef.current.runId;
      const expectedPubId = activePubRef.current.publicationId;

      setArtifactsState((prev) => ({
        ...prev,
        [artifactKey]: {
          loading: true,
          error: null,
          data: forceReload ? null : prev[artifactKey]?.data || null,
          integrity: forceReload ? null : prev[artifactKey]?.integrity || null
        }
      }));

      try {
        const res = await loadConsolidatedArtifact(indexPayload, artifactKey, {
          signal: controller.signal,
          forceReload
        });
        if (
          artifactReqIdsRef.current[artifactKey] !== reqId ||
          activePubRef.current.runId !== expectedRunId ||
          activePubRef.current.publicationId !== expectedPubId
        ) {
          return null;
        }
        setArtifactsState((prev) => ({
          ...prev,
          [artifactKey]: {
            loading: false,
            error: null,
            data: res.data,
            integrity: res.integrity
          }
        }));
        return res.data;
      } catch (err) {
        if (err?.name === 'AbortError') return null;
        if (artifactReqIdsRef.current[artifactKey] === reqId) {
          setArtifactsState((prev) => ({
            ...prev,
            [artifactKey]: {
              loading: false,
              error: err?.message || `Impossible de charger ${artifactKey}.`,
              data: null,
              integrity: err?.details || null
            }
          }));
        }
        return null;
      }
    },
    [indexPayload, isConsolidated, isCoreBlocked, artifactsState]
  );

  // Bloque et annule les artefacts Lot 3 en cas de divergence Core ↔ PI ou contrat historique
  useEffect(() => {
    if (isCoreBlocked || !isConsolidated) {
      for (const ctrl of Object.values(artifactAbortsRef.current)) {
        ctrl?.abort?.();
      }
      artifactAbortsRef.current = {};
      setArtifactsState({});
      setReviewedMatchTarget(null);
      if (!isConsolidated && activeSubView !== 'summary' && activeSubView !== 'explore') {
        setActiveSubView('summary');
      }
    }
  }, [isCoreBlocked, isConsolidated, activeSubView]);

  // Chargement paresseux Palier 1 à l'ouverture des sous-vues dédiées (jamais catalogue_c)
  useEffect(() => {
    if (!indexPayload || !isConsolidated || isCoreBlocked) return;
    if (activeSubView === 'expert') {
      loadArtifact('coverage');
    } else if (activeSubView === 'tickets') {
      loadArtifact('tickets');
      loadArtifact('discoveries');
      loadArtifact('portfolio');
    } else if (activeSubView === 'portfolio') {
      loadArtifact('portfolio');
    }
  }, [activeSubView, indexPayload, isConsolidated, isCoreBlocked, loadArtifact]);

  const handleRequestExpertOverlay = useCallback(() => {
    if (!isConsolidated || isCoreBlocked) return;
    loadArtifact('sealed_reviews');
    loadArtifact('match_total_overview');
    loadArtifact('catalogue_b');
    loadArtifact('discoveries');
  }, [isConsolidated, isCoreBlocked, loadArtifact]);

  const handleOpenMatchReview = useCallback(
    (matchTarget) => {
      if (!matchTarget?.match_id || !isConsolidated || isCoreBlocked) return;
      setReviewedMatchTarget(matchTarget);
      loadArtifact('sealed_reviews');
      if (matchTarget.status === 'COMPOSED') {
        loadArtifact('match_total_overview');
      }
    },
    [isConsolidated, isCoreBlocked, loadArtifact]
  );

  const handleOpenMatchInExplorer = useCallback(
    (leagueSlug, matchId) => {
      if (!indexPayload || !leagueSlug) return;
      const entry = resolveLeagueEntry(indexPayload, leagueSlug);
      if (!entry) return;
      if (entry.slug !== selectedSlug) {
        loadedLeagueMetaRef.current = { slug: null, runId: null, publicationId: null };
        setLeaguePayload(null);
        setLeagueError(null);
        setSelectedSlug(entry.slug);
      }
      setActiveSubView('explore');
      setShowLinePolicy(false);
      setFocusedLineFamily(null);
      setInspectedPredictionKey(null);
      setInspectedDirectTarget(null);
      setFilters({
        ...INITIAL_PI_FILTERS,
        matchId: matchId || 'ALL',
        temporalMode: 'all'
      });
    },
    [indexPayload, selectedSlug]
  );

  // Chargement paresseux d'une seule ligue uniquement lorsque l'onglet Exploration est actif
  const loadLeagueBySlug = useCallback(async (slug, idx) => {
    if (!slug || !idx) return;

    if (leagueAbortRef.current) {
      leagueAbortRef.current.abort();
    }
    const controller = new AbortController();
    leagueAbortRef.current = controller;
    const reqId = ++leagueReqIdRef.current;

    setLoadingLeague(true);
    setLeagueError(null);

    try {
      const data = await loadPredictionIntelligenceLeague(idx, slug, { signal: controller.signal });
      const dataId = getPublicationIdentity(data);
      if (
        leagueReqIdRef.current !== reqId ||
        activePubRef.current.runId !== dataId.runId ||
        activePubRef.current.publicationId !== dataId.publicationId ||
        data.league_slug !== slug
      ) {
        return;
      }
      loadedLeagueMetaRef.current = {
        slug: data.league_slug,
        runId: dataId.runId,
        publicationId: dataId.publicationId
      };
      setLeaguePayload(data);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (leagueReqIdRef.current === reqId) {
        setLeagueError(err?.message || `Erreur lors du chargement de la ligue ${slug}.`);
        loadedLeagueMetaRef.current = { slug: null, runId: null, publicationId: null };
        setLeaguePayload(null);
      }
    } finally {
      if (leagueReqIdRef.current === reqId) {
        setLoadingLeague(false);
      }
    }
  }, []);

  useEffect(() => {
    if (activeSubView !== 'explore' || isCoreBlocked) {
      if (leagueAbortRef.current) {
        leagueAbortRef.current.abort();
        leagueAbortRef.current = null;
      }
      leagueReqIdRef.current += 1;
      setLoadingLeague(false);
      if (isCoreBlocked) {
        loadedLeagueMetaRef.current = { slug: null, runId: null, publicationId: null };
        setLeaguePayload(null);
        setShowMatchContext(false);
        setShowLinePolicy(false);
        setFocusedLineFamily(null);
        setInspectedPredictionKey(null);
        setInspectedDirectTarget(null);
        setTargetResolutionNotice(null);
        setInspectedExtractItem(null);
      }
      return;
    }
    if (!indexPayload || !normalizedIndex || !selectedSlug) return;
    const loaded = loadedLeagueMetaRef.current;
    if (
      loaded.slug === selectedSlug &&
      loaded.runId === normalizedIndex.runId &&
      loaded.publicationId === normalizedIndex.publicationId
    ) {
      return;
    }
    loadLeagueBySlug(selectedSlug, indexPayload);
    return () => {
      if (leagueAbortRef.current) {
        leagueAbortRef.current.abort();
      }
    };
  }, [activeSubView, isCoreBlocked, indexPayload, normalizedIndex, selectedSlug, loadLeagueBySlug]);

  useEffect(() => {
    return () => {
      if (leagueAbortRef.current) {
        leagueAbortRef.current.abort();
      }
      for (const ctrl of Object.values(artifactAbortsRef.current)) {
        ctrl?.abort?.();
      }
    };
  }, []);

  const handleSelectLeague = (slug) => {
    if (slug === selectedSlug) return;
    setSelectedSlug(slug);
    loadedLeagueMetaRef.current = { slug: null, runId: null, publicationId: null };
    setLeaguePayload(null);
    setLeagueError(null);
    setShowLeagueContext(false);
    setFilters((prev) => ({ ...prev, matchId: 'ALL' }));
    setVisibleLimit(PAGE_SIZE);
    setShowMatchContext(false);
    setShowLinePolicy(false);
    setFocusedLineFamily(null);
    setFocusedPredictionKey(null);
    setInspectedPredictionKey(null);
    setInspectedDirectTarget(null);
    setTargetResolutionNotice(null);
  };

  const handleChangeFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setVisibleLimit(PAGE_SIZE);
    setFocusedPredictionKey(null);
    if (key === 'matchId') {
      setShowLinePolicy(false);
      setFocusedLineFamily(null);
      setTargetResolutionNotice(null);
      setInspectedDirectTarget(null);
      setInspectedPredictionKey(null);
    }
  };

  const handleBatchUpdateFilters = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setVisibleLimit(PAGE_SIZE);
    setFocusedPredictionKey(null);
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'matchId')) {
      setShowLinePolicy(false);
      setFocusedLineFamily(null);
      setTargetResolutionNotice(null);
      setInspectedDirectTarget(null);
      setInspectedPredictionKey(null);
    }
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_PI_FILTERS);
    setVisibleLimit(PAGE_SIZE);
    setShowLinePolicy(false);
    setFocusedLineFamily(null);
    setTargetResolutionNotice(null);
    setInspectedDirectTarget(null);
    setInspectedPredictionKey(null);
    setFocusedPredictionKey(null);
  };

  const handleInspectFromSummary = (item) => {
    if (!indexPayload || !item) return;
    const entry = resolveLeagueEntry(indexPayload, item.league);
    if (!entry) return;

    if (entry.slug !== selectedSlug) {
      loadedLeagueMetaRef.current = { slug: null, runId: null, publicationId: null };
      setLeaguePayload(null);
      setLeagueError(null);
    }
    setShowMatchContext(false);
    setShowLinePolicy(false);
    setFocusedLineFamily(null);
    setInspectedExtractItem(null);
    setInspectedPredictionKey(null);
    setInspectedDirectTarget(null);
    setTargetResolutionNotice(null);
    setSelectedSlug(entry.slug);
    setActiveSubView('explore');
    setVisibleLimit(PAGE_SIZE);
    setFocusedPredictionKey(item.prediction_key || null);
    setFilters({
      ...INITIAL_PI_FILTERS,
      matchId: item.match_id || 'ALL',
      temporalMode: 'all',
      marketScopeGroup: STATISTICAL_MARKET_FAMILIES.includes(item.market_family) ? 'STATISTICAL' : 'CLASSIC'
    });
  };

  const analyticalSource = useMemo(
    () => detectAnalyticalSource(null, summaryPayload),
    [summaryPayload]
  );

  const leagueMatches = useMemo(() => leaguePayload?.matches || [], [leaguePayload]);

  const temporalCounts = useMemo(
    () => computeTemporalCounts(leagueMatches, nowMs),
    [leagueMatches, nowMs]
  );

  const temporallyVisibleMatches = useMemo(
    () => filterMatchesByTemporalMode(leagueMatches, filters.temporalMode, nowMs),
    [leagueMatches, filters.temporalMode, nowMs]
  );

  const upcomingMatchesCount = temporalCounts.upcoming;

  const flattenedLeagueItems = useMemo(
    () => flattenLeaguePredictions(leaguePayload),
    [leaguePayload]
  );

  const dynamicFilterOptions = usePredictionFilterOptions(flattenedLeagueItems);

  // Réinitialise uniquement matchId si le match sélectionné devient incompatible avec la ligue ou le mode temporel
  useEffect(() => {
    if (!leaguePayload || loadingLeague || filters.matchId === 'ALL') return;
    const isStillCompatible = temporallyVisibleMatches.some((m) => m.match_id === filters.matchId);
    if (!isStillCompatible) {
      setFilters((prev) => (prev.matchId === 'ALL' ? prev : { ...prev, matchId: 'ALL' }));
      setShowMatchContext(false);
      setShowLinePolicy(false);
      setFocusedLineFamily(null);
      setFocusedPredictionKey(null);
      setInspectedPredictionKey(null);
      setInspectedDirectTarget(null);
      setTargetResolutionNotice(null);
    }
  }, [leaguePayload, loadingLeague, filters.matchId, temporallyVisibleMatches]);

  const filteredPredictions = useMemo(
    () => filterPredictionItems(flattenedLeagueItems, filters, nowMs),
    [flattenedLeagueItems, filters, nowMs]
  );

  // Compteurs filtrés/totaux par match sur la ligue chargée pour le sélecteur structuré
  const predictionCountsByMatch = useMemo(() => {
    const map = new Map();
    for (const item of flattenedLeagueItems) {
      const entry = map.get(item._matchId) || { filtered: 0, total: 0 };
      entry.total += 1;
      map.set(item._matchId, entry);
    }
    const acrossMatches =
      filters.matchId === 'ALL'
        ? filteredPredictions
        : filterPredictionItems(flattenedLeagueItems, { ...filters, matchId: 'ALL' }, nowMs);
    for (const item of acrossMatches) {
      const entry = map.get(item._matchId) || { filtered: 0, total: 0 };
      entry.filtered += 1;
      map.set(item._matchId, entry);
    }
    return map;
  }, [flattenedLeagueItems, filteredPredictions, filters, nowMs]);

  const displayedPredictions = useMemo(() => {
    if (!focusedPredictionKey) {
      return filteredPredictions.slice(0, visibleLimit);
    }
    const targetIdx = filteredPredictions.findIndex((p) => p.prediction_key === focusedPredictionKey);
    if (targetIdx <= 0) {
      return filteredPredictions.slice(0, visibleLimit);
    }
    const reordered = [
      filteredPredictions[targetIdx],
      ...filteredPredictions.slice(0, targetIdx),
      ...filteredPredictions.slice(targetIdx + 1)
    ];
    return reordered.slice(0, visibleLimit);
  }, [filteredPredictions, visibleLimit, focusedPredictionKey]);

  // Ordre exact d'affichage pour navigation clavier ← / → cohérente dans l'Inspecteur
  const orderedDisplayedItems = useMemo(() => {
    const groups = groupPredictionsForComparison(displayedPredictions);
    return groups.flatMap((g) => g.sections.flatMap((s) => s.items));
  }, [displayedPredictions]);

  const inspectedIndex = useMemo(() => {
    if (!inspectedPredictionKey) return -1;
    return orderedDisplayedItems.findIndex((p) => p.prediction_key === inspectedPredictionKey);
  }, [orderedDisplayedItems, inspectedPredictionKey]);

  const validDirectTarget = isDirectTargetValidForContext(inspectedDirectTarget, {
    activeRunId: normalizedIndex?.runId ?? activePubRef.current.runId,
    activePublicationId: normalizedIndex?.publicationId ?? activePubRef.current.publicationId,
    activeLeagueSlug: selectedSlug,
    activeMatchId: filters.matchId,
    inspectedPredictionKey,
    leagueLoaded: Boolean(leaguePayload)
  })
    ? inspectedDirectTarget
    : null;

  const inspectedExplorerItem =
    inspectedIndex >= 0
      ? orderedDisplayedItems[inspectedIndex]
      : validDirectTarget
        ? validDirectTarget.item
        : null;

  const targetOutOfScopeNote = useMemo(() => {
    if (!inspectedExplorerItem || inspectedIndex >= 0 || !validDirectTarget) return null;
    const inFilteredNow = filteredPredictions.some(
      (p) =>
        p.prediction_key === validDirectTarget.item.prediction_key &&
        (p._matchId || p.match_id || '') === (validDirectTarget.item._matchId || validDirectTarget.item.match_id || '')
    );
    if (!inFilteredNow) {
      return 'Cible inspectée hors des filtres courants (vos filtres actifs ont été conservés intacts).';
    }
    return 'Cible inspectée au-delà de la pagination affichée (vos filtres actifs ont été conservés intacts).';
  }, [inspectedExplorerItem, inspectedIndex, validDirectTarget, filteredPredictions]);

  const handleJumpToPrediction = useCallback(
    (matchId, predictionKey) => {
      const resolution = resolvePredictionTargetInLeague({
        allLeagueItems: flattenedLeagueItems,
        filteredItems: filteredPredictions,
        displayedItems: orderedDisplayedItems,
        matchId,
        predictionKey
      });
      if (resolution.status !== 'FOUND') {
        setTargetResolutionNotice(resolution.reason || 'Cible de prédiction introuvable ou ambiguë.');
        return;
      }
      setTargetResolutionNotice(null);
      setInspectedPredictionKey(resolution.item.prediction_key);
      setInspectedDirectTarget(
        resolution.inDisplayed
          ? null
          : {
              item: resolution.item,
              inFiltered: resolution.inFiltered,
              inDisplayed: resolution.inDisplayed,
              runId: normalizedIndex?.runId ?? activePubRef.current.runId,
              publicationId: normalizedIndex?.publicationId ?? activePubRef.current.publicationId,
              leagueSlug: selectedSlug
            }
      );
    },
    [flattenedLeagueItems, filteredPredictions, orderedDisplayedItems, normalizedIndex, selectedSlug]
  );

  const selectedMatchObj = useMemo(() => {
    if (filters.matchId === 'ALL') return null;
    return leagueMatches.find((m) => m.match_id === filters.matchId) || null;
  }, [leagueMatches, filters.matchId]);

  const selectedMatchHasLinePolicy = useMemo(
    () => Boolean(selectedMatchObj && buildMatchTotalLinePolicyModel(selectedMatchObj).available),
    [selectedMatchObj]
  );

  const selectedMatchTeams = useMemo(
    () => (selectedMatchObj ? parseMatchupTeams(selectedMatchObj.matchup) : null),
    [selectedMatchObj]
  );

  // Indexation O(1) à la demande des artefacts Lot 3 chargés
  const sealedReviewsIndex = useMemo(
    () => (artifactsState.sealed_reviews?.data ? indexSealedReviews(artifactsState.sealed_reviews.data) : null),
    [artifactsState.sealed_reviews?.data]
  );

  const catalogueBIndex = useMemo(
    () => (artifactsState.catalogue_b?.data ? indexCatalogueB(artifactsState.catalogue_b.data) : null),
    [artifactsState.catalogue_b?.data]
  );

  const catalogueCIndex = useMemo(
    () => (artifactsState.catalogue_c?.data ? indexCatalogueC(artifactsState.catalogue_c.data) : null),
    [artifactsState.catalogue_c?.data]
  );

  const discoveriesIndex = useMemo(
    () => (artifactsState.discoveries?.data ? indexDiscoveries(artifactsState.discoveries.data) : null),
    [artifactsState.discoveries?.data]
  );

  const matchOverlaysByMatchId = useMemo(
    () => (isConsolidated ? leaguePayload?.pi_campaign_overlay_by_match_id || null : null),
    [isConsolidated, leaguePayload]
  );

  const selectedMatchCampaignOverlay = useMemo(() => {
    if (!selectedMatchObj || !matchOverlaysByMatchId) return null;
    return matchOverlaysByMatchId[selectedMatchObj.match_id] || null;
  }, [selectedMatchObj, matchOverlaysByMatchId]);

  const expertOverlayLoaded = Boolean(artifactsState.sealed_reviews?.data);
  const expertOverlayLoading = Boolean(
    artifactsState.sealed_reviews?.loading || artifactsState.match_total_overview?.loading
  );

  const selectedMatchTotalExpertOverlay = useMemo(() => {
    if (!selectedMatchObj || !isConsolidated) return null;
    if (!artifactsState.match_total_overview?.data && !sealedReviewsIndex) return null;
    return resolveMatchTotalExpertOverlay(selectedMatchObj.match_id, {
      mtoDoc: artifactsState.match_total_overview?.data || null,
      sealedReviewsIndex
    });
  }, [selectedMatchObj, isConsolidated, artifactsState.match_total_overview?.data, sealedReviewsIndex]);

  const inspectedExpertContext = useMemo(() => {
    if (!isConsolidated || !inspectedExplorerItem) return null;
    const matchId = inspectedExplorerItem._matchId || inspectedExplorerItem.match_id || null;
    return resolvePredictionExpertContext(inspectedExplorerItem, {
      matchOverlay: matchId ? matchOverlaysByMatchId?.[matchId] || null : null,
      sealedReviewsIndex,
      catalogueBIndex,
      discoveriesIndex,
      catalogueCIndex
    });
  }, [
    isConsolidated,
    inspectedExplorerItem,
    matchOverlaysByMatchId,
    sealedReviewsIndex,
    catalogueBIndex,
    discoveriesIndex,
    catalogueCIndex
  ]);

  if (loadingInitial || coreCompatibility?.status === 'PENDING') {
    return (
      <div className="pi-terminal w-full max-w-[1680px] mx-auto">
        <div className="pi-panel flex flex-col items-center justify-center py-16 gap-3 text-[var(--pi-text-muted)]">
          <div className="w-6 h-6 border-2 border-[var(--pi-tab-active)] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-mono uppercase tracking-widest">Chargement Prediction Intelligence...</span>
        </div>
      </div>
    );
  }

  if (initialError) {
    return (
      <div className="pi-terminal w-full max-w-[1680px] mx-auto">
        <div className="p-4 border border-rose-500/35 bg-rose-500/10 rounded-xl text-rose-700 dark:text-rose-300 text-sm flex flex-col gap-2">
          <span className="font-bold uppercase tracking-wider text-xs">Erreur Prediction Intelligence</span>
          <span>{initialError}</span>
        </div>
      </div>
    );
  }

  if (coreCompatibility?.status === 'MISMATCH') {
    return (
      <div className="pi-terminal w-full max-w-[1680px] mx-auto">
        <div className="p-4 border border-rose-500/35 bg-rose-500/10 rounded-xl text-rose-700 dark:text-rose-300 text-sm flex flex-col gap-2">
          <span className="font-bold uppercase tracking-wider text-xs">
            Incompatibilité Core ↔ Prediction Intelligence ({coreCompatibility.code})
          </span>
          <ul className="list-disc pl-5 text-xs space-y-1">
            {coreCompatibility.reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
          <div className="text-[11px] font-mono opacity-80 pt-1 border-t border-rose-500/20">
            Affichage bloqué (fail-closed) : aucune ligue Prediction Intelligence n&apos;est chargée tant que les identités RUN / matrice / tentative ne concordent pas.
          </div>
        </div>
      </div>
    );
  }

  const binding = normalizedSummary?.postInferenceBinding || normalizedIndex?.postInferenceBinding || {};
  const selectedMatchTemporal = selectedMatchObj ? classifyMatchTemporalStatus(selectedMatchObj, nowMs) : null;
  const hasLeagueProfile = Boolean(leaguePayload?.league_profile_and_mechanisms);

  const navTabs = [
    { id: 'summary', label: 'Synthèse', shortLabel: 'Synthèse', count: null },
    {
      id: 'explore',
      label: 'Explorateur',
      shortLabel: 'Explor.',
      count: normalizedIndex?.leagues?.length ?? null
    },
    ...(isConsolidated
      ? [
          {
            id: 'expert',
            label: 'Campagne Experte',
            shortLabel: 'Expert',
            count: `${normalizedIndex?.counts?.expert_sealed ?? 0}/${normalizedIndex?.counts?.in_campaign_scope ?? 0}`
          },
          {
            id: 'tickets',
            label: 'Tickets A/B/C',
            shortLabel: 'Tickets',
            count: `${normalizedIndex?.counts?.unique_bc_tickets ?? 0} B/C`
          },
          {
            id: 'portfolio',
            label: 'Portefeuille',
            shortLabel: 'Portef.',
            count: null
          }
        ]
      : [])
  ];

  const decisionAuthorityLabel = indexPayload?.decision_authority || normalizedIndex?.decisionAuthority || 'NONE';

  return (
    <div className="pi-terminal w-full max-w-[1680px] mx-auto flex flex-col gap-3 pb-8">
      {/* Niveau 0 : Barre supérieure interne PI compacte (Obsidian & Cobalt Quant V2) */}
      <header className="pi-shell px-3 py-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Identité & Compteurs RUN (sans compression ni chevauchement sur mobile et desktop) */}
          <div className="order-1 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 w-full sm:w-auto min-w-0">
            <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0 border"
                  style={{
                    backgroundColor: 'var(--pi-dom-pi-wash)',
                    borderColor: 'var(--pi-tab-active)',
                    color: 'var(--pi-tab-active)'
                  }}
                  aria-hidden="true"
                >
                  <Brain size={15} />
                </span>
                <h1 className="text-sm font-extrabold tracking-tight text-[var(--pi-text-primary)] whitespace-nowrap">
                  Prediction Intelligence
                </h1>
              </div>

              {/* Bouton Audit compact sur mobile uniquement (< sm) */}
              <div className="sm:hidden shrink-0">
                <PiTechnicalButton
                  expanded={showProvenancePanel}
                  onClick={() => setShowProvenancePanel((prev) => !prev)}
                  aria-label="Afficher ou masquer la provenance et les limites"
                  className="px-2 py-1"
                >
                  <span>Audit</span>
                </PiTechnicalButton>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
              <span className="text-[11px] font-mono text-[var(--pi-text-muted)] whitespace-nowrap">
                <strong className="text-[var(--pi-text-primary)]">{normalizedIndex?.matchCount ?? 0}</strong> matchs ·{' '}
                <strong className="text-[var(--pi-text-primary)]">{normalizedIndex?.leagues?.length ?? 0}</strong> ligues
              </span>

              {/* Badge d'autorité complet sur mobile (< sm) sans collision */}
              <div className="sm:hidden shrink-0">
                <PiWarningBadge
                  title={`${analyticalSource.label} · Soutien qualitatif non calibré (Autorité : ${decisionAuthorityLabel})`}
                >
                  <span>Autorité : {decisionAuthorityLabel}</span>
                </PiWarningBadge>
              </div>
            </div>
          </div>

          {/* Gouvernance compacte & contrôle technique Niveau 4 sur >= sm */}
          <div className="order-2 2xl:order-3 hidden sm:flex items-center gap-2 shrink-0">
            <PiWarningBadge
              title="Soutien analytique qualitatif non calibré : ne modifie jamais les probabilités pré-match natives ni les décisions opérationnelles."
            >
              <span>Autorité : {decisionAuthorityLabel}</span>
            </PiWarningBadge>
            <PiTechnicalButton
              expanded={showProvenancePanel}
              onClick={() => setShowProvenancePanel((prev) => !prev)}
            >
              <span>Provenance &amp; Audit</span>
            </PiTechnicalButton>
          </div>

          {/* Navigation 5 sous-vues : ligne dédiée jusqu'à xl (1280/1440px), inline sur 2xl (1920px), grille 5 col. sur mobile */}
          <div className="order-3 2xl:order-2 w-full 2xl:w-auto min-w-0">
            <nav
              role="tablist"
              aria-label="Sous-vues Prediction Intelligence"
              className={`pi-tab-list w-full sm:w-fit ${
                isConsolidated ? 'grid grid-cols-5 sm:inline-flex' : 'grid grid-cols-2 sm:inline-flex'
              } items-center gap-0.5`}
            >
              {navTabs.map((tab) => (
                <PiTabButton
                  key={tab.id}
                  active={activeSubView === tab.id}
                  count={tab.count}
                  shortLabel={tab.shortLabel}
                  className="px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs"
                  onClick={() => {
                    setActiveSubView(tab.id);
                    if (tab.id !== 'explore') {
                      setInspectedPredictionKey(null);
                      setInspectedDirectTarget(null);
                      setTargetResolutionNotice(null);
                    }
                    if (tab.id !== 'summary') {
                      setInspectedExtractItem(null);
                    }
                  }}
                >
                  {tab.label}
                </PiTabButton>
              ))}
            </nav>
          </div>
        </div>

        {/* Mention permanente compacte : origine déterministe + non-recalcul (préservée sans surcharge) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--pi-text-muted)] pt-1.5 border-t border-[var(--pi-border-subtle)]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Database size={12} style={{ color: 'var(--pi-dom-pi)' }} className="shrink-0" />
            <span className="truncate">
              <strong className="text-[var(--pi-text-secondary)]">{analyticalSource.label}</strong>
              {' · '}Soutien qualitatif non calibré (Autorité : {decisionAuthorityLabel})
            </span>
          </span>
          <span className="hidden md:inline text-[11px] text-[var(--pi-text-muted)] shrink-0">
            Probabilités pré-match natives conservées · Aucun recalcul client.
          </span>
        </div>

        {/* Niveau 4 : Panneau centralisé Provenance, Intégrité & Limites scientifiques */}
        {showProvenancePanel && (
          <PiDomainCard
            domain="audit"
            title="Provenance technique, intégrité & limites scientifiques (Niveau 4)"
            headerRight={
              coreCompatibility ? (
                <span className="text-[10.5px] font-mono font-bold text-[var(--pi-text-secondary)]">
                  Core ↔ PI : {coreCompatibility.status}
                </span>
              ) : null
            }
            className="mt-0.5 overflow-hidden"
          >
            <div className="p-3 flex flex-col gap-2.5 text-xs">
              <PiWell className="p-2.5 grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[11px] text-[var(--pi-text-muted)] break-all">
                <div><strong className="text-[var(--pi-text-primary)]">schema_version:</strong> {normalizedIndex?.schemaVersion || 'N/A'}</div>
                <div><strong className="text-[var(--pi-text-primary)]">run_id:</strong> {normalizedIndex?.runId || 'N/A'}</div>
                {normalizedIndex?.isConsolidated ? (
                  <>
                    <div><strong className="text-[var(--pi-text-primary)]">consolidation_id:</strong> {normalizedIndex.consolidationId}</div>
                    <div><strong className="text-[var(--pi-text-primary)]">source_analysis_id:</strong> {normalizedIndex.sourceAnalysisId}</div>
                  </>
                ) : (
                  <div><strong className="text-[var(--pi-text-primary)]">analysis_id:</strong> {normalizedIndex?.analysisId || 'N/A'}</div>
                )}
                <div><strong className="text-[var(--pi-text-primary)]">classification:</strong> {normalizedIndex?.classification} (authority: {normalizedIndex?.decisionAuthority})</div>
                <div>
                  <strong className="text-[var(--pi-text-primary)]">attempt_id:</strong> {normalizedIndex?.attemptId || binding.attempt_id || 'N/A'}
                  {binding.validated_pool_count !== undefined && binding.choix_finaux_count !== undefined
                    ? ` (Pool ${binding.validated_pool_count} / CF ${binding.choix_finaux_count})`
                    : ''}
                </div>
                {normalizedIndex?.matrixSha256 && (
                  <div><strong className="text-[var(--pi-text-primary)]">matrix_sha256:</strong> {normalizedIndex.matrixSha256}</div>
                )}
                {normalizedIndex?.consultationUtc && (
                  <div><strong className="text-[var(--pi-text-primary)]">consultation_utc:</strong> {normalizedIndex.consultationUtc}</div>
                )}
                {coreCompatibility && (
                  <div>
                    <strong className="text-[var(--pi-text-primary)]">Core ↔ PI:</strong>{' '}
                    {coreCompatibility.status}
                    {coreCompatibility.matrixSha256Verified
                      ? ' (SHA-256 matrice vérifié)'
                      : coreCompatibility.matrixNameMatched
                        ? ' (nom matrice concordant ; SHA-256 non vérifié)'
                        : ''}
                    {coreCompatibility.unverifiableFields.length > 0
                      ? ` · non vérifiable: ${coreCompatibility.unverifiableFields.join(', ')}`
                      : ''}
                  </div>
                )}
              </PiWell>

              {normalizedIndex?.isConsolidated && (
                <div className="text-[11px] text-[var(--pi-text-muted)]">
                  <strong className="text-[var(--pi-text-secondary)]">Note contrat consolidé :</strong> le bloc descriptif <code>league_profile_and_mechanisms</code> n&apos;est pas fourni par <code>pi_run_consolidated_league/1.0</code> (non reconstruit côté client).
                </div>
              )}

              <div className="text-[11px] text-[var(--pi-text-secondary)]">
                <strong>Disclaimer :</strong> {normalizedSummary?.disclaimer || 'N/A'}
              </div>

              {normalizedSummary?.informationalLimits?.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-muted)]">
                  {normalizedSummary.informationalLimits.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              )}
            </div>
          </PiDomainCard>
        )}
      </header>

      {/* VUE 1 : SYNTHÈSE GLOBALE */}
      {activeSubView === 'summary' && summaryPayload && (
        <>
          <PredictionSummaryView
            indexPayload={indexPayload}
            summaryPayload={summaryPayload}
            selectedPredictionKey={inspectedExtractItem?.prediction_key || null}
            onSelectExtract={(item) => setInspectedExtractItem(item)}
            onInspectInExplorer={handleInspectFromSummary}
            onGoToExplorer={() => setActiveSubView('explore')}
            onGoToExpert={isConsolidated ? () => setActiveSubView('expert') : null}
            onGoToTickets={isConsolidated ? () => setActiveSubView('tickets') : null}
            onGoToPortfolio={isConsolidated ? () => setActiveSubView('portfolio') : null}
          />

          <PredictionInspectorDrawer
            item={inspectedExtractItem}
            summaryPayload={summaryPayload}
            nowMs={nowMs}
            onClose={() => setInspectedExtractItem(null)}
            onInspectInExplorer={handleInspectFromSummary}
          />
        </>
      )}

      {/* VUE 2 : EXPLORATEUR PLEINE LARGEUR */}
      {activeSubView === 'explore' && (
        <div className="flex flex-col gap-3">
          {/* Dock sticky unifié (Ligue / Match + Filtres + Temporalité + Raccourcis) ancré dans le conteneur scrollable */}
          <div className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/95 dark:border-slate-700/80 border-b-2 border-b-emerald-500/45 dark:border-b-emerald-500/40 rounded-xl px-2.5 py-2 sm:px-3 sm:py-2 shadow-md shadow-slate-900/5 dark:shadow-black/30 flex flex-col gap-1.5">
            <div className="flex flex-col lg:flex-row lg:items-center gap-2">
              <div className="flex-1 min-w-0">
                <PredictionSelectorsBar
                  leagues={indexPayload?.leagues || []}
                  selectedSlug={selectedSlug}
                  onSelectLeague={handleSelectLeague}
                  visibleMatches={temporallyVisibleMatches}
                  allMatchesCount={leagueMatches.length}
                  selectedMatchId={filters.matchId}
                  onSelectMatch={(matchId) => handleChangeFilter('matchId', matchId)}
                  predictionCountsByMatch={predictionCountsByMatch}
                  matchOverlaysByMatchId={matchOverlaysByMatchId}
                  loadingLeague={loadingLeague}
                  leagueLoaded={Boolean(leaguePayload)}
                  nowMs={nowMs}
                />
              </div>

              {leaguePayload && (
                <div className="hidden lg:flex items-center gap-2 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-800 text-[11px]">
                  <span className="font-mono text-slate-500">
                    {leaguePayload.match_count} m. · {flattenedLeagueItems.length} préd.
                  </span>
                  {hasLeagueProfile && (
                    <button
                      type="button"
                      onClick={() => setShowLeagueContext((prev) => !prev)}
                      aria-expanded={showLeagueContext}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold border transition-colors ${
                        showLeagueContext
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:text-emerald-600 dark:hover:text-emerald-400'
                      }`}
                    >
                      {showLeagueContext ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      <span>Profil ligue</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <PredictionFiltersBar
              filters={filters}
              onChangeFilter={handleChangeFilter}
              onBatchUpdateFilters={handleBatchUpdateFilters}
              onResetFilters={handleResetFilters}
              allLeagueItems={flattenedLeagueItems}
              filteredCount={filteredPredictions.length}
              totalMatchesInLeague={leagueMatches.length}
              visibleMatchesCount={temporallyVisibleMatches.length}
              temporalCounts={temporalCounts}
              nowMs={nowMs}
              embeddedInDock
              onOpenAdvanced={() => setIsAdvancedOpen(true)}
            />
          </div>

          {/* Barre contextuelle compacte de la ligue sur < lg + panneau dépliable (hors sticky) */}
          {leaguePayload && (
            <div className={`flex flex-col gap-2 ${showLeagueContext ? '' : 'lg:hidden'}`}>
              <div className="lg:hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <LeagueLogo league={leaguePayload.league} size="xs" />
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {getLeagueDisplayName(leaguePayload.league)}
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {leaguePayload.match_count} m. · {flattenedLeagueItems.length} préd.
                  </span>
                </div>
                {hasLeagueProfile && (
                  <button
                    type="button"
                    onClick={() => setShowLeagueContext((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
                  >
                    {showLeagueContext ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span>Profil ligue</span>
                  </button>
                )}
              </div>

              {showLeagueContext && leaguePayload?.league_profile_and_mechanisms && (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-xs flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <span>Profil analytique — {getLeagueDisplayName(leaguePayload.league)}</span>
                    <button
                      type="button"
                      onClick={() => setShowLeagueContext(false)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-[11px] normal-case font-semibold"
                    >
                      Masquer
                    </button>
                  </div>
                  {leaguePayload.league_profile_and_mechanisms.historical_notes?.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                      {leaguePayload.league_profile_and_mechanisms.historical_notes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  )}
                  {leaguePayload.league_profile_and_mechanisms.series_diagnostic_coverage && (
                    <div className="font-mono text-[11px] text-slate-500">
                      Couverture Series ligue : {JSON.stringify(leaguePayload.league_profile_and_mechanisms.series_diagnostic_coverage)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Contrôles secondaires mobile (Périmètre, Familles, Raccourcis, Chips) */}
          <PredictionMobileSecondaryFilters
            filters={filters}
            onChangeFilter={handleChangeFilter}
            onBatchUpdateFilters={handleBatchUpdateFilters}
            onResetFilters={handleResetFilters}
          />

          {/* Bannières dynamiques selon le mode temporel actif */}
          {!loadingLeague && leaguePayload && filters.temporalMode === 'upcoming' && upcomingMatchesCount === 0 && (
            <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2 text-sky-900 dark:text-sky-200">
                <Clock size={15} className="shrink-0 mt-0.5" />
                <div>
                  <strong>Aucun match à venir à l&apos;horloge actuelle</strong> pour {getLeagueDisplayName(leaguePayload.league)}. Ce RUN peut être historique ou ses coups d&apos;envoi sont déjà passés (sans présumer qu&apos;ils sont terminés).
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {temporalCounts.live > 0 && (
                  <button
                    type="button"
                    onClick={() => handleChangeFilter('temporalMode', 'live')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors"
                  >
                    Live estimé ({temporalCounts.live})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleChangeFilter('temporalMode', 'all')}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold transition-colors"
                >
                  Afficher tout le RUN ({leaguePayload.match_count} matchs)
                </button>
              </div>
            </div>
          )}

          {!loadingLeague && leaguePayload && filters.temporalMode === 'live' && temporalCounts.live === 0 && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2 text-emerald-950 dark:text-emerald-200">
                <Radio size={15} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <strong>Aucun match dans la fenêtre Live estimé (0–115 min après coup d&apos;envoi)</strong> pour {getLeagueDisplayName(leaguePayload.league)} à l&apos;horloge actuelle. Aucun flux score temps réel n&apos;est utilisé et les probabilités restent strictement pré-match.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {temporalCounts.upcoming > 0 && (
                  <button
                    type="button"
                    onClick={() => handleChangeFilter('temporalMode', 'upcoming')}
                    className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold transition-colors"
                  >
                    À venir ({temporalCounts.upcoming})
                  </button>
                )}
                {temporalCounts.past > 0 && (
                  <button
                    type="button"
                    onClick={() => handleChangeFilter('temporalMode', 'past')}
                    className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-800 text-white font-bold transition-colors"
                  >
                    Passés ({temporalCounts.past})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleChangeFilter('temporalMode', 'all')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors"
                >
                  Tout le RUN ({leaguePayload.match_count})
                </button>
              </div>
            </div>
          )}

          {!loadingLeague && leaguePayload && filters.temporalMode === 'past' && temporalCounts.past === 0 && (
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                <Clock size={15} className="shrink-0 mt-0.5" />
                <div>
                  <strong>Aucun match dont le coup d&apos;envoi est dépassé de plus de 115 min</strong> pour {getLeagueDisplayName(leaguePayload.league)} à l&apos;horloge actuelle.
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleChangeFilter('temporalMode', 'all')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:text-slate-900 text-white font-bold shrink-0 transition-colors"
              >
                Tout le RUN ({leaguePayload.match_count})
              </button>
            </div>
          )}

          {/* Notification explicite si une cible de navigation est absente ou ambiguë */}
          {targetResolutionNotice && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
              <span>{targetResolutionNotice}</span>
              <button
                type="button"
                onClick={() => setTargetResolutionNotice(null)}
                className="text-[11px] font-bold underline shrink-0"
              >
                Fermer
              </button>
            </div>
          )}

          {/* Niveau A : Intelligence globale du match sélectionné + Niveau B : Match Total Line Policy */}
          {selectedMatchObj && (
            <>
              <MatchIntelligenceHeader
                match={selectedMatchObj}
                teams={selectedMatchTeams}
                temporal={selectedMatchTemporal}
                hasLinePolicy={selectedMatchHasLinePolicy}
                showLinePolicy={showLinePolicy}
                onToggleLinePolicy={() => setShowLinePolicy((prev) => !prev)}
                focusedFamily={focusedLineFamily}
                onSelectFamily={(fam) => {
                  setFocusedLineFamily((prev) => (prev === fam ? null : fam));
                  if (selectedMatchHasLinePolicy) setShowLinePolicy(true);
                }}
                onJumpToPrediction={handleJumpToPrediction}
                showMatchContext={showMatchContext}
                onToggleMatchContext={() => setShowMatchContext((prev) => !prev)}
                campaignOverlay={selectedMatchCampaignOverlay}
                expertOverlayLoaded={expertOverlayLoaded}
                expertOverlayLoading={expertOverlayLoading}
                onRequestExpertOverlay={handleRequestExpertOverlay}
                onOpenMatchReview={(m) =>
                  handleOpenMatchReview({
                    ...m,
                    league_slug: selectedSlug
                  })
                }
                onGoToTickets={isConsolidated ? () => setActiveSubView('tickets') : null}
              />

              {showLinePolicy && selectedMatchHasLinePolicy && (
                <MatchTotalLinePolicyPanel
                  match={selectedMatchObj}
                  focusedFamily={focusedLineFamily}
                  expertOverlay={selectedMatchTotalExpertOverlay}
                  expertOverlayLoading={expertOverlayLoading}
                  canLoadExpertOverlay={
                    selectedMatchCampaignOverlay?.coverage_status === 'COMPOSED' ||
                    selectedMatchCampaignOverlay?.coverage_status === 'SEALED_NOT_COMPOSED'
                  }
                  onRequestExpertOverlay={handleRequestExpertOverlay}
                />
              )}
            </>
          )}

          {/* Tableau comparatif pleine largeur */}
          {loadingLeague ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3 text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-mono uppercase tracking-widest">Chargement de la ligue...</span>
            </div>
          ) : leagueError ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
              <span>{leagueError}</span>
              <button
                type="button"
                onClick={() => loadLeagueBySlug(selectedSlug, indexPayload)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0"
              >
                Réessayer
              </button>
            </div>
          ) : (
            <PredictionComparisonTable
              displayedItems={displayedPredictions}
              totalFilteredCount={filteredPredictions.length}
              visibleLimit={visibleLimit}
              pageSize={PAGE_SIZE}
              onShowMore={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
              onShowAll={() => setVisibleLimit(filteredPredictions.length)}
              nowMs={nowMs}
              selectedPredictionKey={inspectedPredictionKey}
              focusedPredictionKey={focusedPredictionKey}
              onSelectPrediction={(pred) => {
                setInspectedDirectTarget(null);
                setTargetResolutionNotice(null);
                setInspectedPredictionKey(pred.prediction_key);
              }}
              onFocusMatch={(matchId) => {
                handleChangeFilter('matchId', matchId);
                setShowLinePolicy(false);
                setFocusedLineFamily(null);
              }}
              singleMatchSelected={filters.matchId !== 'ALL'}
              matchOverlaysByMatchId={matchOverlaysByMatchId}
            />
          )}

          {/* Tiroir de filtres avancés (rendu hors du dock sticky pour préserver z-50) */}
          <PredictionAdvancedFiltersDrawer
            isOpen={isAdvancedOpen}
            onClose={() => setIsAdvancedOpen(false)}
            filters={filters}
            onChangeFilter={handleChangeFilter}
            onResetFilters={handleResetFilters}
            dynamicOptions={dynamicFilterOptions}
            filteredCount={filteredPredictions.length}
          />

          {/* Inspecteur en superposition (préserve position de scroll et largeur tableau) */}
          <PredictionInspectorDrawer
            item={inspectedExplorerItem}
            summaryPayload={summaryPayload}
            nowMs={nowMs}
            onClose={() => {
              setInspectedPredictionKey(null);
              setInspectedDirectTarget(null);
            }}
            onJumpToPrediction={handleJumpToPrediction}
            targetOutOfScopeNote={targetOutOfScopeNote}
            isConsolidated={isConsolidated}
            expertContext={inspectedExpertContext}
            expertOverlayLoaded={expertOverlayLoaded}
            expertOverlayLoading={expertOverlayLoading}
            onRequestExpertOverlay={handleRequestExpertOverlay}
            hasPrev={inspectedIndex > 0}
            hasNext={inspectedIndex >= 0 && inspectedIndex < orderedDisplayedItems.length - 1}
            currentIndex={inspectedIndex}
            totalCount={orderedDisplayedItems.length}
            onPrev={() => {
              if (inspectedIndex > 0) {
                setInspectedDirectTarget(null);
                setInspectedPredictionKey(orderedDisplayedItems[inspectedIndex - 1].prediction_key);
              }
            }}
            onNext={() => {
              if (inspectedIndex >= 0 && inspectedIndex < orderedDisplayedItems.length - 1) {
                setInspectedDirectTarget(null);
                setInspectedPredictionKey(orderedDisplayedItems[inspectedIndex + 1].prediction_key);
              }
            }}
          />
        </div>
      )}

      {/* VUE 3 : CAMPAGNE EXPERTE (LOT 3) */}
      {isConsolidated && activeSubView === 'expert' && (
        <ExpertCampaignView
          coverageState={artifactsState.coverage}
          campaignWarnings={normalizedSummary?.campaignWarnings || []}
          onRetryCoverage={() => loadArtifact('coverage', { forceReload: true })}
          onOpenMatchReview={handleOpenMatchReview}
          onOpenMatchInExplorer={handleOpenMatchInExplorer}
        />
      )}

      {/* VUE 4 : TICKETS A/B/C & DÉCOUVERTES (LOT 3) */}
      {isConsolidated && activeSubView === 'tickets' && (
        <TicketIntelligenceView
          ticketsState={artifactsState.tickets}
          discoveriesState={artifactsState.discoveries}
          portfolioState={artifactsState.portfolio}
          catalogueBState={artifactsState.catalogue_b}
          catalogueCState={artifactsState.catalogue_c}
          onRetryTickets={() => loadArtifact('tickets', { forceReload: true })}
          onRetryDiscoveries={() => loadArtifact('discoveries', { forceReload: true })}
          onLoadCatalogueB={() => loadArtifact('catalogue_b')}
          onLoadCatalogueC={() => loadArtifact('catalogue_c')}
          onNavigateToCoreTickets={onNavigateToCoreTickets}
        />
      )}

      {/* VUE 5 : PORTEFEUILLE CONSULTATIF (LOT 3) */}
      {isConsolidated && activeSubView === 'portfolio' && (
        <PortfolioIntelligenceView
          portfolioState={artifactsState.portfolio}
          onRetryPortfolio={() => loadArtifact('portfolio', { forceReload: true })}
        />
      )}

      {/* Tiroir d'inspection de revue experte scellée (accessible depuis Campagne & Explorateur) */}
      {isConsolidated && (
        <ExpertReviewDrawer
          targetMatch={reviewedMatchTarget}
          sealedReviewsState={artifactsState.sealed_reviews}
          mtoState={artifactsState.match_total_overview}
          sealedReviewsIndex={sealedReviewsIndex}
          onClose={() => setReviewedMatchTarget(null)}
          onOpenMatchInExplorer={handleOpenMatchInExplorer}
        />
      )}
    </div>
  );
}

export default PredictionIntelligenceView;
