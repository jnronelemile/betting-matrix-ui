import React, { useMemo, useState } from 'react';
import { Zap, RotateCcw, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import {
  SIE_CATEGORIES,
  SIE_FILTER_FAMILIES,
  SIE_FILTER_SCOPES,
  SIE_MECHANISM_GROUPS,
  collectCatalogSuperSignals,
} from '../../utils/sieSignals';
import {
  computeWhatIfCount,
  hasActiveSuperSignalsFilter,
} from '../../utils/filterPredicates';

function TogglePill({ label, count, active, disabled, onClick, title, tone = 'amber' }) {
  const toneActive = {
    amber: 'bg-amber-600 text-white border-amber-500 shadow-2xs',
    emerald: 'bg-emerald-600 text-white border-emerald-500 shadow-2xs',
    sky: 'bg-sky-600 text-white border-sky-500 shadow-2xs',
    indigo: 'bg-indigo-600 text-white border-indigo-500 shadow-2xs',
    slate: 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-slate-700 dark:border-slate-300',
  }[tone] || 'bg-amber-600 text-white border-amber-500';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={Boolean(active)}
      title={title || label}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border transition-colors select-none ${
        active
          ? `${toneActive} font-bold`
          : disabled
            ? 'opacity-40 cursor-not-allowed bg-slate-100/70 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800/70 text-slate-400'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-amber-400 dark:hover:border-amber-500/70 hover:bg-amber-500/5'
      }`}
    >
      <span className="truncate">{label}</span>
      {count != null && (
        <span
          className={`text-[9px] px-1 rounded leading-tight ${
            active
              ? 'bg-white/20 text-white dark:text-inherit'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export function SuperSignalsFilterSection({
  filtersState,
  onToggleFilter,
  onResetSection,
  baseMatches = [],
  filteredUniqueCount = 0,
  filterContext = null,
}) {
  const safeFilters = filtersState || {};
  const sieStatus = filterContext?.sieStatus || 'UNAVAILABLE';
  const sieAvailable = sieStatus === 'AVAILABLE';

  const selectedCategories = Array.isArray(safeFilters.sieCategories) ? safeFilters.sieCategories : [];
  const selectedFamilies = Array.isArray(safeFilters.sieFamilies) ? safeFilters.sieFamilies : [];
  const selectedScopes = Array.isArray(safeFilters.sieScopes) ? safeFilters.sieScopes : [];
  const selectedMechanisms = Array.isArray(safeFilters.sieMechanisms) ? safeFilters.sieMechanisms : [];
  const selectedSpecific = Array.isArray(safeFilters.superSignalsSpecific) ? safeFilters.superSignalsSpecific : [];

  const [specificOpen, setSpecificOpen] = useState(false);
  const [specificSearch, setSpecificSearch] = useState('');

  const isAnySsActive = hasActiveSuperSignalsFilter(safeFilters);
  const isSpecificExpanded = specificOpen || selectedSpecific.length > 0;

  // Full canonical catalog (V9 + single-family SIE + cross-family SIE) + unknown future IDs
  const catalogSignals = useMemo(
    () => collectCatalogSuperSignals(baseMatches),
    [baseMatches]
  );

  // Mechanism options dynamically adapted to active selection; active items ALWAYS stay visible
  const mechanismItems = useMemo(() => {
    return SIE_MECHANISM_GROUPS.map(group => {
      const isActive = selectedMechanisms.includes(group.id);
      const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'sieMechanisms', group.id, filterContext);
      return { ...group, isActive, whatIf };
    }).filter(item => item.isActive || item.whatIf > 0);
  }, [baseMatches, safeFilters, selectedMechanisms, filterContext]);

  const filteredCatalog = useMemo(() => {
    const q = specificSearch.trim().toLowerCase();
    return catalogSignals
      .map(item => {
        const isActive = selectedSpecific.includes(item.id);
        const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'superSignalsSpecific', item.id, filterContext);
        return { ...item, isActive, whatIf };
      })
      .filter(item => {
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) ||
          item.shortLabel.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          item.families.some(f => f.toLowerCase().includes(q))
        );
      });
  }, [catalogSignals, specificSearch, selectedSpecific, baseMatches, safeFilters, filterContext]);

  const groupedCatalog = useMemo(() => {
    return [
      { id: 'LEGACY_V9', label: 'Historiques V9', items: filteredCatalog.filter(i => i.category === 'LEGACY_V9') },
      { id: 'SIE_SINGLE_FAMILY', label: 'Monofamilles SIE', items: filteredCatalog.filter(i => i.category === 'SIE_SINGLE_FAMILY') },
      { id: 'SIE_CROSS_FAMILY', label: 'Interfamilles SIE', items: filteredCatalog.filter(i => i.category === 'SIE_CROSS_FAMILY') },
    ].filter(g => g.items.length > 0);
  }, [filteredCatalog]);

  const allWhatIf = useMemo(
    () => computeWhatIfCount(baseMatches, safeFilters, 'superSignalsAny', null, filterContext),
    [baseMatches, safeFilters, filterContext]
  );

  return (
    <div className="space-y-3">
      {/* Header row with match count */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
          <Zap size={12} className="text-amber-500 shrink-0" />
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {filteredUniqueCount} match{filteredUniqueCount > 1 ? 's' : ''}
          </span>
          {!sieAvailable && (
            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px] text-slate-500">
              V9 seul
            </span>
          )}
        </div>
        {isAnySsActive && !onResetSection && (
          <button
            type="button"
            onClick={onResetSection}
            className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
          >
            <RotateCcw size={10} />
            <span>Réinitialiser</span>
          </button>
        )}
      </div>

      {/* Global Super Signals toggle */}
      <div className="flex flex-wrap gap-1.5">
        <TogglePill
          label="Tous les Super Signals actifs"
          count={safeFilters.superSignalsAny ? filteredUniqueCount : allWhatIf}
          active={Boolean(safeFilters.superSignalsAny)}
          disabled={!safeFilters.superSignalsAny && allWhatIf === 0}
          onClick={() => onToggleFilter('superSignalsAny')}
          tone="amber"
          title="Inclut tous les signaux V9 et SIE actifs (union dédupliquée)"
        />
      </div>

      {/* 1. Origine */}
      <div className="space-y-1">
        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Origine (OU)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SIE_CATEGORIES.map(cat => {
            const isActive = selectedCategories.includes(cat.id);
            const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'sieCategories', cat.id, filterContext);
            const unavailable = !sieAvailable && cat.id !== 'LEGACY_V9';
            return (
              <TogglePill
                key={cat.id}
                label={cat.shortLabel}
                title={cat.label}
                count={isActive ? filteredUniqueCount : (unavailable ? 'N/D' : whatIf)}
                active={isActive}
                disabled={!isActive && (unavailable || whatIf === 0)}
                onClick={() => onToggleFilter('sieCategories', cat.id)}
                tone="emerald"
              />
            );
          })}
        </div>
      </div>

      {/* 2. Familles */}
      <div className="space-y-1">
        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Familles (OU · mono + inter + V9)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SIE_FILTER_FAMILIES.map(fam => {
            const isActive = selectedFamilies.includes(fam.id);
            const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'sieFamilies', fam.id, filterContext);
            const label = fam.legacyOnly ? `${fam.label} (V9)` : fam.label;
            return (
              <TogglePill
                key={fam.id}
                label={label}
                title={fam.legacyOnly ? 'Famille Goals issue des signaux historiques V9 (aucun SUPER GOALS monofamille)' : fam.label}
                count={isActive ? filteredUniqueCount : whatIf}
                active={isActive}
                disabled={!isActive && whatIf === 0}
                onClick={() => onToggleFilter('sieFamilies', fam.id)}
                tone="sky"
              />
            );
          })}
        </div>
      </div>

      {/* 3. Orientation (Scope) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Orientation / Cible (Scope)
          </span>
          <span className="text-[9px] text-slate-400">distinct du déclencheur</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SIE_FILTER_SCOPES.map(scope => {
            const isActive = selectedScopes.includes(scope.id);
            const whatIf = computeWhatIfCount(baseMatches, safeFilters, 'sieScopes', scope.id, filterContext);
            return (
              <TogglePill
                key={scope.id}
                label={scope.label}
                count={isActive ? filteredUniqueCount : whatIf}
                active={isActive}
                disabled={!isActive && whatIf === 0}
                onClick={() => onToggleFilter('sieScopes', scope.id)}
                tone="indigo"
              />
            );
          })}
        </div>
      </div>

      {/* 4. Mécanismes (adaptés aux familles sélectionnées) */}
      <div className="space-y-1">
        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Mécanismes (OU · regroupements de recherche)
        </div>
        {mechanismItems.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {mechanismItems.map(mech => (
              <TogglePill
                key={mech.id}
                label={mech.label}
                title={mech.desc}
                count={mech.isActive ? filteredUniqueCount : mech.whatIf}
                active={mech.isActive}
                disabled={!mech.isActive && mech.whatIf === 0}
                onClick={() => onToggleFilter('sieMechanisms', mech.id)}
                tone="amber"
              />
            ))}
          </div>
        ) : (
          <p className="text-[10px] text-slate-400 italic">
            Aucun mécanisme disponible sur la sélection courante.
          </p>
        )}
      </div>

      {/* 5. Signaux spécifiques (repliable, catalogue canonique complet) */}
      <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
        <button
          type="button"
          onClick={() => setSpecificOpen(prev => !prev)}
          aria-expanded={isSpecificExpanded}
          className="w-full flex items-center justify-between gap-2 py-1.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            {isSpecificExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>Signaux spécifiques</span>
            <span className="font-mono text-[9px] text-slate-400 font-normal">
              ({catalogSignals.length})
            </span>
            {selectedSpecific.length > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-mono text-[9px]">
                {selectedSpecific.length}
              </span>
            )}
          </span>
        </button>

        {isSpecificExpanded && (
          <div className="mt-1.5 space-y-2.5 p-2 rounded-lg border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/40">
            <div className="relative flex items-center">
              <Search size={12} className="absolute left-2.5 text-slate-400" />
              <input
                type="text"
                value={specificSearch}
                onChange={(e) => setSpecificSearch(e.target.value)}
                placeholder="Rechercher un signal (ex: Throws, Divergence...)"
                className="w-full pl-7 pr-7 py-1.5 rounded-md text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
              {specificSearch && (
                <button
                  type="button"
                  onClick={() => setSpecificSearch('')}
                  className="absolute right-2 text-slate-400 hover:text-rose-500"
                  aria-label="Effacer la recherche de signaux"
                >
                  <X size={11} />
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5 custom-scrollbar">
              {groupedCatalog.map(group => (
                <div key={group.id} className="space-y-1">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    {group.label}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {group.items.map(item => {
                      const label = item.deferred ? `${item.label} (Différé)` : item.label;
                      const countText = item.isActive ? filteredUniqueCount : item.whatIf;
                      return (
                        <TogglePill
                          key={item.id}
                          label={label}
                          title={`${item.label} — ${item.id}${item.presentInRun ? '' : ' (absent du RUN actif)'}`}
                          count={countText}
                          active={item.isActive}
                          disabled={!item.isActive && item.whatIf === 0}
                          onClick={() => onToggleFilter('superSignalsSpecific', item.id)}
                          tone="amber"
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
              {groupedCatalog.length === 0 && (
                <p className="text-[10px] text-slate-400 italic text-center py-2">
                  Aucun signal correspondant.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-snug">
        Tous les critères Super Signals combinés sont évalués sur le même signal actif. Compteurs en Match_ID uniques.
      </p>
    </div>
  );
}

export default SuperSignalsFilterSection;
