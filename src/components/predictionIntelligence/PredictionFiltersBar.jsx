import React, { useMemo, useState } from 'react';
import {
  Filter,
  RotateCcw,
  Clock,
  SlidersHorizontal,
  X,
  Crosshair,
  Target,
  Flag,
  CornerUpRight,
  Radio
} from 'lucide-react';
import {
  STATISTICAL_FAMILIES,
  QUALITATIVE_TIERS,
  PROBABILISTIC_STAGES,
  ALIGNMENT_CATEGORIES,
  INITIAL_PI_FILTERS,
  formatEnumLabel
} from '../../utils/predictionIntelligenceLoader';
import {
  ANALYTICAL_FILTER_PRESETS,
  buildActiveFilterChips,
  countAdvancedActiveFilters
} from '../../utils/predictionIntelligencePresentation';
import { PredictionAdvancedFiltersDrawer } from './PredictionAdvancedFiltersDrawer';

export function usePredictionFilterOptions(allLeagueItems = []) {
  return useMemo(() => {
    const directions = new Set();
    const lines = new Set();
    let hasNoLine = false;
    const tiers = new Set(QUALITATIVE_TIERS);
    const stages = new Set(PROBABILISTIC_STAGES);
    const alignments = new Set(ALIGNMENT_CATEGORIES);
    const restrictionReasons = new Set();

    for (const item of allLeagueItems) {
      if (item.direction) directions.add(item.direction);
      if (item.line === null || item.line === undefined) {
        hasNoLine = true;
      } else {
        lines.add(String(item.line));
      }
      const tier = item.epistemic_breakdown?.analytical_support_profile?.qualitative_tier;
      if (tier) tiers.add(tier);
      if (item.probabilistic_stage) stages.add(item.probabilistic_stage);
      const align = item.post_inference_confrontation?.alignment_category;
      if (align) alignments.add(align);
      for (const reason of item.operational_eligibility?.restriction_reasons || []) {
        restrictionReasons.add(reason);
      }
    }

    return {
      directions: [...directions].sort(),
      lines: [...lines].sort((a, b) => Number(a) - Number(b)),
      hasNoLine,
      tiers: [...tiers],
      stages: [...stages],
      alignments: [...alignments],
      restrictionReasons: [...restrictionReasons].sort()
    };
  }, [allLeagueItems]);
}

export function PredictionFiltersBar({
  filters,
  onChangeFilter,
  onBatchUpdateFilters = null,
  onResetFilters,
  allLeagueItems = [],
  filteredCount = 0,
  totalMatchesInLeague = 0,
  visibleMatchesCount = 0,
  temporalCounts = null,
  nowMs,
  embeddedInDock = false,
  onOpenAdvanced = null
}) {
  const [internalAdvancedOpen, setInternalAdvancedOpen] = useState(false);

  const dynamicOptions = usePredictionFilterOptions(allLeagueItems);

  const localClockLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(nowMs));
    } catch {
      return '';
    }
  }, [nowMs]);

  const counts = temporalCounts || {
    upcoming: 0,
    live: 0,
    past: 0,
    scheduleUnavailable: 0,
    all: totalMatchesInLeague
  };

  const renderFamilyPillIcon = (fam) => {
    if (fam === 'SHOTS') return <Crosshair size={11} className="shrink-0" />;
    if (fam === 'SOT') return <Target size={11} className="shrink-0" />;
    if (fam === 'CORNERS') return <Flag size={11} className="shrink-0" />;
    if (fam === 'THROWS') return <CornerUpRight size={11} className="shrink-0" />;
    return null;
  };

  const activeChips = useMemo(() => buildActiveFilterChips(filters), [filters]);
  const advancedActiveCount = useMemo(() => countAdvancedActiveFilters(filters), [filters]);
  const isClassicOnly = filters.marketScopeGroup === 'CLASSIC';

  const openAdvancedDrawer = () => {
    if (onOpenAdvanced) onOpenAdvanced();
    else setInternalAdvancedOpen(true);
  };

  const isPresetActive = (preset) => {
    return Object.entries(preset.patch).every(([key, expected]) => {
      const actual = filters[key];
      if (Array.isArray(expected)) {
        return Array.isArray(actual) && expected.length === actual.length && expected.every((v, i) => v === actual[i]);
      }
      return actual === expected;
    });
  };

  const handlePresetClick = (preset) => {
    const nextFilters = {
      ...INITIAL_PI_FILTERS,
      matchId: filters.matchId,
      temporalMode: filters.temporalMode,
      ...preset.patch
    };
    if (onBatchUpdateFilters) {
      onBatchUpdateFilters(nextFilters);
    } else {
      Object.entries(nextFilters).forEach(([k, v]) => onChangeFilter(k, v));
    }
  };

  const handleScopeGroupClick = (nextGroup) => {
    if (onBatchUpdateFilters) {
      if (nextGroup === 'CLASSIC') {
        onBatchUpdateFilters({
          marketScopeGroup: 'CLASSIC',
          statFamily: 'ALL',
          marketScope: 'ALL'
        });
      } else if (nextGroup === 'STATISTICAL') {
        onBatchUpdateFilters({
          marketScopeGroup: 'STATISTICAL',
          marketScope: filters.marketScope === 'CLASSIC' ? 'ALL' : filters.marketScope
        });
      } else {
        onBatchUpdateFilters({ marketScopeGroup: nextGroup });
      }
      return;
    }

    onChangeFilter('marketScopeGroup', nextGroup);
    if (nextGroup === 'CLASSIC') {
      onChangeFilter('statFamily', 'ALL');
      onChangeFilter('marketScope', 'ALL');
    } else if (nextGroup === 'STATISTICAL' && filters.marketScope === 'CLASSIC') {
      onChangeFilter('marketScope', 'ALL');
    }
  };

  const temporalOptions = [
    {
      id: 'upcoming',
      label: `À venir (${counts.upcoming})`,
      shortLabel: `À venir (${counts.upcoming})`,
      title: 'Matchs dont le coup d’envoi est postérieur à l’horloge actuelle'
    },
    {
      id: 'live',
      label: `Live estimé (${counts.live})`,
      shortLabel: `Live (${counts.live})`,
      title: 'Fenêtre horaire estimée 0–115 min après coup d’envoi (aucun flux score temps réel · probabilités pré-match)',
      isLive: true
    },
    {
      id: 'past',
      label: `Passés (${counts.past})`,
      shortLabel: `Passés (${counts.past})`,
      title: 'Coup d’envoi dépassé de plus de 115 min (sans présumer que le match est terminé)'
    },
    {
      id: 'all',
      label: `Tout le RUN (${counts.all})`,
      shortLabel: `Tout (${counts.all})`,
      title: 'Inclut tous les matchs de la ligue, y compris les horaires indisponibles'
    }
  ];

  return (
    <>
      {/* Barre compacte mobile intégrée au dock sticky (< md) : temporalité + compteur + filtres avancés */}
      <div className="md:hidden flex flex-col gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/80 text-xs">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono text-slate-500 shrink-0 mr-0.5">
            <Clock size={10} />
            {localClockLabel || ''}
          </span>
          {temporalOptions.map((opt) => {
            const active = filters.temporalMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.title}
                onClick={() => onChangeFilter('temporalMode', opt.id)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? opt.isLive
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                      : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {opt.isLive && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      counts.live > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                )}
                <span>{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono font-bold text-[11px] text-slate-800 dark:text-slate-100 shrink-0">
              {filteredCount} préd.
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold truncate">
              {filters.marketScopeGroup === 'CLASSIC' ? 'Classiques' : filters.marketScopeGroup === 'ALL' ? 'Tous' : 'Statistiques'}
            </span>
            {filters.temporalMode === 'live' && (
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 truncate">
                · Pré-match
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={openAdvancedDrawer}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border shrink-0 ${
              advancedActiveCount > 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal size={11} />
            <span>Filtres</span>
            {advancedActiveCount > 0 && (
              <span className="px-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
                {advancedActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Contrôles complets desktop (toujours visibles dans le dock sticky md+) */}
      <div
        className={
          embeddedInDock
            ? 'hidden md:flex flex-col gap-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-800'
            : 'hidden md:flex md:sticky md:top-0 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 border-b-2 border-b-emerald-500/45 dark:border-b-emerald-500/40 rounded-xl px-3 py-2 shadow-md shadow-slate-900/5 dark:shadow-black/30 flex-col gap-1.5'
        }
      >
        {/* Rangée 1 : Périmètre prioritaire + Temporalité dynamique (À venir / Live estimé / Passés / Tout le RUN) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'STATISTICAL', label: 'Statistiques (prioritaire)' },
              { id: 'CLASSIC', label: 'Classiques (secondaire)' },
              { id: 'ALL', label: 'Tous' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleScopeGroupClick(opt.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors ${
                  filters.marketScopeGroup === opt.id
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5"
              title="Classification horaire dynamique (Live estimé = 0–115 min après coup d’envoi, probabilités pré-match)"
            >
              <Clock size={11} />
              {localClockLabel || 'Horloge'}
            </span>
            {temporalOptions.map((opt) => {
              const active = filters.temporalMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.title}
                  onClick={() => onChangeFilter('temporalMode', opt.id)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors ${
                    active
                      ? opt.isLive
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                        : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40'
                      : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.isLive && (
                    <Radio
                      size={11}
                      className={counts.live > 0 ? 'text-emerald-500 animate-pulse' : 'text-slate-400'}
                    />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
            {filters.temporalMode === 'live' && (
              <span
                className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium pl-1 hidden xl:inline"
                title="Aucune donnée temps réel : fenêtre estimée 0–115 min, probabilités pré-match."
              >
                · Fenêtre 0–115 min (pré-match)
              </span>
            )}
          </div>
        </div>

        {/* Rangée 2 : Familles stat, Catégorie marché, Compteur, Bouton Filtres avancés */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className={`flex flex-wrap items-center gap-1 ${isClassicOnly ? 'opacity-45 pointer-events-none' : ''}`}
              title={isClassicOnly ? 'Désactivé en mode Classiques uniquement' : 'Filtrer par famille statistique'}
            >
              <button
                type="button"
                disabled={isClassicOnly}
                onClick={() => onChangeFilter('statFamily', 'ALL')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                  filters.statFamily === 'ALL'
                    ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 border-transparent'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Toutes fam.
              </button>
              {STATISTICAL_FAMILIES.map((fam) => (
                <button
                  key={fam}
                  type="button"
                  disabled={isClassicOnly}
                  onClick={() => onChangeFilter('statFamily', filters.statFamily === fam ? 'ALL' : fam)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    filters.statFamily === fam
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {renderFamilyPillIcon(fam)}
                  <span>{formatEnumLabel(fam)}</span>
                </button>
              ))}
            </div>

            <select
              aria-label="Filtrer par catégorie de marché"
              value={filters.marketScope}
              disabled={isClassicOnly}
              onChange={(e) => onChangeFilter('marketScope', e.target.value)}
              className="h-6 px-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-800 dark:text-slate-200 disabled:opacity-45"
            >
              <option value="ALL">Toutes catégories</option>
              <option value="MATCH_TOTAL">Match Total</option>
              <option value="TEAM_STATS">Team Stats</option>
              <option value="H2H_STATS">H2H Statistiques</option>
              {filters.marketScopeGroup === 'ALL' && (
                <option value="CLASSIC">Marchés classiques</option>
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono text-slate-500">
              <Filter size={11} className="inline mr-1" />
              {filteredCount} préd. · {visibleMatchesCount}/{totalMatchesInLeague} match(s)
            </span>

            <button
              type="button"
              onClick={openAdvancedDrawer}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold border transition-colors ${
                advancedActiveCount > 0
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filtres avancés</span>
              {advancedActiveCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
                  {advancedActiveCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Rangée 3 : Raccourcis analytiques modifiables (jamais masquée sur desktop) */}
        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
          <span
            className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1"
            title="Préréglages de filtrage modifiables — ni score de confiance ni décision opérationnelle"
          >
            Raccourcis :
          </span>
          {ANALYTICAL_FILTER_PRESETS.map((preset) => {
            const active = isPresetActive(preset);
            return (
              <button
                key={preset.id}
                type="button"
                title={`${preset.description} (modifiable, non décisionnel)`}
                onClick={() => handlePresetClick(preset)}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Ruban de chips actifs si présents */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => onChangeFilter(chip.key, chip.resetValue)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10.5px] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <span>{chip.label}</span>
                <X size={10} />
              </button>
            ))}
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <RotateCcw size={10} />
              Tout réinitialiser
            </button>
          </div>
        )}
      </div>

      {/* Contrôles secondaires mobile accessibles directement sous le dock (sans perte fonctionnelle) */}
      {embeddedInDock === false && null}

      {!onOpenAdvanced && (
        <PredictionAdvancedFiltersDrawer
          isOpen={internalAdvancedOpen}
          onClose={() => setInternalAdvancedOpen(false)}
          filters={filters}
          onChangeFilter={onChangeFilter}
          onResetFilters={onResetFilters}
          dynamicOptions={dynamicOptions}
          filteredCount={filteredCount}
        />
      )}
    </>
  );
}

/**
 * Panneau mobile non-sticky des contrôles complémentaires (Périmètre, Familles, Raccourcis, Chips)
 * pour préserver 100% d'accès sur mobile sans saturer la hauteur du dock sticky.
 */
export function PredictionMobileSecondaryFilters({
  filters,
  onChangeFilter,
  onBatchUpdateFilters = null,
  onResetFilters
}) {
  const activeChips = useMemo(() => buildActiveFilterChips(filters), [filters]);
  const isClassicOnly = filters.marketScopeGroup === 'CLASSIC';

  const isPresetActive = (preset) =>
    Object.entries(preset.patch).every(([key, expected]) => {
      const actual = filters[key];
      if (Array.isArray(expected)) {
        return Array.isArray(actual) && expected.length === actual.length && expected.every((v, i) => v === actual[i]);
      }
      return actual === expected;
    });

  const handleScopeGroupClick = (nextGroup) => {
    if (onBatchUpdateFilters) {
      if (nextGroup === 'CLASSIC') {
        onBatchUpdateFilters({ marketScopeGroup: 'CLASSIC', statFamily: 'ALL', marketScope: 'ALL' });
      } else if (nextGroup === 'STATISTICAL') {
        onBatchUpdateFilters({
          marketScopeGroup: 'STATISTICAL',
          marketScope: filters.marketScope === 'CLASSIC' ? 'ALL' : filters.marketScope
        });
      } else {
        onBatchUpdateFilters({ marketScopeGroup: nextGroup });
      }
      return;
    }
    onChangeFilter('marketScopeGroup', nextGroup);
  };

  const handlePresetClick = (preset) => {
    const nextFilters = {
      ...INITIAL_PI_FILTERS,
      matchId: filters.matchId,
      temporalMode: filters.temporalMode,
      ...preset.patch
    };
    if (onBatchUpdateFilters) {
      onBatchUpdateFilters(nextFilters);
    } else {
      Object.entries(nextFilters).forEach(([k, v]) => onChangeFilter(k, v));
    }
  };

  return (
    <div className="md:hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 shadow-sm flex flex-col gap-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        {[
          { id: 'STATISTICAL', label: 'Statistiques' },
          { id: 'CLASSIC', label: 'Classiques' },
          { id: 'ALL', label: 'Tous' }
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleScopeGroupClick(opt.id)}
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
              filters.marketScopeGroup === opt.id
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {opt.label}
          </button>
        ))}

        <select
          aria-label="Catégorie marché mobile"
          value={filters.marketScope}
          disabled={isClassicOnly}
          onChange={(e) => onChangeFilter('marketScope', e.target.value)}
          className="h-6 px-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-800 dark:text-slate-200 disabled:opacity-45 ml-auto"
        >
          <option value="ALL">Toutes catégories</option>
          <option value="MATCH_TOTAL">Match Total</option>
          <option value="TEAM_STATS">Team Stats</option>
          <option value="H2H_STATS">H2H Stats</option>
          {filters.marketScopeGroup === 'ALL' && <option value="CLASSIC">Classiques</option>}
        </select>
      </div>

      {!isClassicOnly && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => onChangeFilter('statFamily', 'ALL')}
            className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border shrink-0 ${
              filters.statFamily === 'ALL'
                ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 border-transparent'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            Toutes fam.
          </button>
          {STATISTICAL_FAMILIES.map((fam) => (
            <button
              key={fam}
              type="button"
              onClick={() => onChangeFilter('statFamily', filters.statFamily === fam ? 'ALL' : fam)}
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border shrink-0 ${
                filters.statFamily === fam
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {formatEnumLabel(fam)}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1 border-t border-slate-200/70 dark:border-slate-800">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 shrink-0 mr-0.5">
          Raccourcis :
        </span>
        {ANALYTICAL_FILTER_PRESETS.map((preset) => {
          const active = isPresetActive(preset);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetClick(preset)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                active
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-800">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => onChangeFilter(chip.key, chip.resetValue)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-700 dark:text-slate-300"
            >
              <span>{chip.label}</span>
              <X size={10} />
            </button>
          ))}
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-slate-600 dark:text-slate-400"
          >
            <RotateCcw size={10} />
            Réinit.
          </button>
        </div>
      )}
    </div>
  );
}
