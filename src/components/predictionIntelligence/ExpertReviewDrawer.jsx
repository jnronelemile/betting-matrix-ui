import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Search,
  ShieldAlert,
  X
} from 'lucide-react';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { formatEnumLabel } from '../../utils/predictionIntelligenceLoader';
import {
  formatPlainProbabilityPercent,
  formatReadableMarketLabel,
  formatUtcShortDateTime,
  getSeriesBadgeMeta,
  mapTierToAnalyticalTone,
  sortReviewJudgmentsBySignal
} from '../../utils/predictionIntelligencePresentation';
import {
  classifyEventOrigin,
  filterReviewJudgments,
  resolveCanonicalMatchIdentity
} from '../../utils/predictionIntelligenceExpertModels';
import {
  PiAnalyticalBadge,
  PiDisclosureButton,
  PiFilterChip,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

const PAGE_STEP = 25;

function ModelComparisonTag({ comparison }) {
  if (!comparison) return null;
  if (comparison === 'DIVERGE') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border"
        style={{
          color: 'var(--pi-st-contra-text)',
          backgroundColor: 'var(--pi-st-contra-bg)',
          borderColor: 'var(--pi-st-contra-bd)'
        }}
      >
        Modèle : DIVERGE
      </span>
    );
  }
  if (comparison === 'AGREE') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border"
        style={{
          color: 'var(--pi-st-strong-text)',
          backgroundColor: 'var(--pi-st-strong-bg)',
          borderColor: 'var(--pi-st-strong-bd)'
        }}
      >
        Modèle : AGREE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)]">
      Modèle : {comparison}
    </span>
  );
}

export function ExpertReviewDrawer({
  targetMatch,
  sealedReviewsState,
  mtoState,
  sealedReviewsIndex,
  matchRegistry = null,
  onClose,
  onOpenMatchInExplorer
}) {
  const [supportFilter, setSupportFilter] = useState('ALL');
  const [modelCompFilter, setModelCompFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [contradictionOnly, setContradictionOnly] = useState(false);
  const [withAltOnly, setWithAltOnly] = useState(false);
  const [sortBySignal, setSortBySignal] = useState(true);
  const [query, setQuery] = useState('');
  const [showAuditN4, setShowAuditN4] = useState(false);
  const [expandedTechIds, setExpandedTechIds] = useState({});
  const [activeTab, setActiveTab] = useState('judgments'); // 'judgments' | 'preferences'
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  useEffect(() => {
    setVisibleCount(PAGE_STEP);
    setActiveTab('judgments');
    setShowAuditN4(false);
    setExpandedTechIds({});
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

  const matchIdentity = useMemo(
    () =>
      targetMatch
        ? resolveCanonicalMatchIdentity(matchRegistry, targetMatch.match_id, targetMatch.league_slug)
        : null,
    [matchRegistry, targetMatch]
  );

  const reviewBucket = useMemo(() => {
    if (!targetMatch?.match_id || !sealedReviewsIndex) return null;
    return sealedReviewsIndex.byMatchId.get(targetMatch.match_id) || null;
  }, [targetMatch, sealedReviewsIndex]);

  const review = reviewBucket?.status === 'UNIQUE' ? reviewBucket.primary : null;

  const filteredJudgments = useMemo(() => {
    const base = filterReviewJudgments(review?.judgments || [], {
      support: supportFilter,
      modelComparison: modelCompFilter,
      contradictionOnly,
      withAlternativesOnly: withAltOnly,
      origin: originFilter,
      query
    });
    return sortBySignal ? sortReviewJudgmentsBySignal(base) : base;
  }, [review, supportFilter, modelCompFilter, contradictionOnly, withAltOnly, originFilter, query, sortBySignal]);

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
    let limitationsTotal = 0;
    for (const j of list) {
      bySupport[j.support || 'UNKNOWN'] = (bySupport[j.support || 'UNKNOWN'] || 0) + 1;
      byComp[j.model_comparison || 'UNKNOWN'] = (byComp[j.model_comparison || 'UNKNOWN'] || 0) + 1;
      if (j.major_contradiction_unresolved === true) contradictions += 1;
      if (Array.isArray(j.limitations) && j.limitations.length > 0) limitationsTotal += 1;
      if (classifyEventOrigin(j.event?.probabilistic_stage, j.event?.parameter_provenance) === 'POISSON_DERIVED') {
        derived += 1;
      }
    }
    return {
      total: list.length,
      strongCount: bySupport.STRONG_SUPPORT || 0,
      agreeCount: byComp.AGREE || 0,
      divergeCount: byComp.DIVERGE || 0,
      bySupport,
      byComp,
      contradictions,
      derived,
      limitationsTotal
    };
  }, [review]);

  if (!targetMatch) return null;

  const leagueName = matchIdentity?.league || targetMatch.league_slug || '';
  const kickoffLabel = formatUtcShortDateTime(matchIdentity?.kickoffUtc);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur de revue experte"
    >
      <div className="fixed inset-0 bg-slate-950/60" onClick={onClose} aria-hidden="true" />

      <aside className="pi-drawer-panel relative z-10 w-full sm:w-[640px] max-w-full max-h-[92vh] sm:max-h-full sm:h-full border-t sm:border-t-0 sm:border-l rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>

        {/* N1 — En-tête immédiat : Identité match & autorité */}
        <header className="px-4 py-3 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-panel)] flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--pi-dom-expert)' }}>
                Revue Experte Scellée
              </span>
              <PiOperationalBadge tone="none">Autorité : NONE</PiOperationalBadge>
              {review?.awaiting_composition && <PiWarningBadge>SEALED_NOT_COMPOSED</PiWarningBadge>}
            </div>

            {matchIdentity?.status === 'RESOLVED' && matchIdentity.matchup ? (
              <div className="mt-1.5 flex items-center gap-2 min-w-0">
                {matchIdentity.homeTeam && (
                  <div className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                    <TeamLogo teamName={matchIdentity.homeTeam} league={leagueName} size="xs" />
                    {matchIdentity.awayTeam && <TeamLogo teamName={matchIdentity.awayTeam} league={leagueName} size="xs" />}
                  </div>
                )}
                <h2 className="text-sm font-extrabold text-[var(--pi-text-primary)] truncate" title={matchIdentity.matchup}>
                  {matchIdentity.matchup}
                </h2>
              </div>
            ) : (
              <div className="mt-1 text-xs font-bold text-[var(--pi-text-primary)] break-all">
                {matchIdentity?.status === 'AMBIGUOUS_COLLISION' ? 'Collision d’identité · ' : 'Identité non résolue · '}
                <span className="font-mono">{targetMatch.match_id}</span>
              </div>
            )}

            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--pi-text-muted)]">
              {leagueName && (
                <span className="inline-flex items-center gap-1">
                  <LeagueLogo league={leagueName} size="xs" />
                  <span>{getLeagueDisplayName(leagueName)}</span>
                </span>
              )}
              {kickoffLabel && <span className="font-mono tabular-nums">{kickoffLabel}</span>}
              <span>· Lecture analytique experte (≠ décision opérationnelle)</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenMatchInExplorer && targetMatch.league_slug && (
              <PiSecondaryButton
                onClick={() => {
                  onClose?.();
                  onOpenMatchInExplorer(targetMatch.league_slug, targetMatch.match_id);
                }}
                className="py-1 text-[11.5px]"
              >
                <span>Explorateur</span>
                <ArrowUpRight size={12} aria-hidden="true" />
              </PiSecondaryButton>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la revue experte"
              className="pi-btn-secondary p-1.5"
            >
              <X size={15} />
            </button>
          </div>
        </header>

        {/* Corps scrollable — surface analytique continue 4 niveaux */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 flex flex-col gap-4 text-xs custom-scrollbar">
          {sealedReviewsState?.loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-[var(--pi-text-muted)]">
              <div className="w-5 h-5 border-2 border-[var(--pi-dom-expert)] border-t-transparent rounded-full animate-spin" />
              <span className="font-mono text-[11px]">Chargement de catalogues/sealed_reviews.json...</span>
            </div>
          ) : sealedReviewsState?.error ? (
            <PiWell className="p-3 border-rose-500/40 text-rose-700 dark:text-rose-300">
              {sealedReviewsState.error}
            </PiWell>
          ) : reviewBucket?.status === 'AMBIGUOUS_COLLISION' ? (
            <PiWell className="p-3 border-rose-500/40 text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <div>
                Collision détectée : {reviewBucket.entries.length} revues scellées portent le même <code>match_id</code> ({targetMatch.match_id}). Aucun écrasement silencieux effectué.
              </div>
            </PiWell>
          ) : !review ? (
            <PiWell className="p-3 text-[var(--pi-text-muted)]">
              Aucune revue experte scellée trouvée pour ce match.
            </PiWell>
          ) : (
            <>
              {/* N1 — Lecture immédiate */}
              <section className="flex flex-col gap-2.5">
                <div className="pi-level-tag">N1 · Lecture immédiate</div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <PiWell className="px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Jugements</div>
                    <div className="mt-0.5 font-mono tabular-nums text-base font-extrabold text-[var(--pi-text-primary)]">
                      {review.judgments_count}
                      <span className="text-[11px] font-normal text-[var(--pi-text-muted)]"> / {review.events_total}</span>
                    </div>
                  </PiWell>
                  <PiWell className="px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Soutiens forts</div>
                    <div className="mt-0.5 font-mono tabular-nums text-base font-extrabold" style={{ color: 'var(--pi-st-strong-text)' }}>
                      {summaryCounts.strongCount}
                    </div>
                  </PiWell>
                  <PiWell className="px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Contradictions</div>
                    <div className="mt-0.5 font-mono tabular-nums text-base font-extrabold" style={{ color: summaryCounts.contradictions > 0 ? 'var(--pi-st-contra-text)' : 'var(--pi-text-primary)' }}>
                      {summaryCounts.contradictions}
                    </div>
                  </PiWell>
                  <PiWell className="px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Modèle Agree / Div.</div>
                    <div className="mt-0.5 font-mono tabular-nums text-sm font-extrabold text-[var(--pi-text-primary)]">
                      {summaryCounts.agreeCount} / {summaryCounts.divergeCount}
                    </div>
                  </PiWell>
                </div>

                {review.awaiting_composition && (
                  <PiWell className="p-2.5 flex items-start gap-2 text-[11px] text-[var(--pi-warn-text)]" style={{ borderColor: 'var(--pi-warn-bd)', backgroundColor: 'var(--pi-warn-bg)' }}>
                    <ShieldAlert size={14} className="shrink-0 mt-0.5" />
                    <div>
                      <strong>Revue scellée non composée :</strong> jugements experts en lecture seule ; aucune composition de tickets B/C ni évaluation d&apos;admission C n&apos;a encore été exécutée sur cette vague.
                    </div>
                  </PiWell>
                )}

                {review.coverage_note && (
                  <p className="text-[11.5px] text-[var(--pi-text-secondary)] leading-relaxed">
                    {review.coverage_note}
                  </p>
                )}
              </section>

              {/* N2 — Analyse : Jugements & Préférences */}
              <section className="pt-3 border-t border-[var(--pi-border-subtle)] flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="pi-level-tag">N2 · Analyse experte</div>
                  <div className="pi-tab-list inline-flex items-center gap-1" role="tablist">
                    <PiTabButton
                      active={activeTab === 'judgments'}
                      onClick={() => setActiveTab('judgments')}
                      count={summaryCounts.total}
                    >
                      Jugements
                    </PiTabButton>
                    <PiTabButton
                      active={activeTab === 'preferences'}
                      onClick={() => setActiveTab('preferences')}
                      count={mtoPreferences.length}
                    >
                      Préférences Match Total
                    </PiTabButton>
                  </div>
                </div>

                {activeTab === 'preferences' ? (
                  <div className="flex flex-col gap-2">
                    {mtoState?.loading ? (
                      <div className="text-[var(--pi-text-muted)] font-mono text-[11px]">
                        Chargement match_total_overview.json...
                      </div>
                    ) : mtoPreferences.length === 0 ? (
                      <PiWell className="p-3 text-[var(--pi-text-muted)]">
                        Aucune préférence binaire Match Total enregistrée pour ce match{review.awaiting_composition ? ' (match scellé non composé).' : '.'}
                      </PiWell>
                    ) : (
                      <div className="pi-divider-list">
                        {mtoPreferences.map((item, idx) => (
                          <div key={`${item.family}-${item.direction}-${item.line}-${idx}`} className="py-3 first:pt-0 flex flex-col gap-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[var(--pi-text-primary)] font-mono">
                                {item.family} · {item.direction} {item.line}
                              </span>
                              <div className="flex items-center gap-2">
                                {typeof item.probability === 'number' && (
                                  <PiNativeProbability
                                    valueText={formatPlainProbabilityPercent(item.probability)}
                                    rawTitle={String(item.probability)}
                                    className="text-xs"
                                  />
                                )}
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)]">
                                  {item.native ? 'NATIF' : 'POISSON_DERIVED'}
                                </span>
                              </div>
                            </div>
                            {item.preferences.map((pref, pIdx) => (
                              <PiWell key={pIdx} className="p-2.5 flex flex-col gap-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <PiOperationalBadge tone={pref.preference === 'PREFER_ALTERNATIVE' ? 'none' : 'retain'}>
                                    {pref.preference}
                                  </PiOperationalBadge>
                                  {pref.target_event && (
                                    <span className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">
                                      cible : {pref.target_event.direction} {pref.target_event.line} ({pref.target_event.probabilistic_stage})
                                    </span>
                                  )}
                                </div>
                                <p className="text-[var(--pi-text-secondary)] leading-relaxed">{pref.claim}</p>
                                {Array.isArray(pref.evidence_ids) && pref.evidence_ids.length > 0 && (
                                  <div className="font-mono text-[10px] text-[var(--pi-text-dim)]">
                                    preuves : {pref.evidence_ids.join(', ')}
                                  </div>
                                )}
                              </PiWell>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Filtres compacts N2 (couleurs B1 sur chips actifs) */}
                    <PiWell className="p-2.5 flex flex-col gap-2">
                      <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
                        <input
                          type="text"
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setVisibleCount(PAGE_STEP);
                          }}
                          placeholder="Filtrer marché, ligne, verdict, event_id..."
                          aria-label="Filtrer les jugements experts"
                          className="pi-control-field w-full h-8 pl-8 pr-2.5 text-xs placeholder:text-[var(--pi-text-dim)]"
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
                          className="pi-control-field h-7 px-2 text-[11px]"
                        >
                          <option value="ALL">Soutien : Tous</option>
                          <option value="STRONG_SUPPORT">Soutien fort</option>
                          <option value="CONDITIONAL_SUPPORT">Soutien conditionnel</option>
                          <option value="MIXED_OR_FRAGILE">Mixte / Fragile</option>
                          <option value="CONTRADICTED">Contredit</option>
                          <option value="INSUFFICIENT_EVIDENCE">Preuves insuffisantes</option>
                        </select>
                        <select
                          value={modelCompFilter}
                          onChange={(e) => {
                            setModelCompFilter(e.target.value);
                            setVisibleCount(PAGE_STEP);
                          }}
                          aria-label="Filtrer par comparaison modèle"
                          className="pi-control-field h-7 px-2 text-[11px]"
                        >
                          <option value="ALL">Modèle : Tous</option>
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
                          className="pi-control-field h-7 px-2 text-[11px]"
                        >
                          <option value="ALL">Origine : Toutes</option>
                          <option value="NATIVE">NATIF uniquement</option>
                          <option value="POISSON_DERIVED">POISSON_DERIVED uniquement</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <PiFilterChip
                          selected={sortBySignal}
                          onClick={() => setSortBySignal((prev) => !prev)}
                        >
                          Tri : Signal prioritaire
                        </PiFilterChip>
                        <PiFilterChip
                          selected={contradictionOnly}
                          onClick={() => {
                            setContradictionOnly((prev) => !prev);
                            setVisibleCount(PAGE_STEP);
                          }}
                        >
                          Contradictions majeures ({summaryCounts.contradictions})
                        </PiFilterChip>
                        <PiFilterChip
                          selected={withAltOnly}
                          onClick={() => {
                            setWithAltOnly((prev) => !prev);
                            setVisibleCount(PAGE_STEP);
                          }}
                        >
                          Avec alternatives
                        </PiFilterChip>
                      </div>
                    </PiWell>

                    <div className="text-[11px] font-mono text-[var(--pi-text-muted)]">
                      {filteredJudgments.length} jugement(s) correspondant(s)
                    </div>

                    {/* Liste analytique continue (séparateurs fins, zéro empilement de cartes) */}
                    <div className="pi-divider-list">
                      {filteredJudgments.slice(0, visibleCount).map((j) => {
                        const ev = j.event || {};
                        const origin = classifyEventOrigin(ev.probabilistic_stage, ev.parameter_provenance);
                        const seriesMeta = ev.series_state ? getSeriesBadgeMeta(ev.series_state) : null;
                        const techKey = `${review.request_id}-${j.event_id}`;
                        const techOpen = Boolean(expandedTechIds[techKey]);
                        const hasDiagnostics =
                          j.major_contradiction_unresolved === true ||
                          (Array.isArray(j.limitations) && j.limitations.length > 0);

                        return (
                          <article key={techKey} className="py-3 first:pt-0 flex flex-col gap-2">
                            {/* Ligne N1 du jugement */}
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-[var(--pi-text-primary)]">
                                    {formatReadableMarketLabel(ev.market)}
                                  </span>
                                  {ev.team && (
                                    <span className="text-[var(--pi-text-secondary)] font-semibold">
                                      · {ev.team}
                                    </span>
                                  )}
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10.5px] font-semibold text-[var(--pi-text-primary)]">
                                    {ev.side} {ev.direction}
                                    {ev.line !== null && ev.line !== undefined ? ` ${ev.line}` : ''}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                                  <PiAnalyticalBadge tone={mapTierToAnalyticalTone(j.support)}>
                                    {formatEnumLabel(j.support)}
                                  </PiAnalyticalBadge>
                                  {seriesMeta && (
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border ${seriesMeta.className}`}
                                      title={`Series : ${ev.series_state}`}
                                    >
                                      Series : {seriesMeta.label}
                                    </span>
                                  )}
                                  <ModelComparisonTag comparison={j.model_comparison} />
                                  {origin === 'POISSON_DERIVED' && (
                                    <PiWarningBadge>POISSON_DERIVED</PiWarningBadge>
                                  )}
                                </div>
                              </div>

                              {/* Probabilité native neutre & tabulaire */}
                              <div className="shrink-0 text-right">
                                <PiNativeProbability
                                  valueText={formatPlainProbabilityPercent(ev.probability)}
                                  rawTitle={ev.probability !== null && ev.probability !== undefined ? String(ev.probability) : undefined}
                                  className="text-sm"
                                />
                              </div>
                            </div>

                            {/* N2 — Verdict & justification analytique */}
                            {j.verdict && (
                              <p className="text-[var(--pi-text-primary)] leading-relaxed">{j.verdict}</p>
                            )}

                            {j.model_interpretation?.claim && (
                              <div className="text-[11px] text-[var(--pi-text-secondary)] pl-2.5 border-l-2 border-[var(--pi-border-strong)]">
                                <strong className="text-[var(--pi-text-primary)]">Lecture modèle : </strong>
                                {j.model_interpretation.claim}
                              </div>
                            )}

                            {Array.isArray(j.supporting) && j.supporting.length > 0 && (
                              <div className="text-[11px]">
                                <div className="font-bold uppercase text-[10px]" style={{ color: 'var(--pi-st-strong-text)' }}>
                                  Appuis ({j.supporting.length})
                                </div>
                                <ul className="list-disc pl-4 space-y-0.5 text-[var(--pi-text-secondary)] mt-0.5">
                                  {j.supporting.map((s, idx) => (
                                    <li key={idx}>
                                      {s.claim}
                                      {s.evidence_ids?.length > 0 && (
                                        <span className="font-mono text-[9.5px] text-[var(--pi-text-dim)] ml-1">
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
                                <div className="font-bold uppercase text-[10px]" style={{ color: 'var(--pi-st-contra-text)' }}>
                                  Contre-signaux ({j.counter_signals.length})
                                </div>
                                <ul className="list-disc pl-4 space-y-0.5 text-[var(--pi-text-secondary)] mt-0.5">
                                  {j.counter_signals.map((c, idx) => (
                                    <li key={idx}>
                                      {c.claim}
                                      {c.evidence_ids?.length > 0 && (
                                        <span className="font-mono text-[9.5px] text-[var(--pi-text-dim)] ml-1">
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
                                <div className="font-bold uppercase text-[10px]" style={{ color: 'var(--pi-st-cond-text)' }}>
                                  Comparaisons ({j.comparisons.length})
                                </div>
                                <ul className="list-disc pl-4 space-y-0.5 text-[var(--pi-text-secondary)] mt-0.5">
                                  {j.comparisons.map((c, idx) => (
                                    <li key={idx}>{c.claim}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {Array.isArray(j.alternatives) && j.alternatives.length > 0 && (
                              <div className="text-[11px]">
                                <div className="font-bold uppercase text-[10px]" style={{ color: 'var(--pi-dom-expert)' }}>
                                  Alternatives ({j.alternatives.length})
                                </div>
                                <ul className="list-disc pl-4 space-y-0.5 text-[var(--pi-text-secondary)] mt-0.5">
                                  {j.alternatives.map((a, idx) => (
                                    <li key={idx}>
                                      {a.claim || JSON.stringify(a)}
                                      {a.event_id && (
                                        <span className="font-mono text-[9.5px] text-[var(--pi-text-dim)] ml-1">({a.event_id})</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* N3 — Diagnostics du jugement : contradiction majeure & limites */}
                            {hasDiagnostics && (
                              <div className="pt-1.5 flex flex-col gap-1.5">
                                {j.major_contradiction_unresolved === true && (
                                  <div
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[10.5px] font-bold self-start border"
                                    style={{
                                      color: 'var(--pi-st-contra-text)',
                                      backgroundColor: 'var(--pi-st-contra-bg)',
                                      borderColor: 'var(--pi-st-contra-bd)'
                                    }}
                                  >
                                    <AlertTriangle size={12} className="shrink-0" />
                                    <span>Contradiction majeure non résolue (major_contradiction_unresolved = true)</span>
                                  </div>
                                )}
                                {Array.isArray(j.limitations) && j.limitations.length > 0 && (
                                  <div className="text-[11px]">
                                    <div className="font-bold uppercase text-[10px]" style={{ color: 'var(--pi-st-frag-text)' }}>
                                      Réserves &amp; Limites ({j.limitations.length})
                                    </div>
                                    <ul className="list-disc pl-4 space-y-0.5 text-[var(--pi-text-muted)] mt-0.5">
                                      {j.limitations.map((l, idx) => (
                                        <li key={idx}>{l.claim}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Accès N4 discret par jugement */}
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="font-mono text-[10px] text-[var(--pi-text-dim)]">
                                {origin === 'POISSON_DERIVED' ? 'Projection Poisson' : 'Natif'} · {j.event_id}
                              </span>
                              <PiDisclosureButton
                                expanded={techOpen}
                                onClick={() =>
                                  setExpandedTechIds((prev) => ({ ...prev, [techKey]: !prev[techKey] }))
                                }
                                className="text-[10.5px] py-0.5"
                              >
                                Détails techniques
                              </PiDisclosureButton>
                            </div>

                            {techOpen && (
                              <PiWell className="p-2 font-mono text-[10px] text-[var(--pi-text-muted)] flex flex-col gap-1 break-all">
                                <div>event_id : {j.event_id || '—'}</div>
                                <div>support (natif) : {j.support || '—'} · model_comparison : {j.model_comparison || '—'}</div>
                                <div>probabilistic_stage : {ev.probabilistic_stage || '—'} · provenance : {ev.parameter_provenance || '—'}</div>
                                <div>series_state : {ev.series_state || 'Absent'} · raw_probability : {String(ev.probability)}</div>
                              </PiWell>
                            )}
                          </article>
                        );
                      })}
                    </div>

                    {visibleCount < filteredJudgments.length && (
                      <PiSecondaryButton
                        onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                        className="w-full py-2"
                      >
                        Afficher plus ({filteredJudgments.length - visibleCount} restant(s))
                      </PiSecondaryButton>
                    )}
                  </>
                )}
              </section>

              {/* N3 — Diagnostics globaux de disponibilité */}
              <section className="pt-3 border-t border-[var(--pi-border-subtle)] flex flex-col gap-2">
                <div className="pi-level-tag">N3 · Diagnostics &amp; Disponibilité</div>
                <PiWell className="p-2.5 text-[11px] text-[var(--pi-text-secondary)] flex flex-col gap-1">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums">
                    <span>Jugements avec réserves : <strong>{summaryCounts.limitationsTotal}</strong></span>
                    <span>Projections Poisson : <strong>{summaryCounts.derived}</strong></span>
                    <span>Préférences Match Total : <strong>{mtoPreferences.length}</strong></span>
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">
                    Distinction stricte : le jugement expert est une lecture analytique scellée ; il ne constitue ni un soutien déterministe ni une décision opérationnelle.
                  </div>
                </PiWell>
              </section>

              {/* N4 — Technique & Audit (repliable) */}
              <section className="pt-3 border-t border-[var(--pi-border-subtle)] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="pi-level-tag">N4 · Technique &amp; Audit</div>
                  <PiTechnicalButton
                    expanded={showAuditN4}
                    onClick={() => setShowAuditN4((prev) => !prev)}
                  >
                    Télémétrie, SHA-256 &amp; Identités
                  </PiTechnicalButton>
                </div>

                {showAuditN4 && (
                  <PiWell className="p-3 font-mono text-[10.5px] text-[var(--pi-text-muted)] flex flex-col gap-1.5 break-all">
                    <div>match_id : <strong className="text-[var(--pi-text-primary)]">{review.match_id || targetMatch.match_id}</strong></div>
                    <div>status : <strong className="text-[var(--pi-text-primary)]">{review.status || '—'}</strong> · awaiting_composition : <strong>{String(review.awaiting_composition === true)}</strong></div>
                    <div>request_id : {review.request_id || '—'}</div>
                    <div>response_sha256 : {review.response_sha256 || '—'}</div>
                    <div>file_sha256 : {review.file_sha256 || '—'}</div>
                    <div>composed_in_generation_id : {review.composed_in_generation_id || 'null (non composé)'}</div>
                    <div>sub_scope_id : {review.sub_scope_id || '—'}</div>
                    {review.telemetry_provenance && (
                      <div className="mt-1 pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1">
                        <div className="text-[10px] font-bold uppercase text-[var(--pi-text-secondary)]">
                          telemetry_provenance
                        </div>
                        {Object.entries(review.telemetry_provenance).map(([k, v]) => (
                          <div key={k}>
                            <strong className="text-[var(--pi-text-primary)]">{k} :</strong>{' '}
                            {typeof v === 'object' && v !== null
                              ? `${v.value ?? 'null'} [${v.source || 'UNKNOWN'}]${v.reference ? ` — ${v.reference}` : ''}`
                              : String(v)}
                          </div>
                        ))}
                      </div>
                    )}
                  </PiWell>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

export default ExpertReviewDrawer;
