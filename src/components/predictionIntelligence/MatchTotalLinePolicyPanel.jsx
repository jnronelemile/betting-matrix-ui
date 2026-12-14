import React, { useMemo, useState } from 'react';
import { AlertTriangle, GitCompare } from 'lucide-react';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import { formatPlainProbabilityPercent } from '../../utils/predictionIntelligencePresentation';
import {
  formatMetricNum,
  formatNullableField,
  getTierBadgeMeta,
  mapTierToAnalyticalTone
} from '../../utils/predictionIntelligencePresentation';
import { buildMatchTotalLinePolicyModel } from '../../utils/predictionIntelligencePostInference';
import { parseStrictCanonicalLine } from '../../utils/predictionIntelligenceExpertModels';
import {
  PiAnalyticalBadge,
  PiDisclosureButton,
  PiDomainCard,
  PiInspectButton,
  PiLocalProposalBadge,
  PiNativeProbability,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

/**
 * Restitue le badge de jugement déterministe PI-J3 sans confondre `SUPPORTED`
 * (contrat Match Total Line Policy) avec `STRONG_SUPPORT` (epistemic_breakdown).
 */
function getLineProposalJudgmentMeta(judgment) {
  if (judgment === 'SUPPORTED') {
    return {
      label: 'Soutenu (SUPPORTED)',
      tone: 'conditional'
    };
  }
  const base = getTierBadgeMeta(judgment);
  return {
    label: base.label,
    tone: mapTierToAnalyticalTone(judgment)
  };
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
      className={`pi-card p-3 flex flex-col gap-2.5 text-xs ${
        isFocused ? 'pi-row-selected border-[var(--pi-tab-active)]' : ''
      }`}
    >
      {/* En-tête famille + ancre / lambda */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono font-extrabold text-[var(--pi-text-primary)]">
            {market.family || 'N/A'}
          </span>
          {market.distribution?.distribution && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[9.5px] text-[var(--pi-text-muted)]">
              {market.distribution.distribution}
            </span>
          )}
          {market.isAbstained && (
            <PiWarningBadge
              title={market.abstentionReason || 'ABSTENTION'}
              className="font-mono text-[9.5px]"
            >
              ABSTENTION{market.abstentionReason ? ` · ${market.abstentionReason}` : ''}
            </PiWarningBadge>
          )}
        </div>

        <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] flex flex-wrap items-center gap-2">
          <span>
            Ancre : <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(market.reference, 2)}</strong>
          </span>
          <span>
            Natif : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(market.nativeLine)}</strong>{' '}
            (<span className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)]" title={nativeProb.rawText}>{formatPlainProbabilityPercent(market.nativeProbability)}</span>)
          </span>
          <span>
            λ : <strong className="text-[var(--pi-text-primary)]">{formatMetricNum(market.lambdaValue, 2)}</strong>
            {market.lambdaPrecision ? ` (${market.lambdaPrecision})` : ''}
          </span>
        </div>
      </div>

      {/* Refus de projection explicite */}
      {market.projectionRefusal && (
        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-1.5">
          <AlertTriangle size={13} className="shrink-0 mt-0.5" />
          <span className="font-mono break-words">
            Refus projection : <strong>{market.projectionRefusal}</strong>
          </span>
        </div>
      )}

      {/* Propositions indépendantes (PIVOT / ALTERNATIVE — Natif vs Dérivé Poisson) */}
      {market.independentProposals.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
            Propositions indépendantes ({market.independentProposals.length}) — analyse descriptive uniquement
          </div>
          {market.independentProposals.map((prop, idx) => {
            const prob = formatNativeProbability(prop.probability);
            const tierMeta = prop.deterministicJudgment ? getLineProposalJudgmentMeta(prop.deterministicJudgment) : null;
            return (
              <div
                key={`${prop.role}_${prop.direction}_${prop.line}_${idx}`}
                className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {prop.role && (
                      <span className="font-mono text-[10px] font-bold text-[var(--pi-text-secondary)]">
                        {prop.role}
                      </span>
                    )}
                    <span className="font-mono font-bold text-[var(--pi-text-primary)]">
                      {prop.direction} {formatNullableField(prop.line)}
                    </span>
                    {prop.isDerived ? (
                      <span className="font-mono text-[9.5px] font-semibold text-[var(--pi-warn-text)]">
                        · DÉRIVÉ POISSON (LINE_UNVERIFIED)
                      </span>
                    ) : (
                      <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                        · NATIF
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)]"
                      title={prob.rawText}
                    >
                      {formatPlainProbabilityPercent(prop.probability)}
                    </span>
                    {tierMeta && (
                      <PiAnalyticalBadge
                        tone={tierMeta.tone}
                        title="Jugement déterministe PI-J3 (non calibré)"
                      >
                        {tierMeta.label}
                      </PiAnalyticalBadge>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-[var(--pi-text-muted)]">
                  <span>stage : {formatNullableField(prop.stage)}</span>
                  {prop.b1Comparator !== null && (
                    <span>
                      B1 : {formatPlainProbabilityPercent(prop.b1Comparator)}
                      {prop.b1Gap !== null ? ` (Δ ${formatMetricNum(prop.b1Gap, 3)})` : ''}
                    </span>
                  )}
                  {prop.seriesState && <span>Series : {prop.seriesState}</span>}
                </div>

                {(prop.contradictions.length > 0 || prop.missing.length > 0) && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {prop.contradictions.map((c, i) => (
                      <span
                        key={`c_${i}`}
                        className="px-1.5 py-0.2 rounded font-mono text-[9.5px]"
                        style={{
                          color: 'var(--pi-st-contra-text)',
                          backgroundColor: 'var(--pi-st-contra-bg)'
                        }}
                      >
                        {c}
                      </span>
                    ))}
                    {prop.missing.map((ms, i) => (
                      <span
                        key={`m_${i}`}
                        className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-card)] text-[var(--pi-text-muted)] font-mono text-[9.5px]"
                      >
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
                  return (
                    <div
                      className="mt-1 pt-1.5 pl-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1 text-[10.5px]"
                      style={{ borderLeft: '2px solid var(--pi-dom-expert)' }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="font-mono text-[9.5px] font-bold uppercase"
                          style={{ color: 'var(--pi-dom-expert)' }}
                        >
                          Expert ({exp.expertStatus || 'N/A'})
                        </span>
                        {exp.expertJudgment?.support && (
                          <PiAnalyticalBadge tone={mapTierToAnalyticalTone(exp.expertJudgment.support)}>
                            {exp.expertJudgment.support}
                          </PiAnalyticalBadge>
                        )}
                        {exp.expertJudgment?.model_comparison && (
                          <span className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] font-mono text-[9.5px] text-[var(--pi-text-secondary)]">
                            Modèle: {exp.expertJudgment.model_comparison}
                          </span>
                        )}
                        {exp.nativeAdmission && (
                          <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
                            Adm. HUB: {exp.nativeAdmission}
                          </span>
                        )}
                        {exp.discoveryAdmission?.decision && (
                          <PiLocalProposalBadge>
                            Découv. C: {exp.discoveryAdmission.decision}
                          </PiLocalProposalBadge>
                        )}
                      </div>
                      {exp.expertJudgment?.verdict && (
                        <div className="text-[var(--pi-text-secondary)] leading-snug">
                          {exp.expertJudgment.verdict}
                        </div>
                      )}
                      {exp.expertPreferences?.length > 0 && (
                        <div className="flex flex-col gap-0.5">
                          {exp.expertPreferences.map((pref, pIdx) => (
                            <div
                              key={`pref_${pIdx}`}
                              className="p-1.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] text-[10px] text-[var(--pi-text-secondary)]"
                            >
                              <strong className="font-mono text-[var(--pi-text-primary)]">{pref.preference}</strong>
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
        <div className="text-[11px] text-[var(--pi-text-muted)] italic">
          Aucune proposition indépendante retenue sur cette famille.
        </div>
      )}

      {/* Lignes indépendantes absentes du HUB */}
      {market.independentLinesAbsentFromHub.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono text-[var(--pi-text-muted)]">
          <span>
            Lignes indépendantes absentes du HUB (<strong>{market.independentLinesAbsentFromHub.length}</strong>) :
          </span>
          {market.independentLinesAbsentFromHub.map((item, idx) => (
            <span
              key={`absent_hub_${idx}`}
              className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]"
            >
              {item.label || `${item.direction || 'N/A'} ${formatNullableField(item.line)}`}
            </span>
          ))}
        </div>
      )}

      {/* Accès progressifs : Confrontations HUB & Détails d'abstention */}
      {(market.confrontations.length > 0 || market.abstentionDetails.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[var(--pi-border-subtle)]">
          {market.confrontations.length > 0 && (
            <PiDisclosureButton
              expanded={showConfrontations}
              onClick={() => setShowConfrontations((prev) => !prev)}
              className="text-[10.5px]"
            >
              <GitCompare size={11} className="inline mr-1" />
              Confrontations HUB ({market.confrontations.length})
            </PiDisclosureButton>
          )}

          {market.abstentionDetails.length > 0 && (
            <PiDisclosureButton
              expanded={showAbstentions}
              onClick={() => setShowAbstentions((prev) => !prev)}
              className="text-[10.5px]"
            >
              Abstentions détaillées ({market.abstentionDetails.length})
            </PiDisclosureButton>
          )}
        </div>
      )}

      {showConfrontations && market.confrontations.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {market.confrontations.map((c, idx) => (
            <PiWell
              key={`conf_${c.direction}_${c.line}_${idx}`}
              className="p-2 font-mono text-[10px] text-[var(--pi-text-muted)] flex flex-col gap-0.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 text-[var(--pi-text-primary)]">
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
              {c.reason && <div className="text-[9.5px]">motif : {c.reason}</div>}
            </PiWell>
          ))}
        </div>
      )}

      {showAbstentions && market.abstentionDetails.length > 0 && (
        <div className="flex flex-col gap-1">
          {market.abstentionDetails.map((a, idx) => (
            <PiWell
              key={`abs_${a.direction}_${a.line}_${idx}`}
              className="p-1.5 font-mono text-[10px] text-[var(--pi-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5"
            >
              <strong className="text-[var(--pi-text-primary)]">
                {a.direction} {formatNullableField(a.line)}
              </strong>
              <span>({formatNullableField(a.deterministicJudgment)})</span>
              {a.contradictions.length > 0 && (
                <span style={{ color: 'var(--pi-st-contra-text)' }}>
                  contradictions: {a.contradictions.join(', ')}
                </span>
              )}
              {a.missing.length > 0 && <span>manquants: {a.missing.join(', ')}</span>}
            </PiWell>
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
    <PiDomainCard
      domain="det"
      title="Match Total Line Policy — Comparaison Lignes Natives & Dérivées"
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
          {expertOverlay?.available && (
            <span
              className="px-1.5 py-0.5 rounded border font-bold"
              style={{
                color: 'var(--pi-dom-expert)',
                backgroundColor: 'var(--pi-dom-expert-wash)',
                borderColor: 'var(--pi-dom-expert)'
              }}
            >
              Overlay Expert: {expertOverlay.awaitingComposition ? 'SEALED_NOT_COMPOSED' : 'COMPOSED'}
            </span>
          )}
          {canLoadExpertOverlay && !expertOverlay?.available && onRequestExpertOverlay && (
            <PiInspectButton
              disabled={expertOverlayLoading}
              onClick={() => onRequestExpertOverlay(match.match_id)}
              className="px-2 py-0.5 text-[10.5px]"
            >
              {expertOverlayLoading ? 'Chargement expert...' : 'Jugements & préférences experts'}
            </PiInspectButton>
          )}
          <PiWarningBadge className="font-mono text-[9.5px]">
            LINE_UNVERIFIED (dérivées)
          </PiWarningBadge>
          <span className="text-[var(--pi-text-muted)]">
            HUB dispo : {formatNullableField(model.hubProposalsAvailable)}
          </span>
        </div>
      }
    >
      <div className="p-3 flex flex-col gap-2.5">
        <div className="text-[11px] text-[var(--pi-text-muted)]">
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
      </div>
    </PiDomainCard>
  );
}

export default MatchTotalLinePolicyPanel;