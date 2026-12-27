import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  GitCompare,
  Loader2,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';
import { SS3G_FAMILIES } from '../../utils/statisticalIntelligenceLoader';
import {
  buildInterMatchComparison,
  COMPARISON_COMPATIBILITY,
  COMPARISON_COMPATIBILITY_META
} from '../../utils/statisticalIntelligenceComparison';
import {
  COMPARATIVE_COLOR_MODES,
  SCANNER_METRIC_KINDS
} from '../../utils/statisticalIntelligenceMetricRegistry';
import {
  formatContextStatusLabel,
  formatKickoffTooltip,
  formatLocalKickoffCompact,
  formatMetricNum,
  formatSignedDelta,
  getCaptureCategoryMeta,
  getJusticeColorClass,
  getMomentumColorClass,
  getNativeMechanismMeta,
  RADAR_MODE_META
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiFilterChip,
  PiSecondaryButton,
  PiSurfacePanel,
  PiWarningBadge
} from '../predictionIntelligence/piPrimitives';
import { ComparativeRadarChart } from './charts/ComparativeRadarChart';
import { GroupedBarChart } from './charts/GroupedBarChart';
import { DumbbellChart } from './charts/DumbbellChart';
import { ComparativeHeatmap } from './charts/ComparativeHeatmap';
import { ProbabilityCurveChart } from './charts/ProbabilityCurveChart';
import { SiDocInfoButton } from './SiDocumentationPanel';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

function MatchSlotHeaderCard({
  tag,
  tagClass,
  slot,
  loading = false,
  error = null,
  onClear = null,
  seriesV9Status = 'IDLE',
  onLoadSeriesV9 = null
}) {
  const capMeta = getCaptureCategoryMeta(slot?.captureCategory);
  const kickoff = formatLocalKickoffCompact(slot?.kickoffUtc);
  const kickoffTip = formatKickoffTooltip(slot?.kickoffUtc);

  return (
    <div
      data-testid={`si-compare-slot-${tag.toLowerCase()}`}
      className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={tagClass}>Rencontre {tag}</span>
          {slot?.league && (
            <span className="inline-flex items-center gap-1 text-[10px] text-[var(--pi-text-muted)] truncate">
              <LeagueLogo league={slot.league} size="w-3.5 h-3.5" className="shrink-0" />
              <span className="truncate font-semibold text-[var(--pi-text-secondary)]">
                {getLeagueDisplayName(slot.league)}
              </span>
            </span>
          )}
          {kickoff && (
            <span className="font-mono text-[9.5px] text-[var(--pi-text-dim)] tabular-nums shrink-0" title={kickoffTip}>
              {kickoff}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {slot?.loaded && onLoadSeriesV9 && seriesV9Status !== 'AVAILABLE' && (
            <button
              type="button"
              onClick={onLoadSeriesV9}
              disabled={seriesV9Status === 'LOADING'}
              className="si-icon-action px-1.5 text-[9.5px]"
              title={`Charger Series↔V9 à la demande pour la Rencontre ${tag} (strictement isolé)`}
              data-testid={`si-compare-load-seriesv9-${tag.toLowerCase()}`}
            >
              {seriesV9Status === 'LOADING' ? <Loader2 size={10} className="animate-spin" /> : <Download size={10} />}
              <span>Series↔V9</span>
            </button>
          )}
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="si-icon-action"
              title={`Retirer la Rencontre ${tag}`}
              aria-label={`Retirer la Rencontre ${tag}`}
              data-testid={`si-compare-remove-${tag.toLowerCase()}`}
            >
              <Trash2 size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {!slot?.present ? (
        <div className="text-[11px] text-[var(--pi-text-muted)] py-1">
          Aucune rencontre sélectionnée pour le créneau {tag}.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: 'var(--si-team-home)' }}>
              <TeamLogo teamName={slot.homeTeam} league={slot.league} size="w-[18px] h-[18px]" />
              <span>{slot.homeTeam}</span>
              <span className="text-[9px] font-mono opacity-80">(H)</span>
            </span>
            <span className="text-[var(--pi-text-dim)] text-[10px]">vs</span>
            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: 'var(--si-team-away)' }}>
              <TeamLogo teamName={slot.awayTeam} league={slot.league} size="w-[18px] h-[18px]" />
              <span>{slot.awayTeam}</span>
              <span className="text-[9px] font-mono opacity-80">(A)</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-mono">
            <PiAnalyticalBadge tone={slot.loaded ? 'strong' : 'conditional'}>
              SS-3G : {loading ? 'Chargement…' : slot.sources.ss3g}
            </PiAnalyticalBadge>
            <PiAnalyticalBadge tone={slot.sources.coreV9 === 'AVAILABLE' ? 'strong' : 'insufficient'}>
              Core 1:1 : {slot.joinStatus}
            </PiAnalyticalBadge>
            <PiAnalyticalBadge tone={capMeta.tone} title={capMeta.description}>
              {capMeta.shortLabel}
            </PiAnalyticalBadge>
            <span className="px-1.5 py-px rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-muted)]">
              Series↔V9 : {seriesV9Status}
            </span>
          </div>
          {error && (
            <div className="text-[10px] text-rose-500 flex items-center gap-1">
              <AlertTriangle size={11} />
              <span>Erreur source {tag} : {error} (Rencontre {tag === 'A' ? 'B' : 'A'} non altérée)</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * J6-B — Comparative Research Workspace (Match A vs Match B) inside Match Investigation.
 * Zero 4th top-level tab. Zero composite score. Reuses existing SVG charts and pure J2-J5 projections.
 */
export function SiResearchComparisonView({
  ledgerRowA = null,
  detailedJoinA = null,
  ledgerRowB = null,
  detailedJoinB = null,
  loadingLeaguePath = '',
  leagueErrors = {},
  allLedgerRows = [],
  metricKind = 'contextual_estimator',
  colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
  radarMode = 'statistical_strength',
  onChangeRadarMode,
  focusedFamily = 'SHOTS',
  onChangeFocusedFamily,
  seriesV9StateA = null,
  seriesV9StateB = null,
  onLoadSeriesV9A = null,
  onLoadSeriesV9B = null,
  onSelectCompareMatchB,
  onSwapMatches,
  onRemoveMatchB,
  onExitComparison,
  onOpenGuide
}) {
  const [probSideMode, setProbSideMode] = useState('OVER');
  const [matchPickerQuery, setMatchPickerQuery] = useState('');
  const [subView, setSubView] = useState('matrix'); // 'matrix' | 'charts' | 'diagnostics' | 'mechanisms'

  const activeFamily = SS3G_FAMILIES.includes(focusedFamily) ? focusedFamily : 'SHOTS';

  const comparison = useMemo(
    () =>
      buildInterMatchComparison({
        ledgerRowA,
        detailedJoinA,
        ledgerRowB,
        detailedJoinB,
        seriesV9StateA,
        seriesV9StateB,
        metricKind,
        colorMode,
        radarMode,
        focusedFamily: activeFamily,
        probSideMode
      }),
    [
      ledgerRowA,
      detailedJoinA,
      ledgerRowB,
      detailedJoinB,
      seriesV9StateA,
      seriesV9StateB,
      metricKind,
      colorMode,
      radarMode,
      activeFamily,
      probSideMode
    ]
  );

  const pickerCandidates = useMemo(() => {
    const q = matchPickerQuery.trim().toLowerCase();
    return (allLedgerRows || []).filter(r => {
      if (r.matchId === ledgerRowA?.matchId) return false;
      if (!q) return true;
      return r.fixture.toLowerCase().includes(q) || r.league.toLowerCase().includes(q);
    });
  }, [allLedgerRows, ledgerRowA?.matchId, matchPickerQuery]);

  const compatMeta =
    COMPARISON_COMPATIBILITY_META[comparison.overallCompatibility] ||
    COMPARISON_COMPATIBILITY_META[COMPARISON_COMPATIBILITY.NOT_COMPARABLE];

  const isLoadingA = Boolean(ledgerRowA?.leaguePath && loadingLeaguePath === ledgerRowA.leaguePath && !detailedJoinA?.ss3gMatch);
  const isLoadingB = Boolean(ledgerRowB?.leaguePath && loadingLeaguePath === ledgerRowB.leaguePath && !detailedJoinB?.ss3gMatch);
  const errorA = ledgerRowA?.leaguePath ? leagueErrors[ledgerRowA.leaguePath] || null : null;
  const errorB = ledgerRowB?.leaguePath ? leagueErrors[ledgerRowB.leaguePath] || null : null;

  return (
    <div className="flex flex-col gap-2" data-testid="si-research-comparison-view">
      {/* Control & Scientific Compatibility Header */}
      <PiSurfacePanel className="p-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <GitCompare size={15} className="text-[var(--pi-tab-active)] shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold text-[var(--pi-text-primary)]">
              Comparative Research Workspace — Confrontation Rencontre A vs Rencontre B
            </span>
            <span className={`si-badge ${compatMeta.badgeClass}`} title={compatMeta.description} data-testid="si-compare-compat-badge">
              {compatMeta.shortLabel}
            </span>
            <SiDocInfoButton docId="inter_match_comparison" onOpenGuide={onOpenGuide} />
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0">
            <PiSecondaryButton
              onClick={() => onSwapMatches?.()}
              disabled={!ledgerRowA || !ledgerRowB}
              className="si-control-h px-2 text-[10px]"
              title="Permuter Rencontre A et Rencontre B"
              data-testid="si-compare-swap-btn"
            >
              <ArrowLeftRight size={11} aria-hidden="true" />
              <span>Permuter A/B</span>
            </PiSecondaryButton>
            {ledgerRowB && (
              <PiSecondaryButton
                onClick={() => onRemoveMatchB?.()}
                className="si-control-h px-2 text-[10px]"
                title="Retirer la Rencontre B"
                data-testid="si-compare-clear-b-btn"
              >
                <Trash2 size={11} aria-hidden="true" />
                <span>Retirer B</span>
              </PiSecondaryButton>
            )}
            <PiSecondaryButton
              onClick={() => onExitComparison?.()}
              className="si-control-h px-2 text-[10px]"
              title="Quitter la comparaison et revenir au profil de la Rencontre A"
              data-testid="si-compare-exit-btn"
            >
              <X size={11} aria-hidden="true" />
              <span>Quitter</span>
            </PiSecondaryButton>
          </div>
        </div>

        {/* Non-ranking scientific guard + warnings */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--pi-text-muted)] border-t border-[var(--pi-border-subtle)] pt-1.5">
          <span>
            Confrontation strictement descriptive des configurations statistiques (<strong>aucun score composite</strong>, aucun classement automatique de pari). Identités HOME cobalt / AWAY violet préservées sur chaque rencontre.
          </span>
          <PiWarningBadge>ANALYTICAL_SHADOW · 0 SCORE COMPOSITE</PiWarningBadge>
        </div>

        {comparison.warnings.length > 0 && (
          <div className="flex flex-col gap-1" data-testid="si-compare-warnings">
            {comparison.warnings.map((w, idx) => (
              <div
                key={idx}
                className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10.5px] text-amber-800 dark:text-amber-200 flex items-center gap-1.5"
              >
                <ShieldAlert size={12} className="shrink-0" aria-hidden="true" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Side-by-side Match A & Match B Identity Cards + Explicit Match B Picker */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
          <MatchSlotHeaderCard
            tag="A"
            tagClass="si-match-tag-a"
            slot={comparison.matchA}
            loading={isLoadingA}
            error={errorA}
            seriesV9Status={comparison.evidence.seriesV9.statusA}
            onLoadSeriesV9={onLoadSeriesV9A}
          />
          <div className="flex flex-col gap-1.5">
            <MatchSlotHeaderCard
              tag="B"
              tagClass="si-match-tag-b"
              slot={comparison.matchB}
              loading={isLoadingB}
              error={errorB}
              onClear={ledgerRowB ? onRemoveMatchB : null}
              seriesV9Status={comparison.evidence.seriesV9.statusB}
              onLoadSeriesV9={onLoadSeriesV9B}
            />
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <input
                type="text"
                value={matchPickerQuery}
                onChange={e => setMatchPickerQuery(e.target.value)}
                placeholder="Filtrer rencontre B…"
                aria-label="Filtrer la liste des rencontres pour B"
                className="si-filter-select w-40"
              />
              <select
                aria-label="Sélectionner ou remplacer la rencontre comparative B"
                data-testid="si-compare-select-b"
                value={ledgerRowB?.matchId || ''}
                onChange={e => {
                  const chosen = allLedgerRows.find(r => r.matchId === e.target.value);
                  if (chosen) onSelectCompareMatchB?.(chosen);
                }}
                className="si-filter-select flex-1 min-w-[200px]"
              >
                <option value="">
                  {ledgerRowB ? 'Remplacer la Rencontre B…' : 'Choisir une Rencontre B (chargement à la demande)…'}
                </option>
                {pickerCandidates.map(r => (
                  <option key={r.matchId} value={r.matchId}>
                    {r.fixture} · {getLeagueDisplayName(r.league)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Sub-view Switcher inside Comparison */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--pi-border-subtle)]">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Vues de comparaison A vs B">
            {[
              { id: 'matrix', label: 'Matrice 4 Familles & Contexte' },
              { id: 'charts', label: 'Visualisations (Radar · Bars · Dumbbell · Proba)' },
              { id: 'diagnostics', label: 'Diagnostics MD-1..MD-7 & Line Depth' },
              { id: 'mechanisms', label: 'Mécanismes (14) · Signaux · Series↔V9' }
            ].map(tab => (
              <PiFilterChip
                key={tab.id}
                selected={subView === tab.id}
                onClick={() => setSubView(tab.id)}
                data-testid={`si-compare-subview-${tab.id}`}
              >
                {tab.label}
              </PiFilterChip>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {SS3G_FAMILIES.map(f => (
              <PiFilterChip
                key={f}
                selected={activeFamily === f}
                onClick={() => onChangeFocusedFamily?.(f)}
              >
                {f}
              </PiFilterChip>
            ))}
          </div>
        </div>
      </PiSurfacePanel>

      {/* If Match B not yet chosen */}
      {!ledgerRowB ? (
        <PiSurfacePanel className="p-4 text-xs text-[var(--pi-text-muted)] text-center">
          Sélectionnez une <strong>Rencontre B</strong> ci-dessus (ou cliquez sur « Comp. » depuis le Statistical Scanner ou le rail gauche). La ligue de la Rencontre B sera chargée uniquement sur votre action explicite, sans modifier les filtres du Scanner ni altérer la Rencontre A.
        </PiSurfacePanel>
      ) : (
        <>
          {/* SUBVIEW 1: SYNTHETIC 4-FAMILY & CONTEXT MATRIX */}
          {subView === 'matrix' && (
            <div className="flex flex-col gap-2">
              <PiDomainCard
                domain="pi"
                title={`Matrice Comparative 4 Familles — ${SCANNER_METRIC_KINDS.find(k => k.id === metricKind)?.label || metricKind}`}
                headerRight={
                  <span className={`si-badge ${compatMeta.badgeClass}`}>
                    {comparison.sameLeague ? 'Même ligue · Réf. commune' : 'Inter-ligues · Réf. natives affichées'}
                  </span>
                }
              >
                <div className="si-table-scroll">
                  <table className="si-compact-table" data-testid="si-compare-family-matrix">
                    <thead>
                      <tr>
                        <th>Famille &amp; Unité</th>
                        <th>Compatibilité</th>
                        <th>Rencontre A (H / A · Réf.)</th>
                        <th>Asym. A</th>
                        <th>Rencontre B (H / A · Réf.)</th>
                        <th>Asym. B</th>
                        <th>Global A vs B (Δ brut)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SS3G_FAMILIES.map(fam => {
                        const cell = comparison.familyMatrix[fam].active;
                        const pA = cell.pairA;
                        const pB = cell.pairB;
                        const cMeta =
                          COMPARISON_COMPATIBILITY_META[cell.ratioCompatibility.compatibility] ||
                          COMPARISON_COMPATIBILITY_META[COMPARISON_COMPATIBILITY.NOT_COMPARABLE];
                        return (
                          <tr key={fam}>
                            <td className="font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
                              {fam}
                              <span className="block text-[9px] font-mono font-normal text-[var(--pi-text-muted)]">
                                {cell.meta?.unit || '—'} · {cell.meta?.horizon || ''}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`si-badge ${cMeta.badgeClass}`}
                                title={cell.ratioCompatibility.reason}
                              >
                                {cMeta.shortLabel}
                              </span>
                            </td>
                            <td className="font-mono tabular-nums whitespace-nowrap">
                              {pA?.available ? (
                                <>
                                  <span style={{ color: 'var(--si-team-home)' }} className="font-bold">{formatMetricNum(pA.homeValue, 2)}</span>
                                  {' / '}
                                  <span style={{ color: 'var(--si-team-away)' }} className="font-bold">{formatMetricNum(pA.awayValue, 2)}</span>
                                  <span className="text-[9.5px] text-[var(--pi-text-dim)] ml-1.5">
                                    (réf {formatMetricNum(pA.homeRef, 1)})
                                  </span>
                                </>
                              ) : 'N/D'}
                            </td>
                            <td className="font-mono tabular-nums">
                              {isFiniteNum(pA?.relativeAsymmetry)
                                ? `${(Math.abs(pA.relativeAsymmetry) * 100).toFixed(1)}%`
                                : 'N/D'}
                            </td>
                            <td className="font-mono tabular-nums whitespace-nowrap">
                              {pB?.available ? (
                                <>
                                  <span style={{ color: 'var(--si-team-home)' }} className="font-bold">{formatMetricNum(pB.homeValue, 2)}</span>
                                  {' / '}
                                  <span style={{ color: 'var(--si-team-away)' }} className="font-bold">{formatMetricNum(pB.awayValue, 2)}</span>
                                  <span className="text-[9.5px] text-[var(--pi-text-dim)] ml-1.5">
                                    (réf {formatMetricNum(pB.homeRef, 1)})
                                  </span>
                                </>
                              ) : 'N/D'}
                            </td>
                            <td className="font-mono tabular-nums">
                              {isFiniteNum(pB?.relativeAsymmetry)
                                ? `${(Math.abs(pB.relativeAsymmetry) * 100).toFixed(1)}%`
                                : 'N/D'}
                            </td>
                            <td className="font-mono tabular-nums whitespace-nowrap">
                              <span className="text-[var(--pi-text-primary)]">{formatMetricNum(pA?.globalValue, 1)}</span>
                              {' vs '}
                              <span className="text-[var(--pi-text-primary)]">{formatMetricNum(pB?.globalValue, 1)}</span>
                              {isFiniteNum(cell.globalDiff) && (
                                <span className="ml-1.5 text-[9.5px] text-[var(--pi-text-muted)]">
                                  (Δ {formatSignedDelta(cell.globalDiff, 1)})
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </PiDomainCard>

              {/* Side-by-side Comparative Heatmaps + 4-estimator breakdown for active family */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                <PiDomainCard domain="pi" title="Comparative Heatmap — Rencontre A vs Rencontre B">
                  <div className="p-2.5 flex flex-col gap-2">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="si-match-tag-a">A</span>
                        <span className="font-semibold text-[var(--pi-text-primary)] truncate">{comparison.matchA.fixture}</span>
                      </div>
                      {comparison.matchA.scannerRow ? (
                        <ComparativeHeatmap
                          row={comparison.matchA.scannerRow}
                          colorMode={colorMode}
                          focusedFamily={activeFamily}
                          onSelectFamily={f => onChangeFocusedFamily?.(f)}
                        />
                      ) : (
                        <div className="text-[10.5px] text-[var(--pi-text-muted)]">Source SS-3G A indisponible.</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 pt-1.5 border-t border-[var(--pi-border-subtle)]">
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="si-match-tag-b">B</span>
                        <span className="font-semibold text-[var(--pi-text-primary)] truncate">{comparison.matchB.fixture}</span>
                      </div>
                      {comparison.matchB.scannerRow ? (
                        <ComparativeHeatmap
                          row={comparison.matchB.scannerRow}
                          colorMode={colorMode}
                          focusedFamily={activeFamily}
                          onSelectFamily={f => onChangeFocusedFamily?.(f)}
                        />
                      ) : (
                        <div className="text-[10.5px] text-[var(--pi-text-muted)]">Source SS-3G B en cours de chargement ou indisponible.</div>
                      )}
                    </div>
                  </div>
                </PiDomainCard>

                {/* Context Intelligence (Justice x Momentum) + Cross-Family & Signals Summary */}
                <PiDomainCard domain="pi" title="Contexte (Justice × Momentum) & Signatures Cross-Family">
                  <div className="p-2.5 flex flex-col gap-2 text-[11px]">
                    {[
                      { tag: 'A', tagClass: 'si-match-tag-a', slot: comparison.matchA, ctx: comparison.context.a, sig: comparison.evidence.signals.a, cross: comparison.evidence.crossFamily.a },
                      { tag: 'B', tagClass: 'si-match-tag-b', slot: comparison.matchB, ctx: comparison.context.b, sig: comparison.evidence.signals.b, cross: comparison.evidence.crossFamily.b }
                    ].map(item => (
                      <div key={item.tag} className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--pi-text-primary)]">
                            <span className={item.tagClass}>{item.tag}</span>
                            <span className="truncate">{item.slot.fixture}</span>
                          </span>
                          <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                            L2: {item.slot.scannerRow?.l2Count ?? '—'} · L1: {item.slot.scannerRow?.l1Count ?? '—'} · Flags: {item.slot.scannerRow?.activeLegacyFlags?.length ?? '—'}
                          </span>
                        </div>
                        {item.ctx ? (
                          <div className="grid grid-cols-2 gap-2 text-[10px]">
                            <div>
                              <span className="font-mono font-bold mr-1" style={{ color: 'var(--si-team-home)' }}>H</span>
                              <span className={getJusticeColorClass(item.ctx.home.rawJustice, item.ctx.home.isFallbackZeroJustice)}>
                                {formatContextStatusLabel(item.ctx.home.rawJustice)}
                              </span>
                              {' · '}
                              <span className={getMomentumColorClass(item.ctx.home.rawMomentum, item.ctx.home.isFallbackZeroMomentum)}>
                                {formatContextStatusLabel(item.ctx.home.rawMomentum)}
                              </span>
                              {(item.ctx.home.isFallbackZeroJustice || item.ctx.home.isFallbackZeroMomentum) && (
                                <span className="ml-1 px-1 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-[8px]">FB-0</span>
                              )}
                            </div>
                            <div>
                              <span className="font-mono font-bold mr-1" style={{ color: 'var(--si-team-away)' }}>A</span>
                              <span className={getJusticeColorClass(item.ctx.away.rawJustice, item.ctx.away.isFallbackZeroJustice)}>
                                {formatContextStatusLabel(item.ctx.away.rawJustice)}
                              </span>
                              {' · '}
                              <span className={getMomentumColorClass(item.ctx.away.rawMomentum, item.ctx.away.isFallbackZeroMomentum)}>
                                {formatContextStatusLabel(item.ctx.away.rawMomentum)}
                              </span>
                              {(item.ctx.away.isFallbackZeroJustice || item.ctx.away.isFallbackZeroMomentum) && (
                                <span className="ml-1 px-1 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-[8px]">FB-0</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] text-[var(--pi-text-muted)]">Contexte indisponible.</div>
                        )}
                        {item.cross?.available && (
                          <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-mono pt-0.5">
                            <span className="si-badge si-badge-historical">
                              Signaux enrichis : {item.sig?.signals?.length ?? 0}
                            </span>
                            {item.slot.scannerRow?.coexistingRegimes?.slice(0, 2).map(reg => (
                              <span key={reg} className="si-badge si-badge-native">{reg}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </PiDomainCard>
              </div>
            </div>
          )}

          {/* SUBVIEW 2: VISUALIZATIONS (Comparative Radar, Grouped Bar, Dumbbell, Probability Curve) */}
          {subView === 'charts' && (
            <div className="flex flex-col gap-2">
              <PiDomainCard
                domain="pi"
                title={`Comparative Radars — A vs B (${RADAR_MODE_META.find(m => m.id === radarMode)?.label || radarMode})`}
                headerRight={
                  <span
                    className={`si-badge ${COMPARISON_COMPATIBILITY_META[comparison.charts.radar.compatibility.compatibility]?.badgeClass || 'si-badge-historical'}`}
                    title={comparison.charts.radar.compatibility.reason}
                  >
                    {comparison.charts.radar.compatibility.canSyncScale && isFiniteNum(comparison.charts.radar.sharedMaxPlotValue)
                      ? `Échelle synchronisée max ${comparison.charts.radar.sharedMaxPlotValue.toFixed(1)}× (même ligue)`
                      : 'Échelles indépendantes · Réf. natives distinctes'}
                  </span>
                }
              >
                <div className="p-2.5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {RADAR_MODE_META.map(m => (
                      <PiFilterChip
                        key={m.id}
                        selected={radarMode === m.id}
                        onClick={() => onChangeRadarMode?.(m.id)}
                      >
                        {m.shortLabel}
                      </PiFilterChip>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                    <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]/40 p-2 flex flex-col items-center">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-1">
                        <span className="si-match-tag-a">A</span>
                        <span className="text-[var(--pi-text-primary)]">{comparison.matchA.fixture}</span>
                        <span className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">({getLeagueDisplayName(comparison.matchA.league)})</span>
                      </div>
                      {comparison.charts.radar.a ? (
                        <ComparativeRadarChart
                          axes={comparison.charts.radar.a.axes}
                          maxPlotValue={
                            comparison.charts.radar.compatibility.canSyncScale &&
                            isFiniteNum(comparison.charts.radar.sharedMaxPlotValue)
                              ? comparison.charts.radar.sharedMaxPlotValue
                              : comparison.charts.radar.a.maxPlotValue
                          }
                          homeLabel={comparison.matchA.homeTeam}
                          awayLabel={comparison.matchA.awayTeam}
                          colorMode={colorMode}
                          focusedFamily={activeFamily}
                          size={260}
                          compact
                          testId="si-compare-radar-a"
                        />
                      ) : (
                        <div className="p-6 text-xs text-[var(--pi-text-muted)]">Radar A indisponible.</div>
                      )}
                    </div>

                    <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]/40 p-2 flex flex-col items-center">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-1">
                        <span className="si-match-tag-b">B</span>
                        <span className="text-[var(--pi-text-primary)]">{comparison.matchB.fixture}</span>
                        <span className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">({getLeagueDisplayName(comparison.matchB.league)})</span>
                      </div>
                      {comparison.charts.radar.b ? (
                        <ComparativeRadarChart
                          axes={comparison.charts.radar.b.axes}
                          maxPlotValue={
                            comparison.charts.radar.compatibility.canSyncScale &&
                            isFiniteNum(comparison.charts.radar.sharedMaxPlotValue)
                              ? comparison.charts.radar.sharedMaxPlotValue
                              : comparison.charts.radar.b.maxPlotValue
                          }
                          homeLabel={comparison.matchB.homeTeam}
                          awayLabel={comparison.matchB.awayTeam}
                          colorMode={colorMode}
                          focusedFamily={activeFamily}
                          size={260}
                          compact
                          testId="si-compare-radar-b"
                        />
                      ) : (
                        <div className="p-6 text-xs text-[var(--pi-text-muted)]">Radar B en cours de chargement ou indisponible.</div>
                      )}
                    </div>
                  </div>
                </div>
              </PiDomainCard>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                <PiDomainCard domain="pi" title="Grouped Bar — Match A (plein) vs Match B (contour) par famille">
                  <div className="p-2.5">
                    <GroupedBarChart groups={comparison.charts.groupedBarGroups} testId="si-compare-grouped-bar" />
                  </div>
                </PiDomainCard>

                <PiDomainCard domain="pi" title="Dumbbell — Écarts de Volume Global (Rencontre A → Rencontre B)">
                  <div className="p-2.5">
                    <DumbbellChart
                      rows={comparison.charts.dumbbellGlobalRows}
                      leftLegend="Rencontre A"
                      rightLegend="Rencontre B"
                      testId="si-compare-dumbbell"
                    />
                  </div>
                </PiDomainCard>
              </div>

              <PiDomainCard
                domain="diag"
                title={`Probability Curves Discrètes (${activeFamily}) — A vs B (0 interpolation)`}
                headerRight={
                  <div className="flex items-center gap-1">
                    {['OVER', 'UNDER'].map(sm => (
                      <PiFilterChip key={sm} selected={probSideMode === sm} onClick={() => setProbSideMode(sm)}>
                        {sm}
                      </PiFilterChip>
                    ))}
                  </div>
                }
              >
                <div className="p-2.5 grid grid-cols-1 xl:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold">
                      <span className="si-match-tag-a">A</span>
                      <span>{comparison.matchA.fixture}</span>
                    </div>
                    {comparison.charts.probability.a ? (
                      <ProbabilityCurveChart
                        homeSeries={comparison.charts.probability.a.home}
                        awaySeries={comparison.charts.probability.a.away}
                        totalSeries={comparison.charts.probability.a.total}
                        sideMode={probSideMode}
                        homeLabel={comparison.matchA.homeTeam}
                        awayLabel={comparison.matchA.awayTeam}
                        testId="si-compare-prob-a"
                      />
                    ) : (
                      <div className="text-[10.5px] text-[var(--pi-text-muted)]">Courbe A indisponible.</div>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold">
                      <span className="si-match-tag-b">B</span>
                      <span>{comparison.matchB.fixture}</span>
                    </div>
                    {comparison.charts.probability.b ? (
                      <ProbabilityCurveChart
                        homeSeries={comparison.charts.probability.b.home}
                        awaySeries={comparison.charts.probability.b.away}
                        totalSeries={comparison.charts.probability.b.total}
                        sideMode={probSideMode}
                        homeLabel={comparison.matchB.homeTeam}
                        awayLabel={comparison.matchB.awayTeam}
                        testId="si-compare-prob-b"
                      />
                    ) : (
                      <div className="text-[10.5px] text-[var(--pi-text-muted)]">Courbe B indisponible.</div>
                    )}
                  </div>
                </div>
              </PiDomainCard>
            </div>
          )}

          {/* SUBVIEW 3: DIAGNOSTICS MD-1..MD-7 & LINE DEPTH 4/5A/5B */}
          {subView === 'diagnostics' && (
            <div className="flex flex-col gap-2">
              <PiDomainCard domain="diag" title="Confrontation MD-1 (Compression) & MD-2 (Annulation / FE-001) sur les 4 familles">
                <div className="si-table-scroll">
                  <table className="si-compact-table" data-testid="si-compare-diagnostics-table">
                    <thead>
                      <tr>
                        <th>Famille</th>
                        <th>MD-1 Cap Hit (A)</th>
                        <th>MD-1 Cap Hit (B)</th>
                        <th>MD-2 Producteur &amp; Annul. (A)</th>
                        <th>MD-2 Producteur &amp; Annul. (B)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SS3G_FAMILIES.map(fam => {
                        const d = comparison.diagnostics.byFamily[fam];
                        const capStr = x =>
                          !x ? 'N/D' : `${x.homeCapHit ? 'H:CAP' : 'H:ok'} · ${x.awayCapHit ? 'A:CAP' : 'A:ok'}`;
                        const md2Str = x =>
                          !x
                            ? 'N/D'
                            : `${x.producer || '—'}${x.cancellation ? ` · Annul. ${isFiniteNum(x.cancellationRate) ? `${(x.cancellationRate * 100).toFixed(0)}%` : 'oui'}` : ' · stable'}`;
                        return (
                          <tr key={fam}>
                            <td className="font-bold text-[var(--pi-text-primary)]">{fam}</td>
                            <td className="font-mono text-[10.5px]">{capStr(d.md1.a)}</td>
                            <td className="font-mono text-[10.5px]">{capStr(d.md1.b)}</td>
                            <td className="font-mono text-[10.5px]">{md2Str(d.md2.a)}</td>
                            <td className="font-mono text-[10.5px]">{md2Str(d.md2.b)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </PiDomainCard>

              <PiDomainCard domain="diag" title="Contradictions & Profondeur de Lignes (4 / 5A / 5B)">
                <div className="p-2.5 grid grid-cols-1 xl:grid-cols-2 gap-2 text-[11px]">
                  {[
                    { tag: 'A', tagClass: 'si-match-tag-a', slot: comparison.matchA, ld: comparison.evidence.lineDepth.a, md37: comparison.diagnostics.md3To7.a },
                    { tag: 'B', tagClass: 'si-match-tag-b', slot: comparison.matchB, ld: comparison.evidence.lineDepth.b, md37: comparison.diagnostics.md3To7.b }
                  ].map(item => (
                    <div key={item.tag} className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--pi-text-primary)]">
                        <span className={item.tagClass}>{item.tag}</span>
                        <span>{item.slot.fixture}</span>
                      </div>
                      {item.ld ? (
                        <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                          <span className="si-badge si-badge-historical">
                            Contradictions : {item.ld.contradictionFeed?.length ?? 0}
                          </span>
                          <span className="si-badge si-badge-native">
                            Lignes 5B : {item.ld.lineRows?.length ?? 0}
                          </span>
                          <span className="si-badge si-badge-contradiction">
                            Mixtes O/U : {item.ld.mixedEvidencePairs?.length ?? item.slot.scannerRow?.mixedOuFamilies?.length ?? 0}
                          </span>
                          {item.md37?.md3 && (
                            <span className="si-badge si-badge-contextual">
                              MD-3 SOT : {item.md37.md3.home?.regime || '—'} / {item.md37.md3.away?.regime || '—'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-[10.5px] text-[var(--pi-text-muted)]">Données Line Depth / MD-3..7 indisponibles.</div>
                      )}
                    </div>
                  ))}
                </div>
              </PiDomainCard>
            </div>
          )}

          {/* SUBVIEW 4: 14 NATIVE MECHANISMS & SERIES vs V9 */}
          {subView === 'mechanisms' && (
            <div className="flex flex-col gap-2">
              <PiDomainCard domain="pi" title="Confrontation des 14 Mécanismes Natifs (Match A vs Match B)">
                <div className="si-table-scroll">
                  <table className="si-compact-table" data-testid="si-compare-mechanisms-table">
                    <thead>
                      <tr>
                        <th>Mécanisme</th>
                        <th>Rôle V9</th>
                        <th>Rencontre A (H / A)</th>
                        <th>Rencontre B (H / A)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.evidence.mechanisms.rows.map(row => {
                        const meta = getNativeMechanismMeta(row.id, row.mechanicalRole);
                        const fmtSide = m =>
                          !m
                            ? 'N/D'
                            : m.isHomeOnly
                              ? `H:${formatMetricNum(m.effectiveHome, 3)} · A:N/A`
                              : `${formatMetricNum(m.effectiveHome, 3)} / ${formatMetricNum(m.effectiveAway, 3)}`;
                        return (
                          <tr key={row.id}>
                            <td className="font-semibold text-[var(--pi-text-primary)]">{meta.label}</td>
                            <td className="text-[10px] text-[var(--pi-text-muted)]">{meta.v9RoleLabel}</td>
                            <td className="font-mono text-[10.5px]">{fmtSide(row.a)}</td>
                            <td className="font-mono text-[10.5px]">{fmtSide(row.b)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </PiDomainCard>

              <PiDomainCard domain="audit" title="Series ↔ V9 (Chargement différé & isolé · PIT_UNVERIFIED)">
                <div className="p-2.5 grid grid-cols-1 xl:grid-cols-2 gap-2 text-[11px]">
                  {[
                    { tag: 'A', tagClass: 'si-match-tag-a', status: comparison.evidence.seriesV9.statusA, data: comparison.evidence.seriesV9.a, onLoad: onLoadSeriesV9A },
                    { tag: 'B', tagClass: 'si-match-tag-b', status: comparison.evidence.seriesV9.statusB, data: comparison.evidence.seriesV9.b, onLoad: onLoadSeriesV9B }
                  ].map(s => (
                    <div key={s.tag} className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 flex items-center justify-between gap-2">
                      <div>
                        <span className={s.tagClass}>{s.tag}</span>
                        <span className="ml-2 font-mono text-[10.5px]">
                          Statut : <strong>{s.status}</strong>
                          {s.data?.available ? ` · ${s.data.availableCount ?? s.data.rows?.length ?? 0} entrées disponibles` : ''}
                        </span>
                      </div>
                      {s.status !== 'AVAILABLE' && s.onLoad && (
                        <PiSecondaryButton onClick={s.onLoad} disabled={s.status === 'LOADING'} className="si-control-h px-2 text-[10px]">
                          Charger {s.tag}
                        </PiSecondaryButton>
                      )}
                    </div>
                  ))}
                </div>
              </PiDomainCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
