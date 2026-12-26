import React from 'react';
import { formatMetricNum, formatSignedDelta, getToneCssVar } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Horizontal Dumbbell Chart (WEB-019 J3).
 * Supports both:
 * - Paired estimator deltas (Pre-Compression → B1, B1 → Contextual)
 * - Direct HOME vs AWAY structural Football Intelligence metrics without league anchors (per-row scales).
 * Zero silent truncation; missing values render explicitly as N/D.
 */
export function DumbbellChart({
  rows = [],
  leftLegend = 'Départ',
  rightLegend = 'Arrivée',
  perRowScale = false,
  testId = 'si-dumbbell-chart'
}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Aucune donnée comparative disponible.
      </div>
    );
  }

  // Group max by family when not perRowScale (so SHOTS & SOT don't share one incompatible scale!)
  const maxByFamily = new Map();
  for (const r of rows) {
    const key = r.family || 'ALL';
    const cur = maxByFamily.get(key) || 1;
    const m = Math.max(
      cur,
      isFiniteNum(r.leftValue) ? r.leftValue : 0,
      isFiniteNum(r.rightValue) ? r.rightValue : 0,
      isFiniteNum(r.referenceValue) ? r.referenceValue : 0
    );
    maxByFamily.set(key, m);
  }

  return (
    <div className="flex flex-col gap-1" data-testid={testId}>
      <div className="flex items-center justify-between text-[9.5px] font-mono text-[var(--pi-text-muted)] px-1">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: perRowScale ? 'var(--si-team-home)' : 'transparent',
                border: `1.5px solid ${perRowScale ? 'var(--si-team-home)' : 'var(--pi-text-secondary)'}`
              }}
            />
            {leftLegend}
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: perRowScale ? 'var(--si-team-away)' : 'var(--pi-tab-active)' }}
            />
            {rightLegend}
          </span>
        </div>
        <span>Δ brut</span>
      </div>

      <div className="flex flex-col divide-y divide-[var(--pi-border-subtle)] rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
        {rows.map(row => {
          const leftOk = isFiniteNum(row.leftValue);
          const rightOk = isFiniteNum(row.rightValue);
          const bothOk = leftOk && rightOk;

          const domainMax = perRowScale
            ? Math.max(1, leftOk ? row.leftValue : 0, rightOk ? row.rightValue : 0) * 1.15
            : (maxByFamily.get(row.family || 'ALL') || 1) * 1.12;

          const trackW = 160;
          const pad = 8;
          const usable = trackW - pad * 2;
          const xOf = v => pad + (Math.max(0, v) / domainMax) * usable;

          const lx = leftOk ? xOf(row.leftValue) : null;
          const rx = rightOk ? xOf(row.rightValue) : null;
          const refX = isFiniteNum(row.referenceValue) ? xOf(row.referenceValue) : null;

          const isTeamMode = Boolean(row.isTeamComparison);
          const state = row.comparativeState;
          const lineColor = isTeamMode
            ? getToneCssVar(state?.dominantTone || 'muted')
            : row.tone === 'warning'
              ? 'var(--si-sup-warning)'
              : row.side === 'HOME'
                ? 'var(--si-team-home)'
                : 'var(--si-team-away)';

          const leftNumColor = isTeamMode
            ? getToneCssVar(state?.homeTone || 'muted')
            : 'var(--pi-text-secondary)';
          const rightNumColor = isTeamMode
            ? getToneCssVar(state?.awayTone || 'muted')
            : row.side === 'HOME'
              ? 'var(--si-team-home)'
              : 'var(--si-team-away)';

          return (
            <div
              key={row.id}
              title={row.tooltip || row.label}
              data-row-id={row.id}
              className="px-2 py-1 flex items-center justify-between gap-2 text-[10.5px]"
            >
              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                <span className="truncate font-medium text-[var(--pi-text-primary)]">{row.label}</span>
                {row.badge && (
                  <span
                    className={`px-1 rounded text-[8.5px] font-mono font-bold shrink-0 ${
                      row.tone === 'warning'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                        : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)] border border-[var(--pi-border-subtle)]'
                    }`}
                  >
                    {row.badge}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                <span
                  className={`w-10 text-right text-[10px] ${isTeamMode && state?.homeTone === 'better' ? 'font-bold' : ''}`}
                  style={{ color: leftNumColor }}
                >
                  {leftOk ? formatMetricNum(row.leftValue, 1) : 'N/D'}
                </span>

                <svg width={trackW} height={16} viewBox={`0 0 ${trackW} 16`} className="shrink-0">
                  <line x1={pad} y1={8} x2={trackW - pad} y2={8} stroke="var(--pi-border-subtle)" strokeWidth={1.5} />
                  {refX !== null && (
                    <line x1={refX} y1={2} x2={refX} y2={14} stroke="var(--pi-text-dim)" strokeWidth={1} strokeDasharray="2 1.5" />
                  )}
                  {bothOk && (
                    <line
                      x1={Math.min(lx, rx)}
                      y1={8}
                      x2={Math.max(lx, rx)}
                      y2={8}
                      stroke={lineColor}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                    />
                  )}
                  {leftOk && (
                    <circle
                      cx={lx}
                      cy={8}
                      r={3.2}
                      fill={isTeamMode ? 'var(--si-team-home)' : 'var(--pi-bg-card)'}
                      stroke={isTeamMode ? 'var(--si-team-home)' : lineColor}
                      strokeWidth={1.6}
                    />
                  )}
                  {rightOk && (
                    <circle
                      cx={rx}
                      cy={8}
                      r={3.5}
                      fill={isTeamMode ? 'var(--si-team-away)' : lineColor}
                      stroke="var(--pi-bg-card)"
                      strokeWidth={0.9}
                    />
                  )}
                  {!bothOk && (
                    <text x={trackW / 2} y={11} textAnchor="middle" fontSize="8" fill="var(--si-sup-muted)">
                      N/D
                    </text>
                  )}
                </svg>

                <span
                  className={`w-10 text-left text-[10px] ${isTeamMode && state?.awayTone === 'better' ? 'font-bold' : ''}`}
                  style={{ color: rightNumColor }}
                >
                  {rightOk ? formatMetricNum(row.rightValue, 1) : 'N/D'}
                </span>

                <span className="w-11 text-right text-[9.5px] text-[var(--pi-text-muted)]">
                  {bothOk ? formatSignedDelta(row.delta, 1) : 'N/D'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
