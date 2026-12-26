import React from 'react';
import { formatMetricNum } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Discrete Probability Comparison Chart (WEB-019 J4).
 * Compares HOME (cobalt) vs AWAY (violet) on IDENTICAL absolute half-lines (Over / Under toggle).
 * - Filled circles: NATIVE_PUBLISHED_TEAM_B1
 * - Hollow dashed diamonds: ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED
 * - Explicit gaps when a line is unavailable (ZERO interpolation, ZERO Poisson recalculation).
 */
export function ProbabilityCurveChart({
  data,
  homeLabel = 'HOME',
  awayLabel = 'AWAY',
  width = 560,
  height = 210,
  testId = 'si-probability-curve-chart'
}) {
  const points = Array.isArray(data?.points) ? data.points : [];
  if (points.length === 0) {
    return (
      <div className="p-4 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Aucune ligne de probabilité publiée disponible pour cette famille.
      </div>
    );
  }

  const padL = 42;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xForIdx = idx =>
    points.length <= 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
  const yForProb = p => padT + plotH - Math.max(0, Math.min(1, p)) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1.0];

  // Build ONLY adjacent NATIVE_PUBLISHED_TEAM_B1 visual guide segments
  // (NEVER bridging unavailable gaps OR merging non-published analytical derivations with native points!)
  const buildGuideSegments = (probKey, sourceKey) => {
    const segs = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i][probKey];
      const p2 = points[i + 1][probKey];
      const s1 = points[i][sourceKey];
      const s2 = points[i + 1][sourceKey];
      if (
        isFiniteNum(p1) &&
        isFiniteNum(p2) &&
        s1 === 'NATIVE_PUBLISHED_TEAM_B1' &&
        s2 === 'NATIVE_PUBLISHED_TEAM_B1'
      ) {
        segs.push({
          key: `${i}_${i + 1}`,
          x1: xForIdx(i),
          y1: yForProb(p1),
          x2: xForIdx(i + 1),
          y2: yForProb(p2)
        });
      }
    }
    return segs;
  };

  const homeSegs = buildGuideSegments('homeProb', 'homeSource');
  const awaySegs = buildGuideSegments('awayProb', 'awaySource');

  return (
    <div
      className="w-full flex flex-col gap-1.5"
      data-testid={testId}
      data-family={data.family}
      data-side-mode={data.sideMode}
      data-line-count={points.length}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] px-1">
        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--si-team-home)' }}>
            ● {homeLabel} (λ={formatMetricNum(data.homeLambda, 2)})
          </span>
          <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--si-team-away)' }}>
            ● {awayLabel} (λ={formatMetricNum(data.awayLambda, 2)})
          </span>
          <span className="text-[var(--pi-text-muted)]">● Natif B1 publié · ◇ Dérivé non publié</span>
        </div>
        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
          {data.producer} · {data.sideMode}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Comparaison probabilités discrètes ${data.family} ${data.sideMode}`}
      >
        {/* Horizontal probability grid */}
        {yTicks.map(t => (
          <g key={t}>
            <line
              x1={padL}
              y1={yForProb(t)}
              x2={width - padR}
              y2={yForProb(t)}
              stroke={t === 0.5 ? 'var(--pi-border-strong)' : 'var(--pi-border-subtle)'}
              strokeWidth={t === 0.5 ? 1.1 : 0.75}
              strokeDasharray={t === 0.5 ? '4 3' : undefined}
            />
            <text
              x={padL - 6}
              y={yForProb(t) + 3}
              textAnchor="end"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fill="var(--pi-text-dim)"
            >
              {Math.round(t * 100)}%
            </text>
          </g>
        ))}

        {/* Vertical discrete half-line guides */}
        {points.map((pt, idx) => {
          const x = xForIdx(idx);
          return (
            <g key={pt.lineKey}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--pi-border-subtle)" strokeWidth={0.7} />
              <text
                x={x}
                y={padT + plotH + 15}
                textAnchor="middle"
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
                fill="var(--pi-text-secondary)"
              >
                {data.sideMode === 'OVER' ? `>${pt.lineKey}` : `<${pt.lineKey}`}
              </text>
            </g>
          );
        })}

        {/* Dotted visual guide segments (explicitly non-interpolative) */}
        {homeSegs.map(s => (
          <line
            key={`hs_${s.key}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="var(--si-team-home)"
            strokeOpacity={0.5}
            strokeWidth={1.3}
            strokeDasharray="3 3"
          />
        ))}
        {awaySegs.map(s => (
          <line
            key={`as_${s.key}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="var(--si-team-away)"
            strokeOpacity={0.5}
            strokeWidth={1.3}
            strokeDasharray="3 3"
          />
        ))}

        {/* Discrete HOME & AWAY points */}
        {points.map((pt, idx) => {
          const x = xForIdx(idx);
          const renderPoint = (prob, source, sideColor, teamName, yLabelOffset) => {
            if (!isFiniteNum(prob)) return null;
            const y = yForProb(prob);
            const isNative = source === 'NATIVE_PUBLISHED_TEAM_B1';
            return (
              <g data-line={pt.lineKey} data-source={source}>
                <title>
                  {`${teamName} · ${data.sideMode} ${pt.lineKey} : ${(prob * 100).toFixed(2)}% (${source})`}
                </title>
                {isNative ? (
                  <circle cx={x} cy={y} r={4.2} fill={sideColor} stroke="var(--pi-bg-card)" strokeWidth={1.2} />
                ) : (
                  <polygon
                    points={`${x},${y - 5} ${x + 5},${y} ${x},${y + 5} ${x - 5},${y}`}
                    fill="var(--pi-bg-card)"
                    stroke={sideColor}
                    strokeWidth={1.6}
                    strokeDasharray="2 1"
                  />
                )}
                <text
                  x={x}
                  y={y + yLabelOffset}
                  textAnchor="middle"
                  fontSize="8"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontWeight="700"
                  fill={sideColor}
                >
                  {(prob * 100).toFixed(0)}%
                </text>
              </g>
            );
          };

          return (
            <g key={`pts_${pt.lineKey}`}>
              {renderPoint(pt.homeProb, pt.homeSource, 'var(--si-team-home)', homeLabel, -8)}
              {renderPoint(pt.awayProb, pt.awaySource, 'var(--si-team-away)', awayLabel, 14)}
            </g>
          );
        })}
      </svg>

      <div className="text-[9.5px] text-[var(--pi-text-muted)] px-1" data-testid="si-probability-guard">
        {data.guard}
      </div>
    </div>
  );
}
