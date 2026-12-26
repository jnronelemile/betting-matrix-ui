import React from 'react';
import { formatMetricNum } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Historical Quantile Plot (q20 — q50 — q80 + mean + valid_count) (WEB-019 J3).
 * Explicitly overlays venue_reference, Native B1 lambda, and Contextual estimator.
 * Permanent scientific guard: q20-q80 is observed historical dispersion, NEVER a predictive confidence interval.
 */
export function QuantilePlot({
  dataset,
  testId = 'si-quantile-plot'
}) {
  const rows = Array.isArray(dataset?.rows) ? dataset.rows : [];
  if (rows.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Quantiles historiques indisponibles.
      </div>
    );
  }

  const allNums = rows.flatMap(r => [r.q20, r.q50, r.q80, r.mean, r.b1Marker, r.ctxMarker, r.refMarker]).filter(isFiniteNum);
  const domainMin = allNums.length > 0 ? Math.max(0, Math.floor(Math.min(...allNums) * 0.85)) : 0;
  const domainMax = allNums.length > 0 ? Math.max(domainMin + 1, Math.ceil(Math.max(...allNums) * 1.1)) : 10;

  const trackW = 220;
  const pad = 10;
  const usable = trackW - pad * 2;
  const xOf = v => pad + ((v - domainMin) / (domainMax - domainMin)) * usable;

  return (
    <div className="flex flex-col gap-1.5" data-testid={testId} data-family={dataset.family}>
      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--pi-text-muted)] px-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span>Barre = q20–q80</span>
          <span>Trait = q50 (médiane)</span>
          <span>◆ = moy.</span>
          <span className="text-emerald-600 dark:text-emerald-400">▲ = Contextuel</span>
          <span className="text-amber-600 dark:text-amber-400">● = λ Natif B1</span>
          <span>┆ = Réf.</span>
        </div>
        <span>
          Échelle : {domainMin} → {domainMax} {dataset.unit}
        </span>
      </div>

      <div className="flex flex-col divide-y divide-[var(--pi-border-subtle)] rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
        {rows.map(row => {
          const isAvail = row.availability === 'AVAILABLE' && isFiniteNum(row.q20) && isFiniteNum(row.q50) && isFiniteNum(row.q80);
          const teamColor = row.side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)';

          const tooltip = isAvail
            ? `${row.label} (${row.subjectTeam || ''} · ${row.historyScope || ''}, n=${row.validCount ?? '?'})\nq20=${formatMetricNum(row.q20, 1)} · q50=${formatMetricNum(row.q50, 1)} · q80=${formatMetricNum(row.q80, 1)} · moy=${formatMetricNum(row.mean, 2)}\nDispersion (Var/Moy): ${formatMetricNum(row.dispersionIndex, 2)}${isFiniteNum(row.b1Marker) ? ` · λ B1=${formatMetricNum(row.b1Marker, 2)}` : ''}${isFiniteNum(row.ctxMarker) ? ` · Ctx=${formatMetricNum(row.ctxMarker, 2)}` : ''}`
            : `${row.label} — Indisponible (${row.unavailableReason || 'données absentes'})`;

          return (
            <div
              key={row.id}
              title={tooltip}
              data-row-id={row.id}
              className="px-2 py-1.5 flex items-center justify-between gap-2 text-[10px]"
            >
              <div className="min-w-[145px] flex flex-col">
                <span className="font-semibold text-[var(--pi-text-primary)] leading-tight">{row.label}</span>
                <span className="text-[9px] font-mono text-[var(--pi-text-muted)]">
                  {row.subjectTeam || '—'} · n={row.validCount ?? 'N/D'} · disp={formatMetricNum(row.dispersionIndex, 2)}
                </span>
              </div>

              <svg width={trackW} height={24} viewBox={`0 0 ${trackW} 24`} className="shrink-0 overflow-visible">
                {/* Base axis */}
                <line x1={pad} y1={12} x2={trackW - pad} y2={12} stroke="var(--pi-border-subtle)" strokeWidth={1} />

                {/* Reference marker */}
                {isFiniteNum(row.refMarker) && (
                  <line
                    x1={xOf(row.refMarker)}
                    y1={2}
                    x2={xOf(row.refMarker)}
                    y2={22}
                    stroke="var(--pi-text-dim)"
                    strokeWidth={1}
                    strokeDasharray="2 2"
                  />
                )}

                {isAvail ? (
                  <>
                    {/* q20 - q80 observed historical band */}
                    <rect
                      x={xOf(row.q20)}
                      y={7}
                      width={Math.max(2, xOf(row.q80) - xOf(row.q20))}
                      height={10}
                      rx={2}
                      fill={teamColor}
                      fillOpacity={row.role === 'OWN_PROD' ? 0.28 : 0.16}
                      stroke={teamColor}
                      strokeWidth={1.2}
                      strokeDasharray={row.role === 'OPP_CONC' ? '3 1.5' : undefined}
                    />
                    {/* q50 median vertical bar */}
                    <line
                      x1={xOf(row.q50)}
                      y1={5}
                      x2={xOf(row.q50)}
                      y2={19}
                      stroke={teamColor}
                      strokeWidth={2.2}
                    />
                    {/* Mean diamond */}
                    {isFiniteNum(row.mean) && (
                      <polygon
                        points={`${xOf(row.mean)},8 ${xOf(row.mean) + 3.5},12 ${xOf(row.mean)},16 ${xOf(row.mean) - 3.5},12`}
                        fill="var(--pi-text-primary)"
                      />
                    )}
                    {/* Native B1 marker (amber circle) */}
                    {isFiniteNum(row.b1Marker) && (
                      <circle
                        cx={xOf(row.b1Marker)}
                        cy={5}
                        r={3}
                        fill="var(--si-sup-warning)"
                        stroke="var(--pi-bg-card)"
                        strokeWidth={0.8}
                      />
                    )}
                    {/* Contextual marker (emerald triangle) */}
                    {isFiniteNum(row.ctxMarker) && (
                      <polygon
                        points={`${xOf(row.ctxMarker)},17 ${xOf(row.ctxMarker) - 3.5},23 ${xOf(row.ctxMarker) + 3.5},23`}
                        fill="var(--si-sup-better)"
                      />
                    )}
                  </>
                ) : (
                  <text x={trackW / 2} y={15} textAnchor="middle" fontSize="8.5" fontFamily="ui-monospace, monospace" fill="var(--si-sup-muted)">
                    N/D ({row.unavailableReason || 'absent'})
                  </text>
                )}
              </svg>

              <div className="min-w-[110px] text-right font-mono tabular-nums text-[9.5px] text-[var(--pi-text-secondary)]">
                {isAvail ? (
                  <span>
                    {formatMetricNum(row.q20, 1)} / <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(row.q50, 1)}</strong> / {formatMetricNum(row.q80, 1)}
                  </span>
                ) : (
                  <span className="text-[var(--si-sup-muted)]">N/D</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Permanent Scientific Guard */}
      <div
        className="text-[9.5px] font-mono text-[var(--pi-text-muted)] px-1"
        data-testid="si-quantile-guard"
      >
        {dataset.scientificGuard}
      </div>
    </div>
  );
}
