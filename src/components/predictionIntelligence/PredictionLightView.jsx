import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  Eye,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Wallet
} from 'lucide-react';
import {
  buildExactEventHints,
  buildTicketIndexes,
  createLightClient,
  getLightIndexProfile,
  getLightLeaguePaths,
  isP0SealedFallback,
  validateLightIndex,
  verifyDetailedEventConsistency
} from '../../utils/piLightLoader';
import {
  buildCoverageByLeagueMap,
  parseLightRunTitle
} from '../../utils/piLightPresentation';
import {
  INITIAL_LIGHT_DISCOVERY_FILTERS,
  INITIAL_LIGHT_JUDGMENT_FILTERS,
  INITIAL_LIGHT_LEAGUE_FILTERS,
  INITIAL_PI_LIGHT_TICKET_FILTERS,
  preserveLeagueFiltersOnChange
} from '../../utils/piLightFilters';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge
} from './piPrimitives';
import {
  LightReferenceInspectorDrawer,
  LightStructuredFields
} from './PiLightShared';
import { PiLightSummaryView } from './PiLightSummaryView';
import { PiLightLeaguesView } from './PiLightLeaguesView';
import { PiLightJudgmentsView } from './PiLightJudgmentsView';
import { PiLightTicketsView } from './PiLightTicketsView';
import { PiLightPortfolioView } from './PiLightPortfolioView';
import { PiLightDiscoveriesView } from './PiLightDiscoveriesView';
import './piTheme.css';

export function PredictionLightView({ index, coreSession }) {
  const [tab, setTab] = useState('Résumé');
  const [showProvenance, setShowProvenance] = useState(false);

  // Horloge LIVE estimé (fenêtre canonique 0–115 min, rafraîchissement toutes les 30s comme PI Advanced)
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Mesure de la hauteur réelle de la barre de navigation sticky (modèle PI Advanced)
  const stickyNavRef = useRef(null);
  const [stickyNavHeight, setStickyNavHeight] = useState(46);
  useEffect(() => {
    const el = stickyNavRef.current;
    if (!el) return;
    const update = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) setStickyNavHeight(h);
    };
    update();
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      ro.observe(el);
    }
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  const stickyDockTop = `calc(${stickyNavHeight}px - var(--pi-scroll-pad-top, 16px) + 4px)`;

  // Contextes et filtres préservés à travers la navigation entre onglets
  const [leaguePath, setLeaguePath] = useState('');
  const [eventId, setEventId] = useState('');
  const [focusedTicketId, setFocusedTicketId] = useState('');

  const [leagueFilters, setLeagueFilters] = useState(INITIAL_LIGHT_LEAGUE_FILTERS);
  const [judgmentFilters, setJudgmentFilters] = useState(INITIAL_LIGHT_JUDGMENT_FILTERS);
  const [ticketFilters, setTicketFilters] = useState(INITIAL_PI_LIGHT_TICKET_FILTERS);
  const [discoveryFilters, setDiscoveryFilters] = useState(INITIAL_LIGHT_DISCOVERY_FILTERS);

  const applyFilterUpdate = useCallback((setter, updaterOrPatch) => {
    setter(prev => (typeof updaterOrPatch === 'function' ? updaterOrPatch(prev) : { ...prev, ...updaterOrPatch }));
  }, []);

  const [refStack, setRefStack] = useState([]);
  const [returnContext, setReturnContext] = useState(null);

  const [docs, setDocs] = useState({});
  const [eventIndex, setEventIndex] = useState(null);
  const [eventIndexLoading, setEventIndexLoading] = useState(false);
  const [eventIndexError, setEventIndexError] = useState('');
  const [consistencyAlerts, setConsistencyAlerts] = useState({});
  const [failure, setFailure] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingPaths, setLoadingPaths] = useState(() => new Set());
  const [failedPaths, setFailedPaths] = useState({});

  const docsRef = useRef(docs);
  docsRef.current = docs;
  const eventIndexRef = useRef(eventIndex);
  eventIndexRef.current = eventIndex;
  const tabReqIdRef = useRef(0);
  const clientEpochRef = useRef(0);

  const loadingPath = useMemo(() => {
    const first = loadingPaths.values().next();
    return first.done ? '' : first.value;
  }, [loadingPaths]);

  const client = useMemo(() => {
    try {
      validateLightIndex(index, coreSession);
      return { value: createLightClient(index) };
    } catch (e) {
      return { error: e.message };
    }
  }, [index, coreSession?.runId, coreSession?.sessionId, coreSession?.attemptId, coreSession?.sourceMatrixSha256]);

  const indexProfile = useMemo(() => getLightIndexProfile(index), [index]);
  const leagues = useMemo(() => getLightLeaguePaths(index), [index]);
  const hasLanesDocument = Boolean(index?.documents && Object.hasOwn(index.documents, 'catalogues/lanes.json'));
  const p0Fallback = useMemo(() => isP0SealedFallback(index), [index]);
  const runMeta = useMemo(() => parseLightRunTitle(index?.run_id), [index?.run_id]);

  // Réinitialisation complète en cas de changement d'index/consolidation
  useEffect(() => {
    clientEpochRef.current += 1;
    setDocs({});
    setEventIndex(null);
    setEventIndexLoading(false);
    setEventIndexError('');
    setConsistencyAlerts({});
    setFailure(null);
    setLeaguePath('');
    setEventId('');
    setFocusedTicketId('');
    setLeagueFilters(INITIAL_LIGHT_LEAGUE_FILTERS);
    setJudgmentFilters(INITIAL_LIGHT_JUDGMENT_FILTERS);
    setTicketFilters(INITIAL_PI_LIGHT_TICKET_FILTERS);
    setDiscoveryFilters(INITIAL_LIGHT_DISCOVERY_FILTERS);
    setRefStack([]);
    setReturnContext(null);
    setLoadingPaths(new Set());
    setFailedPaths({});
  }, [client]);

  // Chargement et décodage unique du catalogue compact 1.1 (jamais déclenché sur Résumé).
  // En cas d'erreur sur profil 1.1, état explicite d'indisponibilité sans fallback silencieux vers 1.0.
  const ensureEventIndexLoaded = useCallback(async () => {
    if (!client.value || indexProfile !== '1.1') return null;
    if (eventIndexRef.current) return eventIndexRef.current;
    const epoch = clientEpochRef.current;
    setEventIndexLoading(true);
    setEventIndexError('');
    try {
      const decoded = await client.value.loadEventIndex();
      if (epoch !== clientEpochRef.current) return null;
      setEventIndex(decoded);
      return decoded;
    } catch (e) {
      if (epoch !== clientEpochRef.current) return null;
      setEventIndexError(e?.message || String(e));
      return null;
    } finally {
      if (epoch === clientEpochRef.current) setEventIndexLoading(false);
    }
  }, [client, indexProfile]);

  const loadDocuments = useCallback(
    async paths => {
      if (!client.value || !paths.length) return;
      const missing = paths.filter(path => !Object.hasOwn(docsRef.current, path));
      if (!missing.length) return;
      const reqId = ++tabReqIdRef.current;
      setLoading(true);
      setFailure(null);
      try {
        const entries = await Promise.all(missing.map(async p => [p, await client.value.load(p)]));
        if (reqId !== tabReqIdRef.current) return;
        setDocs(current => ({ ...current, ...Object.fromEntries(entries) }));
      } catch (e) {
        if (reqId !== tabReqIdRef.current) return;
        setFailure(e.message);
      } finally {
        if (reqId === tabReqIdRef.current) setLoading(false);
      }
    },
    [client]
  );

  // Chargement sélectif strict par onglet :
  // - Résumé : uniquement run_summary.json + coverage.json (jamais le catalogue compact ni les ligues).
  // - Profil 1.1 : charge le catalogue compact une seule fois sur Ligues/Jugements/Découvertes ;
  //   dans Ligues, ne télécharge la ligue détaillée qu'à l'ouverture d'un événement (eventId).
  // - Profil 1.0 : conserve le chargement sélectif historique (ligue choisie + tickets.json sur Jugements).
  useEffect(() => {
    if (!client.value) return;
    if (indexProfile === '1.1' && (tab === 'Ligues' || tab === 'Jugements' || tab === 'Découvertes')) {
      ensureEventIndexLoaded();
    }
    const paths =
      tab === 'Résumé'
        ? ['run_summary.json', 'coverage.json']
        : tab === 'Ligues'
          ? indexProfile === '1.1'
            ? eventId && leaguePath
              ? [leaguePath, 'catalogues/judgments.json']
              : []
            : leaguePath
              ? [leaguePath, ...(eventId ? ['catalogues/judgments.json'] : [])]
              : []
          : ({
              Tickets: ['tickets.json'],
              Découvertes: ['discoveries.json'],
              Portefeuille: ['portfolio.json', 'tickets.json'],
              Jugements:
                indexProfile === '1.1'
                  ? ['catalogues/judgments.json', 'coverage.json']
                  : ['catalogues/judgments.json', 'coverage.json', 'tickets.json']
            }[tab] || []);
    loadDocuments(paths);
  }, [client, indexProfile, tab, leaguePath, eventId, loadDocuments, ensureEventIndexLoaded]);

  const loadDocumentsOnDemand = useCallback(
    async paths => {
      if (!client.value) return {};
      const list = [...new Set((Array.isArray(paths) ? paths : [paths]).filter(Boolean))];
      const missing = list.filter(p => !Object.hasOwn(docsRef.current, p));
      if (!missing.length) {
        return Object.fromEntries(list.map(p => [p, docsRef.current[p]]).filter(([, d]) => Boolean(d)));
      }
      const epoch = clientEpochRef.current;
      setLoadingPaths(prev => {
        const next = new Set(prev);
        missing.forEach(p => next.add(p));
        return next;
      });
      setFailedPaths(prev => {
        const next = { ...prev };
        missing.forEach(p => delete next[p]);
        return next;
      });
      try {
        const { loaded, errors } = await client.value.loadMany(missing);
        if (epoch !== clientEpochRef.current) return {};
        if (Object.keys(loaded).length > 0) {
          setDocs(current => ({ ...current, ...loaded }));
        }
        if (Object.keys(errors).length > 0) {
          setFailedPaths(prev => ({ ...prev, ...errors }));
        }
        return loaded;
      } finally {
        if (epoch === clientEpochRef.current) {
          setLoadingPaths(prev => {
            const next = new Set(prev);
            missing.forEach(p => next.delete(p));
            return next;
          });
        }
      }
    },
    [client]
  );

  const loadSingleDocOnDemand = useCallback(
    async path => {
      if (!path) return null;
      const loaded = await loadDocumentsOnDemand([path]);
      return loaded[path] || docsRef.current[path] || null;
    },
    [loadDocumentsOnDemand]
  );

  const handleLeagueLoadedFromInspector = useCallback((path, doc) => {
    setDocs(current => (Object.hasOwn(current, path) ? current : { ...current, [path]: doc }));
  }, []);

  const summary = docs['run_summary.json'];
  const coverage = docs['coverage.json'];
  const ticketData = docs['tickets.json'];
  const lanesData = docs['catalogues/lanes.json'];
  const discoveries = docs['discoveries.json'];
  const portfolio = docs['portfolio.json'];
  const judgments = docs['catalogues/judgments.json'];
  const league = docs[leaguePath];

  // Index des événements détaillés déjà chargés en mémoire + vérification de cohérence 1.1
  const { resolvedEvents, resolvedRawEvents, eventLeagueById } = useMemo(() => {
    const byId = {};
    const rawById = {};
    const leagueMap = {};
    if (eventIndex?.eventsById) {
      for (const [id, compact] of eventIndex.eventsById.entries()) {
        leagueMap[id] = compact.leaguePath;
      }
    }
    for (const path of leagues) {
      const document = docs[path];
      if (!document) continue;
      const matches = Object.fromEntries((document.matches || []).map(item => [item.match_id, item.matchup]));
      for (const [id, item] of Object.entries(document.events || {})) {
        rawById[id] = item;
        leagueMap[id] = path;
        byId[id] = { ...item, path, matchName: matches[item.identity?.match_id] };
      }
    }
    return { resolvedEvents: byId, resolvedRawEvents: rawById, eventLeagueById: leagueMap };
  }, [docs, leagues, eventIndex]);

  // Contrôle de cohérence entre l'événement détaillé chargé et le catalogue compact 1.1
  // (ne remplace jamais silencieusement les valeurs du catalogue en cas de divergence).
  useEffect(() => {
    if (!eventIndex?.eventsById || !eventId) return;
    const detailed = resolvedRawEvents[eventId];
    const compact = eventIndex.eventsById.get(eventId);
    if (!detailed || !compact) return;
    const check = verifyDetailedEventConsistency(compact, detailed, docs[compact.leaguePath] || null);
    if (!check.ok) {
      setConsistencyAlerts(prev =>
        prev[eventId] ? prev : { ...prev, [eventId]: check.mismatches }
      );
    }
  }, [eventIndex, eventId, resolvedRawEvents, docs]);

  const leagueOptions = useMemo(
    () => buildCoverageByLeagueMap(coverage, leagues, index?.documents || {}),
    [coverage, leagues, index]
  );

  const ticketIndexes = useMemo(() => buildTicketIndexes(ticketData, lanesData), [ticketData, lanesData]);

  // Index exact event_id -> { league, leaguePath, matchName, marketLabel, probability, ... }
  // construit exclusivement par jointure cryptographique exacte hub.bet_id === leg.Bet_ID.
  const eventHintsById = useMemo(
    () => buildExactEventHints(judgments, ticketIndexes, index),
    [judgments, ticketIndexes, index]
  );

  const onRef = useCallback(ref => {
    setRefStack(prev => (prev[prev.length - 1] === ref ? prev : [...prev, ref]));
  }, []);

  const currentReference = refStack[refStack.length - 1] || '';

  const handleSelectLeague = useCallback(
    path => {
      if (path === leaguePath) return;
      setLeaguePath(path);
      setEventId('');
      setLeagueFilters(prev => preserveLeagueFiltersOnChange(prev, path, leaguePath));
    },
    [leaguePath]
  );

  const openLeagueFromSummary = useCallback(
    path => {
      if (path !== leaguePath) {
        setLeaguePath(path);
        setEventId('');
        setLeagueFilters(prev => preserveLeagueFiltersOnChange(prev, path, leaguePath));
      }
      setTab('Ligues');
    },
    [leaguePath]
  );

  const openEventFromContext = useCallback(
    (path, id, sourceLabel = null) => {
      if (tab !== 'Ligues' || (leaguePath && leaguePath !== path)) {
        setReturnContext({
          tab,
          leaguePath,
          eventId,
          focusedTicketId,
          match: tab === 'Ligues' ? leagueFilters.match : '',
          label: sourceLabel || tab
        });
      }
      if (path !== leaguePath) {
        setLeaguePath(path);
        setLeagueFilters(prev => preserveLeagueFiltersOnChange(prev, path, leaguePath));
      }
      setEventId(id);
      setRefStack([]);
      setTab('Ligues');
    },
    [tab, leaguePath, eventId, focusedTicketId, leagueFilters.match]
  );

  const openTicketFromContext = useCallback(
    (ticketId, sourceLabel = null) => {
      setReturnContext({
        tab,
        leaguePath,
        eventId,
        focusedTicketId,
        match: tab === 'Ligues' ? leagueFilters.match : '',
        label: sourceLabel || tab
      });
      setFocusedTicketId(ticketId);
      setTab('Tickets');
    },
    [tab, leaguePath, eventId, focusedTicketId, leagueFilters.match]
  );

  const handleReturnToPreviousContext = useCallback(() => {
    if (!returnContext) return;
    setTab(returnContext.tab);
    setLeaguePath(returnContext.leaguePath || '');
    setEventId(returnContext.eventId || '');
    setFocusedTicketId(returnContext.focusedTicketId || '');
    if (returnContext.tab === 'Ligues' && returnContext.leaguePath === leaguePath && returnContext.match) {
      setLeagueFilters(prev => ({ ...prev, match: returnContext.match }));
    } else if (returnContext.tab === 'Ligues' && returnContext.leaguePath !== leaguePath) {
      setLeagueFilters(prev => ({
        ...preserveLeagueFiltersOnChange(prev, returnContext.leaguePath || '', leaguePath),
        match: returnContext.match || ''
      }));
    }
    setReturnContext(null);
  }, [returnContext, leaguePath]);

  const ticketLabel = useCallback(
    id => {
      const ticket = ticketIndexes.ticketsById.get(id);
      return ticket ? (ticket.legs || []).map(leg => `${leg.Match} · ${leg.Marche}`).join(' / ') : `Ticket (${id})`;
    },
    [ticketIndexes]
  );

  const betLabel = useCallback(
    id => {
      const leg = ticketIndexes.betsById.get(id);
      return leg ? `${leg.Match} · ${leg.Marche}` : `Sélection (${id})`;
    },
    [ticketIndexes]
  );

  const handleLoadTicketsAndLanes = useCallback(() => {
    if (!ticketData) loadSingleDocOnDemand('tickets.json');
    if (hasLanesDocument && !lanesData) loadSingleDocOnDemand('catalogues/lanes.json');
  }, [ticketData, hasLanesDocument, lanesData, loadSingleDocOnDemand]);

  const navTabs = useMemo(
    () => [
      { id: 'Résumé', label: 'Résumé', shortLabel: 'Résumé', icon: Sparkles, count: null },
      {
        id: 'Ligues',
        label: 'Ligues',
        shortLabel: 'Ligues',
        icon: Search,
        count: index?.counts?.event_count ?? leagues.length
      },
      {
        id: 'Jugements',
        label: 'Jugements',
        shortLabel: 'Jugem.',
        icon: Eye,
        count: judgments
          ? Object.keys(judgments.p1_comparison?.events || {}).length
          : coverage?.p1_coverage?.counts
            ? Number(coverage.p1_coverage.counts.REVIEWED || 0) + Number(coverage.p1_coverage.counts.ABSTAINED || 0)
            : null
      },
      {
        id: 'Tickets',
        label: 'Tickets',
        shortLabel: 'Tickets',
        icon: Ticket,
        count: ticketData?.items?.length ?? index?.counts?.unique_tickets ?? null
      },
      {
        id: 'Portefeuille',
        label: 'Portefeuille',
        shortLabel: 'Portef.',
        icon: Wallet,
        count: portfolio ? portfolio.selected_ticket_ids?.length ?? 0 : null
      },
      {
        id: 'Découvertes',
        label: 'Découvertes',
        shortLabel: 'Découv.',
        icon: ShieldCheck,
        count: discoveries ? Object.keys(discoveries.events || {}).length : null
      }
    ],
    [index, leagues.length, judgments, coverage, ticketData, portfolio, discoveries]
  );

  if (coreSession?.loading) {
    return (
      <div className="pi-terminal mx-auto max-w-[1520px]">
        <PiSurfacePanel className="py-16 flex flex-col items-center justify-center gap-3 text-[var(--pi-text-muted)]">
          <Loader2 size={20} className="animate-spin text-[var(--pi-tab-active)]" />
          <span className="font-mono text-xs uppercase tracking-widest">
            Vérification de la session Core TITANIUM…
          </span>
        </PiSurfacePanel>
      </div>
    );
  }

  if (client.error) {
    return (
      <div className="pi-terminal mx-auto max-w-[1520px]">
        <PiSurfacePanel className="p-5 border-rose-500/40 flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <div className="font-extrabold uppercase tracking-wider">Validation contractuelle échouée (fail-closed)</div>
            <div role="alert" className="mt-1">
              {client.error}
            </div>
          </div>
        </PiSurfacePanel>
      </div>
    );
  }

  return (
    <div className="pi-terminal mx-auto max-w-[1520px] min-w-0 overflow-x-clip flex flex-col gap-3">
      {/* En-tête harmonisé sur Prediction Intelligence Advanced */}
      <header className="pi-shell px-3.5 py-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="rounded-lg p-2 shrink-0 border"
              style={{
                backgroundColor: 'var(--pi-dom-pi-wash)',
                borderColor: 'var(--pi-dom-pi)',
                color: 'var(--pi-dom-pi)'
              }}
            >
              <Brain size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--pi-text-muted)]">
                <span>Prediction Intelligence</span>
                <span>·</span>
                <span className="text-[var(--pi-dom-pi)]">Light P3</span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold text-[var(--pi-text-primary)] truncate">
                {runMeta.title}
                {runMeta.subtitle && (
                  <span className="hidden md:inline font-mono text-xs font-normal text-[var(--pi-text-muted)] ml-2">
                    ({runMeta.subtitle})
                  </span>
                )}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {p0Fallback && <PiWarningBadge>Repli P0 scellé (P1 absent)</PiWarningBadge>}
            <PiAnalyticalBadge tone="insufficient" title="Support analytique non décisionnel">
              Support analytique
            </PiAnalyticalBadge>
            <PiTechnicalButton expanded={showProvenance} onClick={() => setShowProvenance(prev => !prev)}>
              Provenance
            </PiTechnicalButton>
          </div>
        </div>

        {showProvenance && (
          <PiDomainCard domain="audit" title="Provenance & Identité cryptographique scellée (N4)">
            <div className="p-3">
              <LightStructuredFields
                value={{
                  schema_version: index.schema_version,
                  run_id: index.run_id,
                  consolidation_id: index.consolidation_id,
                  attempt_id: index.attempt_id,
                  matrix_sha256: index.matrix_sha256,
                  p0_analysis_id: index.p0_analysis_id,
                  p1_publication_id: index.source_publications?.p1_publication_id ?? null,
                  p2_catalogue_id: index.source_publications?.p2_catalogue_id ?? null,
                  p3_generation_id: index.p3_generation_id,
                  documents_declared: Object.keys(index.documents || {}).length
                }}
                onReference={onRef}
              />
            </div>
          </PiDomainCard>
        )}
      </header>

      {/* Navigation principale persistante au scroll (modèle PI Advanced) */}
      <div ref={stickyNavRef} className="pi-sticky-nav sticky z-30 px-2 py-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 overflow-x-auto no-scrollbar">
          <nav
            role="tablist"
            aria-label="Vues Prediction Intelligence Light"
            className="pi-tab-list w-full sm:w-fit inline-flex items-center gap-0.5"
          >
            {navTabs.map(item => {
              const Icon = item.icon;
              return (
                <PiTabButton
                  key={item.id}
                  active={tab === item.id}
                  count={item.count}
                  shortLabel={item.shortLabel}
                  onClick={() => setTab(item.id)}
                  className="px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Icon size={12} className="shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                </PiTabButton>
              );
            })}
          </nav>
        </div>

        {(loading || loadingPath) && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10.5px] font-mono text-[var(--pi-text-muted)] shrink-0">
            <Loader2 size={11} className="animate-spin text-[var(--pi-tab-active)]" />
            <span>{loadingPath ? `Chargement ${loadingPath}` : 'Vérification SHA-256…'}</span>
          </div>
        )}
      </div>

      {/* Bandeau de retour contexte */}
      {returnContext && (
        <div className="pi-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs border-sky-500/40">
          <span className="text-[var(--pi-text-secondary)]">
            Contexte précédent conservé : <strong className="text-[var(--pi-text-primary)]">{returnContext.label}</strong>
          </span>
          <PiSecondaryButton onClick={handleReturnToPreviousContext} className="px-2.5 py-1 text-[11px]">
            <ArrowLeft size={12} /> Retour à {returnContext.label}
          </PiSecondaryButton>
        </div>
      )}

      {/* Alerte erreur */}
      {failure && (
        <div
          role="alert"
          className="pi-panel p-3 border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
        >
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{failure}</span>
        </div>
      )}

      {/* Alerte indisponibilité catalogue compact 1.1 (aucun fallback silencieux vers 1.0) */}
      {indexProfile === '1.1' && eventIndexError && (
        <div
          role="alert"
          className="pi-panel p-3 border-rose-500/50 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <div>
              <strong>Catalogue compact 1.1 indisponible :</strong> {eventIndexError}
            </div>
          </div>
          <PiSecondaryButton onClick={ensureEventIndexLoaded} className="px-2.5 py-1 text-[11px]">
            Réessayer
          </PiSecondaryButton>
        </div>
      )}

      {/* Alerte divergence contractuelle détectée entre catalogue compact et document détaillé */}
      {Object.keys(consistencyAlerts).length > 0 && (
        <div
          role="alert"
          className="pi-panel p-3 border-amber-500/50 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <div>
            <strong>Incohérence contractuelle détectée</strong> entre le catalogue compact et la ligue détaillée sur{' '}
            {Object.entries(consistencyAlerts)
              .map(([id, fields]) => `${id} (${fields.join(', ')})`)
              .join(' ; ')}.
          </div>
        </div>
      )}

      {/* Tiroir d'inspection récursive de référence */}
      {currentReference && (
        <LightReferenceInspectorDrawer
          client={client.value}
          resolvedRawEvents={resolvedRawEvents}
          eventLeagueById={eventLeagueById}
          compactEventsById={eventIndex?.eventsById || null}
          eventHintsById={eventHintsById}
          leaguePath={leaguePath}
          leagueOptions={leagueOptions}
          reference={currentReference}
          canGoBack={refStack.length > 1}
          onBack={() => setRefStack(prev => prev.slice(0, -1))}
          onNavigateReference={onRef}
          onLeagueLoaded={handleLeagueLoadedFromInspector}
          onClose={() => setRefStack([])}
          onOpenInLeagues={(path, id) => openEventFromContext(path, id, 'Inspecteur')}
        />
      )}

      {/* État de chargement initial de l'onglet actif */}
      {loading &&
        ((tab === 'Résumé' && (!summary || !coverage)) ||
          (tab === 'Jugements' && !judgments) ||
          (tab === 'Tickets' && !ticketData) ||
          (tab === 'Portefeuille' && !portfolio) ||
          (tab === 'Découvertes' && !discoveries)) && (
          <PiSurfacePanel className="py-12 flex flex-col items-center justify-center gap-2 text-[var(--pi-text-muted)]">
            <Loader2 size={18} className="animate-spin text-[var(--pi-tab-active)]" />
            <span className="font-mono text-xs uppercase tracking-wider">Chargement des artefacts {tab}…</span>
          </PiSurfacePanel>
        )}

      {/* VUE 1 : RÉSUMÉ */}
      {tab === 'Résumé' && summary && coverage && (
        <PiLightSummaryView
          index={index}
          summary={summary}
          coverage={coverage}
          p0Fallback={p0Fallback}
          leagueCoverageRows={leagueOptions}
          stickyDockTop={stickyDockTop}
          onReference={onRef}
          onNavigateTab={setTab}
          onOpenLeague={openLeagueFromSummary}
        />
      )}

      {/* VUE 2 : LIGUES */}
      {tab === 'Ligues' && !(indexProfile === '1.1' && eventIndexError) && (
        <PiLightLeaguesView
          indexProfile={indexProfile}
          eventIndex={eventIndex}
          eventIndexLoading={eventIndexLoading}
          leagueOptions={leagueOptions}
          loadedDocs={docs}
          resolvedEvents={resolvedEvents}
          leaguePath={leaguePath}
          league={league}
          loading={loading}
          loadingPath={loadingPath}
          filters={leagueFilters}
          onChangeFilters={u => applyFilterUpdate(setLeagueFilters, u)}
          onResetFilters={() => setLeagueFilters(INITIAL_LIGHT_LEAGUE_FILTERS)}
          onSelectLeague={handleSelectLeague}
          onLoadLeagueDetail={loadSingleDocOnDemand}
          eventId={eventId}
          onSelectEvent={setEventId}
          judgments={judgments}
          ticketData={ticketData}
          lanesData={lanesData}
          hasLanesDocument={hasLanesDocument}
          ticketIndexes={ticketIndexes}
          onLoadTicketsAndLanes={handleLoadTicketsAndLanes}
          onOpenTicket={openTicketFromContext}
          onReference={onRef}
          ticketLabel={ticketLabel}
          stickyDockTop={stickyDockTop}
          nowMs={nowMs}
        />
      )}

      {/* VUE 3 : JUGEMENTS */}
      {tab === 'Jugements' && judgments && !(indexProfile === '1.1' && eventIndexError) && (
        <PiLightJudgmentsView
          indexProfile={indexProfile}
          eventIndex={eventIndex}
          eventIndexLoading={eventIndexLoading}
          judgments={judgments}
          leagueOptions={leagueOptions}
          loadedDocs={docs}
          loadingPath={loadingPath}
          loadingPaths={loadingPaths}
          failedPaths={failedPaths}
          resolvedEvents={resolvedEvents}
          eventHintsById={eventHintsById}
          filters={judgmentFilters}
          onChangeFilters={u => applyFilterUpdate(setJudgmentFilters, u)}
          onResetFilters={() => setJudgmentFilters(INITIAL_LIGHT_JUDGMENT_FILTERS)}
          onLoadLeagueOnDemand={loadSingleDocOnDemand}
          onLoadLeaguesOnDemand={loadDocumentsOnDemand}
          onOpenInLeagues={openEventFromContext}
          onReference={onRef}
          stickyDockTop={stickyDockTop}
          nowMs={nowMs}
        />
      )}

      {/* VUE 4 : TICKETS */}
      {tab === 'Tickets' && ticketData && (
        <PiLightTicketsView
          ticketData={ticketData}
          lanesData={lanesData}
          hasLanesDocument={hasLanesDocument}
          loadingPath={loadingPath}
          ticketIndexes={ticketIndexes}
          filters={ticketFilters}
          onChangeFilters={u => applyFilterUpdate(setTicketFilters, u)}
          onResetFilters={() => setTicketFilters(INITIAL_PI_LIGHT_TICKET_FILTERS)}
          focusedTicketId={focusedTicketId}
          onFocusTicket={setFocusedTicketId}
          onLoadLanes={() => loadSingleDocOnDemand('catalogues/lanes.json')}
          onReference={onRef}
          betLabel={betLabel}
          stickyDockTop={stickyDockTop}
          nowMs={nowMs}
        />
      )}

      {/* VUE 5 : PORTEFEUILLE */}
      {tab === 'Portefeuille' && portfolio && (
        <PiLightPortfolioView
          portfolio={portfolio}
          ticketData={ticketData}
          ticketIndexes={ticketIndexes}
          onOpenTicket={openTicketFromContext}
          onReference={onRef}
          ticketLabel={ticketLabel}
          betLabel={betLabel}
          stickyDockTop={stickyDockTop}
        />
      )}

      {/* VUE 6 : DÉCOUVERTES */}
      {tab === 'Découvertes' && discoveries && !(indexProfile === '1.1' && eventIndexError) && (
        <PiLightDiscoveriesView
          indexProfile={indexProfile}
          eventIndex={eventIndex}
          eventIndexLoading={eventIndexLoading}
          discoveries={discoveries}
          judgments={judgments}
          leagueOptions={leagueOptions}
          loadedDocs={docs}
          loadingPath={loadingPath}
          loadingPaths={loadingPaths}
          failedPaths={failedPaths}
          resolvedEvents={resolvedEvents}
          eventHintsById={eventHintsById}
          filters={discoveryFilters}
          onChangeFilters={u => applyFilterUpdate(setDiscoveryFilters, u)}
          onResetFilters={() => setDiscoveryFilters(INITIAL_LIGHT_DISCOVERY_FILTERS)}
          onLoadLeagueOnDemand={loadSingleDocOnDemand}
          onLoadJudgments={() => loadSingleDocOnDemand('catalogues/judgments.json')}
          onOpenInLeagues={openEventFromContext}
          onReference={onRef}
          stickyDockTop={stickyDockTop}
          nowMs={nowMs}
        />
      )}
    </div>
  );
}
