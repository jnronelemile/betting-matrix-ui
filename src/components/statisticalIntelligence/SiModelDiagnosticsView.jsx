import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Loader2,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';
import { SiAdaptiveToolbar } from './SiAdaptiveToolbar';
import { SiDocInfoButton } from './SiDocumentationPanel';
import { SS3G_FAMILIES } from '../../utils/statisticalIntelligenceLoader';
import {
  buildMd1CompressionComparison,
  buildMd2Reconciliation,
  buildMd3ToMd7Summary,
  buildNativeDiagnosticsBridge,
  buildProbabilityComparison,
  buildSignalGateAuditView,
  DIAGNOSTIC_PERSPECTIVES
} from '../../utils/statisticalIntelligenceDiagnostics';
import { extractConditionalExpressionsView } from '../../utils/statisticalIntelligenceInvestigation';
import {
  COMPARATIVE_COLOR_MODES,
  METRIC_ORIENTATIONS,
  resolveDynamicComparativeState
} from '../../utils/statisticalIntelligenceMetricRegistry';
import {
  formatAdaptiveMetricPair,
  formatBytesCompact,
  formatCompressionRegimeLabel,
  formatKickoffTooltip,
  formatLocalKickoffCompact,
  formatMd3SotRegimeLabel,
  formatMetricNum,
  formatSignalGateMechanismLabel,
  formatSignalGateReason,
  formatSignedDelta,
  getCaptureCategoryMeta,
  getNativeMechanismMeta,
  getSignalGateGraduationMeta,
  getToneCssVar,
  NATIVE_SCOPE_STATE_META
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiFilterChip,
  PiSecondaryButton,
  PiSurfacePanel,
  PiWarningBadge
} from '../predictionIntelligence/piPrimitives';
import { LightMatchIdentity } from '../predictionIntelligence/PiLightShared';
import { WaterfallChart, ZScoreTransformTrack } from './charts/WaterfallChart';
import { BulletChart } from './charts/BulletChart';
import { ProbabilityCurveChart } from './charts/ProbabilityCurveChart';
import { DumbbellChart } from './charts/DumbbellChart';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

function fmtPct(p) {
  if (!isFiniteNum(p)) return 'N/D';
  return `${(p * 100).toFixed(1)}%`;
}

function renderScopeBadge(stateCode, title) {
  const meta = NATIVE_SCOPE_STATE_META[stateCode] || { label: stateCode || 'N/D', badgeClass: 'si-badge-historical' };
  return (
    <span className={`si-badge ${meta.badgeClass}`} data-scope-state={stateCode} title={title || stateCode}>
      {meta.label}
    </span>
  );
}

/**
 * Compact comparative row (HOME | Dimension | Δ (H−A) | AWAY) aligned with J3 Match DNA design.
 * Applies dynamic comparative colors strictly according to orientation & active colorMode.
 */
function ComparativeDiagRow({
  label,
  unit = '',
  deltaUnit = '',
  homeValue,
  awayValue,
  orientation = METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY,
  colorMode = COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY,
  digits = 2,
  isRatioPct = false,
  tooltip = ''
}) {
  const hRaw = isFiniteNum(homeValue) ? (isRatioPct ? homeValue * 100 : homeValue) : null;
  const aRaw = isFiniteNum(awayValue) ? (isRatioPct ? awayValue * 100 : awayValue) : null;
  const state = resolveDynamicComparativeState({
    homeValue: hRaw,
    awayValue: aRaw,
    orientation,
    colorMode
  });
  const pair = formatAdaptiveMetricPair(hRaw, aRaw, digits, 4);
  const delta = isFiniteNum(hRaw) && isFiniteNum(aRaw) ? hRaw - aRaw : null;
  const suffix = isRatioPct ? '%' : '';
  const dSuffix = isRatioPct ? ' pp' : deltaUnit ? ` ${deltaUnit}` : '';

  return (
    <tr title={tooltip || state.note || label}>
      <td
        className={`text-right font-mono tabular-nums text-[10.5px] whitespace-nowrap ${state.homeTone === 'better' ? 'font-bold' : ''}`}
        style={{ color: getToneCssVar(state.homeTone) }}
      >
        {pair.hText !== 'N/D' ? `${pair.hText}${suffix}` : 'N/D'}
      </td>
      <td className="text-[10.5px] text-[var(--pi-text-secondary)]">
        <span className="font-medium text-[var(--pi-text-primary)]">{label}</span>
        {unit && <span className="ml-1 text-[9.5px] text-[var(--pi-text-muted)]">({unit})</span>}
      </td>
      <td className="text-center font-mono tabular-nums text-[10px] text-[var(--pi-text-muted)] whitespace-nowrap">
        {isFiniteNum(delta) ? `${formatSignedDelta(delta, Math.min(pair.digits, 2))}${dSuffix}` : 'N/D'}
      </td>
      <td
        className={`text-left font-mono tabular-nums text-[10.5px] whitespace-nowrap ${state.awayTone === 'better' ? 'font-bold' : ''}`}
        style={{ color: getToneCssVar(state.awayTone) }}
      >
        {pair.aText !== 'N/D' ? `${pair.aText}${suffix}` : 'N/D'}
      </td>
    </tr>
  );
}

/**
 * Compact graphical Empirical Rank indicator on an explicit [0, 1] scale.
 * Displays 0.0 / 0.5 / 1.0 reference ticks only (no invented threshold lines).
 * Never equates empirical rank to a predictive probability.
 */
function EmpiricalRankBar({ rank, rankKind }) {
  if (!isFiniteNum(rank)) {
    return (
      <span className="font-mono text-[10px] text-[var(--si-sup-muted)]" data-testid="si-empirical-rank-bar">
        N/D
      </span>
    );
  }
  const clamped = Math.max(0, Math.min(1, rank));
  const w = 96;
  const pad = 6;
  const usable = w - pad * 2;
  const cx = pad + clamped * usable;
  const midX = pad + 0.5 * usable;
  const rankKindLabel =
    rankKind === 'coupled_empirical_rank'
      ? 'Rang empirique couplé (MD-3)'
      : rankKind === 'paired_reference_rank'
        ? 'Rang empirique apparié (Global)'
        : 'Rang empirique observé';

  return (
    <div
      className="inline-flex items-center gap-1.5"
      data-testid="si-empirical-rank-bar"
      data-rank-kind={rankKind}
      title={`${rankKindLabel} (${rankKind}) = ${rank.toFixed(4)} sur l’échelle [0, 1]. Rang observé dans la distribution de référence — non une probabilité prédictive.`}
    >
      <svg width={w} height={16} viewBox={`0 0 ${w} 16`} className="shrink-0" aria-label={`Rang empirique ${rank.toFixed(3)} sur 0 à 1`}>
        <line x1={pad} y1={8} x2={w - pad} y2={8} stroke="var(--pi-border-strong)" strokeWidth={2} strokeLinecap="round" />
        <line x1={pad} y1={4} x2={pad} y2={12} stroke="var(--pi-text-dim)" strokeWidth={1} />
        <line x1={midX} y1={4.5} x2={midX} y2={11.5} stroke="var(--pi-text-dim)" strokeWidth={1} strokeDasharray="1.5 1.5" />
        <line x1={w - pad} y1={4} x2={w - pad} y2={12} stroke="var(--pi-text-dim)" strokeWidth={1} />
        <circle cx={cx} cy={8} r={3.4} fill="var(--pi-tab-active)" stroke="var(--pi-bg-card)" strokeWidth={1} />
      </svg>
      <span className="font-mono tabular-nums text-[10px] font-semibold text-[var(--pi-text-primary)] w-10 text-right">
        {rank.toFixed(3)}
      </span>
    </div>
  );
}

/**
 * Resolves market-specific applicability and activation for a native mechanism on the selected family.
 * Strictly separates feature presence from active mechanical contribution.
 */
function resolveMechanismMarketStatus(mech, activeFamily, cornersFe001Active) {
  const id = mech.id;
  const role = mech.mechanicalRole || '';
  if (id === 'match_openness' && role.includes('FE001')) {
    if (activeFamily === 'CORNERS') {
      return {
        state: cornersFe001Active ? 'ACTIF' : 'INACTIF',
        note: cornersFe001Active ? 'Actif via GLM Corners FE-001' : 'Inactif (repli V9 sur ce match)'
      };
    }
    return { state: 'NON_APPLICABLE', note: 'Périmètre Goals L4 / Corners FE-001 uniquement' };
  }
  if (id === 'additional_tactical_and_l5_mechanisms') {
    if (activeFamily === 'THROWS') {
      return { state: 'NON_APPLICABLE', note: 'Aucun H2H natif produit sur THROWS' };
    }
    return { state: 'ACTIF', note: 'Actifs H2H uniquement ; features latentes inutilisées' };
  }
  if (id === 'wastefulness') {
    if (activeFamily === 'SHOTS') {
      return { state: 'ACTIF', note: 'Legacy Sterile O-Shots Elite uniquement' };
    }
    return { state: 'NON_APPLICABLE', note: 'Périmètre SHOTS legacy / False Fav uniquement' };
  }
  if (role.includes('DESCRIPTIVE')) {
    return { state: 'INACTIF', note: 'Descriptif / contextuel uniquement (non consommé V9 stats)' };
  }
  return { state: 'NON_APPLICABLE', note: 'Périmètre Goals L4 / Team Goals uniquement' };
}

export function SiModelDiagnosticsView({
  index,
  analyticalDocs = {},
  selectedLedgerRow = null,
  selectedDetailedJoin = null,
  visibleLedgerRows = [],
  loadedLeagues = {},
  loadingLeaguePath = '',
  filters,
  onChangeFilters,
  initialPerspective = 'overview',
  onSelectMatch,
  onLoadLeague,
  onOpenInvestigation,
  onOpenGuide = null,
  stickyDockTop = '44px',
  dockMode = 'auto',
  onChangeDockMode
}) {
  const [toolbarCompact, setToolbarCompact] = useState(false);
  const [perspective, setPerspective] = useState(initialPerspective);
  const [probSideMode, setProbSideMode] = useState('OVER');

  const ss3gMatch = selectedDetailedJoin?.ss3gMatch || null;
  const coreMatch = selectedDetailedJoin?.coreMatch || selectedLedgerRow?.coreMatch || null;
  const focusedFamily = filters?.family || 'ALL';
  const activeFamily = SS3G_FAMILIES.includes(focusedFamily) ? focusedFamily : 'SHOTS';
  const activeScope = filters?.scope || 'ALL';
  const colorMode = filters?.colorMode || COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY;

  const fixtureParts = (selectedLedgerRow?.fixture || ss3gMatch?.fixture || '').split(' vs ');
  const homeTeamName = fixtureParts[0]?.trim() || 'HOME';
  const awayTeamName = fixtureParts[1]?.trim() || 'AWAY';

  const updateFilter = (key, value) => {
    onChangeFilters?.(prev => ({ ...prev, [key]: value }));
  };

  const navInfo = useMemo(() => {
    if (!selectedLedgerRow || !Array.isArray(visibleLedgerRows) || visibleLedgerRows.length === 0) {
      return { prev: null, next: null, position: 0, total: visibleLedgerRows?.length || 0 };
    }
    const idx = visibleLedgerRows.findIndex(r => r.matchId === selectedLedgerRow.matchId);
    if (idx < 0) return { prev: null, next: null, position: 0, total: visibleLedgerRows.length };
    return {
      prev: idx > 0 ? visibleLedgerRows[idx - 1] : null,
      next: idx < visibleLedgerRows.length - 1 ? visibleLedgerRows[idx + 1] : null,
      position: idx + 1,
      total: visibleLedgerRows.length
    };
  }, [selectedLedgerRow, visibleLedgerRows]);

  const md1ByFamily = useMemo(() => {
    if (!ss3gMatch) return null;
    const out = {};
    for (const fam of SS3G_FAMILIES) out[fam] = buildMd1CompressionComparison(ss3gMatch, fam);
    return out;
  }, [ss3gMatch]);

  const md2ByFamily = useMemo(() => {
    if (!ss3gMatch) return null;
    const out = {};
    for (const fam of SS3G_FAMILIES) out[fam] = buildMd2Reconciliation(ss3gMatch, fam);
    return out;
  }, [ss3gMatch]);

  const md3To7 = useMemo(() => (ss3gMatch ? buildMd3ToMd7Summary(ss3gMatch) : null), [ss3gMatch]);
  const probData = useMemo(
    () => (ss3gMatch ? buildProbabilityComparison(ss3gMatch, activeFamily, probSideMode) : null),
    [ss3gMatch, activeFamily, probSideMode]
  );
  const conditionalRel = useMemo(
    () => (ss3gMatch ? extractConditionalExpressionsView(ss3gMatch, activeFamily) : null),
    [ss3gMatch, activeFamily]
  );
  const nativeBridge = useMemo(
    () => (ss3gMatch ? buildNativeDiagnosticsBridge(ss3gMatch, coreMatch) : null),
    [ss3gMatch, coreMatch]
  );
  const signalGateAudit = useMemo(
    () => (ss3gMatch ? buildSignalGateAuditView(ss3gMatch) : null),
    [ss3gMatch]
  );

  const md3DumbbellRows = useMemo(() => {
    if (!md3To7 || !md1ByFamily?.SOT) return [];
    const hB1 = md1ByFamily.SOT.home.summary?.lambdaPublished ?? null;
    const aB1 = md1ByFamily.SOT.away.summary?.lambdaPublished ?? null;
    const hC = md3To7.md3.home.coupledExpectedSot;
    const aC = md3To7.md3.away.coupledExpectedSot;
    return [
      {
        id: 'md3_home',
        family: 'SOT',
        side: 'HOME',
        label: `HOME · ${homeTeamName}`,
        leftValue: hB1,
        rightValue: hC,
        delta: isFiniteNum(hB1) && isFiniteNum(hC) ? hC - hB1 : null,
        badge: md3To7.md3.home.regime ? formatMd3SotRegimeLabel(md3To7.md3.home.regime) : null,
        tooltip: `SOT HOME : λ Natif B1 (${formatMetricNum(hB1, 2)}) → Estimateur Couplé MD-3 (${formatMetricNum(hC, 2)}). Régime : ${md3To7.md3.home.regime || 'N/D'}`
      },
      {
        id: 'md3_away',
        family: 'SOT',
        side: 'AWAY',
        label: `AWAY · ${awayTeamName}`,
        leftValue: aB1,
        rightValue: aC,
        delta: isFiniteNum(aB1) && isFiniteNum(aC) ? aC - aB1 : null,
        badge: md3To7.md3.away.regime ? formatMd3SotRegimeLabel(md3To7.md3.away.regime) : null,
        tooltip: `SOT AWAY : λ Natif B1 (${formatMetricNum(aB1, 2)}) → Estimateur Couplé MD-3 (${formatMetricNum(aC, 2)}). Régime : ${md3To7.md3.away.regime || 'N/D'}`
      }
    ];
  }, [md3To7, md1ByFamily, homeTeamName, awayTeamName]);

  const md7DumbbellRows = useMemo(() => {
    if (!md3To7) return [];
    const rows = [];
    for (const fam of SS3G_FAMILIES) {
      for (const side of ['HOME', 'AWAY']) {
        const famData = side === 'HOME' ? md3To7.md7.home.families?.[fam] : md3To7.md7.away.families?.[fam];
        const seasonVal = famData?.season_venue_mean ?? null;
        const l5Val = famData?.l5_wma_league ?? null;
        const slope = famData?.l5_slope_league_robust ?? null;
        const diff = isFiniteNum(seasonVal) && isFiniteNum(l5Val) ? l5Val - seasonVal : null;
        rows.push({
          id: `md7_${fam}_${side}`,
          family: fam,
          side,
          label: `${fam} · ${side === 'HOME' ? homeTeamName : awayTeamName}`,
          leftValue: seasonVal,
          rightValue: l5Val,
          delta: diff,
          badge: isFiniteNum(slope) ? `pente ${formatSignedDelta(slope, 2)}` : null,
          tooltip: `${fam} ${side} : Saison Venue (${formatMetricNum(seasonVal, 2)}) → L5 WMA ligue mixte (${formatMetricNum(l5Val, 2)}). Horizons et périmètres de lieu distincts.`
        });
      }
    }
    return rows;
  }, [md3To7, homeTeamName, awayTeamName]);

  // Empty / Unselected state (preserves 0-league startup invariant + Goals L3/L4 isolation banner)
  if (!selectedLedgerRow || !ss3gMatch) {
    const isSelectedLoading = Boolean(
      selectedLedgerRow?.leaguePath && loadingLeaguePath === selectedLedgerRow.leaguePath
    );
    return (
      <div className="flex flex-col gap-2" data-testid="si-space-diagnostics">
        <PiSurfacePanel domain="diag" className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={14} className="text-[var(--pi-dom-diag)] shrink-0" />
            <span className="font-bold text-[var(--pi-text-primary)]">
              Isolation épistémique Goals vs Marchés Statistiques :
            </span>
            <span className="font-mono text-[11px] text-[var(--pi-text-secondary)]">
              goals_l3_auc_regulator_applicable=false
            </span>
          </div>
          <span className="text-[11px] text-[var(--pi-text-muted)]">
            Les multiplicateurs Goals L4 et le régulateur L3 AUC n’agissent jamais sur Prop_Bets / Team_Stat_Markets.
          </span>
        </PiSurfacePanel>

        <PiSurfacePanel className="p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--pi-text-primary)]">
              {isSelectedLoading ? (
                <Loader2 size={15} className="animate-spin text-[var(--pi-tab-active)]" />
              ) : (
                <SlidersHorizontal size={15} className="text-[var(--pi-tab-active)]" />
              )}
              <span>
                {isSelectedLoading
                  ? `Chargement de la ligue pour ${selectedLedgerRow.fixture}…`
                  : 'Unified Model Diagnostics — Sélectionnez une rencontre pour inspecter MD-1..MD-7, FE-001 et le pont V9'}
              </span>
            </div>
            <span className="si-milestone-tag">WEB-019 · J4</span>
          </div>

          <p className="text-[11px] text-[var(--pi-text-muted)]">
            Aucune ligue n’est préchargée au démarrage. Sélectionnez une rencontre dans le rail gauche ou cliquez sur une ligue ci-dessous pour ouvrir l’audit complet des transformations moteur (Compression MD-1, Réconciliation MD-2 / FE-001, Probabilités, Mécanismes natifs et Signal Gate Audit).
          </p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
            {(index?.leagues || []).map(lg => {
              const isLoading = loadingLeaguePath === lg.path;
              const isLoaded = Boolean(loadedLeagues[lg.path]);
              const bytes = analyticalDocs[lg.path]?.bytes;
              return (
                <button
                  key={lg.path}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onLoadLeague?.(lg.path, { autoSelectFirst: true })}
                  className="px-2.5 py-1.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] hover:border-[var(--pi-tab-active)] text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <LeagueLogo league={lg.league} size="xs" className="shrink-0" />
                    <span className="text-[11px] font-semibold text-[var(--pi-text-primary)] truncate">
                      {getLeagueDisplayName(lg.league)}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-[var(--pi-text-muted)] shrink-0">
                    {isLoading ? '…' : isLoaded ? `✓ ${lg.match_count}m` : `${lg.match_count}m · ${formatBytesCompact(bytes)}`}
                  </span>
                </button>
              );
            })}
          </div>
        </PiSurfacePanel>
      </div>
    );
  }

  const md1 = md1ByFamily[activeFamily];
  const md2 = md2ByFamily[activeFamily];
  const capMeta = getCaptureCategoryMeta(selectedLedgerRow.captureCategory);
  const allBulletRows = SS3G_FAMILIES.flatMap(f => md1ByFamily[f]?.bulletRows || []);
  const cornersFe001Active = md2ByFamily?.CORNERS?.effectiveProducer === 'FE001_PUBLISHED';

  const activePerspectiveMeta =
    DIAGNOSTIC_PERSPECTIVES.find(p => p.id === perspective) || DIAGNOSTIC_PERSPECTIVES[0];
  const diagCompactSummary = (
    <>
      <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-[var(--pi-text-primary)] truncate max-w-[220px]" title={selectedLedgerRow.fixture}>
        <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: 'var(--si-team-home)' }} />
        <span className="truncate">{homeTeamName}</span>
        <span className="text-[var(--pi-text-dim)] font-normal">vs</span>
        <span className="truncate">{awayTeamName}</span>
        <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: 'var(--si-team-away)' }} />
      </span>
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={!navInfo.prev}
          onClick={() => navInfo.prev && onSelectMatch?.(navInfo.prev)}
          className="si-icon-action w-[24px] h-[24px]"
          aria-label="Rencontre précédente"
        >
          <ChevronLeft size={12} aria-hidden="true" />
        </button>
        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)] tabular-nums px-0.5">
          {navInfo.position > 0 ? `${navInfo.position}/${navInfo.total}` : '—'}
        </span>
        <button
          type="button"
          disabled={!navInfo.next}
          onClick={() => navInfo.next && onSelectMatch?.(navInfo.next)}
          className="si-icon-action w-[24px] h-[24px]"
          aria-label="Rencontre suivante"
        >
          <ChevronRight size={12} aria-hidden="true" />
        </button>
      </div>
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--pi-filter-active-bd)] bg-[var(--pi-filter-active-bg)] text-[var(--pi-filter-active-text)] whitespace-nowrap">
        {activePerspectiveMeta?.shortLabel || perspective}
      </span>
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] whitespace-nowrap">
        {activeFamily} · {activeScope === 'ALL' ? 'Tous' : activeScope}
      </span>
      <span className="hidden xl:inline font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 whitespace-nowrap" title="goals_l3_auc_regulator_applicable=false">
        Goals ≠ Stats
      </span>
      <button
        type="button"
        onClick={() => onOpenInvestigation?.()}
        className="si-icon-action"
        title="Ouvrir Match Investigation"
        aria-label="Match Investigation"
      >
        <FileSearch size={12} aria-hidden="true" />
      </button>
    </>
  );

  return (
    <div className="flex flex-col gap-2" data-testid="si-space-diagnostics" data-perspective={perspective}>
      {/* 1. Adaptive Sticky Match Control Strip + Internal Perspectives (PI Parity) */}
      <SiAdaptiveToolbar
        stickyDockTop={stickyDockTop}
        dockMode={dockMode}
        onChangeDockMode={onChangeDockMode}
        compactControlled={toolbarCompact}
        onChangeCompact={setToolbarCompact}
        compactSummary={diagCompactSummary}
        activeFilterCount={activeScope !== 'ALL' ? 1 : 0}
        testId="si-diagnostics-toolbar"
        ariaLabel="Contrôles de Unified Model Diagnostics"
      >
        <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <LightMatchIdentity
              matchup={selectedLedgerRow.fixture}
              matchId={selectedLedgerRow.matchId}
              league={selectedLedgerRow.league}
              kickoffUtc={null}
              size="sm"
            />
            {formatLocalKickoffCompact(selectedLedgerRow.kickoffUtc) && (
              <span
                className="font-mono text-[10px] text-[var(--pi-text-muted)] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] tabular-nums whitespace-nowrap"
                title={formatKickoffTooltip(selectedLedgerRow.kickoffUtc)}
                data-testid="si-diag-kickoff"
              >
                {formatLocalKickoffCompact(selectedLedgerRow.kickoffUtc)}
              </span>
            )}
            <PiAnalyticalBadge tone="strong">
              goals_l3_auc_regulator_applicable=false
            </PiAnalyticalBadge>
            <SiDocInfoButton docId="goals_vs_stats_isolation" onOpenGuide={onOpenGuide} align="left" />
            <PiAnalyticalBadge tone={capMeta.tone} title={capMeta.description}>
              {capMeta.shortLabel}
            </PiAnalyticalBadge>
            {ss3gMatch.kill_switch_active && <PiWarningBadge>KILL-SWITCH ACTIF</PiWarningBadge>}
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!navInfo.prev}
              onClick={() => navInfo.prev && onSelectMatch?.(navInfo.prev)}
              className="si-icon-action"
              aria-label="Rencontre précédente"
            >
              <ChevronLeft size={13} aria-hidden="true" />
            </button>
            <span className="font-mono text-[10px] text-[var(--pi-text-muted)] px-1 tabular-nums">
              {navInfo.position > 0 ? `${navInfo.position}/${navInfo.total}` : '—'}
            </span>
            <button
              type="button"
              disabled={!navInfo.next}
              onClick={() => navInfo.next && onSelectMatch?.(navInfo.next)}
              className="si-icon-action"
              aria-label="Rencontre suivante"
            >
              <ChevronRight size={13} aria-hidden="true" />
            </button>
            <PiSecondaryButton
              onClick={() => onOpenInvestigation?.()}
              className="si-control-h px-2 text-[10px] ml-1"
              title="Basculer vers Match Investigation en conservant la rencontre et les sélections"
            >
              <FileSearch size={11} />
              <span>Investigation</span>
            </PiSecondaryButton>
          </div>
        </div>

        {/* Perspectives + Persistent Family & Scope Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--pi-border-subtle)] text-[10.5px]">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Perspectives Model Diagnostics">
            {DIAGNOSTIC_PERSPECTIVES.map(p => (
              <PiFilterChip
                key={p.id}
                selected={perspective === p.id}
                onClick={() => setPerspective(p.id)}
              >
                {p.shortLabel}
              </PiFilterChip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1" role="group" aria-label="Famille diagnostique">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Famille :
              </span>
              {SS3G_FAMILIES.map(f => (
                <PiFilterChip
                  key={f}
                  selected={activeFamily === f}
                  onClick={() => updateFilter('family', f)}
                >
                  {f}
                </PiFilterChip>
              ))}
            </div>

            <span className="text-[var(--pi-border-strong)]">|</span>

            <div className="flex items-center gap-1" role="group" aria-label="Scope diagnostique">
              {['ALL', 'HOME', 'AWAY', 'GLOBAL'].map(sc => (
                <PiFilterChip
                  key={sc}
                  selected={activeScope === sc}
                  onClick={() => updateFilter('scope', sc)}
                >
                  {sc === 'ALL' ? 'Tous' : sc}
                </PiFilterChip>
              ))}
            </div>
          </div>
        </div>
        </div>
      </SiAdaptiveToolbar>

      {/* ==================== PERSPECTIVE 1: OVERVIEW ==================== */}
      {perspective === 'overview' && (
        <div className="flex flex-col gap-2" data-testid="si-diag-overview">
          {/* Permanent Epistemic Isolation Strip */}
          <PiSurfacePanel domain="diag" className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2">
              <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
              <span className="font-semibold text-[var(--pi-text-primary)]">
                {nativeBridge.isolationNote || 'V9 Goals L3 AUC regulator never acts on statistical markets.'}
              </span>
            </div>
            <span className="font-mono text-[10px] text-[var(--pi-text-muted)]">
              {ss3gMatch.statistical_model_diagnostic?.schema_version} · {ss3gMatch.statistical_model_diagnostic?.classification} · decision_effect=NONE
            </span>
          </PiSurfacePanel>

          {/* 4-Family Executive Transformation Matrix */}
          <PiDomainCard domain="diag" title="Synthèse des transformations moteur — 4 familles statistiques">
            <div className="p-2 si-table-scroll">
              <table className="si-compact-table" data-testid="si-diag-overview-matrix">
                <thead>
                  <tr>
                    <th>Famille</th>
                    <th>MD-1 HOME (Brut → λ B1)</th>
                    <th>MD-1 AWAY (Brut → λ B1)</th>
                    <th>Shrink B1</th>
                    <th>Σ B1 → Total Publié</th>
                    <th>Producteur Total</th>
                    <th>MD-2 / Correction Prob.</th>
                    <th>H2H Natif</th>
                  </tr>
                </thead>
                <tbody>
                  {SS3G_FAMILIES.map(f => {
                    const m1 = md1ByFamily[f];
                    const m2 = md2ByFamily[f];
                    const hS = m1.home.summary;
                    const aS = m1.away.summary;
                    return (
                      <tr
                        key={f}
                        data-selected={activeFamily === f ? 'true' : 'false'}
                        onClick={() => updateFilter('family', f)}
                        className="cursor-pointer"
                      >
                        <td className="font-bold text-[var(--pi-text-primary)]">{f}</td>
                        <td className="font-mono text-[10px] tabular-nums whitespace-nowrap">
                          {formatMetricNum(hS?.rawVenueMean, 2)} → <strong style={{ color: 'var(--si-team-home)' }}>{formatMetricNum(hS?.lambdaPublished, 2)}</strong>
                          {hS?.saturationCapHit && <span className="ml-1 si-badge si-badge-diagnostic">Cap</span>}
                        </td>
                        <td className="font-mono text-[10px] tabular-nums whitespace-nowrap">
                          {formatMetricNum(aS?.rawVenueMean, 2)} → <strong style={{ color: 'var(--si-team-away)' }}>{formatMetricNum(aS?.lambdaPublished, 2)}</strong>
                          {aS?.saturationCapHit && <span className="ml-1 si-badge si-badge-diagnostic">Cap</span>}
                        </td>
                        <td className="font-mono text-[10px]">
                          {hS?.zShrinkPolicy?.applied ? (
                            <span className="si-badge si-badge-native">×{hS.zShrinkPolicy.shrink}</span>
                          ) : (
                            <span className="si-badge si-badge-historical">Non appliqué</span>
                          )}
                        </td>
                        <td className="font-mono text-[10px] tabular-nums whitespace-nowrap">
                          {formatMetricNum(m2.reconciliation?.teamB1Sum, 2)} → <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(m2.reconciliation?.publishedTotal, 2)}</strong>
                        </td>
                        <td>
                          <span
                            className={`si-badge ${
                              m2.effectiveProducer === 'FE001_PUBLISHED'
                                ? 'si-badge-published'
                                : m2.effectiveProducer === 'V9_FALLBACK'
                                  ? 'si-badge-diagnostic'
                                  : 'si-badge-native'
                            }`}
                          >
                            {m2.effectiveProducer}
                          </span>
                        </td>
                        <td className="font-mono text-[9.5px] whitespace-nowrap">
                          <div className="flex flex-wrap gap-1">
                            {m2.md2Cancellation?.isSubstantiveCancellation && (
                              <span className="si-badge si-badge-contradiction">
                                MD-2 {(m2.md2Cancellation.cancellationRate * 100).toFixed(0)}%
                              </span>
                            )}
                            {m2.probabilityCorrection?.shotsShrinkAppliedOnV9B1 && (
                              <span className="si-badge si-badge-diagnostic">
                                Shrink P(O) {fmtPct(m2.probabilityCorrection.rawPoissonProbOver)}→{fmtPct(m2.probabilityCorrection.probAfterShrink)}
                              </span>
                            )}
                            {!m2.md2Cancellation?.isSubstantiveCancellation && !m2.probabilityCorrection?.shotsShrinkAppliedOnV9B1 && (
                              <span className="text-[var(--pi-text-muted)]">—</span>
                            )}
                          </div>
                        </td>
                        <td className="font-mono text-[10px]">
                          {m2.h2hDiagnostic.operationalStatus === 'NOT_PRODUCED' ? (
                            <span className="si-badge si-badge-derivation">Non produit</span>
                          ) : (
                            <span>{m2.h2hDiagnostic.favoredSide} ({fmtPct(m2.h2hDiagnostic.homeProbabilityNative)} H)</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </PiDomainCard>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
            {/* Bullet Chart across all 4 families */}
            <PiDomainCard domain="diag" title="Bullet Chart — λ Natif B1 face aux ancres et références historiques">
              <div className="p-2">
                <BulletChart rows={allBulletRows} testId="si-overview-bullet" />
              </div>
            </PiDomainCard>

            {/* Signal Gate Audit & Slice 1 -> Slice 2A Executive Summary */}
            <PiDomainCard
              domain="audit"
              title="Signal Gate Audit & Continuité Slice 1 → Slice 2A"
              headerRight={
                <div className="flex items-center gap-1.5">
                  <SiDocInfoButton docId="signal_gate_audit" onOpenGuide={onOpenGuide} />
                  <PiSecondaryButton onClick={() => setPerspective('native_mechanisms')} className="px-2 py-0.5 text-[10px]">
                    Détail complet
                  </PiSecondaryButton>
                </div>
              }
            >
              <div className="p-2.5 flex flex-col gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <span className="si-badge si-badge-native">L2: {signalGateAudit.enrichedCounts.L2}</span>
                  <span className="si-badge si-badge-historical">L1: {signalGateAudit.enrichedCounts.L1}</span>
                  <span className="si-badge si-badge-derivation">L3: {signalGateAudit.enrichedCounts.L3}</span>
                  <span className="si-badge si-badge-contradiction">Near Miss: {signalGateAudit.enrichedCounts.NEAR_MISS}</span>
                  <span className="si-badge si-badge-contextual">Legacy: {signalGateAudit.enrichedCounts.LEGACY_ENRICHED}</span>
                  <span className="si-badge si-badge-published">Stat: {signalGateAudit.enrichedCounts.STATISTICAL_CANDIDATE}</span>
                  <span className="si-badge si-badge-diagnostic">Cross: {signalGateAudit.enrichedCounts.CROSS_FAMILY_CANDIDATE}</span>
                </div>
                {signalGateAudit.continuity && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                    <div className="p-2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Retenus S1→S2A</div>
                      <div className="text-sm font-bold text-[var(--pi-text-primary)]">{signalGateAudit.continuity.retainedMd3.length}</div>
                    </div>
                    <div className="p-2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Nouveaux S2A MD-3</div>
                      <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">+{signalGateAudit.continuity.newMd3.length}</div>
                    </div>
                    <div className="p-2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Retirés S1</div>
                      <div className="text-sm font-bold text-[var(--pi-text-primary)]">-{signalGateAudit.continuity.retiredFromS1.length}</div>
                    </div>
                    <div className="p-2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Baseline S1</div>
                      <div className="text-[10px] font-bold text-[var(--pi-text-secondary)] truncate" title={signalGateAudit.continuity.baselineCheckpoint}>
                        {signalGateAudit.continuity.baselineCheckpoint.slice(0, 10)}
                      </div>
                    </div>
                  </div>
                )}
                <p className="text-[10px] text-[var(--pi-text-muted)]">
                  Aucun signal L3 qualifié au checkpoint de référence ; aucune règle de graduation modifiée côté client.
                </p>
              </div>
            </PiDomainCard>
          </div>
        </div>
      )}

      {/* ==================== PERSPECTIVE 2: COMPRESSION (MD-1 & MD-3..7) ==================== */}
      {perspective === 'compression' && (() => {
        const md1Vals = [
          ...(md1.home.intensitySteps || []).map(s => s?.value),
          ...(md1.away.intensitySteps || []).map(s => s?.value),
          md1.home.summary?.leagueMeanAnchor,
          md1.away.summary?.leagueMeanAnchor,
          md1.home.summary?.lambdaPublished,
          md1.away.summary?.lambdaPublished
        ].filter(isFiniteNum);
        const md1SharedYMax = md1Vals.length > 0 ? Math.max(1, Math.max(...md1Vals) * 1.18) : null;
        return (
        <div className="flex flex-col gap-2" data-testid="si-diag-compression">
          {/* Simultaneous HOME & AWAY Intensity Waterfalls (Synchronized Y scale) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {[
              { side: 'HOME', team: homeTeamName, data: md1.home },
              { side: 'AWAY', team: awayTeamName, data: md1.away }
            ].map(panel => (
              <PiDomainCard
                key={panel.side}
                domain="diag"
                title={`MD-1 Waterfall Intensités — ${panel.side} · ${panel.team} (${md1.label})`}
                headerRight={
                  <div className="flex items-center gap-1">
                    {panel.data.summary?.saturationCapHit && (
                      <span className="si-badge si-badge-diagnostic">Saturation cap ±{panel.data.summary.zShrinkPolicy?.cap ?? 2}</span>
                    )}
                    {panel.data.summary?.fallbackToMeanApplied && (
                      <span className="si-badge si-badge-contradiction">Repli moyenne</span>
                    )}
                    <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]" title="Échelle verticale synchronisée entre HOME et AWAY">
                      {md1.unit} · éch. sync.
                    </span>
                  </div>
                }
              >
                <div className="p-2.5 flex flex-col gap-2">
                  <WaterfallChart
                    steps={panel.data.intensitySteps}
                    unit={md1.unit}
                    referenceAnchor={panel.data.summary?.leagueMeanAnchor}
                    referenceLabel="Ancre ligue Team B1"
                    referenceTooltip={`Ancre ligue Team B1 (league_mean_anchor) pour ${md1.label} ${panel.side} : ${formatMetricNum(panel.data.summary?.leagueMeanAnchor, 3)} ${md1.unit}. Référence statistique de standardisation, non une alerte.`}
                    comparisonValue={panel.data.summary?.lambdaPublished}
                    comparisonLabel="λ B1"
                    yDomainMax={md1SharedYMax}
                    side={panel.side}
                    testId={`si-md1-waterfall-${panel.side.toLowerCase()}`}
                  />
                  <div className="text-[9.5px] text-[var(--pi-text-muted)] leading-snug">
                    <strong>Garde-fou contrefactuel :</strong> les barres pointillées (σ-floor, Clip, Shrink) sont des intensités diagnostiques contrefactuelles et NON des prédictions natives consommées. Une saturation au cap n’est ni un plafond physique ni une preuve d’erreur prédictive.
                  </div>
                </div>
              </PiDomainCard>
            ))}
          </div>

          {/* Separate Z-Score Transformation Track (σ units, strictly isolated from intensity counts!) */}
          <ZScoreTransformTrack
            homeZSteps={md1.home.zSteps}
            awayZSteps={md1.away.zSteps}
            cap={md1.home.summary?.zShrinkPolicy?.cap ?? 2.0}
            homeLabel={homeTeamName}
            awayLabel={awayTeamName}
          />

          {/* Dumbbell (Before/After Compression) + Bullet Chart vs References */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
            <PiDomainCard domain="diag" title={`Amplitude de compression (Brut → λ Natif B1) — ${md1.label}`}>
              <div className="p-2">
                <DumbbellChart
                  rows={md1.compressionDumbbellRows}
                  leftLegend="Moyenne brute"
                  rightLegend="λ Natif B1"
                  testId="si-md1-dumbbell"
                />
              </div>
            </PiDomainCard>
            <PiDomainCard domain="diag" title={`Bullet Chart face aux références — ${md1.label}`}>
              <div className="p-2">
                <BulletChart rows={md1.bulletRows} testId="si-md1-bullet" />
              </div>
            </PiDomainCard>
          </div>

          {/* Simultaneous HOME | Paramètre MD-1 | AWAY Audit Table with Highlight Strip + Collapsible Technical Details */}
          <PiDomainCard
            domain="diag"
            title={`Audit paramétrique MD-1 — ${md1.label}`}
            headerRight={<SiDocInfoButton docId="md1_compression" onOpenGuide={onOpenGuide} />}
          >
            <div className="p-2.5 flex flex-col gap-2.5">
              {/* Highlight Strip: Active Transformations, Fallbacks, Saturations & Retention */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2" data-testid="si-md1-highlights">
                {[
                  { side: 'HOME', team: homeTeamName, color: 'var(--si-team-home)', s: md1.home.summary },
                  { side: 'AWAY', team: awayTeamName, color: 'var(--si-team-away)', s: md1.away.summary }
                ].map(p => (
                  <div
                    key={p.side}
                    className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] px-2.5 py-2 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold" style={{ color: p.color }}>
                        {p.side} · {p.team}
                      </span>
                      <span
                        className="font-mono tabular-nums text-[10.5px] font-semibold text-[var(--pi-text-primary)]"
                        title={`deviation_retention_status=${p.s?.deviationRetentionStatus || 'N/D'}`}
                      >
                        Rétention :{' '}
                        {p.s?.deviationRetentionStatus === 'CALCULATED' && isFiniteNum(p.s?.deviationRetentionRatio)
                          ? `${(p.s.deviationRetentionRatio * 100).toFixed(1)}%`
                          : p.s?.deviationRetentionStatus || 'N/D'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--pi-text-secondary)]" title={p.s?.compressionRegime || ''}>
                      {formatCompressionRegimeLabel(p.s?.compressionRegime)}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`si-badge ${p.s?.sigmaFloorBinding ? 'si-badge-diagnostic' : 'si-badge-historical'}`}
                        title={`sigma_floor_binding=${String(Boolean(p.s?.sigmaFloorBinding))}`}
                      >
                        {p.s?.sigmaFloorBinding ? 'Sigma floor actif' : 'Écart-type brut'}
                      </span>
                      <span
                        className={`si-badge ${p.s?.saturationCapHit ? 'si-badge-diagnostic' : 'si-badge-historical'}`}
                        title={`saturation_cap_hit=${String(Boolean(p.s?.saturationCapHit))}`}
                      >
                        {p.s?.saturationCapHit ? `Cap ±${p.s?.zShrinkPolicy?.cap ?? 2} atteint` : 'Hors saturation'}
                      </span>
                      <span
                        className={`si-badge ${p.s?.zShrinkPolicy?.applied ? 'si-badge-native' : 'si-badge-historical'}`}
                        title={`z_shrink_policy.applied=${String(Boolean(p.s?.zShrinkPolicy?.applied))}`}
                      >
                        {p.s?.zShrinkPolicy?.applied ? `Shrink ×${p.s.zShrinkPolicy.shrink}` : 'Sans shrink'}
                      </span>
                      {p.s?.fallbackToMeanApplied && (
                        <span
                          className="si-badge si-badge-contradiction"
                          title="fallback_to_mean_applied=true"
                        >
                          Repli vers moyenne ligue
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="si-table-scroll">
                <table className="si-compact-table" data-testid="si-md1-audit-table">
                  <thead>
                    <tr>
                      <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName} (HOME)</th>
                      <th className="text-center">Paramètre MD-1</th>
                      <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName} (AWAY)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        label: 'Production brute / utilisée (matchs)',
                        h: `${formatMetricNum(md1.home.summary?.rawVenueMean, 3)} / ${formatMetricNum(md1.home.summary?.usedSourceMean, 3)} (${md1.home.summary?.rawVenueMatchesPlayed ?? '?'}m)`,
                        a: `${formatMetricNum(md1.away.summary?.rawVenueMean, 3)} / ${formatMetricNum(md1.away.summary?.usedSourceMean, 3)} (${md1.away.summary?.rawVenueMatchesPlayed ?? '?'}m)`,
                        title: 'Moyenne brute sur le lieu de match vs valeur effectivement consommée par la standardisation.'
                      },
                      {
                        label: `Ancre ligue · Écart-type brut / floor (${md1.unit})`,
                        h: `${formatMetricNum(md1.home.summary?.leagueMeanAnchor, 3)} · ${formatMetricNum(md1.home.summary?.leagueStdAnchorRaw, 3)} / ${formatMetricNum(md1.home.summary?.leagueSigmaFloor, 3)} (${md1.home.summary?.sigmaFloorBinding ? 'floor actif' : 'brut'})`,
                        a: `${formatMetricNum(md1.away.summary?.leagueMeanAnchor, 3)} · ${formatMetricNum(md1.away.summary?.leagueStdAnchorRaw, 3)} / ${formatMetricNum(md1.away.summary?.leagueSigmaFloor, 3)} (${md1.away.summary?.sigmaFloorBinding ? 'floor actif' : 'brut'})`,
                        title: 'Moyenne ligue, dispersion brute et plancher de dispersion (sigma floor) dans l’unité native.'
                      },
                      {
                        label: 'Politique de shrinkage B1',
                        h: md1.home.summary?.zShrinkPolicy?.applied ? `Appliqué (cap ±${md1.home.summary.zShrinkPolicy.cap}, ×${md1.home.summary.zShrinkPolicy.shrink})` : 'Non appliqué',
                        a: md1.away.summary?.zShrinkPolicy?.applied ? `Appliqué (cap ±${md1.away.summary.zShrinkPolicy.cap}, ×${md1.away.summary.zShrinkPolicy.shrink})` : 'Non appliqué',
                        title: 'Politique z_shrink_policy du moteur B1 (non appliquée sur THROWS).'
                      },
                      {
                        label: 'λ Natif B1 publié',
                        h: `${formatMetricNum(md1.home.summary?.lambdaPublished, 2)} ${md1.unit}`,
                        a: `${formatMetricNum(md1.away.summary?.lambdaPublished, 2)} ${md1.unit}`,
                        title: 'Intensité native effectivement publiée par le moteur V9 B1.'
                      }
                    ].map(row => (
                      <tr key={row.label} title={row.title}>
                        <td className="text-right font-mono tabular-nums text-[10.5px]">{row.h}</td>
                        <td className="text-center text-[10.5px] font-medium text-[var(--pi-text-secondary)]">{row.label}</td>
                        <td className="text-left font-mono tabular-nums text-[10.5px]">{row.a}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Secondary technical metadata moved to expandable details */}
              <details
                className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] px-2.5 py-1.5 text-[10px]"
                data-testid="si-md1-technical-details"
              >
                <summary className="cursor-pointer font-semibold text-[var(--pi-text-secondary)] select-none">
                  Détails techniques &amp; écarts de réconciliation numérique (ΔZ / Δλ)
                </summary>
                <div className="mt-1.5 grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                  <div>
                    <strong style={{ color: 'var(--si-team-home)' }}>HOME :</strong> ΔZ={formatMetricNum(md1.home.summary?.zReconciliationDelta, 6)} · Δλ={formatMetricNum(md1.home.summary?.lambdaReconciliationDelta, 6)} · fallback={String(Boolean(md1.home.summary?.fallbackToMeanApplied))} · regime={md1.home.summary?.compressionRegime || 'N/D'}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--si-team-away)' }}>AWAY :</strong> ΔZ={formatMetricNum(md1.away.summary?.zReconciliationDelta, 6)} · Δλ={formatMetricNum(md1.away.summary?.lambdaReconciliationDelta, 6)} · fallback={String(Boolean(md1.away.summary?.fallbackToMeanApplied))} · regime={md1.away.summary?.compressionRegime || 'N/D'}
                  </div>
                </div>
              </details>
            </div>
          </PiDomainCard>

          {/* MD-3 to MD-7 Comparative Matrices & Explicit-Scale Charts */}
          {md3To7 && (
            <PiDomainCard domain="diag" title="Diagnostics complémentaires MD-3 à MD-7 (matrices comparatives HOME / AWAY & échelles explicites)">
              <div className="p-2.5 flex flex-col gap-2.5 text-[10.5px]" data-testid="si-md3-md7-grid">
                {/* MD-3 — Volume-Carried SOT (Matrix + Dumbbell B1 vs Coupled) */}
                <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[11.5px] text-[var(--pi-text-primary)]">{md3To7.md3.code} — {md3To7.md3.title}</span>
                      <span className="si-badge si-badge-derivation" title={md3To7.md3.status}>Extension exploratoire</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {md3To7.md3.home.regime && (
                        <span className="si-badge si-badge-contextual" title={`HOME sot_regime: ${md3To7.md3.home.regime}`}>
                          H : {formatMd3SotRegimeLabel(md3To7.md3.home.regime)}
                        </span>
                      )}
                      {md3To7.md3.away.regime && (
                        <span className="si-badge si-badge-contextual" title={`AWAY sot_regime: ${md3To7.md3.away.regime}`}>
                          A : {formatMd3SotRegimeLabel(md3To7.md3.away.regime)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.85fr)] gap-2.5 items-start">
                    <div className="overflow-x-auto">
                      <table className="si-compact-table" data-testid="si-md3-matrix">
                        <thead>
                          <tr>
                            <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                            <th>Dimension MD-3 (Volumes vs Précision vs Estimateurs)</th>
                            <th className="text-center">Δ (H−A)</th>
                            <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <ComparativeDiagRow
                            label="Production SOT directe"
                            unit="sot/m"
                            homeValue={md3To7.md3.home.ownDirectSot}
                            awayValue={md3To7.md3.away.ownDirectSot}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={2}
                          />
                          <ComparativeDiagRow
                            label="SOT directs concédés par l’adversaire"
                            unit="sot/m"
                            homeValue={md3To7.md3.home.adverseDirectConcededSot}
                            awayValue={md3To7.md3.away.adverseDirectConcededSot}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={2}
                          />
                          <ComparativeDiagRow
                            label="Précision C0 (tirs cadrés / tirs)"
                            unit="%"
                            homeValue={md3To7.md3.home.c0Precision}
                            awayValue={md3To7.md3.away.c0Precision}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                            isRatioPct
                          />
                          <ComparativeDiagRow
                            label="Précision C1 (conditionnelle)"
                            unit="%"
                            homeValue={md3To7.md3.home.c1Precision}
                            awayValue={md3To7.md3.away.c1Precision}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                            isRatioPct
                          />
                          <ComparativeDiagRow
                            label="Estimateur couplé MD-3"
                            unit="sot/m"
                            homeValue={md3To7.md3.home.coupledExpectedSot}
                            awayValue={md3To7.md3.away.coupledExpectedSot}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={2}
                          />
                          <ComparativeDiagRow
                            label="λ Natif B1 (SOT)"
                            unit="sot/m"
                            homeValue={md1ByFamily?.SOT?.home.summary?.lambdaPublished}
                            awayValue={md1ByFamily?.SOT?.away.summary?.lambdaPublished}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={2}
                          />
                          <ComparativeDiagRow
                            label="Divergence Couplé − λ B1"
                            unit="sot/m"
                            homeValue={md3To7.md3.home.coupledMinusB1}
                            awayValue={md3To7.md3.away.coupledMinusB1}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={2}
                          />
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="text-[10px] font-semibold text-[var(--pi-text-secondary)]">
                        Divergence λ Natif B1 → Estimateur Couplé MD-3 (sot/match)
                      </div>
                      <DumbbellChart
                        rows={md3DumbbellRows}
                        leftLegend="λ Natif B1"
                        rightLegend="Couplé MD-3"
                        testId="si-md3-dumbbell"
                      />
                    </div>
                  </div>
                  <div className="text-[9.5px] text-[var(--pi-text-muted)]">{md3To7.md3.guard}</div>
                </div>

                {/* MD-4 & MD-6 side-by-side */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                  {/* MD-4 — Deflection & Box Siege */}
                  <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11px] text-[var(--pi-text-primary)]">{md3To7.md4.code} — {md3To7.md4.title}</span>
                      <span className="si-badge si-badge-historical" title={md3To7.md4.status}>Descriptif</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="si-compact-table" data-testid="si-md4-matrix">
                        <thead>
                          <tr>
                            <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                            <th>Métrique structurelle</th>
                            <th className="text-center">Δ (H−A)</th>
                            <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <ComparativeDiagRow
                            label="Précision des centres"
                            unit="%"
                            deltaUnit="pp"
                            homeValue={md3To7.md4.operands.homeCrossAccPct}
                            awayValue={md3To7.md4.operands.awayCrossAccPct}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Touches dans la surface adverse"
                            unit="/m"
                            homeValue={md3To7.md4.operands.homeTouchesOppBox}
                            awayValue={md3To7.md4.operands.awayTouchesOppBox}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Part territoriale"
                            unit="%"
                            homeValue={md3To7.md4.operands.homeTerritorialShare}
                            awayValue={md3To7.md4.operands.awayTerritorialShare}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                            isRatioPct
                          />
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--pi-text-secondary)]">
                      <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]" title="corner_control_ratio (actif H2H uniquement)">
                        Ratio contrôle corners : <strong className="font-mono tabular-nums">{formatMetricNum(md3To7.md4.operands.cornerControlRatio, 3)}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]" title="crossing_threat_gap (unused_in_v9_calculations)">
                        Écart menace centres : <strong className="font-mono tabular-nums">{formatSignedDelta(md3To7.md4.operands.crossingThreatGap, 3)}</strong> <span className="text-[var(--pi-text-muted)]">(inutilisé V9)</span>
                      </span>
                    </div>
                    <div className="text-[9.5px] text-[var(--pi-text-muted)]">{md3To7.md4.guard}</div>
                  </div>

                  {/* MD-6 — Lateral Disruption */}
                  <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11px] text-[var(--pi-text-primary)]">{md3To7.md6.code} — {md3To7.md6.title}</span>
                      <span className="si-badge si-badge-historical" title={md3To7.md6.status}>Descriptif</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="si-compact-table" data-testid="si-md6-matrix">
                        <thead>
                          <tr>
                            <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                            <th>Opérande perturbation latérale</th>
                            <th className="text-center">Δ (H−A)</th>
                            <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <ComparativeDiagRow
                            label="Dégagements"
                            unit="/m"
                            homeValue={md3To7.md6.operands.homeClearances}
                            awayValue={md3To7.md6.operands.awayClearances}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Interceptions"
                            unit="/m"
                            homeValue={md3To7.md6.operands.homeInterceptions}
                            awayValue={md3To7.md6.operands.awayInterceptions}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Tacles"
                            unit="/m"
                            homeValue={md3To7.md6.operands.homeTackles}
                            awayValue={md3To7.md6.operands.awayTackles}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Passes longues réussies"
                            unit="/m"
                            homeValue={md3To7.md6.operands.homeLongBallsAcc}
                            awayValue={md3To7.md6.operands.awayLongBallsAcc}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Touches — Position Walsh"
                            unit="touches/m"
                            homeValue={md3To7.md6.operands.homeThrowsWalsh}
                            awayValue={md3To7.md6.operands.awayThrowsWalsh}
                            orientation={METRIC_ORIENTATIONS.CONTEXT_DEPENDENT}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Touches — Dispersion MAD"
                            unit="touches/m"
                            homeValue={md3To7.md6.operands.homeThrowsMad}
                            awayValue={md3To7.md6.operands.awayThrowsMad}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                          />
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--pi-text-secondary)]">
                      <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]" title="pressure_relief_gap">
                        Écart relance sous pression : <strong className="font-mono tabular-nums">{formatSignedDelta(md3To7.md6.operands.pressureReliefGap, 3)}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]" title="tackle_aggressivity_gap">
                        Écart agressivité tacles : <strong className="font-mono tabular-nums">{formatSignedDelta(md3To7.md6.operands.tackleAggressivityGap, 3)}</strong>
                      </span>
                    </div>
                    <div className="text-[9.5px] text-[var(--pi-text-muted)]">{md3To7.md6.guard}</div>
                  </div>
                </div>

                {/* MD-5 — Box Penetration (STRICT separation: Proportions % vs Absolute Volumes /match) */}
                <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11px] text-[var(--pi-text-primary)]">{md3To7.md5.code} — {md3To7.md5.title}</span>
                    <span className="si-badge si-badge-contextual" title={md3To7.md5.status}>Proportions &amp; Volumes séparés</span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    <div className="overflow-x-auto">
                      <div className="text-[10px] font-semibold text-[var(--pi-text-secondary)] mb-1">
                        Proportions (% des tirs L5 — écart en points de pourcentage)
                      </div>
                      <table className="si-compact-table" data-testid="si-md5-proportions-matrix">
                        <thead>
                          <tr>
                            <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                            <th>Proportion (%)</th>
                            <th className="text-center">Δ (pp)</th>
                            <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <ComparativeDiagRow
                            label="Part des tirs dans la surface (In-Box)"
                            homeValue={md3To7.md5.home?.ratios?.box_shot_share_l5}
                            awayValue={md3To7.md5.away?.ratios?.box_shot_share_l5}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                            isRatioPct
                          />
                          <ComparativeDiagRow
                            label="Part des tirs hors surface (Out-Box)"
                            homeValue={md3To7.md5.home?.ratios?.outside_box_shot_share_l5}
                            awayValue={md3To7.md5.away?.ratios?.outside_box_shot_share_l5}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                            isRatioPct
                          />
                        </tbody>
                      </table>
                    </div>

                    <div className="overflow-x-auto">
                      <div className="text-[10px] font-semibold text-[var(--pi-text-secondary)] mb-1">
                        Volumes absolus L5 WMA (/match — échelle distincte des proportions)
                      </div>
                      <table className="si-compact-table" data-testid="si-md5-volumes-matrix">
                        <thead>
                          <tr>
                            <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                            <th>Volume L5 WMA</th>
                            <th className="text-center">Δ (H−A)</th>
                            <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <ComparativeDiagRow
                            label="Tirs dans la surface"
                            unit="tirs/m"
                            homeValue={md3To7.md5.home?.absolute_volumes_wma_league?.shots_inside_box_for}
                            awayValue={md3To7.md5.away?.absolute_volumes_wma_league?.shots_inside_box_for}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Tirs hors surface"
                            unit="tirs/m"
                            homeValue={md3To7.md5.home?.absolute_volumes_wma_league?.shots_outside_box_for}
                            awayValue={md3To7.md5.away?.absolute_volumes_wma_league?.shots_outside_box_for}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Touches surface adverse"
                            unit="touches/m"
                            homeValue={md3To7.md5.home?.absolute_volumes_wma_league?.touches_opp_box_for}
                            awayValue={md3To7.md5.away?.absolute_volumes_wma_league?.touches_opp_box_for}
                            orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                            colorMode={colorMode}
                            digits={1}
                          />
                          <ComparativeDiagRow
                            label="Touches par tir In-Box"
                            unit="ratio"
                            homeValue={md3To7.md5.home?.ratios?.box_touches_per_shot_l5}
                            awayValue={md3To7.md5.away?.ratios?.box_touches_per_shot_l5}
                            orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                            colorMode={colorMode}
                            digits={2}
                          />
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="text-[9.5px] text-[var(--pi-text-muted)]">{md3To7.md5.guard}</div>
                </div>

                {/* MD-7 — Multi-Horizon (Dumbbell Season Venue -> L5 WMA) + Separate Elo & Schedule Context */}
                <div className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[11px] text-[var(--pi-text-primary)]">{md3To7.md7.code} — {md3To7.md7.title}</span>
                    <span className="si-badge si-badge-contradiction">
                      Horizons &amp; lieux distincts : Saison Venue vs L5 mixte ligue
                    </span>
                  </div>
                  <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.85fr)] gap-2.5 items-start">
                    <div className="flex flex-col gap-1">
                      <div className="text-[10px] font-semibold text-[var(--pi-text-secondary)]">
                        Trajectoire Saison Venue → Forme récente L5 WMA (échelles séparées par famille)
                      </div>
                      <DumbbellChart
                        rows={md7DumbbellRows}
                        leftLegend="Saison Venue"
                        rightLegend="L5 WMA (mixte)"
                        testId="si-md7-dumbbell"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-semibold text-[var(--pi-text-secondary)]">
                        Contexte Elo &amp; difficulté des adversaires L5 (séparé des volumes)
                      </div>
                      <div className="overflow-x-auto">
                        <table className="si-compact-table" data-testid="si-md7-schedule-matrix">
                          <thead>
                            <tr>
                              <th className="text-right" style={{ color: 'var(--si-team-home)' }}>{homeTeamName}</th>
                              <th>Contexte calendrier</th>
                              <th className="text-center">Δ (H−A)</th>
                              <th className="text-left" style={{ color: 'var(--si-team-away)' }}>{awayTeamName}</th>
                            </tr>
                          </thead>
                          <tbody>
                            <ComparativeDiagRow
                              label="Elo pré-match"
                              unit="pts"
                              homeValue={md3To7.md7.home.schedule?.elo_pre_match}
                              awayValue={md3To7.md7.away.schedule?.elo_pre_match}
                              orientation={METRIC_ORIENTATIONS.HIGHER_IS_BETTER}
                              colorMode={colorMode}
                              digits={0}
                            />
                            <ComparativeDiagRow
                              label="Elo moyen des adversaires L5"
                              unit="pts"
                              homeValue={md3To7.md7.home.schedule?.opponent_elo_l5_avg}
                              awayValue={md3To7.md7.away.schedule?.opponent_elo_l5_avg}
                              orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                              colorMode={colorMode}
                              digits={0}
                            />
                            <ComparativeDiagRow
                              label="Écart difficulté L5 vs ligue active"
                              unit="pts"
                              homeValue={md3To7.md7.home.schedule?.opp_elo_delta_vs_league_active}
                              awayValue={md3To7.md7.away.schedule?.opp_elo_delta_vs_league_active}
                              orientation={METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY}
                              colorMode={colorMode}
                              digits={1}
                            />
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                  <div className="text-[9.5px] text-[var(--pi-text-muted)]">{md3To7.md7.guard}</div>
                </div>
              </div>
            </PiDomainCard>
          )}
        </div>
        );
      })()}

      {/* ==================== PERSPECTIVE 3: TOTAL & H2H (MD-2 / FE-001) ==================== */}
      {perspective === 'total_h2h' && (
        <div className="flex flex-col gap-2" data-testid="si-diag-total-h2h">
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.95fr)] gap-2">
            {/* Total Reconciliation Waterfall */}
            <PiDomainCard
              domain="diag"
              title={`Réconciliation Numérique Total — ${md2.label} (${md2.effectiveProducer})`}
              headerRight={
                <span className="font-mono text-[10px] text-[var(--pi-text-muted)]">
                  Ligne {formatMetricNum(md2.eventLine, 1)} · P(Over)={fmtPct(md2.publishedProbabilityOver)}
                </span>
              }
            >
              <div className="p-2.5 flex flex-col gap-2">
                <WaterfallChart
                  steps={md2.reconciliationSteps}
                  unit={md2.unit}
                  referenceAnchor={md2.referenceAnchor}
                  referenceLabel="Référence Total publiée"
                  referenceTooltip={`Référence Total publiée (GLOBAL_AND_H2H.reference_anchor) pour ${md2.label} : ${formatMetricNum(md2.referenceAnchor, 3)} ${md2.unit}. Référence statistique, non une alerte.`}
                  comparisonValue={md2.publishedLambda}
                  comparisonLabel={md2.effectiveProducer === 'FE001_PUBLISHED' ? 'Total FE-001' : 'Total publié'}
                  testId="si-md2-waterfall"
                />
                {md2.reconciliation && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                    <div className="p-1.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Floor B1</div>
                      <div>{md2.reconciliation.floorApplied ? `ACTIF (${formatSignedDelta(md2.reconciliation.floorDelta, 3)})` : 'Non (0.000)'}</div>
                    </div>
                    <div className="p-1.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Delta Arrondi V9</div>
                      <div>{formatSignedDelta(md2.reconciliation.roundingDelta, 5)}</div>
                    </div>
                    <div className="p-1.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">FE-001 Subst. Δ</div>
                      <div className="font-bold text-[var(--pi-text-primary)]">{formatSignedDelta(md2.reconciliation.fe001Delta, 4)}</div>
                    </div>
                    <div className="p-1.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                      <div className="text-[9px] text-[var(--pi-text-muted)]">Publié − Σ Team B1</div>
                      <div className="font-bold text-[var(--pi-text-primary)]">{formatSignedDelta(md2.reconciliation.totalMinusTeamSum, 4)}</div>
                    </div>
                  </div>
                )}
              </div>
            </PiDomainCard>

            {/* Right column: Baseline vs Challenger + Structural MD-2 + SHOTS Probability Correction + H2H */}
            <div className="flex flex-col gap-2">
              <PiDomainCard domain="diag" title={`Producteur effectif, Baseline V9 vs Challenger FE-001 (${md2.label})`}>
                <div className="p-2.5 flex flex-col gap-1.5 text-[10.5px] font-mono">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--pi-text-muted)]">Producteur effectif :</span>
                    <span className={`si-badge ${md2.effectiveProducer === 'FE001_PUBLISHED' ? 'si-badge-published' : 'si-badge-native'}`}>
                      {md2.effectiveProducer}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--pi-text-muted)]">Statut FE-001 :</span>
                    <strong>{md2.fe001Trace?.status || 'NONE (V9 B1 natif)'}</strong>
                  </div>
                  {md2.fe001Trace?.reason && (
                    <div className="text-[9.5px] text-[var(--pi-text-muted)]">Raison : {md2.fe001Trace.reason}</div>
                  )}
                  {md2.fe001Trace?.throwsModels && (
                    <div className="pt-1 border-t border-[var(--pi-border-subtle)] text-[10px]">
                      THROWS modèle sélectionné : <strong>{md2.fe001Trace.throwsModels.selected}</strong> (adaptive λ={formatMetricNum(md2.fe001Trace.throwsModels.adaptive?.lambda_total, 2)} vs 50/50 λ={formatMetricNum(md2.fe001Trace.throwsModels.previous_50_50?.lambda_total, 2)})
                    </div>
                  )}
                  {md2.ssrcsConfrontation && (
                    <div className="pt-1 border-t border-[var(--pi-border-subtle)] text-[10px]">
                      Total Contextuel SS-RCS : <strong>{formatMetricNum(md2.ssrcsConfrontation.contextual_total_estimator, 2)}</strong> (écart vs publié : {formatSignedDelta(md2.ssrcsConfrontation.disagreement_vs_published_total, 2)})
                    </div>
                  )}
                </div>
              </PiDomainCard>

              {/* Strictly Separated MD-2 Structural Cancellation */}
              <PiDomainCard
                domain="diag"
                title="Annulation Structurelle MD-2 (distincte de la réconciliation numérique)"
                headerRight={<SiDocInfoButton docId="md2_cancellation" onOpenGuide={onOpenGuide} />}
              >
                <div className="p-2.5 flex flex-col gap-1.5 text-[10.5px]" data-testid="si-md2-cancellation-card">
                  {md2.md2Cancellation ? (
                    <>
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span>Taux d’annulation : <strong>{fmtPct(md2.md2Cancellation.cancellationRate)}</strong></span>
                        <span className={`si-badge ${md2.md2Cancellation.isSubstantiveCancellation ? 'si-badge-contradiction' : 'si-badge-historical'}`}>
                          {md2.md2Cancellation.isSubstantiveCancellation ? 'Annulation substantielle' : 'Non substantielle'}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-[var(--pi-text-secondary)]">
                        Δ signé H={formatSignedDelta(md2.md2Cancellation.signedDeltaHome, 2)} · A={formatSignedDelta(md2.md2Cancellation.signedDeltaAway, 2)} · Somme |Δ|={formatMetricNum(md2.md2Cancellation.absAmplitudeSum, 2)} · Net={formatSignedDelta(md2.md2Cancellation.netGlobalDelta, 2)}
                      </div>
                    </>
                  ) : (
                    <span className="font-mono text-[10px] text-[var(--si-sup-muted)]">MD-2 indisponible.</span>
                  )}
                </div>
              </PiDomainCard>

              {/* SHOTS Constant-Lambda Probability Correction */}
              {md2.probabilityCorrection && (
                <PiDomainCard domain="diag" title="Correction Probabiliste SHOTS à λ Constant">
                  <div className="p-2.5 flex flex-col gap-1 text-[10px] font-mono" data-testid="si-shots-prob-correction">
                    <div className="flex items-center justify-between">
                      <span>Mécanisme : {md2.probabilityCorrection.mechanism}</span>
                      <span className={`si-badge ${md2.probabilityCorrection.shotsShrinkAppliedOnV9B1 ? 'si-badge-diagnostic' : 'si-badge-historical'}`}>
                        {md2.probabilityCorrection.shotsShrinkAppliedOnV9B1 ? 'Shrink appliqué sur V9 B1' : 'Non déclenché'}
                      </span>
                    </div>
                    <div>
                      Poisson brut P(Over) : <strong>{fmtPct(md2.probabilityCorrection.rawPoissonProbOver)}</strong> → Après shrink : <strong>{fmtPct(md2.probabilityCorrection.probAfterShrink)}</strong> (ratio λ/seuil={formatMetricNum(md2.probabilityCorrection.lambdaThresholdRatio, 3)})
                    </div>
                    <div className="text-[var(--pi-text-muted)]">
                      Effectif sur l’étape publiée : <strong>{md2.probabilityCorrection.effectiveOnPublishedStage ? 'OUI (V9_B1/FALLBACK publié)' : 'NON (remplacé par FE-001)'}</strong>
                    </div>
                  </div>
                </PiDomainCard>
              )}

              {/* H2H Diagnostic (explicit NOT_PRODUCED for THROWS) */}
              <PiDomainCard domain="diag" title={`Diagnostic H2H — ${md2.label}`}>
                <div className="p-2.5 flex flex-col gap-1 text-[10px] font-mono" data-testid="si-h2h-diagnostic-card">
                  <div className="flex items-center justify-between">
                    <span>Statut : <strong>{md2.h2hDiagnostic.operationalStatus}</strong> ({md2.h2hDiagnostic.producer})</span>
                    {md2.h2hDiagnostic.operationalStatus === 'NOT_PRODUCED' ? (
                      <span className="si-badge si-badge-derivation">Non produit</span>
                    ) : (
                      <span className="si-badge si-badge-native">
                        {md2.h2hDiagnostic.favoredSide} · P(H)={fmtPct(md2.h2hDiagnostic.homeProbabilityNative)} · z={formatSignedDelta(md2.h2hDiagnostic.logitZ, 3)}
                      </span>
                    )}
                  </div>
                  <div className="text-[9.5px] text-[var(--pi-text-muted)]">{md2.h2hDiagnostic.tiesGuard}</div>
                </div>
              </PiDomainCard>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PERSPECTIVE 4: PROBABILITIES ==================== */}
      {perspective === 'probabilities' && probData && (
        <div className="flex flex-col gap-2" data-testid="si-diag-probabilities">
          <PiDomainCard
            domain="diag"
            title={`Probability Comparison sur lignes absolues identiques — ${probData.label}`}
            headerRight={
              <div className="flex items-center gap-1" role="group" aria-label="Bascule Over Under">
                <PiFilterChip selected={probSideMode === 'OVER'} onClick={() => setProbSideMode('OVER')}>
                  OVER
                </PiFilterChip>
                <PiFilterChip selected={probSideMode === 'UNDER'} onClick={() => setProbSideMode('UNDER')}>
                  UNDER
                </PiFilterChip>
              </div>
            }
          >
            <div className="p-2.5 grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.85fr)] gap-3 items-start">
              <ProbabilityCurveChart
                data={probData}
                homeLabel={homeTeamName}
                awayLabel={awayTeamName}
              />

              {/* Exact Line-by-Line Table */}
              <div className="si-table-scroll rounded border border-[var(--pi-border-subtle)]">
                <table className="si-compact-table" data-testid="si-prob-lines-table">
                  <thead>
                    <tr>
                      <th>Ligne ({probSideMode})</th>
                      <th className="text-right" style={{ color: 'var(--si-team-home)' }}>HOME</th>
                      <th>Source H</th>
                      <th className="text-right" style={{ color: 'var(--si-team-away)' }}>AWAY</th>
                      <th>Source A</th>
                    </tr>
                  </thead>
                  <tbody>
                    {probData.points.map(pt => (
                      <tr key={pt.lineKey}>
                        <td className="font-mono font-bold text-[var(--pi-text-primary)]">
                          {probSideMode === 'OVER' ? `>${pt.lineKey}` : `<${pt.lineKey}`}
                        </td>
                        <td className="text-right font-mono tabular-nums font-bold">{fmtPct(pt.homeProb)}</td>
                        <td>
                          <span
                            className={`si-badge ${
                              pt.homeSource === 'NATIVE_PUBLISHED_TEAM_B1'
                                ? 'si-badge-native'
                                : pt.homeSource === 'UNAVAILABLE'
                                  ? 'si-badge-historical'
                                  : 'si-badge-derivation'
                            }`}
                            title={pt.homeSource}
                          >
                            {pt.homeSource === 'NATIVE_PUBLISHED_TEAM_B1'
                              ? 'Natif B1'
                              : pt.homeSource === 'UNAVAILABLE'
                                ? 'Indisp.'
                                : 'Dérivé'}
                          </span>
                        </td>
                        <td className="text-right font-mono tabular-nums font-bold">{fmtPct(pt.awayProb)}</td>
                        <td>
                          <span
                            className={`si-badge ${
                              pt.awaySource === 'NATIVE_PUBLISHED_TEAM_B1'
                                ? 'si-badge-native'
                                : pt.awaySource === 'UNAVAILABLE'
                                  ? 'si-badge-historical'
                                  : 'si-badge-derivation'
                            }`}
                            title={pt.awaySource}
                          >
                            {pt.awaySource === 'NATIVE_PUBLISHED_TEAM_B1'
                              ? 'Natif B1'
                              : pt.awaySource === 'UNAVAILABLE'
                                ? 'Indisp.'
                                : 'Dérivé'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </PiDomainCard>

          {/* Distinct Perspective: Conditional Expressions Relative to Each Team's λ */}
          {conditionalRel?.available && (
            <PiDomainCard domain="pi" title={`Perspective distincte — Expressions conditionnelles relatives au λ propre (${activeFamily})`}>
              <div className="p-2.5 grid grid-cols-1 lg:grid-cols-2 gap-2 text-[10.5px]">
                {[
                  { side: 'HOME', label: homeTeamName, color: 'var(--si-team-home)', lambda: probData.homeLambda, data: conditionalRel.sides.HOME },
                  { side: 'AWAY', label: awayTeamName, color: 'var(--si-team-away)', lambda: probData.awayLambda, data: conditionalRel.sides.AWAY }
                ].map(p => (
                  <div key={p.side} className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2">
                    <div className="flex items-center justify-between mb-1.5 font-mono text-[10px]">
                      <span className="font-bold" style={{ color: p.color }}>{p.side} · {p.label}</span>
                      <span>λ B1 = <strong>{formatMetricNum(p.lambda, 2)}</strong></span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                      {(p.data?.rungs || []).map(r => (
                        <span
                          key={r.id}
                          title={`${r.label} (${r.probabilitySource})`}
                          className={`si-badge ${r.isNativePublished ? 'si-badge-native' : 'si-badge-derivation'}`}
                        >
                          {r.eventDefinition}: O {fmtPct(r.probabilityOver)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </PiDomainCard>
          )}
        </div>
      )}

      {/* ==================== PERSPECTIVE 5: NATIVE MECHANISMS & GATE AUDIT ==================== */}
      {perspective === 'native_mechanisms' && nativeBridge && (
        <div className="flex flex-col gap-2" data-testid="si-diag-native-mechanisms">
          {/* Scope & Activation Matrix (7 states, strict Goals vs Stats isolation) */}
          <PiDomainCard domain="diag" title="Matrice de périmètre & activation — Pont Core V9 ↔ SS-3G (Goals vs Stats)">
            <div className="p-2 overflow-x-auto">
              <table className="si-compact-table" data-testid="si-native-scope-matrix">
                <thead>
                  <tr>
                    <th>Mécanisme / Diagnostic</th>
                    <th>Source autoritaire</th>
                    <th>Périmètre Goals (L3/L4)</th>
                    <th>Périmètre Marchés Stats</th>
                    <th>Détail / Valeur effective</th>
                  </tr>
                </thead>
                <tbody>
                  {nativeBridge.scopeMatrix.map(row => (
                    <tr key={row.id}>
                      <td className="font-semibold text-[var(--pi-text-primary)]">{row.label}</td>
                      <td className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">{row.source}</td>
                      <td>{renderScopeBadge(row.goalsStatus)}</td>
                      <td>{renderScopeBadge(row.statsStatus)}</td>
                      <td className="font-mono text-[10px] text-[var(--pi-text-secondary)]">{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PiDomainCard>

          {/* 14 Native Mechanisms Inventory — Human-Readable Analytical Labels & Strict Activation Distinction */}
          <PiDomainCard
            domain="diag"
            title={`Inventaire des mécanismes natifs V9 (${nativeBridge.mechanisms.length} mécanismes · marché actif : ${activeFamily})`}
            headerRight={
              <span className="text-[10px] text-[var(--pi-text-muted)]">
                Présence d’une feature ≠ activation mécanique effective · codes sources au survol
              </span>
            }
          >
            <div className="p-2 si-table-scroll">
              <table className="si-compact-table" data-testid="si-native-mechanisms-table">
                <thead>
                  <tr>
                    <th>Mécanisme</th>
                    <th>Rôle effectif dans V9</th>
                    <th>Marché {activeFamily} (Applicabilité &amp; Activation)</th>
                    <th>Utilité analytique potentielle</th>
                    <th>Hypothèse scientifique (non validée)</th>
                  </tr>
                </thead>
                <tbody>
                  {nativeBridge.mechanisms.map(m => {
                    const meta = getNativeMechanismMeta(m.id, m.mechanicalRole);
                    const marketStatus = resolveMechanismMarketStatus(m, activeFamily, cornersFe001Active);
                    const unusedList = Array.isArray(m.v9EffectiveValue?.unused_in_v9_calculations)
                      ? m.v9EffectiveValue.unused_in_v9_calculations
                      : [];
                    const h2hActive = Array.isArray(m.v9EffectiveValue?.h2h_active_features)
                      ? m.v9EffectiveValue.h2h_active_features
                      : [];
                    return (
                      <tr
                        key={m.id}
                        data-mechanism-id={m.id}
                        data-mechanical-role={m.mechanicalRole}
                        title={`Code source : ${m.id} | Rôle V9 : ${m.mechanicalRole} | Dépendances : ${m.dependencies.join(', ') || 'aucune'}`}
                      >
                        <td className="font-semibold text-[10.5px] text-[var(--pi-text-primary)] whitespace-nowrap">
                          {meta.label}
                        </td>
                        <td className="text-[10.5px] text-[var(--pi-text-secondary)]" title={`Code V9 : ${m.mechanicalRole}`}>
                          {meta.v9RoleLabel}
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="flex flex-col gap-0.5 items-start">
                            {renderScopeBadge(marketStatus.state, marketStatus.note)}
                            <span className="text-[9.5px] text-[var(--pi-text-muted)] whitespace-normal max-w-[210px]">
                              {marketStatus.note}
                            </span>
                          </div>
                        </td>
                        <td className="text-[10px] text-[var(--pi-text-secondary)]">
                          <div>{meta.analyticalUtility}</div>
                          {(h2hActive.length > 0 || unusedList.length > 0) && (
                            <div className="mt-0.5 text-[9.5px] text-[var(--pi-text-muted)]">
                              {h2hActive.length > 0 && (
                                <span title={`h2h_active_features: ${h2hActive.join(', ')}`}>
                                  Actifs H2H ({h2hActive.length})
                                </span>
                              )}
                              {h2hActive.length > 0 && unusedList.length > 0 && <span> · </span>}
                              {unusedList.length > 0 && (
                                <span title={`unused_in_v9_calculations: ${unusedList.join(', ')}`}>
                                  Features latentes inutilisées V9 ({unusedList.length})
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="text-[10px] text-[var(--pi-text-muted)]">
                          <div className="flex flex-col gap-0.5 items-start">
                            <span className="si-badge si-badge-derivation">Hypothèse non validée</span>
                            <span>{m.hypothesis || '—'}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </PiDomainCard>

          {/* Signal Gate Audit Table — Readable Analytical Descriptions & Explicit [0, 1] Empirical Rank Bar */}
          <PiDomainCard
            domain="audit"
            title="Signal Gate Audit — Critères, rangs empiriques [0, 1] et graduation (L0–L3)"
            headerRight={
              <span className="text-[10px] text-[var(--pi-text-muted)]">
                Échelle [0, 1] : rang empirique observé (non une probabilité prédictive) · codes sources au survol
              </span>
            }
          >
            <div className="p-2 si-table-scroll">
              <table className="si-compact-table" data-testid="si-signal-gate-table">
                <thead>
                  <tr>
                    <th>Famille</th>
                    <th>Scope</th>
                    <th>Graduation</th>
                    <th>Mécanisme observé</th>
                    <th>Rang empirique [0, 1]</th>
                    <th>Slice 1</th>
                    <th>Explication analytique</th>
                  </tr>
                </thead>
                <tbody>
                  {signalGateAudit.gateRows
                    .filter(r => activeScope === 'ALL' || r.scope === activeScope)
                    .map(r => {
                      const gradMeta = getSignalGateGraduationMeta(r.graduationLevel);
                      const mechLabel = formatSignalGateMechanismLabel(r.mechanismTag);
                      const reasonLabel = formatSignalGateReason(r.rationale);
                      return (
                        <tr
                          key={r.id}
                          data-graduation-level={r.graduationLevel}
                          data-mechanism-tag={r.mechanismTag}
                        >
                          <td className="font-bold text-[var(--pi-text-primary)]">{r.family}</td>
                          <td className="text-[10px] font-medium text-[var(--pi-text-secondary)]">{r.scope}</td>
                          <td className="whitespace-nowrap">
                            <span
                              className={`si-badge ${gradMeta.badgeClass}`}
                              title={`${r.graduationLevel} — ${gradMeta.description}`}
                            >
                              {gradMeta.shortLabel}
                            </span>
                          </td>
                          <td className="text-[10.5px] text-[var(--pi-text-primary)]" title={`Code source : ${r.mechanismTag}`}>
                            {mechLabel}
                          </td>
                          <td className="whitespace-nowrap">
                            <EmpiricalRankBar rank={r.rank} rankKind={r.rankKind} />
                          </td>
                          <td className="text-[10px] text-[var(--pi-text-secondary)]">
                            {r.slice1Active === null ? '—' : r.slice1Active ? 'Actif' : 'Non'}
                          </td>
                          <td className="text-[10px] text-[var(--pi-text-muted)]" title={`Source : ${r.rationale}`}>
                            {reasonLabel}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </PiDomainCard>
        </div>
      )}
    </div>
  );
}
