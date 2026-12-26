import React from 'react';
import { SS3G_FAMILIES } from '../../../utils/statisticalIntelligenceLoader';
import { evaluateRowFamilyComparison } from '../../../utils/statisticalIntelligenceScanner';
import { formatMetricNum, formatSignedDelta, getToneCssVar } from '../../../utils/statisticalIntelligencePresentation';

const FAMILY_SHORT = {
  SHOTS: 'SH',
  SOT: 'SOT',
  CORNERS: 'COR',
  THROWS: 'THR'
};

/**
 * Comparative Heatmap Strip across the 4 statistical families (SHOTS, SOT, CORNERS, THROWS).
 * - Preserves HOME (cobalt) vs AWAY (violet) team identity badges.
 * - Applies Dynamic Comparative Colors (VOLUME_DOMINANCE / PERFORMANCE_SUPERIORITY / MATCHUP_SUPPORT)
 *   per cell, exposing raw values, delta, reference, and MD-1/MD-2 alerts in tooltips.
 */
export function ComparativeHeatmap({
  row,
  colorMode,
  focusedFamily = 'ALL',
  onSelectFamily = null
}) {
  if (!row || row.loadState !== 'LOADED' || !row.metricsByFamily) {
    return (
      <div className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--si-sup-muted)]">
        Non chargé
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-4 gap-1 min-w-[272px]"
      data-testid="si-comparative-heatmap"
      data-color-mode={colorMode}
    >
      {SS3G_FAMILIES.map(fam => {
        const evaluated = evaluateRowFamilyComparison(row, fam, colorMode);
        const pair = evaluated?.pair;
        const state = evaluated?.state;
        const isFocused = focusedFamily === fam;

        const hasMd1 = row.md1Alerts.some(t => t.startsWith(`${fam}:`));
        const hasMd2 = row.md2Alerts.includes(fam);
        const hasContradiction = Boolean(pair?.hasContradiction);

        // Determine cell comparative color & proportional subtle tint
        const cellTone =
          state?.status === 'CONTRADICTION'
            ? 'warning'
            : state?.status === 'COMPARED'
              ? state.dominantTone
              : state?.status === 'EQUAL'
                ? 'equal'
                : 'muted';

        const accentColor = getToneCssVar(cellTone);
        const winner = state?.winner || null;
        const teamColor =
          winner === 'HOME'
            ? 'var(--si-team-home)'
            : winner === 'AWAY'
              ? 'var(--si-team-away)'
              : 'var(--si-sup-muted)';

        const homeValueColor = getToneCssVar(state?.homeTone);
        const awayValueColor = getToneCssVar(state?.awayTone);
        const homeNumText = pair?.homeValue !== null && pair?.homeValue !== undefined ? formatMetricNum(pair.homeValue, 1) : 'N/D';
        const awayNumText = pair?.awayValue !== null && pair?.awayValue !== undefined ? formatMetricNum(pair.awayValue, 1) : 'N/D';

        const spread = typeof state?.relativeSpread === 'number' ? state.relativeSpread : 0;
        // Pure visual opacity scaling (descriptive only, never a scientific threshold)
        const washOpacity =
          cellTone === 'muted' || cellTone === 'equal'
            ? 0.06
            : Math.min(0.24, 0.08 + spread * 0.45);

        const tooltipParts = [
          `${fam} (${pair?.meta?.label || ''})`,
          `HOME: ${pair?.homeValue !== null && pair?.homeValue !== undefined ? formatMetricNum(pair.homeValue) : 'N/D'} (réf. ${formatMetricNum(pair?.homeRef)})`,
          `AWAY: ${pair?.awayValue !== null && pair?.awayValue !== undefined ? formatMetricNum(pair.awayValue) : 'N/D'} (réf. ${formatMetricNum(pair?.awayRef)})`,
          `GLOBAL: ${formatMetricNum(pair?.globalValue)} (natif B1/FE: ${formatMetricNum(pair?.globalNativeLambda)})`,
          `Δ(H-A): ${formatSignedDelta(state?.delta)} · Asym. relative: ${state?.relativeSpread !== null && state?.relativeSpread !== undefined ? `${(state.relativeSpread * 100).toFixed(1)}%` : 'N/D'}`,
          state?.note || ''
        ];
        if (hasMd1) tooltipParts.push('Alerte diagnostique MD-1 : saturation cap B1 (non contradiction)');
        if (hasMd2) tooltipParts.push('Contradiction / alerte MD-2 : annulation asymétrique Total');
        if (hasContradiction && pair?.contradictionReasons?.length) {
          tooltipParts.push(`Contradictions documentées : ${pair.contradictionReasons.join(', ')}`);
        }

        return (
          <button
            key={fam}
            type="button"
            onClick={() => onSelectFamily?.(fam)}
            title={tooltipParts.filter(Boolean).join('\n')}
            data-family={fam}
            data-winner={winner || 'NONE'}
            data-tone={cellTone}
            data-home-tone={state?.homeTone || 'muted'}
            data-away-tone={state?.awayTone || 'muted'}
            data-has-contradiction={hasContradiction ? 'true' : 'false'}
            className={`relative px-1.5 py-0.5 rounded text-left border transition-colors ${
              isFocused ? 'ring-1 ring-[var(--pi-tab-active)]' : ''
            }`}
            style={{
              borderColor: cellTone === 'muted' ? 'var(--pi-border-subtle)' : accentColor,
              backgroundColor: `color-mix(in srgb, ${accentColor} ${Math.round(washOpacity * 100)}%, var(--pi-bg-card))`
            }}
          >
            <div className="flex items-center justify-between gap-1 leading-none">
              <span className="text-[8.5px] font-mono font-bold text-[var(--pi-text-muted)]">
                {FAMILY_SHORT[fam]}
              </span>
              <span
                className="text-[8.5px] font-mono font-extrabold px-1 rounded"
                style={{
                  color: winner ? '#FFFFFF' : 'var(--pi-text-muted)',
                  backgroundColor: winner ? teamColor : 'var(--pi-bg-well)'
                }}
                title={winner ? `Équipe dominante : ${winner}` : 'Aucun côté dominant'}
              >
                {winner === 'HOME' ? 'H' : winner === 'AWAY' ? 'A' : state?.status === 'EQUAL' ? '=' : '·'}
              </span>
            </div>

            <div className="mt-0.5 flex items-baseline justify-between gap-1 font-mono tabular-nums text-[10.5px] leading-tight">
              <span
                data-side="HOME"
                className={state?.homeTone === 'better' ? 'font-bold' : 'font-medium'}
                style={{ color: homeValueColor }}
              >
                {homeNumText}
              </span>
              <span className="text-[8.5px] text-[var(--pi-text-dim)]">/</span>
              <span
                data-side="AWAY"
                className={state?.awayTone === 'better' ? 'font-bold' : 'font-medium'}
                style={{ color: awayValueColor }}
              >
                {awayNumText}
              </span>
            </div>

            {(hasMd1 || hasMd2) && (
              <div className="mt-0.5 flex items-center gap-0.5 leading-none">
                {hasMd1 && (
                  <span
                    title="Alerte diagnostique MD-1 (saturation B1, non contradiction)"
                    className="text-[7.5px] font-mono font-bold px-0.5 rounded bg-slate-500/20 text-[var(--pi-text-secondary)] border border-slate-500/30"
                  >
                    M1
                  </span>
                )}
                {hasMd2 && (
                  <span
                    title="Alerte / contradiction MD-2 (annulation asymétrique Total)"
                    className="text-[7.5px] font-mono font-bold px-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                  >
                    M2
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
