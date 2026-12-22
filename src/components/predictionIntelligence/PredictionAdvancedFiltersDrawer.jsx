import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  RotateCcw,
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
import {
  ENGINE_RANK_VALUES,
  buildActiveFilterChips,
  getSeriesBadgeMeta,
  getTierBadgeMeta
} from '../../utils/predictionIntelligencePresentation';
import { PiFilterChip, PiPrimaryButton, PiSecondaryButton } from './piPrimitives';

const DOMAINS = Object.freeze([
  { id: 'probabilities', label: 'Probabilités & Cible', shortLabel: 'Prob. & Cible', icon: Percent },
  { id: 'support', label: 'Soutien analytique', shortLabel: 'Soutien', icon: CheckCircle2 },
  { id: 'series', label: 'Diagnostic Series', shortLabel: 'Series', icon: Activity },
  { id: 'model', label: 'Modèle et provenance', shortLabel: 'Modèle', icon: Cpu },
  { id: 'postInference', label: 'Post-Inférence', shortLabel: 'Post-Inf.', icon: GitCompare },
  { id: 'restrictions', label: 'Restrictions & Couverture', shortLabel: 'Restrictions', icon: ShieldAlert }
]);

// Conserve le dernier domaine consulté à la réouverture du panneau
let lastVisitedAdvancedDomain = 'probabilities';

function DomainSection({ title, subtitle = null, rightSlot = null, children }) {
  return (
    <div className="flex flex-col gap-2 pb-3.5 border-b border-[var(--pi-border-subtle)] last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
            {title}
          </div>
          {subtitle && (
            <div className="text-[10.5px] text-[var(--pi-text-dim)] leading-snug mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
        {rightSlot && <div className="flex items-center gap-1 shrink-0">{rightSlot}</div>}
      </div>
      {children}
    </div>
  );
}

function MultiToggleGrid({
  options,
  selected = [],
  onToggle,
  formatLabel = formatEnumLabel,
  mono = false,
  renderDot = null
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <PiFilterChip
            key={opt}
            selected={active}
            onClick={() => onToggle(opt)}
            className={`h-[28px] px-2.5 text-[11px] ${mono ? 'font-mono text-[10.5px]' : ''}`}
          >
            <span className="inline-flex items-center gap-1.5">
              {renderDot && renderDot(opt)}
              <span>{formatLabel(opt)}</span>
            </span>
          </PiFilterChip>
        );
      })}
    </div>
  );
}

function renderSeriesSemanticDot(state) {
  if (state === 'FAVORABLE_SIGNAL') {
    return <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />;
  }
  if (state === 'UNFAVORABLE_SIGNAL') {
    return <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />;
  }
  if (state === 'NEUTRAL_SIGNAL') {
    return <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />;
  }
  return <span className="w-2 h-2 rounded-full border border-slate-400 shrink-0" aria-hidden="true" />;
}

function renderTierSemanticDot(tier) {
  const meta = getTierBadgeMeta(tier);
  return <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass || 'bg-slate-400'}`} aria-hidden="true" />;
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
  const [activeDomain, setActiveDomain] = useState(() => lastVisitedAdvancedDomain);

  const handleSelectDomain = (domainId) => {
    lastVisitedAdvancedDomain = domainId;
    setActiveDomain(domainId);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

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
        (Array.isArray(filters.engineRanks) && filters.engineRanks.length > 0 ? 1 : 0) +
        (String(filters.teamQuery || '').trim() ? 1 : 0),
      support:
        (filters.qualitativeTier !== 'ALL' ? 1 : 0) +
        (filters.qualitativeTiers?.length > 0 ? 1 : 0) +
        (filters.modelSupport && filters.modelSupport !== 'ALL' ? 1 : 0) +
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

  const activeChips = useMemo(() => buildActiveFilterChips(filters), [filters]);
  const totalDomainRestrictions = useMemo(
    () => Object.values(counts).reduce((acc, v) => acc + v, 0),
    [counts]
  );

  if (!isOpen) return null;

  const probMinPct =
    filters.probMin !== null && filters.probMin !== undefined
      ? String(Math.round(Number(filters.probMin) * 100))
      : '';
  const probMaxPct =
    filters.probMax !== null && filters.probMax !== undefined
      ? String(Math.round(Number(filters.probMax) * 100))
      : '';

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

  const isTop1 =
    Array.isArray(filters.engineRanks) &&
    filters.engineRanks.length === 1 &&
    filters.engineRanks[0] === 1;
  const isTop2 =
    Array.isArray(filters.engineRanks) &&
    filters.engineRanks.length === 2 &&
    filters.engineRanks.includes(1) &&
    filters.engineRanks.includes(2);

  const activeDomainMeta = DOMAINS.find((d) => d.id === activeDomain) || DOMAINS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Filtres analytiques avancés Prediction Intelligence"
    >
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="pi-inspector-surface relative z-10 w-full md:w-[760px] xl:w-[860px] max-w-[100vw] md:max-w-[96vw] max-h-[92vh] md:max-h-full md:h-full rounded-t-xl md:rounded-none flex flex-col overflow-hidden">
        <div className="md:hidden flex justify-center pt-2 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>

        {/* ZONE A — En-tête compact */}
        <header className="px-4 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal size={14} style={{ color: 'var(--pi-tab-active)' }} aria-hidden="true" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)]">
                Filtres analytiques avancés
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono tabular-nums text-[10.5px] font-bold text-[var(--pi-text-primary)]">
                {filteredCount} résultat{filteredCount > 1 ? 's' : ''}
              </span>
              <span
                className="px-1.5 py-0.5 rounded font-mono tabular-nums text-[10.5px] font-bold border"
                style={
                  totalDomainRestrictions > 0
                    ? {
                        backgroundColor: 'var(--pi-filter-active-bg)',
                        color: 'var(--pi-filter-active-text)',
                        borderColor: 'var(--pi-filter-active-bd)'
                      }
                    : {
                        backgroundColor: 'var(--pi-bg-well)',
                        color: 'var(--pi-text-muted)',
                        borderColor: 'var(--pi-border-subtle)'
                      }
                }
              >
                {totalDomainRestrictions} restriction{totalDomainRestrictions > 1 ? 's' : ''}
              </span>
            </div>
            <span className="text-[10.5px] text-[var(--pi-text-muted)]">
              Logique AND entre dimensions · OR au sein des sélections multiples (application immédiate)
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les filtres avancés"
            title="Fermer (Échap)"
            className="pi-icon-btn shrink-0"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        {/* ZONE B (Mobile < md) — Onglets horizontaux compacts par domaine */}
        <div
          className="md:hidden px-3 py-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-panel)] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0"
          role="tablist"
          aria-label="Domaines de filtres avancés"
        >
          {DOMAINS.map((dom) => {
            const Icon = dom.icon;
            const isSelected = activeDomain === dom.id;
            const c = counts[dom.id] || 0;
            return (
              <button
                key={dom.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-selected={isSelected ? 'true' : 'false'}
                onClick={() => handleSelectDomain(dom.id)}
                className="pi-segmented-btn h-[28px] px-2.5 shrink-0 border border-[var(--pi-border-subtle)]"
              >
                <Icon size={12} className="shrink-0" aria-hidden="true" />
                <span>{dom.shortLabel}</span>
                {c > 0 && (
                  <span
                    className="px-1 py-0.2 rounded text-[9.5px] font-mono font-bold leading-none"
                    style={{
                      backgroundColor: 'var(--pi-filter-active-bg)',
                      color: 'var(--pi-filter-active-text)',
                      border: '1px solid var(--pi-filter-active-bd)'
                    }}
                  >
                    {c}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* CORPS PRINCIPAL : ZONE B (Navigation latérale Desktop) + ZONE C (Surface de configuration) */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* ZONE B (Desktop md+) — Navigation interne latérale persistante */}
          <nav
            aria-label="Domaines de filtres avancés"
            className="hidden md:flex w-[220px] shrink-0 flex-col gap-1 p-2.5 border-r border-[var(--pi-border-subtle)] bg-[var(--pi-bg-panel)] overflow-y-auto custom-scrollbar"
          >
            <div className="px-2 pb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-dim)]">
              6 Domaines analytiques
            </div>
            {DOMAINS.map((dom) => {
              const Icon = dom.icon;
              const isSelected = activeDomain === dom.id;
              const c = counts[dom.id] || 0;
              return (
                <button
                  key={dom.id}
                  type="button"
                  aria-current={isSelected ? 'page' : undefined}
                  data-active={isSelected ? 'true' : 'false'}
                  onClick={() => handleSelectDomain(dom.id)}
                  className="pi-adv-nav-item"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon size={13} className="shrink-0 opacity-85" aria-hidden="true" />
                    <span className="truncate">{dom.label}</span>
                  </span>
                  {c > 0 && (
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: 'var(--pi-filter-active-text)' }}
                        aria-hidden="true"
                      />
                      <span
                        className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold leading-none border"
                        style={{
                          backgroundColor: 'var(--pi-filter-active-bg)',
                          color: 'var(--pi-filter-active-text)',
                          borderColor: 'var(--pi-filter-active-bd)'
                        }}
                      >
                        {c}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* ZONE C — Surface de configuration principale du domaine sélectionné */}
          <main className="flex-1 min-w-0 overflow-y-auto p-4 bg-[var(--pi-bg-card)] custom-scrollbar">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[var(--pi-border-subtle)]">
              <div className="flex items-center gap-2 min-w-0">
                <activeDomainMeta.icon size={15} style={{ color: 'var(--pi-tab-active)' }} aria-hidden="true" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)] truncate">
                  {activeDomainMeta.label}
                </h3>
              </div>
              {counts[activeDomain] > 0 && (
                <span className="text-[10.5px] font-mono text-[var(--pi-filter-active-text)]">
                  {counts[activeDomain]} critère{counts[activeDomain] > 1 ? 's' : ''} actif{counts[activeDomain] > 1 ? 's' : ''}
                </span>
              )}
            </div>

            {/* DOMAINE 1 — PROBABILITÉS & CIBLE */}
            {activeDomain === 'probabilities' && (
              <div className="flex flex-col gap-3.5">
                <DomainSection
                  title="Rang moteur · MATCH TOTAL (OR)"
                  subtitle="Classement natif sur les 4 familles MATCH TOTAL, invariant sous filtrage."
                  rightSlot={
                    <>
                      <PiFilterChip
                        selected={isTop1}
                        onClick={() => onChangeFilter('engineRanks', isTop1 ? [] : [1])}
                        className="h-[24px] px-2 text-[10.5px]"
                      >
                        Top 1
                      </PiFilterChip>
                      <PiFilterChip
                        selected={isTop2}
                        onClick={() => onChangeFilter('engineRanks', isTop2 ? [] : [1, 2])}
                        className="h-[24px] px-2 text-[10.5px]"
                      >
                        Top 2
                      </PiFilterChip>
                    </>
                  }
                >
                  <div className="flex flex-wrap gap-1.5">
                    <PiFilterChip
                      selected={!Array.isArray(filters.engineRanks) || filters.engineRanks.length === 0}
                      onClick={() => onChangeFilter('engineRanks', [])}
                      className="h-[28px] px-2.5 text-[11px]"
                    >
                      Tous
                    </PiFilterChip>
                    {ENGINE_RANK_VALUES.map((rank) => {
                      const active = Array.isArray(filters.engineRanks) && filters.engineRanks.includes(rank);
                      return (
                        <PiFilterChip
                          key={rank}
                          selected={active}
                          onClick={() => toggleArrayValue('engineRanks', rank)}
                          className="h-[28px] px-2.5 text-[11px]"
                        >
                          Rang {rank}
                        </PiFilterChip>
                      );
                    })}
                  </div>
                </DomainSection>

                <DomainSection title="Bornes probabilistes natives (%)">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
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
                        className="pi-adv-input font-mono tabular-nums"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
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
                        className="pi-adv-input font-mono tabular-nums"
                      />
                    </label>
                  </div>
                </DomainSection>

                <DomainSection title="Cible : Équipe, Marché, Côté, Direction & Ligne">
                  <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Recherche Équipe / Marché
                    <input
                      type="text"
                      aria-label="Rechercher une équipe ou un marché"
                      value={filters.teamQuery}
                      onChange={(e) => onChangeFilter('teamQuery', e.target.value)}
                      placeholder="Ex: Bournemouth, CORNERS..."
                      className="pi-adv-input placeholder:text-[var(--pi-text-dim)]"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Côté
                      <select
                        aria-label="Filtrer par côté"
                        value={filters.side}
                        onChange={(e) => onChangeFilter('side', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Tous</option>
                        <option value="HOME">HOME</option>
                        <option value="AWAY">AWAY</option>
                        <option value="MATCH">MATCH</option>
                        <option value="DRAW">DRAW</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Direction
                      <select
                        aria-label="Filtrer par direction"
                        value={filters.direction}
                        onChange={(e) => onChangeFilter('direction', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Toutes</option>
                        {dynamicOptions.directions.map((dir) => (
                          <option key={dir} value={dir}>{dir}</option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Ligne
                      <select
                        aria-label="Filtrer par ligne"
                        value={filters.line}
                        onChange={(e) => onChangeFilter('line', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Toutes</option>
                        {dynamicOptions.hasNoLine && <option value="NO_LINE">NO_LINE</option>}
                        {dynamicOptions.lines.map((ln) => (
                          <option key={ln} value={ln}>{ln}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </DomainSection>
              </div>
            )}

            {/* DOMAINE 2 — SOUTIEN ANALYTIQUE */}
            {activeDomain === 'support' && (
              <div className="flex flex-col gap-3.5">
                <DomainSection
                  title="Appréciations analytiques natives (OR)"
                  subtitle="Descripteurs qualitatifs non calibrés — distincts de toute décision opérationnelle."
                >
                  <MultiToggleGrid
                    options={tierOptions}
                    selected={filters.qualitativeTiers || []}
                    onToggle={(val) => toggleArrayValue('qualitativeTiers', val)}
                    renderDot={renderTierSemanticDot}
                  />
                </DomainSection>

                <DomainSection
                  title="Soutien du modèle (model_support)"
                  subtitle="Critère contractuel transversal (utilisé par le preset Convergence Series avec FAVORABLE_SIGNAL)."
                >
                  <select
                    aria-label="Filtrer par soutien du modèle"
                    value={filters.modelSupport || 'ALL'}
                    onChange={(e) => onChangeFilter('modelSupport', e.target.value)}
                    className="pi-adv-input w-full sm:w-64"
                  >
                    <option value="ALL">Tous (oui, non et absent)</option>
                    <option value="TRUE">Soutien modèle : Oui (true)</option>
                    <option value="FALSE">Soutien modèle : Non (false)</option>
                    <option value="ABSENT">Soutien modèle : Absent</option>
                  </select>
                </DomainSection>

                <DomainSection
                  title="Mécanismes textuels & fragilités"
                  subtitle="Filtre indépendant sur les listes textuelles explicites (supporting_mechanisms est laissé vide sur team_statistical_markets)."
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Mécanismes textuels min
                      <input
                        type="number"
                        min={0}
                        step={1}
                        aria-label="Nombre minimal de mécanismes textuels de soutien"
                        value={filters.minSupportingMechanisms ?? ''}
                        onChange={(e) => handleIntBoundChange('minSupportingMechanisms', e.target.value)}
                        placeholder="Ex: 1"
                        className="pi-adv-input font-mono tabular-nums"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Fragilités max (0 = aucune)
                      <input
                        type="number"
                        min={0}
                        step={1}
                        aria-label="Nombre maximal de fragilités"
                        value={filters.maxFragilities ?? ''}
                        onChange={(e) => handleIntBoundChange('maxFragilities', e.target.value)}
                        placeholder="Ex: 0"
                        className="pi-adv-input font-mono tabular-nums"
                      />
                    </label>
                  </div>
                </DomainSection>

                <DomainSection title="Recherche textuelle analytique">
                  <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Mécanismes / fragilités / inférences
                    <input
                      type="text"
                      aria-label="Recherche textuelle analytique"
                      value={filters.analyticalTextQuery || ''}
                      onChange={(e) => onChangeFilter('analyticalTextQuery', e.target.value)}
                      placeholder="Ex: diverges, underestimation, overdispersion..."
                      className="pi-adv-input placeholder:text-[var(--pi-text-dim)]"
                    />
                  </label>
                </DomainSection>
              </div>
            )}

            {/* DOMAINE 3 — DIAGNOSTIC SERIES */}
            {activeDomain === 'series' && (
              <div className="flex flex-col gap-3.5">
                <DomainSection
                  title="État Diagnostic Series (OR)"
                  subtitle="Distinction stricte entre signal favorable (vert), défavorable (rouge), neutre et données absentes."
                >
                  <MultiToggleGrid
                    options={SERIES_SIGNAL_STATES}
                    selected={filters.seriesSignalStates || []}
                    onToggle={(val) => toggleArrayValue('seriesSignalStates', val)}
                    formatLabel={(st) => {
                      if (st === 'MISSING_DATA') return 'Données Series absentes';
                      return `Signal ${getSeriesBadgeMeta(st).label.toLowerCase()}`;
                    }}
                    renderDot={renderSeriesSemanticDot}
                  />
                </DomainSection>

                <DomainSection title="Disponibilité du relais L5 (fe_relay)">
                  <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] max-w-sm">
                    Statut relais L5 / FE_RELAY
                    <select
                      aria-label="Disponibilité du relais L5"
                      value={filters.seriesRelayStatus || 'ALL'}
                      onChange={(e) => onChangeFilter('seriesRelayStatus', e.target.value)}
                      className="pi-adv-input"
                    >
                      <option value="ALL">Tous</option>
                      <option value="AVAILABLE">Relais L5 disponible</option>
                      <option value="ABSENT">Relais L5 absent</option>
                    </select>
                  </label>
                </DomainSection>
              </div>
            )}

            {/* DOMAINE 4 — MODÈLE ET PROVENANCE */}
            {activeDomain === 'model' && (
              <div className="flex flex-col gap-3.5">
                <DomainSection
                  title="Étape probabiliste (OR)"
                  subtitle="Codes scientifiques natifs conservés sans approximation."
                >
                  <MultiToggleGrid
                    options={stageOptions}
                    selected={filters.probabilisticStages || []}
                    onToggle={(val) => toggleArrayValue('probabilisticStages', val)}
                    formatLabel={(v) => v}
                    mono
                  />
                </DomainSection>

                <DomainSection title="Statut FE-001 (lorsqu’applicable · OR)">
                  <MultiToggleGrid
                    options={FE001_STATUSES}
                    selected={filters.fe001Statuses || []}
                    onToggle={(val) => toggleArrayValue('fe001Statuses', val)}
                  />
                </DomainSection>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <DomainSection title="Provenance des paramètres (OR)">
                    <MultiToggleGrid
                      options={PARAMETER_PROVENANCES}
                      selected={filters.parameterProvenances || []}
                      onToggle={(val) => toggleArrayValue('parameterProvenances', val)}
                    />
                  </DomainSection>

                  <DomainSection title="Origine de la ligne (OR)">
                    <MultiToggleGrid
                      options={LINE_ORIGINS}
                      selected={filters.lineOrigins || []}
                      onToggle={(val) => toggleArrayValue('lineOrigins', val)}
                    />
                  </DomainSection>
                </div>
              </div>
            )}

            {/* DOMAINE 5 — POST-INFÉRENCE */}
            {activeDomain === 'postInference' && (
              <div className="flex flex-col gap-3.5">
                <DomainSection
                  title="Alignement Post-Inférence"
                  subtitle="Confrontation analytique vs sélection Post-Inférence (ne constitue jamais une autorité décisionnelle PI)."
                >
                  <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Catégorie d&apos;alignement
                    <select
                      aria-label="Filtrer par alignement Post-Inférence"
                      value={filters.alignmentCategory}
                      onChange={(e) => onChangeFilter('alignmentCategory', e.target.value)}
                      className="pi-adv-input"
                    >
                      <option value="ALL">Tous alignements</option>
                      <option value="CONVERGENT">Convergences (toutes)</option>
                      <option value="DIVERGENT">Divergences (toutes)</option>
                      {dynamicOptions.alignments.map((align) => (
                        <option key={align} value={align}>{formatEnumLabel(align)}</option>
                      ))}
                    </select>
                  </label>
                </DomainSection>

                <DomainSection title="Appartenance aux ensembles Post-Inférence">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="flex items-center gap-2.5 p-2.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] cursor-pointer text-[var(--pi-text-primary)] font-medium hover:border-[var(--pi-border-strong)]">
                      <input
                        type="checkbox"
                        aria-label="Filtrer dans Pool validé uniquement"
                        checked={Boolean(filters.inValidatedPoolOnly)}
                        onChange={(e) => onChangeFilter('inValidatedPoolOnly', e.target.checked)}
                        className="rounded border-[var(--pi-border-strong)] accent-[var(--pi-filter-active-bd)]"
                      />
                      <span>Dans Pool validé uniquement</span>
                    </label>

                    <label className="flex items-center gap-2.5 p-2.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] cursor-pointer text-[var(--pi-text-primary)] font-medium hover:border-[var(--pi-border-strong)]">
                      <input
                        type="checkbox"
                        aria-label="Filtrer dans CHOIX_FINAUX uniquement"
                        checked={Boolean(filters.inChoixFinauxOnly)}
                        onChange={(e) => onChangeFilter('inChoixFinauxOnly', e.target.checked)}
                        className="rounded border-[var(--pi-border-strong)] accent-[var(--pi-filter-active-bd)]"
                      />
                      <span>Dans CHOIX_FINAUX uniquement</span>
                    </label>
                  </div>
                </DomainSection>
              </div>
            )}

            {/* DOMAINE 6 — RESTRICTIONS & COUVERTURE */}
            {activeDomain === 'restrictions' && (
              <div className="flex flex-col gap-3.5">
                <DomainSection title="Éligibilité opérationnelle & motif de restriction">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Statut opérationnel
                      <select
                        aria-label="Filtrer par statut opérationnel"
                        value={filters.operationalStatus}
                        onChange={(e) => onChangeFilter('operationalStatus', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Tous</option>
                        <option value="ACTIONABLE">Actionable</option>
                        <option value="RESTRICTED">Restreint</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Raison restriction
                      <select
                        aria-label="Filtrer par raison de restriction"
                        value={filters.restrictionReason}
                        onChange={(e) => onChangeFilter('restrictionReason', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Toutes</option>
                        {dynamicOptions.restrictionReasons.map((reason) => (
                          <option key={reason} value={reason}>{reason}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </DomainSection>

                <DomainSection title="Couverture marché (OR)">
                  <MultiToggleGrid
                    options={MARKET_COVERAGE_STATUSES}
                    selected={filters.marketCoverageStatuses || []}
                    onToggle={(val) => toggleArrayValue('marketCoverageStatuses', val)}
                  />
                </DomainSection>

                <DomainSection title="Règle profil ligue (OR)">
                  <MultiToggleGrid
                    options={LEAGUE_PROFILE_RULE_STATUSES}
                    selected={filters.leagueProfileRuleStatuses || []}
                    onToggle={(val) => toggleArrayValue('leagueProfileRuleStatuses', val)}
                  />
                </DomainSection>

                <DomainSection title="Kill Switch & Géo-blacklist">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Kill Switch
                      <select
                        aria-label="Filtrer par Kill Switch"
                        value={filters.killSwitchFilter || 'ALL'}
                        onChange={(e) => onChangeFilter('killSwitchFilter', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Tous</option>
                        <option value="ACTIVE">Actif</option>
                        <option value="INACTIVE">Inactif</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Géo-blacklist
                      <select
                        aria-label="Filtrer par géo-blacklist"
                        value={filters.geoBlacklistedFilter || 'ALL'}
                        onChange={(e) => onChangeFilter('geoBlacklistedFilter', e.target.value)}
                        className="pi-adv-input"
                      >
                        <option value="ALL">Tous</option>
                        <option value="BLACKLISTED">Blacklisté</option>
                        <option value="NOT_BLACKLISTED">Autorisé</option>
                      </select>
                    </label>
                  </div>
                </DomainSection>
              </div>
            )}
          </main>
        </div>

        {/* ZONE D — Restrictions actives multi-domaines + Actions persistantes */}
        <footer className="border-t border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] shrink-0 flex flex-col">
          {activeChips.length > 0 && (
            <div className="px-4 py-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-panel)] max-h-[68px] overflow-y-auto custom-scrollbar flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mr-0.5 shrink-0">
                Actives ({activeChips.length}) :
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
            </div>
          )}

          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <PiSecondaryButton onClick={onResetFilters} className="h-[30px] px-3 text-xs">
              <RotateCcw size={12} aria-hidden="true" />
              <span>Réinitialiser</span>
            </PiSecondaryButton>
            <PiPrimaryButton onClick={onClose} className="h-[30px] px-4 text-xs">
              Voir {filteredCount} résultat{filteredCount > 1 ? 's' : ''}
            </PiPrimaryButton>
          </div>
        </footer>
      </aside>
    </div>
  );
}
