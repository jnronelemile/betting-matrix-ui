import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerUpRight,
  Crosshair,
  Filter,
  Flag,
  Globe2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import {
  CTSO_DEPTH_BUCKETS,
  CTSO_DIRECTION_OPTIONS,
  CTSO_FAMILIES,
  CTSO_FAMILY_LABELS,
  CTSO_MARKET_OPTIONS,
  CTSO_PHENOMENA_GROUPS,
  CTSO_PHENOMENA_META,
  CTSO_QUALIFICATIONS_META,
  CTSO_RELATIONS_META,
  CTSO_SERIES_CHANGE_META,
  CTSO_SERIES_STATUS_META,
  CTSO_STANCE_FILTER_OPTIONS,
  CTSO_UNIT_OPTIONS,
  describeActiveFilterEntries,
} from '../../utils/ctsoIntelligenceSelectors';
import { getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiFilterChip,
  PiPrimaryButton,
  PiSecondaryButton,
} from '../predictionIntelligence/piPrimitives';
import './ctsoFilters.css';

function renderFamilyIcon(fam) {
  if (fam === 'SHOTS') return <Crosshair size={11} className="shrink-0" aria-hidden="true" />;
  if (fam === 'SOT') return <Target size={11} className="shrink-0" aria-hidden="true" />;
  if (fam === 'CORNERS') return <Flag size={11} className="shrink-0" aria-hidden="true" />;
  if (fam === 'THROWS') return <CornerUpRight size={11} className="shrink-0" aria-hidden="true" />;
  return null;
}

function renderSeriesSemanticDot(code) {
  if (code === 'renforcé') return <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />;
  if (code === 'révisé') return <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />;
  if (code === 'nuancé') return <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" aria-hidden="true" />;
  if (code === 'maintenu') return <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />;
  return <span className="w-2 h-2 rounded-full border border-slate-400 shrink-0" aria-hidden="true" />;
}

function findScrollParent(node) {
  if (typeof window === 'undefined' || !node) return null;
  let parent = node.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    if (/(auto|scroll)/.test(style.overflowY || '')) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

/**
 * Panneau flottant compact de filtres avancés CTSO — ancré au bouton "Filtres avancés"
 * sur desktop, et feuille flottante compacte sur mobile.
 * Dimensionné au contenu réel, sans navigation latérale interne ni hauteur plein écran.
 */
export function CtsoAdvancedFiltersPanel({
  isOpen,
  onClose,
  lens,
  filters,
  onUpdateFilters,
  onResetAll,
  filteredCount = 0,
  activeAdvancedCount = 0,
  panelRef = null,
}) {
  if (!isOpen) return null;

  const probMinPct =
    filters.minNativeProb &&
    filters.minNativeProb !== 'ALL' &&
    Number.isFinite(Number(filters.minNativeProb))
      ? String(Math.round(Number(filters.minNativeProb) * 100))
      : '';

  const handleProbMinChange = (rawVal) => {
    if (rawVal === '') {
      onUpdateFilters(prev => ({ ...prev, minNativeProb: 'ALL' }));
      return;
    }
    const num = Number(rawVal);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(0, Math.min(100, num));
    onUpdateFilters(prev => ({
      ...prev,
      minNativeProb: clamped <= 0 ? 'ALL' : (clamped / 100).toFixed(2),
    }));
  };

  return (
    <>
      {/* Backdrop mobile uniquement (< md) */}
      <div
        className="md:hidden fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        ref={panelRef}
        id="ctso-advanced-filters-panel"
        role="dialog"
        aria-label="Filtres analytiques avancés CTSO Intelligence"
        data-testid="ctso-advanced-filters-panel"
        className="ctso-adv-popover fixed inset-x-2.5 bottom-2.5 z-50 max-h-[80vh] md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-[calc(100%+6px)] md:w-[460px] md:max-w-[calc(100vw-1.5rem)] md:max-h-[min(74vh,520px)] flex flex-col overflow-hidden"
      >
        {/* Poignée visuelle mobile */}
        <div className="md:hidden flex justify-center pt-1.5 pb-0.5 shrink-0">
          <span className="w-9 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>

        {/* En-tête compact */}
        <header className="ctso-adv-popover-header px-3 py-2 border-b border-[var(--pi-border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <SlidersHorizontal size={13} style={{ color: 'var(--pi-tab-active)' }} aria-hidden="true" />
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)] truncate">
              Filtres avancés
            </h2>
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono tabular-nums text-[10px] font-bold text-[var(--pi-text-primary)] shrink-0">
              {filteredCount} résultat{filteredCount > 1 ? 's' : ''}
            </span>
            {activeAdvancedCount > 0 && (
              <span
                className="px-1.5 py-0.5 rounded font-mono tabular-nums text-[10px] font-bold border shrink-0"
                style={{
                  backgroundColor: 'var(--pi-filter-active-bg)',
                  color: 'var(--pi-filter-active-text)',
                  borderColor: 'var(--pi-filter-active-bd)',
                }}
              >
                {activeAdvancedCount} actif{activeAdvancedCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les filtres avancés"
            title="Fermer (Échap)"
            className="pi-icon-btn !w-6 !h-6 shrink-0"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </header>

        {/* Corps compact dimensionné au contenu réel */}
        <div className="overflow-y-auto custom-scrollbar px-3 py-2.5 flex flex-col gap-2.5">
          {/* Borne probabiliste native (Sélections uniquement) */}
          {lens === 'selections' && (
            <div className="flex flex-col gap-1.5 pb-2.5 border-b border-[var(--pi-border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                  Probabilité native min (%)
                </span>
                <div className="flex items-center gap-1">
                  {['0.55', '0.60', '0.65'].map(val => (
                    <PiFilterChip
                      key={val}
                      selected={filters.minNativeProb === val}
                      onClick={() =>
                        onUpdateFilters(prev => ({
                          ...prev,
                          minNativeProb: prev.minNativeProb === val ? 'ALL' : val,
                        }))
                      }
                      className="h-[22px] px-1.5 text-[10px]"
                    >
                      ≥ {Math.round(Number(val) * 100)} %
                    </PiFilterChip>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Probabilité minimale (%)"
                  value={probMinPct}
                  onChange={e => handleProbMinChange(e.target.value)}
                  placeholder="0 - 100"
                  className="ctso-adv-input w-24 font-mono tabular-nums"
                />
                <span className="text-[10px] text-[var(--pi-text-dim)] leading-tight">
                  Exclut strictement les labels binaires H2H.
                </span>
              </div>
            </div>
          )}

          {/* Intelligence analytique (co-occurrence exacte sur la même annotation) */}
          <div className="flex flex-col gap-2 pb-2.5 border-b border-[var(--pi-border-subtle)]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Intelligence analytique
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                Phénomène
                <select
                  aria-label="Filtrer par phénomène"
                  value={filters.phenomenon}
                  onChange={e => onUpdateFilters(prev => ({ ...prev, phenomenon: e.target.value }))}
                  className="ctso-adv-input"
                >
                  <option value="ALL">Tous phénomènes</option>
                  {CTSO_PHENOMENA_GROUPS.map(g => (
                    <optgroup key={g.id} label={g.label}>
                      {g.codes.map(code => (
                        <option key={code} value={code}>
                          {CTSO_PHENOMENA_META[code]?.label || code}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                Qualification
                <select
                  aria-label="Filtrer par qualification"
                  value={filters.qualification}
                  onChange={e => onUpdateFilters(prev => ({ ...prev, qualification: e.target.value }))}
                  className="ctso-adv-input"
                >
                  <option value="ALL">Toutes qualifications</option>
                  {Object.entries(CTSO_QUALIFICATIONS_META).map(([code, meta]) => (
                    <option key={code} value={code}>{meta.label}</option>
                  ))}
                </select>
              </label>

              {lens !== 'selections' && (
                <>
                  <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                    Relation
                    <select
                      aria-label="Filtrer par relation"
                      value={filters.relation}
                      onChange={e => onUpdateFilters(prev => ({ ...prev, relation: e.target.value }))}
                      className="ctso-adv-input"
                    >
                      <option value="ALL">Toutes relations</option>
                      {Object.entries(CTSO_RELATIONS_META).map(([code, label]) => (
                        <option key={code} value={code}>{label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                    Statut rencontre
                    <select
                      aria-label="Filtrer par statut de rencontre"
                      value={filters.selectionStatus}
                      onChange={e => onUpdateFilters(prev => ({ ...prev, selectionStatus: e.target.value }))}
                      className="ctso-adv-input"
                    >
                      <option value="ALL">Prioritaires &amp; Réserve</option>
                      <option value="PRIORITY">Prioritaires uniquement</option>
                      <option value="RESERVE">Réserve uniquement</option>
                    </select>
                  </label>
                </>
              )}

              {lens === 'knowledge' && (
                <>
                  <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                    Niveau d&apos;analyse
                    <select
                      aria-label="Filtrer par niveau d'analyse"
                      value={filters.unit}
                      onChange={e => onUpdateFilters(prev => ({ ...prev, unit: e.target.value }))}
                      className="ctso-adv-input"
                    >
                      {CTSO_UNIT_OPTIONS.map(o => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                    Décision CTSO
                    <select
                      aria-label="Filtrer par décision CTSO"
                      value={filters.stance}
                      onChange={e => onUpdateFilters(prev => ({ ...prev, stance: e.target.value }))}
                      className="ctso-adv-input"
                    >
                      {CTSO_STANCE_FILTER_OPTIONS.map(o => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              {/* Profondeur λ accessible sur mobile (déjà présente dans la barre desktop) */}
              <label className="md:hidden flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)]">
                Profondeur λ
                <select
                  aria-label="Filtrer par profondeur λ mobile"
                  value={filters.depthBucket}
                  onChange={e => onUpdateFilters(prev => ({ ...prev, depthBucket: e.target.value }))}
                  className="ctso-adv-input"
                >
                  {CTSO_DEPTH_BUCKETS.map(b => (
                    <option key={b.id} value={b.id}>{b.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Confrontation Series */}
          <div className="flex flex-col gap-1.5 pb-2.5 border-b border-[var(--pi-border-subtle)]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Confrontation Series
            </div>
            <div className="flex flex-wrap gap-1">
              <PiFilterChip
                selected={filters.seriesChange === 'ALL'}
                onClick={() => onUpdateFilters(prev => ({ ...prev, seriesChange: 'ALL' }))}
                className="h-[24px] px-2 text-[10.5px]"
              >
                Toutes
              </PiFilterChip>
              {Object.entries(CTSO_SERIES_CHANGE_META).map(([code, meta]) => (
                <PiFilterChip
                  key={code}
                  selected={filters.seriesChange === code}
                  onClick={() =>
                    onUpdateFilters(prev => ({
                      ...prev,
                      seriesChange: prev.seriesChange === code ? 'ALL' : code,
                    }))
                  }
                  className="h-[24px] px-2 text-[10.5px]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {renderSeriesSemanticDot(code)}
                    <span>{meta.label}</span>
                  </span>
                </PiFilterChip>
              ))}
            </div>

            {lens === 'knowledge' && (
              <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] mt-1 max-w-[230px]">
                Preuve événementielle Series
                <select
                  aria-label="Filtrer par preuve Series"
                  value={filters.seriesStatus}
                  onChange={e => onUpdateFilters(prev => ({ ...prev, seriesStatus: e.target.value }))}
                  className="ctso-adv-input"
                >
                  <option value="ALL">Preuve : tout statut</option>
                  {Object.entries(CTSO_SERIES_STATUS_META).map(([code, meta]) => (
                    <option key={code} value={code}>{meta.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Portée globale de rencontre (hors Sélections) & Réserves */}
          <div className="flex flex-col gap-1.5">
            {lens !== 'selections' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                  Connaissances globales
                </span>
                <PiFilterChip
                  selected={filters.family === 'MATCH'}
                  onClick={() =>
                    onUpdateFilters(prev => ({
                      ...prev,
                      family: prev.family === 'MATCH' ? 'ALL' : 'MATCH',
                    }))
                  }
                  data-testid="ctso-filter-global-match"
                  className="h-[24px] px-2 text-[10.5px]"
                >
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Globe2 size={11} className="shrink-0" aria-hidden="true" />
                    <span>Match global (L1)</span>
                  </span>
                </PiFilterChip>
              </div>
            )}

            <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] cursor-pointer text-[11px] text-[var(--pi-text-primary)] font-medium hover:border-[var(--pi-border-strong)]">
              <input
                type="checkbox"
                checked={Boolean(filters.onlyWithContradictions)}
                onChange={e =>
                  onUpdateFilters(prev => ({ ...prev, onlyWithContradictions: e.target.checked }))
                }
                className="rounded border-[var(--pi-border-strong)] accent-[var(--pi-filter-active-bd)]"
              />
              <span>Réserves ou contradictions signalées uniquement</span>
            </label>
          </div>
        </div>

        {/* Pied de panneau compact */}
        <footer className="ctso-adv-popover-footer px-3 py-2 border-t border-[var(--pi-border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <PiSecondaryButton onClick={onResetAll} className="h-[26px] px-2.5 text-[11px]">
            <RotateCcw size={11} aria-hidden="true" />
            <span>Réinitialiser</span>
          </PiSecondaryButton>
          <PiPrimaryButton onClick={onClose} className="h-[26px] px-3 text-[11px]">
            Voir {filteredCount} résultat{filteredCount > 1 ? 's' : ''}
          </PiPrimaryButton>
        </footer>
      </section>
    </>
  );
}

/**
 * Barre de filtres CTSO — ancrée à son espace de travail, sticky uniquement
 * au défilement vertical, panneau de filtres avancés flottant et compact,
 * et sélecteur de familles strictement limité à Toutes / Corners / Tirs / Cadrés / Touches.
 */
export function CtsoFiltersBar({
  lens,
  filters,
  currentLensFilters,
  onUpdateFilters,
  onResetAll,
  loadedLeagueNames = [],
  loadedLeaguesCount = 0,
  filteredCount = 0,
  filteredUnitLabel = 'résultats',
  showAdvancedFilters,
  onToggleAdvancedFilters,
  activeAdvancedCount = 0,
}) {
  const [isStuck, setIsStuck] = useState(false);
  const sentinelRef = useRef(null);
  const desktopTriggerRef = useRef(null);
  const mobileTriggerRef = useRef(null);
  const panelRef = useRef(null);

  const activeEntries = useMemo(
    () => describeActiveFilterEntries(filters, lens),
    [filters, lens]
  );

  // Sticky visual elevation activates ONLY when vertical scrolling moves past the bar's natural position
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return undefined;
    const scrollRoot = findScrollParent(sentinel);
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting);
      },
      { root: scrollRoot, threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Close floating advanced filters panel on Escape or outside click
  useEffect(() => {
    if (!showAdvancedFilters) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onToggleAdvancedFilters?.();
        const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
        const triggerHost = isDesktop ? desktopTriggerRef.current : mobileTriggerRef.current;
        triggerHost?.querySelector('button')?.focus();
      }
    };
    const handlePointerDown = (e) => {
      const target = e.target;
      if (panelRef.current?.contains(target)) return;
      if (desktopTriggerRef.current?.contains(target)) return;
      if (mobileTriggerRef.current?.contains(target)) return;
      onToggleAdvancedFilters?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [showAdvancedFilters, onToggleAdvancedFilters]);

  const marketOptions = CTSO_MARKET_OPTIONS.filter(o => lens !== 'selections' || o.id !== 'COMMON');
  const placeholderText =
    lens === 'selections'
      ? 'Équipe, sélection, justification…'
      : lens === 'matches'
        ? 'Équipe, constat…'
        : 'Équipe, constat, citation…';

  return (
    <>
      <div ref={sentinelRef} className="h-px -mb-px pointer-events-none" aria-hidden="true" />
      <div
        className="pi-terminal ctso-filters-shell ctso-filters-sticky !mt-0 w-full"
        data-stuck={isStuck ? 'true' : 'false'}
        data-testid="ctso-filters-bar"
      >
        {/* Barre compacte mobile (< md) */}
        <div className="md:hidden pi-dock-surface ctso-dock-bar px-2.5 py-2 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)]" />
              <input
                type="text"
                value={filters.search}
                onChange={e => onUpdateFilters(prev => ({ ...prev, search: e.target.value }))}
                placeholder={placeholderText}
                aria-label="Rechercher dans CTSO"
                className="pi-control-field !h-[26px] w-full pl-7 pr-6 text-[11px]"
              />
              {filters.search && (
                <button
                  type="button"
                  onClick={() => onUpdateFilters(prev => ({ ...prev, search: '' }))}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)]"
                  aria-label="Effacer la recherche"
                >
                  <X size={11} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {activeEntries.length > 0 && (
                <button
                  type="button"
                  onClick={onResetAll}
                  aria-label="Réinitialiser tous les filtres"
                  title="Tout réinitialiser"
                  className="pi-icon-btn"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                </button>
              )}
              <span ref={mobileTriggerRef} className="inline-flex shrink-0">
                <PiSecondaryButton
                  onClick={onToggleAdvancedFilters}
                  aria-expanded={showAdvancedFilters}
                  aria-controls="ctso-advanced-filters-panel"
                  data-active={showAdvancedFilters || activeAdvancedCount > 0 ? 'true' : 'false'}
                  data-testid="ctso-toggle-advanced-filters-mobile"
                  className={`h-[26px] px-2 text-[11px] shrink-0 ${
                    activeAdvancedCount > 0 || showAdvancedFilters ? 'border-[var(--pi-filter-active-bd)]' : ''
                  }`}
                >
                  <SlidersHorizontal size={11} />
                  <span>Filtres</span>
                  {activeAdvancedCount > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold leading-none"
                      style={{
                        backgroundColor: 'var(--pi-filter-active-bg)',
                        color: 'var(--pi-filter-active-text)',
                      }}
                    >
                      {activeAdvancedCount}
                    </span>
                  )}
                </PiSecondaryButton>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            <div className="pi-segmented-group shrink-0" role="group" aria-label="Familles statistiques">
              <button
                type="button"
                aria-pressed={currentLensFilters.family === 'ALL'}
                data-selected={currentLensFilters.family === 'ALL' ? 'true' : 'false'}
                onClick={() => onUpdateFilters(prev => ({ ...prev, family: 'ALL' }))}
                className="pi-segmented-btn px-2 text-[10.5px]"
              >
                Toutes
              </button>
              {CTSO_FAMILIES.map(fam => {
                const active = currentLensFilters.family === fam;
                return (
                  <button
                    key={fam}
                    type="button"
                    aria-pressed={active}
                    data-selected={active ? 'true' : 'false'}
                    onClick={() => onUpdateFilters(prev => ({ ...prev, family: active ? 'ALL' : fam }))}
                    className="pi-segmented-btn px-2 text-[10.5px]"
                  >
                    {renderFamilyIcon(fam)}
                    <span>{CTSO_FAMILY_LABELS[fam]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono font-bold text-[11px] text-[var(--pi-text-primary)] shrink-0">
              {filteredCount} {filteredUnitLabel}
            </span>
            <div className="flex items-center gap-1 min-w-0">
              <select
                aria-label="Catégorie marché mobile"
                value={currentLensFilters.market}
                data-active={currentLensFilters.market !== 'ALL' ? 'true' : 'false'}
                onChange={e => onUpdateFilters(prev => ({ ...prev, market: e.target.value }))}
                className="pi-control-field !h-[24px] px-1.5 text-[10.5px] font-semibold"
              >
                {marketOptions.map(o => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
              <select
                aria-label="Orientation mobile"
                value={currentLensFilters.direction}
                data-active={currentLensFilters.direction !== 'ALL' ? 'true' : 'false'}
                onChange={e => onUpdateFilters(prev => ({ ...prev, direction: e.target.value }))}
                className="pi-control-field !h-[24px] px-1.5 text-[10.5px] font-semibold"
              >
                {CTSO_DIRECTION_OPTIONS.map(o => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Barre de commandes quantitatives desktop (md+) — pleine largeur de son espace de travail */}
        <div className="hidden md:flex pi-dock-surface ctso-dock-bar px-2.5 py-1.5 flex-col gap-1 w-full">
          {/* Rangée A : Familles stat (Toutes · Corners · Tirs · Cadrés · Touches) | Recherche | Ligue | Compteur + Reset + Filtres avancés ancré */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <div
                className="pi-segmented-group"
                role="group"
                aria-label="Familles statistiques"
              >
                <button
                  type="button"
                  aria-pressed={currentLensFilters.family === 'ALL'}
                  data-selected={currentLensFilters.family === 'ALL' ? 'true' : 'false'}
                  onClick={() => onUpdateFilters(prev => ({ ...prev, family: 'ALL' }))}
                  className="pi-segmented-btn"
                >
                  Toutes
                </button>
                {CTSO_FAMILIES.map(fam => {
                  const active = currentLensFilters.family === fam;
                  return (
                    <button
                      key={fam}
                      type="button"
                      aria-pressed={active}
                      data-selected={active ? 'true' : 'false'}
                      onClick={() => onUpdateFilters(prev => ({ ...prev, family: active ? 'ALL' : fam }))}
                      className="pi-segmented-btn"
                    >
                      {renderFamilyIcon(fam)}
                      <span>{CTSO_FAMILY_LABELS[fam]}</span>
                    </button>
                  );
                })}
              </div>

              <span className="pi-cmd-sep" aria-hidden="true" />

              <div className="relative w-[196px]">
                <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)]" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={e => onUpdateFilters(prev => ({ ...prev, search: e.target.value }))}
                  placeholder={placeholderText}
                  aria-label="Rechercher dans CTSO"
                  className="pi-control-field !h-[26px] w-full pl-6 pr-6 text-[11px]"
                />
                {filters.search && (
                  <button
                    type="button"
                    onClick={() => onUpdateFilters(prev => ({ ...prev, search: '' }))}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)] hover:text-[var(--pi-text-primary)]"
                    aria-label="Effacer la recherche"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>

              {(lens === 'selections' || lens === 'knowledge') && (
                <>
                  <span className="pi-cmd-sep" aria-hidden="true" />
                  <select
                    aria-label="Filtrer par ligue"
                    value={filters.league}
                    data-active={filters.league !== 'ALL' ? 'true' : 'false'}
                    onChange={e => onUpdateFilters(prev => ({ ...prev, league: e.target.value }))}
                    className="pi-control-field !h-[26px] px-2 text-[11px] font-semibold"
                  >
                    <option value="ALL">Toutes ligues ({loadedLeaguesCount})</option>
                    {loadedLeagueNames.map(name => (
                      <option key={name} value={name}>{getLeagueDisplayName(name)}</option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <span className="text-[11px] font-mono tabular-nums text-[var(--pi-text-muted)] whitespace-nowrap">
                <Filter size={11} className="inline mr-1" aria-hidden="true" />
                <strong className="text-[var(--pi-text-primary)]">{filteredCount}</strong> {filteredUnitLabel}
              </span>

              {activeEntries.length > 0 && (
                <button
                  type="button"
                  onClick={onResetAll}
                  aria-label="Réinitialiser tous les filtres"
                  title="Réinitialiser tous les filtres"
                  className="pi-icon-btn"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                </button>
              )}

              {/* Bouton Filtres avancés (ancre visuelle du panneau flottant compact) */}
              <span ref={desktopTriggerRef} className="inline-flex shrink-0">
                <PiSecondaryButton
                  onClick={onToggleAdvancedFilters}
                  aria-expanded={showAdvancedFilters}
                  aria-controls="ctso-advanced-filters-panel"
                  data-active={showAdvancedFilters || activeAdvancedCount > 0 ? 'true' : 'false'}
                  data-testid="ctso-toggle-advanced-filters"
                  className={`h-[26px] px-2 text-[11px] ${
                    activeAdvancedCount > 0 || showAdvancedFilters ? 'border-[var(--pi-filter-active-bd)]' : ''
                  }`}
                >
                  <SlidersHorizontal size={12} aria-hidden="true" />
                  <span>Filtres avancés</span>
                  {activeAdvancedCount > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold leading-none"
                      style={{
                        backgroundColor: 'var(--pi-filter-active-bg)',
                        color: 'var(--pi-filter-active-text)',
                      }}
                    >
                      {activeAdvancedCount}
                    </span>
                  )}
                </PiSecondaryButton>
              </span>
            </div>
          </div>

          {/* Rangée B : Catégorie marché | Orientation | Profondeur λ | Niveau (Connaissances) ou Proba native (Sélections) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--pi-border-subtle)]">
            <select
              aria-label="Filtrer par marché"
              value={currentLensFilters.market}
              data-active={currentLensFilters.market !== 'ALL' ? 'true' : 'false'}
              onChange={e => onUpdateFilters(prev => ({ ...prev, market: e.target.value }))}
              className="pi-control-field !h-[26px] px-2 text-[11px] font-semibold"
            >
              {marketOptions.map(o => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>

            <span className="pi-cmd-sep" aria-hidden="true" />

            <select
              aria-label="Filtrer par orientation"
              value={currentLensFilters.direction}
              data-active={currentLensFilters.direction !== 'ALL' ? 'true' : 'false'}
              onChange={e => onUpdateFilters(prev => ({ ...prev, direction: e.target.value }))}
              className="pi-control-field !h-[26px] px-2 text-[11px] font-semibold"
            >
              {CTSO_DIRECTION_OPTIONS.map(o => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>

            <span className="pi-cmd-sep" aria-hidden="true" />

            <select
              aria-label="Filtrer par profondeur λ"
              value={filters.depthBucket}
              data-active={filters.depthBucket !== 'ALL' ? 'true' : 'false'}
              onChange={e => onUpdateFilters(prev => ({ ...prev, depthBucket: e.target.value }))}
              className="pi-control-field !h-[26px] px-2 text-[11px] font-semibold"
            >
              {CTSO_DEPTH_BUCKETS.map(b => (
                <option key={b.id} value={b.id}>{b.label}</option>
              ))}
            </select>

            {lens === 'knowledge' && (
              <>
                <span className="pi-cmd-sep" aria-hidden="true" />
                <select
                  aria-label="Filtrer par niveau d'analyse"
                  value={filters.unit}
                  data-active={filters.unit !== 'ALL' ? 'true' : 'false'}
                  onChange={e => onUpdateFilters(prev => ({ ...prev, unit: e.target.value }))}
                  className="pi-control-field !h-[26px] px-2 text-[11px] font-semibold"
                >
                  {CTSO_UNIT_OPTIONS.map(o => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </>
            )}

            {lens === 'selections' && (
              <>
                <span className="pi-cmd-sep" aria-hidden="true" />
                <div className="flex items-center gap-1" title="Exclut strictement les labels binaires H2H">
                  {['0.55', '0.60', '0.65'].map(val => (
                    <PiFilterChip
                      key={val}
                      selected={filters.minNativeProb === val}
                      onClick={() =>
                        onUpdateFilters(prev => ({
                          ...prev,
                          minNativeProb: prev.minNativeProb === val ? 'ALL' : val,
                        }))
                      }
                      className="h-[26px] px-2 text-[11px]"
                    >
                      ≥ {Math.round(Number(val) * 100)} %
                    </PiFilterChip>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Ruban compact de restrictions actives */}
          {activeEntries.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--pi-border-subtle)]"
              data-testid="ctso-active-filter-pills"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mr-0.5">
                Restrictions
              </span>
              {activeEntries.map(entry => (
                <PiFilterChip
                  key={entry.key}
                  selected
                  removable
                  onClick={() => onUpdateFilters(prev => ({ ...prev, ...entry.resetPatch }))}
                  className="h-[22px] px-1.5 text-[10.5px]"
                >
                  {entry.label}
                </PiFilterChip>
              ))}
              <button
                type="button"
                onClick={onResetAll}
                className="pi-btn-secondary inline-flex items-center gap-1 h-[22px] px-2 text-[10.5px] ml-auto"
                title="Réinitialiser toutes les restrictions"
              >
                <RotateCcw size={10} aria-hidden="true" />
                <span>Réinitialiser</span>
              </button>
            </div>
          )}
        </div>

        {/* Panneau flottant compact unique : ancré à droite sous la barre sur desktop, feuille compacte sur mobile */}
        <CtsoAdvancedFiltersPanel
          isOpen={showAdvancedFilters}
          onClose={onToggleAdvancedFilters}
          lens={lens}
          filters={filters}
          onUpdateFilters={onUpdateFilters}
          onResetAll={onResetAll}
          filteredCount={filteredCount}
          activeAdvancedCount={activeAdvancedCount}
          panelRef={panelRef}
        />
      </div>
    </>
  );
}
