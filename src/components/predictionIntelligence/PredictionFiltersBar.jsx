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
  CornerUpRight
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

export function PredictionFiltersBar({
  filters,
  onChangeFilter,
  onBatchUpdateFilters = null,
  onResetFilters,
  allLeagueItems = [],
  filteredCount = 0,
  totalMatchesInLeague = 0,
  visibleMatchesCount = 0,
  nowMs
}) {
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  const dynamicOptions = useMemo(() => {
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

  return (
    <>
      {/* Mini-barre sticky mobile uniquement (< md) pour garder accès rapide sans masquer l'écran */}
      <div className="md:hidden sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 shadow-sm flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-bold text-slate-800 dark:text-slate-100 shrink-0">
            {filteredCount} préd.
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold truncate">
            {filters.marketScopeGroup === 'CLASSIC' ? 'Classiques' : filters.marketScopeGroup === 'ALL' ? 'Tous' : 'Statistiques'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsAdvancedOpen(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
        >
          <SlidersHorizontal size={12} />
          <span>Filtres</span>
          {advancedActiveCount > 0 && (
            <span className="px-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
              {advancedActiveCount}
            </span>
          )}
        </button>
      </div>

      {/* Sous-barre sticky desktop (md+) compacte, contrastée et avec bordure d'accent */}
      <div className="md:sticky md:top-0 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 border-b-2 border-b-emerald-500/45 dark:border-b-emerald-500/40 rounded-xl px-2.5 py-2 sm:px-3 sm:py-2 shadow-md shadow-slate-900/5 dark:shadow-black/30 flex flex-col gap-1.5">
        {/* Rangée 1 : Périmètre prioritaire + Temporalité dynamique */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Périmètre prioritaire */}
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
                className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                  filters.marketScopeGroup === opt.id
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Temporalité dynamique */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
              <Clock size={11} />
              {localClockLabel || 'Horloge'}
            </span>
            {[
              { id: 'upcoming', label: 'À venir' },
              { id: 'started_or_past', label: 'Passés & Live' },
              { id: 'all', label: `Tout le RUN (${totalMatchesInLeague})` }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFilter('temporalMode', opt.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                  filters.temporalMode === opt.id
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Rangée 2 : Familles stat, Catégorie marché, Compteur, Bouton Filtres avancés */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80">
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
              className="h-7 px-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-800 dark:text-slate-200 disabled:opacity-45"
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
              onClick={() => setIsAdvancedOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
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

        {/* Rangée 3 : Raccourcis analytiques modifiables */}
        <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80">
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
          <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80">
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

      <PredictionAdvancedFiltersDrawer
        isOpen={isAdvancedOpen}
        onClose={() => setIsAdvancedOpen(false)}
        filters={filters}
        onChangeFilter={onChangeFilter}
        onResetFilters={onResetFilters}
        dynamicOptions={dynamicOptions}
        filteredCount={filteredCount}
      />
    </>
  );
}
