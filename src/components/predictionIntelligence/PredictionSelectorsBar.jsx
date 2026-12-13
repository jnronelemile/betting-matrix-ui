import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  nowMs
}) {
  const [leagueOpen, setLeagueOpen] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [leagueQuery, setLeagueQuery] = useState('');
  const [matchQuery, setMatchQuery] = useState('');

  const leagueRef = useRef(null);
  const matchRef = useRef(null);
  const leagueSearchRef = useRef(null);
  const matchSearchRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (leagueRef.current && !leagueRef.current.contains(e.target)) {
        setLeagueOpen(false);
      }
      if (matchRef.current && !matchRef.current.contains(e.target)) {
        setMatchOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLeagueOpen(false);
        setMatchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (leagueOpen) {
      setTimeout(() => leagueSearchRef.current?.focus(), 0);
    }
  }, [leagueOpen]);

  useEffect(() => {
    if (matchOpen) {
      setTimeout(() => matchSearchRef.current?.focus(), 0);
    }
  }, [matchOpen]);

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

  const filteredMatchOptions = useMemo(() => {
    const q = matchQuery.trim().toLowerCase();
    return visibleMatches.filter((m) => {
      if (!q) return true;
      return [m.matchup, m.match_id].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [visibleMatches, matchQuery]);

  const selectedMatchObj = useMemo(() => {
    if (selectedMatchId === 'ALL') return null;
    return visibleMatches.find((m) => m.match_id === selectedMatchId) || null;
  }, [visibleMatches, selectedMatchId]);

  const selectedMatchTeams = useMemo(
    () => (selectedMatchObj ? parseMatchupTeams(selectedMatchObj.matchup) : null),
    [selectedMatchObj]
  );

  const selectedLeagueCountry = selectedLeagueEntry ? getLeagueCountryLabel(selectedLeagueEntry.league) : '';

  return (
    <div className="grid grid-cols-2 gap-2 relative">
      {/* 1. Sélecteur compact et structuré de Ligue */}
      <div className="min-w-0 md:relative" ref={leagueRef}>
        <button
          type="button"
          aria-label="Sélectionner une ligue Prediction Intelligence"
          aria-expanded={leagueOpen}
          onClick={() => {
            setLeagueOpen((prev) => !prev);
            setMatchOpen(false);
          }}
          className="w-full h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 flex items-center justify-between gap-1.5 text-left text-xs transition-colors"
        >
          {selectedLeagueEntry ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                Ligue
              </span>
              <LeagueLogo league={selectedLeagueEntry.league} size="xs" className="shrink-0" />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate text-[11.5px] sm:text-xs">
                {getLeagueDisplayName(selectedLeagueEntry.league)}
              </span>
              {selectedLeagueCountry && (
                <span className="text-[10.5px] text-slate-500 truncate hidden lg:inline">
                  · {selectedLeagueCountry}
                </span>
              )}
              <span className="px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700/80 text-[10px] font-mono text-slate-700 dark:text-slate-200 shrink-0">
                {selectedLeagueEntry.match_count} m.
              </span>
            </div>
          ) : (
            <span className="text-slate-500 text-xs truncate">Choisir une ligue...</span>
          )}
          <ChevronDown size={13} className={`text-slate-400 shrink-0 transition-transform ${leagueOpen ? 'rotate-180' : ''}`} />
        </button>

        {leagueOpen && (
          <div className="absolute left-0 right-0 top-[38px] sm:top-[42px] z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
            <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={leagueSearchRef}
                  type="text"
                  value={leagueQuery}
                  onChange={(e) => setLeagueQuery(e.target.value)}
                  placeholder="Rechercher ligue ou pays..."
                  aria-label="Rechercher une ligue"
                  className="w-full h-8 pl-8 pr-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                />
                {leagueQuery && (
                  <button
                    type="button"
                    onClick={() => setLeagueQuery('')}
                    aria-label="Effacer recherche ligue"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto p-2 custom-scrollbar">
              {groupedLeagues.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">Aucune ligue trouvée.</div>
              ) : (
                groupedLeagues.map((grp, grpIndex) => (
                  <div
                    key={grp.id}
                    className={
                      grpIndex > 0
                        ? 'mt-2.5 pt-2.5 border-t border-slate-200/90 dark:border-slate-800'
                        : ''
                    }
                  >
                    <div className="px-2 py-1 mb-1 rounded-md bg-slate-100/90 dark:bg-slate-800/75 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                      <span className="truncate">{grp.label}</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0">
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
                            onClick={() => {
                              onSelectLeague(l.slug);
                              setLeagueOpen(false);
                              setLeagueQuery('');
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                              active
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <LeagueLogo league={l.league} size="xs" className="shrink-0" />
                              <span className="truncate">{getLeagueDisplayName(l.league)}</span>
                              {country && (
                                <span className="text-[10px] text-slate-500 truncate">{country}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400">
                                {l.match_count} m.
                              </span>
                              {active && <Check size={13} className="text-emerald-500" />}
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

      {/* 2. Sélecteur compact et structuré de Match */}
      <div className="min-w-0 md:relative" ref={matchRef}>
        <button
          type="button"
          aria-label="Sélectionner un match"
          aria-expanded={matchOpen}
          disabled={loadingLeague || !leagueLoaded}
          onClick={() => {
            setMatchOpen((prev) => !prev);
            setLeagueOpen(false);
          }}
          className="w-full h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 disabled:opacity-50 flex items-center justify-between gap-1.5 text-left text-xs transition-colors"
        >
          {selectedMatchObj && selectedMatchTeams ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                Match
              </span>
              <TeamLogo teamName={selectedMatchTeams.homeTeam} league={selectedMatchObj.league} size="xs" className="shrink-0" />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate text-[11.5px] sm:text-xs">
                {selectedMatchTeams.homeTeam}
              </span>
              <span className="text-[10px] text-slate-400 shrink-0">vs</span>
              <TeamLogo teamName={selectedMatchTeams.awayTeam} league={selectedMatchObj.league} size="xs" className="shrink-0 hidden sm:inline-flex" />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate text-[11.5px] sm:text-xs">
                {selectedMatchTeams.awayTeam}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                Match
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate text-[11.5px] sm:text-xs">
                Tous ({visibleMatches.length}/{allMatchesCount})
              </span>
            </div>
          )}
          <ChevronDown size={13} className={`text-slate-400 shrink-0 transition-transform ${matchOpen ? 'rotate-180' : ''}`} />
        </button>

        {matchOpen && (
          <div className="absolute left-0 right-0 top-[38px] sm:top-[42px] z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
            <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={matchSearchRef}
                  type="text"
                  value={matchQuery}
                  onChange={(e) => setMatchQuery(e.target.value)}
                  placeholder="Rechercher une équipe ou un match..."
                  aria-label="Rechercher un match"
                  className="w-full h-8 pl-8 pr-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                />
                {matchQuery && (
                  <button
                    type="button"
                    onClick={() => setMatchQuery('')}
                    aria-label="Effacer recherche match"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto p-1.5 space-y-1 custom-scrollbar">
              <button
                type="button"
                onClick={() => {
                  onSelectMatch('ALL');
                  setMatchOpen(false);
                  setMatchQuery('');
                }}
                className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                  selectedMatchId === 'ALL'
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span>Tous les matchs visibles ({visibleMatches.length}/{allMatchesCount})</span>
                {selectedMatchId === 'ALL' && <Check size={13} className="text-emerald-500" />}
              </button>

              {filteredMatchOptions.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">Aucun match visible pour ce filtre.</div>
              ) : (
                filteredMatchOptions.map((m) => {
                  const active = m.match_id === selectedMatchId;
                  const { homeTeam, awayTeam } = parseMatchupTeams(m.matchup);
                  const st = classifyMatchTemporalStatus(m, nowMs);
                  const dateStr = getMatchDisplayDate({ kickoff_utc: m.kickoff_utc, date: m.match_date }, { format: 'short' });
                  const timeStr = getMatchDisplayTime({ kickoff_utc: m.kickoff_utc });
                  const counts = predictionCountsByMatch.get(m.match_id) || { filtered: 0, total: 0 };
                  const overlay = matchOverlaysByMatchId?.[m.match_id] || null;

                  return (
                    <button
                      key={m.match_id}
                      type="button"
                      onClick={() => {
                        onSelectMatch(m.match_id);
                        setMatchOpen(false);
                        setMatchQuery('');
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg flex flex-col gap-1 text-left text-xs transition-colors border ${
                        active
                          ? 'bg-emerald-500/10 border-emerald-500/35'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TeamLogo teamName={homeTeam} league={m.league} size="xs" className="shrink-0" />
                          <span className="font-bold text-slate-900 dark:text-slate-100 truncate">{homeTeam}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">vs</span>
                          <TeamLogo teamName={awayTeam} league={m.league} size="xs" className="shrink-0" />
                          <span className="font-bold text-slate-900 dark:text-slate-100 truncate">{awayTeam}</span>
                        </div>
                        {active && <Check size={13} className="text-emerald-500 shrink-0" />}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                        <div className="flex items-center gap-1.5 text-slate-500">
                          {(dateStr || timeStr) && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock size={10} />
                              {[dateStr, timeStr].filter(Boolean).join(' · ')}
                            </span>
                          )}
                          <Badge variant={TEMPORAL_VARIANT[st.code] || 'default'}>{st.label}</Badge>
                          {overlay?.coverage_status && (
                            <Badge variant={COVERAGE_BADGE_VARIANT[overlay.coverage_status] || 'default'}>
                              {overlay.coverage_status}
                            </Badge>
                          )}
                        </div>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {counts.filtered}/{counts.total} préd.
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
