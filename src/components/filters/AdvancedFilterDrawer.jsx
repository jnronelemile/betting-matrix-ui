import React from 'react';
import {
  X,
  Trophy,
  Ticket,
  ShieldCheck,
  Target,
  Scale,
  AlertTriangle,
  Layers,
  Filter,
  Check,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Zap,
  Clock,
  Percent,
} from 'lucide-react';
import {
  LATE_GAME_TYPES,
  JUSTICE_STATUSES,
  MOMENTUM_STATUSES,
  TEAM_PROFILE_ORIENTATIONS,
  DOMINANCE_MARKETS,
  DOMINANCE_SIDES,
  DOMINATION_PATTERNS,
  OPENNESS_REGIMES,
  PROBABILITY_MARKETS,
  PROBABILITY_MIN_STEPS,
  STREAK_MARKETS,
  AVAILABILITY_MARKETS,
  computeWhatIfCount,
  getActiveFilterChips,
  hasActiveSuperSignalsFilter,
  resetFilterSection,
} from '../../utils/filterPredicates';
import { countUniqueMatchIds } from '../../utils/sieSignals';
import { SuperSignalsFilterSection } from './SuperSignalsFilterSection';

function MiniPill({ label, count, active, disabled, onClick, title, tone = 'emerald' }) {
  const activeTone = {
    emerald: 'bg-emerald-600 text-white border-emerald-500',
    indigo: 'bg-indigo-600 text-white border-indigo-500',
    sky: 'bg-sky-600 text-white border-sky-500',
    amber: 'bg-amber-600 text-white border-amber-500',
    orange: 'bg-orange-600 text-white border-orange-500',
    rose: 'bg-rose-600 text-white border-rose-500',
  }[tone] || 'bg-emerald-600 text-white border-emerald-500';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={Boolean(active)}
      title={title || label}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border transition-colors select-none ${
        active
          ? `${activeTone} font-bold`
          : disabled
            ? 'opacity-40 cursor-not-allowed bg-slate-100/70 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800/70 text-slate-400'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
      }`}
    >
      <span>{label}</span>
      {count != null && (
        <span
          className={`text-[9px] px-1 rounded leading-tight ${
            active
              ? 'bg-white/20 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function SectionCard({
  title,
  icon,
  activeCount = 0,
  isExpanded,
  onToggleExpand,
  onReset,
  subtitle = null,
  children,
}) {
  return (
    <section className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/40 overflow-hidden">
      <div className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="flex-1 flex items-center gap-1.5 text-left min-w-0"
        >
          {icon}
          <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
            {title}
          </h3>
          {activeCount > 0 && (
            <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
              {activeCount}
            </span>
          )}
          {subtitle && !isExpanded && activeCount === 0 && (
            <span className="text-[9px] text-slate-400 truncate ml-1">{subtitle}</span>
          )}
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {activeCount > 0 && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
              title={`Réinitialiser ${title}`}
            >
              <RotateCcw size={9} />
              <span>Réinit.</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? `Replier ${title}` : `Déplier ${title}`}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-3 pt-2 space-y-2.5 border-t border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-950/20">
          {children}
        </div>
      )}
    </section>
  );
}

export function AdvancedFilterDrawer({
  isOpen,
  onClose,
  filtersState,
  onToggleFilter,
  onResetSection = null,
  onResetFilters,
  baseMatches = [],
  filteredMatchesCount = 0,
  activeFiltersCount = 0,
  filterContext = null,
  tpiFilterAvailability = null,
}) {
  // Section expand states (unconditional hooks)
  const [openSuperSignals, setOpenSuperSignals] = React.useState(true);
  const [openJusticeMomentum, setOpenJusticeMomentum] = React.useState(true);
  const [openDominanceContext, setOpenDominanceContext] = React.useState(false);
  const [openProbabilities, setOpenProbabilities] = React.useState(false);
  const [openSeriesLate, setOpenSeriesLate] = React.useState(false);
  const [openSecondary, setOpenSecondary] = React.useState(false);

  const safeFilters = filtersState || {};
  const uniqueBaseCount = React.useMemo(() => countUniqueMatchIds(baseMatches), [baseMatches]);
  const activeChips = React.useMemo(() => getActiveFilterChips(safeFilters), [safeFilters]);

  const hasContextSummary = React.useMemo(
    () => (Array.isArray(baseMatches) ? baseMatches.some(m => m?.sie_signals?.contextSummary != null) : false),
    [baseMatches]
  );

  const handleResetOneSection = React.useCallback((sectionId) => {
    if (typeof onResetSection === 'function') {
      onResetSection(sectionId);
      return;
    }
    const next = resetFilterSection(safeFilters, sectionId);
    Object.keys(next).forEach(k => {
      if (JSON.stringify(next[k]) !== JSON.stringify(safeFilters[k])) {
        if (Array.isArray(safeFilters[k])) {
          safeFilters[k].forEach(val => onToggleFilter(k, val));
        } else if (safeFilters[k] === true) {
          onToggleFilter(k);
        } else if (typeof safeFilters[k] === 'string' && safeFilters[k] !== 'ANY') {
          onToggleFilter(k, safeFilters[k]);
        } else if (k === 'probabilityMarket') {
          onToggleFilter('probabilityMarket', null);
        }
      }
    });
  }, [onResetSection, safeFilters, onToggleFilter]);

  // Active counts per section (guarantees no active filter is ever hidden)
  const ssActiveCount = React.useMemo(() => {
    let c = 0;
    if (safeFilters.superSignalsAny) c += 1;
    if (Array.isArray(safeFilters.sieCategories)) c += safeFilters.sieCategories.length;
    if (Array.isArray(safeFilters.sieFamilies)) c += safeFilters.sieFamilies.length;
    if (Array.isArray(safeFilters.sieScopes)) c += safeFilters.sieScopes.length;
    if (Array.isArray(safeFilters.sieMechanisms)) c += safeFilters.sieMechanisms.length;
    if (Array.isArray(safeFilters.superSignalsSpecific)) c += safeFilters.superSignalsSpecific.length;
    return c;
  }, [safeFilters]);

  const jmActiveCount = React.useMemo(() => {
    let c = 0;
    if (safeFilters.undervaluedTeamOnly) c += 1;
    if (safeFilters.fireMomentumOnly) c += 1;
    if (Array.isArray(safeFilters.justiceStatuses)) c += safeFilters.justiceStatuses.length;
    if (Array.isArray(safeFilters.momentumStatuses)) c += safeFilters.momentumStatuses.length;
    if (safeFilters.teamProfileOrientation && safeFilters.teamProfileOrientation !== 'ANY') c += 1;
    return c;
  }, [safeFilters]);

  const domActiveCount = React.useMemo(() => {
    let c = 0;
    if (Array.isArray(safeFilters.dominanceMarkets)) c += safeFilters.dominanceMarkets.length;
    if (safeFilters.dominanceSide && safeFilters.dominanceSide !== 'ANY') c += 1;
    if (safeFilters.dominanceAlignWithSignal) c += 1;
    if (Array.isArray(safeFilters.dominationPatterns)) c += safeFilters.dominationPatterns.length;
    if (Array.isArray(safeFilters.opennessRegimes)) c += safeFilters.opennessRegimes.length;
    if (safeFilters.favoriteSide && safeFilters.favoriteSide !== 'ANY') c += 1;
    if (safeFilters.falseFavoriteAlertOnly) c += 1;
    return c;
  }, [safeFilters]);

  const probActiveCount = React.useMemo(
    () => (safeFilters.probabilityMarket && typeof safeFilters.probabilityMin === 'number' ? 1 : 0),
    [safeFilters.probabilityMarket, safeFilters.probabilityMin]
  );

  const seriesLateActiveCount = React.useMemo(() => {
    let c = 0;
    if (safeFilters.streakConfirmedOnly) c += 1;
    if (safeFilters.streakWarningOnly) c += 1;
    if (Array.isArray(safeFilters.streakMarkets)) c += safeFilters.streakMarkets.length;
    if (Array.isArray(safeFilters.lateGameTypes)) c += safeFilters.lateGameTypes.length;
    return c;
  }, [safeFilters]);

  const secondaryActiveCount = React.useMemo(() => {
    let c = 0;
    if (safeFilters.masterPicksOnly) c += 1;
    if (safeFilters.inTicketsOnly) c += 1;
    if (safeFilters.operationalCleanOnly) c += 1;
    if (safeFilters.killSwitchActiveOnly) c += 1;
    if (safeFilters.hasBlockedMarketsOnly) c += 1;
    if (safeFilters.market1X2UnblockedOnly) c += 1;
    if (safeFilters.marketGoalsUnblockedOnly) c += 1;
    if (safeFilters.fullPropsOnly) c += 1;
    if (Array.isArray(safeFilters.availableMarkets)) c += safeFilters.availableMarkets.length;
    if (safeFilters.squadAlertsOnly) c += 1;
    return c;
  }, [safeFilters]);

  if (!isOpen) return null;

  // Sections with active criteria remain expanded so no active filter is ever hidden
  const isSsExpanded = openSuperSignals || hasActiveSuperSignalsFilter(safeFilters);
  const isJmExpanded = openJusticeMomentum || jmActiveCount > 0;
  const isDomExpanded = openDominanceContext || domActiveCount > 0;
  const isProbExpanded = openProbabilities || probActiveCount > 0;
  const isSeriesLateExpanded = openSeriesLate || seriesLateActiveCount > 0;
  const isSecondaryExpanded = openSecondary || secondaryActiveCount > 0;

  const selectedProbDef = PROBABILITY_MARKETS.find(m => m.id === safeFilters.probabilityMarket) || null;

  const renderFilterRow = ({
    id,
    label,
    desc,
    icon,
    isActive,
    onToggle,
    whatIfCount,
    statusToken = null,
    forceDisabled = false,
  }) => {
    const isDisabled = !isActive && (forceDisabled || whatIfCount === 0);
    const badgeLabel = isActive
      ? `${filteredMatchesCount}`
      : statusToken != null
        ? statusToken
        : `${whatIfCount}`;

    return (
      <div
        key={id}
        role="checkbox"
        aria-checked={Boolean(isActive)}
        aria-disabled={isDisabled}
        tabIndex={isDisabled ? -1 : 0}
        title={desc || label}
        onClick={() => {
          if (!isDisabled) onToggle();
        }}
        onKeyDown={(e) => {
          if (!isDisabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onToggle();
          }
        }}
        className={`flex items-start gap-2 p-2 rounded-lg border transition-all select-none ${
          isDisabled
            ? 'opacity-40 cursor-not-allowed bg-slate-50/50 dark:bg-slate-900/30 border-slate-200/50 dark:border-slate-800/50'
            : isActive
              ? 'cursor-pointer bg-emerald-500/10 border-emerald-500/40 dark:bg-emerald-500/15 dark:border-emerald-500/50'
              : 'cursor-pointer bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div
          className={`mt-0.5 w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
            isActive
              ? 'bg-emerald-600 border-emerald-600 text-white'
              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
          }`}
        >
          {isActive && <Check size={10} strokeWidth={3} />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              {icon && <span className="shrink-0">{icon}</span>}
              <span
                className={`text-[11px] font-semibold truncate ${
                  isActive ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {label}
              </span>
            </div>
            <span
              className={`text-[9px] font-mono px-1.5 py-0.5 rounded shrink-0 border ${
                isActive
                  ? 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              {badgeLabel}
            </span>
          </div>
          {desc && (
            <p className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-2">
              {desc}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Filter size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                Filtres des rencontres
                {activeFiltersCount > 0 && (
                  <span className="text-[10px] font-mono bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">
                    {activeFiltersCount}
                  </span>
                )}
              </h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                {filteredMatchesCount} match{filteredMatchesCount > 1 ? 's' : ''} sur {uniqueBaseCount}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Active chips strip */}
        {activeChips.length > 0 && (
          <div className="px-4 py-2 bg-emerald-500/5 dark:bg-emerald-500/10 border-b border-emerald-500/20 flex flex-wrap items-center gap-1.5 shrink-0">
            <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mr-0.5">
              Actifs :
            </span>
            {activeChips.map(chip => (
              <button
                key={chip.subKey ? `${chip.key}-${chip.subKey}` : chip.key}
                type="button"
                onClick={() => onToggleFilter(chip.key, chip.subKey)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 hover:border-rose-500/30 transition-colors"
                title={`Retirer le filtre ${chip.label}`}
              >
                <span>{chip.label}</span>
                <X size={10} />
              </button>
            ))}
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-auto inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
            >
              <RotateCcw size={10} />
              <span>Tout effacer</span>
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
          {/* 1. SUPER SIGNALS */}
          <SectionCard
            title="1. Super Signals"
            icon={<Zap size={13} className="text-amber-500 shrink-0" />}
            activeCount={ssActiveCount}
            isExpanded={isSsExpanded}
            onToggleExpand={() => setOpenSuperSignals(prev => !prev)}
            onReset={() => handleResetOneSection('superSignals')}
            subtitle="V9 & SIE"
          >
            <SuperSignalsFilterSection
              filtersState={safeFilters}
              onToggleFilter={onToggleFilter}
              onResetSection={() => handleResetOneSection('superSignals')}
              baseMatches={baseMatches}
              filteredUniqueCount={filteredMatchesCount}
              filterContext={filterContext}
            />
          </SectionCard>

          {/* 2. JUSTICE & MOMENTUM (Multi-value, same team) */}
          <SectionCard
            title="2. Justice & Momentum"
            icon={<Scale size={13} className="text-indigo-500 shrink-0" />}
            activeCount={jmActiveCount}
            isExpanded={isJmExpanded}
            onToggleExpand={() => setOpenJusticeMomentum(prev => !prev)}
            onReset={() => handleResetOneSection('justiceMomentum')}
            subtitle="Même équipe"
          >
            <div className="space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Orientation (même équipe)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TEAM_PROFILE_ORIENTATIONS.map(ori => {
                  const isActive = (safeFilters.teamProfileOrientation || 'ANY') === ori.id;
                  const whatIf = ori.id === 'ANY'
                    ? null
                    : computeWhatIfCount(baseMatches, safeFilters, 'teamProfileOrientation', ori.id, filterContext);
                  return (
                    <MiniPill
                      key={ori.id}
                      label={ori.label}
                      count={ori.id === 'ANY' ? null : (isActive ? filteredMatchesCount : whatIf)}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('teamProfileOrientation', ori.id)}
                      tone="indigo"
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Justice Intelligence (OU)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {JUSTICE_STATUSES.map(j => {
                  const isActive = (safeFilters.justiceStatuses || []).includes(j.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'justiceStatuses', j.id, filterContext);
                  const tone = j.id === 'UNDERVALUED' ? 'emerald' : j.id === 'LUCKY' ? 'amber' : 'indigo';
                  return (
                    <MiniPill
                      key={j.id}
                      label={j.label}
                      count={isActive ? filteredMatchesCount : whatIf}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('justiceStatuses', j.id)}
                      tone={tone}
                      title={j.id === 'LUCKY' ? 'Équipe sur-récompensée vs performance attendue (xPoints)' : j.label}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Momentum (OU)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOMENTUM_STATUSES.map(m => {
                  const isActive = (safeFilters.momentumStatuses || []).includes(m.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'momentumStatuses', m.id, filterContext);
                  const tone = m.id === 'FIRE' || m.id === 'HOT' ? 'orange' : m.id === 'COLD' || m.id === 'ICE' ? 'sky' : 'indigo';
                  return (
                    <MiniPill
                      key={m.id}
                      label={m.label}
                      count={isActive ? filteredMatchesCount : whatIf}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('momentumStatuses', m.id)}
                      tone={tone}
                    />
                  );
                })}
              </div>
            </div>

            <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-snug">
              Les conditions Justice et Momentum combinées s’appliquent à la même équipe (pas de croisement HOME/AWAY).
            </p>
          </SectionCard>

          {/* 3. DOMINANCE & CONTEXTE */}
          <SectionCard
            title="3. Dominance & Contexte"
            icon={<Target size={13} className="text-sky-500 shrink-0" />}
            activeCount={domActiveCount}
            isExpanded={isDomExpanded}
            onToggleExpand={() => setOpenDominanceContext(prev => !prev)}
            onReset={() => handleResetOneSection('dominanceContext')}
            subtitle={hasContextSummary ? 'Direction, Structure, Régime' : 'Favori (SIE N/D)'}
          >
            {/* Market statistical dominance direction */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Côté statistiquement dominant (OU)
                </span>
                {!hasContextSummary && <span className="text-[9px] font-mono text-slate-400">N/D</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DOMINANCE_MARKETS.map(dm => {
                  const isActive = (safeFilters.dominanceMarkets || []).includes(dm.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'dominanceMarkets', dm.id, filterContext);
                  return (
                    <MiniPill
                      key={dm.id}
                      label={dm.label}
                      count={isActive ? filteredMatchesCount : (!hasContextSummary ? 'N/D' : whatIf)}
                      active={isActive}
                      disabled={!isActive && (!hasContextSummary || whatIf === 0)}
                      onClick={() => onToggleFilter('dominanceMarkets', dm.id)}
                      tone="sky"
                      title={`Direction de dominance contextuelle ${dm.label} (indéterminé/TIE exclu)`}
                    />
                  );
                })}
              </div>

              {(safeFilters.dominanceMarkets || []).length > 0 && (
                <div className="space-y-1.5 pl-2 border-l-2 border-sky-500/30 pt-0.5">
                  <div className="flex flex-wrap gap-1.5">
                    {DOMINANCE_SIDES.map(ds => {
                      const isActive = (safeFilters.dominanceSide || 'ANY') === ds.id;
                      const whatIf = ds.id === 'ANY'
                        ? null
                        : computeWhatIfCount(baseMatches, safeFilters, 'dominanceSide', ds.id, filterContext);
                      return (
                        <MiniPill
                          key={ds.id}
                          label={ds.label}
                          count={ds.id === 'ANY' ? null : (isActive ? filteredMatchesCount : whatIf)}
                          active={isActive}
                          disabled={!isActive && whatIf === 0}
                          onClick={() => onToggleFilter('dominanceSide', ds.id)}
                          tone="indigo"
                        />
                      );
                    })}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(safeFilters.dominanceAlignWithSignal)}
                      onChange={() => onToggleFilter('dominanceAlignWithSignal')}
                      className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span>Exiger un Super Signal actif sur le même marché et côté</span>
                  </label>
                </div>
              )}
            </div>

            {/* Domination pattern */}
            <div className="space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Structure de dominance (OU)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DOMINATION_PATTERNS.map(dp => {
                  const isActive = (safeFilters.dominationPatterns || []).includes(dp.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'dominationPatterns', dp.id, filterContext);
                  return (
                    <MiniPill
                      key={dp.id}
                      label={dp.label}
                      count={isActive ? filteredMatchesCount : (!hasContextSummary ? 'N/D' : whatIf)}
                      active={isActive}
                      disabled={!isActive && (!hasContextSummary || whatIf === 0)}
                      onClick={() => onToggleFilter('dominationPatterns', dp.id)}
                      tone="indigo"
                    />
                  );
                })}
              </div>
            </div>

            {/* Openness regime */}
            <div className="space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Régime d’ouverture (OU)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OPENNESS_REGIMES.map(op => {
                  const isActive = (safeFilters.opennessRegimes || []).includes(op.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'opennessRegimes', op.id, filterContext);
                  return (
                    <MiniPill
                      key={op.id}
                      label={op.label}
                      count={isActive ? filteredMatchesCount : (!hasContextSummary ? 'N/D' : whatIf)}
                      active={isActive}
                      disabled={!isActive && (!hasContextSummary || whatIf === 0)}
                      onClick={() => onToggleFilter('opennessRegimes', op.id)}
                      tone={op.id === 'OPEN' ? 'amber' : 'sky'}
                    />
                  );
                })}
              </div>
            </div>

            {/* V9 Probabilistic Favorite & False Favorite */}
            <div className="space-y-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Favoritisme probabiliste V9 (distinct de la dominance stat.)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['ANY', 'HOME', 'AWAY'].map(side => {
                  const isActive = (safeFilters.favoriteSide || 'ANY') === side;
                  const whatIf = side === 'ANY'
                    ? null
                    : computeWhatIfCount(baseMatches, safeFilters, 'favoriteSide', side, filterContext);
                  return (
                    <MiniPill
                      key={side}
                      label={side === 'ANY' ? 'Tous' : `Favori ${side}`}
                      count={side === 'ANY' ? null : (isActive ? filteredMatchesCount : whatIf)}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('favoriteSide', side)}
                      tone="emerald"
                    />
                  );
                })}
              </div>
              {renderFilterRow({
                id: 'falseFavoriteAlertOnly',
                label: 'Alerte Faux Favori (IS_FALSE_FAVORITE)',
                desc: 'Vulnérabilité tactique identifiée sur le favori',
                icon: <AlertTriangle size={12} className="text-rose-500" />,
                isActive: safeFilters.falseFavoriteAlertOnly,
                onToggle: () => onToggleFilter('falseFavoriteAlertOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'falseFavoriteAlertOnly', null, filterContext),
              })}
            </div>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-snug">
              Direction contextuelle SS-3G uniquement : ne mesure pas une intensité ni un favoritisme probabiliste.
            </p>
          </SectionCard>

          {/* 4. PROBABILITÉS V9 */}
          <SectionCard
            title="4. Probabilités V9"
            icon={<Percent size={13} className="text-emerald-500 shrink-0" />}
            activeCount={probActiveCount}
            isExpanded={isProbExpanded}
            onToggleExpand={() => setOpenProbabilities(prev => !prev)}
            onReset={() => handleResetOneSection('probabilities')}
            subtitle="Marché & seuil"
          >
            <div className="space-y-2">
              <select
                aria-label="Sélectionner un marché de probabilité V9"
                value={safeFilters.probabilityMarket || ''}
                onChange={(e) => onToggleFilter('probabilityMarket', e.target.value || null)}
                className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="">Sélectionner un marché…</option>
                <optgroup label="Rencontre (True_Probabilities)">
                  {PROBABILITY_MARKETS.filter(m => m.group === 'MATCH').map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </optgroup>
                <optgroup label="Équipe (Team_Goals_Markets)">
                  {PROBABILITY_MARKETS.filter(m => m.group === 'TEAM').map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </optgroup>
                <optgroup label="Props statistiques (Prop_Bets)">
                  {PROBABILITY_MARKETS.filter(m => m.group === 'PROP').map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </optgroup>
              </select>

              {safeFilters.probabilityMarket && (
                <div className="space-y-1">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Probabilité minimale
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROBABILITY_MIN_STEPS.map(step => {
                      const isActive = safeFilters.probabilityMin === step;
                      return (
                        <MiniPill
                          key={step}
                          label={`≥ ${Math.round(step * 100)}%`}
                          active={isActive}
                          onClick={() => onToggleFilter('probabilityMin', step)}
                          tone="emerald"
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-snug">
                {selectedProbDef?.isMedianLine
                  ? 'Ligne médiane propre à chaque ligue (non comparable comme seuil identique inter-ligues). '
                  : ''}
                Consommation directe des probabilités V9. Une probabilité élevée ne constitue pas une value économique.
              </p>
            </div>
          </SectionCard>

          {/* 5. SÉRIES & BUTS TARDIFS */}
          <SectionCard
            title="5. Séries & Buts tardifs"
            icon={<Clock size={13} className="text-indigo-500 shrink-0" />}
            activeCount={seriesLateActiveCount}
            isExpanded={isSeriesLateExpanded}
            onToggleExpand={() => setOpenSeriesLate(prev => !prev)}
            onReset={() => handleResetOneSection('seriesLateGame')}
            subtitle="Séries & scénarios pré-match"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {renderFilterRow({
                id: 'streakConfirmedOnly',
                label: 'Séries confirmées',
                desc: 'STREAK_CONFIRMED',
                icon: <Target size={12} className="text-emerald-500" />,
                isActive: safeFilters.streakConfirmedOnly,
                onToggle: () => onToggleFilter('streakConfirmedOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'streakConfirmedOnly', null, filterContext),
              })}
              {renderFilterRow({
                id: 'streakWarningOnly',
                label: 'Alertes de séries',
                desc: 'STREAK_WARNING',
                icon: <AlertTriangle size={12} className="text-amber-500" />,
                isActive: safeFilters.streakWarningOnly,
                onToggle: () => onToggleFilter('streakWarningOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'streakWarningOnly', null, filterContext),
              })}
            </div>

            <div className="space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Marché de série (OU · tags match disponibles)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STREAK_MARKETS.map(sm => {
                  const isActive = (safeFilters.streakMarkets || []).includes(sm.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'streakMarkets', sm.id, filterContext);
                  return (
                    <MiniPill
                      key={sm.id}
                      label={sm.label}
                      count={isActive ? filteredMatchesCount : whatIf}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('streakMarkets', sm.id)}
                      tone="emerald"
                    />
                  );
                })}
              </div>
            </div>

            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 space-y-1">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Buts tardifs • pré-match (OU)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LATE_GAME_TYPES.map(type => {
                  const isActive = (safeFilters.lateGameTypes || []).includes(type.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'lateGameTypes', type.id, filterContext);
                  return (
                    <MiniPill
                      key={type.id}
                      label={type.label}
                      title={type.id}
                      count={isActive ? filteredMatchesCount : whatIf}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('lateGameTypes', type.id)}
                      tone="indigo"
                    />
                  );
                })}
              </div>
            </div>
          </SectionCard>

          {/* 6. FILTRES SECONDAIRES (replié par défaut) */}
          <SectionCard
            title="6. Filtres secondaires"
            icon={<Layers size={13} className="text-slate-500 shrink-0" />}
            activeCount={secondaryActiveCount}
            isExpanded={isSecondaryExpanded}
            onToggleExpand={() => setOpenSecondary(prev => !prev)}
            onReset={() => handleResetOneSection('secondary')}
            subtitle="Risque, Marchés, Pipeline"
          >
            {/* Disponibilité des marchés (remplace visuellement Props Statistiques Complets) */}
            <div className="space-y-1.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Disponibilité des marchés (ET · distinct des vetos)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABILITY_MARKETS.map(am => {
                  const isActive = (safeFilters.availableMarkets || []).includes(am.id);
                  const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'availableMarkets', am.id, filterContext);
                  return (
                    <MiniPill
                      key={am.id}
                      label={am.label}
                      count={isActive ? filteredMatchesCount : whatIf}
                      active={isActive}
                      disabled={!isActive && whatIf === 0}
                      onClick={() => onToggleFilter('availableMarkets', am.id)}
                      tone="sky"
                    />
                  );
                })}
              </div>
            </div>

            {/* Alertes & Risque */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Alertes & Risque
              </div>
              {renderFilterRow({
                id: 'squadAlertsOnly',
                label: 'Alertes effectif',
                desc:
                  tpiFilterAvailability && !tpiFilterAvailability.ready
                    ? tpiFilterAvailability.title
                    : tpiFilterAvailability?.hasIntegrityWarning
                      ? `${tpiFilterAvailability.title} — Rencontres avec au moins une alerte DATA-005 active`
                      : 'Rencontres comportant au moins une alerte effectif DATA-005 active',
                icon: <AlertTriangle size={12} className="text-amber-500" />,
                isActive: safeFilters.squadAlertsOnly,
                onToggle: () => onToggleFilter('squadAlertsOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'squadAlertsOnly', null, filterContext),
                statusToken: tpiFilterAvailability && !tpiFilterAvailability.ready ? tpiFilterAvailability.countToken : null,
                forceDisabled: Boolean(tpiFilterAvailability && !tpiFilterAvailability.ready),
              })}
              {renderFilterRow({
                id: 'operationalCleanOnly',
                label: 'Operational Clean',
                desc: 'Kill-Switch inactif & Intégrité COMPLETE',
                icon: <ShieldCheck size={12} className="text-emerald-500" />,
                isActive: safeFilters.operationalCleanOnly,
                onToggle: () => onToggleFilter('operationalCleanOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'operationalCleanOnly', null, filterContext),
              })}
              {renderFilterRow({
                id: 'killSwitchActiveOnly',
                label: 'Kill-Switch Actif',
                desc: 'Probabilités 1X2 & Buts neutralisées par le Risk Manager',
                icon: <AlertTriangle size={12} className="text-rose-500" />,
                isActive: safeFilters.killSwitchActiveOnly,
                onToggle: () => onToggleFilter('killSwitchActiveOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'killSwitchActiveOnly', null, filterContext),
              })}
            </div>

            {/* Restrictions opérationnelles */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Restrictions opérationnelles (vetos Risk Manager)
              </div>
              {renderFilterRow({
                id: 'hasBlockedMarketsOnly',
                label: 'Restrictions de Marché Actives',
                desc: 'Au moins un marché frappé d’un veto (blocked_markets)',
                isActive: safeFilters.hasBlockedMarketsOnly,
                onToggle: () => onToggleFilter('hasBlockedMarketsOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'hasBlockedMarketsOnly', null, filterContext),
              })}
              {renderFilterRow({
                id: 'market1X2UnblockedOnly',
                label: 'Marché 1X2 non soumis à un veto',
                desc: 'Probabilités 1X2 actives et non bloquées',
                isActive: safeFilters.market1X2UnblockedOnly,
                onToggle: () => onToggleFilter('market1X2UnblockedOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'market1X2UnblockedOnly', null, filterContext),
              })}
              {renderFilterRow({
                id: 'marketGoalsUnblockedOnly',
                label: 'Marché O/U 2.5 non soumis à un veto',
                desc: 'Probabilités Buts actives et Over 2.5 non exclu',
                isActive: safeFilters.marketGoalsUnblockedOnly,
                onToggle: () => onToggleFilter('marketGoalsUnblockedOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'marketGoalsUnblockedOnly', null, filterContext),
              })}
            </div>

            {/* Pipeline & Tickets */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Pipeline & Tickets
              </div>
              {renderFilterRow({
                id: 'masterPicksOnly',
                label: 'Master Picks (Choix Finaux)',
                desc: 'Sélections retenues dans CHOIX_FINAUX',
                icon: <Trophy size={12} className="text-amber-500" />,
                isActive: safeFilters.masterPicksOnly,
                onToggle: () => onToggleFilter('masterPicksOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'masterPicksOnly', null, filterContext),
              })}
              {renderFilterRow({
                id: 'inTicketsOnly',
                label: 'Inclus dans les Tickets Assemblés',
                desc: 'Rencontres intégrées dans TICKETS_ASSEMBLES',
                icon: <Ticket size={12} className="text-blue-500" />,
                isActive: safeFilters.inTicketsOnly,
                onToggle: () => onToggleFilter('inTicketsOnly'),
                whatIfCount: computeWhatIfCount(baseMatches, safeFilters, 'inTicketsOnly', null, filterContext),
              })}
            </div>
          </SectionCard>
        </div>

        {/* Footer Actions */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onResetFilters}
            disabled={activeFiltersCount === 0}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border min-h-[40px] ${
              activeFiltersCount === 0
                ? 'opacity-40 cursor-not-allowed text-slate-400 border-slate-200 dark:border-slate-800'
                : 'text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border-slate-200 dark:border-slate-700 hover:border-rose-300'
            }`}
          >
            <RotateCcw size={13} />
            <span>Tout Effacer</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-xs text-center min-h-[40px]"
          >
            Afficher ({filteredMatchesCount} Match{filteredMatchesCount > 1 ? 's' : ''})
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdvancedFilterDrawer;
