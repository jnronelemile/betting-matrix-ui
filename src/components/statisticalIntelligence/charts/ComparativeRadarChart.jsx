import React from 'react';
import { formatMetricNum, formatSignedDelta, getToneCssVar } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Comparative Statistical Radar (WEB-019 J3 P0 — Visual Refinement).
 * - Dedicated padded viewBox (wider horizontally than tall) so axis labels NEVER clip or overlap adjacent tables.
 * - Preserves stable Team Identity polygons: HOME cobalt (--si-team-home), AWAY violet (--si-team-away).
 * - Closed filled polygon ONLY when all N axes are finite; partial sides render open valid segments only (never bridging missing spokes or routing to 0).
 * - Dynamic comparative superiority markers & numeric values on each axis according to active colorMode.
 * - Strictly untruncated dynamic scale (maxPlotValue >= max observed * 1.08), highlighting reference ring 1.00x.
 */
export function ComparativeRadarChart({
  axes = [],
  maxPlotValue = 1.5,
  referenceBaseline = 1.0,
  homeLabel = 'HOME',
  awayLabel = 'AWAY',
  colorMode = 'VOLUME_DOMINANCE',
  focusedFamily = 'ALL',
  onSelectFamily = null,
  size = 320,
  compact = false,
  isDefensiveNativeRatio = false,
  testId = 'si-comparative-radar'
}) {
  const validAxes = Array.isArray(axes) ? axes : [];
  if (validAxes.length < 3) {
    return (
      <div
        className="flex items-center justify-center p-4 text-[11px] font-mono text-[var(--si-sup-muted)]"
        data-testid={testId}
      >
        Axes insuffisants pour tracer le radar comparatif.
      </div>
    );
  }

  const effectiveMax = Math.max(
    isFiniteNum(maxPlotValue) && maxPlotValue > 0 ? maxPlotValue : 1.5,
    ...validAxes.flatMap(ax => [
      isFiniteNum(ax.homePlot) ? ax.homePlot : 0,
      isFiniteNum(ax.awayPlot) ? ax.awayPlot : 0
    ])
  );

  // Generous horizontal padding inside viewBox guarantees zero left/right clipping (e.g. "Throws Opp [H]") & zero overlap with side tables
  const sidePadX = compact ? 82 : 112;
  const sidePadY = compact ? 32 : 42;
  const radius = Math.max(compact ? 64 : 96, Math.round(size * (compact ? 0.34 : 0.36)));
  const viewBoxW = Math.round(radius * 2 + sidePadX * 2);
  const viewBoxH = Math.round(radius * 2 + sidePadY * 2);
  const cx = viewBoxW / 2;
  const cy = viewBoxH / 2;
  const n = validAxes.length;

  const angleFor = idx => -Math.PI / 2 + (idx * 2 * Math.PI) / n;
  const pointFor = (idx, plotVal) => {
    const ratio = isFiniteNum(plotVal) ? Math.max(0, plotVal) / effectiveMax : 0;
    const r = ratio * radius;
    const a = angleFor(idx);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  };

  // Concentric reference rings (0.5, 1.0 baseline, and outer max)
  const rings = [0.5, referenceBaseline, effectiveMax]
    .filter((v, i, arr) => isFiniteNum(v) && v > 0 && v <= effectiveMax + 1e-6 && arr.indexOf(v) === i)
    .sort((a, b) => a - b);

  // Closed filled polygon ONLY when all N axes are finite (never bridges across a missing spoke or routes to 0!)
  const buildSideGeometry = sideKey => {
    const coords = validAxes.map((ax, i) => (isFiniteNum(ax[sideKey]) ? pointFor(i, ax[sideKey]) : null));
    const complete = coords.every(Boolean);
    if (complete) {
      return {
        complete: true,
        polygonPoints: coords.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
        segments: []
      };
    }
    const segments = [];
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (coords[i] && coords[next]) {
        segments.push({ key: `${i}_${next}`, x1: coords[i].x, y1: coords[i].y, x2: coords[next].x, y2: coords[next].y });
      }
    }
    return { complete: false, polygonPoints: null, segments };
  };

  const homeGeom = buildSideGeometry('homePlot');
  const awayGeom = buildSideGeometry('awayPlot');

  return (
    <div
      className="w-full flex flex-col items-center min-w-0"
      data-testid={testId}
      data-color-mode={colorMode}
      data-max-scale={effectiveMax.toFixed(2)}
      data-axis-count={n}
    >
      <svg
        viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
        role="img"
        aria-label={`Comparative Radar ${homeLabel} vs ${awayLabel} (échelle max ${effectiveMax.toFixed(2)}×)`}
        className="w-full h-auto select-none block"
        style={{ maxWidth: compact ? '356px' : `${Math.round(size * 1.58)}px` }}
      >
        {/* Subtle outer backdrop polygon for crisp visual anchoring */}
        <polygon
          points={validAxes
            .map((_, idx) => {
              const p = pointFor(idx, effectiveMax);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ')}
          fill="var(--pi-bg-well)"
          fillOpacity={0.35}
        />

        {/* Concentric grid polygons */}
        {rings.map(ringVal => {
          const isRefRing = Math.abs(ringVal - referenceBaseline) < 1e-4;
          const ringPts = validAxes
            .map((_, idx) => {
              const p = pointFor(idx, ringVal);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <g key={ringVal}>
              <polygon
                points={ringPts}
                fill="none"
                stroke={isRefRing ? 'var(--pi-border-strong)' : 'var(--pi-border-subtle)'}
                strokeWidth={isRefRing ? 1.35 : 0.85}
                strokeDasharray={isRefRing ? '4 2.5' : undefined}
              />
              <text
                x={cx + 4}
                y={cy - (ringVal / effectiveMax) * radius - 3}
                fontSize={compact ? '8' : '9'}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill={isRefRing ? 'var(--pi-text-secondary)' : 'var(--pi-text-dim)'}
                fontWeight={isRefRing ? '700' : '400'}
              >
                {ringVal.toFixed(2)}×{isRefRing && !compact ? ' réf' : ''}
              </text>
            </g>
          );
        })}

        {/* Spokes */}
        {validAxes.map((ax, idx) => {
          const outer = pointFor(idx, effectiveMax);
          const isFocused = focusedFamily !== 'ALL' && ax.family === focusedFamily;
          return (
            <line
              key={ax.id}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke={isFocused ? 'var(--pi-tab-active)' : 'var(--pi-border-subtle)'}
              strokeWidth={isFocused ? 1.6 : 0.9}
            />
          );
        })}

        {/* HOME Geometry (stable Cobalt identity — closed polygon ONLY if all axes present, else open valid segments) */}
        {homeGeom.complete ? (
          <polygon
            data-testid={`${testId}-poly-home`}
            points={homeGeom.polygonPoints}
            fill="var(--si-team-home)"
            fillOpacity={0.18}
            stroke="var(--si-team-home)"
            strokeWidth={compact ? 1.9 : 2.25}
            strokeLinejoin="round"
          />
        ) : (
          <g data-testid={`${testId}-partial-home`}>
            {homeGeom.segments.map(seg => (
              <line
                key={seg.key}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="var(--si-team-home)"
                strokeWidth={compact ? 1.9 : 2.25}
                strokeDasharray="4 2"
              />
            ))}
          </g>
        )}

        {/* AWAY Geometry (stable Violet identity — closed polygon ONLY if all axes present, else open valid segments) */}
        {awayGeom.complete ? (
          <polygon
            data-testid={`${testId}-poly-away`}
            points={awayGeom.polygonPoints}
            fill="var(--si-team-away)"
            fillOpacity={0.18}
            stroke="var(--si-team-away)"
            strokeWidth={compact ? 1.9 : 2.25}
            strokeLinejoin="round"
          />
        ) : (
          <g data-testid={`${testId}-partial-away`}>
            {awayGeom.segments.map(seg => (
              <line
                key={seg.key}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="var(--si-team-away)"
                strokeWidth={compact ? 1.9 : 2.25}
                strokeDasharray="4 2"
              />
            ))}
          </g>
        )}

        {/* Axis vertices + Dynamic superiority peripheral markers & non-overlapping labels */}
        {validAxes.map((ax, idx) => {
          const a = angleFor(idx);
          const state = ax.comparativeState || { status: 'UNAVAILABLE', winner: null, homeTone: 'muted', awayTone: 'muted', dominantTone: 'muted' };
          const hPt = isFiniteNum(ax.homePlot) ? pointFor(idx, ax.homePlot) : null;
          const aPt = isFiniteNum(ax.awayPlot) ? pointFor(idx, ax.awayPlot) : null;

          const cosA = Math.cos(a);
          const sinA = Math.sin(a);
          const isVerticalPole = Math.abs(cosA) < 0.22;
          const textAnchor = isVerticalPole ? 'middle' : cosA > 0 ? 'start' : 'end';

          const markerR = radius + (compact ? 6 : 8);
          const mx = cx + markerR * cosA;
          const my = cy + markerR * sinA;

          const labelR = radius + (compact ? 16 : 20);
          const lx = cx + labelR * cosA;
          // Push top/bottom labels cleanly away from the outer ring so nothing ever overlaps
          const ly = cy + labelR * sinA + (isVerticalPole ? (sinA < 0 ? (compact ? -6 : -8) : (compact ? 6 : 8)) : 0);

          const axisTone =
            state.status === 'CONTRADICTION'
              ? 'warning'
              : state.status === 'COMPARED'
                ? state.dominantTone
                : state.status === 'EQUAL'
                  ? 'equal'
                  : 'muted';
          const axisColor = getToneCssVar(axisTone);
          const winnerBadge = state.winner === 'HOME' ? 'H' : state.winner === 'AWAY' ? 'A' : state.status === 'EQUAL' ? '=' : '·';
          const winnerTeamColor =
            state.winner === 'HOME'
              ? 'var(--si-team-home)'
              : state.winner === 'AWAY'
                ? 'var(--si-team-away)'
                : 'var(--si-sup-muted)';

          const hRaw = isFiniteNum(ax.homeValue) ? formatMetricNum(ax.homeValue, ax.unit?.includes('ratio') ? 3 : 1) : 'N/D';
          const aRaw = isFiniteNum(ax.awayValue) ? formatMetricNum(ax.awayValue, ax.unit?.includes('ratio') ? 3 : 1) : 'N/D';

          const tooltipLines = [
            `${ax.label} (${ax.unit})`,
            `Producteur: ${ax.producer} · Horizon: ${ax.horizon}`,
            `${homeLabel}: ${hRaw} (réf. ${formatMetricNum(ax.homeRef, 2)}, ratio ${isFiniteNum(ax.homePlot) ? `${ax.homePlot.toFixed(2)}×` : 'N/D'})`,
            `${awayLabel}: ${aRaw} (réf. ${formatMetricNum(ax.awayRef, 2)}, ratio ${isFiniteNum(ax.awayPlot) ? `${ax.awayPlot.toFixed(2)}×` : 'N/D'})`,
            `Δ(H-A): ${formatSignedDelta(state.delta, 2)} · Référence: ${ax.referenceLabel}`,
            state.note || '',
            ...(ax.extraNotes || []),
            ax.scientificGuard || ''
          ].filter(Boolean);

          return (
            <g
              key={ax.id}
              data-axis-id={ax.id}
              data-family={ax.family || ''}
              data-winner={state.winner || 'NONE'}
              data-home-tone={state.homeTone}
              data-away-tone={state.awayTone}
              data-status={state.status}
              onClick={ax.family && onSelectFamily ? () => onSelectFamily(ax.family) : undefined}
              style={{ cursor: ax.family && onSelectFamily ? 'pointer' : 'default' }}
            >
              <title>{tooltipLines.join('\n')}</title>

              {hPt && (
                <circle
                  cx={hPt.x}
                  cy={hPt.y}
                  r={compact ? 2.8 : 3.6}
                  fill="var(--si-team-home)"
                  stroke="var(--pi-bg-card)"
                  strokeWidth={1.1}
                />
              )}
              {aPt && (
                <circle
                  cx={aPt.x}
                  cy={aPt.y}
                  r={compact ? 2.8 : 3.6}
                  fill="var(--si-team-away)"
                  stroke="var(--pi-bg-card)"
                  strokeWidth={1.1}
                />
              )}

              {/* Peripheral dynamic superiority indicator dot */}
              <circle
                cx={mx}
                cy={my}
                r={compact ? 3.2 : 4.2}
                fill={axisColor}
                stroke={state.winner ? winnerTeamColor : 'var(--pi-bg-card)'}
                strokeWidth={state.winner ? 1.6 : 1}
              />

              {/* Crisp short axis title (sans-serif) + winner badge */}
              <text
                x={lx}
                y={ly - (compact ? 1 : 2)}
                textAnchor={textAnchor}
                fontSize={compact ? '9.5' : '10.5'}
                fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                fontWeight="700"
                fill={focusedFamily !== 'ALL' && ax.family === focusedFamily ? 'var(--pi-tab-active)' : 'var(--pi-text-primary)'}
              >
                {ax.shortLabel}{' '}
                <tspan
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontSize={compact ? '8.5' : '9.5'}
                  fill={state.winner ? winnerTeamColor : 'var(--pi-text-muted)'}
                >
                  [{winnerBadge}]
                </tspan>
              </text>

              {/* Raw dynamic-colored H / A values (tabular monospace) */}
              <text
                x={lx}
                y={ly + (compact ? 10 : 11)}
                textAnchor={textAnchor}
                fontSize={compact ? '8.5' : '9.5'}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                <tspan fill={getToneCssVar(state.homeTone)} fontWeight={state.homeTone === 'better' ? '700' : '500'}>
                  {hRaw}
                </tspan>
                <tspan fill="var(--pi-text-dim)"> / </tspan>
                <tspan fill={getToneCssVar(state.awayTone)} fontWeight={state.awayTone === 'better' ? '700' : '500'}>
                  {aRaw}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>

      {isDefensiveNativeRatio && !compact && (
        <div className="mt-1 text-[10px] text-[var(--pi-text-muted)] text-center leading-snug max-w-[460px]">
          Ratio natif <span className="font-mono">concédés / réf.</span> (sans transformation <span className="font-mono">2 − r</span>) : un ratio plus élevé traduit davantage de concessions (résistance défensive plus faible) · vert = valeur la plus basse (<span className="font-mono">LOWER_IS_BETTER</span>).
        </div>
      )}
    </div>
  );
}
