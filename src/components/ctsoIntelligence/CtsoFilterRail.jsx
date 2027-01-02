import React, { useMemo } from 'react';
import { CheckCircle2, Loader2, PanelLeftClose, Search, X } from 'lucide-react';
import {
  formatContextStatusLabel,
  formatKickoffTooltip,
  formatLocalKickoffCompact,
  getJusticeColorClass,
  getMomentumColorClass,
  groupSs3gLeaguesCanonically,
} from '../../utils/statisticalIntelligencePresentation';
import { SiVerticalRailResizer } from '../statisticalIntelligence/SiResizableWorkspace';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { getMatchScheduleDetails } from '../../utils/matchSchedule';
import {
  extractCoreJusticePerformance,
  formatJusticePositionDiffTag,
  resolveCtsoNativeFavorite,
} from '../../utils/ctsoIntelligenceSelectors';

const POSITION_DIFF_TOOLTIP =
  'Écart de position natif = rang attendu (xPts) − rang réel (négatif : classée plus bas qu’attendu ; positif : classée plus haut qu’attendu).';

function resolveKickoffDisplay(matchEntry, coreMatch) {
  const kickoffUtc = coreMatch?.kickoff_utc || matchEntry?.identity?.kickoff_utc || null;
  if (kickoffUtc) {
    const compact = formatLocalKickoffCompact(kickoffUtc);
    const tip = formatKickoffTooltip(kickoffUtc);
    if (compact) return { label: compact, tooltip: tip };
  }
  const schedule = getMatchScheduleDetails(
    coreMatch || {
      Match_Date: matchEntry?.identity?.match_date,
      kickoff_utc: matchEntry?.identity?.kickoff_utc,
    }
  );
  return {
    label: schedule?.time || matchEntry?.identity?.match_date || '',
    tooltip: schedule?.date ? `${schedule.date}${schedule.time ? ` · ${schedule.time}` : ''}` : null,
  };
}

const CtsoRailMatchItem = React.memo(function CtsoRailMatchItem({
  matchEntry,
  coreMatch,
  isSelected,
  railDensity,
  reasons,
  onSelectMatch,
}) {
  const raw = matchEntry.raw || {};
  const comps = raw.comparisons || {};
  const homeFull = matchEntry.identity?.teams?.HOME || '';
  const awayFull = matchEntry.identity?.teams?.AWAY || '';
  const homeShort = matchEntry.displayTeams?.HOME || homeFull || 'V1';
  const awayShort = matchEntry.displayTeams?.AWAY || awayFull || 'V2';
  const rankHome = comps.rank_global?.home ?? null;
  const rankAway = comps.rank_global?.away ?? null;
  const nativeFav = resolveCtsoNativeFavorite(matchEntry, coreMatch);
  const kickoff = resolveKickoffDisplay(matchEntry, coreMatch);

  const rawJustice = comps.raw_justice_status || {};
  const rawMomentum = comps.raw_momentum_status || {};
  const jFallbacks = Array.isArray(comps.justice_z_score?.fallback_sides)
    ? comps.justice_z_score.fallback_sides
    : [];
  const mFallbacks = Array.isArray(comps.momentum_score?.fallback_sides)
    ? comps.momentum_score.fallback_sides
    : [];
  const corePerf = extractCoreJusticePerformance(coreMatch, matchEntry);

  const jHome = rawJustice.home || null;
  const jAway = rawJustice.away || null;
  const mHome = rawMomentum.home || null;
  const mAway = rawMomentum.away || null;
  const posTagHome = formatJusticePositionDiffTag(jHome, corePerf?.HOME?.positionDiff ?? null);
  const posTagAway = formatJusticePositionDiffTag(jAway, corePerf?.AWAY?.positionDiff ?? null);
  const activeSignalsCount = Array.isArray(matchEntry.activeSignals) ? matchEntry.activeSignals.length : 0;
  const isCrossed = matchEntry.nativeH2hCoherence?.badge === 'CROSSED_DOMINANCE';

  const hasCtsiBadges =
    matchEntry.selectionStatus === 'RESERVE' ||
    matchEntry.retainedCount > 0 ||
    matchEntry.expertisedTotal > 0 ||
    activeSignalsCount > 0 ||
    isCrossed;

  return (
    <div
      className={`si-rail-match-item group w-full px-2 py-1.5 rounded-md text-left border transition-colors flex flex-col gap-1 ${
        isSelected
          ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)] shadow-sm'
          : 'border-transparent hover:bg-[var(--pi-bg-row-hover)] hover:border-[var(--pi-border-subtle)]'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelectMatch(matchEntry)}
        data-match-id={matchEntry.matchId}
        data-selected={isSelected ? 'true' : 'false'}
        aria-current={isSelected ? 'true' : undefined}
        className="w-full text-left flex flex-col gap-1"
      >
        {/* Ligne 1 : Équipes empilées avec écussons, rang global et badge Fav. */}
        <div className="flex flex-col gap-0.5 text-[11px] leading-tight">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <TeamLogo teamName={homeFull} league={matchEntry.league} size="w-[18px] h-[18px]" className="shrink-0" />
              <span className="font-semibold text-[var(--pi-text-primary)] truncate" title={homeFull}>
                {homeShort}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
              {rankHome != null && (
                <span className="text-[var(--pi-text-dim)]">#{rankHome}</span>
              )}
              {nativeFav === 'HOME' && (
                <span
                  className="px-1 rounded text-[8.5px] font-bold border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]"
                  style={{ color: 'var(--si-team-home)' }}
                  title="Favori sportif natif (1X2 / True Probabilities) : HOME"
                >
                  Fav.
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <TeamLogo teamName={awayFull} league={matchEntry.league} size="w-[18px] h-[18px]" className="shrink-0" />
              <span className="font-semibold text-[var(--pi-text-primary)] truncate" title={awayFull}>
                {awayShort}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
              {rankAway != null && (
                <span className="text-[var(--pi-text-dim)]">#{rankAway}</span>
              )}
              {nativeFav === 'AWAY' && (
                <span
                  className="px-1 rounded text-[8.5px] font-bold border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]"
                  style={{ color: 'var(--si-team-away)' }}
                  title="Favori sportif natif (1X2 / True Probabilities) : AWAY"
                >
                  Fav.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Ligne 2 : Ligue + Horaire local */}
        <div className="flex items-center justify-between gap-1 text-[9.5px] text-[var(--pi-text-muted)]">
          <span className="truncate" title={kickoff.tooltip || undefined}>
            {getLeagueDisplayName(matchEntry.league)}
            {kickoff.label ? ` · ${kickoff.label}` : ''}
          </span>
        </div>

        {/* Section analytique enrichie : Combos 15 colorés + position_diff + compteurs CTSO */}
        {railDensity === 'analytical' && (
          <div className="flex flex-col gap-1 pt-1 border-t border-[var(--pi-border-subtle)]/60">
            <div className="flex flex-col gap-0.5 text-[9.5px]">
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="font-semibold shrink-0" style={{ color: 'var(--si-team-home)' }}>HOME</span>
                <span
                  className="truncate"
                  title={posTagHome ? `Régime contextuel uniquement · ${POSITION_DIFF_TOOLTIP}` : 'Régime contextuel uniquement (aucune recommandation décisionnelle)'}
                >
                  <span className={getJusticeColorClass(jHome, jFallbacks.includes('HOME'))}>
                    {formatContextStatusLabel(jHome)}
                    {posTagHome ? ` (${posTagHome})` : ''}
                  </span>
                  <span className="text-[var(--pi-text-dim)]"> · </span>
                  <span className={getMomentumColorClass(mHome, mFallbacks.includes('HOME'))}>
                    {formatContextStatusLabel(mHome)}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="font-semibold shrink-0" style={{ color: 'var(--si-team-away)' }}>AWAY</span>
                <span
                  className="truncate"
                  title={posTagAway ? `Régime contextuel uniquement · ${POSITION_DIFF_TOOLTIP}` : 'Régime contextuel uniquement (aucune recommandation décisionnelle)'}
                >
                  <span className={getJusticeColorClass(jAway, jFallbacks.includes('AWAY'))}>
                    {formatContextStatusLabel(jAway)}
                    {posTagAway ? ` (${posTagAway})` : ''}
                  </span>
                  <span className="text-[var(--pi-text-dim)]"> · </span>
                  <span className={getMomentumColorClass(mAway, mFallbacks.includes('AWAY'))}>
                    {formatContextStatusLabel(mAway)}
                  </span>
                </span>
              </div>
            </div>

            {hasCtsiBadges && (
              <div className="flex flex-wrap items-center gap-1 font-mono text-[8.5px]">
                {matchEntry.selectionStatus === 'RESERVE' && (
                  <span className="px-1.5 py-px rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
                    RESERVE
                  </span>
                )}
                {matchEntry.retainedCount > 0 && (
                  <span className="px-1.5 py-px rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold">
                    Retenues : {matchEntry.retainedCount}
                  </span>
                )}
                {matchEntry.expertisedTotal > 0 && (
                  <span className="px-1.5 py-px rounded bg-slate-500/12 text-[var(--pi-text-secondary)] border border-slate-500/25">
                    Pistes : {matchEntry.expertisedTotal}
                  </span>
                )}
                {activeSignalsCount > 0 && (
                  <span className="px-1.5 py-px rounded bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-semibold">
                    SS : {activeSignalsCount}
                  </span>
                )}
                {isCrossed && (
                  <span className="px-1.5 py-px rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 font-bold">
                    Croisé
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {reasons?.isFiltered && reasons.primaryReasonLabel && (
          <div className="mt-0.5 px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-[9.5px] font-mono text-sky-700 dark:text-sky-300 truncate">
            {reasons.primaryReasonLabel}
          </div>
        )}
      </button>
    </div>
  );
});

/**
 * Filter Rail CTSO aligné sur le template exact de Statistical Intelligence (`.si-rail`).
 * Conserve le regroupement canonique, les compteurs, la recherche locale, le redimensionnement,
 * les logos, les Combos 15 colorés (+ écart de position sur LUCKY/UNDERVALUED), le badge Fav.,
 * le défilement indépendant et le repli — sans aucune taille de fichier en Mo.
 */
export function CtsoFilterRail({
  railRef,
  leagueEntries,
  loadedLeagues,
  loadingPaths,
  selectedLeaguePath,
  onSelectLeague,
  activeLeagueLabel,
  matches,
  coreByMatchId,
  matchReasonsById,
  selectedMatchId,
  onSelectMatch,
  activeLeagueLoading,
  activeLeagueError,
  onRetryLeague,
  activeFilterTags = [],
  onResetMainFilters,
  railMatchSearch,
  onChangeRailMatchSearch,
  railDensity,
  onToggleRailDensity,
  railLeaguesRatio,
  onChangeRailLeaguesRatio,
  onResetRailLeaguesRatio,
  onCloseRail,
  className = '',
}) {
  const groupedLeagues = useMemo(
    () =>
      groupSs3gLeaguesCanonically(
        leagueEntries.map(entry => ({
          ...entry,
          league: loadedLeagues[entry.path]?.league || entry.slug,
        }))
      ),
    [leagueEntries, loadedLeagues]
  );

  const displayedMatches = useMemo(() => {
    const q = String(railMatchSearch || '').trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(m => {
      const hay = [
        m.displayTeams?.HOME,
        m.displayTeams?.AWAY,
        m.identity?.teams?.HOME,
        m.identity?.teams?.AWAY,
        m.displayFixture,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [matches, railMatchSearch]);

  return (
    <aside
      ref={railRef}
      className={`si-rail max-[1199px]:h-[calc(100vh-140px)] max-[1199px]:min-h-[540px] ${className}`.trim()}
      style={{ '--si-rail-leagues-pct': `${Math.round(railLeaguesRatio * 100)}%` }}
      aria-label="Sélecteur ligues et rencontres CTSO Intelligence"
    >
      {/* En-tête fixe Ligues */}
      <div
        className="si-rail-section-header px-2 py-1.5 border-b border-[var(--pi-border-subtle)] flex items-center justify-between gap-2"
        data-testid="ctso-rail-leagues-header"
      >
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
          Filtre rail ({leagueEntries.length} ligues)
        </span>
        {onCloseRail && (
          <button
            type="button"
            onClick={onCloseRail}
            className="text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)] p-0.5 rounded"
            title="Replier le rail gauche pour élargir la surface analytique"
            aria-label="Replier le rail gauche"
            data-testid="ctso-close-rail"
          >
            <PanelLeftClose size={13} />
          </button>
        )}
      </div>

      {/* Panneau défilant indépendant 1 : Ligues groupées (zéro mention Mo/Ko) */}
      <div
        data-testid="ctso-rail-leagues-scroll"
        className="si-rail-leagues-scroll p-2 border-b border-[var(--pi-border-subtle)] custom-scrollbar flex flex-col gap-1.5"
      >
        {groupedLeagues.map(group => (
          <div key={group.id} className="flex flex-col gap-0.5">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] px-1">
              {group.label}
            </div>
            {group.leagues.map(entry => {
              const isSelected = selectedLeaguePath === entry.path;
              const isLoaded = Boolean(loadedLeagues[entry.path]);
              const isLoading = Boolean(loadingPaths[entry.path]);
              const leagueName = loadedLeagues[entry.path]?.league || entry.slug;
              const matchCount = entry.coverage?.native?.matches ?? 0;
              return (
                <button
                  key={entry.path}
                  type="button"
                  data-league-path={entry.path}
                  data-selected={isSelected ? 'true' : 'false'}
                  data-loaded={isLoaded ? 'true' : 'false'}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelectLeague(entry.path)}
                  className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] transition-colors text-left border ${
                    isSelected
                      ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)] text-[var(--pi-text-primary)] font-semibold'
                      : 'border-transparent text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)]'
                  }`}
                  title={`${getLeagueDisplayName(leagueName)} · ${matchCount} matchs · ${isLoaded ? 'Chargée en cache session' : 'Non chargée'}`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <LeagueLogo league={leagueName} size="xs" className="shrink-0" />
                    <span className="truncate">{getLeagueDisplayName(leagueName)}</span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                    {isLoading ? (
                      <Loader2 size={11} className="animate-spin text-[var(--pi-tab-active)]" />
                    ) : isLoaded ? (
                      <CheckCircle2 size={11} className="text-emerald-500" title="Ligue chargée et vérifiée" />
                    ) : null}
                    <span className="text-[var(--pi-text-muted)]">{matchCount}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Séparateur vertical accessible (SI) */}
      <SiVerticalRailResizer
        ratio={railLeaguesRatio}
        railRef={railRef}
        onChangeRatio={onChangeRailLeaguesRatio}
        onResetRatio={onResetRailLeaguesRatio}
      />

      {/* En-tête fixe Rencontres + Toggle densité + Recherche locale */}
      <div
        className="si-rail-section-header px-2 py-1.5 border-b border-[var(--pi-border-subtle)] flex flex-col gap-1.5"
        data-testid="ctso-rail-matches-header"
      >
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <span
            className="font-bold uppercase tracking-wider text-[var(--pi-text-muted)] truncate"
            title={`Rencontres affichées pour : ${activeLeagueLabel} (${displayedMatches.length})`}
          >
            Rencontres — {activeLeagueLabel} ({displayedMatches.length})
          </span>
          <button
            type="button"
            onClick={onToggleRailDensity}
            className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] hover:border-[var(--pi-tab-active)] shrink-0"
            title="Basculer entre vue Compacte et Analytique enrichie dans le rail"
            data-testid="ctso-rail-density-toggle"
          >
            {railDensity === 'analytical' ? 'Analytique' : 'Compact'}
          </button>
        </div>

        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)]" />
          <input
            type="text"
            value={railMatchSearch}
            onChange={e => onChangeRailMatchSearch(e.target.value)}
            placeholder="Filtrer une rencontre…"
            aria-label="Filtrer une rencontre dans le rail"
            data-testid="ctso-rail-search-input"
            className="w-full pl-7 pr-6 py-1 rounded text-[11px] bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] placeholder:text-[var(--pi-text-dim)] focus:outline-none focus:border-[var(--pi-tab-active)]"
          />
          {railMatchSearch && (
            <button
              type="button"
              onClick={() => onChangeRailMatchSearch('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)] hover:text-[var(--pi-text-primary)]"
              aria-label="Effacer la recherche du rail"
            >
              <X size={11} />
            </button>
          )}
        </div>
      </div>

      {/* Panneau défilant indépendant 2 : Cartes rencontres enrichies */}
      <div
        className="si-rail-scroll custom-scrollbar p-1.5 flex flex-col gap-1"
        data-testid="ctso-analytical-match-list"
        data-density={railDensity}
      >
        {activeLeagueLoading && (
          <div className="p-3 text-[11px] text-[var(--pi-text-muted)] flex items-center gap-2">
            <Loader2 size={13} className="animate-spin text-[var(--pi-tab-active)]" />
            <span>Chargement de la ligue…</span>
          </div>
        )}

        {activeLeagueError && (
          <div className="p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 space-y-1.5">
            <div>{activeLeagueError}</div>
            {onRetryLeague && (
              <button type="button" onClick={onRetryLeague} className="font-semibold underline">
                Réessayer
              </button>
            )}
          </div>
        )}

        {!activeLeagueLoading && !activeLeagueError && displayedMatches.length === 0 && (
          <div className="p-3 text-center text-[11px] text-[var(--pi-text-muted)] space-y-2">
            <div>Aucune rencontre pour ce filtre.</div>
            {activeFilterTags.length > 0 && !railMatchSearch && (
              <div className="flex flex-wrap justify-center gap-1">
                {activeFilterTags.map(tag => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded text-[9.5px] font-mono bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            {railMatchSearch ? (
              <button
                type="button"
                onClick={() => onChangeRailMatchSearch('')}
                className="text-[var(--pi-tab-active)] font-semibold hover:underline"
              >
                Effacer la recherche rail
              </button>
            ) : onResetMainFilters ? (
              <button
                type="button"
                onClick={onResetMainFilters}
                className="text-[var(--pi-tab-active)] font-semibold hover:underline"
              >
                Réinitialiser les filtres
              </button>
            ) : null}
          </div>
        )}

        {!activeLeagueLoading &&
          !activeLeagueError &&
          displayedMatches.map(matchEntry => (
            <CtsoRailMatchItem
              key={matchEntry.matchId}
              matchEntry={matchEntry}
              coreMatch={coreByMatchId?.get(matchEntry.matchId) || null}
              isSelected={selectedMatchId === matchEntry.matchId}
              railDensity={railDensity}
              reasons={matchReasonsById?.get(matchEntry.matchId) || null}
              onSelectMatch={onSelectMatch}
            />
          ))}
      </div>
    </aside>
  );
}
