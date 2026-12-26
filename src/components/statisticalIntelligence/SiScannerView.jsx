import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Download,
  FileSearch,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';
import { SS3G_FAMILIES } from '../../utils/statisticalIntelligenceLoader';
import {
  COMPARATIVE_COLOR_MODES,
  SCANNER_METRIC_KINDS
} from '../../utils/statisticalIntelligenceMetricRegistry';
import {
  countActiveScannerFilters,
  evaluateRowFamilyComparison,
  extractContextFilterOptions,
  filterAndSortScannerRows,
  INITIAL_SCANNER_FILTERS,
  NATIVE_SUPER_SIGNAL_FLAGS,
  REGIME_CROSS_PRESETS
} from '../../utils/statisticalIntelligenceScanner';
import {
  COMPARATIVE_COLOR_MODE_META,
  formatBytesCompact,
  formatMetricNum,
  formatSignedDelta,
  getCaptureCategoryMeta,
  getContextSideBadgeMeta
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiFilterChip,
  PiInspectButton,
  PiPrimaryButton,
  PiSecondaryButton,
  PiSurfacePanel,
  PiWell
} from '../predictionIntelligence/piPrimitives';
import { LightMatchIdentity } from '../predictionIntelligence/PiLightShared';
import { ComparativeHeatmap } from './charts/ComparativeHeatmap';
import { DivergingBarChart } from './charts/DivergingBarChart';

const LEGACY_SHORT_LABELS = {
  H_MINUS_25_ANNIHILATION: 'ANNIH',
  U25_STERILE_DOMINATION: 'STERILE',
  O15_ELITE: 'O15',
  O_SHOTS_ELITE: 'SH-ELITE',
  O_CORNERS_ELITE: 'COR-ELITE',
  FAV_O25_STORM: 'STORM'
};

export function SiScannerView({
  index,
  runReport,
  analyticalDocs = {},
  allScannerRows = [],
  loadedLeagues = {},
  leagueErrors = {},
  loadingLeaguePath = '',
  batchScanState = null,
  filters = INITIAL_SCANNER_FILTERS,
  onChangeFilters,
  onResetFilters,
  selectedMatchId = '',
  railLeaguePath = '',
  onLoadLeague,
  onLoadAllLeagues,
  onRetryFailedLeagues,
  onOpenInvestigation,
  onOpenDiagnostics
}) {
  const [showControls, setShowControls] = useState(true);
  const [showContextFilters, setShowContextFilters] = useState(false);

  const { matchedRows, counts } = useMemo(
    () => filterAndSortScannerRows(allScannerRows, filters),
    [allScannerRows, filters]
  );

  const contextOptions = useMemo(
    () => extractContextFilterOptions(allScannerRows),
    [allScannerRows]
  );

  const activeFilterCount = useMemo(
    () => countActiveScannerFilters(filters),
    [filters]
  );

  const failedLeaguePaths = useMemo(
    () => Object.keys(leagueErrors || {}),
    [leagueErrors]
  );

  const unloadedLeaguesCount = useMemo(
    () => (index?.leagues || []).filter(lg => !loadedLeagues[lg.path]).length,
    [index?.leagues, loadedLeagues]
  );

  const gradCounts = runReport?.graduation_summary?.counts_by_graduation_level || {};
  const l3Count = runReport?.graduation_summary?.qualified_l3_signals_count ?? 0;
  const discovery = runReport?.discovery_outside_legacy_super_signals || {};
  const continuity = runReport?.graduation_summary?.slice_1_baseline_continuity_totals || {};

  const updateFilter = (key, value) => {
    onChangeFilters?.(prev => ({ ...prev, [key]: value }));
  };

  const activeColorMeta =
    COMPARATIVE_COLOR_MODE_META[filters.colorMode] ||
    COMPARATIVE_COLOR_MODE_META[COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE];

  const isBatchLoading = Boolean(batchScanState?.active);
  const activeSortFamily = filters.family !== 'ALL' ? filters.family : 'SHOTS';
  const railLeagueObj = railLeaguePath
    ? (index?.leagues || []).find(l => l.path === railLeaguePath) || null
    : null;
  const railDiffersFromScanner = Boolean(railLeaguePath && railLeaguePath !== filters.leaguePath);

  const kpiItems = [
    { label: 'Rencontres RUN', value: counts.totalMatches, note: `${counts.loadedValid} chargées · ${counts.unloaded} n.c.` },
    { label: 'Candidats L2', value: gradCounts.L2_CANDIDATE_SUPER_SIGNAL ?? '—', note: 'UNCALIBRATED_SHADOW' },
    { label: 'Structures L1', value: gradCounts.L1_REMARKABLE_STRUCTURE ?? '—', note: 'Remarquables' },
    { label: 'L3 Qualifiés', value: l3Count, note: 'Invariant = 0' },
    { label: 'Hors 6 Flags', value: discovery.matches_with_zero_legacy_flags_and_l2_candidates ?? '—', note: `/ ${discovery.matches_with_zero_legacy_flags ?? '—'} à 0 flag` },
    { label: 'Continuité S1→S2A', value: continuity.retained_in_slice_2a_md3 ?? '—', note: `+${continuity.new_in_slice_2a_md3 ?? 0}/-${continuity.retired_from_slice_1 ?? 0}` }
  ];

  return (
    <div className="flex flex-col gap-1.5" data-testid="si-space-scanner">
      {/* 1. Compact Inline RUN Summary KPI Strip */}
      <div className="si-kpi-grid" data-testid="si-compact-kpi-strip">
        {kpiItems.map(item => (
          <div key={item.label} className="si-kpi-compact">
            <div className="flex items-baseline justify-between gap-1 leading-none">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] truncate">
                {item.label}
              </span>
              <span className="font-mono tabular-nums text-xs font-extrabold text-[var(--pi-text-primary)] shrink-0">
                {item.value}
              </span>
            </div>
            <span className="text-[9px] font-mono text-[var(--pi-text-dim)] truncate leading-tight">
              {item.note}
            </span>
          </div>
        ))}
      </div>

      {/* 2. Compact Coverage Honesty Strip + Secondary Controls Toggle + Opt-in Multi-League Loader */}
      <PiSurfacePanel className="px-2 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-1" data-testid="si-coverage-strip">
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]">
            Total:<strong>{counts.totalMatches}</strong>
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
            Chargées:<strong>{counts.loadedValid}</strong>
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
            Non chargées:<strong>{counts.unloaded}</strong>
          </span>
          {counts.errored > 0 && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400">
              Erreurs:<strong>{counts.errored}</strong>
            </span>
          )}
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-400">
            Filtrées:<strong>{counts.filteredMatches}</strong>
          </span>
          {railDiffersFromScanner && railLeagueObj && (
            <span
              className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-strong)] text-[var(--pi-text-secondary)]"
              title="Le rail gauche filtre la liste de navigation par ligue, tandis que le Scanner conserve son propre périmètre global."
              data-testid="si-rail-scope-diff"
            >
              Rail: {getLeagueDisplayName(railLeagueObj.league)} · Scanner: {filters.leaguePath === 'ALL' ? 'Toutes' : 'Ligue filtrée'}
            </span>
          )}
          {counts.unloaded > 0 && (
            <span className="text-[9.5px] text-[var(--pi-text-muted)] italic hidden 2xl:inline">
              Couverture partielle ({counts.loadedValid}/{counts.totalMatches})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          <PiSecondaryButton
            onClick={() => setShowControls(prev => !prev)}
            aria-expanded={showControls}
            data-testid="si-toggle-controls"
            className="px-2 py-0.5 text-[10px]"
            title="Afficher ou replier la barre de mode comparatif et les filtres pour maximiser les lignes visibles"
          >
            <SlidersHorizontal size={11} />
            <span>
              {showControls ? 'Replier contrôles' : `Contrôles${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
            </span>
          </PiSecondaryButton>

          {failedLeaguePaths.length > 0 && (
            <PiSecondaryButton
              onClick={() => onRetryFailedLeagues?.()}
              disabled={isBatchLoading}
              className="px-2 py-0.5 text-[10px]"
            >
              <RefreshCw size={11} />
              <span>Relancer {failedLeaguePaths.length}</span>
            </PiSecondaryButton>
          )}
          {unloadedLeaguesCount > 0 && (
            <PiPrimaryButton
              onClick={() => onLoadAllLeagues?.()}
              disabled={isBatchLoading}
              className="px-2 py-0.5 text-[10.5px]"
              title="Charge les ligues restantes à concurrence bornée (max 2 requêtes simultanées)"
            >
              {isBatchLoading ? (
                <>
                  <Loader2 size={11} className="animate-spin" />
                  <span>{batchScanState.completed}/{batchScanState.total}…</span>
                </>
              ) : (
                <>
                  <Download size={11} />
                  <span>Scanner ({unloadedLeaguesCount} rest.)</span>
                </>
              )}
            </PiPrimaryButton>
          )}
        </div>
      </PiSurfacePanel>

      {/* Live Multi-League Progress Bar */}
      {isBatchLoading && batchScanState.total > 0 && (
        <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
          <div
            className="h-full bg-[var(--pi-tab-active)] transition-all duration-200"
            style={{ width: `${Math.round((batchScanState.completed / batchScanState.total) * 100)}%` }}
          />
        </div>
      )}

      {/* 3. Collapsible Comparative Mode + Metric Kind + Filter Dock */}
      {showControls && (
      <div className="flex flex-col gap-1.5" data-testid="si-secondary-controls">
      <PiSurfacePanel className="px-2 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Mode de couleur comparative">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mr-1">
              Couleur :
            </span>
            {Object.values(COMPARATIVE_COLOR_MODES).map(mode => {
              const meta = COMPARATIVE_COLOR_MODE_META[mode];
              return (
                <PiFilterChip
                  key={mode}
                  selected={filters.colorMode === mode}
                  onClick={() => updateFilter('colorMode', mode)}
                  title={meta.description}
                >
                  {meta.label}
                </PiFilterChip>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Métrique :
            </span>
            <select
              aria-label="Métrique comparée"
              value={filters.metricKind}
              onChange={e => updateFilter('metricKind', e.target.value)}
              className="si-filter-select"
            >
              {SCANNER_METRIC_KINDS.map(m => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Strict Identity vs Dynamic Superiority Legend */}
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-[var(--pi-text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: 'var(--si-team-home)' }} />
            HOME
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: 'var(--si-team-away)' }} />
            AWAY
          </span>
          <span className="text-[var(--pi-border-strong)]">|</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-sup-better)' }} />
            Dominant
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-sup-worse)' }} />
            Dominé
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-sup-warning)' }} />
            Réserve/Conflit
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-sup-muted)' }} />
            Neutre/N/D
          </span>
        </div>
      </PiSurfacePanel>

      {/* 4. Persistent Multi-Dimensional Filter Dock */}
      <PiSurfacePanel className="p-2 flex flex-col gap-1.5 text-[10.5px]" data-testid="si-scanner-filters">
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter size={12} className="text-[var(--pi-text-muted)] shrink-0" />
          <select
            aria-label="Filtrer par ligue"
            value={filters.leaguePath}
            onChange={e => {
              const val = e.target.value;
              updateFilter('leaguePath', val);
              if (val !== 'ALL' && !loadedLeagues[val]) {
                onLoadLeague?.(val);
              }
            }}
            className="si-filter-select max-w-[175px]"
          >
            <option value="ALL">Toutes les ligues ({index?.leagues?.length || 0})</option>
            {(index?.leagues || []).map(lg => (
              <option key={lg.path} value={lg.path}>
                {loadedLeagues[lg.path] ? '✓ ' : '○ '}
                {getLeagueDisplayName(lg.league)} ({lg.match_count})
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Rechercher une équipe"
            value={filters.teamQuery}
            onChange={e => updateFilter('teamQuery', e.target.value)}
            placeholder="Équipe…"
            className="si-filter-select w-32"
          />

          <select
            aria-label="Filtrer par famille"
            value={filters.family}
            onChange={e => updateFilter('family', e.target.value)}
            className="si-filter-select"
          >
            <option value="ALL">Famille : Toutes</option>
            {SS3G_FAMILIES.map(f => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par scope"
            value={filters.scope}
            onChange={e => updateFilter('scope', e.target.value)}
            className="si-filter-select"
          >
            <option value="ALL">Scope : Tous</option>
            <option value="HOME">HOME</option>
            <option value="AWAY">AWAY</option>
            <option value="GLOBAL">GLOBAL</option>
          </select>

          <select
            aria-label="Filtrer par graduation"
            value={filters.graduation}
            onChange={e => updateFilter('graduation', e.target.value)}
            className="si-filter-select"
          >
            <option value="ALL">Graduation : Toutes</option>
            <option value="L2">L2 Candidat</option>
            <option value="L1">L1 Remarquable</option>
            <option value="L3">L3 Qualifié (0)</option>
            <option value="NEAR_MISS">Near Miss Witness</option>
            <option value="NO_LEGACY_WITH_L2">0 Flag Natif + L2</option>
          </select>

          <select
            aria-label="Filtrer par Super Signals natifs"
            value={filters.nativeSignal}
            onChange={e => updateFilter('nativeSignal', e.target.value)}
            className="si-filter-select"
          >
            <option value="ALL">Flags Natifs : Tous</option>
            <option value="ANY_LEGACY">≥ 1 Flag Natif</option>
            <option value="ZERO_LEGACY">0 Flag Natif</option>
            {NATIVE_SUPER_SIGNAL_FLAGS.map(flag => (
              <option key={flag} value={flag}>
                {flag}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par alerte diagnostic"
            value={filters.diagnosticAlert}
            onChange={e => updateFilter('diagnosticAlert', e.target.value)}
            className="si-filter-select"
          >
            <option value="ALL">Diagnostics : Tous</option>
            <option value="MD1_SATURATION">MD-1 Saturation B1</option>
            <option value="MD2_CANCELLATION">MD-2 Annulation Total</option>
            <option value="MIXED_OU">Lignes Mixtes O/U</option>
            <option value="KILL_SWITCH">Kill-Switch Actif</option>
          </select>

          <select
            aria-label="Filtrer par capture temporelle"
            value={filters.captureCategory}
            onChange={e => updateFilter('captureCategory', e.target.value)}
            className="si-filter-select max-w-[165px]"
          >
            <option value="ALL">Capture : Toutes</option>
            <option value="PROSPECTIVE_PRE_KICKOFF_ELIGIBLE">Prospective Pre-Kickoff</option>
            <option value="PRE_KICKOFF_PIT_UNVERIFIED">Pre-Kickoff PIT Unverified</option>
            <option value="LATE_POST_KICKOFF_CAPTURE">Late Post-Kickoff</option>
            <option value="HISTORICAL_REPLAY_CAPTURE">Historical Replay</option>
            <option value="SIMULATED_CLOCK_NON_PROSPECTIVE">Simulated Clock</option>
          </select>

          {/* Sort controls */}
          <div className="flex items-center gap-1 ml-auto">
            <select
              aria-label="Trier par"
              value={filters.sortBy}
              onChange={e => updateFilter('sortBy', e.target.value)}
              className="si-filter-select"
              title="Max Asymétrie = max |H-A|/(|H|+|A|) sans dimension sur les 4 familles non négatives"
            >
              <option value="max_asymmetry">Tri : Max Asym. |H-A|/(|H|+|A|)</option>
              <option value="family_asymmetry">Tri : Asym. {activeSortFamily}</option>
              <option value="family_global">Tri : Global {activeSortFamily}</option>
              <option value="l2_count">Tri : Nb L2</option>
              <option value="kickoff">Tri : Kickoff</option>
              <option value="league">Tri : Ligue</option>
            </select>
            <button
              type="button"
              onClick={() => updateFilter('sortDir', filters.sortDir === 'desc' ? 'asc' : 'desc')}
              className="si-filter-select px-1.5 py-1 inline-flex items-center"
              title={filters.sortDir === 'desc' ? 'Tri décroissant' : 'Tri croissant'}
              aria-label="Inverser l'ordre de tri"
            >
              {filters.sortDir === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
            </button>
          </div>
        </div>

        {/* Toggle for Justice x Momentum Contextual Filters + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--pi-border-subtle)]">
          <button
            type="button"
            onClick={() => setShowContextFilters(prev => !prev)}
            aria-expanded={showContextFilters}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--pi-tab-active)] hover:underline"
          >
            {showContextFilters ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <span>Filtres contextuels Justice × Momentum &amp; Croisements HOME/AWAY</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[var(--pi-text-muted)]" title={activeColorMeta.description}>
              {activeColorMeta.description}
            </span>
            {activeFilterCount > 0 && (
              <PiSecondaryButton onClick={() => onResetFilters?.()} className="px-2 py-0.5 text-[10px]">
                <RotateCcw size={11} />
                <span>Réinitialiser ({activeFilterCount})</span>
              </PiSecondaryButton>
            )}
          </div>
        </div>

        {showContextFilters && (
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-1.5 pt-1" data-testid="si-context-filters">
            <select
              aria-label="Justice HOME"
              value={filters.justiceHome}
              onChange={e => updateFilter('justiceHome', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Justice HOME : Tous</option>
              {contextOptions.justices.map(j => (
                <option key={j} value={j}>{j}</option>
              ))}
              <option value="FALLBACK_ZERO">Zéro de repli (FB-0)</option>
              <option value="NON_CANONICAL">Hors 15 combos</option>
            </select>

            <select
              aria-label="Justice AWAY"
              value={filters.justiceAway}
              onChange={e => updateFilter('justiceAway', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Justice AWAY : Tous</option>
              {contextOptions.justices.map(j => (
                <option key={j} value={j}>{j}</option>
              ))}
              <option value="FALLBACK_ZERO">Zéro de repli (FB-0)</option>
              <option value="NON_CANONICAL">Hors 15 combos</option>
            </select>

            <select
              aria-label="Momentum HOME"
              value={filters.momentumHome}
              onChange={e => updateFilter('momentumHome', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Momentum HOME : Tous</option>
              {contextOptions.momentums.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
              <option value="FALLBACK_ZERO">Zéro de repli</option>
            </select>

            <select
              aria-label="Momentum AWAY"
              value={filters.momentumAway}
              onChange={e => updateFilter('momentumAway', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Momentum AWAY : Tous</option>
              {contextOptions.momentums.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
              <option value="FALLBACK_ZERO">Zéro de repli</option>
            </select>

            <select
              aria-label="Combo Justice x Momentum HOME"
              value={filters.comboHome}
              onChange={e => updateFilter('comboHome', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Combo HOME : Tous</option>
              {contextOptions.combos.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              aria-label="Combo Justice x Momentum AWAY"
              value={filters.comboAway}
              onChange={e => updateFilter('comboAway', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Combo AWAY : Tous</option>
              {contextOptions.combos.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              aria-label="Croisement régimes HOME/AWAY"
              value={filters.regimeCross}
              onChange={e => updateFilter('regimeCross', e.target.value)}
              className="si-filter-select"
            >
              {REGIME_CROSS_PRESETS.map(p => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
              {contextOptions.macroPairs.map(mp => (
                <option key={mp} value={mp}>{mp}</option>
              ))}
            </select>
          </div>
        )}
      </PiSurfacePanel>
      </div>
      )}

      {/* 5. Main Comparative Surface (Empty-loaded prompt OR High-Density Comparative Table) */}
      {counts.loadedValid === 0 ? (
        <PiDomainCard
          domain="pi"
          title="Sélectionnez une ligue à charger (0 ligue préchargée au démarrage)"
          headerRight={
            <PiPrimaryButton onClick={() => onLoadAllLeagues?.()} disabled={isBatchLoading} className="px-2.5 py-1 text-[11px]">
              <Download size={12} />
              <span>Charger les {index?.leagues?.length || 0} ligues (opt-in)</span>
            </PiPrimaryButton>
          }
        >
          <div className="p-3 flex flex-col gap-2.5">
            <p className="text-xs text-[var(--pi-text-muted)]">
              Conformément au budget d’ouverture léger (`&lt; 17 KB` gzip), aucune ligue n’est téléchargée automatiquement.
              Cliquez sur une ligue ci-dessous (ou dans le rail gauche) pour ouvrir la matrice comparative, ou lancez le scan multi-ligues opt-in (concurrence max 2).
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
              {(index?.leagues || []).map(lg => {
                const isLoading = loadingLeaguePath === lg.path;
                const bytes = analyticalDocs[lg.path]?.bytes;
                return (
                  <button
                    key={lg.path}
                    type="button"
                    disabled={isLoading}
                    onClick={() => onLoadLeague?.(lg.path)}
                    className="px-2.5 py-2 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] hover:border-[var(--pi-tab-active)] text-left flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <LeagueLogo league={lg.league} size="xs" className="shrink-0" />
                      <span className="text-[11px] font-semibold text-[var(--pi-text-primary)] truncate">
                        {getLeagueDisplayName(lg.league)}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--pi-text-muted)] shrink-0">
                      {isLoading ? '…' : `${lg.match_count}m · ${formatBytesCompact(bytes)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </PiDomainCard>
      ) : (
        <PiDomainCard
          domain="pi"
          title={`Matrice Comparative (${counts.filteredMatches} affichées / ${counts.loadedValid} chargées sur ${counts.totalMatches})`}
          headerRight={
            counts.unloadedInScope > 0 ? (
              <span className="text-[10.5px] font-mono text-amber-500">
                +{counts.unloadedInScope} rencontre(s) dans le périmètre non encore chargée(s)
              </span>
            ) : null
          }
        >
          <div
            className={`overflow-x-auto min-h-[340px] custom-scrollbar ${
              showControls ? 'max-h-[calc(100vh-295px)]' : 'max-h-[calc(100vh-195px)]'
            }`}
          >
            <table className="si-compact-table" data-testid="si-scanner-table">
              <thead>
                <tr>
                  <th className="si-sticky-col min-w-[200px]">Rencontre</th>
                  <th className="min-w-[276px]">Comparative Heatmap (SH / SOT / COR / THR)</th>
                  <th className="min-w-[205px]" title="Échelle linéaire complète |H-A|/(|H|+|A|) ∈ [0,1], sans plafonnement silencieux">
                    Asymétrie H/A ({filters.family === 'ALL' ? 'Dom.' : filters.family})
                  </th>
                  <th className="min-w-[130px]">Signaux &amp; Grad.</th>
                  <th className="min-w-[125px]">Diagnostics</th>
                  <th className="min-w-[165px]">Contexte (J × M)</th>
                  <th className="min-w-[98px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {matchedRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-xs text-[var(--pi-text-muted)]">
                      Aucune rencontre parmi les {counts.loadedValid} chargées ne satisfait la combinaison de filtres active.
                      {counts.unloaded > 0 && (
                        <span className="block mt-1 text-amber-500">
                          {counts.unloaded} rencontre(s) du RUN ne sont pas encore chargées en mémoire.
                        </span>
                      )}
                    </td>
                  </tr>
                ) : (
                  matchedRows.map(row => {
                    const barFamily = filters.family !== 'ALL' ? filters.family : row.dominantFamily || 'SHOTS';
                    const evaluated = evaluateRowFamilyComparison(row, barFamily, filters.colorMode);
                    const homeCtxMeta = getContextSideBadgeMeta({
                      raw_justice_status: row.context.home.rawJustice,
                      raw_momentum_status: row.context.home.rawMomentum,
                      is_canonical_15_combo: row.context.home.isCanonical15,
                      is_fallback_zero_justice: row.context.home.isFallbackZeroJustice,
                      is_fallback_zero_momentum: row.context.home.isFallbackZeroMomentum
                    });
                    const awayCtxMeta = getContextSideBadgeMeta({
                      raw_justice_status: row.context.away.rawJustice,
                      raw_momentum_status: row.context.away.rawMomentum,
                      is_canonical_15_combo: row.context.away.isCanonical15,
                      is_fallback_zero_justice: row.context.away.isFallbackZeroJustice,
                      is_fallback_zero_momentum: row.context.away.isFallbackZeroMomentum
                    });
                    const capMeta = getCaptureCategoryMeta(row.captureCategory);

                    return (
                      <tr
                        key={row.matchId}
                        data-selected={selectedMatchId === row.matchId ? 'true' : 'false'}
                      >
                        {/* 1. Sticky Identity Column */}
                        <td className="si-sticky-col">
                          <div className="flex flex-col gap-0.5 min-w-[195px]">
                            <LightMatchIdentity
                              matchup={row.fixture}
                              matchId={row.matchId}
                              league={row.league}
                              kickoffUtc={row.kickoffUtc}
                              size="xs"
                              compact={true}
                            />
                            <div className="flex items-center gap-1 text-[9.5px] font-mono text-[var(--pi-text-muted)]">
                              <span className="truncate">{getLeagueDisplayName(row.league)}</span>
                              <span>·</span>
                              <span title={capMeta.description}>{capMeta.shortLabel}</span>
                            </div>
                          </div>
                        </td>

                        {/* 2. Comparative Heatmap (4 families) */}
                        <td>
                          <ComparativeHeatmap
                            row={row}
                            colorMode={filters.colorMode}
                            focusedFamily={filters.family}
                            onSelectFamily={fam =>
                              updateFilter('family', filters.family === fam ? 'ALL' : fam)
                            }
                          />
                        </td>

                        {/* 3. Mini Diverging Bar + Global value */}
                        <td>
                          <div className="flex flex-col gap-0.5">
                            <DivergingBarChart
                              homeValue={evaluated?.pair?.homeValue}
                              awayValue={evaluated?.pair?.awayValue}
                              comparativeState={evaluated?.state}
                              unit={evaluated?.pair?.meta?.unit || ''}
                              label={barFamily}
                            />
                            <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-[var(--pi-text-muted)] px-0.5 tabular-nums">
                              <span>
                                {barFamily}{' '}
                                <strong className="text-[var(--pi-text-secondary)]">
                                  Δ{formatSignedDelta(evaluated?.state?.delta, 1)}
                                </strong>
                                {evaluated?.state?.relativeSpread !== null && evaluated?.state?.relativeSpread !== undefined
                                  ? ` (${(evaluated.state.relativeSpread * 100).toFixed(1)}%)`
                                  : ''}
                              </span>
                              <span>
                                G:<strong className="text-[var(--pi-text-primary)]">{formatMetricNum(evaluated?.pair?.globalValue, 1)}</strong>
                                /{formatMetricNum(evaluated?.pair?.globalRef, 1)}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 4. Graduation & Native Super Signals */}
                        <td>
                          <div className="flex flex-wrap items-center gap-1 font-mono text-[9.5px]">
                            {row.l2Count > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/30 font-bold">
                                L2:{row.l2Count}
                              </span>
                            )}
                            {row.l1Count > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] text-[var(--pi-text-secondary)] border border-[var(--pi-border-subtle)]">
                                L1:{row.l1Count}
                              </span>
                            )}
                            {row.nearMissCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">
                                NM:{row.nearMissCount}
                              </span>
                            )}
                            {row.activeLegacyFlags.map(flag => (
                              <span
                                key={flag}
                                title={flag}
                                className="px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-bold text-[8.5px]"
                              >
                                {LEGACY_SHORT_LABELS[flag] || flag}
                              </span>
                            ))}
                            {row.activeLegacyFlags.length === 0 && row.hasNonLegacyL2 && (
                              <span
                                title="Découverte L2 hors 6 Super Signals natifs V9"
                                className="px-1 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/30 text-[8.5px]"
                              >
                                NEW-L2
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 5. Diagnostics MD-1 / MD-2 / Mixed O/U / KS */}
                        <td>
                          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
                            {row.md1Alerts.length > 0 && (
                              <span
                                title={`Alerte diagnostique MD-1 (saturation B1, non contradiction) : ${row.md1Alerts.join(', ')}`}
                                className="px-1.5 py-0.5 rounded bg-slate-500/15 text-[var(--pi-text-secondary)] border border-slate-500/30 font-bold"
                              >
                                MD1:{row.md1Alerts.length}
                              </span>
                            )}
                            {row.md2Alerts.length > 0 && (
                              <span
                                title={`Alerte / contradiction MD-2 (annulation asymétrique Total) : ${row.md2Alerts.join(', ')}`}
                                className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-bold"
                              >
                                MD2:{row.md2Alerts.length}
                              </span>
                            )}
                            {row.mixedOuFamilies.length > 0 && (
                              <span
                                title={`Lignes mixtes O/U : ${row.mixedOuFamilies.join(', ')}`}
                                className="px-1 py-0.5 rounded bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)] border border-[var(--pi-border-subtle)]"
                              >
                                Mix:{row.mixedOuFamilies.length}
                              </span>
                            )}
                            {row.killSwitchActive && (
                              <span className="px-1 py-0.5 rounded bg-rose-500/15 text-rose-500 border border-rose-500/30 font-bold">
                                KS
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 6. Contextual Regimes HOME / AWAY */}
                        <td>
                          <div className="flex flex-col gap-0.5 font-mono text-[9.5px]">
                            <div className="flex items-center gap-1">
                              <span className="font-bold" style={{ color: 'var(--si-team-home)' }}>H</span>
                              <span className="truncate text-[var(--pi-text-secondary)]" title={row.context.home.macroRegime || ''}>
                                {homeCtxMeta.label}
                              </span>
                              {homeCtxMeta.isFallbackZero && (
                                <span className="px-1 rounded bg-amber-500/20 text-amber-500 text-[8px]" title="Zéro de repli FE">FB0</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-bold" style={{ color: 'var(--si-team-away)' }}>A</span>
                              <span className="truncate text-[var(--pi-text-secondary)]" title={row.context.away.macroRegime || ''}>
                                {awayCtxMeta.label}
                              </span>
                              {awayCtxMeta.isFallbackZero && (
                                <span className="px-1 rounded bg-amber-500/20 text-amber-500 text-[8px]" title="Zéro de repli FE">FB0</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 7. Direct Navigation Actions */}
                        <td>
                          <div className="flex items-center gap-1">
                            <PiInspectButton
                              icon={false}
                              onClick={() => onOpenInvestigation?.(row)}
                              className="px-2 py-0.5 text-[10px]"
                              title="Ouvrir dans Match Investigation (filtres conservés)"
                            >
                              <FileSearch size={11} />
                              <span>Inv.</span>
                            </PiInspectButton>
                            <PiSecondaryButton
                              onClick={() => onOpenDiagnostics?.(row)}
                              className="px-1.5 py-0.5 text-[10px]"
                              title="Ouvrir dans Unified Model Diagnostics (filtres conservés)"
                            >
                              <SlidersHorizontal size={11} />
                              <span>Diag</span>
                            </PiSecondaryButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </PiDomainCard>
      )}
    </div>
  );
}
