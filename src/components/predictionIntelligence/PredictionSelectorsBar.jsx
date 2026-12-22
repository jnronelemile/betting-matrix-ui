import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import { ChevronDown, Search, Check, Clock, X } from 'lucide-react';
import { Badge } from '../ui/Badge';
import {
  LeagueLogo,
  TeamLogo,
  getLeagueDisplayName,
  getLeagueCountryLabel
} from '../../utils/teamLogos';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import { classifyMatchTemporalStatus } from '../../utils/predictionIntelligenceLoader';
import {
  parseMatchupTeams,
  groupLeaguesCanonically
} from '../../utils/predictionIntelligencePresentation';

function useAdaptivePopoverGeometry(isOpen, triggerRef, headerRef) {
  const [geometry, setGeometry] = useState({
    placement: 'bottom',
    maxPopoverHeight: 480,
    maxListHeight: 420
  });

  const measure = useCallback(() => {
    if (!isOpen || !triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const margin = 14;
    const gap = 6;
    const spaceBelow = Math.max(0, Math.floor(vh - rect.bottom - margin - gap));
    const spaceAbove = Math.max(0, Math.floor(rect.top - margin - gap));
    const placement = spaceBelow < 260 && spaceAbove > spaceBelow ? 'top' : 'bottom';
    const rawAvailable = placement === 'top' ? spaceAbove : spaceBelow;
    const maxPopoverHeight = Math.max(180, rawAvailable);
    const headerH = headerRef.current ? Math.ceil(headerRef.current.getBoundingClientRect().height) : 50;
    const maxListHeight = Math.max(120, maxPopoverHeight - headerH - 4);

    setGeometry((prev) =>
      prev.placement === placement &&
      prev.maxPopoverHeight === maxPopoverHeight &&
      prev.maxListHeight === maxListHeight
        ? prev
        : { placement, maxPopoverHeight, maxListHeight }
    );
  }, [isOpen, triggerRef, headerRef]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measure();
  }, [isOpen, measure]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;
    const rafMeasure = () => {
      window.requestAnimationFrame(measure);
    };
    window.addEventListener('resize', rafMeasure);
    window.addEventListener('scroll', rafMeasure, true);
    return () => {
      window.removeEventListener('resize', rafMeasure);
      window.removeEventListener('scroll', rafMeasure, true);
    };
  }, [isOpen, measure]);

  return geometry;
}

function handlePopoverArrowKeyDown(e, popoverEl, searchEl) {
  if (!popoverEl) return;
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const options = Array.from(popoverEl.querySelectorAll('button[data-selector-option="true"]'));
  if (options.length === 0) return;

  const activeIdx = options.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    const nextIdx = activeIdx < 0 ? 0 : Math.min(options.length - 1, activeIdx + 1);
    options[nextIdx]?.focus();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (activeIdx <= 0) {
      searchEl?.focus();
    } else {
      options[activeIdx - 1]?.focus();
    }
  }
}

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

const COVERAGE_BADGE_VARIANT = {
  COMPOSED: 'success',
  SEALED_NOT_COMPOSED: 'warning',
  PENDING_IN_SCOPE: 'info',
  OUTSIDE_SCOPE: 'default'
};

const COMPACT_TEMPORAL_DOT = {
  UPCOMING: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  ESTIMATED_LIVE: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  PAST_KICKOFF: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-400/25',
  SCHEDULE_UNAVAILABLE: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
};

/**
 * Sélecteur structuré de matchs mutualisé entre PI Advanced (`density="default"`)
 * et PI Light (`density="compact"`).
 * Préserve la recherche instantanée, la navigation clavier (↑/↓/Esc), les logos d'équipes,
 * l'horaire, les badges temporels et la géométrie adaptative sans aucune nouvelle dépendance.
 */
export function MatchSelectorPopover({
  visibleMatches = [],
  allMatchesCount = null,
  selectedMatchId = 'ALL',
  allValue = 'ALL',
  onSelectMatch,
  predictionCountsByMatch = null,
  countUnitLabel = 'préd.',
  matchOverlaysByMatchId = null,
  disabled = false,
  nowMs = Date.now(),
  density = 'default', // 'default' (PI Advanced) | 'compact' (PI Light)
  showLeagueInOption = false,
  allOptionLabel = null,
  placeholderLabel = null,
  ariaLabel = 'Sélectionner un match',
  isOpenExternal = undefined,
  onOpenChange = null
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [matchQuery, setMatchQuery] = useState('');
  const matchOpen = isOpenExternal !== undefined ? isOpenExternal : internalOpen;

  const setMatchOpen = useCallback(
    updater => {
      const next = typeof updater === 'function' ? updater(matchOpen) : updater;
      if (isOpenExternal === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [matchOpen, isOpenExternal, onOpenChange]
  );

  const matchRef = useRef(null);
  const matchBtnRef = useRef(null);
  const matchPopoverRef = useRef(null);
  const matchHeaderRef = useRef(null);
  const matchSearchRef = useRef(null);

  const matchGeometry = useAdaptivePopoverGeometry(matchOpen, matchBtnRef, matchHeaderRef);

  useEffect(() => {
    if (!matchOpen) return undefined;
    const handleClickOutside = e => {
      if (matchRef.current && !matchRef.current.contains(e.target)) {
        setMatchOpen(false);
      }
    };
    const handleKeyDown = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMatchOpen(false);
        setTimeout(() => matchBtnRef.current?.focus(), 0);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [matchOpen, setMatchOpen]);

  useEffect(() => {
    if (matchOpen) {
      setTimeout(() => matchSearchRef.current?.focus(), 0);
    }
  }, [matchOpen]);

  const isAllSelected = selectedMatchId === allValue || !selectedMatchId;
  const totalCount = allMatchesCount ?? visibleMatches.length;

  const filteredMatchOptions = useMemo(() => {
    const q = matchQuery.trim().toLowerCase();
    return visibleMatches.filter(m => {
      if (!q) return true;
      return [m.matchup, m.match_id, m.league, m.league ? getLeagueDisplayName(m.league) : '']
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [visibleMatches, matchQuery]);

  const selectedMatchObj = useMemo(() => {
    if (isAllSelected) return null;
    return visibleMatches.find(m => m.match_id === selectedMatchId) || null;
  }, [visibleMatches, selectedMatchId, isAllSelected]);

  const selectedMatchTeams = useMemo(
    () => (selectedMatchObj ? parseMatchupTeams(selectedMatchObj.matchup) : null),
    [selectedMatchObj]
  );

  const compact = density === 'compact';

  return (
    <div className="min-w-0 relative" ref={matchRef}>
      <button
        ref={matchBtnRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={matchOpen}
        aria-haspopup="listbox"
        data-active={matchOpen || !isAllSelected ? 'true' : 'false'}
        disabled={disabled}
        onClick={() => setMatchOpen(prev => !prev)}
        className={`pi-control-field w-full ${compact ? 'h-9 px-2.5' : 'h-8 sm:h-9 px-2 sm:px-2.5'} flex items-center justify-between gap-1.5 text-left text-xs`}
      >
        {selectedMatchObj && selectedMatchTeams ? (
          <div className="flex items-center gap-1.5 min-w-0">
            {!compact && (
              <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] shrink-0">
                Match
              </span>
            )}
            <TeamLogo teamName={selectedMatchTeams.homeTeam} league={selectedMatchObj.league} size="xs" className="shrink-0" />
            <span className="font-bold text-[var(--pi-text-primary)] truncate text-[11.5px] sm:text-xs">
              {selectedMatchTeams.homeTeam}
            </span>
            <span className="text-[10px] text-[var(--pi-text-muted)] shrink-0">vs</span>
            <TeamLogo teamName={selectedMatchTeams.awayTeam} league={selectedMatchObj.league} size="xs" className="shrink-0 hidden sm:inline-flex" />
            <span className="font-bold text-[var(--pi-text-primary)] truncate text-[11.5px] sm:text-xs">
              {selectedMatchTeams.awayTeam}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            {!compact && (
              <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] shrink-0">
                Match
              </span>
            )}
            <span className="font-semibold text-[var(--pi-text-primary)] truncate text-[11.5px] sm:text-xs">
              {disabled && placeholderLabel
                ? placeholderLabel
                : allOptionLabel || (compact ? `Tous les matchs (${visibleMatches.length})` : `Tous (${visibleMatches.length}/${totalCount})`)}
            </span>
          </div>
        )}
        <ChevronDown size={13} className={`text-[var(--pi-text-muted)] shrink-0 transition-transform ${matchOpen ? 'rotate-180' : ''}`} />
      </button>

      {matchOpen && (
        <div
          ref={matchPopoverRef}
          onKeyDown={e => handlePopoverArrowKeyDown(e, matchPopoverRef.current, matchSearchRef.current)}
          style={{ maxHeight: `${matchGeometry.maxPopoverHeight}px` }}
          className={`pi-popover-surface absolute left-0 right-0 sm:min-w-[320px] z-40 overflow-hidden flex flex-col ${
            matchGeometry.placement === 'top' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'
          }`}
        >
          <div ref={matchHeaderRef} className={`${compact ? 'p-1.5' : 'p-2'} border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] shrink-0`}>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
              <input
                ref={matchSearchRef}
                type="text"
                value={matchQuery}
                onChange={e => setMatchQuery(e.target.value)}
                placeholder="Rechercher une équipe ou un match..."
                aria-label="Rechercher un match"
                className="pi-control-field w-full h-8 pl-8 pr-7 text-xs placeholder:text-[var(--pi-text-dim)]"
              />
              {matchQuery && (
                <button
                  type="button"
                  onClick={() => setMatchQuery('')}
                  aria-label="Effacer recherche match"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div
            role="listbox"
            aria-label="Liste des matchs"
            style={{ maxHeight: `${matchGeometry.maxListHeight}px` }}
            className={`flex-1 min-h-0 overflow-y-auto ${compact ? 'p-1 divide-y divide-[var(--pi-border-subtle)]/60' : 'p-1.5 space-y-1'} custom-scrollbar`}
          >
            <button
              type="button"
              role="option"
              aria-selected={isAllSelected}
              data-selector-option="true"
              onClick={() => {
                onSelectMatch(allValue);
                setMatchOpen(false);
                setMatchQuery('');
              }}
              className={`w-full ${compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5'} rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                isAllSelected
                  ? 'pi-row-selected text-[var(--pi-text-primary)] font-bold'
                  : 'text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)] hover:text-[var(--pi-text-primary)]'
              }`}
            >
              <span>
                {allOptionLabel ||
                  (compact
                    ? `Tous les matchs (${visibleMatches.length})`
                    : `Tous les matchs visibles (${visibleMatches.length}/${totalCount})`)}
              </span>
              {isAllSelected && <Check size={13} style={{ color: 'var(--pi-tab-active)' }} />}
            </button>

            {filteredMatchOptions.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--pi-text-muted)]">Aucun match trouvé pour ce filtre.</div>
            ) : (
              filteredMatchOptions.map(m => {
                const active = m.match_id === selectedMatchId;
                const { homeTeam, awayTeam } = parseMatchupTeams(m.matchup);
                const st = classifyMatchTemporalStatus(m, nowMs);
                const dateStr = getMatchDisplayDate({ kickoff_utc: m.kickoff_utc, date: m.match_date }, { format: 'short' });
                const timeStr = getMatchDisplayTime({ kickoff_utc: m.kickoff_utc });
                const counts = predictionCountsByMatch ? predictionCountsByMatch.get(m.match_id) : null;
                const overlay = matchOverlaysByMatchId?.[m.match_id] || null;

                return (
                  <button
                    key={m.match_id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-selector-option="true"
                    onClick={() => {
                      onSelectMatch(m.match_id);
                      setMatchOpen(false);
                      setMatchQuery('');
                    }}
                    className={`w-full ${compact ? 'px-2 py-1.5 gap-0.5' : 'px-2.5 py-1.5 gap-1'} rounded-lg flex flex-col text-left text-xs transition-colors border ${
                      active
                        ? 'pi-row-selected border-[var(--pi-tab-active)]'
                        : 'border-transparent hover:bg-[var(--pi-bg-row-hover)]'
                    }`}
                  >
                    {/* Ligne 1 : Logos + Noms des équipes + coche active */}
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <TeamLogo teamName={homeTeam} league={m.league} size="xs" className="shrink-0" />
                        <span className="font-bold text-[var(--pi-text-primary)] truncate">{homeTeam}</span>
                        <span className="text-[10px] text-[var(--pi-text-muted)] shrink-0">vs</span>
                        <TeamLogo teamName={awayTeam} league={m.league} size="xs" className="shrink-0" />
                        <span className="font-bold text-[var(--pi-text-primary)] truncate">{awayTeam}</span>
                      </div>
                      {active && <Check size={13} style={{ color: 'var(--pi-tab-active)' }} className="shrink-0" />}
                    </div>

                    {/* Ligne 2 : Ligue (si multi-ligues), horaire, état temporel discret, compteur */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] leading-tight">
                      <div className="flex items-center gap-1.5 text-[var(--pi-text-muted)] min-w-0">
                        {showLeagueInOption && m.league && (
                          <span className="inline-flex items-center gap-1 text-[var(--pi-text-secondary)] font-medium truncate max-w-[110px]">
                            <LeagueLogo league={m.league} size="xs" className="shrink-0" />
                            <span className="truncate">{getLeagueDisplayName(m.league)}</span>
                          </span>
                        )}
                        {(dateStr || timeStr) && (
                          <span className="inline-flex items-center gap-1 font-mono shrink-0">
                            <Clock size={9.5} />
                            {[dateStr, timeStr].filter(Boolean).join(' · ')}
                          </span>
                        )}
                        {compact ? (
                          <span
                            className={`px-1.5 py-0 rounded border text-[9.5px] font-semibold shrink-0 ${
                              COMPACT_TEMPORAL_DOT[st.code] || COMPACT_TEMPORAL_DOT.PAST_KICKOFF
                            }`}
                          >
                            {st.label}
                          </span>
                        ) : (
                          <>
                            <Badge variant={TEMPORAL_VARIANT[st.code] || 'default'}>{st.label}</Badge>
                            {overlay?.coverage_status && (
                              <Badge variant={COVERAGE_BADGE_VARIANT[overlay.coverage_status] || 'default'}>
                                {overlay.coverage_status}
                              </Badge>
                            )}
                          </>
                        )}
                      </div>
                      {counts && (
                        <span className="font-mono text-[var(--pi-text-secondary)] shrink-0">
                          {typeof counts === 'object'
                            ? `${counts.filtered}/${counts.total} ${countUnitLabel}`
                            : `${counts} ${countUnitLabel}`}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function PredictionSelectorsBar({
  leagues = [],
  selectedSlug = '',
  onSelectLeague,
  visibleMatches = [],
  allMatchesCount = 0,
  selectedMatchId = 'ALL',
  onSelectMatch,
  predictionCountsByMatch = new Map(),
  matchOverlaysByMatchId = null,
  loadingLeague = false,
  leagueLoaded = false,
  nowMs,
  onOpenChange = null
}) {
  const [leagueOpen, setLeagueOpen] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [leagueQuery, setLeagueQuery] = useState('');

  const leagueRef = useRef(null);
  const leagueBtnRef = useRef(null);
  const leaguePopoverRef = useRef(null);
  const leagueHeaderRef = useRef(null);
  const leagueSearchRef = useRef(null);

  const leagueGeometry = useAdaptivePopoverGeometry(leagueOpen, leagueBtnRef, leagueHeaderRef);

  useEffect(() => {
    onOpenChange?.(leagueOpen || matchOpen);
  }, [leagueOpen, matchOpen, onOpenChange]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (leagueRef.current && !leagueRef.current.contains(e.target)) {
        setLeagueOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && leagueOpen) {
        setLeagueOpen(false);
        setTimeout(() => leagueBtnRef.current?.focus(), 0);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [leagueOpen]);

  useEffect(() => {
    if (leagueOpen) {
      setTimeout(() => leagueSearchRef.current?.focus(), 0);
    }
  }, [leagueOpen]);

  const selectedLeagueEntry = useMemo(
    () => leagues.find((l) => l.slug === selectedSlug) || null,
    [leagues, selectedSlug]
  );

  const groupedLeagues = useMemo(
    () =>
      groupLeaguesCanonically(leagues, {
        query: leagueQuery,
        getDisplayName: getLeagueDisplayName,
        getCountry: getLeagueCountryLabel
      }),
    [leagues, leagueQuery]
  );

  const selectedLeagueCountry = selectedLeagueEntry ? getLeagueCountryLabel(selectedLeagueEntry.league) : '';

  return (
    <div className="grid grid-cols-2 gap-2 relative">
      {/* 1. Sélecteur compact et structuré de Ligue */}
      <div className="min-w-0 md:relative" ref={leagueRef}>
        <button
          ref={leagueBtnRef}
          type="button"
          aria-label="Sélectionner une ligue Prediction Intelligence"
          aria-expanded={leagueOpen}
          aria-haspopup="listbox"
          data-active={leagueOpen ? 'true' : 'false'}
          onClick={() => {
            setLeagueOpen((prev) => !prev);
            setMatchOpen(false);
          }}
          className="pi-control-field w-full h-8 sm:h-9 px-2 sm:px-2.5 flex items-center justify-between gap-1.5 text-left text-xs"
        >
          {selectedLeagueEntry ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] shrink-0">
                Ligue
              </span>
              <LeagueLogo league={selectedLeagueEntry.league} size="xs" className="shrink-0" />
              <span className="font-bold text-[var(--pi-text-primary)] truncate text-[11.5px] sm:text-xs">
                {getLeagueDisplayName(selectedLeagueEntry.league)}
              </span>
              {selectedLeagueCountry && (
                <span className="text-[10.5px] text-[var(--pi-text-muted)] truncate hidden lg:inline">
                  · {selectedLeagueCountry}
                </span>
              )}
              <span className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10px] font-mono text-[var(--pi-text-secondary)] shrink-0">
                {selectedLeagueEntry.match_count} m.
              </span>
            </div>
          ) : (
            <span className="text-[var(--pi-text-muted)] text-xs truncate">Choisir une ligue...</span>
          )}
          <ChevronDown size={13} className={`text-[var(--pi-text-muted)] shrink-0 transition-transform ${leagueOpen ? 'rotate-180' : ''}`} />
        </button>

        {leagueOpen && (
          <div
            ref={leaguePopoverRef}
            onKeyDown={(e) => handlePopoverArrowKeyDown(e, leaguePopoverRef.current, leagueSearchRef.current)}
            style={{ maxHeight: `${leagueGeometry.maxPopoverHeight}px` }}
            className={`pi-popover-surface absolute left-0 right-0 z-40 overflow-hidden flex flex-col ${
              leagueGeometry.placement === 'top' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'
            }`}
          >
            <div ref={leagueHeaderRef} className="p-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] shrink-0">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
                <input
                  ref={leagueSearchRef}
                  type="text"
                  value={leagueQuery}
                  onChange={(e) => setLeagueQuery(e.target.value)}
                  placeholder="Rechercher ligue ou pays..."
                  aria-label="Rechercher une ligue"
                  className="pi-control-field w-full h-8 pl-8 pr-7 text-xs placeholder:text-[var(--pi-text-dim)]"
                />
                {leagueQuery && (
                  <button
                    type="button"
                    onClick={() => setLeagueQuery('')}
                    aria-label="Effacer recherche ligue"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            <div
              role="listbox"
              aria-label="Liste des ligues"
              style={{ maxHeight: `${leagueGeometry.maxListHeight}px` }}
              className="flex-1 min-h-0 overflow-y-auto p-2 custom-scrollbar"
            >
              {groupedLeagues.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--pi-text-muted)]">Aucune ligue trouvée.</div>
              ) : (
                groupedLeagues.map((grp, grpIndex) => (
                  <div
                    key={grp.id}
                    className={
                      grpIndex > 0
                        ? 'mt-2.5 pt-2.5 border-t border-[var(--pi-border-subtle)]'
                        : ''
                    }
                  >
                    <div className="px-2 py-1 mb-1 rounded-md bg-[var(--pi-bg-well)] text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-secondary)] flex items-center justify-between gap-2">
                      <span className="truncate">{grp.label}</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] text-[10px] font-mono font-bold text-[var(--pi-text-primary)] shrink-0">
                        {grp.items.length}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {grp.items.map((l) => {
                        const active = l.slug === selectedSlug;
                        const country = getLeagueCountryLabel(l.league);
                        return (
                          <button
                            key={l.slug}
                            type="button"
                            role="option"
                            aria-selected={active}
                            data-selector-option="true"
                            onClick={() => {
                              onSelectLeague(l.slug);
                              setLeagueOpen(false);
                              setLeagueQuery('');
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                              active
                                ? 'pi-row-selected text-[var(--pi-text-primary)] font-bold'
                                : 'text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)] hover:text-[var(--pi-text-primary)]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <LeagueLogo league={l.league} size="xs" className="shrink-0" />
                              <span className="truncate">{getLeagueDisplayName(l.league)}</span>
                              {country && (
                                <span className="text-[10px] text-[var(--pi-text-muted)] truncate">{country}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] text-[10px] font-mono text-[var(--pi-text-secondary)]">
                                {l.match_count} m.
                              </span>
                              {active && <Check size={13} style={{ color: 'var(--pi-tab-active)' }} />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Sélecteur structuré de Match (mutualisé via MatchSelectorPopover, rendu PI Advanced inchangé) */}
      <MatchSelectorPopover
        visibleMatches={visibleMatches}
        allMatchesCount={allMatchesCount}
        selectedMatchId={selectedMatchId}
        allValue="ALL"
        onSelectMatch={onSelectMatch}
        predictionCountsByMatch={predictionCountsByMatch}
        countUnitLabel="préd."
        matchOverlaysByMatchId={matchOverlaysByMatchId}
        disabled={loadingLeague || !leagueLoaded}
        nowMs={nowMs}
        density="default"
        isOpenExternal={matchOpen}
        onOpenChange={open => {
          setMatchOpen(open);
          if (open) setLeagueOpen(false);
        }}
      />
    </div>
  );
}
