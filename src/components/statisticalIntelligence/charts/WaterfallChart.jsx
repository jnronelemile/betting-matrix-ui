import React from 'react';
import { formatMetricNum, formatSignedDelta } from '../../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Pure SVG Waterfall Chart (WEB-019 J4).
 * Strictly unit-pure: used for MD-1 Intensity Chains OR MD-2 Total Reconciliation.
 * Visually distinguishes SOURCE, COUNTERFACTUAL (dashed outline), SATURATION, BASELINE, and PUBLISHED stages.
 * Never mixes Z-scores into intensity units (use ZScoreTransformTrack below for dimensionless σ!).
 */
export function WaterfallChart({
  steps = [],
  unit = '',
  referenceAnchor = null,
  referenceLabel = 'Ancre de référence',
  referenceTooltip = '',
  comparisonValue = null,
  comparisonLabel = 'λ publié',
  yDomainMax = null,
  side = null, // 'HOME' | 'AWAY' | null
  height = 190,
  testId = 'si-waterfall-chart'
}) {
  const validSteps = (Array.isArray(steps) ? steps : []).filter(s => isFiniteNum(s?.value));
  if (validSteps.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Étapes indisponibles pour ce graphique.
      </div>
    );
  }

  const hasAnchor = isFiniteNum(referenceAnchor);
  const anchorDelta =
    hasAnchor && isFiniteNum(comparisonValue) ? comparisonValue - referenceAnchor : null;
  const hasSaturationStep = validSteps.some(s => s.kind === 'SATURATION');

  const allVals = [
    ...validSteps.map(s => s.value),
    hasAnchor ? referenceAnchor : 0,
    isFiniteNum(comparisonValue) ? comparisonValue : 0
  ];
  const localMax = Math.max(1, Math.max(...allVals) * 1.18);
  const yMax = isFiniteNum(yDomainMax) ? Math.max(yDomainMax, localMax) : localMax;

  const padL = 36;
  const padR = hasAnchor ? 84 : 16;
  const padT = 24;
  const padB = 38;
  const svgW = Math.max(410, validSteps.length * 76 + padL + padR);
  const svgH = height;
  const plotW = svgW - padL - padR;
  const plotRight = padL + plotW;
  const plotH = svgH - padT - padB;
  const slotW = plotW / validSteps.length;
  const barW = Math.max(24, Math.min(44, slotW - 14));

  const yOf = val => padT + plotH - (Math.max(0, val) / yMax) * plotH;
  const anchorY = hasAnchor ? yOf(referenceAnchor) : null;
  const badgeH = 18;
  const badgeW = 68;
  const badgeX = plotRight + 8;
  const badgeCenterY = hasAnchor
    ? Math.max(padT + badgeH / 2, Math.min(padT + plotH - badgeH / 2, anchorY))
    : null;
  const badgeY = badgeCenterY !== null ? badgeCenterY - badgeH / 2 : null;
  const teamAccent =
    side === 'HOME'
      ? 'var(--si-team-home)'
      : side === 'AWAY'
        ? 'var(--si-team-away)'
        : 'var(--pi-tab-active)';

  const styleForKind = kind => {
    switch (kind) {
      case 'HOME_PART':
        return { fill: 'var(--si-team-home)', opacity: 0.78, stroke: 'var(--si-team-home)', strokeWidth: 1.2 };
      case 'AWAY_PART':
        return { fill: 'var(--si-team-away)', opacity: 0.78, stroke: 'var(--si-team-away)', strokeWidth: 1.2 };
      case 'SOURCE':
        return { fill: teamAccent, opacity: 0.42, stroke: teamAccent, strokeWidth: 1.2 };
      case 'COUNTERFACTUAL':
        return { fill: teamAccent, opacity: 0.14, stroke: teamAccent, strokeWidth: 1.4, dash: '3.5 2' };
      case 'SATURATION':
        return { fill: 'var(--si-sup-warning)', opacity: 0.22, stroke: 'var(--si-sup-warning)', strokeWidth: 1.6, dash: '3.5 2' };
      case 'SUBTOTAL':
      case 'BASELINE':
        return { fill: 'var(--pi-border-strong)', opacity: 0.55, stroke: 'var(--pi-text-secondary)', strokeWidth: 1.2 };
      case 'PUBLISHED':
      default:
        return { fill: teamAccent, opacity: 0.92, stroke: 'var(--pi-text-primary)', strokeWidth: 1.1 };
    }
  };

  const yTicks = [0, yMax / 2, yMax];

  return (
    <div
      className="w-full flex flex-col gap-1.5"
      data-testid={testId}
      data-step-count={validSteps.length}
      data-y-max={yMax.toFixed(4)}
      data-has-anchor={hasAnchor ? 'true' : 'false'}
    >
      {/* Explicit Reference & Alert Distinction Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-[10px] px-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          {hasAnchor ? (
            <span
              className="inline-flex items-center gap-1.5 font-medium text-[var(--pi-text-secondary)]"
              title={referenceTooltip || `${referenceLabel} : ${formatMetricNum(referenceAnchor, 3)} ${unit}`}
              data-testid={`${testId}-anchor-legend`}
            >
              <svg width={18} height={8} viewBox="0 0 18 8" aria-hidden="true" className="shrink-0">
                <line
                  x1={0}
                  y1={4}
                  x2={18}
                  y2={4}
                  stroke="var(--si-ref-anchor)"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />
              </svg>
              <span>{referenceLabel} :</span>
              <span
                className="font-mono tabular-nums font-bold px-1.5 py-px rounded border"
                style={{
                  color: 'var(--si-ref-anchor)',
                  backgroundColor: 'var(--si-ref-anchor-bg)',
                  borderColor: 'var(--si-ref-anchor-border)'
                }}
              >
                {formatMetricNum(referenceAnchor, 2)}{unit ? ` ${unit}` : ''}
              </span>
            </span>
          ) : (
            <span className="text-[var(--pi-text-dim)] italic">Référence non publiée</span>
          )}

          {isFiniteNum(anchorDelta) && (
            <span
              className="font-mono tabular-nums text-[9.5px] px-1.5 py-px rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]"
              title={`Écart descriptif signé : ${comparisonLabel} (${formatMetricNum(comparisonValue, 3)}) − ${referenceLabel} (${formatMetricNum(referenceAnchor, 3)})`}
              data-testid={`${testId}-anchor-delta`}
            >
              {comparisonLabel} − réf. : <strong>{formatSignedDelta(anchorDelta, 2)}</strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[9px] text-[var(--pi-text-muted)] shrink-0">
          {hasAnchor && <span>Référence statistique (non une alerte)</span>}
          {hasSaturationStep && (
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--si-sup-warning)' }}>
              <span className="w-2.5 h-2 rounded-[2px] border border-dashed" style={{ borderColor: 'var(--si-sup-warning)' }} />
              Alerte / saturation
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Waterfall ${unit} (${validSteps.length} étapes)${hasAnchor ? `, ${referenceLabel} ${formatMetricNum(referenceAnchor, 2)}` : ''}`}
      >
        {/* Horizontal grid */}
        {yTicks.map((t, idx) => (
          <g key={idx}>
            <line x1={padL} y1={yOf(t)} x2={plotRight} y2={yOf(t)} stroke="var(--pi-border-subtle)" strokeWidth={0.8} />
            <text
              x={padL - 5}
              y={yOf(t) + 3}
              textAnchor="end"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fill="var(--pi-text-dim)"
            >
              {t.toFixed(t >= 10 ? 0 : 1)}
            </text>
          </g>
        ))}

        {/* Step connectors + bars (drawn below reference line so anchor remains traceable) */}
        {validSteps.map((step, idx) => {
          const cx = padL + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const yTop = yOf(step.value);
          const barH = Math.max(2, padT + plotH - yTop);
          const st = styleForKind(step.kind);

          const prevStep = idx > 0 ? validSteps[idx - 1] : null;
          const prevRight = idx > 0 ? padL + (idx - 1) * slotW + slotW / 2 + barW / 2 : null;
          const showConnector = prevStep && step.kind !== 'AWAY_PART' && step.kind !== 'SUBTOTAL';

          const deltaText =
            isFiniteNum(step.delta) && Math.abs(step.delta) >= 0.005
              ? formatSignedDelta(step.delta, 2)
              : null;

          return (
            <g key={step.id} data-step-id={step.id} data-kind={step.kind}>
              <title>
                {`${step.label}: ${formatMetricNum(step.value, 3)} ${unit}${isFiniteNum(step.delta) ? ` (Δ ${formatSignedDelta(step.delta, 3)})` : ''}${step.note ? `\n${step.note}` : ''}`}
              </title>

              {showConnector && (
                <line
                  x1={prevRight}
                  y1={yOf(prevStep.value)}
                  x2={x}
                  y2={yOf(prevStep.value)}
                  stroke="var(--pi-border-strong)"
                  strokeWidth={0.9}
                  strokeDasharray="2 2"
                />
              )}

              <rect
                x={x}
                y={yTop}
                width={barW}
                height={barH}
                rx={2.5}
                fill={st.fill}
                fillOpacity={st.opacity}
                stroke={st.stroke}
                strokeWidth={st.strokeWidth}
                strokeDasharray={st.dash}
              />

              {/* Step label */}
              <text
                x={cx}
                y={padT + plotH + 13}
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="system-ui, -apple-system, sans-serif"
                fontWeight="600"
                fill="var(--pi-text-secondary)"
              >
                {step.shortLabel || step.label}
              </text>

              {/* Step delta or counterfactual tag */}
              <text
                x={cx}
                y={padT + plotH + 25}
                textAnchor="middle"
                fontSize="8"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill={
                  step.kind === 'SATURATION'
                    ? 'var(--si-sup-warning)'
                    : deltaText
                      ? 'var(--pi-text-muted)'
                      : 'var(--pi-text-dim)'
                }
              >
                {deltaText || (step.isCounterfactual ? 'contref.' : step.kind === 'PUBLISHED' ? 'publié' : '')}
              </text>
            </g>
          );
        })}

        {/* High-contrast Amber Reference Anchor line + Right-Gutter Badge (zero collision with bar values!) */}
        {hasAnchor && (
          <g data-testid={`${testId}-anchor-line`}>
            <title>
              {referenceTooltip || `${referenceLabel}: ${formatMetricNum(referenceAnchor, 3)} ${unit} (référence statistique, non une alerte)`}
            </title>
            <line
              x1={padL}
              y1={anchorY}
              x2={plotRight}
              y2={anchorY}
              stroke="var(--si-ref-anchor)"
              strokeWidth={1.85}
              strokeDasharray="6 4"
            />
            <circle
              cx={plotRight}
              cy={anchorY}
              r={2.5}
              fill="var(--si-ref-anchor)"
            />
            <line
              x1={plotRight}
              y1={anchorY}
              x2={badgeX}
              y2={badgeCenterY}
              stroke="var(--si-ref-anchor)"
              strokeWidth={1.2}
            />
            <rect
              x={badgeX}
              y={badgeY}
              width={badgeW}
              height={badgeH}
              rx={4}
              fill="var(--si-ref-anchor-bg)"
              stroke="var(--si-ref-anchor-border)"
              strokeWidth={1.15}
            />
            <text
              x={badgeX + badgeW / 2}
              y={badgeCenterY + 3}
              textAnchor="middle"
              fontSize="8.8"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontWeight="700"
              fill="var(--si-ref-anchor)"
            >
              Réf. {formatMetricNum(referenceAnchor, 2)}
            </text>
          </g>
        )}

        {/* Exact bar numeric values drawn on top with card-colored halo so anchor line never obscures digits */}
        {validSteps.map((step, idx) => {
          const cx = padL + idx * slotW + slotW / 2;
          const yTop = yOf(step.value);
          return (
            <text
              key={`val_${step.id}`}
              x={cx}
              y={yTop - 5}
              textAnchor="middle"
              fontSize="9"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontWeight="700"
              fill="var(--pi-text-primary)"
              stroke="var(--pi-bg-card)"
              strokeWidth={3.2}
              strokeLinejoin="round"
              style={{ paintOrder: 'stroke' }}
            >
              {formatMetricNum(step.value, 2)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Separate dimensionless Z-Score Transformation Track (strictly isolated from intensity units & std units!).
 * Plots Z before clip -> Z after clip -> Z shrink/round -> Z Tactical Gold -> Z V9, with explicit ±cap markers.
 */
export function ZScoreTransformTrack({
  homeZSteps = [],
  awayZSteps = [],
  cap = 2.0,
  homeLabel = 'HOME',
  awayLabel = 'AWAY',
  testId = 'si-z-transform-track'
}) {
  const rows = (Array.isArray(homeZSteps) ? homeZSteps : []).map((hs, idx) => ({
    id: hs.id,
    label: hs.label,
    homeZ: hs.value,
    awayZ: awayZSteps[idx]?.value ?? null
  }));

  if (rows.length === 0) {
    return null;
  }

  const allZ = rows.flatMap(r => [r.homeZ, r.awayZ]).filter(isFiniteNum);
  const absMax = Math.max(cap + 0.5, ...allZ.map(v => Math.abs(v)) ) * 1.08;

  const trackW = 240;
  const pad = 12;
  const usable = trackW - pad * 2;
  const xOf = z => pad + ((z + absMax) / (2 * absMax)) * usable;
  const xZero = xOf(0);
  const xCapNeg = xOf(-cap);
  const xCapPos = xOf(cap);

  return (
    <div
      className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] overflow-hidden"
      data-testid={testId}
    >
      <div className="px-2.5 py-1.5 border-b border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="font-bold text-[var(--pi-text-primary)]">
          Chaîne de transformation Z-Score (grandeur sans dimension · isolée des intensités et écarts-types)
        </span>
        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
          Cap mathématique : ±{cap.toFixed(1)} · échelle ±{absMax.toFixed(1)} (sans dimension)
        </span>
      </div>

      <div className="divide-y divide-[var(--pi-border-subtle)]">
        {rows.map(row => {
          const hOk = isFiniteNum(row.homeZ);
          const aOk = isFiniteNum(row.awayZ);
          return (
            <div key={row.id} className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
              <span className="min-w-[165px] font-medium text-[var(--pi-text-secondary)]">{row.label}</span>

              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="w-14 text-right text-[10px] font-semibold" style={{ color: 'var(--si-team-home)' }}>
                  {hOk ? formatSignedDelta(row.homeZ, 3) : 'N/D'}
                </span>

                <svg width={trackW} height={18} viewBox={`0 0 ${trackW} 18`} className="shrink-0 overflow-visible">
                  <line x1={pad} y1={9} x2={trackW - pad} y2={9} stroke="var(--pi-border-subtle)" strokeWidth={1.5} />
                  {/* Zero center */}
                  <line x1={xZero} y1={2} x2={xZero} y2={16} stroke="var(--pi-border-strong)" strokeWidth={1.2} />
                  {/* ±cap markers */}
                  <line x1={xCapNeg} y1={2} x2={xCapNeg} y2={16} stroke="var(--si-sup-warning)" strokeWidth={1} strokeDasharray="2 1.5" />
                  <line x1={xCapPos} y1={2} x2={xCapPos} y2={16} stroke="var(--si-sup-warning)" strokeWidth={1} strokeDasharray="2 1.5" />

                  {hOk && (
                    <g>
                      <title>{`${homeLabel} · ${row.label}: ${formatSignedDelta(row.homeZ, 4)} (sans dimension)`}</title>
                      <circle cx={xOf(row.homeZ)} cy={6.5} r={3.6} fill="var(--si-team-home)" stroke="var(--pi-bg-card)" strokeWidth={1} />
                    </g>
                  )}
                  {aOk && (
                    <g>
                      <title>{`${awayLabel} · ${row.label}: ${formatSignedDelta(row.awayZ, 4)} (sans dimension)`}</title>
                      <circle cx={xOf(row.awayZ)} cy={11.5} r={3.6} fill="var(--si-team-away)" stroke="var(--pi-bg-card)" strokeWidth={1} />
                    </g>
                  )}
                </svg>

                <span className="w-14 text-left text-[10px] font-semibold" style={{ color: 'var(--si-team-away)' }}>
                  {aOk ? formatSignedDelta(row.awayZ, 3) : 'N/D'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
