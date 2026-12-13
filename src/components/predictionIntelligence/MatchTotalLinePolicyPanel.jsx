import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  GitCompare,
  SlidersHorizontal
} from 'lucide-react';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import {
  formatMetricNum,
  formatNullableField,
  getTierBadgeMeta
} from '../../utils/predictionIntelligencePresentation';
import { buildMatchTotalLinePolicyModel } from '../../utils/predictionIntelligencePostInference';
import { parseStrictCanonicalLine } from '../../utils/predictionIntelligenceExpertModels';

/**
 * Restitue le badge de jugement déterministe PI-J3 sans confondre `SUPPORTED`
 * (contrat Match Total Line Policy) avec `STRONG_SUPPORT` (epistemic_breakdown).
 */
function getLineProposalJudgmentMeta(judgment) {
  if (judgment === 'SUPPORTED') {
    return {
      label: 'Soutenu (SUPPORTED)',
      className: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/30'
    };
  }
  return getTierBadgeMeta(judgment);
}

function MarketLinePolicyCard({ market, isFocused = false, expertOverlay = null }) {
  const [showConfrontations, setShowConfrontations] = useState(false);
  const [showAbstentions, setShowAbstentions] = useState(false);

  const nativeProb = formatNativeProbability(market.nativeProbability);

  const lookupExpertForLine = (direction, line) => {
    if (!expertOverlay?.available || !market.family || !direction) return null;
    const parsed = parseStrictCanonicalLine(line);
    if (!parsed.valid) return null;
    const key = `${market.family}::${direction}::${parsed.normalized}`;
    return expertOverlay.byFamilyLineDir?.get(key) || null;
  };

  return (
    <div
      className={`p-3 rounded-xl border flex flex-col gap-2.5 text-xs ${
        isFocused
          ? 'bg-indigo-500/[0.04] dark:bg-indigo-500/[0.08] border-indigo-400/50'
          : 'bg-slate-50/80 dark:bg-slate-950/60 border-slate-200/90 dark:border-slate-800'
      }`}
    >
      {/* En-tête famille + ancre / lambda */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono font-extrabold text-slate-900 dark:text-white">
            {market.family || 'N/A'}
          </span>
          {market.distribution?.distribution && (
            <span className="px-1.5 py-0.2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[9.5px] text-slate-500">
              {market.distribution.distribution}
            </span>
          )}
          {market.isAbstained && (
            <span
              className="px-1.5 py-0.2 rounded bg-amber-500/12 border border-amber-500/30 font-mono text-[9.5px] font-bold text-amber-700 dark:text-amber-300"
              title={market.abstentionReason || 'ABSTENTION'}
            >
              ABSTENTION{market.abstentionReason ? ` · ${market.abstentionReason}` : ''}
            </span>
          )}
        </div>
        <div className="font-mono text-[10.5px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-2">
          <span>
            Ancre : <strong>{formatMetricNum(market.reference, 2)}</strong>
          </span>
          <span>
            Natif : <strong>{formatNullableField(market.nativeLine)}</strong> ({nativeProb.percentText})
          </span>
          <span>
            λ : <strong>{formatMetricNum(market.lambdaValue, 2)}</strong>
            {market.lambdaPrecision ? ` (${market.lambdaPrecision})` : ''}
          </span>
        </div>
      </div>

      {/* Refus de projection explicite */}
      {market.projectionRefusal && (
        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-1.5">
          <AlertTriangle size={13} className="shrink-0 mt-0.5" />
          <span className="font-mono break-words">
            Refus projection : <strong>{market.projectionRefusal}</strong>
          </span>
        </div>
      )}

      {/* Propositions indépendantes (PIVOT / ALTERNATIVE — Natif vs Dérivé Poisson) */}
      {market.independentProposals.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Propositions indépendantes ({market.independentProposals.length}) — analyse descriptive uniquement
          </div>
          {market.independentProposals.map((prop, idx) => {
            const prob = formatNativeProbability(prop.probability);
            const tierMeta = prop.deterministicJudgment ? getLineProposalJudgmentMeta(prop.deterministicJudgment) : null;
            return (
              <div
                key={`${prop.role}_${prop.direction}_${prop.line}_${idx}`}
                className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {prop.role && (
                      <span className="px-1.5 py-0.2 rounded bg-indigo-500/12 border border-indigo-500/30 font-mono text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300">
                        {prop.role}
                      </span>
                    )}
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {prop.direction} {formatNullableField(prop.line)}
                    </span>
                    {prop.isDerived ? (
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/12 border border-amber-500/30 font-mono text-[9.5px] font-semibold text-amber-700 dark:text-amber-300">
                        DÉRIVÉ POISSON · LINE_UNVERIFIED
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.2 rounded bg-emerald-500/10 border border-emerald-500/25 font-mono text-[9.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                        NATIF
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums" title={prob.rawText}>
                      {prob.percentText}
                    </span>
                    {tierMeta && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${tierMeta.className}`}
                        title="Jugement déterministe PI-J3 (non calibré)"
                      >
                        {tierMeta.label}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-slate-500">
                  <span>stage : {formatNullableField(prop.stage)}</span>
                  {prop.b1Comparator !== null && (
                    <span>
                      B1 : {formatNativeProbability(prop.b1Comparator).percentText}
                      {prop.b1Gap !== null ? ` (Δ ${formatMetricNum(prop.b1Gap, 3)})` : ''}
                    </span>
                  )}
                  {prop.seriesState && <span>Series : {prop.seriesState}</span>}
                </div>

                {(prop.contradictions.length > 0 || prop.missing.length > 0) && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {prop.contradictions.map((c, i) => (
                      <span key={`c_${i}`} className="px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 font-mono text-[9.5px]">
                        {c}
                      </span>
                    ))}
                    {prop.missing.map((ms, i) => (
                      <span key={`m_${i}`} className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[9.5px]">
                        manquant: {ms}
                      </span>
                    ))}
                  </div>
                )}

                {/* Overlay Expert séparé du jugement déterministe (chargé à la demande) */}
                {(() => {
                  const expBucket = lookupExpertForLine(prop.direction, prop.line);
                  if (!expBucket) return null;
                  if (expBucket.status === 'AMBIGUOUS_COLLISION') {
                    return (
                      <div className="mt-1 p-1.5 rounded bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-700 dark:text-rose-300 font-mono">
                        Collision d&apos;overlay expert ({expBucket.entries.length} entrées pour {market.family} {prop.direction} {prop.line}).
                      </div>
                    );
                  }
                  const exp = expBucket.primary;
                  if (!exp) return null;
                  const expTier = exp.expertJudgment?.support ? getTierBadgeMeta(exp.expertJudgment.support) : null;
                  return (
                    <div className="mt-1 pt-1.5 border-t border-indigo-500/20 flex flex-col gap-1 text-[10.5px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[9.5px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                          Expert ({exp.expertStatus || 'N/A'})
                        </span>
                        {expTier && (
                          <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${expTier.className}`}>
                            {exp.expertJudgment.support}
                          </span>
                        )}
                        {exp.expertJudgment?.model_comparison && (
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9.5px] text-slate-600 dark:text-slate-300">
                            Modèle: {exp.expertJudgment.model_comparison}
                          </span>
                        )}
                        {exp.nativeAdmission && (
                          <span className="font-mono text-[9.5px] text-slate-500">
                            Adm. HUB: {exp.nativeAdmission}
                          </span>
                        )}
                        {exp.discoveryAdmission?.decision && (
                          <span className="px-1.5 py-0.2 rounded bg-sky-500/12 border border-sky-500/30 font-mono text-[9.5px] font-bold text-sky-700 dark:text-sky-300">
                            Découv. C: {exp.discoveryAdmission.decision}
                          </span>
                        )}
                      </div>
                      {exp.expertJudgment?.verdict && (
                        <div className="text-slate-600 dark:text-slate-300 leading-snug">
                          {exp.expertJudgment.verdict}
                        </div>
                      )}
                      {exp.expertPreferences?.length > 0 && (
                        <div className="flex flex-col gap-0.5">
                          {exp.expertPreferences.map((pref, pIdx) => (
                            <div
                              key={`pref_${pIdx}`}
                              className="p-1.5 rounded bg-indigo-500/8 border border-indigo-500/20 text-[10px] text-indigo-900 dark:text-indigo-200"
                            >
                              <strong className="font-mono">{pref.preference}</strong>
                              {pref.target_event ? ` (${pref.target_event.direction} ${pref.target_event.line})` : ''}
                              {pref.claim ? ` — ${pref.claim}` : ''}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-[11px] text-slate-500 italic">
          Aucune proposition indépendante retenue sur cette famille.
        </div>
      )}

      {/* Lignes indépendantes absentes du HUB */}
      {market.independentLinesAbsentFromHub.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono text-slate-500">
          <span>
            Lignes indépendantes absentes du HUB (<strong>{market.independentLinesAbsentFromHub.length}</strong>) :
          </span>
          {market.independentLinesAbsentFromHub.map((item, idx) => (
            <span
              key={`absent_hub_${idx}`}
              className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              {item.label || `${item.direction || 'N/A'} ${formatNullableField(item.line)}`}
            </span>
          ))}
        </div>
      )}

      {/* Accès progressifs : Confrontations HUB & Détails d'abstention */}
      <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200/70 dark:border-slate-800">
        {market.confrontations.length > 0 && (
          <button
            type="button"
            onClick={() => setShowConfrontations((prev) => !prev)}
            aria-expanded={showConfrontations}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            {showConfrontations ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <GitCompare size={11} />
            <span>Confrontations HUB ({market.confrontations.length})</span>
          </button>
        )}

        {market.abstentionDetails.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAbstentions((prev) => !prev)}
            aria-expanded={showAbstentions}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400"
          >
            {showAbstentions ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <span>Abstentions détaillées ({market.abstentionDetails.length})</span>
          </button>
        )}
      </div>

      {showConfrontations && market.confrontations.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {market.confrontations.map((c, idx) => (
            <div
              key={`conf_${c.direction}_${c.line}_${idx}`}
              className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-400 flex flex-col gap-0.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 text-slate-800 dark:text-slate-200">
                <strong>
                  {c.direction} {formatNullableField(c.line)}
                </strong>
                <span>
                  HUB : {formatNativeProbability(c.hubProbability).percentText}
                  {c.probabilityDeltaVsHub !== null ? ` (Δ ${formatMetricNum(c.probabilityDeltaVsHub, 4)})` : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                <span>
                  Risk :{' '}
                  {formatNullableField(
                    c.riskAdmission === undefined
                      ? undefined
                      : c.riskAdmission === null
                        ? null
                        : c.riskAdmission.verdict
                  )}
                </span>
                <span>CHOIX_FINAUX : {formatNullableField(c.inChoixFinaux)}</span>
                {c.betId && <span>Bet_ID : {c.betId}</span>}
                {c.deterministicJudgment && <span>PI : {c.deterministicJudgment}</span>}
              </div>
              {c.reason && <div className="text-[9.5px] text-slate-500">motif : {c.reason}</div>}
            </div>
          ))}
        </div>
      )}

      {showAbstentions && market.abstentionDetails.length > 0 && (
        <div className="flex flex-col gap-1">
          {market.abstentionDetails.map((a, idx) => (
            <div
              key={`abs_${a.direction}_${a.line}_${idx}`}
              className="p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5"
            >
              <strong className="text-slate-800 dark:text-slate-200">
                {a.direction} {formatNullableField(a.line)}
              </strong>
              <span>({formatNullableField(a.deterministicJudgment)})</span>
              {a.contradictions.length > 0 && (
                <span className="text-rose-600 dark:text-rose-400">contradictions: {a.contradictions.join(', ')}</span>
              )}
              {a.missing.length > 0 && (
                <span className="text-slate-500">manquants: {a.missing.join(', ')}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MatchTotalLinePolicyPanel({
  match,
  focusedFamily = null,
  expertOverlay = null,
  expertOverlayLoading = false,
  canLoadExpertOverlay = false,
  onRequestExpertOverlay = null
}) {
  const model = useMemo(() => buildMatchTotalLinePolicyModel(match), [match]);
  if (!model.available) return null;

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <SlidersHorizontal size={14} className="text-indigo-500 shrink-0" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            Match Total Line Policy — Comparaison Lignes Natives &amp; Dérivées
          </h3>
          {expertOverlay?.available && (
            <span className="px-1.5 py-0.5 rounded bg-indigo-500/12 border border-indigo-500/30 font-mono text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300">
              Overlay Expert: {expertOverlay.awaitingComposition ? 'SEALED_NOT_COMPOSED' : 'COMPOSED'}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-500">
          {canLoadExpertOverlay && !expertOverlay?.available && onRequestExpertOverlay && (
            <button
              type="button"
              disabled={expertOverlayLoading}
              onClick={() => onRequestExpertOverlay(match.match_id)}
              className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-sans font-semibold text-[10.5px]"
            >
              {expertOverlayLoading ? 'Chargement expert...' : 'Afficher jugements & préférences experts'}
            </button>
          )}
          <span className="px-1.5 py-0.2 rounded bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300">
            LINE_UNVERIFIED (dérivées)
          </span>
          <span>HUB dispo : {formatNullableField(model.hubProposalsAvailable)}</span>
        </div>
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400">
        Une proposition de ligne (pivot ou alternative) reste un repère analytique ; seule l&apos;admission Risk / Catalogue fait autorité opérationnelle.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {model.markets.map((market, idx) => (
          <MarketLinePolicyCard
            key={`${market.family || 'mkt'}_${idx}`}
            market={market}
            isFocused={Boolean(focusedFamily && focusedFamily === market.family)}
            expertOverlay={expertOverlay}
          />
        ))}
      </div>
    </section>
  );
}

export default MatchTotalLinePolicyPanel;
