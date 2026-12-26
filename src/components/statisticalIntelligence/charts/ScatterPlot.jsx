import React, { useMemo } from 'react';
import { SCATTER_AXIS_CATALOG } from '../../../utils/statisticalIntelligenceEvidence';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

function niceTicks(minVal, maxVal, count = 5) {
  if (!isFiniteNum(minVal) || !isFiniteNum(maxVal)) return [0];
  if (Math.abs(maxVal - minVal) < 1e-9) return [minVal];
  const step = (maxVal - minVal) / Math.max(1, count - 1);
  const ticks = [];
  for (let i = 0; i < count; i++) {
    ticks.push(minVal + i * step);
  }
  return ticks;
}

/**
 * Pure SVG Cross-Match Exploratory Scatter Plot (WEB-019 J5 — P1).
 *
 * Displays loaded matches along two user-selected statistical axes with explicit units,
 * producers, population count, coverage %, and clickable match inspection.
 *
 * Strict epistemic guard:
 * - ZERO regression line, ZERO predictive fit, ZERO causal correlation interpretation.
 */
export function ScatterPlot({
  dataset,
  xAxisId,
  yAxisId,
  onChangeXAxis,
  onChangeYAxis,
  onSelectMatchId = null,
  width = 640,
  height = 290,
  testId = 'si-scatter-plot'
}) {
  const points = useMemo(() => (Array.isArray(dataset?.points) ? dataset.points : []), [dataset?.points]);

  const bounds = useMemo(() => {
    if (points.length === 0) {
      return { minX: -1, maxX: 1, minY: -1, maxY: 1, refX: null, refY: null };
    }
    let minX = Math.min(...points.map(p => p.x));
    let maxX = Math.max(...points.map(p => p.x));
    let minY = Math.min(...points.map(p => p.y));
    let maxY = Math.max(...points.map(p => p.y));

    const padX = Math.max((maxX - minX) * 0.1, 0.08);
    const padY = Math.max((maxY - minY) * 0.1, 0.08);
    minX -= padX;
    maxX += padX;
    minY -= padY;
    maxY += padY;

    const inferRef = axis => {
      if (!axis?.unit) return null;
      if (axis.unit.includes('1.00')) return 1.0;
      if (axis.unit.includes('0–1')) return 0.5;
      return 0;
    };

    const refX = inferRef(dataset?.xAxis);
    const refY = inferRef(dataset?.yAxis);

    return { minX, maxX, minY, maxY, refX, refY };
  }, [points, dataset?.xAxis, dataset?.yAxis]);

  const padL = 56;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xScale = v =>
    padL + ((v - bounds.minX) / Math.max(1e-9, bounds.maxX - bounds.minX)) * plotW;
  const yScale = v =>
    padT + plotH - ((v - bounds.minY) / Math.max(1e-9, bounds.maxY - bounds.minY)) * plotH;

  const xTicks = niceTicks(bounds.minX, bounds.maxX, 5);
  const yTicks = niceTicks(bounds.minY, bounds.maxY, 5);
  const selectedPoint = points.find(p => p.isSelected) || null;

  return (
    <div
      className="flex flex-col gap-2"
      data-testid={testId}
      data-plotted-count={dataset?.plottedCount ?? 0}
      data-total-population={dataset?.totalPopulation ?? 146}
    >
      {/* Controls & Population Coverage Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1 text-[10px] text-[var(--pi-text-muted)]">
            <span className="font-bold uppercase">Axe X :</span>
            <select
              aria-label="Axe X Scatter Plot"
              value={xAxisId}
              onChange={e => onChangeXAxis?.(e.target.value)}
              className="si-filter-select"
            >
              {SCATTER_AXIS_CATALOG.map(ax => (
                <option key={ax.id} value={ax.id}>
                  {ax.label} ({ax.unit})
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex items-center gap-1 text-[10px] text-[var(--pi-text-muted)]">
            <span className="font-bold uppercase">Axe Y :</span>
            <select
              aria-label="Axe Y Scatter Plot"
              value={yAxisId}
              onChange={e => onChangeYAxis?.(e.target.value)}
              className="si-filter-select"
            >
              {SCATTER_AXIS_CATALOG.map(ax => (
                <option key={ax.id} value={ax.id}>
                  {ax.label} ({ax.unit})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]">
            Population tracée : <strong>{dataset?.plottedCount ?? 0}</strong> / {dataset?.loadedMatchCount ?? 0} chargées ({(dataset?.coveragePct ?? 0).toFixed(1)}% de {dataset?.totalPopulation ?? 146})
          </span>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="p-4 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[11px] font-mono text-[var(--pi-text-muted)]">
          Aucune rencontre chargée ne dispose simultanément des deux axes sélectionnés. Chargez une ou plusieurs ligues pour explorer la distribution inter-rencontres.
        </div>
      ) : (
        <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Nuage exploratoire ${dataset?.xAxis?.label || ''} vs ${dataset?.yAxis?.label || ''}`}
          >
            {/* Gridlines */}
            {yTicks.map((t, i) => {
              const y = yScale(t);
              return (
                <g key={`yt_${i}`}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--pi-border-subtle)" strokeWidth={0.75} />
                  <text
                    x={padL - 7}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="8.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill="var(--pi-text-dim)"
                  >
                    {t.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {xTicks.map((t, i) => {
              const x = xScale(t);
              return (
                <g key={`xt_${i}`}>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--pi-border-subtle)" strokeWidth={0.75} />
                  <text
                    x={x}
                    y={padT + plotH + 14}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill="var(--pi-text-dim)"
                  >
                    {t.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {/* Explicit neutral reference crosshairs when inside range */}
            {isFiniteNum(bounds.refX) && bounds.refX >= bounds.minX && bounds.refX <= bounds.maxX && (
              <line
                x1={xScale(bounds.refX)}
                y1={padT}
                x2={xScale(bounds.refX)}
                y2={padT + plotH}
                stroke="var(--si-ref-anchor)"
                strokeWidth={1.3}
                strokeDasharray="5 4"
              />
            )}
            {isFiniteNum(bounds.refY) && bounds.refY >= bounds.minY && bounds.refY <= bounds.maxY && (
              <line
                x1={padL}
                y1={yScale(bounds.refY)}
                x2={width - padR}
                y2={yScale(bounds.refY)}
                stroke="var(--si-ref-anchor)"
                strokeWidth={1.3}
                strokeDasharray="5 4"
              />
            )}

            {/* Axis Titles with Units */}
            <text
              x={padL + plotW / 2}
              y={height - 6}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="var(--pi-text-secondary)"
            >
              {dataset?.xAxis?.label} [{dataset?.xAxis?.unit}] · {dataset?.xAxis?.producer}
            </text>
            <text
              x={13}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="var(--pi-text-secondary)"
              transform={`rotate(-90 13 ${padT + plotH / 2})`}
            >
              {dataset?.yAxis?.label} [{dataset?.yAxis?.unit}]
            </text>

            {/* Non-selected match points */}
            {points
              .filter(p => !p.isSelected)
              .map(pt => {
                const cx = xScale(pt.x);
                const cy = yScale(pt.y);
                const fill =
                  pt.dominationPattern === 'HOMOGENEOUS'
                    ? 'var(--si-team-home)'
                    : pt.dominationPattern === 'CROSSED'
                      ? 'var(--si-team-away)'
                      : 'var(--si-sup-muted)';
                return (
                  <g
                    key={pt.matchId}
                    onClick={() => onSelectMatchId?.(pt.matchId)}
                    style={{ cursor: onSelectMatchId ? 'pointer' : 'default' }}
                  >
                    <title>
                      {`${pt.fixture} (${pt.league})\n${dataset?.xAxis?.label}: ${pt.x.toFixed(3)} ${dataset?.xAxis?.unit}\n${dataset?.yAxis?.label}: ${pt.y.toFixed(3)} ${dataset?.yAxis?.unit}\nPattern: ${pt.dominationPattern}`}
                    </title>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill={fill}
                      fillOpacity={0.72}
                      stroke="var(--pi-bg-card)"
                      strokeWidth={1}
                    />
                  </g>
                );
              })}

            {/* Highlighted active match point */}
            {selectedPoint && (
              <g data-testid="si-scatter-selected-point">
                <title>
                  {`Rencontre active — ${selectedPoint.fixture} (${selectedPoint.league})\nX=${selectedPoint.x.toFixed(3)} · Y=${selectedPoint.y.toFixed(3)}`}
                </title>
                <circle
                  cx={xScale(selectedPoint.x)}
                  cy={yScale(selectedPoint.y)}
                  r={7.5}
                  fill="none"
                  stroke="var(--si-ref-anchor)"
                  strokeWidth={2}
                />
                <circle
                  cx={xScale(selectedPoint.x)}
                  cy={yScale(selectedPoint.y)}
                  r={4.5}
                  fill="var(--si-ref-anchor)"
                  stroke="var(--pi-bg-card)"
                  strokeWidth={1.2}
                />
              </g>
            )}
          </svg>

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--pi-text-muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-ref-anchor)' }} />
                Rencontre active{selectedPoint ? ` (${selectedPoint.fixture})` : ''}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-team-home)' }} />
                Dominance homogène
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--si-team-away)' }} />
                Dominance croisée
              </span>
            </div>
            <span>{dataset?.guard}</span>
          </div>
        </div>
      )}
    </div>
  );
}
