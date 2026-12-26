import React from 'react';
import { formatMetricNum } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Chronological Time Series Chart (OVERALL / VENUE) (WEB-019 J3).
 * Plots HOME (cobalt) and AWAY (violet) match-by-match series extracted with verified `subject_side` indexing.
 * Loaded strictly on demand for the selected match; never preloads across the RUN.
 */
export function TimeSeriesChart({
  seriesData,
  homeLabel = 'HOME',
  awayLabel = 'AWAY',
  homeRef = null,
  awayRef = null,
  unit = '',
  width = 480,
  height = 156,
  testId = 'si-time-series-chart'
}) {
  const homePts = Array.isArray(seriesData?.homePoints) ? seriesData.homePoints : [];
  const awayPts = Array.isArray(seriesData?.awayPoints) ? seriesData.awayPoints : [];

  if (!seriesData?.available || (homePts.length === 0 && awayPts.length === 0)) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        {seriesData?.reason || 'Aucune série chronologique disponible pour ce scope.'}
      </div>
    );
  }

  const maxLen = Math.max(homePts.length, awayPts.length, 2);
  const allVals = [
    ...homePts.map(p => p.value),
    ...awayPts.map(p => p.value),
    isFiniteNum(homeRef) ? homeRef : null,
    isFiniteNum(awayRef) ? awayRef : null
  ].filter(isFiniteNum);

  const yMin = 0;
  const yMax = Math.max(1, Math.ceil(Math.max(...allVals) * 1.15));

  const padL = 28;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  // Align right-most point to the most recent match (T-1) so sequences of different lengths compare cleanly at recent end
  const xFor = (idx, len) => {
    const offset = maxLen - len;
    const pos = offset + idx;
    return maxLen <= 1 ? padL + plotW / 2 : padL + (pos / (maxLen - 1)) * plotW;
  };
  const yFor = val => padT + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

  const polylineOf = pts =>
    pts.map((p, idx) => `${xFor(idx, pts.length).toFixed(1)},${yFor(p.value).toFixed(1)}`).join(' ');

  const yTicks = [0, Math.round(yMax / 2), yMax];

  return (
    <div
      className="flex flex-col gap-1"
      data-testid={testId}
      data-scope={seriesData.windowScope}
      data-metric={seriesData.metric}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Time Series ${seriesData.family} ${seriesData.windowScope}`}
      >
        {/* Horizontal grid lines */}
        {yTicks.map(tick => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yFor(tick)}
              x2={width - padR}
              y2={yFor(tick)}
              stroke="var(--pi-border-subtle)"
              strokeWidth={0.8}
            />
            <text
              x={padL - 4}
              y={yFor(tick) + 3}
              textAnchor="end"
              fontSize="8.5"
              fontFamily="ui-monospace, monospace"
              fill="var(--pi-text-dim)"
            >
              {tick}
            </text>
          </g>
        ))}

        {/* Venue reference baselines */}
        {isFiniteNum(homeRef) && (
          <line
            x1={padL}
            y1={yFor(homeRef)}
            x2={width - padR}
            y2={yFor(homeRef)}
            stroke="var(--si-team-home)"
            strokeOpacity={0.35}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        )}
        {isFiniteNum(awayRef) && (
          <line
            x1={padL}
            y1={yFor(awayRef)}
            x2={width - padR}
            y2={yFor(awayRef)}
            stroke="var(--si-team-away)"
            strokeOpacity={0.35}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        )}

        {/* HOME line (Cobalt) */}
        {homePts.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--si-team-home)"
            strokeWidth={1.8}
            points={polylineOf(homePts)}
          />
        )}
        {/* AWAY line (Violet) */}
        {awayPts.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--si-team-away)"
            strokeWidth={1.8}
            points={polylineOf(awayPts)}
          />
        )}

        {/* HOME points */}
        {homePts.map((pt, idx) => {
          const cx = xFor(idx, homePts.length);
          const cy = yFor(pt.value);
          return (
            <g key={`h_${pt.matchId}_${idx}`}>
              <title>
                {`${homeLabel} (${pt.date}, ${pt.subjectSide} vs ${pt.opponent}) — Pour: ${pt.ownFor} · Contre: ${pt.ownAgainst} ${unit}`}
              </title>
              <circle cx={cx} cy={cy} r={3.2} fill="var(--si-team-home)" stroke="var(--pi-bg-card)" strokeWidth={1} />
              <text
                x={cx}
                y={cy - 6}
                textAnchor="middle"
                fontSize="8"
                fontFamily="ui-monospace, monospace"
                fontWeight="700"
                fill="var(--si-team-home)"
              >
                {formatMetricNum(pt.value, 0)}
              </text>
            </g>
          );
        })}

        {/* AWAY points */}
        {awayPts.map((pt, idx) => {
          const cx = xFor(idx, awayPts.length);
          const cy = yFor(pt.value);
          return (
            <g key={`a_${pt.matchId}_${idx}`}>
              <title>
                {`${awayLabel} (${pt.date}, ${pt.subjectSide} vs ${pt.opponent}) — Pour: ${pt.ownFor} · Contre: ${pt.ownAgainst} ${unit}`}
              </title>
              <circle cx={cx} cy={cy} r={3.2} fill="var(--si-team-away)" stroke="var(--pi-bg-card)" strokeWidth={1} />
              <text
                x={cx}
                y={cy + 11}
                textAnchor="middle"
                fontSize="8"
                fontFamily="ui-monospace, monospace"
                fontWeight="700"
                fill="var(--si-team-away)"
              >
                {formatMetricNum(pt.value, 0)}
              </text>
            </g>
          );
        })}

        {/* X axis ticks (T-N .. T-1 chronological order) */}
        {Array.from({ length: maxLen }).map((_, i) => {
          const x = maxLen <= 1 ? padL + plotW / 2 : padL + (i / (maxLen - 1)) * plotW;
          const label = `T-${maxLen - i}`;
          return (
            <text
              key={label}
              x={x}
              y={height - 5}
              textAnchor="middle"
              fontSize="8"
              fontFamily="ui-monospace, monospace"
              fill="var(--pi-text-dim)"
            >
              {label}
            </text>
          );
        })}
      </svg>

      {seriesData.metadata && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono text-[var(--pi-text-muted)] px-1">
          <span>
            {homeLabel} ({homePts.length}m) vs {awayLabel} ({awayPts.length}m) · cutoff &lt; {seriesData.metadata.cutoffDateExclusive || '—'}
          </span>
          <span>
            {seriesData.metadata.classification} · {seriesData.metadata.pitStatus || 'PIT_UNVERIFIED'}
          </span>
        </div>
      )}
    </div>
  );
}
