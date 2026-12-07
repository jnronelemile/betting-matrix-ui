import React, { useEffect, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Activity,
  GitCompare,
  ShieldAlert,
  Info,
  ArrowRight
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import {
  classifyMatchTemporalStatus,
  detectAnalyticalSource,
  formatNativeProbability
} from '../../utils/predictionIntelligenceLoader';
import {
  normalizeInspectorItem,
  parseMatchupTeams,
  getTierBadgeMeta,
  getSeriesBadgeMeta,
  getAlignmentSummaryMeta
} from '../../utils/predictionIntelligencePresentation';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

export function PredictionInspectorDrawer({
  item,
  summaryPayload = null,
  nowMs,
  onClose,
  onPrev = null,
  onNext = null,
  hasPrev = false,
  hasNext = false,
  currentIndex = -1,
  totalCount = 0,
  onInspectInExplorer = null
}) {
  const [showTechnical, setShowTechnical] = useState(false);

  useEffect(() => {
    setShowTechnical(false);
  }, [item?.prediction_key]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && hasPrev) {
        e.preventDefault();
        onPrev?.();
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && hasNext) {
        e.preventDefault();
        onNext?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [item, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!item) return null;

  const norm = normalizeInspectorItem(item);
  const prob = formatNativeProbability(norm.probability);
  const { homeTeam, awayTeam } = parseMatchupTeams(norm.matchup);
  const temporal = classifyMatchTemporalStatus(
    { kickoff_utc: norm.kickoffUtc, match_date: norm.matchDate },
    nowMs
  );
  const analyticalSource = detectAnalyticalSource(norm.raw, summaryPayload);
  const tierMeta = getTierBadgeMeta(norm.tier);
  const alignMeta = getAlignmentSummaryMeta(
    norm.postInf.alignment_category,
    norm.postInf.in_validated_pool,
    norm.postInf.in_choix_finaux
  );
  const seriesMeta = norm.seriesEvidence ? getSeriesBadgeMeta(norm.seriesEvidence.signal_state) : null;

  const scheduleDate = getMatchDisplayDate(
    { kickoff_utc: norm.kickoffUtc, date: norm.matchDate },
    { format: 'short' }
  );
  const scheduleTime = getMatchDisplayTime({ kickoff_utc: norm.kickoffUtc });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur de prédiction"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panneau latéral desktop / Bottom-sheet mobile */}
      <aside className="relative z-10 w-full sm:w-[440px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full bg-white dark:bg-slate-900 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col overflow-hidden">
        {/* Poignée mobile */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Barre d'outils */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Inspecteur
            </span>
            {totalCount > 0 && currentIndex >= 0 && (
              <span className="text-[11px] font-mono text-slate-500">
                {currentIndex + 1}/{totalCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(hasPrev || hasNext) && (
              <>
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!hasPrev}
                  aria-label="Prédiction précédente"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  disabled={!hasNext}
                  aria-label="Prédiction suivante"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <ChevronRight size={15} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l'inspecteur"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ml-1"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Contenu scrollable */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 custom-scrollbar text-xs">
          {/* 1. Identité & Probabilité native */}
          <div className="flex flex-col gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <LeagueLogo league={norm.league} size="xs" />
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {getLeagueDisplayName(norm.league)}
              </span>
              <span>•</span>
              <div className="flex items-center gap-1.5 min-w-0">
                {homeTeam && <TeamLogo teamName={homeTeam} league={norm.league} size="xs" className="shrink-0" />}
                <span className="font-bold text-slate-900 dark:text-slate-100">{homeTeam || norm.matchup}</span>
                {awayTeam && (
                  <>
                    <span className="text-[10px] text-slate-400">vs</span>
                    <TeamLogo teamName={awayTeam} league={norm.league} size="xs" className="shrink-0" />
                    <span className="font-bold text-slate-900 dark:text-slate-100">{awayTeam}</span>
                  </>
                )}
              </div>
            </div>

            {!norm.isSummaryExtract && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {(scheduleDate || scheduleTime) && (
                  <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                    <Clock size={11} />
                    {[scheduleDate, scheduleTime].filter(Boolean).join(' · ')}
                  </span>
                )}
                <Badge variant={TEMPORAL_VARIANT[temporal.code] || 'default'}>{temporal.label}</Badge>
                {norm.liveEligibilityReason === 'PAST_KICKOFF' && (
                  <Badge variant="default">RUN: PAST_KICKOFF</Badge>
                )}
              </div>
            )}

            <div className="flex items-start justify-between gap-3 pt-1">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                  {norm.readableMarket}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {norm.entityOrSide}
                  </span>
                  {norm.teamName && (
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                      {(norm.entityOrSide === 'HOME' || norm.entityOrSide === 'AWAY') && (
                        <TeamLogo teamName={norm.teamName} league={norm.league} size="xs" className="shrink-0" />
                      )}
                      {norm.teamName}
                    </span>
                  )}
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold">
                    {norm.direction}
                    {norm.line !== null && norm.line !== undefined ? ` ${norm.line}` : ''}
                  </span>
                </div>
              </div>

              {/* Probabilité en couleur neutre stricte */}
              <div className="text-right shrink-0">
                <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {prob.percentText}
                </div>
                <div className="text-[10px] font-mono text-slate-500" title="Probabilité native exacte">
                  brut : {prob.rawText}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tierMeta.className}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${tierMeta.dotClass}`} />
                {tierMeta.label}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {norm.probabilisticStage}
              </span>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Descripteur qualitatif non calibré • {analyticalSource.label}
            </div>

            {onInspectInExplorer && (
              <button
                type="button"
                onClick={() => onInspectInExplorer(norm.raw)}
                className="mt-1 w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Ouvrir dans l&apos;explorateur complet</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>

          {/* 2. Analyse mécaniste (compteurs descriptifs neutres) */}
          <div className="flex flex-col gap-3">
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
                  <CheckCircle2 size={12} className="text-emerald-500" />
                  Mécanismes de soutien
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {norm.supportingMechanisms.length} constat(s)
                </span>
              </div>
              {norm.supportingMechanisms.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  {norm.supportingMechanisms.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              ) : (
                <p className="text-slate-500 italic">Aucun mécanisme de soutien listé.</p>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
                  <AlertTriangle size={12} className="text-amber-500" />
                  Fragilités &amp; contradictions
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {norm.fragilities.length} constat(s)
                </span>
              </div>
              {norm.fragilities.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  {norm.fragilities.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              ) : (
                <p className="text-slate-500 italic">Aucune fragilité structurelle signalée.</p>
              )}
            </div>
          </div>

          {/* 3. Diagnostic Series + Confrontation Post-Inférence */}
          {norm.seriesEvidence && (
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
                  <Activity size={12} className="text-slate-500" />
                  Diagnostic Series
                </span>
                {seriesMeta && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${seriesMeta.className}`}>
                    {seriesMeta.label}
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                {norm.seriesEvidence.source || 'N/A'}
                {norm.seriesEvidence.detail ? ` · ${norm.seriesEvidence.detail}` : ''}
              </div>
              {norm.seriesEvidence.fe_relay && (
                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 flex flex-col gap-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Relais {norm.seriesEvidence.fe_relay.source}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <div className="text-slate-500">Équipe (Pour L5)</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        WMA {norm.seriesEvidence.fe_relay.team_l5_for?.wma ?? 'N/A'} · Moy {norm.seriesEvidence.fe_relay.team_l5_for?.avg_league ?? 'N/A'}
                      </div>
                      {Array.isArray(norm.seriesEvidence.fe_relay.team_l5_for?.recent_values) && (
                        <div className="text-[10px] font-mono text-slate-500">
                          [{norm.seriesEvidence.fe_relay.team_l5_for.recent_values.join(', ')}]
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-slate-500">Adversaire (Concédé L5)</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        WMA {norm.seriesEvidence.fe_relay.opponent_l5_conceded?.wma ?? 'N/A'} · Moy {norm.seriesEvidence.fe_relay.opponent_l5_conceded?.avg_league ?? 'N/A'}
                      </div>
                      {Array.isArray(norm.seriesEvidence.fe_relay.opponent_l5_conceded?.recent_values) && (
                        <div className="text-[10px] font-mono text-slate-500">
                          [{norm.seriesEvidence.fe_relay.opponent_l5_conceded.recent_values.join(', ')}]
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
                <GitCompare size={12} className="text-slate-500" />
                Post-Inférence &amp; Opérations
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${alignMeta.className}`}>
                {alignMeta.label}
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {norm.postInf.explanation || 'Aucune explication disponible.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-500">
              <span>Pool validé : {norm.postInf.in_validated_pool ? 'OUI' : 'NON'}</span>
              <span>• CHOIX_FINAUX : {norm.postInf.in_choix_finaux ? 'OUI' : 'NON'}</span>
              {norm.postInf.bet_id && <span>• Bet_ID : {norm.postInf.bet_id}</span>}
              {norm.postInf.streak_status && <span>• {norm.postInf.streak_status}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Badge variant={norm.ops.actionable_in_standard_production ? 'success' : 'default'}>
                {norm.ops.actionable_in_standard_production ? 'Actionable Production' : 'Restreint'}
              </Badge>
              {(norm.ops.restriction_reasons || []).map((reason) => (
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

          {analyticalSource.hasPersistedAiJudgment && (
            <div className="p-3 rounded-xl bg-sky-500/5 border border-sky-500/20">
              <div className="font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider text-[10px] mb-1">
                Jugement Agent IA persisté
              </div>
              <pre className="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300">
                {typeof analyticalSource.aiJudgment === 'string'
                  ? analyticalSource.aiJudgment
                  : JSON.stringify(analyticalSource.aiJudgment, null, 2)}
              </pre>
            </div>
          )}

          {/* 4. Traçabilité & paramètres techniques (replié par défaut) */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2">
            <button
              type="button"
              onClick={() => setShowTechnical((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              {showTechnical ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Info size={13} />
              <span>{showTechnical ? 'Masquer traçabilité & paramètres' : 'Traçabilité & paramètres techniques'}</span>
            </button>

            {showTechnical && (
              <div className="mt-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <div className="grid grid-cols-1 gap-1 font-mono text-[11px] text-slate-600 dark:text-slate-400 break-all">
                  <div><strong className="text-slate-800 dark:text-slate-200">prediction_key:</strong> {norm.predictionKey}</div>
                  <div><strong className="text-slate-800 dark:text-slate-200">market:</strong> {norm.market}</div>
                  {norm.lineOrigin && (
                    <div><strong className="text-slate-800 dark:text-slate-200">line_origin:</strong> {norm.lineOrigin}</div>
                  )}
                  {norm.parameterProvenance && (
                    <div><strong className="text-slate-800 dark:text-slate-200">parameter_provenance:</strong> {norm.parameterProvenance}</div>
                  )}
                  {norm.postInf.attempt_id && (
                    <div><strong className="text-slate-800 dark:text-slate-200">attempt_id:</strong> {norm.postInf.attempt_id}</div>
                  )}
                  {norm.ops.market_coverage_status && (
                    <div><strong className="text-slate-800 dark:text-slate-200">market_coverage_status:</strong> {norm.ops.market_coverage_status}</div>
                  )}
                </div>

                {norm.stageTrajectory && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Trajectoire probabiliste</div>
                    <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
                      {JSON.stringify(norm.stageTrajectory, null, 2)}
                    </pre>
                  </div>
                )}

                {norm.probabilitiesByDirection && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Probabilités par direction</div>
                    <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
                      {JSON.stringify(norm.probabilitiesByDirection, null, 2)}
                    </pre>
                  </div>
                )}

                {norm.epistemic.observed_facts?.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Faits observés</div>
                    <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                      {norm.epistemic.observed_facts.map((fact, idx) => <li key={idx}>{fact}</li>)}
                    </ul>
                  </div>
                )}

                {norm.epistemic.historical_evidence?.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Preuves historiques</div>
                    <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                      {norm.epistemic.historical_evidence.map((ev, idx) => <li key={idx}>{ev}</li>)}
                    </ul>
                  </div>
                )}

                {norm.epistemic.mechanistic_inferences?.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Inférences mécanistes</div>
                    <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                      {norm.epistemic.mechanistic_inferences.map((inf, idx) => <li key={idx}>{inf}</li>)}
                    </ul>
                  </div>
                )}

                {norm.supportProfile.rationale && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                    <strong>Rationale :</strong> {norm.supportProfile.rationale}
                    {norm.supportProfile.disclaimer ? ` — ${norm.supportProfile.disclaimer}` : ''}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
