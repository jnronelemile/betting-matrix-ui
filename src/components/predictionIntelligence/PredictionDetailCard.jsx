import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  ShieldAlert,
  Activity,
  Info,
  Clock
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo } from '../../utils/teamLogos';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import {
  classifyMatchTemporalStatus,
  detectAnalyticalSource,
  formatNativeProbability,
  formatEnumLabel
} from '../../utils/predictionIntelligenceLoader';

const TIER_VARIANT = {
  STRONG_SUPPORT: 'success',
  CONDITIONAL_SUPPORT: 'info',
  MIXED_OR_FRAGILE: 'warning',
  CONTRADICTED: 'danger',
  INSUFFICIENT_EVIDENCE: 'default'
};

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

const SERIES_VARIANT = {
  FAVORABLE_SIGNAL: 'success',
  NEUTRAL_SIGNAL: 'default',
  UNFAVORABLE_SIGNAL: 'danger',
  MISSING_DATA: 'warning'
};

function getAlignmentVariant(category) {
  if (category === 'RETAINED_WITH_CONVERGENT_SUPPORT') return 'success';
  if (category === 'RETAINED_WITH_MECHANISTIC_FRAGILITY' || category === 'EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT') {
    return 'warning';
  }
  if (category === 'POST_INFERENCE_NOT_AVAILABLE') return 'default';
  return 'info';
}

export function PredictionDetailCard({ prediction, summaryPayload = null, nowMs }) {
  const [expanded, setExpanded] = useState(false);

  const temporal = classifyMatchTemporalStatus(prediction, nowMs);
  const analyticalSource = detectAnalyticalSource(prediction, summaryPayload);
  const prob = formatNativeProbability(prediction.probability);

  const epistemic = prediction.epistemic_breakdown || {};
  const supportProfile = epistemic.analytical_support_profile || {};
  const tier = supportProfile.qualitative_tier || 'INSUFFICIENT_EVIDENCE';
  const series = prediction.series_evidence || {};
  const ops = prediction.operational_eligibility || {};
  const postInf = prediction.post_inference_confrontation || {};

  const scheduleDate = getMatchDisplayDate({ kickoff_utc: prediction._kickoffUtc, date: prediction._matchDate }, { format: 'short' });
  const scheduleTime = getMatchDisplayTime({ kickoff_utc: prediction._kickoffUtc });

  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex flex-col gap-3">
      {/* En-tête : Match, Marché, Probabilité native, Appréciation qualitative */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <LeagueLogo league={prediction._league} size="xs" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">{prediction._league}</span>
            <span>•</span>
            <span className="font-bold text-slate-900 dark:text-slate-100">{prediction._matchup}</span>
            {(scheduleDate || scheduleTime) && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                <Clock size={11} />
                {[scheduleDate, scheduleTime].filter(Boolean).join(' · ')}
              </span>
            )}
            <Badge variant={TEMPORAL_VARIANT[temporal.code] || 'default'}>{temporal.label}</Badge>
            {prediction._liveEligibilityReason === 'PAST_KICKOFF' && (
              <Badge variant="default">RUN: PAST_KICKOFF</Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              {prediction.market}
            </span>
            <Badge variant="default">{prediction.entity_or_side}</Badge>
            {prediction.team_name && (
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {prediction.team_name}
              </span>
            )}
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
              {prediction.direction}
              {prediction.line !== null && prediction.line !== undefined ? ` ${prediction.line}` : ''}
            </span>
            {prediction.line_origin && (
              <span className="text-[10px] font-mono text-slate-500">{prediction.line_origin}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap md:flex-col items-start md:items-end gap-1.5 shrink-0">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
              {prob.percentText}
            </span>
            <span className="text-[11px] font-mono text-slate-500" title="Probabilité native exacte exportée">
              ({prob.rawText})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="default">{prediction.probabilistic_stage || 'N/A'}</Badge>
            <Badge variant={TIER_VARIANT[tier] || 'default'}>{formatEnumLabel(tier)}</Badge>
          </div>
          <span className="text-[10px] text-slate-500">
            Descripteur qualitatif non calibré • {analyticalSource.label}
          </span>
        </div>
      </div>

      {/* Corps analytique : Mécanismes de soutien, Fragilités, Series, Post-Inférence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
        <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800/80 rounded-lg p-3 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider text-[10px]">
            <CheckCircle2 size={12} />
            Mécanismes de soutien ({prediction.supporting_mechanisms?.length || 0})
          </div>
          {prediction.supporting_mechanisms?.length ? (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {prediction.supporting_mechanisms.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500 italic">Aucun mécanisme de soutien listé.</p>
          )}

          <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider text-[10px] pt-1">
            <AlertTriangle size={12} />
            Fragilités & contradictions ({prediction.fragilities_and_contradictions?.length || 0})
          </div>
          {prediction.fragilities_and_contradictions?.length ? (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {prediction.fragilities_and_contradictions.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500 italic">Aucune fragilité structurelle signalée.</p>
          )}
        </div>

        <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800/80 rounded-lg p-3 flex flex-col gap-2.5">
          {/* Diagnostic Series */}
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                <Activity size={12} /> Diagnostic Series
              </span>
              <Badge variant={SERIES_VARIANT[series.signal_state] || 'default'}>
                {formatEnumLabel(series.signal_state || 'MISSING_DATA')}
              </Badge>
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {series.source || 'N/A'}{series.detail ? ` • ${series.detail}` : ''}
            </div>
            {series.fe_relay && (
              <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded px-2 py-1 border border-slate-200/60 dark:border-slate-800">
                Relais {series.fe_relay.source}: WMA pour {series.fe_relay.team_l5_for?.wma ?? 'N/A'} · concédé {series.fe_relay.opponent_l5_conceded?.wma ?? 'N/A'}
              </div>
            )}
          </div>

          {/* Décision / Restriction Post-Inférence & Éligibilité */}
          <div className="flex flex-col gap-1 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                <GitCompare size={12} /> Post-Inférence
              </span>
              <Badge variant={getAlignmentVariant(postInf.alignment_category)}>
                {formatEnumLabel(postInf.alignment_category || 'POST_INFERENCE_NOT_AVAILABLE')}
              </Badge>
            </div>
            <p className="text-slate-700 dark:text-slate-300">{postInf.explanation || 'Aucune explication disponible.'}</p>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-500">
              <span>Pool: {postInf.in_validated_pool ? 'OUI' : 'NON'}</span>
              <span>• CHOIX_FINAUX: {postInf.in_choix_finaux ? 'OUI' : 'NON'}</span>
              {postInf.bet_id && <span>• Bet_ID: {postInf.bet_id}</span>}
              {postInf.streak_status && <span>• {postInf.streak_status}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Badge variant={ops.actionable_in_standard_production ? 'success' : 'default'}>
                {ops.actionable_in_standard_production ? 'Actionable Production' : 'Restreint'}
              </Badge>
              {(ops.restriction_reasons || []).map((reason) => (
                <span
                  key={reason}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px] font-mono text-slate-700 dark:text-slate-300"
                >
                  <ShieldAlert size={10} />
                  {reason}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Jugement Agent IA uniquement si persisté dans une future publication */}
      {analyticalSource.hasPersistedAiJudgment && (
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 text-xs">
          <div className="font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider text-[10px] mb-1">
            Jugement Agent IA persisté
          </div>
          <pre className="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300">
            {typeof analyticalSource.aiJudgment === 'string'
              ? analyticalSource.aiJudgment
              : JSON.stringify(analyticalSource.aiJudgment, null, 2)}
          </pre>
        </div>
      )}

      {/* Paramètres analytiques détaillés sur demande */}
      <div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Info size={13} />
          <span>{expanded ? 'Masquer les paramètres analytiques détaillés' : 'Détails techniques & traçabilité épistémique'}</span>
        </button>

        {expanded && (
          <div className="mt-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex flex-col gap-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
              <div><strong className="text-slate-800 dark:text-slate-200">prediction_key:</strong> {prediction.prediction_key}</div>
              <div><strong className="text-slate-800 dark:text-slate-200">parameter_provenance:</strong> {prediction.parameter_provenance || 'N/A'}</div>
              <div><strong className="text-slate-800 dark:text-slate-200">attempt_id:</strong> {postInf.attempt_id || 'N/A'}</div>
              <div><strong className="text-slate-800 dark:text-slate-200">market_coverage_status:</strong> {ops.market_coverage_status || 'N/A'}</div>
            </div>

            {prediction.stage_trajectory && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Trajectoire probabiliste</div>
                <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
                  {JSON.stringify(prediction.stage_trajectory, null, 2)}
                </pre>
              </div>
            )}

            {epistemic.observed_facts?.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Faits observés</div>
                <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                  {epistemic.observed_facts.map((fact, idx) => <li key={idx}>{fact}</li>)}
                </ul>
              </div>
            )}

            {epistemic.historical_evidence?.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Preuves historiques</div>
                <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                  {epistemic.historical_evidence.map((ev, idx) => <li key={idx}>{ev}</li>)}
                </ul>
              </div>
            )}

            {epistemic.mechanistic_inferences?.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Inférences mécanistes</div>
                <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                  {epistemic.mechanistic_inferences.map((inf, idx) => <li key={idx}>{inf}</li>)}
                </ul>
              </div>
            )}

            {supportProfile.rationale && (
              <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                <strong>Rationale qualitatif :</strong> {supportProfile.rationale}
                {supportProfile.disclaimer ? ` — ${supportProfile.disclaimer}` : ''}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
