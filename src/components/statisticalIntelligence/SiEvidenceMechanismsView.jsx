import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  GitCompare,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { SS3G_FAMILIES } from '../../utils/statisticalIntelligenceLoader';
import { loadSeriesV9DiagnosticForMatch } from '../../utils/seriesV9DiagnosticLoader';
import {
  buildComparativeMultipliersProfile,
  buildCrossFamilyIntelligence,
  buildCrossMatchScatterDataset,
  buildEvidenceConvergenceMatrix,
  buildLineDepthAndContradictions,
  buildMechanismInteractions,
  buildNativeMechanismsComparison,
  buildSeriesVsV9Comparison,
  buildSuperSignalInspector,
  EVIDENCE_PERSPECTIVES,
  MULTIPLIER_STATES
} from '../../utils/statisticalIntelligenceEvidence';
import {
  DEPTH_5B_STATUS_META,
  formatMetricNum,
  formatMultiplierDeltaFrom1,
  formatMultiplierFactor,
  formatSignalGateMechanismLabel,
  formatSignalGateReason,
  formatSignedDelta,
  getNativeMechanismMeta,
  getSignalGateGraduationMeta,
  MULTIPLIER_STATE_META,
  NATIVE_SCOPE_STATE_META,
  SIGNAL_ORIGIN_META
} from '../../utils/statisticalIntelligencePresentation';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiFilterChip,
  PiSecondaryButton,
  PiSurfacePanel,
  PiWarningBadge
} from '../predictionIntelligence/piPrimitives';
import { EvidenceConvergenceHeatmap } from './charts/EvidenceConvergenceHeatmap';
import { ScatterPlot } from './charts/ScatterPlot';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

function formatPct(prob, digits = 1) {
  if (!isFiniteNum(prob)) return 'N/D';
  return `${(prob * 100).toFixed(digits)}%`;
}

/**
 * Pure SVG Diverging Multipliers Chart centered on 1.00 (WEB-019 J5 — P0).
 * Plots ONLY genuine neutral-at-1.00 Goals L4 multipliers (never mixing z-scores, ratios or counters).
 * - > 1.00: mechanical amplification (--si-mult-amp)
 * - < 1.00: mechanical attenuation (--si-mult-att)
 * - = 1.00: mechanical neutrality (--si-sup-equal)
 * - Neutralized: amber marker (--si-sup-warning)
 * - HOME-only (Home Fortress): explicit N/A for AWAY (never invents symmetric AWAY value).
 */
function DivergingMultipliersChart({
  profile,
  homeLabel = 'HOME',
  awayLabel = 'AWAY',
  selectedRowId = '',
  onSelectRow = null
}) {
  const rows = Array.isArray(profile?.allRows) ? profile.allRows : [];
  if (rows.length === 0) return null;

  const width = 720;
  const rowH = 38;
  const padT = 30;
  const padB = 26;
  const padL = 160;
  const padR = 140;
  const plotW = width - padL - padR;
  const centerX = padL + plotW / 2;
  const maxDev = Math.max(0.05, profile.maxAbsDeviationFrom1 || 0.05);
  const scaleSpan = maxDev * 1.18;
  const height = padT + rows.length * rowH + padB;

  const xForFactor = factor => {
    const dev = Math.max(-scaleSpan, Math.min(scaleSpan, factor - 1.0));
    return centerX + (dev / scaleSpan) * (plotW / 2);
  };

  const ticks = [-scaleSpan, -scaleSpan / 2, 0, scaleSpan / 2, scaleSpan];

  return (
    <div className="w-full overflow-x-auto" data-testid="si-diverging-multipliers-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block select-none min-w-[540px]"
        role="img"
        aria-label="Graphique divergent des multiplicateurs Goals L4 centré sur 1.00"
      >
        {/* Top scale header — strictly non-overlapping left / center / right anchors */}
        <text
          x={padL}
          y={15}
          textAnchor="start"
          fontSize="9"
          fontWeight="700"
          fill="var(--si-mult-att)"
        >
          ← Atténuation (&lt; 1.00)
        </text>
        <rect
          x={centerX - 30}
          y={4}
          width={60}
          height={15}
          rx={3}
          fill="var(--si-ref-anchor-bg)"
          stroke="var(--si-ref-anchor-border)"
          strokeWidth={0.9}
        />
        <text
          x={centerX}
          y={14.5}
          textAnchor="middle"
          fontSize="9"
          fontWeight="800"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fill="var(--si-ref-anchor)"
        >
          Réf. 1.00
        </text>
        <text
          x={padL + plotW}
          y={15}
          textAnchor="end"
          fontSize="9"
          fontWeight="700"
          fill="var(--si-mult-amp)"
        >
          Amplification (&gt; 1.00) →
        </text>

        {/* Vertical ticks */}
        {ticks.map((d, i) => {
          const x = xForFactor(1.0 + d);
          const isCenter = Math.abs(d) < 1e-9;
          return (
            <g key={i}>
              <line
                x1={x}
                y1={padT - 4}
                x2={x}
                y2={height - padB + 4}
                stroke={isCenter ? 'var(--si-ref-anchor)' : 'var(--pi-border-subtle)'}
                strokeWidth={isCenter ? 1.8 : 0.8}
                strokeDasharray={isCenter ? '5 3' : undefined}
              />
              <text
                x={x}
                y={height - 8}
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill={isCenter ? 'var(--si-ref-anchor)' : 'var(--pi-text-dim)'}
                fontWeight={isCenter ? '700' : '400'}
              >
                {(1.0 + d).toFixed(3)}
              </text>
            </g>
          );
        })}

        {/* Multiplier Rows */}
        {rows.map((row, idx) => {
          const yTop = padT + idx * rowH;
          const yHome = yTop + 12;
          const yAway = yTop + 26;
          const isSelected = selectedRowId === row.id;

          const renderBar = (val, state, y, sideTag, teamColor) => {
            if (state === MULTIPLIER_STATES.HOME_ONLY_NA) {
              return (
                <text
                  x={centerX + 8}
                  y={y + 3}
                  fontSize="8"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fill="var(--si-sup-muted)"
                >
                  A: N/A (exclusivement HOME)
                </text>
              );
            }
            if (state === MULTIPLIER_STATES.ABSENT || !isFiniteNum(val)) return null;

            const xVal = xForFactor(val);
            const barX = Math.min(centerX, xVal);
            const barW = Math.abs(xVal - centerX);
            const meta = MULTIPLIER_STATE_META[state] || MULTIPLIER_STATE_META.NEUTRAL_EXACT;
            const fill = meta.colorVar;

            return (
              <g>
                <title>
                  {`${row.label} (${sideTag}): ${val.toFixed(4)} (${formatMultiplierDeltaFrom1(val)}) · ${meta.label}`}
                </title>
                {/* Team identity pip on left of track */}
                <rect x={padL - 12} y={y - 4} width={6} height={8} rx={1.5} fill={teamColor} />
                {state === MULTIPLIER_STATES.NEUTRALIZED ? (
                  <g>
                    <rect
                      x={centerX - 36}
                      y={y - 5}
                      width={72}
                      height={10}
                      rx={3}
                      fill="var(--si-ev-contra-bg)"
                      stroke="var(--si-sup-warning)"
                      strokeWidth={1}
                    />
                    <text
                      x={centerX}
                      y={y + 2.5}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fill="var(--si-sup-warning)"
                    >
                      NEUTRALISÉ (1.00)
                    </text>
                  </g>
                ) : state === MULTIPLIER_STATES.NEUTRAL_EXACT ? (
                  <circle cx={centerX} cy={y} r={3.5} fill="var(--si-sup-equal)" />
                ) : (
                  <rect
                    x={barX}
                    y={y - 4.5}
                    width={Math.max(2, barW)}
                    height={9}
                    rx={2}
                    fill={fill}
                    fillOpacity={0.88}
                  />
                )}
              </g>
            );
          };

          return (
            <g
              key={row.id}
              onClick={() => onSelectRow?.(row.id)}
              style={{ cursor: onSelectRow ? 'pointer' : 'default' }}
              data-multiplier-id={row.id}
            >
              <rect
                x={2}
                y={yTop + 1}
                width={width - 4}
                height={rowH - 2}
                rx={4}
                fill={isSelected ? 'var(--pi-bg-row-selected)' : idx % 2 === 1 ? 'var(--pi-bg-row-alt)' : 'transparent'}
                stroke={isSelected ? 'var(--pi-tab-active)' : 'none'}
                strokeWidth={1}
              />
              <text
                x={8}
                y={yTop + 16}
                fontSize="10"
                fontWeight="700"
                fill="var(--pi-text-primary)"
              >
                {row.label.replace(/\s*\([^)]*\)$/, '')}
              </text>
              <text
                x={8}
                y={yTop + 29}
                fontSize="8"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill="var(--pi-text-muted)"
              >
                {row.isNeutralized
                  ? 'Neutralisé L4'
                  : row.isHomeOnly
                    ? 'HOME uniquement'
                    : row.isGlobalStructural
                      ? 'Facteur global'
                      : 'Paire H2H L4'}
              </text>

              {renderBar(row.homeFactor, row.homeState, yHome, homeLabel, 'var(--si-team-home)')}
              {renderBar(row.awayFactor, row.awayState, yAway, awayLabel, 'var(--si-team-away)')}

              {/* Right aligned numeric readout */}
              <text
                x={width - 8}
                y={yHome + 3}
                textAnchor="end"
                fontSize="8.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
                fill={MULTIPLIER_STATE_META[row.homeState]?.colorVar || 'var(--pi-text-muted)'}
              >
                {row.isAwayStructuralOnly
                  ? 'H: —'
                  : row.isGlobalStructural
                    ? `G: ${formatMultiplierFactor(row.homeFactor)}`
                    : `H: ${formatMultiplierFactor(row.homeFactor)} (${formatMultiplierDeltaFrom1(row.homeFactor)})`}
              </text>
              <text
                x={width - 8}
                y={yAway + 3}
                textAnchor="end"
                fontSize="8.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
                fill={MULTIPLIER_STATE_META[row.awayState]?.colorVar || 'var(--pi-text-muted)'}
              >
                {row.isHomeOnly
                  ? 'A: HOME seul.'
                  : row.isGlobalStructural
                    ? ''
                    : `A: ${formatMultiplierFactor(row.awayFactor)} (${formatMultiplierDeltaFrom1(row.awayFactor)})`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Pure SVG Series vs V9 Curve on identical absolute half-lines (WEB-019 J5 — P0).
 * Strictly separates OVER vs UNDER and NEVER interpolates or recalculates probabilities.
 */
function SeriesVsV9CurveChart({ points = [], direction = 'OVER', family = 'SHOTS', side = 'HOME', scope = 'VENUE' }) {
  if (!Array.isArray(points) || points.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid="si-series-v9-curve">
        Aucune ligne absolue compatible disponible pour tracer la courbe Series vs V9.
      </div>
    );
  }

  const width = 620;
  const height = 215;
  const padL = 44;
  const padR = 26;
  const padT = 24;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xForIdx = idx =>
    points.length <= 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
  const yForProb = p => padT + plotH - Math.max(0, Math.min(1, p)) * plotH;
  const sideColor = side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)';

  return (
    <div className="w-full" data-testid="si-series-v9-curve" data-direction={direction} data-point-count={points.length}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono px-1 mb-1">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-bold" style={{ color: sideColor }}>
            ● Probabilité native V9 ({direction})
          </span>
          <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--si-ref-anchor)' }}>
            ■ Fréquence historique Series qualifiée ({scope})
          </span>
        </div>
        <span className="text-[var(--pi-text-muted)]">
          {family} · {side} · {direction} (lignes absolues identiques)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Courbe Series vs V9 ${family} ${side} ${direction}`}
      >
        {[0, 0.25, 0.5, 0.75, 1.0].map(t => (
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

        {/* Vertical guides for each exact half-line */}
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
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill="var(--pi-text-secondary)"
              >
                {direction === 'OVER' ? `>${pt.lineKey}` : `<${pt.lineKey}`}
              </text>
            </g>
          );
        })}

        {/* Dotted guide connecting V9 native points (strictly visual) */}
        {points.map((pt, idx) => {
          if (idx === points.length - 1) return null;
          const next = points[idx + 1];
          if (!isFiniteNum(pt.nativeProb) || !isFiniteNum(next.nativeProb)) return null;
          return (
            <line
              key={`v9seg_${idx}`}
              x1={xForIdx(idx)}
              y1={yForProb(pt.nativeProb)}
              x2={xForIdx(idx + 1)}
              y2={yForProb(next.nativeProb)}
              stroke={sideColor}
              strokeOpacity={0.55}
              strokeWidth={1.4}
              strokeDasharray="3 3"
            />
          );
        })}

        {/* Gap connectors + Discrete Points */}
        {points.map((pt, idx) => {
          const x = xForIdx(idx);
          const hasV9 = isFiniteNum(pt.nativeProb);
          const hasHist = isFiniteNum(pt.historicalFreq);
          const yV9 = hasV9 ? yForProb(pt.nativeProb) : null;
          const yHist = hasHist ? yForProb(pt.historicalFreq) : null;

          return (
            <g key={`pt_${pt.lineKey}`}>
              {hasV9 && hasHist && (
                <line
                  x1={x}
                  y1={yV9}
                  x2={x}
                  y2={yHist}
                  stroke="var(--si-ref-anchor)"
                  strokeWidth={1.6}
                  strokeOpacity={0.75}
                />
              )}
              {hasV9 && (
                <g>
                  <title>{`V9 Natif ${direction} ${pt.lineKey} : ${(pt.nativeProb * 100).toFixed(2)}%`}</title>
                  <circle cx={x} cy={yV9} r={4.4} fill={sideColor} stroke="var(--pi-bg-card)" strokeWidth={1.2} />
                  <text
                    x={x}
                    y={yV9 + (hasHist && yHist < yV9 ? 14 : -8)}
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill={sideColor}
                  >
                    {(pt.nativeProb * 100).toFixed(0)}%
                  </text>
                </g>
              )}
              {hasHist && (
                <g>
                  <title>{`Series ${direction} ${pt.lineKey} : ${pt.successes}/${pt.window} (${(pt.historicalFreq * 100).toFixed(1)}%) · Δ=${isFiniteNum(pt.gapPp) ? (pt.gapPp >= 0 ? '+' : '') + pt.gapPp.toFixed(1) + 'pp' : 'N/D'}`}</title>
                  <rect
                    x={x - 4.5}
                    y={yHist - 4.5}
                    width={9}
                    height={9}
                    rx={1.5}
                    fill="var(--si-ref-anchor)"
                    stroke="var(--pi-bg-card)"
                    strokeWidth={1.2}
                  />
                  <text
                    x={x}
                    y={yHist + (hasV9 && yHist >= yV9 ? 14 : -9)}
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill="var(--si-ref-anchor)"
                  >
                    {pt.successes}/{pt.window}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * WEB-019 J5 — Evidence, Mechanisms & Comparative Intelligence Workspace View.
 * Integrated directly inside Match Investigation (never a 4th main tab).
 *
 * Strict Rules of Hooks compliance: ALL hooks are declared unconditionally before any return.
 */
export function SiEvidenceMechanismsView({
  selectedLedgerRow = null,
  selectedDetailedJoin = null,
  loadedLeagues = {},
  coreSession = null,
  index = null,
  focusedFamily = 'ALL',
  onChangeFocusedFamily = null,
  onSelectMatchById = null,
  activePerspective: controlledPerspective = null,
  onChangePerspective = null,
  initialSeriesV9State = null
}) {
  const [internalPerspective, setInternalPerspective] = useState('convergence');
  const activePerspective = controlledPerspective || internalPerspective;
  const setPerspective = useCallback(
    p => {
      if (onChangePerspective) onChangePerspective(p);
      else setInternalPerspective(p);
    },
    [onChangePerspective]
  );

  // Perspective-local interactive controls (ALL hooks declared unconditionally at top!)
  const [convScopeFilter, setConvScopeFilter] = useState('ALL');
  const [showScatter, setShowScatter] = useState(false);
  const [scatterX, setScatterX] = useState('fcr_home');
  const [scatterY, setScatterY] = useState('corners_ctx_gap');

  const [selectedMultiplierId, setSelectedMultiplierId] = useState('trg_quality');
  const [expandedMechIds, setExpandedMechIds] = useState({});

  const [depthScopeFilter, setDepthScopeFilter] = useState('ALL');
  const [depthDirFilter, setDepthDirFilter] = useState('ALL');
  const [depthZoneFilter, setDepthZoneFilter] = useState('ALL');
  const [depthStatusFilter, setDepthStatusFilter] = useState('ALL');
  const [contradictionCategoryFilter, setContradictionCategoryFilter] = useState('ALL');

  const [seriesSideFilter, setSeriesSideFilter] = useState('HOME');
  const [seriesScopeFilter, setSeriesScopeFilter] = useState('VENUE');
  const [seriesRoleFilter, setSeriesRoleFilter] = useState('TARGET_OWN_COUNTS');
  const [seriesCurveDir, setSeriesCurveDir] = useState('OVER');
  const [showSeriesUnavailable, setShowSeriesUnavailable] = useState(false);

  const [signalOriginFilter, setSignalOriginFilter] = useState('ALL');
  const [signalGradFilter, setSignalGradFilter] = useState('ALL');

  // On-demand Series↔V9 diagnostic loader state with stale-response epoch guard
  const [seriesV9State, setSeriesV9State] = useState(
    initialSeriesV9State || {
      matchId: '',
      status: 'IDLE',
      available: false,
      matched: false,
      reason: null,
      indexMeta: null,
      leagueMeta: null,
      matchDiagnostic: null,
      refusal: null
    }
  );
  const seriesV9EpochRef = useRef(0);
  const seriesV9CacheRef = useRef(new Map());

  const ss3gMatch = selectedDetailedJoin?.ss3gMatch || null;
  const coreMatch = selectedDetailedJoin?.coreMatch || selectedLedgerRow?.coreMatch || null;
  const matchId = selectedLedgerRow?.matchId || ss3gMatch?.match_id || '';
  const sessionKey = `${coreSession?.sessionId || index?.run_id || ''}::${coreSession?.runId || ''}`;
  const cacheKey = matchId ? `${sessionKey}::${matchId}` : '';

  const fixtureParts = (selectedLedgerRow?.fixture || ss3gMatch?.fixture || '').split(' vs ');
  const homeTeamName = fixtureParts[0]?.trim() || 'HOME';
  const awayTeamName = fixtureParts[1]?.trim() || 'AWAY';

  const triggerLoadSeriesV9 = useCallback(
    ({ bypassCache = false } = {}) => {
      if (!coreMatch || !matchId) return;
      if (!bypassCache && seriesV9CacheRef.current.has(cacheKey)) {
        setSeriesV9State(seriesV9CacheRef.current.get(cacheKey));
        return;
      }
      const epoch = ++seriesV9EpochRef.current;
      setSeriesV9State({
        matchId,
        status: 'LOADING',
        available: false,
        matched: false,
        reason: null,
        indexMeta: null,
        leagueMeta: null,
        matchDiagnostic: null,
        refusal: null
      });
      loadSeriesV9DiagnosticForMatch(coreMatch, {
        sessionId: coreSession?.sessionId || index?.run_id || '',
        runId: coreSession?.runId || coreMatch.run_id || '',
        bypassCache
      })
        .then(res => {
          if (epoch !== seriesV9EpochRef.current) return;
          const next = { matchId, ...res };
          if (res.matched) {
            seriesV9CacheRef.current.set(cacheKey, next);
          }
          setSeriesV9State(next);
        })
        .catch(err => {
          if (epoch !== seriesV9EpochRef.current) return;
          setSeriesV9State({
            matchId,
            status: 'LOAD_ERROR',
            available: false,
            matched: false,
            reason: err?.message || String(err),
            indexMeta: null,
            leagueMeta: null,
            matchDiagnostic: null,
            refusal: null
          });
        });
    },
    [coreMatch, matchId, cacheKey, coreSession?.sessionId, coreSession?.runId, index?.run_id]
  );

  // Sync Series↔V9 on match/session change — reset stale match state immediately & load on demand when Series vs V9 tab is active
  useEffect(() => {
    if (initialSeriesV9State && initialSeriesV9State.matchId === matchId) {
      setSeriesV9State(initialSeriesV9State);
      return;
    }
    if (!matchId || !coreMatch) {
      seriesV9EpochRef.current += 1;
      setSeriesV9State({
        matchId: '',
        status: 'IDLE',
        available: false,
        matched: false,
        reason: null,
        indexMeta: null,
        leagueMeta: null,
        matchDiagnostic: null,
        refusal: null
      });
      return;
    }
    if (seriesV9CacheRef.current.has(cacheKey)) {
      setSeriesV9State(seriesV9CacheRef.current.get(cacheKey));
      return;
    }
    if (activePerspective === 'series_v9') {
      triggerLoadSeriesV9();
    } else if (seriesV9State.matchId !== matchId) {
      seriesV9EpochRef.current += 1;
      setSeriesV9State({
        matchId,
        status: 'IDLE',
        available: false,
        matched: false,
        reason: null,
        indexMeta: null,
        leagueMeta: null,
        matchDiagnostic: null,
        refusal: null
      });
    }
  }, [matchId, coreMatch, cacheKey, activePerspective, initialSeriesV9State, triggerLoadSeriesV9]);

  // Synchronous stale-match isolation: never project previous match's Series↔V9 payload even for 1 render frame
  const effectiveSeriesV9State = useMemo(() => {
    if (seriesV9State && seriesV9State.matchId === matchId) return seriesV9State;
    return {
      matchId,
      status: 'IDLE',
      available: false,
      matched: false,
      reason: null,
      indexMeta: null,
      leagueMeta: null,
      matchDiagnostic: null,
      refusal: null
    };
  }, [seriesV9State, matchId]);

  // All pure projections computed via useMemo BEFORE any early return
  const mechComparison = useMemo(
    () => buildNativeMechanismsComparison(ss3gMatch, coreMatch),
    [ss3gMatch, coreMatch]
  );
  const multProfile = useMemo(
    () => buildComparativeMultipliersProfile(ss3gMatch, coreMatch),
    [ss3gMatch, coreMatch]
  );
  const interactions = useMemo(
    () => buildMechanismInteractions(ss3gMatch, coreMatch),
    [ss3gMatch, coreMatch]
  );
  const convergenceMatrix = useMemo(
    () => buildEvidenceConvergenceMatrix(ss3gMatch, coreMatch, effectiveSeriesV9State),
    [ss3gMatch, coreMatch, effectiveSeriesV9State]
  );
  const crossFamily = useMemo(
    () => buildCrossFamilyIntelligence(ss3gMatch),
    [ss3gMatch]
  );
  const depthAndContra = useMemo(
    () => buildLineDepthAndContradictions(ss3gMatch),
    [ss3gMatch]
  );
  const seriesV9View = useMemo(
    () =>
      buildSeriesVsV9Comparison(effectiveSeriesV9State, ss3gMatch, {
        family: focusedFamily,
        side: seriesSideFilter,
        historyScope: seriesScopeFilter,
        role: seriesRoleFilter
      }),
    [effectiveSeriesV9State, ss3gMatch, focusedFamily, seriesSideFilter, seriesScopeFilter, seriesRoleFilter]
  );
  const signalInspector = useMemo(
    () => buildSuperSignalInspector(ss3gMatch),
    [ss3gMatch]
  );
  const scatterDataset = useMemo(
    () =>
      buildCrossMatchScatterDataset(loadedLeagues, scatterX, scatterY, {
        totalPopulation: index?.match_count || 146,
        selectedMatchId: matchId
      }),
    [loadedLeagues, scatterX, scatterY, index?.match_count, matchId]
  );

  const filteredDepthRows = useMemo(() => {
    return (depthAndContra.lineRows || []).filter(r => {
      if (focusedFamily !== 'ALL' && r.family !== focusedFamily) return false;
      if (depthScopeFilter !== 'ALL' && r.scope !== depthScopeFilter) return false;
      if (depthDirFilter !== 'ALL' && r.direction !== depthDirFilter) return false;
      if (depthZoneFilter !== 'ALL' && r.comp5bZone !== depthZoneFilter) return false;
      if (depthStatusFilter !== 'ALL' && r.comp5bStatus !== depthStatusFilter) return false;
      return true;
    });
  }, [depthAndContra.lineRows, focusedFamily, depthScopeFilter, depthDirFilter, depthZoneFilter, depthStatusFilter]);

  const filteredContradictions = useMemo(() => {
    return (depthAndContra.contradictionFeed || []).filter(c => {
      if (focusedFamily !== 'ALL' && c.family !== focusedFamily) return false;
      if (contradictionCategoryFilter !== 'ALL' && c.category !== contradictionCategoryFilter) return false;
      return true;
    });
  }, [depthAndContra.contradictionFeed, focusedFamily, contradictionCategoryFilter]);

  const filteredSignals = useMemo(() => {
    return (signalInspector.signals || []).filter(s => {
      if (signalOriginFilter !== 'ALL' && s.origin !== signalOriginFilter) return false;
      if (signalGradFilter === 'NEAR_MISS') return s.isNearMiss;
      if (signalGradFilter !== 'ALL' && s.graduationLevel !== signalGradFilter) return false;
      return true;
    });
  }, [signalInspector.signals, signalOriginFilter, signalGradFilter]);

  const selectedMultRow = useMemo(
    () => multProfile.allRows.find(r => r.id === selectedMultiplierId) || multProfile.pairedRows[0] || null,
    [multProfile, selectedMultiplierId]
  );

  // Early return ONLY after every single hook above!
  if (!selectedLedgerRow || !ss3gMatch) {
    return (
      <PiSurfacePanel className="p-4 text-xs text-[var(--pi-text-muted)]" data-testid="si-evidence-empty">
        Sélectionnez une rencontre chargée pour ouvrir Evidence &amp; Mechanisms.
      </PiSurfacePanel>
    );
  }

  const toggleMechExpand = id =>
    setExpandedMechIds(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="flex flex-col gap-2" data-testid="si-evidence-mechanisms-view" data-perspective={activePerspective}>
      {/* Internal 8-Perspective Navigation Bar (no 4th top-level tab!) */}
      <div className="si-evidence-subnav" role="tablist" aria-label="Perspectives Evidence & Mechanisms">
        {EVIDENCE_PERSPECTIVES.map((p, idx) => (
          <PiFilterChip
            key={p.id}
            selected={activePerspective === p.id}
            onClick={() => setPerspective(p.id)}
            data-testid={`si-ev-tab-${p.id}`}
            title={p.label}
          >
            {idx + 1}. {p.shortLabel}
          </PiFilterChip>
        ))}

        <div className="ml-auto flex items-center gap-1.5">
          <PiFilterChip
            selected={showScatter}
            onClick={() => setShowScatter(s => !s)}
            data-testid="si-toggle-scatter"
            title="Ouvrir le nuage exploratoire inter-rencontres (P1)"
          >
            Scatter Inter-Matchs ({scatterDataset.plottedCount})
          </PiFilterChip>
        </div>
      </div>

      {/* Optional P1 Exploratory Cross-Match Scatter Plot Drawer */}
      {showScatter && (
        <PiDomainCard
          domain="pi"
          title="Scatter Plot Exploratoire Inter-Rencontres (P1 — Non Causal)"
          headerRight={
            <button
              type="button"
              onClick={() => setShowScatter(false)}
              className="text-[10px] font-mono text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
            >
              Masquer
            </button>
          }
        >
          <div className="p-2.5">
            <ScatterPlot
              dataset={scatterDataset}
              xAxisId={scatterX}
              yAxisId={scatterY}
              onChangeXAxis={setScatterX}
              onChangeYAxis={setScatterY}
              onSelectMatchId={onSelectMatchById}
            />
          </div>
        </PiDomainCard>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 1: EVIDENCE CONVERGENCE MATRIX                            */}
      {/* ===================================================================== */}
      {activePerspective === 'convergence' && (
        <PiDomainCard
          domain="pi"
          title="Evidence Convergence Matrix — Confrontation Multi-Sources (Sans Score Composite)"
          headerRight={
            <div className="flex flex-wrap items-center gap-1">
              {['ALL', 'HOME', 'AWAY', 'GLOBAL'].map(sc => (
                <PiFilterChip key={sc} selected={convScopeFilter === sc} onClick={() => setConvScopeFilter(sc)}>
                  {sc === 'ALL' ? 'Tous scopes' : sc}
                </PiFilterChip>
              ))}
              {seriesV9State.status === 'IDLE' && (
                <PiSecondaryButton
                  onClick={() => triggerLoadSeriesV9()}
                  className="px-2 py-0.5 text-[10px] ml-1"
                  title="Charger Series↔V9 à la demande pour peupler la colonne Series↔V9"
                >
                  <Download size={11} />
                  <span>Charger Series↔V9</span>
                </PiSecondaryButton>
              )}
            </div>
          }
        >
          <div className="p-2.5 flex flex-col gap-2 si-evidence-table-host" data-testid="si-ev-panel-convergence">
            <EvidenceConvergenceHeatmap
              matrix={convergenceMatrix}
              homeLabel={homeTeamName}
              awayLabel={awayTeamName}
              focusedFamily={focusedFamily}
              scopeFilter={convScopeFilter}
            />
          </div>
        </PiDomainCard>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 2: NATIVE MECHANISM COMPARATIVE INTELLIGENCE & MULTIPLIERS */}
      {/* ===================================================================== */}
      {activePerspective === 'mechanisms' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-mechanisms">
          {/* Fundamental Goals L4 vs Statistical Markets Separation Banner */}
          <PiSurfacePanel className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex items-center gap-2 text-[var(--pi-text-primary)]">
              <ShieldAlert size={14} className="text-amber-500 shrink-0" />
              <span>
                <strong>Garde-fou fondamental :</strong> {multProfile.goalsIsolationGuard}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px]">
              <span className="si-badge si-badge-contextual">
                {mechComparison.totalCount}/14 mécanismes natifs
              </span>
              {multProfile.freeKicksMappingVerified && (
                <span
                  className="si-badge si-badge-native"
                  title="sp_mult_home / sp_mult_away (libellé 'Free Kicks' dans TabCalibration) correspond exactement au multiplicateur L4 set_piece_mismatch."
                >
                  ✓ Free Kicks ≡ Set Piece Mismatch
                </span>
              )}
            </div>
          </PiSurfacePanel>

          {/* P0 COMPARATIVE MULTIPLIERS PROFILE: Matrix HOME | Mechanism | AWAY + Diverging Chart at 1.00 */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-2">
            {/* Matrix HOME | Mécanisme | AWAY */}
            <div className="xl:col-span-5">
              <PiDomainCard
                domain="pi"
                title="Comparative Multipliers Matrix (Goals L4)"
                headerRight={
                  <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                    Neutre = 1.00
                  </span>
                }
              >
                <div className="p-2 flex flex-col gap-2">
                  <div className="si-table-scroll rounded border border-[var(--pi-border-subtle)]">
                    <table className="si-compact-table" data-testid="si-multipliers-matrix-table">
                      <thead>
                        <tr>
                          <th className="text-right" style={{ color: 'var(--si-team-home)' }}>HOME</th>
                          <th className="text-center">Mécanisme</th>
                          <th className="text-left" style={{ color: 'var(--si-team-away)' }}>AWAY</th>
                          <th className="text-center">Statut / Parité</th>
                        </tr>
                      </thead>
                      <tbody>
                        {multProfile.allRows.map(row => {
                          const hMeta = MULTIPLIER_STATE_META[row.homeState] || MULTIPLIER_STATE_META.ABSENT;
                          const aMeta = MULTIPLIER_STATE_META[row.awayState] || MULTIPLIER_STATE_META.ABSENT;
                          const isSel = selectedMultRow?.id === row.id;

                          return (
                            <tr
                              key={row.id}
                              onClick={() => setSelectedMultiplierId(row.id)}
                              data-selected={isSel ? 'true' : 'false'}
                              data-multiplier-row={row.id}
                              className="cursor-pointer"
                              title={row.mappingNote || row.coreCalibrationLabel}
                            >
                              <td className="text-right font-mono tabular-nums whitespace-nowrap">
                                {row.isAwayStructuralOnly ? (
                                  <span className="text-[var(--si-sup-muted)]">—</span>
                                ) : (
                                  <div className="flex flex-col items-end leading-tight">
                                    <span className="font-bold text-[11px]" style={{ color: hMeta.colorVar }}>
                                      {formatMultiplierFactor(row.homeFactor)}
                                    </span>
                                    <span className="text-[9px] text-[var(--pi-text-muted)]">
                                      {formatMultiplierDeltaFrom1(row.homeFactor)}
                                    </span>
                                  </div>
                                )}
                              </td>

                              <td className="text-center">
                                <div className="font-semibold text-[10.5px] text-[var(--pi-text-primary)]">
                                  {row.label}
                                </div>
                                <div className="text-[8.5px] font-mono text-[var(--pi-text-muted)]">
                                  {row.coreCalibrationLabel.split('[')[0].trim()}
                                </div>
                              </td>

                              <td className="text-left font-mono tabular-nums whitespace-nowrap">
                                {row.isHomeOnly ? (
                                  <span className="si-badge si-badge-derivation" title="Mécanisme exclusivement HOME — aucune valeur symétrique AWAY">
                                    HOME seul.
                                  </span>
                                ) : row.isGlobalStructural ? (
                                  <span className="si-badge si-badge-historical">Global</span>
                                ) : (
                                  <div className="flex flex-col items-start leading-tight">
                                    <span className="font-bold text-[11px]" style={{ color: aMeta.colorVar }}>
                                      {formatMultiplierFactor(row.awayFactor)}
                                    </span>
                                    <span className="text-[9px] text-[var(--pi-text-muted)]">
                                      {formatMultiplierDeltaFrom1(row.awayFactor)}
                                    </span>
                                  </div>
                                )}
                              </td>

                              <td className="text-center whitespace-nowrap">
                                {(() => {
                                  if (row.isNeutralized) {
                                    return (
                                      <span className="si-badge si-badge-contradiction" title={row.neutralizations.join(', ')}>
                                        Neutralisé
                                      </span>
                                    );
                                  }
                                  const statuses = [row.calParityHome, row.calParityAway].filter(
                                    s => s && s !== 'N/A' && s !== 'UNAVAILABLE'
                                  );
                                  if (statuses.includes('DIVERGENCE')) {
                                    return <span className="si-badge si-badge-contradiction">Divergence V9</span>;
                                  }
                                  if (statuses.length > 0 && statuses.every(s => s === 'EXACT_EQUAL')) {
                                    return (
                                      <span className="si-badge si-badge-contextual" title="Égalité exacte (|Δ| <= 1e-9) avec Core V9 Calibration_Diagnostics">
                                        = V9 exact
                                      </span>
                                    );
                                  }
                                  if (statuses.includes('CONCORDANT_4DP_ROUNDED')) {
                                    const maxD = Math.max(row.calDiffHome ?? 0, row.calDiffAway ?? 0);
                                    return (
                                      <span
                                        className="si-badge si-badge-native"
                                        title={`Concordance après arrondi 4 décimales de Core V9 Calibration_Diagnostics (|Δ| max = ${maxD.toExponential(2)} <= 5e-5)`}
                                      >
                                        ≈ V9 (arr. 4d)
                                      </span>
                                    );
                                  }
                                  return <span className="si-badge si-badge-historical">SS-3G</span>;
                                })()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </PiDomainCard>
            </div>

            {/* Diverging Multipliers Chart centered on 1.00 + Selected Operands Drawer */}
            <div className="xl:col-span-7 flex flex-col gap-2">
              <PiDomainCard
                domain="pi"
                title="Diverging Multipliers Profile (Réf. 1.00)"
                headerRight={
                  <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                    Cliquer une ligne pour les opérandes
                  </span>
                }
              >
                <div className="p-2 flex flex-col gap-2">
                  <DivergingMultipliersChart
                    profile={multProfile}
                    homeLabel={homeTeamName}
                    awayLabel={awayTeamName}
                    selectedRowId={selectedMultRow?.id || ''}
                    onSelectRow={setSelectedMultiplierId}
                  />

                  {selectedMultRow && (
                    <div
                      className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 text-[10.5px] flex flex-col gap-1"
                      data-testid="si-multiplier-operand-detail"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[var(--pi-text-primary)]">
                          Opérandes &amp; Transformation — {selectedMultRow.label}
                        </span>
                        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                          {selectedMultRow.coreCalibrationLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <div>
                          <span className="text-[var(--pi-text-muted)]">Score transformé : </span>
                          <span className="text-[var(--pi-text-primary)]">{selectedMultRow.transformedSummary}</span>
                        </div>
                        <div>
                          <span className="text-[var(--pi-text-muted)]">Opérandes bruts : </span>
                          <span className="text-[var(--pi-text-primary)]">{selectedMultRow.rawSummary}</span>
                        </div>
                      </div>
                      {selectedMultRow.routingNote && (
                        <div className="text-[10px] text-amber-700 dark:text-amber-300 font-mono">
                          Routage / Neutralisation : {selectedMultRow.routingNote}
                        </div>
                      )}
                      {selectedMultRow.mappingNote && (
                        <div className="text-[10px] text-sky-700 dark:text-sky-300 font-mono">
                          {selectedMultRow.mappingNote}
                        </div>
                      )}
                      {selectedMultRow.dependencies.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="text-[9px] uppercase font-bold text-[var(--pi-text-muted)]">Dépendances :</span>
                          {selectedMultRow.dependencies.map(d => (
                            <span key={d} className="si-badge si-badge-derivation">{d}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </PiDomainCard>
            </div>
          </div>

          {/* FULL 14 NATIVE MECHANISMS COMPARATIVE INVENTORY ACROSS 5 PRESENTATION PERSPECTIVES */}
          <PiDomainCard
            domain="pi"
            title="Inventaire Comparatif des 14 Mécanismes Natifs (Échelles Strictement Séparées)"
            headerRight={
              <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                Orientation L2 : {mechComparison.tacticalOrientationInL2 || 'standard'}
              </span>
            }
          >
            <div className="p-2.5 flex flex-col gap-2.5" data-testid="si-14-mechanisms-inventory">
              {mechComparison.perspectives.map(group => (
                <div key={group.id} className="flex flex-col gap-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)] border-b border-[var(--pi-border-subtle)] pb-1">
                    {group.label} ({group.mechanisms.length})
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {group.mechanisms.map(mech => {
                      const meta = getNativeMechanismMeta(mech.id, mech.mechanicalRole);
                      const scopeBadge = NATIVE_SCOPE_STATE_META[mech.statsRoleState] || NATIVE_SCOPE_STATE_META.NON_APPLICABLE;
                      const isExpanded = Boolean(expandedMechIds[mech.id]);

                      return (
                        <div
                          key={mech.id}
                          data-mechanism-card={mech.id}
                          className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 flex flex-col gap-1.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-1.5">
                            <div className="min-w-0">
                              <div className="font-bold text-[11.5px] text-[var(--pi-text-primary)]" title={`Code source : ${mech.id}`}>
                                {meta.label}
                              </div>
                              <div className="text-[9.5px] font-mono text-[var(--pi-text-muted)]" title={mech.mechanicalRole}>
                                Rôle V9 : {meta.v9RoleLabel}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 shrink-0">
                              <span className={`si-badge ${scopeBadge.badgeClass}`} title={`Statut marchés stats : ${mech.statsRoleState}`}>
                                Stats : {scopeBadge.label}
                              </span>
                              {mech.isNeutralized && (
                                <span className="si-badge si-badge-contradiction" title={mech.neutralizations.join(', ')}>
                                  Neutralisé
                                </span>
                              )}
                              {mech.isHomeOnly && (
                                <span className="si-badge si-badge-derivation">HOME seul.</span>
                              )}
                              <span className="si-badge si-badge-historical">{mech.scaleKind}</span>
                            </div>
                          </div>

                          {/* Compact HOME vs AWAY Operands Table */}
                          {mech.operandPairs.length > 0 && (
                            <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
                              <table className="si-compact-table">
                                <thead>
                                  <tr>
                                    <th className="text-right" style={{ color: 'var(--si-team-home)' }}>HOME</th>
                                    <th className="text-center">Opérande brut</th>
                                    <th className="text-left" style={{ color: 'var(--si-team-away)' }}>AWAY</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {mech.operandPairs.slice(0, isExpanded ? 20 : 3).map(op => (
                                    <tr key={op.id}>
                                      <td className="text-right font-mono tabular-nums text-[10px] text-[var(--pi-text-primary)]">
                                        {isFiniteNum(op.homeValue) ? op.homeValue.toFixed(2) : String(op.homeValue ?? 'N/D')}
                                      </td>
                                      <td className="text-center text-[9.5px] text-[var(--pi-text-muted)]">{op.label}</td>
                                      <td className="text-left font-mono tabular-nums text-[10px] text-[var(--pi-text-primary)]">
                                        {isFiniteNum(op.awayValue) ? op.awayValue.toFixed(2) : String(op.awayValue ?? 'N/D')}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* Routing Before/After when present */}
                          {mech.routing.hasRoutingStage && (
                            <div className="text-[9.5px] font-mono px-2 py-1 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-1">
                              <span>
                                Avant routage : <strong>{isFiniteNum(mech.routing.beforeValue) ? mech.routing.beforeValue.toFixed(3) : 'N/D'}</strong> → Après :{' '}
                                <strong>{isFiniteNum(mech.routing.afterValue) ? mech.routing.afterValue.toFixed(3) : 'Non publié'}</strong>
                              </span>
                              <span className="text-[var(--pi-text-muted)]">{mech.routing.note}</span>
                            </div>
                          )}

                          {/* Hypothesis & Expandable Full Transformed/Effective Details */}
                          <div className="text-[10px] text-[var(--pi-text-secondary)] leading-snug">
                            <strong>Hypothèse stats :</strong> {mech.statisticalUtilityHypothesis}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-[var(--pi-border-subtle)]/70">
                            <div className="flex flex-wrap items-center gap-1">
                              {mech.dependencies.map(dep => (
                                <span key={dep} className="si-badge si-badge-derivation">{dep}</span>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleMechExpand(mech.id)}
                              className="inline-flex items-center gap-0.5 text-[9.5px] font-mono text-[var(--pi-tab-active)] hover:underline"
                            >
                              {isExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                              <span>{isExpanded ? 'Masquer détails' : 'Scores & V9'}</span>
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[9.5px] font-mono bg-[var(--pi-bg-card)] p-2 rounded border border-[var(--pi-border-subtle)]">
                              <div>
                                <div className="text-[8.5px] uppercase font-bold text-[var(--pi-text-muted)] mb-0.5">transformed_score</div>
                                <pre className="whitespace-pre-wrap break-all text-[var(--pi-text-secondary)]">
                                  {JSON.stringify(mech.transformedScore, null, 1)}
                                </pre>
                              </div>
                              <div>
                                <div className="text-[8.5px] uppercase font-bold text-[var(--pi-text-muted)] mb-0.5">v9_effective_value</div>
                                <pre className="whitespace-pre-wrap break-all text-[var(--pi-text-secondary)]">
                                  {mech.v9EffectiveValue === null ? 'null (Descriptif uniquement)' : JSON.stringify(mech.v9EffectiveValue, null, 1)}
                                </pre>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </PiDomainCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 3: MECHANISM INTERACTION INTELLIGENCE                     */}
      {/* ===================================================================== */}
      {activePerspective === 'interactions' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-interactions">
          {/* Shared Informational Dependencies Matrix (prevents double-counting) */}
          <PiDomainCard
            domain="audit"
            title="Dépendances Informationnelles & Primitives Partagées (Anti Double-Comptage)"
          >
            <div className="p-2.5 flex flex-col gap-2">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                {interactions.dependencyClusters.map(cluster => (
                  <div
                    key={cluster.id}
                    className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 flex flex-col gap-1 si-coupled-domain-band"
                  >
                    <div className="font-bold text-[11px] text-[var(--pi-text-primary)]">{cluster.label}</div>
                    <div className="flex flex-wrap gap-1">
                      {cluster.sharedPrimitives.map(sp => (
                        <span key={sp} className="si-badge si-badge-native">{sp}</span>
                      ))}
                    </div>
                    <p className="text-[10px] text-[var(--pi-text-secondary)] leading-snug">{cluster.epistemicRule}</p>
                  </div>
                ))}
              </div>
              <div className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                {interactions.dependencyClustersGuard}
              </div>
            </div>
          </PiDomainCard>

          {/* 12 Mechanism-to-Stat-Structure Confrontation Matrix */}
          <PiDomainCard
            domain="pi"
            title="Confrontations Analytiques Mécanismes × Structures Statistiques (Hypothèses Non Causales)"
            headerRight={
              <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                5 couches épistémiques séparées
              </span>
            }
          >
            <div className="p-2 si-table-scroll">
              <table className="si-compact-table" data-testid="si-interactions-table">
                <thead>
                  <tr>
                    <th>Mécanisme</th>
                    <th>Structures confrontées</th>
                    <th>Valeurs mécanisme</th>
                    <th>Contexte statistique</th>
                    <th>Présence / Applic. / Usage / Contrib.</th>
                    <th>Statut scientifique</th>
                  </tr>
                </thead>
                <tbody>
                  {interactions.rows.map(row => {
                    const meta = getNativeMechanismMeta(row.mechanismId, row.mechanicalRole);
                    return (
                      <tr key={row.mechanismId}>
                        <td className="font-bold text-[var(--pi-text-primary)] whitespace-nowrap" title={row.mechanismId}>
                          {meta.label}
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {row.targets.map(t => (
                              <span key={t} className="si-badge si-badge-historical">{t}</span>
                            ))}
                          </div>
                        </td>
                        <td className="font-mono text-[10px] text-[var(--pi-text-primary)]">{row.observation}</td>
                        <td className="font-mono text-[10px] text-[var(--pi-text-secondary)]">{row.statContext}</td>
                        <td className="font-mono text-[9.5px]">
                          <div className="flex flex-col gap-0.5">
                            <span>
                              Feature: <strong>{row.epistemic.featurePresent ? 'Présente' : 'Absente'}</strong> · Stats applic.:{' '}
                              <strong>{row.epistemic.statsApplicable ? 'Oui' : 'Non'}</strong> · Utilisée:{' '}
                              <strong>{row.epistemic.statsEffectivelyUsed ? 'Oui' : 'Non'}</strong>
                            </span>
                            <span className="text-[var(--pi-text-muted)]">{row.epistemic.numericContributionStatus}</span>
                          </div>
                        </td>
                        <td>
                          <span className="si-badge si-badge-derivation" title={row.statisticalUtilityHypothesis}>
                            Hypothèse non validée
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-2 text-[10px] font-mono text-[var(--pi-text-muted)]">
                {interactions.epistemicGuard}
              </div>
            </div>
          </PiDomainCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 4: CROSS-FAMILY INTELLIGENCE                              */}
      {/* ===================================================================== */}
      {activePerspective === 'cross_family' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-cross-family">
          {/* SHOTS/SOT Coupling Guard + Domination Pattern Header */}
          <PiSurfacePanel className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[var(--pi-text-primary)]">
                Pattern de dominance : <span className="si-badge si-badge-contextual">{crossFamily.dominationPattern}</span>
              </span>
              {Object.entries(crossFamily.dominantSides).map(([k, v]) => (
                <span key={k} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                  {k}: <strong style={{ color: v === 'HOME' ? 'var(--si-team-home)' : v === 'AWAY' ? 'var(--si-team-away)' : 'var(--pi-text-muted)' }}>{v || '—'}</strong>
                </span>
              ))}
            </div>
            <span className="font-mono text-[9.5px]" style={{ color: 'var(--si-ev-dep)' }}>
              {crossFamily.shotsSotGuard}
            </span>
          </PiSurfacePanel>

          {/* Side-by-Side Cross-Family Matrices (SHOTS & SOT visually distinct inside SHOTS_SOT_COUPLED) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
            {[
              { side: 'HOME', label: homeTeamName, color: 'var(--si-team-home)' },
              { side: 'AWAY', label: awayTeamName, color: 'var(--si-team-away)' }
            ].map(panel => {
              const pat = crossFamily.simultaneousPatterns[panel.side];
              const rows = crossFamily.sideMatrices[panel.side] || [];
              return (
                <PiDomainCard
                  key={panel.side}
                  domain="pi"
                  title={`${panel.side} · ${panel.label} — Signatures Cross-Family`}
                  headerRight={
                    <div className="flex items-center gap-1 font-mono text-[9.5px]">
                      <span className="si-badge si-badge-contextual">
                        Domaines exp.: {pat.distinctExpansionDomains.length} ({pat.distinctExpansionDomains.join(', ') || '0'})
                      </span>
                      <span className="si-badge si-badge-contradiction">
                        Domaines supp.: {pat.distinctSuppressionDomains.length} ({pat.distinctSuppressionDomains.join(', ') || '0'})
                      </span>
                    </div>
                  }
                >
                  <div className="p-2 flex flex-col gap-1.5">
                    <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)]">
                      <table className="si-compact-table">
                        <thead>
                          <tr>
                            <th>Famille (Domaine)</th>
                            <th>Mécanisme</th>
                            <th className="text-right">Ctx/Réf</th>
                            <th className="text-right">Δ Adv.</th>
                            <th className="text-right">Rang</th>
                            <th>Orientation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map(r => (
                            <tr key={r.family}>
                              <td className={r.isCoupledShotsSot ? 'si-coupled-domain-band' : ''}>
                                <div className="font-bold text-[var(--pi-text-primary)]">{r.family}</div>
                                <div className="text-[8.5px] font-mono text-[var(--pi-text-muted)]">{r.domain}</div>
                              </td>
                              <td className="text-[10px]" title={r.mechanismTag}>
                                {formatSignalGateMechanismLabel(r.mechanismTag)}
                              </td>
                              <td className="text-right font-mono tabular-nums">
                                {isFiniteNum(r.contextualOverReference) ? `${r.contextualOverReference.toFixed(2)}×` : 'N/D'}
                              </td>
                              <td className="text-right font-mono tabular-nums">
                                {formatSignedDelta(r.adverseIncrement, 2)}
                              </td>
                              <td className="text-right font-mono tabular-nums">
                                {isFiniteNum(r.empiricalRank) ? r.empiricalRank.toFixed(2) : 'N/D'}
                              </td>
                              <td>
                                {r.remarkableExpansion ? (
                                  <span className="si-badge si-badge-contextual">Expansion rem.</span>
                                ) : r.remarkableSuppression ? (
                                  <span className="si-badge si-badge-contradiction">Suppression rem.</span>
                                ) : r.remarkableDivergence ? (
                                  <span className="si-badge si-badge-diagnostic">Divergence</span>
                                ) : r.expansionLike ? (
                                  <span className="si-badge si-badge-historical">Exp. légère</span>
                                ) : r.suppressionLike ? (
                                  <span className="si-badge si-badge-historical">Supp. légère</span>
                                ) : (
                                  <span className="text-[9.5px] text-[var(--pi-text-muted)]">Neutre</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[9.5px] font-mono">
                      {pat.hasShotsSotCoupledBothExpanded && (
                        <span className="si-badge si-badge-native">
                          SHOTS + SOT co-expandus = 1 seul domaine couplé (SHOTS_SOT_COUPLED)
                        </span>
                      )}
                      {pat.hasShotsSotDivergence && (
                        <span className="si-badge si-badge-contradiction">
                          Divergence SHOTS vs SOT détectée
                        </span>
                      )}
                      {pat.hasCrossFamilySplit && (
                        <span className="si-badge si-badge-diagnostic">
                          Expansion &amp; suppression simultanées inter-familles
                        </span>
                      )}
                    </div>
                  </div>
                </PiDomainCard>
              );
            })}
          </div>

          {/* Global Bilateral Regimes, MD-2 Cancellations & Descriptive Volume/Precision/Territory Relation Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
            <PiDomainCard domain="pi" title="Structures Globales Coexistantes & Annulations Bilatérales (MD-2)">
              <div className="p-2.5 flex flex-col gap-2 text-[10.5px]">
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  <span className="si-badge si-badge-contextual">
                    Bilatéral &gt; réf. : {crossFamily.globalStructures.bilateralAboveFamilies.join(', ') || 'aucun'}
                  </span>
                  <span className="si-badge si-badge-contradiction">
                    Bilatéral &lt; réf. : {crossFamily.globalStructures.bilateralBelowFamilies.join(', ') || 'aucun'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {crossFamily.globalStructures.coexistingRegimes.map(reg => (
                    <span key={reg} className="si-badge si-badge-historical">{reg.replace(/_/g, ' ')}</span>
                  ))}
                </div>
                <div className="si-table-scroll rounded border border-[var(--pi-border-subtle)]">
                  <table className="si-compact-table">
                    <thead>
                      <tr>
                        <th>Famille</th>
                        <th>Annulation MD-2</th>
                        <th className="text-right">Taux</th>
                        <th className="text-right">Δ HOME / Δ AWAY</th>
                      </tr>
                    </thead>
                    <tbody>
                      {crossFamily.globalStructures.md2ByFamily.map(m => (
                        <tr key={m.family}>
                          <td className="font-bold text-[var(--pi-text-primary)]">{m.family}</td>
                          <td>
                            {m.isSubstantiveCancellation ? (
                              <span className="si-badge si-badge-contradiction">Substantielle</span>
                            ) : (
                              <span className="text-[var(--pi-text-muted)]">Non substantielle</span>
                            )}
                          </td>
                          <td className="text-right font-mono tabular-nums">
                            {isFiniteNum(m.cancellationRate) ? `${(m.cancellationRate * 100).toFixed(1)}%` : 'N/D'}
                          </td>
                          <td className="text-right font-mono tabular-nums">
                            {formatSignedDelta(m.signedDeltaHome, 1)} / {formatSignedDelta(m.signedDeltaAway, 1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </PiDomainCard>

            <PiDomainCard domain="pi" title="Relations Volume × Précision × Pénétration × Territoire × Résistance">
              <div className="p-2 si-table-scroll">
                <table className="si-compact-table">
                  <thead>
                    <tr>
                      <th>Côté</th>
                      <th className="text-right">SHOTS Ctx</th>
                      <th className="text-right">SOT Couplé (C1)</th>
                      <th className="text-right">Box Share L5</th>
                      <th className="text-right">Field Tilt / Terr.</th>
                      <th className="text-right">Résist. Adv. (SH/CO)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crossFamily.relationGrid.map(row => (
                      <tr key={row.side}>
                        <td className="font-bold" style={{ color: row.side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)' }}>
                          {row.side}
                        </td>
                        <td className="text-right font-mono tabular-nums">{formatMetricNum(row.shotsContextual, 1)}</td>
                        <td className="text-right font-mono tabular-nums">
                          {formatMetricNum(row.sotCoupled, 2)} ({isFiniteNum(row.sotPrecisionC1) ? `${(row.sotPrecisionC1 * 100).toFixed(0)}%` : 'N/D'})
                        </td>
                        <td className="text-right font-mono tabular-nums">
                          {isFiniteNum(row.boxShotShareL5) ? `${row.boxShotShareL5.toFixed(1)}%` : 'N/D'}
                        </td>
                        <td className="text-right font-mono tabular-nums">
                          {isFiniteNum(row.fieldTiltL5) ? `${row.fieldTiltL5.toFixed(1)}%` : 'N/D'} / {formatMetricNum(row.territorialShare, 2)}
                        </td>
                        <td className="text-right font-mono tabular-nums">
                          {formatSignedDelta(row.adverseShotsIncrement, 1)} / {formatSignedDelta(row.adverseCornersIncrement, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {crossFamily.crossFamilySignals.length > 0 && (
                  <div className="mt-2 flex flex-col gap-1">
                    <div className="text-[9.5px] uppercase font-bold text-[var(--pi-text-muted)]">
                      Signaux Cross-Family publiés ({crossFamily.crossFamilySignals.length})
                    </div>
                    {crossFamily.crossFamilySignals.map(s => (
                      <div key={s.signalId} className="px-2 py-1 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-1 text-[10px]">
                        <span className="font-mono font-bold text-[var(--pi-text-primary)]">{s.signalId}</span>
                        <div className="flex flex-wrap items-center gap-1">
                          {s.distinctFamilyDomains.map(d => (
                            <span key={d} className="si-badge si-badge-native">{d}</span>
                          ))}
                          <span className={`si-badge ${getSignalGateGraduationMeta(s.graduationLevel).badgeClass}`}>
                            {getSignalGateGraduationMeta(s.graduationLevel).shortLabel}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </PiDomainCard>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 5: CONTRADICTION INTELLIGENCE                             */}
      {/* ===================================================================== */}
      {activePerspective === 'contradictions' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-contradictions">
          {/* Summary Strip — strictly separating line counts vs orientation counts */}
          <div className="si-kpi-grid">
            <div className="si-kpi-compact">
              <span className="text-[9px] uppercase text-[var(--pi-text-muted)]">Contradictions méc. 5B (lignes)</span>
              <span className="font-mono font-bold text-[13px] text-[var(--si-sup-warning)]">
                {depthAndContra.summaryCounts.materialContradictionCount}
                <span className="text-[9.5px] font-normal text-[var(--pi-text-muted)] ml-1">
                  ({depthAndContra.summaryCounts.orientationsWithMaterialContradictionCount}/{depthAndContra.summaryCounts.totalTeamOrientations} ori.)
                </span>
              </span>
            </div>
            <div className="si-kpi-compact">
              <span className="text-[9px] uppercase text-[var(--pi-text-muted)]">Conflits hist./ctx (lignes)</span>
              <span className="font-mono font-bold text-[13px] text-[var(--pi-text-primary)]">{depthAndContra.summaryCounts.historicalConflictCount}</span>
            </div>
            <div className="si-kpi-compact">
              <span className="text-[9px] uppercase text-[var(--pi-text-muted)]">Mixed O/U 5B (lignes / ori.)</span>
              <span className="font-mono font-bold text-[13px] text-[var(--si-ev-dep)]">
                {depthAndContra.summaryCounts.mixedOverUnderLinesCount} l.
                <span className="text-[9.5px] font-normal text-[var(--pi-text-muted)] ml-1">
                  ({depthAndContra.summaryCounts.mixedOverUnderOrientationsCount} ori.)
                </span>
              </span>
            </div>
            <div className="si-kpi-compact">
              <span className="text-[9px] uppercase text-[var(--pi-text-muted)]">Preuves hist. défav. (lignes)</span>
              <span className="font-mono font-bold text-[13px] text-[var(--pi-text-primary)]">{depthAndContra.summaryCounts.unfavorableHistoricalCount}</span>
            </div>
            <div className="si-kpi-compact">
              <span className="text-[9px] uppercase text-[var(--pi-text-muted)]">Rareté nominale &lt;35% (lignes)</span>
              <span className="font-mono font-bold text-[13px] text-[var(--pi-text-secondary)]">{depthAndContra.summaryCounts.nominalRarityCount}</span>
            </div>
            <div className="si-kpi-compact">
              <span className="text-[9px] uppercase text-[var(--pi-text-muted)]">Anomalies FE (côtés)</span>
              <span className="font-mono font-bold text-[13px] text-[var(--pi-text-primary)]">{depthAndContra.contextualAnomalies.length}</span>
            </div>
          </div>

          {/* Mixed Evidence OVER/UNDER Dedicated Guard Card */}
          {depthAndContra.mixedEvidencePairs.length > 0 && (
            <PiDomainCard
              domain="audit"
              title={`Mixed Evidence — Soutien Simultané OVER & UNDER en 5B (${depthAndContra.mixedEvidencePairs.length} couples)`}
            >
              <div className="p-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-[10.5px]">
                {depthAndContra.mixedEvidencePairs.map(mp => (
                  <div
                    key={`${mp.family}_${mp.side}`}
                    className="rounded border border-amber-500/35 bg-amber-500/5 p-2 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--pi-text-primary)]">
                        {mp.family} · <span style={{ color: mp.side === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)' }}>{mp.side}</span>
                      </span>
                      <span className="si-badge si-badge-contradiction">
                        Lignes O+U : {mp.lines.join(', ')}
                      </span>
                    </div>
                    <div className="font-mono text-[9.5px] text-[var(--pi-text-secondary)]">
                      Désaccord Ctx−B1 : {formatSignedDelta(mp.estimatorDisagreementVsB1, 2)} · Dispersion V/μ :{' '}
                      {formatMetricNum(mp.dispersion?.variance_to_mean, 2)}
                      {isFiniteNum(mp.dispersion?.throws_mad) ? ` · MAD : ${mp.dispersion.throws_mad.toFixed(2)}` : ''}
                    </div>
                    <div className="text-[9.5px] text-[var(--pi-text-muted)]">{mp.note}</div>
                  </div>
                ))}
              </div>
            </PiDomainCard>
          )}

          {/* Contextual Anomalies (Fallback Zeros & Non-Canonical Statuses) */}
          <PiDomainCard domain="audit" title="Anomalies Contextuelles FE (Zéros de Repli & Hors 15 Combos)">
            <div className="p-2 text-[10.5px]">
              {depthAndContra.contextualAnomalies.length === 0 ? (
                <div className="text-[var(--pi-text-muted)] font-mono text-[10px]">
                  ✓ Aucun zéro de repli Justice/Momentum ni statut hors nomenclature canonique sur cette rencontre.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {depthAndContra.contextualAnomalies.map(a => (
                    <div key={a.id} className="px-2 py-1.5 rounded border border-amber-500/35 bg-amber-500/10 font-mono text-[10px]">
                      <strong>{a.side} · {a.kind}</strong> ({a.provenance}) — {a.detail}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </PiDomainCard>

          {/* Filterable Contradictions Feed */}
          <PiDomainCard
            domain="pi"
            title={`Journal des Contradictions & Conflits Documentés (${filteredContradictions.length})`}
            headerRight={
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { id: 'ALL', label: 'Tous' },
                  { id: 'MATERIAL_MECHANISM_CONTRADICTION', label: 'Mécaniques 5B' },
                  { id: 'HISTORICAL_CONTEXT_CONFLICT', label: 'Hist./Ctx' },
                  { id: 'MIXED_EVIDENCE_OVER_UNDER', label: 'Mixed O/U' },
                  { id: 'MD2_BILATERAL_CANCELLATION', label: 'MD-2' },
                  { id: 'H2H_VS_CONTEXTUAL_DIVERGENCE', label: 'H2H' }
                ].map(cat => (
                  <PiFilterChip
                    key={cat.id}
                    selected={contradictionCategoryFilter === cat.id}
                    onClick={() => setContradictionCategoryFilter(cat.id)}
                  >
                    {cat.label}
                  </PiFilterChip>
                ))}
              </div>
            }
          >
            <div className="p-2 si-table-scroll">
              {filteredContradictions.length === 0 ? (
                <div className="p-2 text-[10.5px] font-mono text-[var(--pi-text-muted)]">
                  Aucune contradiction dans cette catégorie pour le filtre actif.
                </div>
              ) : (
                <table className="si-compact-table">
                  <thead>
                    <tr>
                      <th>Catégorie</th>
                      <th>Famille · Scope</th>
                      <th>Ligne / Dir.</th>
                      <th>Détail documenté</th>
                      <th>Producteur</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredContradictions.map(c => (
                      <tr key={c.id}>
                        <td>
                          <span className="si-badge si-badge-contradiction">{c.category}</span>
                        </td>
                        <td className="font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
                          {c.family} · {c.scope}
                        </td>
                        <td className="font-mono whitespace-nowrap">
                          {c.direction} {isFiniteNum(c.line) ? c.line : ''}
                        </td>
                        <td className="text-[10.5px]">{c.detail}</td>
                        <td className="font-mono text-[9.5px] text-[var(--pi-text-muted)] whitespace-nowrap">{c.producer}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </PiDomainCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 6: SERIES VS V9 (ON-DEMAND AUTHORITATIVE LOADER)          */}
      {/* ===================================================================== */}
      {activePerspective === 'series_v9' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-series-v9">
          <PiDomainCard
            domain="pi"
            title="Series vs V9 — Confrontation sur Événements Compatibles (Chargement à la Demande)"
            headerRight={
              <div className="flex flex-wrap items-center gap-1">
                {['HOME', 'AWAY'].map(s => (
                  <PiFilterChip key={s} selected={seriesSideFilter === s} onClick={() => setSeriesSideFilter(s)}>
                    {s}
                  </PiFilterChip>
                ))}
                <span className="text-[var(--pi-border-strong)]">|</span>
                {['VENUE', 'OVERALL'].map(sc => (
                  <PiFilterChip key={sc} selected={seriesScopeFilter === sc} onClick={() => setSeriesScopeFilter(sc)}>
                    {sc}
                  </PiFilterChip>
                ))}
                <span className="text-[var(--pi-border-strong)]">|</span>
                <PiFilterChip
                  selected={seriesRoleFilter === 'TARGET_OWN_COUNTS'}
                  onClick={() => setSeriesRoleFilter('TARGET_OWN_COUNTS')}
                >
                  Prod. propre
                </PiFilterChip>
                <PiFilterChip
                  selected={seriesRoleFilter === 'OPPONENT_CONCESSIONS'}
                  onClick={() => setSeriesRoleFilter('OPPONENT_CONCESSIONS')}
                >
                  Conc. adv.
                </PiFilterChip>
                <button
                  type="button"
                  onClick={() => triggerLoadSeriesV9({ bypassCache: true })}
                  className="p-1 rounded text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
                  title="Recharger Series↔V9 pour cette rencontre"
                  aria-label="Recharger Series vs V9"
                >
                  <RefreshCw size={11} />
                </button>
              </div>
            }
          >
            <div className="p-2.5 flex flex-col gap-2.5">
              {seriesV9State.status === 'LOADING' ? (
                <div className="p-4 flex items-center gap-2 text-xs text-[var(--pi-text-muted)]">
                  <Loader2 size={14} className="animate-spin text-[var(--pi-tab-active)]" />
                  <span>Chargement et validation fail-closed de series_v9_diagnostic (session &amp; identité)…</span>
                </div>
              ) : !seriesV9View.available ? (
                <div
                  className="p-3 rounded border border-amber-500/35 bg-amber-500/5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
                  data-testid="si-series-v9-unavailable"
                >
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                    <AlertTriangle size={14} />
                    <span>
                      Statut <strong>{seriesV9View.status}</strong> : {seriesV9View.reason}
                    </span>
                  </div>
                  <PiSecondaryButton onClick={() => triggerLoadSeriesV9({ bypassCache: true })} className="px-2 py-0.5 text-[10px]">
                    <Download size={11} />
                    <span>Charger / Réessayer</span>
                  </PiSecondaryButton>
                </div>
              ) : (
                <>
                  {/* Authoritative Provenance Metadata Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono px-2 py-1.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="si-badge si-badge-historical">{seriesV9View.metadata.classification}</span>
                      <span className="si-badge si-badge-derivation">decision_authority={seriesV9View.metadata.decisionAuthority}</span>
                      <span className="si-badge si-badge-contradiction">{seriesV9View.metadata.pitStatus}</span>
                      <span className="si-badge si-badge-native">{seriesV9View.metadata.v9OperationalStatus}</span>
                    </div>
                    <span className="text-[var(--pi-text-muted)]">
                      Comparaisons : {seriesV9View.metadata.comparisonCount} · Indisponibles : {seriesV9View.metadata.unavailableCount}
                    </span>
                  </div>

                  {/* Absolute Half-Line Curve (Strictly separated OVER vs UNDER) */}
                  <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--pi-text-primary)] inline-flex items-center gap-1.5">
                        <GitCompare size={13} className="text-[var(--pi-tab-active)]" />
                        Courbe Comparative sur Lignes Absolues ({seriesV9View.curveMeta.family} · {seriesV9View.curveMeta.side} · {seriesV9View.curveMeta.scope})
                      </span>
                      <div className="flex items-center gap-1">
                        {['OVER', 'UNDER'].map(dir => (
                          <PiFilterChip key={dir} selected={seriesCurveDir === dir} onClick={() => setSeriesCurveDir(dir)}>
                            {dir}
                          </PiFilterChip>
                        ))}
                      </div>
                    </div>
                    <SeriesVsV9CurveChart
                      points={seriesV9View.curveByDirection[seriesCurveDir] || []}
                      direction={seriesCurveDir}
                      family={seriesV9View.curveMeta.family}
                      side={seriesV9View.curveMeta.side}
                      scope={seriesV9View.curveMeta.scope}
                    />
                  </div>

                  {/* Comparative Matrix Table */}
                  <div className="si-table-scroll rounded border border-[var(--pi-border-subtle)]">
                    <table className="si-compact-table" data-testid="si-series-v9-table">
                      <thead>
                        <tr>
                          <th>Famille · Côté</th>
                          <th>Scope</th>
                          <th>Ligne</th>
                          <th>Direction</th>
                          <th className="text-right">Fréq. Hist. (k/n)</th>
                          <th className="text-right">Prob. Native V9</th>
                          <th className="text-right">Écart (pp)</th>
                          <th className="text-right">Effectif (val/hist)</th>
                          <th>Statut / Producteur</th>
                        </tr>
                      </thead>
                      <tbody>
                        {seriesV9View.filteredRows.map(r => (
                          <tr key={r.id}>
                            <td className="font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
                              {r.family} · <span style={{ color: r.fixtureSide === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)' }}>{r.fixtureSide}</span>
                            </td>
                            <td className="font-mono text-[10px]">{r.historyScope}</td>
                            <td className="font-mono tabular-nums font-bold">{r.line}</td>
                            <td className="font-mono text-[10px]">
                              {r.direction ? (
                                <span className={`si-badge ${r.direction === 'OVER' ? 'si-badge-contextual' : 'si-badge-native'}`}>
                                  {r.direction}
                                </span>
                              ) : (
                                <span className="text-[var(--pi-text-muted)]">—</span>
                              )}
                            </td>
                            <td className="text-right font-mono tabular-nums">
                              {r.trendAvailable ? (
                                <strong className="text-[var(--pi-text-primary)]">
                                  {(r.historicalFreq * 100).toFixed(1)}% ({r.successes}/{r.window})
                                </strong>
                              ) : (
                                <span className="text-[var(--pi-text-muted)]">{r.trendStatus}</span>
                              )}
                            </td>
                            <td className="text-right font-mono tabular-nums">
                              {r.trendAvailable
                                ? formatPct(r.nativeProb, 1)
                                : `O:${formatPct(r.nativeProbOver, 0)} / U:${formatPct(r.nativeProbUnder, 0)}`}
                            </td>
                            <td className="text-right font-mono tabular-nums">
                              {isFiniteNum(r.gapPp) ? (
                                <span className="font-bold text-[var(--pi-text-primary)]">
                                  {r.gapPp >= 0 ? '+' : ''}{r.gapPp.toFixed(1)} pp
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="text-right font-mono tabular-nums text-[10px]">
                              {r.validCount ?? '—'}/{r.recentCount ?? '—'} (hist. {r.historyCount ?? '—'})
                            </td>
                            <td className="font-mono text-[9.5px] text-[var(--pi-text-muted)] whitespace-nowrap">
                              {r.producer} · {r.pitStatus}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Expandable Unavailable Entries (100% displayed with reason breakdown, zero truncation) */}
                  {seriesV9View.unavailableEntries.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowSeriesUnavailable(v => !v)}
                          className="text-[10px] font-mono text-[var(--pi-tab-active)] hover:underline"
                        >
                          {showSeriesUnavailable ? 'Masquer' : 'Afficher'} les {seriesV9View.unavailableEntries.length} lignes / contextes indisponibles dans Series↔V9
                        </button>
                        <div className="flex flex-wrap gap-1 font-mono text-[9px]">
                          {Object.entries(seriesV9View.metadata.unavailableReasonCounts || {}).map(([reason, cnt]) => (
                            <span key={reason} className="si-badge si-badge-derivation">
                              {reason}: {cnt}
                            </span>
                          ))}
                        </div>
                      </div>
                      {showSeriesUnavailable && (
                        <div className="max-h-48 overflow-y-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 font-mono text-[9.5px] space-y-1">
                          {seriesV9View.unavailableEntries.map((u, idx) => (
                            <div key={idx} className="text-[var(--pi-text-muted)]">
                              {u.family} · {u.fixture_side} · ligne {u.line ?? '—'} · <strong>{u.reason}</strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                    <ShieldCheck size={11} className="inline mr-1 text-emerald-500" />
                    {seriesV9View.guard}
                  </div>
                </>
              )}
            </div>
          </PiDomainCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 7: LINE DEPTH — 4 / 5A / 5B                               */}
      {/* ===================================================================== */}
      {activePerspective === 'line_depth' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-line-depth">
          <PiSurfacePanel className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="font-mono text-amber-700 dark:text-amber-300">
              {depthAndContra.experimental5bGuard}
            </span>
            <div className="flex flex-wrap items-center gap-1 font-mono">
              <span className="si-badge si-badge-historical">4 (P2-C2): {depthAndContra.summaryCounts.comp4Count}</span>
              <span className="si-badge si-badge-native">5A: {depthAndContra.summaryCounts.comp5aCount}</span>
              <span className="si-badge si-badge-contextual">5B Core: {depthAndContra.summaryCounts.comp5bCoreCount}</span>
              <span className="si-badge si-badge-published">5B Tail: {depthAndContra.summaryCounts.comp5bTailCount}</span>
            </div>
          </PiSurfacePanel>

          {/* GLOBAL TOTAL Reference Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
            {depthAndContra.globalTotalRows.map(gt => (
              <div key={gt.family} className="px-2.5 py-1.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[10px] font-mono">
                <div className="flex items-center justify-between">
                  <strong className="text-[var(--pi-text-primary)]">{gt.family} · GLOBAL</strong>
                  <span className="si-badge si-badge-native">{gt.producer}</span>
                </div>
                <div className="text-[var(--pi-text-secondary)] mt-0.5">
                  Ligne {formatMetricNum(gt.line, 1)} · λ={formatMetricNum(gt.lambda, 2)} · P(O)={formatPct(gt.probabilityOver, 1)}
                </div>
              </div>
            ))}
          </div>

          <PiDomainCard
            domain="pi"
            title={`Matrice Comparative Line Depth — 4 / 5A / 5B (${filteredDepthRows.length} lignes affichées)`}
            headerRight={
              <div className="flex flex-wrap items-center gap-1">
                {['ALL', 'HOME', 'AWAY'].map(s => (
                  <PiFilterChip key={s} selected={depthScopeFilter === s} onClick={() => setDepthScopeFilter(s)}>
                    {s === 'ALL' ? 'H+A' : s}
                  </PiFilterChip>
                ))}
                <span className="text-[var(--pi-border-strong)]">|</span>
                {['ALL', 'OVER', 'UNDER'].map(d => (
                  <PiFilterChip key={d} selected={depthDirFilter === d} onClick={() => setDepthDirFilter(d)}>
                    {d === 'ALL' ? 'O+U' : d}
                  </PiFilterChip>
                ))}
                <span className="text-[var(--pi-border-strong)]">|</span>
                {['ALL', 'CORE', 'TAIL_EXTENSION'].map(z => (
                  <PiFilterChip key={z} selected={depthZoneFilter === z} onClick={() => setDepthZoneFilter(z)}>
                    {z === 'ALL' ? 'Zones' : z === 'CORE' ? 'Core' : 'Tail'}
                  </PiFilterChip>
                ))}
                <select
                  aria-label="Filtrer par statut 5B"
                  value={depthStatusFilter}
                  onChange={e => setDepthStatusFilter(e.target.value)}
                  className="si-filter-select"
                >
                  <option value="ALL">Tous statuts 5B</option>
                  <option value="CORE_COMPATIBLE">Core Compatible</option>
                  <option value="TAIL_EXTENSION_COMPATIBLE">Tail Extension</option>
                  <option value="MATERIAL_MECHANISM_CONTRADICTION">Contradiction Méc.</option>
                  <option value="INSUFFICIENT_EVIDENCE_OR_UNFAVORABLE_PRESSURE">Insuffisant / Déf.</option>
                </select>
              </div>
            }
          >
            <div className="p-2 si-table-scroll">
              <table className="si-compact-table" data-testid="si-line-depth-table">
                <thead>
                  <tr>
                    <th>Famille · Scope</th>
                    <th>Dir. &amp; Ligne</th>
                    <th className="text-right">P Native</th>
                    <th className="text-center">Réf. 4</th>
                    <th className="text-center">Baseline 5A</th>
                    <th className="text-center">5B (Exp.) · Zone</th>
                    <th>Preuves, Conflits &amp; Limites (per_line_evidence)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDepthRows.map(r => {
                    const st5b = DEPTH_5B_STATUS_META[r.comp5bStatus] || DEPTH_5B_STATUS_META.INSUFFICIENT_EVIDENCE;
                    return (
                      <tr key={r.id} data-line-depth-row={r.id} data-5b-status={r.comp5bStatus}>
                        <td className="font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
                          {r.family} · <span style={{ color: r.scope === 'HOME' ? 'var(--si-team-home)' : 'var(--si-team-away)' }}>{r.scope}</span>
                        </td>
                        <td className="font-mono whitespace-nowrap">
                          <strong>{r.direction} {r.line}</strong>
                          {r.isMixedOverUnderLine && (
                            <span className="ml-1 si-badge si-badge-contradiction" title="Soutien simultané OVER et UNDER en 5B — Mixed Evidence">
                              Mixed O/U
                            </span>
                          )}
                        </td>
                        <td className="text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)]">
                          {formatPct(r.nativeProb, 1)}
                        </td>
                        <td className="text-center">
                          {r.comp4Compatible ? (
                            <span className="si-badge si-badge-contextual">✓ 4</span>
                          ) : (
                            <span className="text-[var(--pi-text-dim)]">—</span>
                          )}
                        </td>
                        <td className="text-center" title={r.comp5aReasons.join(', ')}>
                          <span
                            className={`si-badge ${
                              r.comp5aStatus === 'COMPATIBLE'
                                ? 'si-badge-native'
                                : r.comp5aStatus === 'FRAGILIZED'
                                  ? 'si-badge-contradiction'
                                  : 'si-badge-derivation'
                            }`}
                          >
                            {r.comp5aStatus}
                          </span>
                        </td>
                        <td className="text-center whitespace-nowrap">
                          <span className={`si-badge ${st5b.badgeClass}`}>{st5b.shortLabel}</span>{' '}
                          <span className="font-mono text-[9px] text-[var(--pi-text-muted)]">{r.comp5bZone}</span>
                          {r.expressionRegime === 'CONTRADICTION' &&
                            (r.comp5bStatus === 'CORE_COMPATIBLE' || r.comp5bStatus === 'TAIL_EXTENSION_COMPATIBLE') && (
                              <span
                                className="ml-1 si-badge si-badge-derivation"
                                title="Ligne compatible conservée bien qu’une autre ligne de cette orientation présente une contradiction mécanique 5B (contradiction locale ≠ veto d’orientation)."
                              >
                                Ori. contra. (ligne OK)
                              </span>
                            )}
                        </td>
                        <td className="font-mono text-[9px]">
                          <div className="flex flex-wrap gap-1">
                            {r.materialMechanismContradiction.map(x => (
                              <span key={x} className="si-badge si-badge-contradiction">{x}</span>
                            ))}
                            {r.historicalContextConflict.map(x => (
                              <span key={x} className="si-badge si-badge-diagnostic">{x}</span>
                            ))}
                            {r.unfavorableHistorical.map(x => (
                              <span key={x} className="si-badge si-badge-historical">{x}</span>
                            ))}
                            {r.nominalRarity.map(x => (
                              <span key={x} className="si-badge si-badge-derivation">{x}</span>
                            ))}
                            {r.insufficientEvidence.map(x => (
                              <span key={x} className="si-badge si-badge-derivation">{x}</span>
                            ))}
                            {r.materialMechanismContradiction.length === 0 &&
                              r.historicalContextConflict.length === 0 &&
                              r.unfavorableHistorical.length === 0 &&
                              r.nominalRarity.length === 0 &&
                              r.insufficientEvidence.length === 0 && (
                                <span className="text-[var(--pi-text-muted)]">Aucune réserve active</span>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </PiDomainCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PERSPECTIVE 8: SUPER SIGNAL EVIDENCE INSPECTOR                        */}
      {/* ===================================================================== */}
      {activePerspective === 'signal_inspector' && (
        <div className="flex flex-col gap-2" data-testid="si-ev-panel-signal-inspector">
          {/* Dynamic Category Counters Strip (L3 computed dynamically, L2 never presented as validated!) */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="si-badge si-badge-published">LEGACY_ENRICHED: {signalInspector.categoryCounts.LEGACY_ENRICHED}</span>
            <span className="si-badge si-badge-native">STATISTICAL_CANDIDATE: {signalInspector.categoryCounts.STATISTICAL_CANDIDATE}</span>
            <span className="si-badge si-badge-contextual">CROSS_FAMILY_CANDIDATE: {signalInspector.categoryCounts.CROSS_FAMILY_CANDIDATE}</span>
            <span className="si-badge si-badge-contradiction">Near Miss: {signalInspector.categoryCounts.NEAR_MISS}</span>
            <span className="si-badge si-badge-historical">L0: {signalInspector.categoryCounts.L0}</span>
            <span className="si-badge si-badge-contextual">L1: {signalInspector.categoryCounts.L1}</span>
            <span className="si-badge si-badge-native" title="L2 est un candidat exploratoire non validé scientifiquement">
              L2 (Non validé): {signalInspector.categoryCounts.L2}
            </span>
            <span className="si-badge si-badge-published" data-testid="si-dynamic-l3-count">
              L3 qualifiés: {signalInspector.categoryCounts.L3}
            </span>
            <span className="si-badge si-badge-derivation">
              Insufficient Evidence: {signalInspector.categoryCounts.INSUFFICIENT_EVIDENCE}
            </span>
          </div>

          <PiDomainCard
            domain="pi"
            title={`Super Signal Evidence Inspector (${filteredSignals.length} ${filteredSignals.length > 1 ? 'signaux enrichis' : 'signal enrichi'})`}
            headerRight={
              <div className="flex flex-wrap items-center gap-1">
                {['ALL', 'LEGACY_ENRICHED', 'STATISTICAL_CANDIDATE', 'CROSS_FAMILY_CANDIDATE'].map(orig => (
                  <PiFilterChip key={orig} selected={signalOriginFilter === orig} onClick={() => setSignalOriginFilter(orig)}>
                    {orig === 'ALL' ? 'Toutes origines' : orig.replace('_CANDIDATE', '').replace('_ENRICHED', '')}
                  </PiFilterChip>
                ))}
                <span className="text-[var(--pi-border-strong)]">|</span>
                {[
                  { id: 'ALL', label: 'Tous niveaux' },
                  { id: 'L2_CANDIDATE_SUPER_SIGNAL', label: 'L2' },
                  { id: 'L1_REMARKABLE_STRUCTURE', label: 'L1' },
                  { id: 'NEAR_MISS', label: 'Near Miss' }
                ].map(g => (
                  <PiFilterChip key={g.id} selected={signalGradFilter === g.id} onClick={() => setSignalGradFilter(g.id)}>
                    {g.label}
                  </PiFilterChip>
                ))}
              </div>
            }
          >
            <div className="p-2.5 flex flex-col gap-2">
              {filteredSignals.length === 0 ? (
                <div className="p-2 text-[10.5px] font-mono text-[var(--pi-text-muted)]">
                  Aucun signal enrichi ne correspond à ce filtre pour cette rencontre.
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                  {filteredSignals.map(sig => {
                    const gradMeta = getSignalGateGraduationMeta(sig.graduationLevel);
                    const origMeta = SIGNAL_ORIGIN_META[sig.origin] || { shortLabel: sig.origin, badgeClass: 'si-badge-historical' };
                    return (
                      <div
                        key={sig.key}
                        data-signal-card={sig.signalId}
                        className="rounded-md border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col gap-1.5 text-[10.5px]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5 border-b border-[var(--pi-border-subtle)] pb-1.5">
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-[11px] text-[var(--pi-text-primary)] flex items-center gap-1.5">
                              <Sparkles size={12} className="text-[var(--pi-tab-active)] shrink-0" />
                              <span>{sig.signalId}</span>
                            </div>
                            <div className="text-[9.5px] text-[var(--pi-text-muted)]">
                              {formatSignalGateMechanismLabel(sig.mechanismTag)} · Scope <strong>{sig.orientation.scope}</strong>
                              {sig.orientation.dominantTeam ? ` · Dominant: ${sig.orientation.dominantTeam}` : ''}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <span className={`si-badge ${origMeta.badgeClass}`}>{origMeta.shortLabel}</span>
                            <span className={`si-badge ${gradMeta.badgeClass}`} title={gradMeta.description}>
                              {gradMeta.shortLabel}
                            </span>
                            {sig.isNearMiss && <span className="si-badge si-badge-contradiction">NEAR_MISS</span>}
                            <span className="si-badge si-badge-derivation">
                              Slice1: {sig.slice1BaselineActive ? 'Actif' : 'Inactif'}
                            </span>
                          </div>
                        </div>

                        {/* Operands Strip */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 font-mono text-[9.5px] bg-[var(--pi-bg-card)] p-1.5 rounded border border-[var(--pi-border-subtle)]">
                          <div>
                            <div className="text-[8.5px] text-[var(--pi-text-muted)]">Niveau abs.</div>
                            <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(sig.operands.absoluteLevel, 3)}</strong>
                          </div>
                          <div>
                            <div className="text-[8.5px] text-[var(--pi-text-muted)]">Relatif / Réf.</div>
                            <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(sig.operands.relativeLevelVsReference, 2)}×</strong>
                          </div>
                          <div>
                            <div className="text-[8.5px] text-[var(--pi-text-muted)]">Rang empirique</div>
                            <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(sig.operands.empiricalRarityRank, 3)}</strong>
                          </div>
                          <div>
                            <div className="text-[8.5px] text-[var(--pi-text-muted)]">Désaccord vs B1</div>
                            <strong className="text-[var(--pi-text-primary)]">{formatSignedDelta(sig.operands.estimatorDisagreementVsB1, 2)}</strong>
                          </div>
                        </div>

                        {/* Distinct Family Domains & Dependency Guards */}
                        <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
                          {sig.distinctFamilyDomains.map(d => (
                            <span key={d} className="si-badge si-badge-native">{d}</span>
                          ))}
                          {sig.dependencyGuards.map(g => (
                            <span key={g} className="si-badge si-badge-derivation">{g}</span>
                          ))}
                          <span className="si-badge si-badge-historical">decision_effect={sig.decisionEffect}</span>
                        </div>

                        {/* Constitutive Structural Mechanisms from source signal */}
                        {sig.structuralMechanisms && Object.keys(sig.structuralMechanisms).length > 0 && (
                          <div className="flex flex-wrap gap-1 font-mono text-[9px] bg-[var(--pi-bg-card)] px-1.5 py-1 rounded border border-[var(--pi-border-subtle)]" data-testid="si-signal-structural-mechanisms">
                            <span className="text-[var(--pi-text-muted)] font-bold">Mécanismes :</span>
                            {Object.entries(sig.structuralMechanisms)
                              .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
                              .slice(0, 8)
                              .map(([k, v]) => (
                                <span key={k} className="text-[var(--pi-text-secondary)]">
                                  {k}=<strong>{typeof v === 'number' ? v.toFixed(3) : String(v)}</strong>
                                </span>
                              ))}
                          </div>
                        )}

                        {/* Rationale & Favorable / Unfavorable / Contradictions */}
                        <div className="text-[10px] text-[var(--pi-text-secondary)]">
                          <strong>Graduation :</strong> {sig.graduationRationale}
                        </div>

                        {sig.favorableFactors.length > 0 && (
                          <div className="text-[9.5px] text-emerald-700 dark:text-emerald-400">
                            <strong>Soutiens :</strong> {sig.favorableFactors.join(' · ')}
                          </div>
                        )}
                        {sig.linkedContradictions.length > 0 && (
                          <div className="text-[9.5px] text-amber-700 dark:text-amber-300 font-mono">
                            <strong>Contradictions liées :</strong> {sig.linkedContradictions.join(' · ')}
                          </div>
                        )}
                        {sig.unfavorableFactors.length > 0 && (
                          <div className="text-[9.5px] text-[var(--pi-text-muted)]">
                            <strong>Limites / Réserves :</strong> {sig.unfavorableFactors.join(' · ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Slice 1 -> Slice 2A Continuity + L0/Insufficient Gate Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 pt-2 border-t border-[var(--pi-border-subtle)]">
                <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 text-[10px] font-mono">
                  <div className="font-bold text-[var(--pi-text-primary)] mb-1">
                    Continuité Slice 1 → Slice 2A &amp; Parité 6 Flags Natifs V9
                  </div>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {Object.entries(signalInspector.nativeParity).map(([flag, active]) => (
                      <span key={flag} className={`si-badge ${active ? 'si-badge-published' : 'si-badge-historical'}`}>
                        {flag}: {active ? 'ON' : 'off'}
                      </span>
                    ))}
                  </div>
                  {signalInspector.continuity && (
                    <div className="text-[9.5px] text-[var(--pi-text-secondary)] space-y-0.5">
                      <div>Statut continuité : <strong>{signalInspector.continuity.continuity_status}</strong> (réf. {signalInspector.continuity.baseline_checkpoint_reference})</div>
                      <div>Retenus L2 : {(signalInspector.continuity.retained_in_slice_2a_l2 || []).length} · Nouveaux L2 : {(signalInspector.continuity.new_in_slice_2a_l2 || []).length} · Retirés S1 : {(signalInspector.continuity.retired_from_slice_1 || []).length}</div>
                    </div>
                  )}
                </div>

                <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2 text-[10px]">
                  <div className="font-bold text-[var(--pi-text-primary)] mb-1 font-mono">
                    Scopes L0 &amp; Insufficient Evidence ({signalInspector.gateL0OrInsufficient.length})
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-0.5 font-mono text-[9.5px]">
                    {signalInspector.gateL0OrInsufficient.map(g => (
                      <div key={g.id} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[var(--pi-text-secondary)]">
                        <span className="shrink-0"><strong>{g.family} · {g.scope}</strong> ({g.graduationLevel})</span>
                        <span className="text-[var(--pi-text-muted)] text-right">
                          {formatSignalGateReason(g.rationale)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                <ShieldCheck size={11} className="inline mr-1 text-emerald-500" />
                {signalInspector.guard}
              </div>
            </div>
          </PiDomainCard>
        </div>
      )}
    </div>
  );
}
