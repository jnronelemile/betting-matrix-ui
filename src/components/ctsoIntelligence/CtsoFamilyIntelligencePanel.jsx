import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Link2,
  MessageSquareQuote,
  Sparkles,
} from 'lucide-react';
import {
  CTSO_FAMILIES,
  CTSO_FAMILY_LABELS,
  CTSO_PHENOMENA_META,
  CTSO_QUALIFICATIONS_META,
  CTSO_RELATIONS_META,
  CTSO_SCOPE_LABELS,
  CTSO_STANCE_LABELS,
  expressionMatchesFilters,
  formatCtsoProducerLabel,
  formatCtsoRepresentationLabel,
  formatHumanSelectionLabel,
  formatLambdaTagLabel,
  formatNativeCatalogLabel,
  formatNativeNumber,
  formatNativeProb,
  formatPredicateHuman,
  getCtsoTicketMarketMeta,
  getDepthReadableLabel,
  isCtsoDoubleChance,
  resolveExpressionDisposition,
} from '../../utils/ctsoIntelligenceSelectors';
import {
  formatCompressionRegimeLabel,
  getSignalActivationStateMeta,
  SIGNAL_ORIGIN_DISPLAY_META,
} from '../../utils/statisticalIntelligencePresentation';
import { getSuperSignalKnowledge } from '../../utils/superSignalsKnowledge';
import { CtsoSeriesConfrontationBlock } from './CtsoSeriesConfrontationBlock';

function qualToneClass(tone) {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'amber':
      return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'indigo':
      return 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    case 'sky':
      return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30';
    default:
      return 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  }
}

function scopeStatusBadgeClass(status) {
  if (status === 'PRIORITY') {
    return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (status === 'RESERVE') {
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30';
  }
  if (status === 'UNAVAILABLE') {
    return 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-700';
  }
  return 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700';
}

function stanceBadgeClass(stance) {
  if (stance === 'retained') {
    return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (stance === 'alternative') {
    return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30';
  }
  return 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600';
}

function formatSigned(val, decimals = 2) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals).replace('.', ',')}`;
}

function barSharePct(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) return 50;
  const s = Math.max(0, a) + Math.max(0, b);
  if (s <= 0) return 50;
  return Math.max(6, Math.min(94, (Math.max(0, a) / s) * 100));
}

/**
 * Synthèse comparative structurée des mécanismes scellés (zéro recalcul).
 * Les blocs JSON bruts complets restent repliables en dessous.
 */
function CtsoComparativeMechanisms({ fam, homeShort, awayShort }) {
  const mechanisms = fam?.mechanisms || {};
  const prodHome = mechanisms.production_home?.value?.unified || null;
  const prodAway = mechanisms.production_away?.value?.unified || null;
  const prodHomeSup = mechanisms.production_home?.value?.support || null;
  const prodAwaySup = mechanisms.production_away?.value?.support || null;
  const relProd = mechanisms.relative_production?.value || null;
  const totalDuel = mechanisms.total_and_duel?.value || null;
  const comp = mechanisms.team_total_compensation?.value || null;
  const b1Home = mechanisms.b1_home?.value || null;
  const b1Away = mechanisms.b1_away?.value || null;
  const penHome = mechanisms.penetration_home?.value || null;
  const penAway = mechanisms.penetration_away?.value || null;
  const siegeHome = mechanisms.siege_home?.value || null;
  const siegeAway = mechanisms.siege_away?.value || null;
  const latHome = mechanisms.lateral_home?.value || null;
  const latAway = mechanisms.lateral_away?.value || null;
  const tc = mechanisms.territorial_control?.value || null;
  const open = mechanisms.match_openness?.value?.transformed_score || null;
  const shield = mechanisms.defensive_shield?.value || null;
  const press = mechanisms.pressing?.value || null;
  const pass = mechanisms.passing_proficiency?.value || null;
  const setPiece = mechanisms.set_piece_mismatch?.value?.transformed_score || null;

  const hasContext = tc || open || shield || press || pass || setPiece;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
      {/* Production vs Référence */}
      {(prodHome || prodAway) && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Production vs Référence
            </span>
            {relProd?.dominant_contextual_side && (
              <span className="px-1.5 py-0.2 rounded font-mono text-[9.5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                dom. {relProd.dominant_contextual_side}
              </span>
            )}
          </div>
          {[
            { label: homeShort, u: prodHome, sup: prodHomeSup, b1: relProd?.HOME_native_b1, color: 'bg-emerald-500' },
            { label: awayShort, u: prodAway, sup: prodAwaySup, b1: relProd?.AWAY_native_b1, color: 'bg-sky-500' },
          ].map(side => {
            if (!side.u) return null;
            return (
              <div key={side.label} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span className="font-sans font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${side.color}`} />
                    {side.label}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    propre {formatNativeNumber(side.u.own_production, 2)} · conc. {formatNativeNumber(side.u.opponent_concessions, 2)}
                    {side.sup?.own_matches ? ` (n=${side.sup.own_matches})` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                  <span>
                    Contextuel <strong>{formatNativeNumber(side.u.contextual_estimator, 2)}</strong> vs réf. {formatNativeNumber(side.u.venue_reference, 2)}
                  </span>
                  <span className="text-slate-500">
                    Δ B1 {formatSigned(side.u.estimator_disagreement_vs_b1, 2)}
                  </span>
                </div>
              </div>
            );
          })}
          {relProd && (
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                <span>Part attendue {formatNativeProb(relProd.home_expected_share, 0)}</span>
                <span>{formatNativeProb(relProd.away_expected_share, 0)}</span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex gap-[2px]">
                <div
                  className="h-full bg-emerald-500/80 rounded-l-full"
                  style={{ width: `${barSharePct(relProd.home_expected_share, relProd.away_expected_share)}%` }}
                />
                <div className="h-full bg-sky-500/80 rounded-r-full flex-1" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Total & Duel H2H */}
      {totalDuel && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Total &amp; Duel H2H
            </span>
            <span className="px-1.5 py-0.2 rounded font-mono text-[9.5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300">
              {formatCtsoProducerLabel(totalDuel.effective_producer)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10.5px]">
            <span className="text-slate-500 font-sans">Ligne / λ Total</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {totalDuel.event_line ?? '—'} · λ {formatNativeNumber(totalDuel.published_lambda, 2)}
            </span>
            <span className="text-slate-500 font-sans">Prob. Over native</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {formatNativeProb(totalDuel.published_probability_over, 2)}
            </span>
            <span className="text-slate-500 font-sans">Label H2H natif</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {totalDuel.h2h_diagnostic?.operational_status === 'NOT_PRODUCED'
                ? 'Non produit'
                : `${totalDuel.h2h_diagnostic?.favored_side === 'HOME' ? `V1 ${homeShort}` : totalDuel.h2h_diagnostic?.favored_side === 'AWAY' ? `V2 ${awayShort}` : '—'} (${formatNativeProb(totalDuel.h2h_diagnostic?.home_probability_native, 1)})`}
            </span>
            <span className="text-slate-500 font-sans">Réconciliation B1</span>
            <span className="text-right text-slate-600 dark:text-slate-300">
              {formatCtsoProducerLabel(totalDuel.total_vs_team_b1_reconciliation?.status)}
            </span>
          </div>
        </div>
      )}

      {/* Compensation Team ↔ Total */}
      {comp && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Compensation Team ↔ Total
            </span>
            {comp.is_substantive_asymmetric_cancellation && (
              <span className="px-1.5 py-0.2 rounded font-mono text-[9.5px] border border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300">
                asymétrique
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10.5px]">
            <span className="text-slate-500 font-sans">Δ signé {homeShort}</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {formatSigned(comp.signed_delta_home, 2)}
            </span>
            <span className="text-slate-500 font-sans">Δ signé {awayShort}</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {formatSigned(comp.signed_delta_away, 2)}
            </span>
            <span className="text-slate-500 font-sans">Δ net global</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {formatSigned(comp.net_global_delta, 2)}
            </span>
            <span className="text-slate-500 font-sans">Taux d’annulation</span>
            <span className="text-right text-slate-800 dark:text-slate-200">
              {typeof comp.cancellation_rate === 'number' ? formatNativeProb(comp.cancellation_rate, 0) : '—'}
            </span>
          </div>
        </div>
      )}

      {/* Compression B1 MD1 */}
      {(b1Home || b1Away) && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Standardisation &amp; Compression B1
          </div>
          {[
            { label: homeShort, b1: b1Home, dot: 'bg-emerald-500' },
            { label: awayShort, b1: b1Away, dot: 'bg-sky-500' },
          ].map(side => {
            const cmp = side.b1?.lambda_and_compression_md1;
            const rawMean = side.b1?.source_production?.raw_venue_mean;
            if (!cmp) return null;
            return (
              <div key={side.label} className="space-y-0.5 border-b border-slate-200/50 dark:border-slate-800/60 last:border-b-0 pb-1 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${side.dot}`} />
                    {side.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-700 dark:text-slate-300">
                    brut {formatNativeNumber(rawMean, 2)} → λ {formatNativeNumber(cmp.lambda_published_team_b1, 2)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate" title={cmp.compression_regime || ''}>
                  {formatCompressionRegimeLabel(cmp.compression_regime)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pénétration (Shots/SOT) */}
      {(penHome || penAway) && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Pénétration &amp; Zones de tir (L5 WMA)
          </div>
          {[
            { label: homeShort, p: penHome, dot: 'bg-emerald-500' },
            { label: awayShort, p: penAway, dot: 'bg-sky-500' },
          ].map(s => {
            if (!s.p) return null;
            const wma = s.p.absolute_volumes_wma_league || {};
            const r = s.p.ratios || {};
            return (
              <div key={s.label} className="space-y-0.5 text-[10px] font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                    {s.label}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    Surf. {formatNativeNumber(wma.shots_inside_box_for, 1)} · Hors {formatNativeNumber(wma.shots_outside_box_for, 1)}
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Part surface {formatNativeProb(r.box_shot_share_l5, 1)} · Touches/tir {formatNativeNumber(r.box_touches_per_shot_l5, 2)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Siège & Blocs (Corners) */}
      {(siegeHome || siegeAway) && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Siège, Blocs &amp; Centres (Corners)
          </div>
          {[
            { label: homeShort, sg: siegeHome, dot: 'bg-emerald-500' },
            { label: awayShort, sg: siegeAway, dot: 'bg-sky-500' },
          ].map(s => {
            if (!s.sg) return null;
            const ref = s.sg.corners_production_reference || {};
            const blk = s.sg.defensive_blocking_and_saves || {};
            const prs = s.sg.territorial_and_attacking_pressure || {};
            return (
              <div key={s.label} className="space-y-0.5 text-[10px] font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                    {s.label}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    C0 {ref.attacker_corners_c0_production ?? '—'} · C2 {ref.contextual_corners_c2 ?? '—'} · Q {ref.defender_corners_conceded_q ?? '—'}
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Blocs adv. {formatNativeProb(blk.defender_blocked_share_of_shots_conceded_l5, 0)} · Centres {formatNativeNumber(prs.attacker_crosses_acc_l5_wma, 2)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Jeu latéral (Touches) */}
      {(latHome || latAway) && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Jeu latéral &amp; Dégagements (Touches)
          </div>
          {[
            { label: homeShort, lt: latHome, dot: 'bg-emerald-500' },
            { label: awayShort, lt: latAway, dot: 'bg-sky-500' },
          ].map(s => {
            if (!s.lt?.components) return null;
            const c = s.lt.components;
            return (
              <div key={s.label} className="space-y-0.5 text-[10px] font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                    {s.label}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    Dég. {formatNativeNumber(c.attacker_clearances_season, 1)} · Tacles {formatNativeNumber(c.attacker_tackles_season, 1)}
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  PPDA {formatNativeNumber(c.attacker_ppda_l5_wma, 2)} · Directness {formatNativeNumber(c.attacker_style_directness_season, 3)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Indices contextuels & opérandes tactiques bilatéraux */}
      {hasContext && (
        <div className="md:col-span-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Indices tactiques contextuels (natifs)
          </div>
          <div className="flex flex-wrap gap-2 text-[10.5px] font-mono">
            {tc?.transformed_score?.field_control_ratio_home != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Field Control H: {formatNativeNumber(tc.transformed_score.field_control_ratio_home, 3)}
              </span>
            )}
            {open?.match_openness_index != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Openness: {formatNativeNumber(open.match_openness_index, 2)} (z={formatSigned(open.match_openness_z_score, 2)})
              </span>
            )}
            {pass?.raw_operands?.home_possession_avg != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Poss.: {formatNativeNumber(pass.raw_operands.home_possession_avg, 1)}% / {formatNativeNumber(pass.raw_operands.away_possession_avg, 1)}%
              </span>
            )}
            {pass?.raw_operands?.home_pass_accuracy_pct != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Passes: {formatNativeNumber(pass.raw_operands.home_pass_accuracy_pct, 1)}% / {formatNativeNumber(pass.raw_operands.away_pass_accuracy_pct, 1)}%
              </span>
            )}
            {press?.raw_operands?.home_ppda_l5_wma_league != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                PPDA L5: {formatNativeNumber(press.raw_operands.home_ppda_l5_wma_league, 2)} / {formatNativeNumber(press.raw_operands.away_ppda_l5_wma_league, 2)}
              </span>
            )}
            {shield?.raw_operands?.home_xga != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                xGA: {formatNativeNumber(shield.raw_operands.home_xga, 2)} / {formatNativeNumber(shield.raw_operands.away_xga, 2)} · CS {shield.raw_operands.home_clean_sheets ?? '—'}/{shield.raw_operands.away_clean_sheets ?? '—'}
              </span>
            )}
            {shield?.transformed_score?.true_defensive_shield_gap_home_minus_away != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Def. Shield Δ: {formatSigned(shield.transformed_score.true_defensive_shield_gap_home_minus_away, 3)}
              </span>
            )}
            {setPiece?.set_piece_mismatch_gap_home_minus_away != null && (
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Set-piece Δ: {formatSigned(setPiece.set_piece_mismatch_gap_home_minus_away, 3)}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ExpressionCard({
  expr,
  matchEntry,
  allExpressions,
  receipts,
  references,
  highlightedFindingId,
  matchesFilter,
  onJumpToExpression,
  defaultDetailsOpen = false,
}) {
  const [detailsOpen, setDetailsOpen] = useState(defaultDetailsOpen);
  const [showL3Inline, setShowL3Inline] = useState(false);
  const primaryFinding = expr.l4Finding || expr.l3Finding;
  const hasBothL3L4 = Boolean(expr.l3Finding && expr.l4Finding);
  const isL4Primary = Boolean(expr.l4Finding);
  const { stance } = resolveExpressionDisposition(expr, receipts);
  const marketMeta = getCtsoTicketMarketMeta(expr.market);
  const isHighlighted =
    highlightedFindingId &&
    (expr.l4Finding?.findingId === highlightedFindingId ||
      expr.l3Finding?.findingId === highlightedFindingId);

  const combinedAnns = useMemo(() => {
    const out = [];
    const seen = new Set();
    for (const a of [
      ...(expr.l4Finding?.annotations || []),
      ...(expr.l3Finding?.annotations || []),
    ]) {
      if (!seen.has(a.annotationId)) {
        seen.add(a.annotationId);
        out.push(a);
      }
    }
    return out;
  }, [expr.l3Finding, expr.l4Finding]);

  const phenomenaCodes = [...new Set(combinedAnns.map(a => a.phenomenon).filter(Boolean))];
  const qualCodes = [...new Set(combinedAnns.map(a => a.qualification).filter(Boolean))];
  const relations = combinedAnns.filter(a => a.relation && Array.isArray(a.expression_ids) && a.expression_ids.length > 0);
  const depthLabel = getDepthReadableLabel(expr, expr.lambdaTags || [], combinedAnns);
  const hybridTitle = formatHumanSelectionLabel(expr, matchEntry?.identity, matchEntry?.displayTeams);

  const isDoubleChance = isCtsoDoubleChance(expr);
  const probLabel = (() => {
    if (isDoubleChance) {
      return 'Prob. native indisponible';
    }
    if (expr.market === 'H2H') {
      return 'Label binaire H2H (victoire stricte / égalité distinctes)';
    }
    if (typeof expr.probability === 'number') {
      return `Prob. ${formatNativeProb(expr.probability, 1)}`;
    }
    return expr.representation || '—';
  })();

  const l3Receipt = expr.l3_result_id ? receipts?.[expr.l3_result_id] : null;
  const l4Receipt = expr.l4_result_id ? receipts?.[expr.l4_result_id] : null;

  return (
    <article
      id={`ctso-expr-${expr.expressionId.replace(/[^a-zA-Z0-9_-]/g, '_')}`}
      className={`rounded-xl border px-3.5 py-3 transition-colors ${
        isHighlighted
          ? 'border-sky-500 bg-sky-500/[0.06] ring-1 ring-sky-500/40'
          : stance === 'retained'
            ? 'border-emerald-500/30 bg-white dark:bg-slate-900'
            : stance === 'abstention'
              ? 'border-slate-300/80 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/60'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
      } ${!matchesFilter ? 'opacity-50' : ''}`}
    >
      {/* En-tête hybride compatible 1xBet */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${marketMeta.containerClass} ${marketMeta.labelClass}`}>
              {hybridTitle}
            </span>
            {stance && (
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${stanceBadgeClass(stance)}`}>
                {CTSO_STANCE_LABELS[stance] || stance}
              </span>
            )}
            {depthLabel && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {depthLabel}
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {probLabel}
            {(expr.market !== 'H2H' || isDoubleChance) && expr.predicate && (
              <span> · {formatPredicateHuman(expr.predicate, matchEntry?.displayTeams)}</span>
            )}
          </div>
        </div>

        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
          {expr.expertise === 'L3_L4' ? 'L3/L4' : 'L3'} · {expr.scope}
        </span>
      </div>

      {/* Axe 3 — Conclusion finale LLM (L4 prioritaire, accès direct au jugement initial L3) */}
      {primaryFinding?.text?.conclusion && (
        <div
          className={`mt-2.5 rounded-lg border border-l-[3px] px-3 py-2 space-y-1.5 ${
            stance === 'retained'
              ? 'border-emerald-500/25 border-l-emerald-500 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.07]'
              : stance === 'abstention'
                ? 'border-slate-300/70 dark:border-slate-700 border-l-slate-400 dark:border-l-slate-500 bg-slate-100/70 dark:bg-slate-950/60'
                : 'border-indigo-500/25 border-l-indigo-500 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.07]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <MessageSquareQuote size={12} className={stance === 'retained' ? 'text-emerald-600 dark:text-emerald-400' : stance === 'abstention' ? 'text-slate-500' : 'text-indigo-600 dark:text-indigo-400'} />
              <span>{isL4Primary ? 'Conclusion finale · L4' : 'Jugement initial · L3'}</span>
              <span className="px-1 py-px rounded text-[8px] font-mono font-semibold border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                Jugement LLM
              </span>
            </span>
            {hasBothL3L4 && (
              <button
                type="button"
                onClick={() => setShowL3Inline(prev => !prev)}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-medium border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:border-indigo-500/40 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
              >
                {showL3Inline ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                <span>{showL3Inline ? 'Masquer L3' : 'Voir jugement initial (L3)'}</span>
              </button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
            {primaryFinding.text.conclusion}
          </p>
          {showL3Inline && expr.l3Finding?.text?.conclusion && (
            <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-0.5">
                Jugement initial (L3 · avant confrontation Series)
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {expr.l3Finding.text.conclusion}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Conditions, contradictions & limites significatives (verbatim, jamais inventées) */}
      {(primaryFinding?.text?.contradictions?.length > 0 ||
        primaryFinding?.text?.uncertainty ||
        combinedAnns.some(a => a.qualification === 'condition' && a.quote)) && (
        <div className="mt-2 space-y-1">
          {primaryFinding?.text?.contradictions?.length > 0 && (
            <div className="rounded-md border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1.5 space-y-0.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Contradictions
              </div>
              {primaryFinding.text.contradictions.map((c, idx) => (
                <div key={idx} className="text-[11px] text-slate-700 dark:text-slate-300 flex gap-1.5 leading-snug">
                  <AlertCircle size={11} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{c.text}</span>
                </div>
              ))}
            </div>
          )}
          {combinedAnns
            .filter(a => a.qualification === 'condition' && a.quote)
            .slice(0, 2)
            .map(cond => (
              <div
                key={`cond-${cond.annotationId}`}
                className="text-[10.5px] text-amber-800/90 dark:text-amber-300/90 flex items-start gap-1.5 leading-snug px-1"
              >
                <span className="font-bold uppercase tracking-wide text-[9px] shrink-0 mt-0.5">
                  Condition :
                </span>
                <span>{cond.quote}</span>
              </div>
            ))}
          {primaryFinding?.text?.uncertainty && (
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 leading-snug px-1">
              <span className="font-semibold uppercase tracking-wide text-[9px] text-slate-400 shrink-0 mt-0.5">
                Limite :
              </span>
              <span>{primaryFinding.text.uncertainty}</span>
            </div>
          )}
        </div>
      )}

      {/* Annotations concises + relations cliquables */}
      {(qualCodes.length > 0 || phenomenaCodes.length > 0 || relations.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {qualCodes.map(q => {
            const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
            return (
              <span
                key={q}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${qualToneClass(meta.tone)}`}
              >
                {meta.label}
              </span>
            );
          })}
          {phenomenaCodes.map(p => (
            <span
              key={p}
              className="px-1.5 py-0.5 rounded text-[10px] border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/50 text-slate-600 dark:text-slate-400"
            >
              {CTSO_PHENOMENA_META[p]?.label || p}
            </span>
          ))}
          {relations.map(rel =>
            rel.expression_ids.map(targetId => {
              const target = allExpressions?.[targetId];
              const isNativeOnly = !target || target.expertise === 'NOT_EXPERTISED';
              return (
                <button
                  key={`${rel.annotationId}-${targetId}`}
                  type="button"
                  onClick={() => onJumpToExpression?.(targetId)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors"
                  title={isNativeOnly ? 'Cible native non expertisée (même prédicat ou repère lambda)' : 'Aller à l’expression liée'}
                >
                  <Link2 size={10} />
                  <span>
                    {CTSO_RELATIONS_META[rel.relation] || rel.relation} →{' '}
                    {target ? formatNativeCatalogLabel(target, matchEntry?.identity, matchEntry?.displayTeams) : targetId.split('|').pop()}
                    {isNativeOnly ? ' (natif)' : ''}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Confrontation Series (L4) */}
      {expr.series && (
        <CtsoSeriesConfrontationBlock series={expr.series} market={expr.market} />
      )}

      {/* Approfondissement discret : L3 → L4, contradictions, métriques, provenance */}
      <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setDetailsOpen(prev => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          {detailsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>Comparer L3 → L4 · Contradictions · Provenance</span>
        </button>
        {expr.lambdaTags?.length > 0 && (
          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
            {expr.lambdaTags.map(formatLambdaTagLabel).join(' · ')}
          </span>
        )}
      </div>

      {detailsOpen && (
        <div className="mt-2 space-y-2.5 text-[11.5px]">
          {expr.l3Finding && expr.l4Finding && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Jugement initial (L3)
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {expr.l3Finding.text?.conclusion}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Constat final (L4)
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {expr.l4Finding.text?.conclusion}
                </p>
              </div>
            </div>
          )}

          {primaryFinding?.text?.contradictions?.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Contradictions
              </div>
              {primaryFinding.text.contradictions.map((c, idx) => (
                <div key={idx} className="flex gap-1.5 text-slate-700 dark:text-slate-300">
                  <AlertCircle size={12} className="text-indigo-500 shrink-0 mt-0.5" />
                  <span>{c.text}</span>
                </div>
              ))}
            </div>
          )}

          {primaryFinding?.text?.uncertainty && (
            <div className="text-slate-500 dark:text-slate-400">
              Incertitude / limite : {primaryFinding.text.uncertainty}
            </div>
          )}

          <div className="rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-2 font-mono text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
            <div>event_id : {expr.event_id} · predicate_id : {expr.predicate_id?.slice(0, 12)}…</div>
            {expr.l3_result_id && (
              <div>L3 : {expr.l3_result_id.slice(0, 12)}… {l3Receipt?.sealed_at_utc ? `(${l3Receipt.sealed_at_utc})` : ''}</div>
            )}
            {expr.l4_result_id && (
              <div>L4 : {expr.l4_result_id.slice(0, 12)}… {l4Receipt?.sealed_at_utc ? `(${l4Receipt.sealed_at_utc})` : ''}</div>
            )}
            {expr.source?.ref_id && references?.[expr.source.ref_id] && (
              <div>
                src : {references[expr.source.ref_id].sha256?.slice(0, 12)}… {references[expr.source.ref_id].pointer}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

/**
 * Niveau 2 & 3 — Intelligence statistique par famille (CORNERS / SHOTS / SOT / THROWS) :
 * - Ancres natives & lambdas séparés des conclusions mécanistes L2
 * - Expressions expertisées groupées proprement par statut (Retenues / Alternatives / Abstentions)
 * - Synthèse comparative des mécanismes (JSON brut repliable) & Catalogue natif L0
 */
export function CtsoFamilyIntelligencePanel({
  matchEntry,
  activeFamily,
  onSelectFamily,
  filters,
  allExpressions,
  receipts,
  references,
  highlightedFindingId,
  leagueAnchor = null,
  onOpenSuperSignalsCatalog,
  defaultMechanismsOpen = false,
}) {
  const [showL0Catalog, setShowL0Catalog] = useState(false);
  const [showMechanisms, setShowMechanisms] = useState(defaultMechanismsOpen);
  const [focusedL0ExprId, setFocusedL0ExprId] = useState(null);
  const [signalsScope, setSignalsScope] = useState('all'); // 'family' | 'all'

  const homeShort = matchEntry?.displayTeams?.HOME || matchEntry?.identity?.teams?.HOME || 'V1';
  const awayShort = matchEntry?.displayTeams?.AWAY || matchEntry?.identity?.teams?.AWAY || 'V2';
  const fam = matchEntry?.familiesByCode?.[activeFamily] || null;
  const l2Findings = matchEntry?.l2FindingsByFamily?.[activeFamily] || [];
  const expertised = matchEntry?.expertisedByFamily?.[activeFamily] || [];
  const nativeCatalog = matchEntry?.nativeCatalogByFamily?.[activeFamily] || [];

  const groupedByStance = useMemo(() => {
    const retained = [];
    const alternative = [];
    const abstention = [];
    const withoutDisposition = [];
    for (const e of expertised) {
      const { stance } = resolveExpressionDisposition(e, receipts);
      if (stance === 'retained') retained.push(e);
      else if (stance === 'alternative') alternative.push(e);
      else if (stance === 'abstention') abstention.push(e);
      else withoutDisposition.push(e);
    }
    return [
      { id: 'retained', label: 'Retenues', items: retained },
      { id: 'alternative', label: 'Alternatives', items: alternative },
      { id: 'abstention', label: 'Abstentions', items: abstention },
      { id: 'without_disposition', label: null, items: withoutDisposition },
    ].filter(g => g.items.length > 0);
  }, [expertised, receipts]);

  // Group native L0 catalog by market for clean equivalence view
  const groupedNativeL0 = useMemo(() => {
    const byMarket = { H2H: [], TOTAL: [], TEAM: [], LAMBDA: [] };
    for (const e of nativeCatalog) {
      const bucket = byMarket[e.market] || byMarket.TEAM;
      bucket.push(e);
    }
    return byMarket;
  }, [nativeCatalog]);

  const activeSignals = useMemo(
    () => (matchEntry?.signals || []).filter(s => s.card?.identity?.active === true),
    [matchEntry?.signals]
  );

  const enrichedActiveSignals = useMemo(() => {
    return activeSignals.map(s => {
      const card = s.card || {};
      const ident = card.identity || {};
      const ori = card.orientation || {};
      const know = getSuperSignalKnowledge(ident.signal_id, ident.legacy_flag_binding);
      const famList = new Set();
      for (const ex of card.statistical_expressions || []) {
        if (ex.family) famList.add(ex.family);
      }
      for (const df of card.distinct_family_domains || []) {
        for (const token of ['CORNERS', 'SHOTS', 'SOT', 'THROWS', 'GOALS']) {
          if (String(df).toUpperCase().includes(token)) famList.add(token);
        }
      }
      if (know?.filterFamilies) {
        for (const ff of know.filterFamilies) famList.add(ff);
      }
      return {
        signalKey: s.signalKey,
        signalId: ident.signal_id,
        legacyBinding: ident.legacy_flag_binding || null,
        origin: ident.signal_origin || null,
        activationState: ident.activation_state || null,
        graduationLevel: card.graduation_level || null,
        scope: ori.scope || 'GLOBAL',
        dominantTeam: ori.dominant_team || null,
        targetTeam: ori.target_team || null,
        label: know?.shortLabel || know?.label || ident.signal_id,
        rationale: card.graduation_rationale || know?.summary || null,
        families: [...famList],
        expressions: Array.isArray(card.statistical_expressions) ? card.statistical_expressions : [],
      };
    });
  }, [activeSignals]);

  const displayedSignals = useMemo(() => {
    if (signalsScope === 'family') {
      return enrichedActiveSignals.filter(s => s.families.includes(activeFamily));
    }
    return enrichedActiveSignals;
  }, [enrichedActiveSignals, signalsScope, activeFamily]);

  if (!matchEntry) return null;

  const handleJumpToExpression = (targetId) => {
    const target = allExpressions?.[targetId];
    if (!target) return;
    if (target.family && target.family !== activeFamily) {
      onSelectFamily(target.family);
    }
    if (target.expertise === 'NOT_EXPERTISED') {
      setShowL0Catalog(true);
      setFocusedL0ExprId(targetId);
    } else {
      const domId = `ctso-expr-${targetId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      setTimeout(() => {
        document.getElementById(domId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  };

  const homeLam = fam?.lambda?.HOME;
  const awayLam = fam?.lambda?.AWAY;
  const totalLam = fam?.mechanisms?.total_and_duel?.value?.published_lambda ?? null;
  const leagueMeanAnchor = fam?.mechanisms?.b1_home?.value?.anchors_and_standardization?.league_mean_anchor ?? null;
  const nd = fam?.native_dominance;
  const isThrowsH2hNotProduced = activeFamily === 'THROWS' && nd?.status === 'NOT_PRODUCED';
  const mechEntries = Object.entries(fam?.mechanisms || {});

  return (
    <section className="space-y-3">
      {/* Ancres natives & Synthèse mécaniste L2 de la famille active */}
      {fam && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-slate-100">
                {CTSO_FAMILY_LABELS[activeFamily]} · Ancres natives (L0)
              </span>
              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                λ {homeShort} {formatNativeNumber(homeLam?.native, 2)} · λ {awayShort} {formatNativeNumber(awayLam?.native, 2)}
                {totalLam != null && ` · λ Total ${formatNativeNumber(totalLam, 2)}`}
              </span>
              {(typeof leagueAnchor === 'number' || typeof leagueMeanAnchor === 'number') && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  {typeof leagueAnchor === 'number' ? `Réf. ligue ${formatNativeNumber(leagueAnchor, 2)}` : ''}
                  {typeof leagueAnchor === 'number' && typeof leagueMeanAnchor === 'number' ? ' · ' : ''}
                  {typeof leagueMeanAnchor === 'number' ? `Moy. B1 ${formatNativeNumber(leagueMeanAnchor, 2)}` : ''}
                </span>
              )}
              {isThrowsH2hNotProduced ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  H2H natif : NOT_PRODUCED
                </span>
              ) : (
                nd?.orientation && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300">
                    Label H2H : {nd.orientation === 'HOME' ? `V1 ${homeShort}` : nd.orientation === 'AWAY' ? `V2 ${awayShort}` : nd.orientation} ({formatNativeProb(nd.observation?.p_home, 2)} / {formatNativeProb(nd.observation?.p_home_complement, 2)})
                  </span>
                )
              )}
            </div>

            <div className="flex flex-wrap gap-1">
              {Object.entries(fam.scopes || {}).map(([scopeKey, scopeVal]) => (
                <span
                  key={scopeKey}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${scopeStatusBadgeClass(scopeVal?.status)}`}
                  title={scopeVal?.reason || ''}
                >
                  {CTSO_SCOPE_LABELS[scopeKey] || scopeKey} : {formatCtsoProducerLabel(scopeVal?.status)}
                </span>
              ))}
            </div>
          </div>

          {/* Seuils lambda natifs (atteinte / dépassement strict) */}
          {(homeLam?.thresholds || awayLam?.thresholds) && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
              {homeLam?.thresholds && (
                <span>
                  {homeShort} atteinte {homeLam.thresholds.scientific_attainment} · excès {homeLam.thresholds.scientific_strict_excess} · +1/+2 : {homeLam.thresholds.scientific_plus_1}/{homeLam.thresholds.scientific_plus_2} · half-up {homeLam.thresholds.operational_half_up}
                </span>
              )}
              {awayLam?.thresholds && (
                <span>
                  {awayShort} atteinte {awayLam.thresholds.scientific_attainment} · excès {awayLam.thresholds.scientific_strict_excess} · +1/+2 : {awayLam.thresholds.scientific_plus_1}/{awayLam.thresholds.scientific_plus_2} · half-up {awayLam.thresholds.operational_half_up}
                </span>
              )}
            </div>
          )}

          {/* Synthèse mécaniste L2 (identité visuelle Jugement LLM) */}
          {l2Findings.length > 0 ? (
            <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              {l2Findings.map(l2 => {
                const isHl = highlightedFindingId === l2.findingId;
                const l2Quals = [...new Set((l2.annotations || []).map(a => a.qualification).filter(Boolean))];
                const l2Phens = [...new Set((l2.annotations || []).map(a => a.phenomenon).filter(Boolean))];
                return (
                  <div
                    key={l2.findingId}
                    className={`rounded-lg border border-l-[3px] px-3 py-2 space-y-1.5 ${
                      isHl
                        ? 'border-sky-500 border-l-sky-500 bg-sky-500/10'
                        : 'border-indigo-500/25 border-l-indigo-500 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.08]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="inline-flex flex-wrap items-center gap-1.5">
                        <MessageSquareQuote size={12} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                          Conclusion mécaniste CTSO · L2 ({CTSO_SCOPE_LABELS[l2.scope] || l2.scope})
                        </span>
                        <span className="px-1 py-px rounded text-[8px] font-mono font-semibold border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                          Jugement LLM · Scellé
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {l2Quals.map(q => {
                          const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
                          return (
                            <span key={q} className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${qualToneClass(meta.tone)}`}>
                              {meta.label}
                            </span>
                          );
                        })}
                        {l2Phens.map(p => (
                          <span key={p} className="px-1.5 py-0.5 rounded text-[10px] border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                            {CTSO_PHENOMENA_META[p]?.label || p}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
                      {l2.text?.conclusion}
                    </p>
                    {l2.text?.contradictions?.length > 0 && (
                      <div className="rounded-md border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1 space-y-0.5">
                        {l2.text.contradictions.map((c, idx) => (
                          <div key={idx} className="text-[10.5px] text-slate-700 dark:text-slate-300 flex gap-1.5 leading-snug">
                            <AlertCircle size={11} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <span>{c.text}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {l2.text?.uncertainty && (
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                        <strong className="uppercase text-[8.5px] text-slate-400 mr-1">Limite :</strong>
                        {l2.text.uncertainty}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              Aucun constat mécaniste L2 scellé pour {CTSO_FAMILY_LABELS[activeFamily]}.
            </div>
          )}
        </div>
      )}

      {/* Super Signals actifs natifs (SS-3G) directement visibles, distincts des conclusions CTSO */}
      {enrichedActiveSignals.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles size={13} className="text-amber-500 shrink-0" />
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Super Signals actifs natifs ({enrichedActiveSignals.length})
              </h4>
              <span className="text-[9.5px] font-mono text-slate-400">
                SS-3G · distincts des conclusions CTSO
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setSignalsScope('all')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                    signalsScope === 'all'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Match ({enrichedActiveSignals.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSignalsScope('family')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                    signalsScope === 'family'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {CTSO_FAMILY_LABELS[activeFamily]} ({enrichedActiveSignals.filter(s => s.families.includes(activeFamily)).length})
                </button>
              </div>
              {onOpenSuperSignalsCatalog && (
                <button
                  type="button"
                  onClick={() => onOpenSuperSignalsCatalog(enrichedActiveSignals[0]?.signalId || null)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-medium border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-sky-400 hover:border-sky-500/40 transition-colors"
                >
                  <BookOpen size={11} />
                  <span>Catalogue SS (35)</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2">
            {displayedSignals.length === 0 ? (
              <div className="md:col-span-2 text-xs text-slate-500 dark:text-slate-400 py-2">
                Aucun Super Signal actif natif ne porte directement sur {CTSO_FAMILY_LABELS[activeFamily]}.
              </div>
            ) : displayedSignals.map(sig => {
              const originMeta = SIGNAL_ORIGIN_DISPLAY_META[sig.origin] || { shortLabel: sig.origin || 'Signal', badgeClass: '' };
              const actMeta = getSignalActivationStateMeta(sig.activationState, sig.graduationLevel, true);
              const accentClass = sig.scope === 'HOME'
                ? 'border-l-emerald-500'
                : sig.scope === 'AWAY'
                  ? 'border-l-sky-500'
                  : 'border-l-amber-500';
              const scopeLabel = sig.scope === 'HOME' ? `V1 · ${homeShort}` : sig.scope === 'AWAY' ? `V2 · ${awayShort}` : 'Global';
              return (
                <div
                  key={sig.signalKey}
                  className={`rounded-lg border border-slate-200/80 dark:border-slate-800 border-l-[3px] ${accentClass} bg-slate-50/60 dark:bg-slate-950/50 px-3 py-2 flex flex-col gap-1.5`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {sig.label}
                    </span>
                    <span className="px-1.5 py-0.2 rounded font-mono text-[9.5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 shrink-0">
                      {scopeLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 text-[9.5px]">
                    <span className="px-1.5 py-0.2 rounded font-medium bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      {originMeta.shortLabel}
                    </span>
                    <span className="px-1.5 py-0.2 rounded font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      {actMeta.shortLabel}
                    </span>
                    {sig.families.filter(f => CTSO_FAMILY_LABELS[f]).map(f => (
                      <span key={f} className="px-1.5 py-0.2 rounded font-mono border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        {CTSO_FAMILY_LABELS[f]}
                      </span>
                    ))}
                  </div>
                  {sig.rationale && (
                    <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-400 line-clamp-2">
                      {sig.rationale}
                    </p>
                  )}
                  {onOpenSuperSignalsCatalog && (
                    <button
                      type="button"
                      onClick={() => onOpenSuperSignalsCatalog(sig.signalId)}
                      className="self-start inline-flex items-center gap-1 text-[10.5px] font-semibold text-sky-700 dark:text-sky-400 hover:underline mt-0.5"
                    >
                      <span>Définition &amp; mécanismes</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expressions expertisées groupées proprement par statut */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Expressions expertisées · {CTSO_FAMILY_LABELS[activeFamily]} ({expertised.length})
          </h4>
          {expertised.length > 0 && (
            <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
              Retenues, alternatives et abstentions séparées · aucun déclassement Series
            </span>
          )}
        </div>

        {expertised.length > 0 ? (
          <div className="space-y-3">
            {groupedByStance.map(group => (
              <div key={group.id} className="space-y-2">
                {group.label && (
                  <div className="flex items-center gap-2 px-0.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${stanceBadgeClass(group.id)}`}>
                      {group.label} ({group.items.length})
                    </span>
                  </div>
                )}
                {group.items.map(expr => (
                  <ExpressionCard
                    key={expr.expressionId}
                    expr={expr}
                    matchEntry={matchEntry}
                    allExpressions={allExpressions}
                    receipts={receipts}
                    references={references}
                    highlightedFindingId={highlightedFindingId}
                    matchesFilter={expressionMatchesFilters(expr, filters)}
                    onJumpToExpression={handleJumpToExpression}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
            Aucune expression expertisée L3/L4 sur {CTSO_FAMILY_LABELS[activeFamily]} pour cette rencontre. Les repères natifs L0 et la synthèse L2 éventuelle restent accessibles.
          </div>
        )}
      </div>

      {/* Niveau 3 : Accordéons fermés par défaut */}
      <div className="space-y-2">
        {/* Mécanismes comparatifs (sans JSON brut dans l'espace analytique ordinaire) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMechanisms(prev => !prev)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              {showMechanisms ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <GitBranch size={13} className="text-slate-400" />
              <span>Mécanismes statistiques comparatifs · {CTSO_FAMILY_LABELS[activeFamily]}</span>
            </span>
            <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
              {mechEntries.length} blocs
            </span>
          </button>
          {showMechanisms && (
            <div className="px-3.5 pb-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
              <CtsoComparativeMechanisms fam={fam} homeShort={homeShort} awayShort={awayShort} />
            </div>
          )}
        </div>

        {/* Catalogue natif complet L0 (libellés canoniques lisibles, zéro identifiant technique) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowL0Catalog(prev => !prev)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              {showL0Catalog ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>Catalogue natif non expertisé</span>
            </span>
            <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
              {nativeCatalog.length} expressions
            </span>
          </button>
          {showL0Catalog && (
            <div className="px-3.5 pb-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 pt-2.5">
              {[
                { key: 'H2H', label: 'Duel H2H' },
                { key: 'TOTAL', label: 'Total match' },
                { key: 'TEAM', label: 'Équipe (Team)' },
                { key: 'LAMBDA', label: 'Repères λ' },
              ].map(({ key: mKey, label: mLabel }) => {
                const items = groupedNativeL0[mKey] || [];
                if (items.length === 0) return null;
                return (
                  <div key={mKey}>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      {mLabel} ({items.length})
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-[11px] border-collapse">
                        <tbody>
                          {items.map(item => {
                            const equivTarget = item.equivalent_expression_id
                              ? allExpressions?.[item.equivalent_expression_id]
                              : item.equivalent_native_event
                                ? allExpressions?.[`${item.match_id}|${item.family}|${item.equivalent_native_event}`]
                                : null;
                            return (
                              <tr
                                key={item.expressionId}
                                className={`border-b border-slate-200/40 dark:border-slate-800/50 last:border-b-0 ${
                                  focusedL0ExprId === item.expressionId
                                    ? 'bg-sky-500/15 text-sky-900 dark:text-sky-200'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <td className="py-1.5 pr-3 font-medium whitespace-nowrap">
                                  {formatNativeCatalogLabel(item, matchEntry.identity, matchEntry.displayTeams)}
                                </td>
                                <td className="py-1.5 pr-3 font-mono text-[10.5px] whitespace-nowrap text-slate-500">
                                  {formatPredicateHuman(item.predicate, matchEntry.displayTeams)}
                                </td>
                                <td className="py-1.5 pr-3 font-mono text-right whitespace-nowrap">
                                  {typeof item.probability === 'number'
                                    ? formatNativeProb(item.probability, 2)
                                    : equivTarget
                                      ? `→ ${formatNativeCatalogLabel(equivTarget, matchEntry.identity, matchEntry.displayTeams)}`
                                      : '—'}
                                </td>
                                <td className="py-1.5 text-right text-[10px] text-slate-400 whitespace-nowrap">
                                  {formatCtsoRepresentationLabel(item.representation, item.stage)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
