import React, { Suspense, lazy, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Search, Terminal, Activity, Layers, Menu, X, Command, PanelLeftClose, PanelLeftOpen, ShieldCheck, Zap, Target, Lock, LineChart, Flame, TrendingUp, Sun, Moon, Trophy, PieChart, AlertTriangle, Ticket, Filter, ChevronDown, ChevronRight, Star, Clock, BrainCircuit } from 'lucide-react';
import { MatchList } from './components/MatchList';
import { MatchDashboard } from './components/MatchDashboard';
import TicketsView from './components/dashboard/TicketsView';
import { FavoritesView } from './components/favorites/FavoritesView';
import { PredictionLightView } from './components/predictionIntelligence/PredictionLightView';
import { discoverPiDatasets } from './utils/piLightLoader';
import { PredictionIntelligenceView } from './components/predictionIntelligence/PredictionIntelligenceView';
import { StatisticalIntelligenceView } from './components/statisticalIntelligence/StatisticalIntelligenceView';
import { probeStatisticalIntelligenceIndex } from './utils/statisticalIntelligenceLoader';
import { probeCtsoIndex } from './utils/ctsoIntelligenceLoader';
const CtsoIntelligenceView = lazy(() =>
  import('./components/ctsoIntelligence/CtsoIntelligenceView').then(m => ({ default: m.CtsoIntelligenceView }))
);
import { AdvancedFilterDrawer } from './components/filters/AdvancedFilterDrawer';
import { SuperSignalsQuickPopover, SuperSignalsMobileQuickRow } from './components/filters/SuperSignalsQuickPopover';
import { BatchDateBar } from './components/filters/BatchDateBar';
import { loadTitaniumV2Session, getLeagueReportUrl, cleanStr } from './utils/titaniumLoader';
import { LEAGUE_GROUPS, getLeagueGroupId } from './utils/ticketFilters';
import { LeagueLogo, getLeagueDisplayName, getLeagueCountryLabel } from './utils/teamLogos';
import {
  INITIAL_FILTERS_STATE,
  filterMatches,
  getNextFiltersState,
  computeWhatIfCount,
  countActiveFilters,
  getActiveFilterChips,
  applySuperSignalQuickPreset,
  resetFilterSection,
} from './utils/filterPredicates';
import { countUniqueMatchIds } from './utils/sieSignals';
import { useFavorites } from './context/FavoritesContext.jsx';
import { findExactMatch } from './utils/favoritesStorage.js';
import { useTeamPlayerIntelligenceSession } from './hooks/useTeamPlayerIntelligenceSession.js';
import { getTpiMatchKey } from './utils/teamPlayerIntelligenceLoader.js';

const MASTER_HUB_LEAGUE = { id: 'TICKETS', name: 'Master Selections', code: 'TICKETS', flag: '🏆' };
const ALL_LEAGUES_DEFAULT = { id: 'ALL', name: 'Toutes les Ligues', code: 'ALL', flag: '🌍' };

export default function App() {
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [availableLeagues, setAvailableLeagues] = useState([ALL_LEAGUES_DEFAULT]);
  const [selectedLeague, setSelectedLeague] = useState(ALL_LEAGUES_DEFAULT);
  const [selectedDate, setSelectedDate] = useState('ALL');
  const [sessionData, setSessionData] = useState(null);
  const [sessionMetadata, setSessionMetadata] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [selectedMatchReport, setSelectedMatchReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [ticketsData, setTicketsData] = useState({ assembled: null, finals: null, loading: false });
  const [showWarningBanner, setShowWarningBanner] = useState(true);
  const {
    persistenceWarning,
    downloadFavoritesBackup,
    dismissPersistenceWarning,
    totalFavoritesCount,
    totalMatchesCount,
    totalTicketsCount
  } = useFavorites();
  const [currentMainView, setCurrentMainView] = useState('matrix'); // 'matrix' | 'hub' | 'favorites' | 'prediction_intelligence' | 'prediction_intelligence_light' | 'statistical_intelligence'

  const [piDatasets, setPiDatasets] = useState({ advanced: null, light: null });
  const [ss3gDataset, setSs3gDataset] = useState(null);
  const [ctsoDataset, setCtsoDataset] = useState(null);
  useEffect(() => {
    let active = true;
    discoverPiDatasets(undefined, (key, value) => {
      if (active) setPiDatasets(prev => ({ ...prev, [key]: value }));
    });
    probeStatisticalIntelligenceIndex()
      .then(index => {
        if (active) setSs3gDataset(index ? { index } : null);
      })
      .catch(err => {
        if (active) setSs3gDataset({ error: err.message });
      });
    probeCtsoIndex()
      .then(index => {
        if (active) setCtsoDataset(index ? { index } : null);
      })
      .catch(err => {
        if (active) setCtsoDataset({ error: err.message });
      });
    return () => { active = false; };
  }, []);

  const hasPiAdvanced = Boolean(
    piDatasets.advanced?.index &&
    piDatasets.advanced.index?.schema_version !== 'pi_light_web_index/1.0'
  );
  const hasPiLight = Boolean(piDatasets.light?.index);
  const hasStatisticalIntelligence = Boolean(ss3gDataset?.index);
  const hasCtsoIntelligence = Boolean(ctsoDataset?.index);
  const isHubActive = currentMainView === 'hub' || (currentMainView === 'matrix' && selectedLeague.id === 'TICKETS');
  const isMatrixView = currentMainView === 'matrix' && selectedLeague.id !== 'TICKETS';

  const [sidebarOpen, setSidebarOpen] = useState(typeof window !== 'undefined' ? window.innerWidth >= 1024 : false);
  const [matchListOpen, setMatchListOpen] = useState(true);
  const [filtersState, setFiltersState] = useState(INITIAL_FILTERS_STATE);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [isMobileSsQuickOpen, setIsMobileSsQuickOpen] = useState(false);
  const [requestedTab, setRequestedTab] = useState(null);
  const [siInitialNavigation, setSiInitialNavigation] = useState(null);
  const [ctsoInitialNavigation, setCtsoInitialNavigation] = useState(null);
  const siNavCounterRef = useRef(0);
  const ctsoNavCounterRef = useRef(0);
  const tabRequestCounterRef = useRef(0);
  const handleConsumeRequestedTab = useCallback((consumedRequest) => {
    setRequestedTab(prev => (prev === consumedRequest ? null : prev));
  }, []);
  const handleConsumeSiNavigation = useCallback((consumedNav) => {
    setSiInitialNavigation(prev => (prev === consumedNav ? null : prev));
  }, []);
  const handleConsumeCtsoNavigation = useCallback((consumedNav) => {
    setCtsoInitialNavigation(prev => (prev === consumedNav ? null : prev));
  }, []);
  const handleOpenMatchInSie = useCallback((match) => {
    if (!match?.Match_ID || !ss3gDataset?.index) return;
    setSiInitialNavigation({
      matchId: match.Match_ID,
      leaguePath: match.sie_signals?.leaguePath || null,
      league: match.League || null,
      tab: 'investigation',
      nonce: ++siNavCounterRef.current,
    });
    setCurrentMainView('statistical_intelligence');
  }, [ss3gDataset?.index]);
  const handleOpenMatchInCtso = useCallback((match) => {
    if (!match?.Match_ID || !ctsoDataset?.index) return;
    setCtsoInitialNavigation({
      matchId: match.Match_ID,
      league: match.League || null,
      nonce: ++ctsoNavCounterRef.current,
    });
    setCurrentMainView('ctso_intelligence');
    setSelectedMatch(null);
  }, [ctsoDataset?.index]);

  const tpiSession = useTeamPlayerIntelligenceSession(sessionData, sessionMetadata);
  const filterContext = useMemo(
    () => ({
      squadAlertMatchKeys: tpiSession.snapshot.squadAlertMatchKeys,
      sieStatus: sessionMetadata?.sieSignals?.status || 'UNAVAILABLE',
    }),
    [tpiSession.snapshot.squadAlertMatchKeys, sessionMetadata?.sieSignals?.status]
  );

  const handleToggleFilter = (key, subKey = null) => {
    setFiltersState(prev => getNextFiltersState(prev, key, subKey));
  };

  const handleApplySuperSignalPreset = (presetId) => {
    setFiltersState(prev => applySuperSignalQuickPreset(prev, presetId));
  };

  const handleResetFilterSection = (sectionId) => {
    setFiltersState(prev => resetFilterSection(prev, sectionId));
  };

  const handleResetFilters = () => {
    setFiltersState(INITIAL_FILTERS_STATE);
  };

  // État et références pour la recherche repliable (Zone C)
  const [searchPopoverOpen, setSearchPopoverOpen] = useState(false);
  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchTriggerBtnRef = useRef(null);

  // État et références pour le menu déroulant Signaux (Zone D)
  const [isSignalsDropdownOpen, setIsSignalsDropdownOpen] = useState(false);
  const signalsDropdownRef = useRef(null);
  const signalsTriggerBtnRef = useRef(null);

  // Largeur de fenêtre dynamique pour adaptation fine de la disposition
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1440);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Focus automatique du champ de recherche à l'ouverture
  useEffect(() => {
    if (searchPopoverOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchPopoverOpen]);

  // Fermeture de la recherche au clic extérieur et touche Escape
  useEffect(() => {
    if (!searchPopoverOpen) return;
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchPopoverOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchPopoverOpen(false);
        searchTriggerBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchPopoverOpen]);

  // Fermeture du menu Signaux au clic extérieur et touche Escape
  useEffect(() => {
    if (!isSignalsDropdownOpen) return;
    const handleClickOutside = (e) => {
      if (signalsDropdownRef.current && !signalsDropdownRef.current.contains(e.target)) {
        setIsSignalsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsSignalsDropdownOpen(false);
        signalsTriggerBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSignalsDropdownOpen]);

  const mobileSearchInputRef = useRef(null);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState(() => ({}));
  const [isMatchListScrolled, setIsMatchListScrolled] = useState(false);
  const lastScrollY = useRef(0);
  const isTransitioning = useRef(false);
  const activeMatchRequestRef = useRef(null);

  useEffect(() => {
    setIsMatchListScrolled(false);
  }, [selectedLeague, selectedDate]);

  useEffect(() => {
    const handleScroll = (e) => {
      const currentScrollY = e.target.scrollTop;
      const delta = currentScrollY - lastScrollY.current;

      if (Math.abs(delta) < 15) return;

      if (currentScrollY > lastScrollY.current) {
        // Scrolling Down
        if (headerVisible) setHeaderVisible(false);
      } else {
        // Scrolling Up
        if (!headerVisible) setHeaderVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    const mainElement = document.querySelector('main');
    if (mainElement) {
      mainElement.addEventListener('scroll', handleScroll);
    }

    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const handleViewportChange = (e) => {
      if (e.matches) {
        setSidebarOpen(false);
      }
    };
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleViewportChange);
    }

    return () => {
      if (mainElement) {
        mainElement.removeEventListener('scroll', handleScroll);
      }
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleViewportChange);
      }
    };
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // Load TITANIUM V2 session once
  useEffect(() => {
    let isMounted = true;
    async function initSession() {
      setLoading(true);
      setError(null);
      try {
        const result = await loadTitaniumV2Session();
        if (!isMounted) return;
        setSessionData(result);
        setAvailableLeagues(result.leagues);
        setTicketsData(result.ticketsData);
        setSessionMetadata(result.sessionMetadata);
      } catch (err) {
        if (!isMounted) return;
        console.error("Failed to load TITANIUM V2 session:", err);
        setError(err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    initSession();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setSelectedMatch(null);
      setSelectedMatchReport(null);
      setRequestedTab(null);
      activeMatchRequestRef.current = null;
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectMatch = async (match, { targetTab = null } = {}) => {
    if (!match) return;
    setSelectedMatch(match);
    setRequestedTab(targetTab ? { tabId: targetTab, nonce: ++tabRequestCounterRef.current } : null);
    setSidebarOpen(false);

    // Fetch league report for Deep-Dive without in-place mutation
    const matchId = match.Match_ID || match.Matchup;
    activeMatchRequestRef.current = matchId;
    setSelectedMatchReport(null);
    setLoadingReport(true);

    if (match.League) {
      const reportUrl = getLeagueReportUrl(match.League);
      try {
        const res = await fetch(reportUrl);
        if (res.ok) {
          const report = await res.json();
          if (activeMatchRequestRef.current === matchId) {
            const matchDetails = report.filter(r => {
              if (r.Match_ID && match.Match_ID) {
                return r.Match_ID === match.Match_ID;
              }
              return cleanStr(r.Match) === cleanStr(match.Matchup);
            });
            setSelectedMatchReport(matchDetails);
          }
        }
      } catch (e) {
        console.error("Error fetching league report:", e);
      } finally {
        if (activeMatchRequestRef.current === matchId) {
          setLoadingReport(false);
        }
      }
    } else {
      setLoadingReport(false);
    }

    window.history.pushState({ matchSelected: true }, '');
  };

  const handleCloseMatch = () => {
    setSelectedMatch(null);
    setSelectedMatchReport(null);
    setRequestedTab(null);
    activeMatchRequestRef.current = null;
    if (window.history.state?.matchSelected) {
      window.history.back();
    }
  };

  const handleOpenMatchTeams = (match) => {
    if (!match) return;
    const isSameMatch =
      selectedMatch &&
      (selectedMatch === match ||
        (selectedMatch.Match_ID && selectedMatch.Match_ID === match.Match_ID) ||
        (selectedMatch.fotmob_match_id && selectedMatch.fotmob_match_id === match.fotmob_match_id));
    if (isSameMatch) {
      setRequestedTab({ tabId: 'team_player_intelligence', nonce: ++tabRequestCounterRef.current });
      return;
    }
    handleSelectMatch(match, { targetTab: 'team_player_intelligence' });
  };

  const handleNavigateToMatch = (matchIdentifier, leagueIdentifier) => {
    if (!sessionData?.matches) return;

    // Correspondance exacte et déterministe (WEB-FAVORITES-001 - Phase 5)
    let targetMatch = null;
    if (typeof matchIdentifier === 'object' && matchIdentifier !== null) {
      targetMatch = findExactMatch(
        sessionData.matches,
        matchIdentifier,
        matchIdentifier.League || matchIdentifier.league || leagueIdentifier,
        matchIdentifier.date
      );
    } else {
      targetMatch = findExactMatch(
        sessionData.matches,
        matchIdentifier,
        leagueIdentifier
      );
    }

    if (targetMatch) {
      if (currentMainView === 'favorites') {
        // Préserver le contexte favoris sans basculer vers matrix
      } else if (currentMainView === 'hub' || selectedLeague.id === 'TICKETS') {
        const targetLeague = availableLeagues.find(l =>
          l.code === targetMatch.League ||
          l.id === targetMatch.League.toUpperCase().replace(/\s+/g, '')
        ) || availableLeagues[0];
        setSelectedLeague(targetLeague);
        setCurrentMainView('matrix');
      } else if (currentMainView === 'matrix') {
        if (selectedLeague.id !== 'ALL' && selectedLeague.code !== targetMatch.League) {
          const targetLeague = availableLeagues.find(l =>
            l.code === targetMatch.League ||
            l.id === targetMatch.League.toUpperCase().replace(/\s+/g, '')
          ) || availableLeagues[0];
          setSelectedLeague(targetLeague);
        }
      }
      handleSelectMatch(targetMatch);
      setMatchListOpen(true);
    }
  };

  const leagueMatches = useMemo(() => {
    if (!sessionData?.matches) return [];
    if (selectedLeague.id === 'TICKETS') return [];
    if (selectedLeague.id === 'ALL') return sessionData.matches;
    return sessionData.matches.filter(m =>
      m.League === selectedLeague.code ||
      m.League.toUpperCase().replace(/\s+/g, '') === selectedLeague.id
    );
  }, [sessionData, selectedLeague]);

  const leagueMatchCounts = useMemo(() => {
    const counts = {};
    if (!sessionData?.matches) return counts;
    for (const m of sessionData.matches) {
      if (m.League) {
        counts[m.League] = (counts[m.League] || 0) + 1;
      }
    }
    return counts;
  }, [sessionData]);

  const groupedLeagues = useMemo(() => {
    const specificLeagues = availableLeagues.filter(l => l.id !== 'ALL');
    const orderedGroupKeys = [
      'TOP_7_EUROPE',
      'SECOND_TIERS_EUROPE',
      'OTHER_EUROPE',
      'AMERICAS',
      'ASIA'
    ];

    const groupsMap = {};
    for (const key of orderedGroupKeys) {
      const def = LEAGUE_GROUPS[key] || { label: key, description: key };
      groupsMap[key] = {
        id: key,
        label: def.label,
        description: def.description,
        leagues: []
      };
    }
    const otherGroup = {
      id: 'AUTRES_LIGUES',
      label: 'Autres Ligues',
      description: 'Ligues complémentaires',
      leagues: []
    };

    for (const l of specificLeagues) {
      const gid = getLeagueGroupId(l.code || l.name);
      if (groupsMap[gid]) {
        groupsMap[gid].leagues.push(l);
      } else {
        otherGroup.leagues.push(l);
      }
    }

    const result = orderedGroupKeys
      .map(k => groupsMap[k])
      .filter(g => g.leagues.length > 0);

    if (otherGroup.leagues.length > 0) {
      result.push(otherGroup);
    }

    return result;
  }, [availableLeagues]);

  const availableDates = useMemo(() => {
    if (!leagueMatches || leagueMatches.length === 0) return [];
    return Array.from(new Set(leagueMatches.map(m => m.date || 'Date Inconnue'))).sort((a, b) => {
      if (a === 'Date Inconnue') return 1;
      if (b === 'Date Inconnue') return -1;
      return a.localeCompare(b);
    });
  }, [leagueMatches]);

  const dateCounts = useMemo(() => {
    const counts = {};
    (leagueMatches || []).forEach(m => {
      const d = m.date || 'Date Inconnue';
      counts[d] = (counts[d] || 0) + 1;
    });
    return counts;
  }, [leagueMatches]);

  const baseMatches = useMemo(() => {
    return leagueMatches.filter(match => {
      const dateMatch = selectedDate === 'ALL' || match.date === selectedDate;
      if (!dateMatch) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        (match.Matchup && match.Matchup.toLowerCase().includes(q)) ||
        (match.displayHome && match.displayHome.toLowerCase().includes(q)) ||
        (match.displayAway && match.displayAway.toLowerCase().includes(q)) ||
        (match.shortHome && match.shortHome.toLowerCase().includes(q)) ||
        (match.shortAway && match.shortAway.toLowerCase().includes(q))
      );
    });
  }, [leagueMatches, searchQuery, selectedDate]);

  const filteredMatches = useMemo(() => {
    return filterMatches(baseMatches, filtersState, filterContext);
  }, [baseMatches, filtersState, filterContext]);

  const filteredUniqueCount = useMemo(() => countUniqueMatchIds(filteredMatches), [filteredMatches]);
  const lateWhatIf = useMemo(() => computeWhatIfCount(baseMatches, filtersState, 'lateGameTypes', null, filterContext), [baseMatches, filtersState, filterContext]);
  const lateActive = filtersState.lateGameTypes?.length > 0;
  const squadAlertsWhatIf = useMemo(() => computeWhatIfCount(baseMatches, filtersState, 'squadAlertsOnly', null, filterContext), [baseMatches, filtersState, filterContext]);
  const falseFavWhatIf = useMemo(() => computeWhatIfCount(baseMatches, filtersState, 'falseFavoriteAlertOnly', null, filterContext), [baseMatches, filtersState, filterContext]);
  const killSwitchWhatIf = useMemo(() => computeWhatIfCount(baseMatches, filtersState, 'killSwitchActiveOnly', null, filterContext), [baseMatches, filtersState, filterContext]);
  const activeFiltersCount = useMemo(() => countActiveFilters(filtersState), [filtersState]);
  const activeFilterChips = useMemo(() => getActiveFilterChips(filtersState), [filtersState]);

  // Mode compact pour les filtres rapides (« Signaux ») si l'espace est contraint ou si un panneau est ouvert
  const shouldUseCompactSignals = useMemo(() => {
    if (sidebarOpen || matchListOpen) return true;
    if (windowWidth < 1560) return true;
    return false;
  }, [sidebarOpen, matchListOpen, windowWidth]);

  const squadAvailability = tpiSession.filterAvailability;
  const squadCountLabel = filtersState.squadAlertsOnly
    ? filteredUniqueCount
    : squadAvailability.ready
      ? squadAlertsWhatIf
      : squadAvailability.countToken;

  // Signaux rapides analytiques (Master Picks & In Tickets déplacés dans Filtres secondaires)
  const quickSignalFilters = useMemo(() => [
    {
      id: 'late', key: 'lateGameTypes', label: 'Buts tardifs', longLabel: 'Buts tardifs • pré-match',
      count: lateActive ? filteredUniqueCount : lateWhatIf,
      icon: <Clock size={12} />, dropdownIcon: <Clock size={14} className="text-indigo-500" />,
      active: lateActive, disabled: !lateActive && lateWhatIf === 0,
      toggle: () => handleToggleFilter('lateGameTypes'),
      activeDirectClass: 'bg-indigo-600 border-indigo-500 text-white shadow-xs',
      activeDropdownClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-500/30'
    },
    {
      id: 'squadAlerts',
      key: 'squadAlertsOnly',
      label: 'Alertes effectif',
      longLabel: 'Alertes effectif',
      title: squadAvailability.title,
      count: squadCountLabel,
      icon: <AlertTriangle size={12} />,
      dropdownIcon: <AlertTriangle size={14} className="text-amber-500" />,
      active: filtersState.squadAlertsOnly,
      disabled: !filtersState.squadAlertsOnly && (!squadAvailability.ready || squadAlertsWhatIf === 0),
      toggle: () => handleToggleFilter('squadAlertsOnly'),
      activeDirectClass: 'bg-amber-600 border-amber-500 text-white shadow-xs',
      activeDropdownClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold border border-amber-500/30'
    },
    {
      id: 'falseFav',
      key: 'falseFavoriteAlertOnly',
      label: 'Faux favori',
      longLabel: 'Alerte Faux Favori',
      count: filtersState.falseFavoriteAlertOnly ? filteredUniqueCount : falseFavWhatIf,
      icon: <Target size={12} />,
      dropdownIcon: <Target size={14} className="text-rose-500" />,
      active: filtersState.falseFavoriteAlertOnly,
      disabled: !filtersState.falseFavoriteAlertOnly && falseFavWhatIf === 0,
      toggle: () => handleToggleFilter('falseFavoriteAlertOnly'),
      activeDirectClass: 'bg-rose-600 border-rose-500 text-white shadow-xs',
      activeDropdownClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold border border-rose-500/30'
    },
    {
      id: 'kill',
      key: 'killSwitchActiveOnly',
      label: 'Kill-Switch',
      longLabel: 'Kill-Switch Actif',
      count: filtersState.killSwitchActiveOnly ? filteredUniqueCount : killSwitchWhatIf,
      icon: <AlertTriangle size={12} />,
      dropdownIcon: <AlertTriangle size={14} className="text-rose-500" />,
      active: filtersState.killSwitchActiveOnly,
      disabled: !filtersState.killSwitchActiveOnly && killSwitchWhatIf === 0,
      toggle: () => handleToggleFilter('killSwitchActiveOnly'),
      activeDirectClass: 'bg-rose-600 border-rose-500 text-white shadow-xs',
      activeDropdownClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold border border-rose-500/30'
    }
  ], [filtersState, filteredUniqueCount, killSwitchWhatIf, falseFavWhatIf, lateActive, lateWhatIf, squadAvailability, squadCountLabel, squadAlertsWhatIf]);

  const activeSignalsCount = useMemo(() => quickSignalFilters.filter(f => f.active).length, [quickSignalFilters]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-200 transition-colors duration-300">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-[55] lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar (Leagues Menu) */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-[60] lg:z-40
        bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex flex-col
        transition-all duration-300 ease-in-out shadow-2xl lg:shadow-none
        ${sidebarOpen
          ? 'translate-x-0 w-72 sm:w-80 lg:w-64 xl:w-72 border-r opacity-100'
          : '-translate-x-full lg:translate-x-0 w-72 lg:w-0 border-r lg:border-r-0 opacity-100 lg:opacity-0 lg:overflow-hidden'}
      `}>
        <div className="px-3 py-2 lg:h-[50px] flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-emerald-500/10 p-1.5 rounded-md border border-emerald-500/20 shrink-0">
              <Terminal className="text-emerald-600 dark:text-emerald-400" size={16} />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-[13px] leading-tight text-slate-900 dark:text-slate-100 tracking-wide truncate">ColdBetdrox Lab</h1>
              <p className="text-[9px] leading-tight text-slate-500 font-mono tracking-widest uppercase truncate">TITANIUM Terminal</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors ml-2 shrink-0"
            aria-label="Fermer le menu"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 custom-scrollbar">
          {/* Navigation Espaces de travail */}
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 px-2">Navigation</div>
          <nav className="flex flex-col gap-0.5 mb-2.5">
            {/* 1. Toutes les Ligues */}
            {availableLeagues.find(l => l.id === 'ALL') && (
              <button
                type="button"
                key="ALL"
                onClick={() => {
                  setCurrentMainView('matrix');
                  setSelectedLeague(ALL_LEAGUES_DEFAULT);
                  setSelectedDate('ALL');
                  setMatchListOpen(true);
                  if (window.innerWidth < 1024) {
                    setSidebarOpen(false);
                  }
                }}
                aria-current={currentMainView === 'matrix' && selectedLeague.id === 'ALL' ? 'page' : undefined}
                className={`
                  w-full h-9 lg:h-[34px] flex items-center justify-between px-2.5 rounded-lg text-xs transition-colors text-left border
                  ${currentMainView === 'matrix' && selectedLeague.id === 'ALL'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'}
                `}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm leading-none shrink-0">🌍</span>
                  <span className="truncate">Toutes les Ligues</span>
                </div>
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 leading-none">
                  {sessionData?.matches?.length || 0}
                </span>
              </button>
            )}

            {/* 2. Favoris */}
            <button
              type="button"
              onClick={() => {
                setCurrentMainView('favorites');
                setSelectedMatch(null);
                if (window.innerWidth < 1024) {
                  setSidebarOpen(false);
                }
              }}
              aria-current={currentMainView === 'favorites' ? 'page' : undefined}
              className={`w-full h-9 lg:h-[34px] flex items-center justify-between px-2.5 rounded-lg text-xs transition-colors text-left border ${
                currentMainView === 'favorites'
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
              aria-label="Accéder à Mes favoris"
              title={`Favoris (${totalFavoritesCount} enregistrés)`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Star size={14} className={currentMainView === 'favorites' ? 'text-amber-500 fill-amber-500 shrink-0' : 'text-amber-500 shrink-0'} />
                <span className="truncate">Favoris</span>
              </div>
              <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded leading-none shrink-0 ${
                currentMainView === 'favorites'
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}>
                {totalFavoritesCount}
              </span>
            </button>

            {/* 3. Master HUB */}
            <button
              type="button"
              onClick={() => {
                setCurrentMainView('hub');
                setSelectedLeague(MASTER_HUB_LEAGUE);
                setSelectedMatch(null);
                if (window.innerWidth < 1024) {
                  setSidebarOpen(false);
                }
              }}
              aria-current={isHubActive ? 'page' : undefined}
              className={`w-full h-9 lg:h-[34px] flex items-center px-2.5 rounded-lg text-xs transition-colors text-left border ${
                isHubActive
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
              aria-label="Master Hub"
              title="Master HUB (Tickets & Sélections TITANIUM)"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Trophy size={14} className="text-emerald-500 shrink-0" />
                <span className="truncate">Master HUB</span>
              </div>
            </button>

            {/* 4. PI Advanced */}
            {hasPiAdvanced && (
              <button
                type="button"
                onClick={() => {
                  setCurrentMainView('prediction_intelligence');
                  setSelectedMatch(null);
                  if (window.innerWidth < 1024) {
                    setSidebarOpen(false);
                  }
                }}
                aria-current={currentMainView === 'prediction_intelligence' ? 'page' : undefined}
                className={`w-full h-9 lg:h-[34px] flex items-center px-2.5 rounded-lg text-xs transition-colors text-left border ${
                  currentMainView === 'prediction_intelligence'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
                aria-label="Accéder à PI Advanced"
                title="Prediction Intelligence Advanced (Analyst)"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <BrainCircuit size={14} className="text-emerald-500 shrink-0" />
                  <span className="truncate">PI Advanced</span>
                </div>
              </button>
            )}
            {piDatasets.advanced?.error && <div role="alert" className="text-xs text-rose-500 px-2">Prediction Intelligence : {piDatasets.advanced.error}</div>}
            {piDatasets.advanced?.index?.schema_version === 'pi_light_web_index/1.0' && <div role="alert" className="text-xs text-rose-500 px-2">Prediction Intelligence Advanced : index Light au mauvais emplacement.</div>}

            {/* 5. PI Light */}
            {hasPiLight && (
              <button
                type="button"
                onClick={() => {
                  setCurrentMainView('prediction_intelligence_light');
                  setSelectedMatch(null);
                  if (window.innerWidth < 1024) {
                    setSidebarOpen(false);
                  }
                }}
                aria-current={currentMainView === 'prediction_intelligence_light' ? 'page' : undefined}
                className={`w-full h-9 lg:h-[34px] flex items-center px-2.5 rounded-lg text-xs transition-colors text-left border ${
                  currentMainView === 'prediction_intelligence_light'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
                aria-label="Accéder à PI Light"
                title="Prediction Intelligence Light (P3)"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Zap size={14} className="text-emerald-500 shrink-0" />
                  <span className="truncate">PI Light</span>
                </div>
              </button>
            )}
            {piDatasets.light?.error && <div role="alert" className="text-xs text-rose-500 px-2">Prediction Intelligence Light : {piDatasets.light.error}</div>}

            {/* 6. Statistical Intelligence (WEB-019) */}
            {hasStatisticalIntelligence && (
              <button
                type="button"
                onClick={() => {
                  setCurrentMainView('statistical_intelligence');
                  setSelectedMatch(null);
                  if (window.innerWidth < 1024) {
                    setSidebarOpen(false);
                  }
                }}
                aria-current={currentMainView === 'statistical_intelligence' ? 'page' : undefined}
                className={`w-full h-9 lg:h-[34px] flex items-center px-2.5 rounded-lg text-xs transition-colors text-left border ${
                  currentMainView === 'statistical_intelligence'
                    ? 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
                aria-label="Accéder à Statistical Intelligence"
                title="Statistical Intelligence (SS-3G Shadow · WEB-019)"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <LineChart size={14} className="text-sky-500 shrink-0" />
                  <span className="truncate">Stat. Intelligence</span>
                </div>
              </button>
            )}
            {ss3gDataset?.error && <div role="alert" className="text-xs text-rose-500 px-2">Statistical Intelligence : {ss3gDataset.error}</div>}

            {/* 7. CTSO Intelligence (WEB-025) */}
            {hasCtsoIntelligence && (
              <button
                type="button"
                onClick={() => {
                  setCurrentMainView('ctso_intelligence');
                  setSelectedMatch(null);
                  if (window.innerWidth < 1024) {
                    setSidebarOpen(false);
                  }
                }}
                aria-current={currentMainView === 'ctso_intelligence' ? 'page' : undefined}
                className={`w-full h-9 lg:h-[34px] flex items-center px-2.5 rounded-lg text-xs transition-colors text-left border ${
                  currentMainView === 'ctso_intelligence'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
                aria-label="Accéder à CTSO Intelligence"
                title="CTSO Structured Intelligence (WEB-025 · EVAL-002/C5)"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Layers size={14} className="text-emerald-500 shrink-0" />
                  <span className="truncate">CTSO Intel</span>
                </div>
              </button>
            )}
            {ctsoDataset?.error && <div role="alert" className="text-xs text-rose-500 px-2">CTSO Intelligence : {ctsoDataset.error}</div>}
          </nav>

          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 px-2">Matrices Actives</div>
          <nav className="flex flex-col gap-1">
            {/* Categorized League Groups */}
            <div className="flex flex-col gap-1.5">
              {groupedLeagues.map(group => {
                const isSelectedInGroup = currentMainView === 'matrix' && group.leagues.some(l => l.id === selectedLeague.id);
                const isCollapsed = Boolean(collapsedGroups[group.id]) && !isSelectedInGroup;
                const groupMatchCount = group.leagues.reduce((acc, l) => acc + (leagueMatchCounts[l.code] || 0), 0);

                return (
                  <div key={group.id} className="flex flex-col rounded-lg overflow-hidden border border-slate-200/70 dark:border-slate-800/70 bg-slate-50/50 dark:bg-slate-900/40">
                    <button
                      type="button"
                      onClick={() => setCollapsedGroups(prev => ({ ...prev, [group.id]: !isCollapsed }))}
                      className="flex items-center justify-between px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors bg-slate-100/50 dark:bg-slate-800/30"
                      title={group.description}
                      aria-expanded={!isCollapsed}
                    >
                      <span className="uppercase tracking-wider text-[10px] font-bold truncate pr-1">{group.label}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono px-1 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                          {groupMatchCount}
                        </span>
                        {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                      </div>
                    </button>

                    {!isCollapsed && (
                      <div className="flex flex-col gap-0.5 p-1">
                        {group.leagues.map(league => {
                          const mCount = leagueMatchCounts[league.code] || 0;
                          const displayName = getLeagueDisplayName(league.name || league.code);
                          const countryLabel = getLeagueCountryLabel(league.code || league.name);
                          return (
                            <button
                              key={league.id}
                              onClick={() => {
                                setCurrentMainView('matrix');
                                setSelectedLeague(league);
                                setSelectedDate('ALL');
                                setMatchListOpen(true);
                                if (window.innerWidth < 1024) {
                                  setSidebarOpen(false);
                                }
                              }}
                              title={countryLabel ? `${displayName} (${countryLabel})` : displayName}
                              className={`
                                flex items-center justify-between px-2 py-1.5 min-h-[34px] rounded-md text-xs transition-colors text-left border
                                ${currentMainView === 'matrix' && selectedLeague.id === league.id
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold border-emerald-500/30'
                                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200 font-medium'}
                              `}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-5 h-5 flex items-center justify-center shrink-0">
                                  <LeagueLogo league={league.code || league.name} size="sm" />
                                </div>
                                <div className="flex flex-col min-w-0 leading-tight">
                                  <span className="truncate">{displayName}</span>
                                  {countryLabel && (
                                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal truncate">
                                      {countryLabel}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 shrink-0 ml-2 leading-none">
                                {mCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </nav>
        </div>

        <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-1 shrink-0">
          <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
            SYSTÈME EN LIGNE
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-slate-50 dark:bg-slate-950 overflow-hidden transition-colors duration-300">

        {/* Mobile Smart Floating Header (Fixed Overlay - Appears on Scroll Up) */}
        <div className={`
          lg:hidden fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 shadow-lg dark:shadow-[0_8px_24px_rgba(0,0,0,0.7)]
          transition-all duration-300 ease-out transform
          ${headerVisible && lastScrollY.current > 200 ? 'translate-y-0' : '-translate-y-full'}
        `}>
          <div className="h-14 flex items-center justify-between px-2.5 sm:px-3.5 gap-1.5">
             <div className="flex items-center gap-1.5 shrink-0">
                <button
                  className="h-9 w-9 flex items-center justify-center text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Menu"
                >
                  <Menu size={16} />
                </button>
                <div className="hidden sm:flex flex-col">
                  <h1 className="font-bold text-xs text-slate-900 dark:text-slate-100 tracking-tight leading-tight">ColdBetdrox</h1>
                  <p className="text-[8px] text-emerald-500 font-mono tracking-widest uppercase leading-tight">Live Matrix</p>
                </div>
             </div>

             <div className="flex items-center gap-1.5 shrink-0">
                {!isMatrixView && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentMainView('matrix');
                      if (selectedLeague.id === 'TICKETS') {
                        setSelectedLeague(availableLeagues[0] || ALL_LEAGUES_DEFAULT);
                      }
                      setSidebarOpen(false);
                    }}
                    className="h-9 px-2 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 transition-colors"
                  >
                    ← Matrice ({sessionData?.matches?.length || 0})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCurrentMainView('favorites');
                    setSelectedMatch(null);
                    setSidebarOpen(false);
                  }}
                  aria-current={currentMainView === 'favorites' ? 'page' : undefined}
                  className={`h-9 flex items-center gap-1 px-2 rounded-lg text-[11px] font-semibold uppercase tracking-wide border transition-colors ${
                    currentMainView === 'favorites'
                      ? 'bg-amber-500 border-amber-400 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300'
                  }`}
                  aria-label="Mes favoris"
                >
                  <Star size={14} className={currentMainView === 'favorites' ? 'fill-white text-white' : 'text-amber-500'} />
                  <span>FAV</span>
                  <span className={`text-[9px] font-mono font-bold px-1 rounded ${
                    currentMainView === 'favorites' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}>
                    {totalFavoritesCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentMainView('hub');
                    setSelectedLeague(MASTER_HUB_LEAGUE);
                    setSelectedMatch(null);
                    setSidebarOpen(false);
                  }}
                  aria-current={isHubActive ? 'page' : undefined}
                  className={`h-9 flex items-center gap-1 px-2 rounded-lg text-[11px] font-semibold uppercase tracking-wide border transition-colors ${
                    isHubActive
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300'
                  }`}
                  aria-label="Master Hub"
                >
                  <Trophy size={14} className={isHubActive ? 'text-white' : 'text-emerald-500'} />
                  <span>HUB</span>
                </button>
                {isMatrixView && (
                  <>
                    <BatchDateBar
                      availableDates={availableDates}
                      selectedDate={selectedDate}
                      onSelectDate={setSelectedDate}
                      dateCounts={dateCounts}
                      totalMatchesCount={leagueMatches.length}
                      isMobile={true}
                    />
                    <button
                      type="button"
                      className="h-9 w-9 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80"
                      onClick={() => {
                        mobileSearchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        mobileSearchInputRef.current?.focus();
                      }}
                      aria-label="Recherche"
                    >
                      <Search size={15} />
                    </button>
                  </>
                )}
                <button
                  onClick={toggleTheme}
                  className="h-9 w-9 flex items-center justify-center text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80"
                  aria-label="Thème"
                >
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>
             </div>
          </div>
        </div>

        {/* Static Header Section (Scrolls naturally) */}
        <header className="relative z-40 shrink-0 bg-white dark:bg-slate-900 transition-colors duration-300">
          {/* Desktop Header & Mobile Static Top Part */}
          <div className="border-b border-slate-200 dark:border-slate-800">
            <div className="h-14 lg:h-[49px] flex items-center justify-between px-2.5 sm:px-3.5 lg:px-4 gap-1.5 lg:gap-2">
              <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      className="h-9 w-9 lg:h-8 lg:w-8 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors bg-white dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 flex items-center justify-center"
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                      aria-label="Basculer le menu"
                    >
                      <Menu size={15} />
                    </button>
                    {selectedLeague.id !== 'TICKETS' && (
                      <button
                        className="hidden lg:flex h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors bg-slate-50/70 dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 items-center justify-center"
                        onClick={() => setMatchListOpen(!matchListOpen)}
                        aria-label="Basculer la liste des matchs"
                      >
                        {matchListOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
                      </button>
                    )}
                    <div
                      className="hidden 2xl:inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-slate-200/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/50 text-[10px] font-mono uppercase tracking-wider shrink-0"
                      title={error ? `Erreur moteur : ${error}` : loading ? 'Chargement de la session TITANIUM' : 'Moteur TITANIUM actif'}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          error
                            ? 'bg-rose-500'
                            : loading
                              ? 'bg-amber-500 animate-pulse'
                              : 'bg-emerald-500'
                        }`}
                        aria-hidden="true"
                      />
                      <Activity
                        size={12}
                        className={
                          error
                            ? 'text-rose-500 shrink-0'
                            : loading
                              ? 'text-amber-500 shrink-0'
                              : 'text-emerald-600 dark:text-emerald-400 shrink-0'
                        }
                      />
                      <span className="text-slate-500 dark:text-slate-400">ENGINE</span>
                      <span
                        className={`font-semibold ${
                          error
                            ? 'text-rose-600 dark:text-rose-400'
                            : loading
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {error ? 'ERROR' : loading ? 'SYNC' : 'ACTIVE'}
                      </span>
                    </div>
                  </div>

                  {/* Desktop Integrated Navigation (Hidden on Mobile) */}
                  {!isMatrixView ? (
                    <div className="hidden lg:flex flex-1 items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentMainView('matrix');
                          if (selectedLeague.id === 'TICKETS') setSelectedLeague(availableLeagues[0] || ALL_LEAGUES_DEFAULT);
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 transition-colors shrink-0"
                        title="Retourner à la Matrice des matchs"
                      >
                        <span aria-hidden="true">←</span>
                        <span>Matrice ({sessionData?.matches?.length || 0})</span>
                      </button>
                    </div>
                  ) : (
                    <div className="hidden lg:flex flex-1 items-center gap-1.5 min-w-0">
                      {/* BatchDateBar (Position Historique Préservée) */}
                      <BatchDateBar
                        availableDates={availableDates}
                        selectedDate={selectedDate}
                        onSelectDate={setSelectedDate}
                        dateCounts={dateCounts}
                        totalMatchesCount={leagueMatches.length}
                      />

                      <div className="h-4 w-px bg-slate-200/80 dark:bg-slate-800 shrink-0" />

                      {/* Accès rapide Super Signals (toujours visible en vue Matrix, même MatchList ouvert) */}
                      <SuperSignalsQuickPopover
                        filtersState={filtersState}
                        onApplyPreset={handleApplySuperSignalPreset}
                        onOpenRefine={() => setIsFilterDrawerOpen(true)}
                        baseMatches={baseMatches}
                        filteredUniqueCount={filteredUniqueCount}
                        filterContext={filterContext}
                        variant="desktop"
                        forceClose={isFilterDrawerOpen}
                      />

                      {/* Filtres Rapides secondaires : Mode direct ou Mode compact (« Signaux ») */}
                      {shouldUseCompactSignals ? (
                        <div className="relative" ref={signalsDropdownRef}>
                          <button
                            ref={signalsTriggerBtnRef}
                            type="button"
                            onClick={() => setIsSignalsDropdownOpen(prev => !prev)}
                            className={`h-8 flex items-center gap-1 px-2 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 ${
                              activeSignalsCount > 0
                                ? 'bg-purple-600 border-purple-500 text-white'
                                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                            aria-expanded={isSignalsDropdownOpen}
                            aria-haspopup="true"
                            aria-label="Signaux rapides"
                            title="Filtres rapides sur les signaux analytiques TITANIUM"
                          >
                            <Zap size={14} className={activeSignalsCount > 0 ? 'text-white' : 'text-purple-500'} />
                            <span className="hidden 2xl:inline">Signaux</span>
                            {activeSignalsCount > 0 && (
                              <span className="px-1 rounded-full text-[9px] font-mono bg-white/25 text-white font-bold leading-tight">
                                {activeSignalsCount}
                              </span>
                            )}
                            <ChevronDown size={12} className={`transition-transform duration-150 ${isSignalsDropdownOpen ? 'rotate-180' : ''}`} />
                          </button>

                          {/* Popover Liste des Signaux */}
                          {isSignalsDropdownOpen && (
                            <div role="menu" className="absolute left-0 top-full mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                              <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                <span>Signaux Moteur</span>
                                <span>{activeSignalsCount} actif{activeSignalsCount > 1 ? 's' : ''}</span>
                              </div>
                              {quickSignalFilters.map(sig => (
                                <button
                                  key={sig.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={sig.toggle}
                                  disabled={sig.disabled}
                                  title={sig.title || sig.longLabel}
                                  className={`w-full min-h-[36px] flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors text-left ${
                                    sig.disabled
                                      ? 'opacity-40 cursor-not-allowed text-slate-400'
                                      : sig.active
                                        ? sig.activeDropdownClass
                                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    {sig.dropdownIcon}
                                    <span className="text-[11px] font-bold">{sig.longLabel}</span>
                                  </div>
                                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                    {sig.count}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {quickSignalFilters.map(sig => (
                            <button
                              key={sig.id}
                              type="button"
                              onClick={sig.toggle}
                              disabled={sig.disabled}
                              title={sig.title || sig.longLabel}
                              className={`h-8 flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold border shrink-0 transition-colors ${
                                sig.disabled
                                  ? 'opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-400'
                                  : sig.active
                                    ? sig.activeDirectClass
                                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              {sig.icon}
                              <span>{sig.label}</span>
                              <span className="text-[10px] font-mono opacity-80">({sig.count})</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    {!isMatrixView && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentMainView('matrix');
                          if (selectedLeague.id === 'TICKETS') {
                            setSelectedLeague(availableLeagues[0] || ALL_LEAGUES_DEFAULT);
                          }
                        }}
                        className="h-9 lg:hidden px-2 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 transition-colors"
                      >
                        ← Matrice ({sessionData?.matches?.length || 0})
                      </button>
                    )}

                    {/* Outils contextuels Matrix */}
                    {isMatrixView && (
                      <>
                        {/* FILTRES */}
                        <button
                          type="button"
                          onClick={() => setIsFilterDrawerOpen(true)}
                          className={`h-9 lg:h-8 min-w-[36px] lg:min-w-0 flex items-center justify-center gap-1.5 px-2 lg:px-2.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            activeFiltersCount > 0
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
                              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                          title="Ouvrir les dimensions analytiques (Filtres avancés)"
                          aria-label="Filtres avancés"
                        >
                          <Filter size={14} className={activeFiltersCount > 0 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400'} />
                          <span className="hidden sm:inline lg:hidden xl:inline">FILTRES</span>
                          {activeFiltersCount > 0 && (
                            <span className="px-1 rounded-full text-[9px] font-mono bg-emerald-500 text-white font-bold leading-tight">
                              {activeFiltersCount}
                            </span>
                          )}
                        </button>

                        {/* Mobile BatchDateBar */}
                        <div className="lg:hidden">
                          <BatchDateBar
                            availableDates={availableDates}
                            selectedDate={selectedDate}
                            onSelectDate={setSelectedDate}
                            dateCounts={dateCounts}
                            totalMatchesCount={leagueMatches.length}
                            isMobile={true}
                          />
                        </div>

                        {/* Recherche Repliable (Desktop uniquement) */}
                        <div className="hidden lg:block relative" ref={searchContainerRef}>
                          <button
                            ref={searchTriggerBtnRef}
                            type="button"
                            onClick={() => setSearchPopoverOpen(prev => !prev)}
                            className={`h-8 w-8 flex items-center justify-center rounded-lg border transition-colors relative ${
                              searchQuery.trim() !== '' || searchPopoverOpen
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                            aria-label="Rechercher une équipe"
                            aria-expanded={searchPopoverOpen}
                            title={searchQuery.trim() ? `Recherche active : "${searchQuery}"` : "Rechercher une équipe"}
                          >
                            <Search size={15} />
                            {searchQuery.trim() !== '' && (
                              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 animate-pulse" />
                            )}
                          </button>

                          {/* Popover ancré */}
                          {searchPopoverOpen && (
                            <div className="fixed left-3 right-3 top-[60px] max-w-[340px] mx-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-72 md:w-80 sm:max-w-[calc(100vw-24px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                              <div className="relative flex items-center">
                                <Search size={15} className="absolute left-3 text-slate-400 dark:text-slate-500" />
                                <input
                                  ref={searchInputRef}
                                  type="text"
                                  placeholder="Chercher une équipe..."
                                  value={searchQuery}
                                  onChange={(e) => setSearchQuery(e.target.value)}
                                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg py-2 pl-9 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-mono"
                                />
                                {searchQuery && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSearchQuery('');
                                      searchInputRef.current?.focus();
                                    }}
                                    className="absolute right-2 p-1 text-slate-400 hover:text-rose-500 transition-colors"
                                    aria-label="Effacer la recherche"
                                  >
                                    <X size={14} />
                                  </button>
                                )}
                              </div>
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[10px] text-slate-400 font-mono">
                                <span>Touche Esc pour fermer</span>
                                {searchQuery && (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                    {filteredMatches.length} match{filteredMatches.length > 1 ? 's' : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="hidden lg:block h-4 w-px bg-slate-200/80 dark:bg-slate-800 shrink-0" />
                      </>
                    )}

                    {/* Accès permanents : PI Advanced & PI Light */}
                    {hasPiAdvanced && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentMainView('prediction_intelligence');
                          setSelectedMatch(null);
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        aria-current={currentMainView === 'prediction_intelligence' ? 'page' : undefined}
                        className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 ${
                          currentMainView === 'prediction_intelligence'
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                        title="Prediction Intelligence Advanced (Analyst)"
                      >
                        <BrainCircuit size={14} className={currentMainView === 'prediction_intelligence' ? 'text-white shrink-0' : 'text-emerald-500 shrink-0'} />
                        <span>PI Advanced</span>
                      </button>
                    )}

                    {hasPiLight && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentMainView('prediction_intelligence_light');
                          setSelectedMatch(null);
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        aria-current={currentMainView === 'prediction_intelligence_light' ? 'page' : undefined}
                        className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 ${
                          currentMainView === 'prediction_intelligence_light'
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                        title="Prediction Intelligence Light (P3)"
                      >
                        <Zap size={14} className={currentMainView === 'prediction_intelligence_light' ? 'text-white shrink-0' : 'text-emerald-500 shrink-0'} />
                        <span>PI Light</span>
                      </button>
                    )}

                    {hasStatisticalIntelligence && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentMainView('statistical_intelligence');
                          setSelectedMatch(null);
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        aria-current={currentMainView === 'statistical_intelligence' ? 'page' : undefined}
                        className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 ${
                          currentMainView === 'statistical_intelligence'
                            ? 'bg-sky-600 border-sky-500 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-500/40 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                        title="Statistical Intelligence (SS-3G Shadow · WEB-019)"
                      >
                        <LineChart size={14} className={currentMainView === 'statistical_intelligence' ? 'text-white shrink-0' : 'text-sky-500 shrink-0'} />
                        <span>Stat. Intel</span>
                      </button>
                    )}

                    {hasCtsoIntelligence && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentMainView('ctso_intelligence');
                          setSelectedMatch(null);
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        aria-current={currentMainView === 'ctso_intelligence' ? 'page' : undefined}
                        className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 ${
                          currentMainView === 'ctso_intelligence'
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                        title="CTSO Structured Intelligence (WEB-025 · EVAL-002/C5)"
                      >
                        <Layers size={14} className={currentMainView === 'ctso_intelligence' ? 'text-white shrink-0' : 'text-emerald-500 shrink-0'} />
                        <span>CTSO Intel</span>
                      </button>
                    )}

                    {/* FAV */}
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentMainView('favorites');
                        setSelectedMatch(null);
                        if (window.innerWidth < 1024) setSidebarOpen(false);
                      }}
                      aria-current={currentMainView === 'favorites' ? 'page' : undefined}
                      className={`h-9 lg:h-8 min-w-[36px] lg:min-w-0 flex items-center justify-center gap-1.5 px-2 lg:px-2.5 rounded-lg text-[11px] font-semibold uppercase tracking-wide border transition-colors shrink-0 ${
                        currentMainView === 'favorites'
                          ? 'bg-amber-500 border-amber-400 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-400/50'
                      }`}
                      title={`Favoris (${totalFavoritesCount} enregistrés)`}
                      aria-label={`Mes favoris (${totalFavoritesCount})`}
                    >
                      <Star size={14} className={currentMainView === 'favorites' ? 'fill-white text-white shrink-0' : 'text-amber-500 fill-amber-500 shrink-0'} />
                      <span className="hidden sm:inline">FAV</span>
                      <span className={`text-[10px] font-mono font-bold px-1 rounded leading-tight ${
                        currentMainView === 'favorites'
                          ? 'bg-white/25 text-white'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                      }`}>
                        {totalFavoritesCount}
                      </span>
                    </button>

                    {/* HUB */}
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentMainView('hub');
                        setSelectedLeague(MASTER_HUB_LEAGUE);
                        setSelectedMatch(null);
                        if (window.innerWidth < 1024) setSidebarOpen(false);
                      }}
                      aria-current={isHubActive ? 'page' : undefined}
                      className={`h-9 lg:h-8 min-w-[36px] lg:min-w-0 flex items-center justify-center gap-1.5 px-2 lg:px-2.5 rounded-lg text-[11px] font-semibold uppercase tracking-wide border transition-colors shrink-0 ${
                        isHubActive
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/50'
                      }`}
                      title="Master HUB (Tickets & Sélections TITANIUM)"
                      aria-label="Master Hub"
                    >
                      <Trophy size={14} className={isHubActive ? 'text-white shrink-0' : 'text-emerald-500 shrink-0'} />
                      <span className="hidden sm:inline">HUB</span>
                    </button>

                    <div className="hidden lg:block h-4 w-px bg-slate-200/80 dark:bg-slate-800 shrink-0" />

                    {/* Thème Toggle */}
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="h-9 w-9 lg:h-8 lg:w-8 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors bg-white dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shrink-0"
                      aria-label="Changer de thème"
                    >
                      {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                    </button>
                  </div>
            </div>
          </div>
        </header>

        {/* Active Filters Chips Bar (Desktop) */}
        {selectedLeague.id !== 'TICKETS' && currentMainView === 'matrix' && activeFiltersCount > 0 && (
          <div className="hidden lg:flex items-center gap-2 px-6 py-2 bg-slate-100/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-xs shrink-0 overflow-x-auto no-scrollbar">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono shrink-0">
              Filtres actifs ({activeFiltersCount}) :
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {activeFilterChips.map(chip => (
                <button
                  key={chip.subKey ? `${chip.key}-${chip.subKey}` : chip.key}
                  onClick={() => handleToggleFilter(chip.key, chip.subKey)}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-rose-500/10 hover:text-rose-500 hover:border-rose-500/30 transition-colors group"
                  title="Cliquer pour retirer ce filtre"
                >
                  <span>{chip.label}</span>
                  <X size={10} className="group-hover:scale-110 transition-transform" />
                </button>
              ))}
            </div>
            <button
              onClick={handleResetFilters}
              className="ml-auto text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-rose-500 transition-colors shrink-0 underline underline-offset-2"
            >
              Tout effacer
            </button>
          </div>
        )}

        {/* Session Warnings Banner */}
        {showWarningBanner && sessionMetadata && (sessionMetadata.warnings?.length > 0 || sessionMetadata.missingSources?.length > 0) && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 shrink-0">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0 text-amber-500" />
              <span>Session Warning: {[...sessionMetadata.warnings, ...sessionMetadata.missingSources.map(s => `Missing: ${s}`)].join(' • ')}</span>
            </div>
            <button onClick={() => setShowWarningBanner(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Storage Persistence Warning Banner */}
        {persistenceWarning && (
          <div className="bg-rose-500/10 border-b border-rose-500/20 px-4 py-2 flex items-center justify-between text-xs text-rose-700 dark:text-rose-400 shrink-0 z-30">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <AlertTriangle size={14} className="shrink-0 text-rose-500" />
              <span className="truncate">
                Attention : Le stockage local est saturé ou inaccessible. Vos favoris risquent d'être perdus au rechargement.
              </span>
              <button
                type="button"
                onClick={() => downloadFavoritesBackup()}
                className="ml-2 px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px] hover:bg-rose-700 transition-colors shrink-0"
              >
                Sauvegarder JSON
              </button>
            </div>
            <button
              type="button"
              onClick={dismissPersistenceWarning}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-2"
              aria-label="Fermer l'avertissement"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Sticky Filters: Quick Bar stays at the top on Mobile when viewing match list, hidden when match dashboard, MASTER HUB or MES FAVORIS is open */}
        <div className={`sticky top-0 z-40 lg:z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 py-1.5 shadow-sm dark:shadow-[0_6px_20px_rgba(0,0,0,0.65)] lg:hidden transition-colors duration-300 ${selectedMatch || selectedLeague.id === 'TICKETS' || currentMainView !== 'matrix' ? 'hidden' : 'block'}`}>
          {/* Étage 1 : Champ de recherche prioritaire mobile (hauteur tactile ~44px, police 16px sur smartphone) */}
          <div className="px-2.5 sm:px-4 pt-1 pb-1.5">
            <div className="relative flex items-center">
              <Search
                className="absolute left-3 text-slate-400 dark:text-slate-500 pointer-events-none shrink-0"
                size={18}
              />
              <input
                ref={mobileSearchInputRef}
                type="search"
                inputMode="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                placeholder="Rechercher un match ou une équipe..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full h-11 min-h-[44px] bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-9 text-[16px] text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-sans"
                aria-label="Rechercher un match ou une équipe"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    mobileSearchInputRef.current?.focus();
                  }}
                  className="absolute right-1 w-9 h-9 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-rose-500 active:text-rose-600 transition-colors"
                  aria-label="Effacer la recherche"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Mobile Quick Bar with Fixed FILTRES Button */}
          <div className="flex items-center gap-1.5 px-2.5 sm:px-4">
            {/* Scrollable Quick Filter Pills */}
            <div className="flex-1 min-w-0 flex gap-1.5 overflow-x-auto no-scrollbar snap-x pb-0.5">
              <SuperSignalsQuickPopover
                filtersState={filtersState}
                onApplyPreset={handleApplySuperSignalPreset}
                onOpenRefine={() => setIsFilterDrawerOpen(true)}
                baseMatches={baseMatches}
                filteredUniqueCount={filteredUniqueCount}
                filterContext={filterContext}
                variant="mobile"
                isMobileExpanded={isMobileSsQuickOpen}
                onToggleMobileExpanded={() => setIsMobileSsQuickOpen(prev => !prev)}
              />
              {[
                {
                  id: 'late', label: `Buts tardifs (${lateActive ? filteredUniqueCount : lateWhatIf})`,
                  icon: <Clock size={12} />, active: lateActive,
                  disabled: !lateActive && lateWhatIf === 0,
                  toggle: () => handleToggleFilter('lateGameTypes'),
                  activeClass: 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                },
                {
                  id: 'squadAlerts',
                  label: `Alertes effectif (${squadCountLabel})`,
                  title: squadAvailability.title,
                  icon: <AlertTriangle size={12} />,
                  active: filtersState.squadAlertsOnly,
                  disabled: !filtersState.squadAlertsOnly && (!squadAvailability.ready || squadAlertsWhatIf === 0),
                  toggle: () => handleToggleFilter('squadAlertsOnly'),
                  activeClass: 'bg-amber-600 border-amber-500 text-white shadow-sm'
                },
                {
                  id: 'falseFav',
                  label: `Faux favori (${filtersState.falseFavoriteAlertOnly ? filteredUniqueCount : falseFavWhatIf})`,
                  icon: <Target size={12} />,
                  active: filtersState.falseFavoriteAlertOnly,
                  disabled: !filtersState.falseFavoriteAlertOnly && falseFavWhatIf === 0,
                  toggle: () => handleToggleFilter('falseFavoriteAlertOnly'),
                  activeClass: 'bg-rose-600 border-rose-500 text-white shadow-sm'
                },
                {
                  id: 'kill',
                  label: filtersState.killSwitchActiveOnly ? `Kill-Switch (${filteredUniqueCount})` : `Kill-Switch (${killSwitchWhatIf})`,
                  icon: <AlertTriangle size={12} />,
                  active: filtersState.killSwitchActiveOnly,
                  disabled: !filtersState.killSwitchActiveOnly && killSwitchWhatIf === 0,
                  toggle: () => handleToggleFilter('killSwitchActiveOnly'),
                  activeClass: 'bg-rose-600 border-rose-500 text-white shadow-sm'
                },
              ].map(sig => (
                <button
                  key={sig.id}
                  onClick={sig.toggle}
                  disabled={sig.disabled}
                  title={sig.title || sig.label}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[9px] transition-all font-bold border shrink-0 snap-start ${
                    sig.disabled
                      ? 'opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                      : sig.active
                        ? `${sig.activeClass} shadow-sm`
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {sig.icon}
                  <span>{sig.label}</span>
                </button>
              ))}
            </div>

            {/* Subtle Divider */}
            <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

            {/* Mobile Fixed Button to open Advanced Drawer */}
            <button
              onClick={() => setIsFilterDrawerOpen(true)}
              className={`shrink-0 flex items-center gap-1 px-2 py-1 rounded-md text-[9px] transition-all font-bold border shadow-sm ${
                activeFiltersCount > 0
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-600 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Filter size={12} className={activeFiltersCount > 0 ? 'text-slate-800 dark:text-slate-200' : ''} />
              <span>FILTRES</span>
              {activeFiltersCount > 0 && (
                <span className="px-1 py-0.2 rounded-full text-[8px] font-mono bg-emerald-500 text-white font-bold">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>

          {/* Temporary Mobile Super Signals Quick Row (only visible when expanded) */}
          <SuperSignalsMobileQuickRow
            isOpen={isMobileSsQuickOpen}
            filtersState={filtersState}
            onApplyPreset={handleApplySuperSignalPreset}
            onOpenRefine={() => setIsFilterDrawerOpen(true)}
            onClose={() => setIsMobileSsQuickOpen(false)}
            baseMatches={baseMatches}
            filterContext={filterContext}
          />

          {/* Mobile Active Chips */}
          {activeFiltersCount > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pt-1 snap-x">
              <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 font-mono shrink-0 snap-start">
                Filtres ({activeFiltersCount}) :
              </span>
              {activeFilterChips.map(chip => (
                <button
                  key={chip.subKey ? `${chip.key}-${chip.subKey}` : chip.key}
                  onClick={() => handleToggleFilter(chip.key, chip.subKey)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0 snap-start"
                >
                  <span>{chip.label}</span>
                  <X size={9} />
                </button>
              ))}
              <button
                onClick={handleResetFilters}
                className="text-[9px] font-bold uppercase tracking-wider text-slate-500 hover:text-rose-500 transition-colors shrink-0 underline underline-offset-2 ml-1 snap-start"
              >
                Effacer
              </button>
            </div>
          )}
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
          {currentMainView === 'favorites' ? (
            <>
              {selectedMatch && (
                <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 custom-scrollbar transition-colors duration-300 p-4 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-8 w-full">
                  <MatchDashboard
                    match={selectedMatch}
                    leagueReport={selectedMatchReport}
                    sessionId={sessionMetadata?.sessionId}
                    onClose={handleCloseMatch}
                    tpiMatchData={selectedMatch ? tpiSession.snapshot.byMatchKey.get(getTpiMatchKey(selectedMatch)) || null : null}
                    tpiSessionStatus={tpiSession.status}
                    tpiNow={tpiSession.now}
                    tpiRefresh={tpiSession.refresh}
                    requestedTab={requestedTab}
                    onConsumeRequestedTab={handleConsumeRequestedTab}
                    onOpenInSie={hasStatisticalIntelligence ? handleOpenMatchInSie : null}
                    onOpenInCtso={hasCtsoIntelligence ? handleOpenMatchInCtso : null}
                    ctsoIndex={ctsoDataset?.index || null}
                  />
                </div>
              )}
              <div className={selectedMatch ? 'hidden' : 'flex-1 flex flex-col min-h-0 h-full'}>
                <FavoritesView
                  currentMatches={sessionData?.matches || []}
                  currentTickets={ticketsData}
                  sessionMetadata={sessionMetadata}
                  onNavigateToMatch={(match) => handleNavigateToMatch(match)}
                  onNavigateToMatrix={() => {
                    setCurrentMainView('matrix');
                    if (selectedLeague.id === 'TICKETS') setSelectedLeague(availableLeagues[0] || ALL_LEAGUES_DEFAULT);
                  }}
                  onNavigateToHub={() => {
                    setCurrentMainView('hub');
                    setSelectedLeague(MASTER_HUB_LEAGUE);
                  }}
                />
              </div>
            </>
          ) : currentMainView === 'ctso_intelligence' ? (
            <div className="flex-1 overflow-y-auto p-2 lg:p-3 custom-scrollbar bg-slate-100/90 dark:bg-slate-950 transition-colors duration-300">
              {ctsoDataset?.error ? (
                <div role="alert" className="text-sm text-rose-500">{ctsoDataset.error}</div>
              ) : ctsoDataset?.index ? (
                <Suspense fallback={<div className="p-6 text-xs text-slate-500 font-mono">Chargement CTSO Intelligence…</div>}>
                  <CtsoIntelligenceView
                    index={ctsoDataset.index}
                    coreSession={{
                      loading,
                      sessionId: sessionMetadata?.sessionId || null,
                      runId: sessionMetadata?.runId || null,
                      sourceMatrixSha256: sessionMetadata?.sourceMatrixSha256 || null,
                      sourceBatchSha256: sessionMetadata?.sourceBatchSha256 || null,
                    }}
                    ss3gIndex={ss3gDataset?.index || null}
                    coreMatches={sessionData?.matches || []}
                    initialNavigation={ctsoInitialNavigation}
                    onConsumeInitialNavigation={handleConsumeCtsoNavigation}
                    onNavigateToCoreMatch={(match) => handleNavigateToMatch(match)}
                    onOpenInSie={hasStatisticalIntelligence ? handleOpenMatchInSie : null}
                  />
                </Suspense>
              ) : (
                <div role="status" className="text-sm text-slate-500">Dataset CTSO Intelligence indisponible.</div>
              )}
            </div>
          ) : currentMainView === 'statistical_intelligence' ? (
            <div className="flex-1 overflow-y-auto p-2 lg:p-3 custom-scrollbar bg-slate-100/90 dark:bg-slate-950 transition-colors duration-300">
              {ss3gDataset?.error ? (
                <div role="alert" className="text-sm text-rose-500">{ss3gDataset.error}</div>
              ) : ss3gDataset?.index ? (
                <StatisticalIntelligenceView
                  index={ss3gDataset.index}
                  coreSession={{
                    loading,
                    sessionId: sessionMetadata?.sessionId || null,
                    runId: sessionMetadata?.runId || null,
                    sourceMatrixSha256: sessionMetadata?.sourceMatrixSha256 || null
                  }}
                  coreMatches={sessionData?.matches || []}
                  piLightIndex={piDatasets.light?.index || null}
                  piAdvancedIndex={piDatasets.advanced?.index || null}
                  tpiStatus={tpiSession?.status || null}
                  initialNavigation={siInitialNavigation}
                  onConsumeInitialNavigation={handleConsumeSiNavigation}
                />
              ) : (
                <div role="status" className="text-sm text-slate-500">Dataset Statistical Intelligence indisponible.</div>
              )}
            </div>
          ) : currentMainView === 'prediction_intelligence_light' ? (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:pt-4 lg:pb-10 lg:px-8 custom-scrollbar bg-slate-100/90 dark:bg-slate-950 transition-colors duration-300">
              {piDatasets.light?.error ? (
                <div role="alert" className="text-sm text-rose-500">{piDatasets.light.error}</div>
              ) : piDatasets.light?.index ? (
                <PredictionLightView
                  index={piDatasets.light.index}
                  coreSession={{
                    loading,
                    sessionId: sessionMetadata?.sessionId || null,
                    runId: sessionMetadata?.runId || null,
                    attemptId: sessionMetadata?.attemptId || null,
                    sourceMatrixSha256: sessionMetadata?.sourceMatrixSha256 || null
                  }}
                />
              ) : (
                <div role="status" className="text-sm text-slate-500">Dataset Prediction Intelligence Light indisponible.</div>
              )}
            </div>
          ) : currentMainView === 'prediction_intelligence' ? (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:pt-4 lg:pb-10 lg:px-8 custom-scrollbar bg-slate-100/90 dark:bg-slate-950 transition-colors duration-300">
              <PredictionIntelligenceView
                coreSession={{
                  loading,
                  sessionId: sessionMetadata?.sessionId || null,
                  runId: sessionMetadata?.runId || null,
                  sourceMatrix: sessionMetadata?.sourceMatrix || null,
                  sourceMatrixSha256: sessionMetadata?.sourceMatrixSha256 || null,
                  attemptId: sessionMetadata?.attemptId || null,
                  attemptIdProvenance: sessionMetadata?.attemptIdProvenance || 'UNAVAILABLE'
                }}
                onNavigateToCoreTickets={() => {
                  setCurrentMainView('hub');
                  setSelectedLeague(MASTER_HUB_LEAGUE);
                }}
              />
            </div>
          ) : currentMainView === 'hub' || selectedLeague.id === 'TICKETS' ? (
             <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:pt-3 lg:pb-10 lg:px-8 custom-scrollbar bg-slate-100/90 dark:bg-slate-950 transition-colors duration-300">
               <TicketsView
                 assembled={ticketsData.assembled}
                 finals={ticketsData.finals}
                 loading={ticketsData.loading}
                 onNavigateToMatch={handleNavigateToMatch}
               />
             </div>
          ) : (
            <>
              <div className={`
                border-r border-slate-200 dark:border-slate-800 flex-col bg-white/50 dark:bg-slate-950/50 transition-all duration-300 ease-in-out overflow-hidden shrink-0 h-full
                ${selectedMatch ? 'hidden lg:flex' : 'flex'}
                ${matchListOpen ? 'w-full lg:w-80 opacity-100' : 'w-full lg:w-0 lg:border-r-0 lg:opacity-0'}
              `}>
                <div className="w-full lg:w-80 flex flex-col h-full min-h-0">
                  {/* Bandeau informatif : Championnat + Compteur de matchs (masqué pendant le défilement sur mobile) */}
                  <div className={`
                    px-4 border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/30 flex justify-between items-center shrink-0 overflow-hidden
                    transition-all duration-200 ease-in-out
                    ${isMatchListScrolled
                      ? 'max-h-0 py-0 opacity-0 border-b-0 lg:max-h-20 lg:py-2.5 lg:opacity-100 lg:border-b'
                      : 'max-h-20 py-2.5 opacity-100 border-b'
                    }
                  `}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      {selectedLeague.id !== 'ALL' && selectedLeague.id !== 'TICKETS' && (
                        <LeagueLogo league={selectedLeague.code || selectedLeague.name} size="sm" className="shrink-0" />
                      )}
                      <div>
                        <h2 className="font-bold text-slate-900 dark:text-slate-200 text-xs tracking-tight truncate">
                          {getLeagueDisplayName(selectedLeague.name || selectedLeague.code)}
                        </h2>
                        <p className="text-[9px] text-slate-500 font-mono tracking-tighter">
                          {filteredMatches.length} MATCHES FOUND
                        </p>
                      </div>
                    </div>
                    {sessionData && <div className="text-[9px] uppercase font-mono tracking-tighter text-emerald-600 dark:text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">Synchronized</div>}
                  </div>

                <div className="flex-1 flex flex-col min-h-0 relative">
                  {loading ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-500 bg-white/50 dark:bg-slate-950/50 backdrop-blur-sm z-10">
                      <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-[10px] uppercase tracking-widest font-mono">Loading Matrix...</span>
                    </div>
                  ) : error ? (
                    <div className="p-4 border border-rose-500/30 bg-rose-500/10 rounded-xl text-rose-600 dark:text-rose-400 text-sm flex flex-col gap-2 shadow-inner m-4">
                      <span className="font-bold uppercase tracking-wider text-xs">System Error</span>
                      <span className="text-xs leading-relaxed opacity-90">{error}</span>
                    </div>
                  ) : (
                    <MatchList
                      matches={filteredMatches}
                      selectedMatch={selectedMatch}
                      onSelectMatch={handleSelectMatch}
                      isScrolled={isMatchListScrolled}
                      onScrollChange={setIsMatchListScrolled}
                      tpiAlertsByMatchKey={tpiSession.snapshot.byMatchKey}
                      onOpenMatchTeams={handleOpenMatchTeams}
                    />
                  )}
                </div>
              </div>
              </div>

              {/* Match Dashboard Area */}
              <div className={`
                flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 custom-scrollbar transition-colors duration-300
                ${!selectedMatch ? 'hidden lg:flex' : 'flex'}
              `}>
                {selectedMatch ? (
                  <div className="p-4 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-8 w-full">
                    <MatchDashboard
                      match={selectedMatch}
                      leagueReport={selectedMatchReport}
                      sessionId={sessionMetadata?.sessionId}
                      onClose={handleCloseMatch}
                      tpiMatchData={selectedMatch ? tpiSession.snapshot.byMatchKey.get(getTpiMatchKey(selectedMatch)) || null : null}
                      tpiSessionStatus={tpiSession.status}
                      tpiNow={tpiSession.now}
                      tpiRefresh={tpiSession.refresh}
                      requestedTab={requestedTab}
                      onConsumeRequestedTab={handleConsumeRequestedTab}
                      onOpenInSie={hasStatisticalIntelligence ? handleOpenMatchInSie : null}
                      onOpenInCtso={hasCtsoIntelligence ? handleOpenMatchInCtso : null}
                      ctsoIndex={ctsoDataset?.index || null}
                    />
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-5 p-8 h-full">
                    <div className="w-20 h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shadow-sm relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/5 to-transparent"></div>
                      <Activity size={32} className="text-slate-300 dark:text-slate-700 relative z-10" />
                    </div>
                    <div className="text-center max-w-xs">
                      <p className="font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest text-sm mb-2">Awaiting Selection</p>
                      <p className="text-xs text-slate-500 dark:text-slate-500 leading-relaxed font-mono">Select a match from the matrix to load its risk management dashboard and true probabilities.</p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Advanced Filters Drawer (Desktop slide-over & Mobile bottom sheet) */}
      <AdvancedFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filtersState={filtersState}
        onToggleFilter={handleToggleFilter}
        onResetSection={handleResetFilterSection}
        onResetFilters={handleResetFilters}
        baseMatches={baseMatches}
        filteredMatchesCount={filteredUniqueCount}
        activeFiltersCount={activeFiltersCount}
        filterContext={filterContext}
        tpiFilterAvailability={tpiSession.filterAvailability}
      />
    </div>
  );
}
