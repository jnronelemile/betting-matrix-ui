import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, Clock, X } from 'lucide-react';
import { Badge } from '../ui/Badge';
import {
  LeagueLogo,
  TeamLogo,
  getLeagueDisplayName,
  getLeagueCountryLabel
} from '../../utils/teamLogos';
import { LEAGUE_GROUPS, getLeagueGroupId } from '../../utils/ticketFilters';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import { classifyMatchTemporalStatus } from '../../utils/predictionIntelligenceLoader';
import { parseMatchupTeams } from '../../utils/predictionIntelligencePresentation';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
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

  const groupedLeagues = useMemo(() => {
    const q = leagueQuery.trim().toLowerCase();
    const filtered = leagues.filter((l) => {
      if (!q) return true;
      const displayName = getLeagueDisplayName(l.league);
      const country = getLeagueCountryLabel(l.league);
      return [l.league, displayName, country, l.slug]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    const order = ['TOP_7_EUROPE', 'EUROPE_SECONDAIRE', 'MONDE_AUTRES', 'AUTRES_LIGUES'];
    const byGroup = new Map();
    for (const l of filtered) {
      const gid = getLeagueGroupId(l.league) || 'AUTRES_LIGUES';
      if (!byGroup.has(gid)) byGroup.set(gid, []);
      byGroup.get(gid).push(l);
    }

    const result = [];
    for (const gid of order) {
      const items = byGroup.get(gid);
      if (items && items.length > 0) {
        const meta = LEAGUE_GROUPS[gid] || { id: gid, label: 'Autres Ligues' };
        result.push({ id: gid, label: meta.label, items });
        byGroup.delete(gid);
      }
    }
    for (const [gid, items] of byGroup.entries()) {
      result.push({ id: gid, label: LEAGUE_GROUPS[gid]?.label || gid, items });
    }
    return result;
  }, [leagues, leagueQuery]);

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
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 relative">
      {/* 1. Sélecteur structuré de Ligue */}
      <div className="flex flex-col gap-1 relative" ref={leagueRef}>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Ligue (chargement sélectif à la demande)
        </span>
        <button
          type="button"
          aria-label="Sélectionner une ligue Prediction Intelligence"
          aria-expanded={leagueOpen}
          onClick={() => {
            setLeagueOpen((prev) => !prev);
            setMatchOpen(false);
          }}
          className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 flex items-center justify-between gap-2 text-left text-xs transition-colors"
        >
          {selectedLeagueEntry ? (
            <div className="flex items-center gap-2 min-w-0">
              <LeagueLogo league={selectedLeagueEntry.league} size="sm" className="shrink-0" />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {getLeagueDisplayName(selectedLeagueEntry.league)}
              </span>
              {selectedLeagueCountry && (
                <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                  · {selectedLeagueCountry}
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700/80 text-[10px] font-mono text-slate-700 dark:text-slate-200 shrink-0">
                {selectedLeagueEntry.match_count} m.
              </span>
            </div>
          ) : (
            <span className="text-slate-500">Choisir une ligue...</span>
          )}
          <ChevronDown size={14} className={`text-slate-400 shrink-0 transition-transform ${leagueOpen ? 'rotate-180' : ''}`} />
        </button>

        {leagueOpen && (
          <div className="absolute left-0 right-0 top-[62px] z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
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

            <div className="max-h-72 overflow-y-auto p-1.5 space-y-2 custom-scrollbar">
              {groupedLeagues.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">Aucune ligue trouvée.</div>
              ) : (
                groupedLeagues.map((grp) => (
                  <div key={grp.id}>
                    <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                      <span>{grp.label}</span>
                      <span className="font-mono">{grp.items.length}</span>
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
                            className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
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
                              <span className="text-[10px] font-mono text-slate-500">{l.match_count} m.</span>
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

      {/* 2. Sélecteur structuré de Match */}
      <div className="flex flex-col gap-1 relative" ref={matchRef}>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Match ({visibleMatches.length} visible(s) / {allMatchesCount} dans la ligue)
        </span>
        <button
          type="button"
          aria-label="Sélectionner un match"
          aria-expanded={matchOpen}
          disabled={loadingLeague || !leagueLoaded}
          onClick={() => {
            setMatchOpen((prev) => !prev);
            setLeagueOpen(false);
          }}
          className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 disabled:opacity-50 flex items-center justify-between gap-2 text-left text-xs transition-colors"
        >
          {selectedMatchObj && selectedMatchTeams ? (
            <div className="flex items-center gap-2 min-w-0">
              <TeamLogo teamName={selectedMatchTeams.homeTeam} league={selectedMatchObj.league} size="xs" className="shrink-0" />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedMatchTeams.homeTeam}
              </span>
              <span className="text-[10px] text-slate-400 shrink-0">vs</span>
              <TeamLogo teamName={selectedMatchTeams.awayTeam} league={selectedMatchObj.league} size="xs" className="shrink-0" />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedMatchTeams.awayTeam}
              </span>
            </div>
          ) : (
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              Tous les matchs visibles ({visibleMatches.length})
            </span>
          )}
          <ChevronDown size={14} className={`text-slate-400 shrink-0 transition-transform ${matchOpen ? 'rotate-180' : ''}`} />
        </button>

        {matchOpen && (
          <div className="absolute left-0 right-0 top-[62px] z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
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
                className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                  selectedMatchId === 'ALL'
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span>Tous les matchs visibles ({visibleMatches.length})</span>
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

                  return (
                    <button
                      key={m.match_id}
                      type="button"
                      onClick={() => {
                        onSelectMatch(m.match_id);
                        setMatchOpen(false);
                        setMatchQuery('');
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg flex flex-col gap-1 text-left text-xs transition-colors border ${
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
