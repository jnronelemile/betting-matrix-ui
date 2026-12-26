import React from 'react';
import { formatMetricNum } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Grouped Bar Chart (WEB-019 J3).
 * Compares multiple raw series side by side per statistical family (no mixing of incompatible scales:
 * each family renders its own clean sub-track with its native unit and exact values printed).
 * Zero silent truncation: each family scales linearly to 100% of its own max observed bar.
 */
export function GroupedBarChart({
  groups = [],
  heightPerGroup = 66,
  testId = 'si-grouped-bar'
}) {
  if (!Array.isArray(groups) || groups.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Aucune série disponible.
      </div>
    );
  }

  const getBarFill = bar => {
    const base = bar.side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)';
    if (bar.variant === 'muted') return { fill: base, opacity: 0.42, stroke: base, strokeWidth: 0.8 };
    if (bar.variant === 'outline') return { fill: 'transparent', opacity: 1, stroke: base, strokeWidth: 1.5, dash: '2 1.5' };
    if (bar.variant === 'striped') return { fill: base, opacity: 0.62, stroke: base, strokeWidth: 1, dash: '3 1.5' };
    if (bar.variant === 'accent') return { fill: base, opacity: 0.96, stroke: 'var(--pi-text-primary)', strokeWidth: 0.9 };
    return { fill: base, opacity: 0.86, stroke: 'none', strokeWidth: 0 };
  };

  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 gap-2"
      data-testid={testId}
    >
      {groups.map(group => {
        const bars = Array.isArray(group.bars) ? group.bars : [];
        const maxVal = Math.max(
          1,
          ...bars.map(b => (isFiniteNum(b.value) ? b.value : 0)),
          isFiniteNum(group.referenceValue) ? group.referenceValue : 0
        ) * 1.15;

        const svgW = 280;
        const svgH = heightPerGroup + 26;
        const padLeft = 6;
        const padRight = 6;
        const padTop = 14;
        const padBottom = 18;
        const plotW = svgW - padLeft - padRight;
        const plotH = svgH - padTop - padBottom;
        const slotW = bars.length > 0 ? plotW / bars.length : plotW;
        const barW = Math.max(10, Math.min(28, slotW - 6));

        return (
          <div
            key={group.id}
            className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] px-2 py-1.5 flex flex-col gap-1"
            data-group-id={group.id}
          >
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="font-bold text-[var(--pi-text-primary)]">{group.label}</span>
              <span className="text-[var(--pi-text-muted)]">
                {group.unit} · max {maxVal.toFixed(1)}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`Grouped bar ${group.label}`}
            >
              {/* Baseline */}
              <line
                x1={padLeft}
                y1={padTop + plotH}
                x2={svgW - padRight}
                y2={padTop + plotH}
                stroke="var(--pi-border-strong)"
                strokeWidth={1}
              />

              {/* Optional reference dashed line */}
              {isFiniteNum(group.referenceValue) && (
                <line
                  x1={padLeft}
                  y1={padTop + plotH - (group.referenceValue / maxVal) * plotH}
                  x2={svgW - padRight}
                  y2={padTop + plotH - (group.referenceValue / maxVal) * plotH}
                  stroke="var(--pi-text-dim)"
                  strokeWidth={0.9}
                  strokeDasharray="3 2"
                />
              )}

              {bars.map((bar, idx) => {
                const cx = padLeft + idx * slotW + slotW / 2;
                const x = cx - barW / 2;
                const valOk = isFiniteNum(bar.value);
                const h = valOk ? Math.max(1.5, (bar.value / maxVal) * plotH) : 0;
                const y = padTop + plotH - h;
                const st = getBarFill(bar);

                return (
                  <g key={bar.key}>
                    <title>
                      {`${group.label} · ${bar.label}: ${valOk ? formatMetricNum(bar.value, 2) : 'N/D'} ${group.unit}`}
                    </title>
                    {valOk ? (
                      <>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          rx={1.5}
                          fill={st.fill}
                          fillOpacity={st.opacity}
                          stroke={st.stroke}
                          strokeWidth={st.strokeWidth}
                          strokeDasharray={st.dash}
                        />
                        <text
                          x={cx}
                          y={y - 3}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="ui-monospace, monospace"
                          fontWeight="700"
                          fill="var(--pi-text-primary)"
                        >
                          {formatMetricNum(bar.value, 1)}
                        </text>
                      </>
                    ) : (
                      <text
                        x={cx}
                        y={padTop + plotH - 4}
                        textAnchor="middle"
                        fontSize="8"
                        fontFamily="ui-monospace, monospace"
                        fill="var(--si-sup-muted)"
                      >
                        N/D
                      </text>
                    )}

                    <text
                      x={cx}
                      y={svgH - 4}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontFamily="ui-monospace, monospace"
                      fill={bar.side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)'}
                      fontWeight="600"
                    >
                      {bar.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
