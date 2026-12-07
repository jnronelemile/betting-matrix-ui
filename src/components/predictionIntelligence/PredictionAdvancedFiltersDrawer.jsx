import React, { useMemo, useState } from 'react';
import {
  X,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  Percent,
  CheckCircle2,
  Activity,
  Cpu,
  GitCompare,
  ShieldAlert
} from 'lucide-react';
import {
  QUALITATIVE_TIERS,
  SERIES_SIGNAL_STATES,
  PROBABILISTIC_STAGES,
  FE001_STATUSES,
  PARAMETER_PROVENANCES,
  LINE_ORIGINS,
  MARKET_COVERAGE_STATUSES,
  LEAGUE_PROFILE_RULE_STATUSES,
  formatEnumLabel
} from '../../utils/predictionIntelligenceLoader';

function CollapsibleFilterGroup({ title, icon = null, activeCount = 0, isOpen, onToggle, children }) {
  return (
    <div className="shrink-0 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/60 dark:bg-slate-950/40">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left bg-slate-100/80 dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isOpen ? <ChevronDown size={14} className="text-slate-500 shrink-0" /> : <ChevronRight size={14} className="text-slate-500 shrink-0" />}
          {icon && <span className="text-slate-500 dark:text-slate-400 shrink-0">{icon}</span>}
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
            {title}
          </span>
        </div>
        {activeCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-bold shrink-0">
            {activeCount}
          </span>
        )}
      </button>
      {isOpen && (
        <div className="p-3.5 space-y-3.5 border-t border-slate-200/80 dark:border-slate-800">
          {children}
        </div>
      )}
    </div>
  );
}

function MultiTogglePills({ label, options, selected = [], onToggle, formatLabel = formatEnumLabel }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label} (OR)</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onToggle(opt)}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                active
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {formatLabel(opt)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PredictionAdvancedFiltersDrawer({
  isOpen,
  onClose,
  filters,
  onChangeFilter,
  onResetFilters,
  dynamicOptions,
  filteredCount = 0
}) {
  const [openGroups, setOpenGroups] = useState({
    probabilities: true,
    support: true,
    series: false,
    model: false,
    postInference: false,
    restrictions: false
  });

  const toggleGroup = (key) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleArrayValue = (filterKey, value) => {
    const current = Array.isArray(filters[filterKey]) ? filters[filterKey] : [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChangeFilter(filterKey, next);
  };

  const counts = useMemo(() => {
    return {
      probabilities:
        (filters.probMin !== null && filters.probMin !== undefined ? 1 : 0) +
        (filters.probMax !== null && filters.probMax !== undefined ? 1 : 0) +
        (filters.side !== 'ALL' ? 1 : 0) +
        (filters.direction !== 'ALL' ? 1 : 0) +
        (filters.line !== 'ALL' ? 1 : 0) +
        (String(filters.teamQuery || '').trim() ? 1 : 0),
      support:
        (filters.qualitativeTier !== 'ALL' ? 1 : 0) +
        (filters.qualitativeTiers?.length > 0 ? 1 : 0) +
        (filters.minSupportingMechanisms !== null && filters.minSupportingMechanisms !== undefined ? 1 : 0) +
        (filters.maxFragilities !== null && filters.maxFragilities !== undefined ? 1 : 0) +
        (String(filters.analyticalTextQuery || '').trim() ? 1 : 0),
      series:
        (filters.seriesSignalStates?.length > 0 ? 1 : 0) +
        (filters.seriesRelayStatus && filters.seriesRelayStatus !== 'ALL' ? 1 : 0),
      model:
        (filters.probabilisticStages?.length > 0 ? 1 : 0) +
        (filters.fe001Statuses?.length > 0 ? 1 : 0) +
        (filters.parameterProvenances?.length > 0 ? 1 : 0) +
        (filters.lineOrigins?.length > 0 ? 1 : 0),
      postInference:
        (filters.alignmentCategory !== 'ALL' ? 1 : 0) +
        (filters.inValidatedPoolOnly ? 1 : 0) +
        (filters.inChoixFinauxOnly ? 1 : 0),
      restrictions:
        (filters.operationalStatus !== 'ALL' ? 1 : 0) +
        (filters.restrictionReason !== 'ALL' ? 1 : 0) +
        (filters.marketCoverageStatuses?.length > 0 ? 1 : 0) +
        (filters.leagueProfileRuleStatuses?.length > 0 ? 1 : 0) +
        (filters.killSwitchFilter && filters.killSwitchFilter !== 'ALL' ? 1 : 0) +
        (filters.geoBlacklistedFilter && filters.geoBlacklistedFilter !== 'ALL' ? 1 : 0)
    };
  }, [filters]);

  if (!isOpen) return null;

  const probMinPct = filters.probMin !== null && filters.probMin !== undefined ? String(Math.round(Number(filters.probMin) * 100)) : '';
  const probMaxPct = filters.probMax !== null && filters.probMax !== undefined ? String(Math.round(Number(filters.probMax) * 100)) : '';

  const handleProbPctChange = (key, rawVal) => {
    if (rawVal === '') {
      onChangeFilter(key, null);
      return;
    }
    const num = Number(rawVal);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(0, Math.min(100, num));
    onChangeFilter(key, clamped / 100);
  };

  const handleIntBoundChange = (key, rawVal) => {
    if (rawVal === '') {
      onChangeFilter(key, null);
      return;
    }
    const num = Number.parseInt(rawVal, 10);
    if (!Number.isFinite(num) || num < 0) return;
    onChangeFilter(key, num);
  };

  const stageOptions = dynamicOptions.stages?.length > 0 ? dynamicOptions.stages : PROBABILISTIC_STAGES;
  const tierOptions = dynamicOptions.tiers?.length > 0 ? dynamicOptions.tiers : QUALITATIVE_TIERS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Filtres avancés Prediction Intelligence"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full sm:w-[460px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full bg-white dark:bg-slate-900 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={15} className="text-emerald-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Filtres analytiques avancés
              </h2>
              <span className="text-[11px] font-mono text-slate-500">({filteredCount} résultats)</span>
            </div>
            <span className="text-[10px] text-slate-500">
              Combinaison AND entre dimensions · OR au sein des sélections multiples
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les filtres avancés"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {/* 1. Probabilités */}
          <CollapsibleFilterGroup
            title="Probabilités & Cible"
            icon={<Percent size={13} />}
            activeCount={counts.probabilities}
            isOpen={openGroups.probabilities}
            onToggle={() => toggleGroup('probabilities')}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Probabilité min (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Probabilité minimale (%)"
                  value={probMinPct}
                  onChange={(e) => handleProbPctChange('probMin', e.target.value)}
                  placeholder="0 - 100"
                  className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Probabilité max (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Probabilité maximale (%)"
                  value={probMaxPct}
                  onChange={(e) => handleProbPctChange('probMax', e.target.value)}
                  placeholder="0 - 100"
                  className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Recherche Équipe / Marché
              <input
                type="text"
                aria-label="Rechercher une équipe ou un marché"
                value={filters.teamQuery}
                onChange={(e) => onChangeFilter('teamQuery', e.target.value)}
                placeholder="Ex: Bournemouth, CORNERS..."
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Côté
                <select
                  aria-label="Filtrer par côté"
                  value={filters.side}
                  onChange={(e) => onChangeFilter('side', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Tous</option>
                  <option value="HOME">HOME</option>
                  <option value="AWAY">AWAY</option>
                  <option value="MATCH">MATCH</option>
                  <option value="DRAW">DRAW</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Direction
                <select
                  aria-label="Filtrer par direction"
                  value={filters.direction}
                  onChange={(e) => onChangeFilter('direction', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Toutes</option>
                  {dynamicOptions.directions.map((dir) => (
                    <option key={dir} value={dir}>{dir}</option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Ligne
                <select
                  aria-label="Filtrer par ligne"
                  value={filters.line}
                  onChange={(e) => onChangeFilter('line', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Toutes</option>
                  {dynamicOptions.hasNoLine && <option value="NO_LINE">NO_LINE</option>}
                  {dynamicOptions.lines.map((ln) => (
                    <option key={ln} value={ln}>{ln}</option>
                  ))}
                </select>
              </label>
            </div>
          </CollapsibleFilterGroup>

          {/* 2. Soutien analytique */}
          <CollapsibleFilterGroup
            title="Soutien analytique"
            icon={<CheckCircle2 size={13} />}
            activeCount={counts.support}
            isOpen={openGroups.support}
            onToggle={() => toggleGroup('support')}
          >
            <MultiTogglePills
              label="Appréciations analytiques"
              options={tierOptions}
              selected={filters.qualitativeTiers || []}
              onToggle={(val) => toggleArrayValue('qualitativeTiers', val)}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Mécanismes soutien min
                <input
                  type="number"
                  min={0}
                  step={1}
                  aria-label="Nombre minimal de mécanismes de soutien"
                  value={filters.minSupportingMechanisms ?? ''}
                  onChange={(e) => handleIntBoundChange('minSupportingMechanisms', e.target.value)}
                  placeholder="Ex: 1"
                  className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Fragilités max (0 = aucune)
                <input
                  type="number"
                  min={0}
                  step={1}
                  aria-label="Nombre maximal de fragilités"
                  value={filters.maxFragilities ?? ''}
                  onChange={(e) => handleIntBoundChange('maxFragilities', e.target.value)}
                  placeholder="Ex: 0"
                  className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Recherche dans mécanismes / fragilités / inférences
              <input
                type="text"
                aria-label="Recherche textuelle analytique"
                value={filters.analyticalTextQuery || ''}
                onChange={(e) => onChangeFilter('analyticalTextQuery', e.target.value)}
                placeholder="Ex: diverges, underestimation, overdispersion..."
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
              />
            </label>
          </CollapsibleFilterGroup>

          {/* 3. Series */}
          <CollapsibleFilterGroup
            title="Diagnostic Series"
            icon={<Activity size={13} />}
            activeCount={counts.series}
            isOpen={openGroups.series}
            onToggle={() => toggleGroup('series')}
          >
            <MultiTogglePills
              label="État Diagnostic Series"
              options={SERIES_SIGNAL_STATES}
              selected={filters.seriesSignalStates || []}
              onToggle={(val) => toggleArrayValue('seriesSignalStates', val)}
            />

            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Disponibilité du relais L5 (fe_relay)
              <select
                aria-label="Disponibilité du relais L5"
                value={filters.seriesRelayStatus || 'ALL'}
                onChange={(e) => onChangeFilter('seriesRelayStatus', e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Tous</option>
                <option value="AVAILABLE">Relais L5 disponible</option>
                <option value="ABSENT">Relais L5 absent</option>
              </select>
            </label>
          </CollapsibleFilterGroup>

          {/* 4. Modèle et provenance */}
          <CollapsibleFilterGroup
            title="Modèle et provenance"
            icon={<Cpu size={13} />}
            activeCount={counts.model}
            isOpen={openGroups.model}
            onToggle={() => toggleGroup('model')}
          >
            <MultiTogglePills
              label="Étape probabiliste"
              options={stageOptions}
              selected={filters.probabilisticStages || []}
              onToggle={(val) => toggleArrayValue('probabilisticStages', val)}
              formatLabel={(v) => v}
            />

            <MultiTogglePills
              label="Statut FE-001 (lorsqu'applicable)"
              options={FE001_STATUSES}
              selected={filters.fe001Statuses || []}
              onToggle={(val) => toggleArrayValue('fe001Statuses', val)}
            />

            <MultiTogglePills
              label="Provenance des paramètres"
              options={PARAMETER_PROVENANCES}
              selected={filters.parameterProvenances || []}
              onToggle={(val) => toggleArrayValue('parameterProvenances', val)}
            />

            <MultiTogglePills
              label="Origine de la ligne"
              options={LINE_ORIGINS}
              selected={filters.lineOrigins || []}
              onToggle={(val) => toggleArrayValue('lineOrigins', val)}
            />
          </CollapsibleFilterGroup>

          {/* 5. Post-Inférence */}
          <CollapsibleFilterGroup
            title="Post-Inférence"
            icon={<GitCompare size={13} />}
            activeCount={counts.postInference}
            isOpen={openGroups.postInference}
            onToggle={() => toggleGroup('postInference')}
          >
            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Alignement Post-Inférence
              <select
                aria-label="Filtrer par alignement Post-Inférence"
                value={filters.alignmentCategory}
                onChange={(e) => onChangeFilter('alignmentCategory', e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Tous alignements</option>
                <option value="CONVERGENT">Convergences (toutes)</option>
                <option value="DIVERGENT">Divergences (toutes)</option>
                {dynamicOptions.alignments.map((align) => (
                  <option key={align} value={align}>{formatEnumLabel(align)}</option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                <input
                  type="checkbox"
                  aria-label="Filtrer dans Pool validé uniquement"
                  checked={Boolean(filters.inValidatedPoolOnly)}
                  onChange={(e) => onChangeFilter('inValidatedPoolOnly', e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Dans Pool validé uniquement</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                <input
                  type="checkbox"
                  checked={Boolean(filters.inChoixFinauxOnly)}
                  onChange={(e) => onChangeFilter('inChoixFinauxOnly', e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Dans CHOIX_FINAUX uniquement</span>
              </label>
            </div>
          </CollapsibleFilterGroup>

          {/* 6. Restrictions */}
          <CollapsibleFilterGroup
            title="Restrictions & Couverture"
            icon={<ShieldAlert size={13} />}
            activeCount={counts.restrictions}
            isOpen={openGroups.restrictions}
            onToggle={() => toggleGroup('restrictions')}
          >
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Statut opérationnel
                <select
                  aria-label="Filtrer par statut opérationnel"
                  value={filters.operationalStatus}
                  onChange={(e) => onChangeFilter('operationalStatus', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Tous</option>
                  <option value="ACTIONABLE">Actionable</option>
                  <option value="RESTRICTED">Restreint</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Raison restriction
                <select
                  aria-label="Filtrer par raison de restriction"
                  value={filters.restrictionReason}
                  onChange={(e) => onChangeFilter('restrictionReason', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Toutes</option>
                  {dynamicOptions.restrictionReasons.map((reason) => (
                    <option key={reason} value={reason}>{reason}</option>
                  ))}
                </select>
              </label>
            </div>

            <MultiTogglePills
              label="Couverture marché"
              options={MARKET_COVERAGE_STATUSES}
              selected={filters.marketCoverageStatuses || []}
              onToggle={(val) => toggleArrayValue('marketCoverageStatuses', val)}
            />

            <MultiTogglePills
              label="Règle profil ligue"
              options={LEAGUE_PROFILE_RULE_STATUSES}
              selected={filters.leagueProfileRuleStatuses || []}
              onToggle={(val) => toggleArrayValue('leagueProfileRuleStatuses', val)}
            />

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Kill Switch
                <select
                  aria-label="Filtrer par Kill Switch"
                  value={filters.killSwitchFilter || 'ALL'}
                  onChange={(e) => onChangeFilter('killSwitchFilter', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Tous</option>
                  <option value="ACTIVE">Actif</option>
                  <option value="INACTIVE">Inactif</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Géo-blacklist
                <select
                  aria-label="Filtrer par géo-blacklist"
                  value={filters.geoBlacklistedFilter || 'ALL'}
                  onChange={(e) => onChangeFilter('geoBlacklistedFilter', e.target.value)}
                  className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Tous</option>
                  <option value="BLACKLISTED">Blacklisté</option>
                  <option value="NOT_BLACKLISTED">Autorisé</option>
                </select>
              </label>
            </div>
          </CollapsibleFilterGroup>
        </div>

        <div className="sticky bottom-0 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw size={13} />
            Réinitialiser
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            Voir {filteredCount} résultat(s)
          </button>
        </div>
      </aside>
    </div>
  );
}
