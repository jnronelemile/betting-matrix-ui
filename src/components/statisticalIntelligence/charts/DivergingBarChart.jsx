import React from 'react';
import { formatMetricNum, formatSignedDelta, getToneCssVar } from '../../../utils/statisticalIntelligencePresentation';

/**
 * Pure SVG Diverging Bar Chart centered on HOME/AWAY equilibrium (0).
 * - HOME extends left; AWAY extends right.
 * - Strictly linear scaling over full descriptive domain relativeSpread = |H-A| / (|H|+|A|) ∈ [0, 1].
 *   ZERO silent capping of extreme values.
 * - Preserves Team Identity edge ticks (HOME cobalt / AWAY violet) while coloring HOME/AWAY numeric
 *   values dynamically according to the active comparative state.
 * - Missing values render as explicit N/D.
 */
export const DivergingBarChart = React.memo(function DivergingBarChart({
  homeValue,
  awayValue,
  comparativeState,
  unit = '',
  compact = true,
  width = 128,
  height = 18,
  label = ''
}) {
  const state = comparativeState || { status: 'UNAVAILABLE', winner: null, homeTone: 'muted', awayTone: 'muted', delta: null, relativeSpread: null };
  const isAvailable = state.status !== 'UNAVAILABLE' && state.status !== 'NOT_COMPARABLE';

  const halfW = width / 2;
  const barTrackMax = halfW - 6;
  // Exact linear proportional extent across full descriptive range [0, 1] — NO silent capping
  const spread = isAvailable && typeof state.relativeSpread === 'number' ? Math.min(1, Math.max(0, state.relativeSpread)) : 0;
  const barLen = isAvailable && state.status !== 'EQUAL' && spread > 0 ? Math.max(1.5, spread * barTrackMax) : 0;

  const isHomeSide = state.delta !== null && state.delta > 0;
  const isAwaySide = state.delta !== null && state.delta < 0;

  const activeTone = isHomeSide
    ? state.homeTone
    : isAwaySide
      ? state.awayTone
      : state.status === 'CONTRADICTION'
        ? 'warning'
        : state.status === 'EQUAL'
          ? 'equal'
          : 'muted';

  const barFill = getToneCssVar(activeTone);
  const barX = isHomeSide ? halfW - barLen : halfW;

  const homeNumText = typeof homeValue === 'number' && Number.isFinite(homeValue) ? formatMetricNum(homeValue, 1) : 'N/D';
  const awayNumText = typeof awayValue === 'number' && Number.isFinite(awayValue) ? formatMetricNum(awayValue, 1) : 'N/D';
  const homeNumColor = getToneCssVar(state.homeTone);
  const awayNumColor = getToneCssVar(state.awayTone);

  const spreadPctText = isAvailable && typeof state.relativeSpread === 'number' ? `${(state.relativeSpread * 100).toFixed(1)}%` : 'N/D';
  const tooltip = isAvailable
    ? `${label ? `${label} · ` : ''}HOME ${formatMetricNum(homeValue)} vs AWAY ${formatMetricNum(awayValue)} ${unit} (Δ ${formatSignedDelta(state.delta)}, |H-A|/(|H|+|A|)=${spreadPctText}) — ${state.note}`
    : `${label ? `${label} · ` : ''}Donnée indisponible`;

  return (
    <div
      className={`inline-flex items-center gap-1 min-w-0 ${compact ? '' : 'w-full'}`.trim()}
      title={tooltip}
      data-testid="si-diverging-bar"
      data-status={state.status}
      data-winner={state.winner || 'NONE'}
      data-relative-spread={isAvailable && typeof state.relativeSpread === 'number' ? state.relativeSpread.toFixed(6) : ''}
      data-bar-len={barLen.toFixed(3)}
    >
      <span
        data-side="HOME"
        className={`font-mono tabular-nums text-[10.5px] w-9 text-right shrink-0 whitespace-nowrap ${state.homeTone === 'better' ? 'font-bold' : 'font-medium'}`}
        style={{ color: homeNumColor }}
      >
        {homeNumText}
      </span>

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={tooltip}
        className="shrink-0 overflow-visible"
      >
        {/* Background track */}
        <rect
          x={4}
          y={height / 2 - 4}
          width={width - 8}
          height={8}
          rx={2}
          fill="var(--pi-bg-well)"
          stroke="var(--pi-border-subtle)"
          strokeWidth={1}
        />

        {/* Equilibrium center line */}
        <line
          x1={halfW}
          y1={2}
          x2={halfW}
          y2={height - 2}
          stroke="var(--pi-border-strong)"
          strokeWidth={1.25}
        />

        {/* Team identity edge ticks (left=HOME cobalt, right=AWAY violet) */}
        <line x1={2} y1={3} x2={2} y2={height - 3} stroke="var(--si-team-home)" strokeWidth={2} />
        <line x1={width - 2} y1={3} x2={width - 2} y2={height - 3} stroke="var(--si-team-away)" strokeWidth={2} />

        {/* Dynamic comparative bar (linear 0..100% relative spread, zero silent capping) */}
        {isAvailable && barLen > 0 && (
          <rect
            data-testid="si-diverging-bar-fill"
            x={barX}
            y={height / 2 - 3.5}
            width={barLen}
            height={7}
            rx={1.5}
            fill={barFill}
            fillOpacity={state.status === 'NON_ORIENTED' ? 0.45 : 0.88}
          />
        )}

        {/* Exact equality marker */}
        {state.status === 'EQUAL' && (
          <circle cx={halfW} cy={height / 2} r={3} fill="var(--si-sup-equal)" />
        )}

        {/* Unavailable marker */}
        {!isAvailable && (
          <text
            x={halfW}
            y={height / 2 + 3}
            textAnchor="middle"
            fontSize="8"
            fontFamily="ui-monospace, monospace"
            fill="var(--si-sup-muted)"
          >
            N/D
          </text>
        )}
      </svg>

      <span
        data-side="AWAY"
        className={`font-mono tabular-nums text-[10.5px] w-9 text-left shrink-0 whitespace-nowrap ${state.awayTone === 'better' ? 'font-bold' : 'font-medium'}`}
        style={{ color: awayNumColor }}
      >
        {awayNumText}
      </span>
    </div>
  );
});
