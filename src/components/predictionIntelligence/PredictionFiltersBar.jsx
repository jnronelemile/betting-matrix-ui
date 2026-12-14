import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Radio,
  ChevronDown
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
  ENGINE_RANK_VALUES,
  buildActiveFilterChips,
  countAdvancedActiveFilters
} from '../../utils/predictionIntelligencePresentation';
import { PredictionAdvancedFiltersDrawer } from './PredictionAdvancedFiltersDrawer';
import { PiFilterChip, PiSecondaryButton } from './piPrimitives';

function EngineRankPopoverControl({ selectedRanks = [], disabled = false, onChangeRanks }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const normalized = useMemo(
    () =>
      [...new Set((Array.isArray(selectedRanks) ? selectedRanks : []).map(Number).filter((r) => Number.isInteger(r) && r >= 1 && r <= 4))].sort(
        (a, b) => a - b
      ),
    [selectedRanks]
  );

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleRank = (rank) => {
    const next = normalized.includes(rank)
      ? normalized.filter((r) => r !== rank)
      : [...normalized, rank].sort((a, b) => a - b);
    onChangeRanks(next);
  };

  const isTop1 = normalized.length === 1 && normalized[0] === 1;
  const isTop2 = normalized.length === 2 && normalized[0] === 1 && normalized[1] === 2;
  const hasSelection = normalized.length > 0;

  const buttonLabel = !hasSelection
    ? 'Rang moteur'
    : isTop1
      ? 'Rang moteur : Top 1'
      : isTop2
        ? 'Rang moteur : Top 2'
        : `Rang moteur : ${normalized.join(', ')}`;

  return (
    <div ref={rootRef} className="relative">
      <PiFilterChip
        selected={hasSelection}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Filtrer par Rang moteur"
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className="h-[26px] px-2 text-[11px]"
      >
        <span className="inline-flex items-center gap-1">
          <span>{buttonLabel}</span>
          <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </PiFilterChip>

      {open && !disabled && (
        <div
          role="dialog"
          aria-label="Options Rang moteur"
          className="pi-popover-surface absolute left-0 top-full mt-1.5 z-50 w-[268px] p-2.5 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Rang moteur (MATCH TOTAL · OR)
            </span>
            {hasSelection && (
              <button
                type="button"
                onClick={() => onChangeRanks([])}
                className="text-[10px] font-semibold text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
              >
                Effacer
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1">
            <PiFilterChip
              selected={!hasSelection}
              onClick={() => onChangeRanks([])}
              className="px-2 py-0.5 text-[11px]"
            >
              Tous
            </PiFilterChip>
            {ENGINE_RANK_VALUES.map((r) => (
              <PiFilterChip
                key={r}
                selected={normalized.includes(r)}
                onClick={() => toggleRank(r)}
                className="px-2 py-0.5 text-[11px]"
              >
                Rang {r}
              </PiFilterChip>
            ))}
          </div>

          <div className="flex items-center gap-1 pt-1.5 border-t border-[var(--pi-border-subtle)]">
            <span className="text-[10px] font-semibold text-[var(--pi-text-muted)] mr-0.5">
              Raccourcis :
            </span>
            <PiFilterChip
              selected={isTop1}
              onClick={() => onChangeRanks(isTop1 ? [] : [1])}
              className="px-2 py-0.5 text-[11px]"
            >
              Top 1
            </PiFilterChip>
            <PiFilterChip
              selected={isTop2}
              onClick={() => onChangeRanks(isTop2 ? [] : [1, 2])}
              className="px-2 py-0.5 text-[11px]"
            >
              Top 2
            </PiFilterChip>
          </div>

          <p className="text-[10px] text-[var(--pi-text-muted)] leading-snug">
            Filtre les familles MATCH TOTAL uniquement (exclut les rangs indisponibles). Aucun recalcul après filtrage.
          </p>
        </div>
      )}
    </div>
  );
}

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
      engineRanks: Array.isArray(filters.engineRanks) ? filters.engineRanks : [],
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
          marketScope: 'ALL',
          engineRanks: []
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

  const isTop1 =
    Array.isArray(filters.engineRanks) &&
    filters.engineRanks.length === 1 &&
    filters.engineRanks[0] === 1;
  const isTop2 =
    Array.isArray(filters.engineRanks) &&
    filters.engineRanks.length === 2 &&
    filters.engineRanks.includes(1) &&
    filters.engineRanks.includes(2);

  return (
    <>
      {/* Barre compacte mobile intégrée au dock sticky (< md) : temporalité + compteur + filtres avancés */}
      <div className="md:hidden flex flex-col gap-1.5 pt-1 border-t border-[var(--pi-border-subtle)] text-xs">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono text-[var(--pi-text-muted)] shrink-0 mr-0.5">
            <Clock size={10} />
            {localClockLabel || ''}
          </span>
          <div className="pi-segmented-group shrink-0">
            {temporalOptions.map((opt) => {
              const active = filters.temporalMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  data-selected={active ? 'true' : 'false'}
                  title={opt.title}
                  onClick={() => onChangeFilter('temporalMode', opt.id)}
                  className="pi-segmented-btn px-2 text-[10.5px]"
                >
                  {opt.isLive && (
                    <span
                      className={`inline-block w-1.5 h-1.5 rounded-full ${
                        active
                          ? 'bg-current'
                          : counts.live > 0
                            ? 'bg-emerald-500 animate-pulse'
                            : 'bg-slate-400'
                      }`}
                    />
                  )}
                  <span>{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono font-bold text-[11px] text-[var(--pi-text-primary)] shrink-0">
              {filteredCount} préd.
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] text-[10px] font-semibold truncate">
              {filters.marketScopeGroup === 'CLASSIC' ? 'Classiques' : filters.marketScopeGroup === 'ALL' ? 'Tous' : 'Statistiques'}
            </span>
            {filters.temporalMode === 'live' && (
              <span className="text-[10px] text-[var(--pi-tab-active)] truncate">
                · Pré-match
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                aria-label="Réinitialiser tous les filtres"
                title="Tout réinitialiser"
                className="pi-icon-btn"
              >
                <RotateCcw size={12} aria-hidden="true" />
              </button>
            )}
            <PiSecondaryButton
              onClick={openAdvancedDrawer}
              data-active={advancedActiveCount > 0 ? 'true' : 'false'}
              className={`h-[26px] px-2 text-[11px] shrink-0 ${
                advancedActiveCount > 0 ? 'border-[var(--pi-filter-active-bd)]' : ''
              }`}
            >
              <SlidersHorizontal size={11} />
              <span>Filtres</span>
              {advancedActiveCount > 0 && (
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold leading-none"
                  style={{
                    backgroundColor: 'var(--pi-filter-active-bg)',
                    color: 'var(--pi-filter-active-text)'
                  }}
                >
                  {advancedActiveCount}
                </span>
              )}
            </PiSecondaryButton>
          </div>
        </div>
      </div>

      {/* Contrôles complets desktop — Barre de commandes quantitatives compacte (WEB-017 Phase D) */}
      <div
        className={
          embeddedInDock
            ? 'hidden md:flex flex-col gap-1 pt-1 border-t border-[var(--pi-border-subtle)]'
            : 'hidden md:flex md:sticky md:top-0 z-20 pi-dock-surface px-2.5 py-1.5 flex-col gap-1'
        }
      >
        {/* Rangée A : Périmètre marchés | Temporalité (Horloge + segments) | Résultats + Filtres avancés */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="pi-segmented-group" role="group" aria-label="Périmètre des marchés">
              {[
                { id: 'STATISTICAL', label: 'Statistiques', title: 'Marchés statistiques (prioritaire)' },
                { id: 'CLASSIC', label: 'Classiques', title: 'Marchés classiques 1X2 & buts (secondaire)' },
                { id: 'ALL', label: 'Tous', title: 'Tous les marchés (Statistiques + Classiques)' }
              ].map((opt) => {
                const active = filters.marketScopeGroup === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    data-selected={active ? 'true' : 'false'}
                    title={opt.title}
                    onClick={() => handleScopeGroupClick(opt.id)}
                    className="pi-segmented-btn"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <span className="pi-cmd-sep" aria-hidden="true" />

            <span
              className="inline-flex items-center gap-1 text-[10.5px] font-mono font-semibold text-[var(--pi-text-muted)]"
              title="Horloge locale — Classification horaire dynamique (Live estimé = 0–115 min après coup d’envoi, probabilités pré-match)"
            >
              <Clock size={11} aria-hidden="true" />
              <span>{localClockLabel || 'Horloge'}</span>
            </span>

            <div className="pi-segmented-group" role="group" aria-label="Temporalité du RUN">
              {temporalOptions.map((opt) => {
                const active = filters.temporalMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    data-selected={active ? 'true' : 'false'}
                    title={opt.title}
                    onClick={() => onChangeFilter('temporalMode', opt.id)}
                    className="pi-segmented-btn"
                  >
                    {opt.isLive && (
                      <Radio
                        size={11}
                        aria-hidden="true"
                        className={
                          active
                            ? 'text-current'
                            : counts.live > 0
                              ? 'text-emerald-500 animate-pulse'
                              : 'text-[var(--pi-text-dim)]'
                        }
                      />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <span className="text-[11px] font-mono tabular-nums text-[var(--pi-text-muted)] whitespace-nowrap">
              <Filter size={11} className="inline mr-1" aria-hidden="true" />
              <strong className="text-[var(--pi-text-primary)]">{filteredCount}</strong> préd. · {visibleMatchesCount}/{totalMatchesInLeague} m.
            </span>

            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                aria-label="Réinitialiser tous les filtres"
                title="Réinitialiser tous les filtres"
                className="pi-icon-btn"
              >
                <RotateCcw size={12} aria-hidden="true" />
              </button>
            )}

            <PiSecondaryButton
              onClick={openAdvancedDrawer}
              data-active={advancedActiveCount > 0 ? 'true' : 'false'}
              className={`h-[26px] px-2 text-[11px] ${
                advancedActiveCount > 0 ? 'border-[var(--pi-filter-active-bd)]' : ''
              }`}
            >
              <SlidersHorizontal size={12} aria-hidden="true" />
              <span>Filtres avancés</span>
              {advancedActiveCount > 0 && (
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold leading-none"
                  style={{
                    backgroundColor: 'var(--pi-filter-active-bg)',
                    color: 'var(--pi-filter-active-text)'
                  }}
                >
                  {advancedActiveCount}
                </span>
              )}
            </PiSecondaryButton>
          </div>
        </div>

        {/* Rangée B : Familles stat | Catégorie marché | Rang moteur + Top 1 / Top 2 */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--pi-border-subtle)]">
          <div
            className={`pi-segmented-group ${isClassicOnly ? 'opacity-45 pointer-events-none' : ''}`}
            role="group"
            aria-label="Familles statistiques"
            title={isClassicOnly ? 'Désactivé en mode Classiques uniquement' : 'Filtrer par famille statistique'}
          >
            <button
              type="button"
              disabled={isClassicOnly}
              aria-pressed={filters.statFamily === 'ALL'}
              data-selected={filters.statFamily === 'ALL' ? 'true' : 'false'}
              onClick={() => onChangeFilter('statFamily', 'ALL')}
              className="pi-segmented-btn"
            >
              Toutes
            </button>
            {STATISTICAL_FAMILIES.map((fam) => {
              const active = filters.statFamily === fam;
              return (
                <button
                  key={fam}
                  type="button"
                  disabled={isClassicOnly}
                  aria-pressed={active}
                  data-selected={active ? 'true' : 'false'}
                  onClick={() => onChangeFilter('statFamily', active ? 'ALL' : fam)}
                  className="pi-segmented-btn"
                >
                  {renderFamilyPillIcon(fam)}
                  <span>{formatEnumLabel(fam)}</span>
                </button>
              );
            })}
          </div>

          <span className="pi-cmd-sep" aria-hidden="true" />

          <select
            aria-label="Filtrer par catégorie de marché"
            value={filters.marketScope}
            disabled={isClassicOnly}
            data-active={!isClassicOnly && filters.marketScope !== 'ALL' ? 'true' : 'false'}
            onChange={(e) => onChangeFilter('marketScope', e.target.value)}
            className="pi-control-field !h-[26px] px-2 text-[11px] font-semibold"
          >
            <option value="ALL">Toutes catégories</option>
            <option value="MATCH_TOTAL">Match Total</option>
            <option value="TEAM_STATS">Team Stats</option>
            <option value="H2H_STATS">H2H Statistiques</option>
            {filters.marketScopeGroup === 'ALL' && (
              <option value="CLASSIC">Marchés classiques</option>
            )}
          </select>

          <span className="pi-cmd-sep" aria-hidden="true" />

          <div className="flex items-center gap-1">
            <EngineRankPopoverControl
              selectedRanks={filters.engineRanks}
              disabled={isClassicOnly}
              onChangeRanks={(nextRanks) => onChangeFilter('engineRanks', nextRanks)}
            />
            <PiFilterChip
              selected={isTop1}
              disabled={isClassicOnly}
              title="Raccourci Rang moteur : Top 1 (MATCH TOTAL uniquement)"
              onClick={() => onChangeFilter('engineRanks', isTop1 ? [] : [1])}
              className="h-[26px] px-2 text-[11px]"
            >
              Top 1
            </PiFilterChip>
            <PiFilterChip
              selected={isTop2}
              disabled={isClassicOnly}
              title="Raccourci Rang moteur : Top 2 (MATCH TOTAL uniquement)"
              onClick={() => onChangeFilter('engineRanks', isTop2 ? [] : [1, 2])}
              className="h-[26px] px-2 text-[11px]"
            >
              Top 2
            </PiFilterChip>
          </div>
        </div>

        {/* Rangée C : 8 Raccourcis analytiques modifiables */}
        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--pi-border-subtle)]">
          <span
            className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mr-0.5"
            title="Préréglages de filtrage modifiables — ni score de confiance ni décision opérationnelle"
          >
            Raccourcis
          </span>
          {ANALYTICAL_FILTER_PRESETS.map((preset) => {
            const active = isPresetActive(preset);
            return (
              <PiFilterChip
                key={preset.id}
                selected={active}
                title={`${preset.description} (modifiable, non décisionnel)`}
                onClick={() => handlePresetClick(preset)}
                className="h-[24px] px-2 text-[10.5px]"
              >
                {preset.label}
              </PiFilterChip>
            );
          })}
        </div>

        {/* Ruban compact de restrictions actives si présentes */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--pi-border-subtle)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mr-0.5">
              Restrictions
            </span>
            {activeChips.map((chip) => (
              <PiFilterChip
                key={chip.key}
                selected
                removable
                onClick={() => onChangeFilter(chip.key, chip.resetValue)}
                className="h-[22px] px-1.5 text-[10.5px]"
              >
                {chip.label}
              </PiFilterChip>
            ))}
            <button
              type="button"
              onClick={onResetFilters}
              className="pi-btn-secondary inline-flex items-center gap-1 h-[22px] px-2 text-[10.5px] ml-auto"
              title="Réinitialiser toutes les restrictions"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span>Réinitialiser</span>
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
    <div className="md:hidden pi-panel px-2.5 py-2 flex flex-col gap-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        {[
          { id: 'STATISTICAL', label: 'Statistiques' },
          { id: 'CLASSIC', label: 'Classiques' },
          { id: 'ALL', label: 'Tous' }
        ].map((opt) => (
          <PiFilterChip
            key={opt.id}
            selected={filters.marketScopeGroup === opt.id}
            onClick={() => handleScopeGroupClick(opt.id)}
            className="px-2 py-0.5 text-[11px]"
          >
            {opt.label}
          </PiFilterChip>
        ))}

        <select
          aria-label="Catégorie marché mobile"
          value={filters.marketScope}
          disabled={isClassicOnly}
          data-active={!isClassicOnly && filters.marketScope !== 'ALL' ? 'true' : 'false'}
          onChange={(e) => onChangeFilter('marketScope', e.target.value)}
          className="pi-control-field h-6 px-1.5 text-[11px] font-semibold ml-auto"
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
          <PiFilterChip
            selected={filters.statFamily === 'ALL'}
            onClick={() => onChangeFilter('statFamily', 'ALL')}
            className="px-2 py-0.5 text-[10.5px] shrink-0"
          >
            Toutes fam.
          </PiFilterChip>
          {STATISTICAL_FAMILIES.map((fam) => (
            <PiFilterChip
              key={fam}
              selected={filters.statFamily === fam}
              onClick={() => onChangeFilter('statFamily', filters.statFamily === fam ? 'ALL' : fam)}
              className="px-2 py-0.5 text-[10.5px] shrink-0"
            >
              {formatEnumLabel(fam)}
            </PiFilterChip>
          ))}
        </div>
      )}

      {!isClassicOnly && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1 border-t border-[var(--pi-border-subtle)]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] shrink-0 mr-0.5">
            Rang :
          </span>
          <PiFilterChip
            selected={!Array.isArray(filters.engineRanks) || filters.engineRanks.length === 0}
            onClick={() => onChangeFilter('engineRanks', [])}
            className="px-2 py-0.5 text-[10px] shrink-0"
          >
            Tous
          </PiFilterChip>
          <PiFilterChip
            selected={Array.isArray(filters.engineRanks) && filters.engineRanks.length === 1 && filters.engineRanks[0] === 1}
            onClick={() =>
              onChangeFilter(
                'engineRanks',
                Array.isArray(filters.engineRanks) && filters.engineRanks.length === 1 && filters.engineRanks[0] === 1
                  ? []
                  : [1]
              )
            }
            className="px-2 py-0.5 text-[10px] shrink-0"
          >
            Top 1
          </PiFilterChip>
          <PiFilterChip
            selected={
              Array.isArray(filters.engineRanks) &&
              filters.engineRanks.length === 2 &&
              filters.engineRanks.includes(1) &&
              filters.engineRanks.includes(2)
            }
            onClick={() =>
              onChangeFilter(
                'engineRanks',
                Array.isArray(filters.engineRanks) &&
                  filters.engineRanks.length === 2 &&
                  filters.engineRanks.includes(1) &&
                  filters.engineRanks.includes(2)
                  ? []
                  : [1, 2]
              )
            }
            className="px-2 py-0.5 text-[10px] shrink-0"
          >
            Top 2
          </PiFilterChip>
          {ENGINE_RANK_VALUES.map((r) => {
            const active = Array.isArray(filters.engineRanks) && filters.engineRanks.includes(r);
            return (
              <PiFilterChip
                key={r}
                selected={active}
                onClick={() => {
                  const cur = Array.isArray(filters.engineRanks) ? filters.engineRanks : [];
                  const next = cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r].sort((a, b) => a - b);
                  onChangeFilter('engineRanks', next);
                }}
                className="px-2 py-0.5 text-[10px] shrink-0"
              >
                Rang {r}
              </PiFilterChip>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1 border-t border-[var(--pi-border-subtle)]">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] shrink-0 mr-0.5">
          Raccourcis :
        </span>
        {ANALYTICAL_FILTER_PRESETS.map((preset) => {
          const active = isPresetActive(preset);
          return (
            <PiFilterChip
              key={preset.id}
              selected={active}
              onClick={() => handlePresetClick(preset)}
              className="px-2 py-0.5 text-[10px] shrink-0"
            >
              {preset.label}
            </PiFilterChip>
          );
        })}
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--pi-border-subtle)]">
          {activeChips.map((chip) => (
            <PiFilterChip
              key={chip.key}
              selected
              removable
              onClick={() => onChangeFilter(chip.key, chip.resetValue)}
              className="px-2 py-0.5 text-[10px]"
            >
              {chip.label}
            </PiFilterChip>
          ))}
          <PiSecondaryButton
            onClick={onResetFilters}
            className="px-2 py-0.5 text-[10px]"
          >
            <RotateCcw size={10} />
            Réinit.
          </PiSecondaryButton>
        </div>
      )}
    </div>
  );
}
