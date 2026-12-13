import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  ShieldAlert
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import { formatReadableMarketLabel, getTierBadgeMeta } from '../../utils/predictionIntelligencePresentation';
import {
  classifyEventOrigin,
  filterReviewJudgments
} from '../../utils/predictionIntelligenceExpertModels';

const PAGE_STEP = 25;

function shortHash(value, len = 12) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

export function ExpertReviewDrawer({
  targetMatch,
  sealedReviewsState,
  mtoState,
  sealedReviewsIndex,
  onClose,
  onOpenMatchInExplorer
}) {
  const [supportFilter, setSupportFilter] = useState('ALL');
  const [modelCompFilter, setModelCompFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [contradictionOnly, setContradictionOnly] = useState(false);
  const [withAltOnly, setWithAltOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [activeTab, setActiveTab] = useState('judgments'); // 'judgments' | 'preferences'
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  useEffect(() => {
    setVisibleCount(PAGE_STEP);
    setActiveTab('judgments');
    setShowTelemetry(false);
  }, [targetMatch?.match_id]);

  useEffect(() => {
    if (!targetMatch) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [targetMatch, onClose]);

  const reviewBucket = useMemo(() => {
    if (!targetMatch?.match_id || !sealedReviewsIndex) return null;
    return sealedReviewsIndex.byMatchId.get(targetMatch.match_id) || null;
  }, [targetMatch, sealedReviewsIndex]);

  const review = reviewBucket?.status === 'UNIQUE' ? reviewBucket.primary : null;

  const filteredJudgments = useMemo(
    () =>
      filterReviewJudgments(review?.judgments || [], {
        support: supportFilter,
        modelComparison: modelCompFilter,
        contradictionOnly,
        withAlternativesOnly: withAltOnly,
        origin: originFilter,
        query
      }),
    [review, supportFilter, modelCompFilter, contradictionOnly, withAltOnly, originFilter, query]
  );

  const mtoMatch = useMemo(() => {
    if (!targetMatch?.match_id) return null;
    return mtoState?.data?.match_total_overview_by_match?.[targetMatch.match_id] || null;
  }, [targetMatch, mtoState]);

  const mtoPreferences = useMemo(() => {
    if (!mtoMatch || !Array.isArray(mtoMatch.families)) return [];
    const list = [];
    for (const fam of mtoMatch.families) {
      for (const ev of Array.isArray(fam.events) ? fam.events : []) {
        if (Array.isArray(ev.expert_preferences) && ev.expert_preferences.length > 0) {
          list.push({
            family: fam.family,
            direction: ev.direction,
            line: ev.line,
            native: ev.native === true,
            probability: ev.probability,
            preferences: ev.expert_preferences
          });
        }
      }
    }
    return list;
  }, [mtoMatch]);

  const summaryCounts = useMemo(() => {
    const list = review?.judgments || [];
    const bySupport = {};
    const byComp = {};
    let contradictions = 0;
    let derived = 0;
    for (const j of list) {
      bySupport[j.support || 'UNKNOWN'] = (bySupport[j.support || 'UNKNOWN'] || 0) + 1;
      byComp[j.model_comparison || 'UNKNOWN'] = (byComp[j.model_comparison || 'UNKNOWN'] || 0) + 1;
      if (j.major_contradiction_unresolved === true) contradictions += 1;
      if (classifyEventOrigin(j.event?.probabilistic_stage, j.event?.parameter_provenance) === 'POISSON_DERIVED') {
        derived += 1;
      }
    }
    return { total: list.length, bySupport, byComp, contradictions, derived };
  }, [review]);

  if (!targetMatch) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur de revue experte"
    >
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />

      <aside className="relative z-10 w-full sm:w-[560px] max-w-full max-h-[92vh] sm:max-h-full sm:h-full bg-white dark:bg-slate-900 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* En-tête */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                Revue Experte Scellée
              </span>
              <Badge variant="default">Autorité: NONE</Badge>
              {review?.awaiting_composition && (
                <Badge variant="warning">SEALED_NOT_COMPOSED</Badge>
              )}
            </div>
            <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5" title={targetMatch.match_id}>
              {targetMatch.match_id}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenMatchInExplorer && targetMatch.league_slug && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenMatchInExplorer(targetMatch.league_slug, targetMatch.match_id);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
              >
                <span>Explorateur</span>
                <ArrowUpRight size={12} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la revue experte"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Corps scrollable */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 flex flex-col gap-3 text-xs custom-scrollbar">
          {sealedReviewsState?.loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-slate-500">
              <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <span className="font-mono text-[11px]">Chargement de catalogues/sealed_reviews.json...</span>
            </div>
          ) : sealedReviewsState?.error ? (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300">
              {sealedReviewsState.error}
            </div>
          ) : reviewBucket?.status === 'AMBIGUOUS_COLLISION' ? (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300">
              Collision détectée : {reviewBucket.entries.length} revues scellées portent le même match_id ({targetMatch.match_id}). Aucun écrasement silencieux effectué.
            </div>
          ) : !review ? (
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Aucune revue experte scellée trouvée pour ce match.
            </div>
          ) : (
            <>
              {review.awaiting_composition && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <ShieldAlert size={14} className="shrink-0 mt-0.5 text-amber-500" />
                  <div>
                    <strong>Revue scellée non composée :</strong> jugements experts disponibles en lecture seule ; aucune composition de tickets B/C ni évaluation d&apos;admission C n&apos;a encore été exécutée sur cette vague.
                  </div>
                </div>
              )}

              {/* Synthèse revue + télémétrie */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    <strong>{review.judgments_count}</strong> / {review.events_total} événements jugés ·{' '}
                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                      {summaryCounts.contradictions} contradiction(s) majeure(s)
                    </span>{' '}
                    · {summaryCounts.derived} projection(s) Poisson
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTelemetry((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {showTelemetry ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span>Télémétrie &amp; Identités</span>
                  </button>
                </div>

                {review.coverage_note && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">{review.coverage_note}</div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(summaryCounts.byComp).map(([k, v]) => (
                    <span
                      key={k}
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300"
                    >
                      Modèle {k}: <strong>{v}</strong>
                    </span>
                  ))}
                </div>

                {showTelemetry && (
                  <div className="mt-1 pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-1.5 font-mono text-[10.5px] text-slate-600 dark:text-slate-400 break-all">
                    <div>request_id: {review.request_id || '—'}</div>
                    <div>response_sha256: {review.response_sha256 || '—'}</div>
                    <div>file_sha256: {review.file_sha256 || '—'}</div>
                    <div>composed_in_generation_id: {review.composed_in_generation_id || 'null (non composé)'}</div>
                    {review.telemetry_provenance && (
                      <div className="mt-1 grid grid-cols-1 gap-1">
                        {Object.entries(review.telemetry_provenance).map(([k, v]) => (
                          <div
                            key={k}
                            className="p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
                          >
                            <strong className="text-slate-800 dark:text-slate-200">{k}:</strong>{' '}
                            {typeof v === 'object' && v !== null
                              ? `${v.value ?? 'null'} [${v.source || 'UNKNOWN'}]${v.reference ? ` — ${v.reference}` : ''}`
                              : String(v)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Onglets Jugements vs Préférences Match Total */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('judgments')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                    activeTab === 'judgments'
                      ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/40'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Jugements ({summaryCounts.total})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preferences')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                    activeTab === 'preferences'
                      ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/40'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Préférences Match Total ({mtoPreferences.length})
                </button>
              </div>

              {activeTab === 'preferences' ? (
                <div className="flex flex-col gap-2">
                  {mtoState?.loading ? (
                    <div className="text-slate-500 font-mono text-[11px]">Chargement match_total_overview.json...</div>
                  ) : mtoPreferences.length === 0 ? (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500">
                      Aucune préférence binaire Match Total enregistrée pour ce match{review.awaiting_composition ? ' (match scellé non composé).' : '.'}
                    </div>
                  ) : (
                    mtoPreferences.map((item, idx) => (
                      <div
                        key={`${item.family}-${item.direction}-${item.line}-${idx}`}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white font-mono">
                            {item.family} · {item.direction} {item.line}
                          </span>
                          <Badge variant={item.native ? 'info' : 'default'}>
                            {item.native ? 'NATIF' : 'POISSON_DERIVED'}
                          </Badge>
                        </div>
                        {item.preferences.map((pref, pIdx) => (
                          <div
                            key={pIdx}
                            className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={pref.preference === 'PREFER_ALTERNATIVE' ? 'warning' : 'success'}>
                                {pref.preference}
                              </Badge>
                              {pref.target_event && (
                                <span className="font-mono text-[10.5px] text-slate-600 dark:text-slate-400">
                                  cible: {pref.target_event.direction} {pref.target_event.line} ({pref.target_event.probabilistic_stage})
                                </span>
                              )}
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{pref.claim}</p>
                            {Array.isArray(pref.evidence_ids) && pref.evidence_ids.length > 0 && (
                              <div className="font-mono text-[10px] text-slate-400">
                                preuves: {pref.evidence_ids.join(', ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <>
                  {/* Filtres jugements */}
                  <div className="flex flex-col gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="relative">
                      <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setVisibleCount(PAGE_STEP);
                        }}
                        placeholder="Filtrer marché, ligne, verdict, event_id..."
                        className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <select
                        value={supportFilter}
                        onChange={(e) => {
                          setSupportFilter(e.target.value);
                          setVisibleCount(PAGE_STEP);
                        }}
                        aria-label="Filtrer par support expert"
                        className="h-7 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                      >
                        <option value="ALL">Support: Tous</option>
                        <option value="STRONG_SUPPORT">STRONG_SUPPORT</option>
                        <option value="CONDITIONAL_SUPPORT">CONDITIONAL_SUPPORT</option>
                        <option value="MIXED_OR_FRAGILE">MIXED_OR_FRAGILE</option>
                        <option value="CONTRADICTED">CONTRADICTED</option>
                        <option value="INSUFFICIENT_EVIDENCE">INSUFFICIENT_EVIDENCE</option>
                      </select>
                      <select
                        value={modelCompFilter}
                        onChange={(e) => {
                          setModelCompFilter(e.target.value);
                          setVisibleCount(PAGE_STEP);
                        }}
                        aria-label="Filtrer par comparaison modèle"
                        className="h-7 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                      >
                        <option value="ALL">Modèle: Tous</option>
                        <option value="AGREE">AGREE</option>
                        <option value="DIVERGE">DIVERGE</option>
                        <option value="NOT_COMPARABLE">NOT_COMPARABLE</option>
                      </select>
                      <select
                        value={originFilter}
                        onChange={(e) => {
                          setOriginFilter(e.target.value);
                          setVisibleCount(PAGE_STEP);
                        }}
                        aria-label="Filtrer par origine événement"
                        className="h-7 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                      >
                        <option value="ALL">Origine: Toutes</option>
                        <option value="NATIVE">NATIF uniquement</option>
                        <option value="POISSON_DERIVED">POISSON_DERIVED uniquement</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={contradictionOnly}
                          onChange={(e) => setContradictionOnly(e.target.checked)}
                        />
                        <span>Contradictions majeures</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={withAltOnly}
                          onChange={(e) => setWithAltOnly(e.target.checked)}
                        />
                        <span>Avec alternatives / comparaisons</span>
                      </label>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-slate-500">
                    {filteredJudgments.length} jugement(s) correspondant(s)
                  </div>

                  {/* Liste paginée des jugements */}
                  <div className="flex flex-col gap-2.5">
                    {filteredJudgments.slice(0, visibleCount).map((j) => {
                      const ev = j.event || {};
                      const tierMeta = getTierBadgeMeta(j.support);
                      const prob = formatNativeProbability(ev.probability);
                      const origin = classifyEventOrigin(ev.probabilistic_stage, ev.parameter_provenance);
                      return (
                        <div
                          key={`${review.request_id}-${j.event_id}`}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">
                                {formatReadableMarketLabel(ev.market)} · {ev.side} · {ev.direction}
                                {ev.line !== null && ev.line !== undefined ? ` ${ev.line}` : ''}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {j.event_id} · {ev.probabilistic_stage} · {prob.percentText}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.className}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${tierMeta.dotClass}`} />
                                {j.support}
                              </span>
                              <Badge variant={origin === 'POISSON_DERIVED' ? 'warning' : 'default'}>
                                {origin}
                              </Badge>
                              <Badge variant={j.model_comparison === 'DIVERGE' ? 'danger' : j.model_comparison === 'AGREE' ? 'success' : 'default'}>
                                Modèle: {j.model_comparison}
                              </Badge>
                            </div>
                          </div>

                          {j.major_contradiction_unresolved && (
                            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-[10.5px] font-bold self-start">
                              <AlertTriangle size={12} />
                              <span>major_contradiction_unresolved = true</span>
                            </div>
                          )}

                          {j.verdict && (
                            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{j.verdict}</p>
                          )}

                          {j.model_interpretation?.claim && (
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-2 rounded-lg border border-slate-200/70 dark:border-slate-800">
                              <strong className="text-slate-700 dark:text-slate-300">Lecture modèle : </strong>
                              {j.model_interpretation.claim}
                            </div>
                          )}

                          {Array.isArray(j.supporting) && j.supporting.length > 0 && (
                            <div className="text-[11px]">
                              <div className="font-bold text-emerald-700 dark:text-emerald-400 uppercase text-[10px]">
                                Appuis ({j.supporting.length})
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300 mt-0.5">
                                {j.supporting.map((s, idx) => (
                                  <li key={idx}>
                                    {s.claim}
                                    {s.evidence_ids?.length > 0 && (
                                      <span className="font-mono text-[9.5px] text-slate-400 ml-1">
                                        [{s.evidence_ids.join(', ')}]
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {Array.isArray(j.counter_signals) && j.counter_signals.length > 0 && (
                            <div className="text-[11px]">
                              <div className="font-bold text-rose-700 dark:text-rose-400 uppercase text-[10px]">
                                Contre-signaux ({j.counter_signals.length})
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300 mt-0.5">
                                {j.counter_signals.map((c, idx) => (
                                  <li key={idx}>
                                    {c.claim}
                                    {c.evidence_ids?.length > 0 && (
                                      <span className="font-mono text-[9.5px] text-slate-400 ml-1">
                                        [{c.evidence_ids.join(', ')}]
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {Array.isArray(j.comparisons) && j.comparisons.length > 0 && (
                            <div className="text-[11px]">
                              <div className="font-bold text-sky-700 dark:text-sky-400 uppercase text-[10px]">
                                Comparaisons ({j.comparisons.length})
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300 mt-0.5">
                                {j.comparisons.map((c, idx) => (
                                  <li key={idx}>{c.claim}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {Array.isArray(j.alternatives) && j.alternatives.length > 0 && (
                            <div className="text-[11px]">
                              <div className="font-bold text-indigo-700 dark:text-indigo-400 uppercase text-[10px]">
                                Alternatives ({j.alternatives.length})
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300 mt-0.5">
                                {j.alternatives.map((a, idx) => (
                                  <li key={idx}>
                                    {a.claim || JSON.stringify(a)}
                                    {a.event_id && (
                                      <span className="font-mono text-[9.5px] text-slate-400 ml-1">({a.event_id})</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {Array.isArray(j.limitations) && j.limitations.length > 0 && (
                            <div className="text-[11px]">
                              <div className="font-bold text-amber-700 dark:text-amber-400 uppercase text-[10px]">
                                Limites ({j.limitations.length})
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400 mt-0.5">
                                {j.limitations.map((l, idx) => (
                                  <li key={idx}>{l.claim}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {visibleCount < filteredJudgments.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                      className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                    >
                      Afficher plus ({filteredJudgments.length - visibleCount} restant(s))
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

export default ExpertReviewDrawer;
