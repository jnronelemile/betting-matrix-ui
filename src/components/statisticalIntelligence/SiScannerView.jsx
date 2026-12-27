import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Columns,
  Download,
  FileSearch,
  Filter,
  GitCompare,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { SS3G_FAMILIES } from '../../utils/statisticalIntelligenceLoader';
import {
  COMPARATIVE_COLOR_MODES,
  SCANNER_METRIC_KINDS
} from '../../utils/statisticalIntelligenceMetricRegistry';
import {
  DEFAULT_SCANNER_COLUMNS,
  SI_SCANNER_LOCKED_COLUMNS,
  SI_SCANNER_SECONDARY_COLUMNS
} from '../../utils/statisticalIntelligencePreferences';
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
  formatKickoffTooltip,
  formatLocalKickoffCompact,
  formatMacroRegimePairLabel,
  formatMetricNum,
  formatSignedDelta,
  getCaptureCategoryMeta,
  getContextSideBadgeMeta,
  getJusticeColorClass,
  getMomentumColorClass,
  getNativeSignalLabel,
  groupSs3gLeaguesCanonically,
  SCANNER_SORT_LABELS
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, TeamLogo, getLeagueCountryLabel, getLeagueDisplayName } from '../../utils/teamLogos';
import { parseMatchupTeams } from '../../utils/predictionIntelligencePresentation';
import { getTeamDisplayName } from '../../utils/teamDisplayNames';
import {
  PiDomainCard,
  PiFilterChip,
  PiInspectButton,
  PiPrimaryButton,
  PiSecondaryButton,
  PiSurfacePanel
} from '../predictionIntelligence/piPrimitives';
import { ComparativeHeatmap } from './charts/ComparativeHeatmap';
import { DivergingBarChart } from './charts/DivergingBarChart';
import { SiAdaptiveToolbar } from './SiAdaptiveToolbar';
import { SiDocInfoButton } from './SiDocumentationPanel';

const ADVANCED_FILTER_KEYS = [
  'captureCategory',
  'justiceHome',
  'justiceAway',
  'momentumHome',
  'momentumAway',
  'comboHome',
  'comboAway',
  'regimeCross'
];

/**
 * Rich League Selector for Statistical Scanner aligned with Prediction Intelligence.
 * Reuses LeagueLogo, getLeagueDisplayName, getLeagueCountryLabel, groupSs3gLeaguesCanonically,
 * .pi-popover-surface and .pi-row-selected. Preserves canonical league path identifiers.
 */
function ScannerLeagueSelector({
  leagues = [],
  value = 'ALL',
  loadedLeagues = {},
  onChange,
  open,
  onOpenChange,
  compact = false,
  totalMatchesCount = 0
}) {
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const popoverRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const handleClickOutside = e => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        onOpenChange?.(false);
      }
    };
    const handleKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        onOpenChange?.(false);
        setTimeout(() => btnRef.current?.focus(), 0);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  const selectedEntry = useMemo(
    () => (value !== 'ALL' ? leagues.find(l => l.path === value) || null : null),
    [leagues, value]
  );

  const groupedLeagues = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? leagues.filter(l => {
          const disp = getLeagueDisplayName(l.league).toLowerCase();
          const ctry = (getLeagueCountryLabel(l.league) || '').toLowerCase();
          const raw = String(l.league || '').toLowerCase();
          return disp.includes(q) || ctry.includes(q) || raw.includes(q);
        })
      : leagues;
    return groupSs3gLeaguesCanonically(filtered);
  }, [leagues, query]);

  const totalCount =
    totalMatchesCount || leagues.reduce((acc, l) => acc + (Number(l.match_count) || 0), 0);

  const handleListKeyDown = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const options = Array.from(
      popoverRef.current?.querySelectorAll('button[data-league-option="true"]') || []
    );
    if (options.length === 0) return;
    const idx = options.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      options[idx < 0 ? 0 : Math.min(options.length - 1, idx + 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx <= 0) searchRef.current?.focus();
      else options[idx - 1]?.focus();
    }
  };

  const handleSelect = nextVal => {
    onChange?.(nextVal);
    onOpenChange?.(false);
    setTimeout(() => btnRef.current?.focus(), 0);
  };

  return (
    <div ref={rootRef} className="relative shrink-0" data-testid={compact ? 'si-league-selector-compact' : 'si-league-selector'}>
      <button
        ref={btnRef}
        type="button"
        aria-label="Filtrer par ligue"
        aria-haspopup="listbox"
        aria-expanded={open}
        data-active={value !== 'ALL' ? 'true' : 'false'}
        onClick={() => onOpenChange?.(!open)}
        title="Filtre de ligue propre au Scanner (indépendant du filtre rail gauche)"
        className={`si-filter-select inline-flex items-center justify-between gap-1.5 text-left ${
          compact ? 'max-w-[172px] px-1.5' : 'max-w-[208px] min-w-[152px] px-2'
        }`}
      >
        {selectedEntry ? (
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <LeagueLogo league={selectedEntry.league} size="w-3.5 h-3.5" className="shrink-0" />
            <span className="truncate font-semibold text-[var(--pi-text-primary)]">
              {getLeagueDisplayName(selectedEntry.league)}
            </span>
            <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)] shrink-0">
              {selectedEntry.match_count}
            </span>
          </span>
        ) : (
          <span className="truncate text-[var(--pi-text-primary)]">
            {compact ? `Ligues (${leagues.length})` : `Toutes les ligues (${leagues.length})`}
          </span>
        )}
        <ChevronDown
          size={11}
          className={`text-[var(--pi-text-muted)] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={popoverRef}
          onKeyDown={handleListKeyDown}
          data-testid="si-league-selector-popover"
          className="pi-popover-surface absolute left-0 top-[calc(100%+5px)] z-50 w-[292px] max-h-[380px] flex flex-col overflow-hidden bg-[var(--pi-bg-card)] border border-[var(--pi-border-strong)] rounded-lg shadow-2xl"
        >
          <div className="p-1.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] shrink-0">
            <div className="relative">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" aria-hidden="true" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Rechercher ligue ou pays…"
                aria-label="Rechercher une ligue"
                className="si-filter-select w-full pl-7 pr-6 text-[11px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Effacer recherche ligue"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
                >
                  <X size={11} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div role="listbox" aria-label="Liste des ligues Scanner" className="flex-1 min-h-0 overflow-y-auto p-1.5 custom-scrollbar">
            {!query.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={value === 'ALL'}
                data-league-option="true"
                onClick={() => handleSelect('ALL')}
                className={`w-full px-2 py-1.5 mb-1 rounded-md flex items-center justify-between gap-2 text-left text-[11px] transition-colors ${
                  value === 'ALL'
                    ? 'pi-row-selected text-[var(--pi-text-primary)] font-bold'
                    : 'text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)] hover:text-[var(--pi-text-primary)]'
                }`}
              >
                <span className="truncate">Toutes les ligues ({leagues.length})</span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-px rounded bg-[var(--pi-bg-well)] text-[9.5px] font-mono text-[var(--pi-text-secondary)]">
                    {totalCount} m.
                  </span>
                  {value === 'ALL' && <Check size={12} style={{ color: 'var(--pi-tab-active)' }} aria-hidden="true" />}
                </span>
              </button>
            )}

            {groupedLeagues.length === 0 ? (
              <div className="p-3 text-center text-[11px] text-[var(--pi-text-muted)]">
                Aucune ligue trouvée.
              </div>
            ) : (
              groupedLeagues.map((grp, grpIdx) => (
                <div
                  key={grp.id}
                  className={grpIdx > 0 ? 'mt-2 pt-2 border-t border-[var(--pi-border-subtle)]' : ''}
                >
                  <div className="px-2 py-0.5 mb-0.5 rounded bg-[var(--pi-bg-well)] text-[9px] font-extrabold uppercase tracking-wider text-[var(--pi-text-secondary)] flex items-center justify-between gap-2">
                    <span className="truncate">{grp.label}</span>
                    <span className="font-mono text-[9px] text-[var(--pi-text-muted)]">{grp.leagues.length}</span>
                  </div>
                  <div className="space-y-0.5">
                    {grp.leagues.map(lg => {
                      const active = value === lg.path;
                      const isLoaded = Boolean(loadedLeagues[lg.path]);
                      const country = getLeagueCountryLabel(lg.league);
                      return (
                        <button
                          key={lg.path}
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-league-option="true"
                          data-league-path={lg.path}
                          onClick={() => handleSelect(lg.path)}
                          className={`w-full px-2 py-1 rounded-md flex items-center justify-between gap-2 text-left text-[11px] transition-colors ${
                            active
                              ? 'pi-row-selected text-[var(--pi-text-primary)] font-bold'
                              : 'text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)] hover:text-[var(--pi-text-primary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <LeagueLogo league={lg.league} size="w-4 h-4" className="shrink-0" />
                            <span className="truncate">{getLeagueDisplayName(lg.league)}</span>
                            {country && (
                              <span className="text-[9.5px] text-[var(--pi-text-muted)] truncate hidden sm:inline">
                                {country}
                              </span>
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <span
                              className={`text-[9px] font-mono ${isLoaded ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--pi-text-dim)]'}`}
                              title={isLoaded ? 'Ligue chargée en mémoire' : 'Non encore chargée'}
                            >
                              {isLoaded ? '✓' : '○'}
                            </span>
                            <span className="px-1.5 py-px rounded bg-[var(--pi-bg-well)] text-[9.5px] font-mono text-[var(--pi-text-secondary)]">
                              {lg.match_count} m.
                            </span>
                            {active && <Check size={12} style={{ color: 'var(--pi-tab-active)' }} aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Memoized Scanner Table Row (J6-D Performance + J6-A Column Personalization + J6-B Compare Action).
 */
const SiScannerTableRow = React.memo(function SiScannerTableRow({
  row,
  familyFilter,
  colorMode,
  isSelected,
  isCompareTarget,
  hasMixedCaptureCategories,
  visibleCols,
  onSelectFamily,
  onOpenInvestigation,
  onOpenDiagnostics,
  onAddToComparison
}) {
  const barFamily = familyFilter !== 'ALL' ? familyFilter : row.dominantFamily || 'SHOTS';
  const evaluated = evaluateRowFamilyComparison(row, barFamily, colorMode);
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
  const { homeTeam, awayTeam } = parseMatchupTeams(row.fixture || '');
  const displayHome = homeTeam ? getTeamDisplayName(homeTeam, row.league) || homeTeam : row.fixture;
  const displayAway = awayTeam ? getTeamDisplayName(awayTeam, row.league) || awayTeam : '';
  const kickoffLabel = formatLocalKickoffCompact(row.kickoffUtc);
  const kickoffTooltip = formatKickoffTooltip(row.kickoffUtc);

  return (
    <tr
      data-match-id={row.matchId}
      data-selected={isSelected ? 'true' : 'false'}
    >
      {/* 1. Clean Sticky Left Identity Column */}
      <td
        className="si-sticky-col"
        title={`${row.fixture} · ${getLeagueDisplayName(row.league)}${kickoffTooltip ? ` · ${kickoffTooltip}` : ''} · ${capMeta.label} (${capMeta.description})`}
      >
        <div className="flex flex-col gap-0.5 min-w-[216px] leading-tight">
          <div className="flex items-center gap-2 min-w-0">
            <TeamLogo teamName={homeTeam || row.fixture} league={row.league} size="w-[18px] h-[18px]" className="shrink-0" />
            <span className="font-semibold text-[11px] text-[var(--pi-text-primary)] whitespace-nowrap">
              {displayHome}
            </span>
          </div>
          {displayAway && (
            <div className="flex items-center gap-2 min-w-0">
              <TeamLogo teamName={awayTeam} league={row.league} size="w-[18px] h-[18px]" className="shrink-0" />
              <span className="font-semibold text-[11px] text-[var(--pi-text-primary)] whitespace-nowrap">
                {displayAway}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[9.5px] text-[var(--pi-text-muted)] mt-0.5 pt-0.5 border-t border-[var(--pi-border-subtle)]/50">
            <span className="inline-flex items-center gap-1 min-w-0 opacity-85" data-testid="si-row-league-meta">
              <LeagueLogo league={row.league} size="w-3 h-3" className="shrink-0" />
              <span className="whitespace-nowrap">{getLeagueDisplayName(row.league)}</span>
            </span>
            {kickoffLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className="font-mono tabular-nums whitespace-nowrap"
                  data-testid="si-row-kickoff"
                  title={kickoffTooltip}
                >
                  {kickoffLabel}
                </span>
              </>
            )}
            {hasMixedCaptureCategories && (
              <span
                data-testid="si-row-capture-badge"
                className="ml-auto px-1 py-px rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-mono text-[8px] whitespace-nowrap"
                title={capMeta.description}
              >
                {capMeta.shortLabel}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* 2. Comparative Heatmap (4 families, mandatory scientific column) */}
      <td>
        <ComparativeHeatmap
          row={row}
          colorMode={colorMode}
          focusedFamily={familyFilter}
          onSelectFamily={onSelectFamily}
        />
      </td>

      {/* 3. Mini Diverging Bar (toggleable secondary column) */}
      {visibleCols.asymmetry && (
        <td
          title={`${barFamily} — Formule d’asymétrie relative : |H − A| / (|H| + |A|) sur échelle linéaire [0, 1] sans plafonnement.`}
        >
          <div className="flex flex-col gap-0.5">
            <DivergingBarChart
              homeValue={evaluated?.pair?.homeValue}
              awayValue={evaluated?.pair?.awayValue}
              comparativeState={evaluated?.state}
              unit={evaluated?.pair?.meta?.unit || ''}
              label={barFamily}
            />
            <div className="flex items-center justify-between gap-2 text-[9px] font-mono text-[var(--pi-text-muted)] px-0.5 tabular-nums whitespace-nowrap">
              <span>
                {barFamily}{' '}
                <strong className="text-[var(--pi-text-secondary)]">
                  Δ{formatSignedDelta(evaluated?.state?.delta, 1)}
                </strong>
                {evaluated?.state?.relativeSpread !== null && evaluated?.state?.relativeSpread !== undefined
                  ? ` · ${(evaluated.state.relativeSpread * 100).toFixed(1)}%`
                  : ''}
              </span>
              <span title={`Total global ${barFamily} vs référence ${formatMetricNum(evaluated?.pair?.globalRef, 1)}`}>
                G: <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(evaluated?.pair?.globalValue, 1)}</strong>
                /{formatMetricNum(evaluated?.pair?.globalRef, 1)}
              </span>
            </div>
          </div>
        </td>
      )}

      {/* 4. Graduation & Native Super Signals (toggleable secondary column) */}
      {visibleCols.signals && (
        <td>
          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
            {row.l2Count > 0 && (
              <span className="px-1.5 py-px rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30 font-bold whitespace-nowrap" title="Candidats L2 exploratoires (non validés scientifiquement)">
                L2: {row.l2Count}
              </span>
            )}
            {row.l1Count > 0 && (
              <span className="px-1.5 py-px rounded bg-[var(--pi-bg-well)] text-[var(--pi-text-secondary)] border border-[var(--pi-border-subtle)] whitespace-nowrap" title="Structures remarquables L1">
                L1: {row.l1Count}
              </span>
            )}
            {row.nearMissCount > 0 && (
              <span className="px-1.5 py-px rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap" title="Near Miss Witness">
                Near Miss: {row.nearMissCount}
              </span>
            )}
            {row.activeLegacyFlags.map(flag => (
              <span
                key={flag}
                title={`Signal natif V9 : ${flag}`}
                className="px-1.5 py-px rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-semibold font-sans text-[9px] whitespace-nowrap"
              >
                {getNativeSignalLabel(flag, { short: true })}
              </span>
            ))}
            {row.activeLegacyFlags.length === 0 && row.hasNonLegacyL2 && (
              <span
                title="Découverte L2 hors 6 Super Signals natifs V9"
                className="px-1.5 py-px rounded bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 font-sans text-[9px] whitespace-nowrap"
              >
                Hors flags (L2)
              </span>
            )}
          </div>
        </td>
      )}

      {/* 5. Diagnostics MD-1 / MD-2 / Mixed O/U / Kill-Switch (toggleable secondary column) */}
      {visibleCols.diagnostics && (
        <td>
          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
            {row.md1Alerts.length > 0 && (
              <span
                title={`Alerte diagnostique MD-1 (saturation B1, non contradiction) : ${row.md1Alerts.join(', ')}`}
                className="px-1.5 py-px rounded bg-slate-500/15 text-[var(--pi-text-secondary)] border border-slate-500/30 font-semibold whitespace-nowrap"
              >
                MD-1: {row.md1Alerts.length}
              </span>
            )}
            {row.md2Alerts.length > 0 && (
              <span
                title={`Alerte / contradiction MD-2 (annulation asymétrique Total) : ${row.md2Alerts.join(', ')}`}
                className="px-1.5 py-px rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-semibold whitespace-nowrap"
              >
                MD-2: {row.md2Alerts.length}
              </span>
            )}
            {row.mixedOuFamilies.length > 0 && (
              <span
                title={`Lignes mixtes O/U (5B expérimental) : ${row.mixedOuFamilies.join(', ')}`}
                className="px-1.5 py-px rounded bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)] border border-[var(--pi-border-subtle)] whitespace-nowrap"
              >
                Mixtes: {row.mixedOuFamilies.length}
              </span>
            )}
            {row.killSwitchActive && (
              <span
                title="Kill-Switch V9 actif (Match Openness)"
                className="px-1.5 py-px rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-bold whitespace-nowrap"
              >
                Kill-Switch
              </span>
            )}
          </div>
        </td>
      )}

      {/* 6. Contextual Regimes HOME / AWAY (toggleable secondary column) */}
      {visibleCols.context && (
        <td>
          <div className="flex flex-col gap-0.5 text-[10px] leading-tight">
            <div className="flex items-center gap-1 whitespace-nowrap">
              <span className="font-mono font-bold text-[9px]" style={{ color: 'var(--si-team-home)' }}>H</span>
              <span
                className="inline-flex items-center gap-1"
                title={`${row.context.home.macroRegime || ''} · Régime contextuel uniquement (aucune recommandation décisionnelle)`}
              >
                <span className={getJusticeColorClass(row.context.home.rawJustice, row.context.home.isFallbackZeroJustice)}>
                  {homeCtxMeta.rawJustice || 'N/D'}
                </span>
                <span className="text-[var(--pi-text-dim)]" aria-hidden="true">·</span>
                <span className={getMomentumColorClass(row.context.home.rawMomentum, row.context.home.isFallbackZeroMomentum)}>
                  {homeCtxMeta.rawMomentum || 'N/D'}
                </span>
              </span>
              {homeCtxMeta.isFallbackZero && (
                <span className="px-1 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-[8px]" title="Zéro de repli FE">FB-0</span>
              )}
            </div>
            <div className="flex items-center gap-1 whitespace-nowrap">
              <span className="font-mono font-bold text-[9px]" style={{ color: 'var(--si-team-away)' }}>A</span>
              <span
                className="inline-flex items-center gap-1"
                title={`${row.context.away.macroRegime || ''} · Régime contextuel uniquement (aucune recommandation décisionnelle)`}
              >
                <span className={getJusticeColorClass(row.context.away.rawJustice, row.context.away.isFallbackZeroJustice)}>
                  {awayCtxMeta.rawJustice || 'N/D'}
                </span>
                <span className="text-[var(--pi-text-dim)]" aria-hidden="true">·</span>
                <span className={getMomentumColorClass(row.context.away.rawMomentum, row.context.away.isFallbackZeroMomentum)}>
                  {awayCtxMeta.rawMomentum || 'N/D'}
                </span>
              </span>
              {awayCtxMeta.isFallbackZero && (
                <span className="px-1 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-[8px]" title="Zéro de repli FE">FB-0</span>
              )}
            </div>
          </div>
        </td>
      )}

      {/* 7. Sticky Right Actions Column */}
      <td className="si-sticky-col-right">
        <div className="flex items-center gap-1">
          <PiInspectButton
            icon={false}
            onClick={() => onOpenInvestigation?.(row)}
            className="si-control-h px-2 text-[10px]"
            title="Ouvrir dans Match Investigation (filtres conservés)"
          >
            <FileSearch size={11} />
            <span>Inv.</span>
          </PiInspectButton>
          <PiSecondaryButton
            onClick={() => onOpenDiagnostics?.(row)}
            className="si-control-h px-2 text-[10px]"
            title="Ouvrir dans Unified Model Diagnostics (filtres conservés)"
          >
            <SlidersHorizontal size={11} />
            <span>Diag.</span>
          </PiSecondaryButton>
          {onAddToComparison && (
            <button
              type="button"
              onClick={() => onAddToComparison(row)}
              data-active={isCompareTarget ? 'true' : 'false'}
              data-testid={`si-scanner-compare-${row.matchId}`}
              className="si-icon-action px-1.5 text-[10px]"
              title="Ajouter à la comparaison inter-rencontres (Rencontre B, sans modifier les filtres du Scanner)"
              aria-label={`Comparer ${row.fixture}`}
            >
              <GitCompare size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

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
  compareMatchId = '',
  railLeaguePath = '',
  stickyDockTop = '44px',
  dockMode = 'auto',
  onChangeDockMode,
  scannerDensity = 'standard',
  onChangeScannerDensity,
  scannerColumns = DEFAULT_SCANNER_COLUMNS,
  onChangeScannerColumns,
  workspaceFocus = false,
  searchInputRef = null,
  onLoadLeague,
  onLoadAllLeagues,
  onRetryFailedLeagues,
  onOpenInvestigation,
  onOpenDiagnostics,
  onAddToComparison,
  onOpenGuide
}) {
  const [showContextFilters, setShowContextFilters] = useState(false);
  const [showColumnsPopover, setShowColumnsPopover] = useState(false);
  const [leagueMenuOpen, setLeagueMenuOpen] = useState(false);
  const [toolbarCompact, setToolbarCompact] = useState(false);

  // Strict Escape priority: close active Scanner popover BEFORE workspace Focus/dialog Escape listener
  useEffect(() => {
    if ((!showContextFilters && !showColumnsPopover) || typeof document === 'undefined') return undefined;
    const onKeyCapture = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        setShowContextFilters(false);
        setShowColumnsPopover(false);
      }
    };
    document.addEventListener('keydown', onKeyCapture, true);
    return () => document.removeEventListener('keydown', onKeyCapture, true);
  }, [showContextFilters, showColumnsPopover]);

  const visibleCols = useMemo(
    () => ({ ...DEFAULT_SCANNER_COLUMNS, ...(scannerColumns || {}) }),
    [scannerColumns]
  );

  const hiddenColsCount = useMemo(
    () => SI_SCANNER_SECONDARY_COLUMNS.filter(c => !visibleCols[c.id]).length,
    [visibleCols]
  );

  const totalVisibleColSpan = 3 + (SI_SCANNER_SECONDARY_COLUMNS.length - hiddenColsCount);

  const handleToggleLeagueMenu = nextOpen => {
    setLeagueMenuOpen(nextOpen);
    if (nextOpen) {
      setShowContextFilters(false);
      setShowColumnsPopover(false);
    }
  };

  const handleSelectLeagueFilter = val => {
    updateFilter('leaguePath', val);
    if (val !== 'ALL' && !loadedLeagues[val]) {
      onLoadLeague?.(val);
    }
  };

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

  const activeAdvancedFilters = useMemo(() => {
    const out = [];
    for (const k of ADVANCED_FILTER_KEYS) {
      const val = filters[k];
      if (val !== undefined && val !== INITIAL_SCANNER_FILTERS[k]) {
        out.push({ key: k, value: val });
      }
    }
    return out;
  }, [filters]);

  // Only show per-row capture badge if multiple temporal capture categories coexist in the dataset
  const hasMixedCaptureCategories = useMemo(() => {
    const cats = new Set();
    for (const r of allScannerRows) {
      if (r.captureCategory) cats.add(r.captureCategory);
      if (cats.size > 1) return true;
    }
    return false;
  }, [allScannerRows]);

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

  const updateFilter = useCallback(
    (key, value) => {
      onChangeFilters?.(prev => ({ ...prev, [key]: value }));
    },
    [onChangeFilters]
  );

  const handleToggleHeatmapFamily = useCallback(
    fam => {
      onChangeFilters?.(prev => ({
        ...prev,
        family: prev.family === fam ? 'ALL' : fam
      }));
    },
    [onChangeFilters]
  );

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

  const handleResetAdvancedFilters = () => {
    onChangeFilters?.(prev => {
      const next = { ...prev };
      for (const k of ADVANCED_FILTER_KEYS) {
        next[k] = INITIAL_SCANNER_FILTERS[k];
      }
      return next;
    });
  };

  const activeMetricLabel =
    SCANNER_METRIC_KINDS.find(m => m.id === filters.metricKind)?.label || filters.metricKind;
  const activeMetricShort =
    filters.metricKind === 'CONTEXTUAL_ESTIMATOR'
      ? 'Contextuel'
      : filters.metricKind === 'NATIVE_LAMBDA_B1'
        ? 'λ B1'
        : filters.metricKind === 'SEASON_VENUE'
          ? 'Saison Venue'
          : activeMetricLabel;

  const advancedFiltersPopover = (
    <div className="flex flex-col gap-2" data-testid="si-context-filters">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--pi-border-subtle)]">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--pi-text-primary)]">
          <SlidersHorizontal size={12} className="text-[var(--pi-tab-active)]" aria-hidden="true" />
          <span>Filtres avancés · Justice × Momentum &amp; Provenance</span>
          {activeAdvancedFilters.length > 0 && (
            <span className="si-badge-count">{activeAdvancedFilters.length}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {activeAdvancedFilters.length > 0 && (
            <button
              type="button"
              onClick={handleResetAdvancedFilters}
              className="si-icon-action px-2 text-[10px]"
              title="Réinitialiser uniquement les filtres avancés"
              aria-label="Réinitialiser les filtres avancés"
              data-testid="si-reset-advanced-btn"
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Avancés</span>
            </button>
          )}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => onResetFilters?.()}
              className="si-icon-action px-2 text-[10px]"
              title="Réinitialiser tous les filtres du Scanner"
              aria-label="Réinitialiser tous les filtres"
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Tout ({activeFilterCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowContextFilters(false)}
            className="si-icon-action"
            title="Fermer les filtres avancés"
            aria-label="Fermer les filtres avancés"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-jh">Justice HOME</label>
          <select
            id="si-f-jh"
            aria-label="Justice HOME"
            data-active={filters.justiceHome !== 'ALL' ? 'true' : 'false'}
            value={filters.justiceHome}
            onChange={e => updateFilter('justiceHome', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Tous</option>
            {contextOptions.justices.map(j => (
              <option key={j} value={j}>{j}</option>
            ))}
            <option value="FALLBACK_ZERO">Zéro de repli (FB-0)</option>
            <option value="NON_CANONICAL">Hors 15 combos</option>
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-ja">Justice AWAY</label>
          <select
            id="si-f-ja"
            aria-label="Justice AWAY"
            data-active={filters.justiceAway !== 'ALL' ? 'true' : 'false'}
            value={filters.justiceAway}
            onChange={e => updateFilter('justiceAway', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Tous</option>
            {contextOptions.justices.map(j => (
              <option key={j} value={j}>{j}</option>
            ))}
            <option value="FALLBACK_ZERO">Zéro de repli (FB-0)</option>
            <option value="NON_CANONICAL">Hors 15 combos</option>
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-mh">Momentum HOME</label>
          <select
            id="si-f-mh"
            aria-label="Momentum HOME"
            data-active={filters.momentumHome !== 'ALL' ? 'true' : 'false'}
            value={filters.momentumHome}
            onChange={e => updateFilter('momentumHome', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Tous</option>
            {contextOptions.momentums.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
            <option value="FALLBACK_ZERO">Zéro de repli</option>
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-ma">Momentum AWAY</label>
          <select
            id="si-f-ma"
            aria-label="Momentum AWAY"
            data-active={filters.momentumAway !== 'ALL' ? 'true' : 'false'}
            value={filters.momentumAway}
            onChange={e => updateFilter('momentumAway', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Tous</option>
            {contextOptions.momentums.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
            <option value="FALLBACK_ZERO">Zéro de repli</option>
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-ch">Combo HOME</label>
          <select
            id="si-f-ch"
            aria-label="Combo Justice x Momentum HOME"
            data-active={filters.comboHome !== 'ALL' ? 'true' : 'false'}
            value={filters.comboHome}
            onChange={e => updateFilter('comboHome', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Tous</option>
            {contextOptions.combos.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-ca">Combo AWAY</label>
          <select
            id="si-f-ca"
            aria-label="Combo Justice x Momentum AWAY"
            data-active={filters.comboAway !== 'ALL' ? 'true' : 'false'}
            value={filters.comboAway}
            onChange={e => updateFilter('comboAway', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Tous</option>
            {contextOptions.combos.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-rc">Croisement H/A</label>
          <select
            id="si-f-rc"
            aria-label="Croisement régimes HOME/AWAY"
            data-active={filters.regimeCross !== 'ALL' ? 'true' : 'false'}
            value={filters.regimeCross}
            onChange={e => updateFilter('regimeCross', e.target.value)}
            className="si-filter-select w-full"
          >
            {REGIME_CROSS_PRESETS.map(p => (
              <option key={p.id} value={p.id}>{formatMacroRegimePairLabel(p.id)}</option>
            ))}
            {contextOptions.macroPairs.map(mp => (
              <option key={mp} value={mp}>{formatMacroRegimePairLabel(mp)}</option>
            ))}
          </select>
        </div>

        <div className="si-filter-field">
          <label className="si-filter-label" htmlFor="si-f-cap">Capture temporelle</label>
          <select
            id="si-f-cap"
            aria-label="Filtrer par capture temporelle"
            data-active={filters.captureCategory !== 'ALL' ? 'true' : 'false'}
            value={filters.captureCategory}
            onChange={e => updateFilter('captureCategory', e.target.value)}
            className="si-filter-select w-full"
          >
            <option value="ALL">Toutes</option>
            <option value="PROSPECTIVE_PRE_KICKOFF_ELIGIBLE">Prospective Pre-Kickoff</option>
            <option value="PRE_KICKOFF_PIT_UNVERIFIED">Pre-Kickoff PIT non vérifié</option>
            <option value="LATE_POST_KICKOFF_CAPTURE">Capture tardive (Post-Kickoff)</option>
            <option value="HISTORICAL_REPLAY_CAPTURE">Replay historique</option>
            <option value="SIMULATED_CLOCK_NON_PROSPECTIVE">Horloge simulée</option>
          </select>
        </div>
      </div>
    </div>
  );

  const compactSummaryContent = (
    <>
      <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-sky-500/12 border border-sky-500/30 text-sky-600 dark:text-sky-400 font-bold tabular-nums whitespace-nowrap">
        {counts.filteredMatches}/{counts.loadedValid}
        <span className="text-[var(--pi-text-muted)] font-normal"> ({counts.totalMatches})</span>
      </span>
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] whitespace-nowrap" title={activeMetricLabel}>
        {activeMetricShort}
      </span>
      <ScannerLeagueSelector
        leagues={index?.leagues || []}
        value={filters.leaguePath}
        loadedLeagues={loadedLeagues}
        onChange={handleSelectLeagueFilter}
        open={leagueMenuOpen}
        onOpenChange={handleToggleLeagueMenu}
        compact
        totalMatchesCount={counts.totalMatches}
      />
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] whitespace-nowrap" title={activeColorMeta.description}>
        {activeColorMeta.shortLabel}
      </span>
      {filters.family !== 'ALL' && (
        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--pi-filter-active-bd)] bg-[var(--pi-filter-active-bg)] text-[var(--pi-filter-active-text)] whitespace-nowrap">
          {filters.family}
        </span>
      )}
      {filters.scope !== 'ALL' && (
        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--pi-filter-active-bd)] bg-[var(--pi-filter-active-bg)] text-[var(--pi-filter-active-text)] whitespace-nowrap">
          {filters.scope}
        </span>
      )}
      {filters.nativeSignal !== 'ALL' && (
        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--pi-filter-active-bd)] bg-[var(--pi-filter-active-bg)] text-[var(--pi-filter-active-text)] whitespace-nowrap">
          {getNativeSignalLabel(filters.nativeSignal)}
        </span>
      )}
      {activeFilterCount > 0 && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border border-[var(--pi-filter-active-bd)] bg-[var(--pi-filter-active-bg)] text-[var(--pi-filter-active-text)] whitespace-nowrap">
          <Filter size={9} aria-hidden="true" />
          {activeFilterCount} actif{activeFilterCount > 1 ? 's' : ''}
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          setShowContextFilters(prev => {
            const next = !prev;
            if (next) setLeagueMenuOpen(false);
            return next;
          });
        }}
        aria-expanded={showContextFilters}
        data-active={showContextFilters || activeAdvancedFilters.length > 0 ? 'true' : 'false'}
        className="si-icon-action px-1.5"
        title="Ouvrir les filtres avancés (Justice × Momentum & Provenance) sans remonter"
        aria-label="Filtres avancés"
        data-testid="si-compact-advanced-btn"
      >
        <SlidersHorizontal size={12} aria-hidden="true" />
        {activeAdvancedFilters.length > 0 && (
          <span className="si-badge-count">{activeAdvancedFilters.length}</span>
        )}
      </button>
      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={() => onResetFilters?.()}
          className="si-icon-action"
          title="Réinitialiser tous les filtres actifs du Scanner"
          aria-label="Réinitialiser les filtres"
          data-testid="si-compact-reset-btn"
        >
          <RotateCcw size={12} aria-hidden="true" />
        </button>
      )}
    </>
  );

  const columnsSelectorPopover = (
    <div className="flex flex-col gap-2" data-testid="si-scanner-columns-popover">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--pi-border-subtle)]">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--pi-text-primary)]">
          <Columns size={12} className="text-[var(--pi-tab-active)]" aria-hidden="true" />
          <span>Personnalisation des colonnes &amp; Densité du Scanner</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onChangeScannerColumns?.({ ...DEFAULT_SCANNER_COLUMNS });
              onChangeScannerDensity?.('standard');
            }}
            data-testid="si-reset-columns-btn"
            className="si-icon-action px-2 text-[10px]"
            title="Restaurer toutes les colonnes et la densité Standard par défaut"
          >
            <RotateCcw size={11} aria-hidden="true" />
            <span>Par défaut</span>
          </button>
          <button
            type="button"
            onClick={() => setShowColumnsPopover(false)}
            className="si-icon-action"
            aria-label="Fermer le sélecteur de colonnes"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <span className="font-semibold text-[var(--pi-text-secondary)]">Densité des lignes :</span>
        <div className="flex items-center gap-1" role="group" aria-label="Densité du tableau Scanner">
          <PiFilterChip
            selected={scannerDensity === 'standard'}
            onClick={() => onChangeScannerDensity?.('standard')}
            data-testid="si-scanner-density-standard"
          >
            Standard
          </PiFilterChip>
          <PiFilterChip
            selected={scannerDensity === 'compact'}
            onClick={() => onChangeScannerDensity?.('compact')}
            data-testid="si-scanner-density-compact"
          >
            Compact
          </PiFilterChip>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[10.5px]">
        {SI_SCANNER_SECONDARY_COLUMNS.map(col => {
          const checked = Boolean(visibleCols[col.id]);
          return (
            <label
              key={col.id}
              className="flex items-start gap-2 p-1.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] cursor-pointer hover:border-[var(--pi-tab-active)]"
            >
              <input
                type="checkbox"
                checked={checked}
                data-testid={`si-col-toggle-${col.id}`}
                onChange={() =>
                  onChangeScannerColumns?.(prev => ({
                    ...DEFAULT_SCANNER_COLUMNS,
                    ...(prev || {}),
                    [col.id]: !checked
                  }))
                }
                className="mt-0.5"
              />
              <span className="min-w-0">
                <span className="font-semibold text-[var(--pi-text-primary)] block">{col.label}</span>
                <span className="text-[9.5px] text-[var(--pi-text-muted)] block">{col.description}</span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--pi-border-subtle)] text-[9.5px] text-[var(--pi-text-muted)]">
        <Lock size={10} className="shrink-0" aria-hidden="true" />
        <span>Colonnes scientifiques obligatoires toujours affichées :</span>
        {SI_SCANNER_LOCKED_COLUMNS.map(c => (
          <span key={c.id} className="px-1.5 py-px rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono">
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5" data-testid="si-space-scanner">
      {/* 1. Compact Inline RUN Summary KPI Strip (scrolls away naturally; hidden in Focus mode) */}
      {!workspaceFocus && (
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
      )}

      {/* 2. Live Multi-League Progress Bar */}
      {isBatchLoading && batchScanState.total > 0 && (
        <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
          <div
            className="h-full bg-[var(--pi-tab-active)] transition-all duration-200"
            style={{ width: `${Math.round((batchScanState.completed / batchScanState.total) * 100)}%` }}
          />
        </div>
      )}

      {/* 3. Adaptive Sticky Control Toolbar (PI Parity: Épinglé / Auto / Libre + Compact Toggle + Anchored Advanced/Columns Popover) */}
      <SiAdaptiveToolbar
        stickyDockTop={stickyDockTop}
        dockMode={dockMode}
        onChangeDockMode={onChangeDockMode}
        compactControlled={toolbarCompact}
        onChangeCompact={setToolbarCompact}
        compactSummary={compactSummaryContent}
        activeFilterCount={activeFilterCount}
        popoverOpen={showContextFilters || showColumnsPopover || leagueMenuOpen}
        popoverContent={
          showContextFilters
            ? advancedFiltersPopover
            : showColumnsPopover
              ? columnsSelectorPopover
              : null
        }
        testId="si-scanner-toolbar"
        ariaLabel="Contrôles et filtres du Statistical Scanner"
      >
        <div className="flex flex-col gap-1" data-testid="si-secondary-controls">
          {/* Row 1: Coverage Honesty + Mode Couleur + Métrique + Opt-in Batch Scanner */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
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
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1" role="group" aria-label="Mode de couleur comparative">
                <span className="si-filter-label mr-0.5">Couleur</span>
                {Object.values(COMPARATIVE_COLOR_MODES).map(mode => {
                  const meta = COMPARATIVE_COLOR_MODE_META[mode];
                  return (
                    <PiFilterChip
                      key={mode}
                      selected={filters.colorMode === mode}
                      onClick={() => updateFilter('colorMode', mode)}
                      title={meta.description}
                      className="si-control-h text-[10.5px]"
                    >
                      {meta.label}
                    </PiFilterChip>
                  );
                })}
              </div>

              <select
                aria-label="Métrique comparée"
                value={filters.metricKind}
                onChange={e => updateFilter('metricKind', e.target.value)}
                className="si-filter-select"
                title={activeColorMeta.description}
              >
                {SCANNER_METRIC_KINDS.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              {failedLeaguePaths.length > 0 && (
                <PiSecondaryButton
                  onClick={() => onRetryFailedLeagues?.()}
                  disabled={isBatchLoading}
                  className="si-control-h px-2 text-[10px]"
                >
                  <RefreshCw size={11} />
                  <span>Relancer {failedLeaguePaths.length}</span>
                </PiSecondaryButton>
              )}
              {unloadedLeaguesCount > 0 && (
                <PiPrimaryButton
                  onClick={() => onLoadAllLeagues?.()}
                  disabled={isBatchLoading}
                  className="si-control-h px-2 text-[10.5px]"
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
                      <span>Scanner ({unloadedLeaguesCount})</span>
                    </>
                  )}
                </PiPrimaryButton>
              )}
            </div>
          </div>

          {/* Row 2: Standardized Primary Filters + Iconographic Advanced/Reset Controls */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--pi-border-subtle)]/70" data-testid="si-scanner-filters">
            <Filter size={12} className="text-[var(--pi-text-muted)] shrink-0" aria-hidden="true" />
            <ScannerLeagueSelector
              leagues={index?.leagues || []}
              value={filters.leaguePath}
              loadedLeagues={loadedLeagues}
              onChange={handleSelectLeagueFilter}
              open={leagueMenuOpen}
              onOpenChange={handleToggleLeagueMenu}
              totalMatchesCount={counts.totalMatches}
            />

            <input
              ref={searchInputRef}
              type="text"
              aria-label="Rechercher une équipe"
              data-active={filters.teamQuery ? 'true' : 'false'}
              value={filters.teamQuery}
              onChange={e => updateFilter('teamQuery', e.target.value)}
              placeholder="Rechercher une équipe… (/)"
              className="si-filter-select w-44"
            />

            <select
              aria-label="Filtrer par famille"
              data-active={filters.family !== 'ALL' ? 'true' : 'false'}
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
              data-active={filters.scope !== 'ALL' ? 'true' : 'false'}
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
              data-active={filters.graduation !== 'ALL' ? 'true' : 'false'}
              value={filters.graduation}
              onChange={e => updateFilter('graduation', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Graduation : Toutes</option>
              <option value="L2">L2 Candidat</option>
              <option value="L1">L1 Remarquable</option>
              <option value="L3">L3 Qualifié ({l3Count})</option>
              <option value="NEAR_MISS">Near Miss Witness</option>
              <option value="NO_LEGACY_WITH_L2">Découverte hors flags (L2)</option>
            </select>

            <select
              aria-label="Filtrer par Super Signals natifs"
              data-active={filters.nativeSignal !== 'ALL' ? 'true' : 'false'}
              value={filters.nativeSignal}
              onChange={e => updateFilter('nativeSignal', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Signaux natifs : Tous</option>
              <option value="ANY_LEGACY">Au moins 1 signal natif</option>
              <option value="ZERO_LEGACY">Aucun signal natif</option>
              {NATIVE_SUPER_SIGNAL_FLAGS.map(flag => (
                <option key={flag} value={flag}>
                  {getNativeSignalLabel(flag)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par alerte diagnostic"
              data-active={filters.diagnosticAlert !== 'ALL' ? 'true' : 'false'}
              value={filters.diagnosticAlert}
              onChange={e => updateFilter('diagnosticAlert', e.target.value)}
              className="si-filter-select"
            >
              <option value="ALL">Diagnostics : Tous</option>
              <option value="MD1_SATURATION">MD-1 Saturation B1</option>
              <option value="MD2_CANCELLATION">MD-2 Annulation Total</option>
              <option value="MIXED_OU">Lignes mixtes O/U</option>
              <option value="KILL_SWITCH">Kill-Switch actif</option>
            </select>

            {/* Right group: Sort + Advanced Context toggle + Reset */}
            <div className="flex flex-wrap items-center gap-1 ml-auto">
              <select
                aria-label="Trier par"
                value={filters.sortBy}
                onChange={e => updateFilter('sortBy', e.target.value)}
                className="si-filter-select"
                title="Asymétrie relative sans dimension = |H − A| / (|H| + |A|) sur les 4 familles non négatives"
              >
                <option value="max_asymmetry">Tri : {SCANNER_SORT_LABELS.max_asymmetry}</option>
                <option value="family_asymmetry">Tri : {SCANNER_SORT_LABELS.family_asymmetry} {activeSortFamily}</option>
                <option value="family_global">Tri : {SCANNER_SORT_LABELS.family_global} {activeSortFamily}</option>
                <option value="l2_count">Tri : {SCANNER_SORT_LABELS.l2_count}</option>
                <option value="kickoff">Tri : {SCANNER_SORT_LABELS.kickoff}</option>
                <option value="league">Tri : {SCANNER_SORT_LABELS.league}</option>
              </select>
              <button
                type="button"
                onClick={() => updateFilter('sortDir', filters.sortDir === 'desc' ? 'asc' : 'desc')}
                className="si-filter-select w-[26px] px-0 inline-flex items-center justify-center"
                title={filters.sortDir === 'desc' ? 'Ordre décroissant (cliquer pour inverser)' : 'Ordre croissant (cliquer pour inverser)'}
                aria-label="Inverser l'ordre de tri"
              >
                {filters.sortDir === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowColumnsPopover(prev => {
                    const next = !prev;
                    if (next) {
                      setShowContextFilters(false);
                      setLeagueMenuOpen(false);
                    }
                    return next;
                  });
                }}
                aria-expanded={showColumnsPopover}
                data-active={showColumnsPopover || hiddenColsCount > 0 || scannerDensity === 'compact' ? 'true' : 'false'}
                data-testid="si-toggle-columns-btn"
                className="si-icon-action px-2"
                title="Personnaliser les colonnes secondaires et la densité Compact / Standard du Scanner"
                aria-label="Personnaliser les colonnes"
              >
                <Columns size={12} aria-hidden="true" />
                <span className="hidden xl:inline text-[10.5px]">Colonnes</span>
                {hiddenColsCount > 0 && (
                  <span className="si-badge-count">-{hiddenColsCount}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowContextFilters(prev => {
                    const next = !prev;
                    if (next) {
                      setLeagueMenuOpen(false);
                      setShowColumnsPopover(false);
                    }
                    return next;
                  });
                }}
                aria-expanded={showContextFilters}
                data-active={showContextFilters || activeAdvancedFilters.length > 0 ? 'true' : 'false'}
                data-testid="si-toggle-advanced-filters"
                className="si-icon-action px-2"
                title="Filtres avancés : Justice × Momentum, croisements HOME/AWAY et capture temporelle"
                aria-label="Filtres avancés"
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span className="hidden xl:inline text-[10.5px]">Avancés</span>
                {activeAdvancedFilters.length > 0 && (
                  <span className="si-badge-count">{activeAdvancedFilters.length}</span>
                )}
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => onResetFilters?.()}
                  className="si-icon-action px-1.5"
                  data-testid="si-reset-filters-btn"
                  aria-label="Réinitialiser les filtres"
                  title="Réinitialiser tous les filtres actifs du Scanner"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span className="font-mono text-[10px]">{activeFilterCount}</span>
                </button>
              )}
            </div>
          </div>

          {/* Never silently hide active advanced filters when popover is closed */}
          {!showContextFilters && activeAdvancedFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--pi-border-subtle)] text-[9.5px] font-mono">
              <span className="text-[var(--pi-text-muted)] font-semibold">Filtres avancés actifs :</span>
              {activeAdvancedFilters.map(item => (
                <span
                  key={item.key}
                  className="px-1.5 py-px rounded border border-[var(--pi-filter-active-bd)] bg-[var(--pi-filter-active-bg)] text-[var(--pi-filter-active-text)]"
                >
                  {item.key}: {formatMacroRegimePairLabel(item.value)}
                </span>
              ))}
            </div>
          )}
        </div>
      </SiAdaptiveToolbar>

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
            className={`si-table-scroll min-h-[360px] custom-scrollbar ${
              workspaceFocus
                ? 'max-h-[calc(100vh-115px)]'
                : toolbarCompact
                  ? 'max-h-[calc(100vh-145px)]'
                  : 'max-h-[calc(100vh-205px)]'
            }`}
          >
            <table className="si-compact-table" data-testid="si-scanner-table" data-density={scannerDensity}>
              <thead>
                <tr>
                  <th className="si-sticky-col min-w-[218px]">Rencontre</th>
                  <th className="min-w-[412px]">
                    <span className="inline-flex items-center gap-1">
                      <span>Comparative Heatmap (4 familles)</span>
                      <SiDocInfoButton docId="scanner_heatmap" onOpenGuide={onOpenGuide} align="left" />
                    </span>
                  </th>
                  {visibleCols.asymmetry && (
                    <th
                      className="min-w-[216px]"
                      title="Échelle linéaire complète |H − A| / (|H| + |A|) ∈ [0, 1], sans plafonnement silencieux"
                    >
                      <span className="inline-flex items-center gap-1">
                        <span>Asymétrie H/A ({filters.family === 'ALL' ? 'Dom.' : filters.family})</span>
                        <SiDocInfoButton docId="asymmetry_relative" onOpenGuide={onOpenGuide} />
                      </span>
                    </th>
                  )}
                  {visibleCols.signals && <th className="min-w-[144px]">Signaux &amp; Grad.</th>}
                  {visibleCols.diagnostics && <th className="min-w-[132px]">Diagnostics</th>}
                  {visibleCols.context && (
                    <th className="min-w-[168px]">
                      <span className="inline-flex items-center gap-1">
                        <span>Contexte (J × M)</span>
                        <SiDocInfoButton docId="canonical_15_combos" onOpenGuide={onOpenGuide} />
                      </span>
                    </th>
                  )}
                  <th className="si-sticky-col-right min-w-[138px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {matchedRows.length === 0 ? (
                  <tr>
                    <td colSpan={totalVisibleColSpan} className="p-6 text-center text-xs text-[var(--pi-text-muted)]">
                      Aucune rencontre parmi les {counts.loadedValid} chargées ne satisfait la combinaison de filtres active.
                      {counts.unloaded > 0 && (
                        <span className="block mt-1 text-amber-500">
                          {counts.unloaded} rencontre(s) du RUN ne sont pas encore chargées en mémoire.
                        </span>
                      )}
                    </td>
                  </tr>
                ) : (
                  matchedRows.map(row => (
                    <SiScannerTableRow
                      key={row.matchId}
                      row={row}
                      familyFilter={filters.family}
                      colorMode={filters.colorMode}
                      isSelected={selectedMatchId === row.matchId}
                      isCompareTarget={compareMatchId === row.matchId}
                      hasMixedCaptureCategories={hasMixedCaptureCategories}
                      visibleCols={visibleCols}
                      onSelectFamily={handleToggleHeatmapFamily}
                      onOpenInvestigation={onOpenInvestigation}
                      onOpenDiagnostics={onOpenDiagnostics}
                      onAddToComparison={onAddToComparison}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </PiDomainCard>
      )}
    </div>
  );
}
