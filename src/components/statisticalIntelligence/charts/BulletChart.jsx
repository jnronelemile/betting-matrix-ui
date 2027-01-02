import React from 'react';
import { formatMetricNum } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Horizontal Bullet Chart (WEB-019 J4).
 * Compares Published Native B1 Lambda (solid bar) against:
 * - Historical q20-q80 dispersion band (backdrop, NEVER a predictive confidence interval)
 * - League Mean Anchor (bold vertical tick)
 * - Venue Reference (dashed vertical tick)
 * - Raw Source Mean (hollow circle) & Contextual Estimator (emerald triangle)
 */
export function BulletChart({
  rows = [],
  testId = 'si-bullet-chart'
}) {
  const validRows = Array.isArray(rows) ? rows : [];
  if (validRows.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Aucune donnée disponible pour le Bullet Chart.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--pi-text-muted)] px-1">
        <div className="flex flex-wrap items-center gap-3">
          <span>Barre = λ Natif B1</span>
          <span>Bande fond = q20–q80 obs.</span>
          <span>○ = Moy. brute</span>
          <span className="text-emerald-600 dark:text-emerald-400">▲ = Contextuel</span>
          <span>│ = Ancre ligue</span>
          <span>┆ = Réf. venue</span>
        </div>
      </div>

      <div className="flex flex-col divide-y divide-[var(--pi-border-subtle)] rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
        {validRows.map(row => {
          const vals = [
            row.publishedValue,
            row.sourceValue,
            row.contextualValue,
            row.leagueAnchor,
            row.venueRef,
            row.q20,
            row.q80
          ].filter(isFiniteNum);
          const maxV = Math.max(1, ...(vals.length ? vals : [1])) * 1.14;
          const trackW = 240;
          const pad = 10;
          const usable = trackW - pad * 2;
          const xOf = v => pad + (Math.max(0, v) / maxV) * usable;

          const teamColor = row.side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)';
          const tooltip = [
            `${row.label} (${row.unit})`,
            `λ Natif B1 : ${formatMetricNum(row.publishedValue, 2)}`,
            `Moyenne brute source : ${formatMetricNum(row.sourceValue, 2)}`,
            `Estimateur contextuel : ${formatMetricNum(row.contextualValue, 2)}`,
            `Ancre ligue (B1) : ${formatMetricNum(row.leagueAnchor, 2)} · Réf. venue : ${formatMetricNum(row.venueRef, 2)}`,
            isFiniteNum(row.q20) && isFiniteNum(row.q80)
              ? `Dispersion historique q20–q80 : ${formatMetricNum(row.q20, 1)}–${formatMetricNum(row.q80, 1)} (non un IC prédictif)`
              : null
          ]
            .filter(Boolean)
            .join('\n');

          return (
            <div
              key={row.id}
              title={tooltip}
              data-row-id={row.id}
              className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px]"
            >
              <div className="min-w-[110px] flex items-center gap-1.5">
                <span className="font-bold" style={{ color: teamColor }}>{row.label}</span>
                {row.saturationCapHit && (
                  <span className="si-badge si-badge-diagnostic">MD-1 Cap</span>
                )}
              </div>

              <svg width={trackW} height={24} viewBox={`0 0 ${trackW} 24`} className="shrink-0 overflow-visible">
                {/* Base full track */}
                <rect x={pad} y={6} width={usable} height={12} rx={2} fill="var(--pi-bg-well)" />

                {/* Observed historical q20-q80 band */}
                {isFiniteNum(row.q20) && isFiniteNum(row.q80) && (
                  <rect
                    x={xOf(row.q20)}
                    y={5}
                    width={Math.max(2, xOf(row.q80) - xOf(row.q20))}
                    height={14}
                    rx={2}
                    fill={teamColor}
                    fillOpacity={0.16}
                  />
                )}

                {/* Published Native B1 Lambda bar */}
                {isFiniteNum(row.publishedValue) && (
                  <rect
                    x={pad}
                    y={8.5}
                    width={Math.max(2, xOf(row.publishedValue) - pad)}
                    height={7}
                    rx={1.5}
                    fill={teamColor}
                    fillOpacity={0.85}
                  />
                )}

                {/* League mean anchor (solid dark tick) */}
                {isFiniteNum(row.leagueAnchor) && (
                  <line
                    x1={xOf(row.leagueAnchor)}
                    y1={3}
                    x2={xOf(row.leagueAnchor)}
                    y2={21}
                    stroke="var(--pi-text-primary)"
                    strokeWidth={1.8}
                  />
                )}

                {/* Venue reference (dashed tick) */}
                {isFiniteNum(row.venueRef) && (
                  <line
                    x1={xOf(row.venueRef)}
                    y1={3}
                    x2={xOf(row.venueRef)}
                    y2={21}
                    stroke="var(--pi-text-muted)"
                    strokeWidth={1.1}
                    strokeDasharray="2.5 2"
                  />
                )}

                {/* Raw source mean (hollow circle) */}
                {isFiniteNum(row.sourceValue) && (
                  <circle
                    cx={xOf(row.sourceValue)}
                    cy={12}
                    r={3.5}
                    fill="var(--pi-bg-card)"
                    stroke={teamColor}
                    strokeWidth={1.6}
                  />
                )}

                {/* Contextual estimator (emerald triangle) */}
                {isFiniteNum(row.contextualValue) && (
                  <polygon
                    points={`${xOf(row.contextualValue)},16 ${xOf(row.contextualValue) - 3.5},22.5 ${xOf(row.contextualValue) + 3.5},22.5`}
                    fill="var(--si-sup-better)"
                  />
                )}
              </svg>

              <div className="min-w-[140px] text-right font-mono tabular-nums text-[10px] text-[var(--pi-text-secondary)]">
                λ <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(row.publishedValue, 2)}</strong>
                {' · '}
                ancre {formatMetricNum(row.leagueAnchor, 2)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
