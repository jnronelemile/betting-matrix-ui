import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  GitBranch,
  Layers,
  ShieldAlert
} from 'lucide-react';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  buildPortfolioViewModel,
  normalizeTicketV2Leg,
  resolveCanonicalMatchIdentity
} from '../../utils/predictionIntelligenceExpertModels';
import {
  formatReadableMarketLabel,
  formatUtcShortDateTime,
  getPortfolioFamilyLabel
} from '../../utils/predictionIntelligencePresentation';
import {
  PiDisclosureButton,
  PiFilterChip,
  PiLocalProposalBadge,
  PiMatchupLogos,
  PiOperationalBadge,
  PiResolvedMatchIdentity,
  PiSecondaryButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

function shortHash(value, len = 12) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

function formatTrivalentIntegrity(value) {
  if (value === true) return { label: 'Vérifiée (true)', tone: 'retain' };
  if (value === false) return { label: 'Invalide (false)', tone: 'refuse' };
  return { label: 'Non évaluée (null)', tone: 'none' };
}

function formatSharePct(share) {
  if (typeof share !== 'number' || !Number.isFinite(share)) return '—';
  return `${(share * 100).toFixed(1)} %`;
}

export function PortfolioIntelligenceView({
  portfolioState,
  matchRegistry = null,
  ticketsDoc = null,
  onRetryPortfolio
}) {
  const [selectedGenId, setSelectedGenId] = useState(null);
  const [concTab, setConcTab] = useState('family'); // 'family' | 'league' | 'match'
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [showCrossWaveTech, setShowCrossWaveTech] = useState(false);
  const [showGenTech, setShowGenTech] = useState(false);
  const [expandedNestedIds, setExpandedNestedIds] = useState({});

  const model = useMemo(
    () => buildPortfolioViewModel(portfolioState?.data || null),
    [portfolioState]
  );

  // Sélection par défaut : première génération disponible
  useEffect(() => {
    if (!model.generations.length) {
      setSelectedGenId(null);
      return;
    }
    setSelectedGenId((prev) => {
      if (prev && model.generations.some((g) => g.generationId === prev)) return prev;
      return model.generations[0].generationId;
    });
  }, [model.generations]);

  // Index présentationnel optionnel des tickets B/C déjà en mémoire (aucun fetch supplémentaire)
  const bcTicketSummaryById = useMemo(() => {
    const map = new Map();
    const list = Array.isArray(ticketsDoc?.bc_tickets) ? ticketsDoc.bc_tickets : [];
    for (const entry of list) {
      const firstLeg = Array.isArray(entry?.ticket?.legs) && entry.ticket.legs.length > 0
        ? normalizeTicketV2Leg(entry.ticket.legs[0], matchRegistry)
        : null;
      if (entry?.ticket_id && firstLeg) {
        map.set(entry.ticket_id, {
          matchup: firstLeg.matchup || firstLeg.matchId,
          homeTeam: firstLeg.homeTeam || '',
          awayTeam: firstLeg.awayTeam || '',
          league: firstLeg.league || null,
          marketLabel: firstLeg.marketLabel,
          selectionSummary: firstLeg.selectionSummary,
          legCount: entry.ticket.legs.length
        });
      }
    }
    return map;
  }, [ticketsDoc, matchRegistry]);

  if (portfolioState?.loading && !portfolioState?.data) {
    return (
      <div className="pi-panel flex flex-col items-center justify-center py-14 gap-3 text-[var(--pi-text-muted)]">
        <div className="w-5 h-5 border-2 border-[var(--pi-tab-active)] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">Chargement portfolio.json...</span>
      </div>
    );
  }

  if (portfolioState?.error) {
    return (
      <div className="pi-panel p-4 border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-bold uppercase tracking-wider">Erreur de chargement portfolio.json</div>
          <div className="mt-0.5">{portfolioState.error}</div>
        </div>
        {onRetryPortfolio && (
          <PiSecondaryButton onClick={onRetryPortfolio} className="shrink-0 self-start sm:self-auto">
            Réessayer
          </PiSecondaryButton>
        )}
      </div>
    );
  }

  if (!model.available) return null;

  const cw = model.crossWave;
  const activeGen =
    model.generations.find((g) => g.generationId === selectedGenId) || model.generations[0] || null;
  const activeGenIndex = activeGen
    ? model.generations.findIndex((g) => g.generationId === activeGen.generationId)
    : -1;

  const denomLegs = activeGen?.metrics?.portfolioLegInstanceCount ?? null;
  const denomText =
    typeof denomLegs === 'number' && Number.isFinite(denomLegs)
      ? `${denomLegs.toLocaleString('fr-FR')} instances de jambes`
      : 'dénominateur natif indisponible';

  return (
    <div className="flex flex-col gap-3 text-xs min-w-0">
      {/* Bandeau consultatif permanent : UNCONFIGURED / NOT_CHAINED / NONE */}
      <section className="pi-panel p-3.5 flex flex-col gap-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <ShieldAlert size={14} style={{ color: 'var(--pi-dom-portfolio)' }} className="shrink-0" aria-hidden="true" />
            <h2 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
              Portefeuille — Évaluations Consultatives Locales
            </h2>
            <PiOperationalBadge tone="none">
              decision_authority : {model.decisionAuthority}
            </PiOperationalBadge>
            <PiWarningBadge title="Absence d'agrégation inter-vagues : chaque génération est évaluée indépendamment.">
              cross_wave : {cw?.status || 'NOT_CHAINED'}
            </PiWarningBadge>
            {portfolioState?.integrity && (
              <PiOperationalBadge tone={portfolioState.integrity.status === 'VERIFIED' ? 'retain' : 'none'}>
                SHA-256 : {portfolioState.integrity.status}
              </PiOperationalBadge>
            )}
          </div>

          <PiTechnicalButton
            expanded={showCrossWaveTech}
            onClick={() => setShowCrossWaveTech((prev) => !prev)}
          >
            Détails contrat inter-vagues (N4)
          </PiTechnicalButton>
        </div>

        <PiWell
          className="p-2.5 text-[11px] leading-relaxed"
          style={{
            backgroundColor: 'var(--pi-warn-bg)',
            borderColor: 'var(--pi-warn-bd)',
            color: 'var(--pi-warn-text)'
          }}
        >
          <strong>Portée strictement consultative :</strong> la présence d&apos;une évaluation portefeuille ne constitue <strong>jamais</strong> une validation opérationnelle du risque. <code>UNCONFIGURED</code> indique l&apos;absence de politique de risque configurée ; <code>NOT_CHAINED</code> indique l&apos;absence d&apos;agrégation inter-vagues ; <code>NONE</code> indique l&apos;absence d&apos;autorité décisionnelle.
        </PiWell>

        {showCrossWaveTech && (
          <PiWell className="p-2.5 font-mono text-[10.5px] text-[var(--pi-text-muted)] flex flex-wrap gap-x-4 gap-y-1 break-all">
            <span>cross_wave_portfolio.status = <strong className="text-[var(--pi-text-primary)]">{cw?.status}</strong></span>
            <span>reason = <strong className="text-[var(--pi-text-primary)]">{cw?.reason || '—'}</strong></span>
            <span>previous_generations_linked = <strong className="text-[var(--pi-text-primary)]">{String(cw?.previousGenerationsLinked)}</strong></span>
            <span>composed_generation_count = <strong className="text-[var(--pi-text-primary)]">{cw?.composedGenerationCount ?? 0}</strong></span>
          </PiWell>
        )}
      </section>

      {/* Architecture Desktop 2 colonnes (Générations locales à gauche / Détail génération à droite) */}
      {model.generations.length === 0 ? (
        <div className="pi-panel p-6 text-center text-[var(--pi-text-muted)]">
          Aucune génération composée disponible dans <code>portfolio.json</code> ({cw?.reason || 'NO_COMPOSED_GENERATIONS'}).
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-3 items-start min-w-0">
          {/* Colonne gauche : Sélecteur des générations locales (non agrégeables) */}
          <aside className="pi-panel p-3 flex flex-col gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--pi-border-subtle)]">
              <div className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[10.5px] text-[var(--pi-text-primary)]">
                <Layers size={13} style={{ color: 'var(--pi-dom-portfolio)' }} aria-hidden="true" />
                <span>Générations locales ({model.generations.length})</span>
              </div>
              <span className="text-[10px] font-mono text-[var(--pi-text-dim)]">Non agrégeables</span>
            </div>

            <div className="flex flex-col gap-2">
              {model.generations.map((gen, idx) => {
                const selected = activeGen?.generationId === gen.generationId;
                const integMeta = formatTrivalentIntegrity(gen.isValidIntegrity);
                const cutoffText = formatUtcShortDateTime(gen.cutoffUtc);
                const isEmpty = gen.policyVerdict === 'NOT_EVALUABLE' || gen.reason === 'EMPTY_PORTFOLIO';

                return (
                  <button
                    key={gen.generationId}
                    type="button"
                    data-selected={selected ? 'true' : 'false'}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedGenId(gen.generationId);
                      setShowAllMatches(false);
                      setShowGenTech(false);
                    }}
                    className="pi-gen-row text-left p-2.5 flex flex-col gap-1.5 min-w-0 w-full"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-[var(--pi-text-primary)] truncate">
                        Génération #{idx + 1}
                      </span>
                      <PiOperationalBadge tone={integMeta.tone}>
                        {isEmpty ? 'VIDE' : gen.isValidIntegrity === true ? 'INTÉGRITÉ OK' : integMeta.label}
                      </PiOperationalBadge>
                    </div>

                    {cutoffText && (
                      <div className="font-mono tabular-nums text-[10.5px] text-[var(--pi-text-muted)]">
                        {cutoffText}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
                      {isEmpty ? (
                        <span className="font-mono text-[var(--pi-text-muted)] truncate">
                          {gen.policyVerdict} · {gen.reason || 'EMPTY'}
                        </span>
                      ) : (
                        <span className="font-mono tabular-nums text-[var(--pi-text-secondary)]">
                          <strong>{(gen.metrics.portfolioTicketCount ?? gen.ticketIdsCount).toLocaleString('fr-FR')}</strong> tickets ·{' '}
                          <strong>{gen.metrics.uniqueMatchIdCount ?? '—'}</strong> matchs
                        </span>
                      )}
                      {gen.policyVerdict === 'UNCONFIGURED' && (
                        <PiWarningBadge>UNCONFIGURED</PiWarningBadge>
                      )}
                    </div>

                    {gen.nestedCountExposures.length > 0 && (
                      <div className="inline-flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: 'var(--pi-warn-text)' }}>
                        <AlertTriangle size={11} className="shrink-0" aria-hidden="true" />
                        <span>
                          {gen.nestedCountExposures.length} exposition(s) imbriquée(s) · {gen.bcTicketMemberships.length} B/C
                        </span>
                      </div>
                    )}

                    <div className="font-mono text-[9.5px] text-[var(--pi-text-dim)] truncate">
                      gen : {shortHash(gen.generationId, 10)} · wave : {shortHash(gen.waveId, 8)}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--pi-border-subtle)] text-[10.5px] text-[var(--pi-text-muted)] leading-snug">
              Chaque génération est évaluée isolément sans chaînage inter-vagues (<code>previous_generations: []</code>).
            </div>
          </aside>

          {/* Colonne droite : Détail complet de la génération sélectionnée */}
          {activeGen && (
            <section className="pi-panel p-3.5 flex flex-col gap-3.5 min-w-0">
              {/* En-tête génération */}
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--pi-border-subtle)]">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-extrabold text-[var(--pi-text-primary)]">
                      Évaluation locale — Génération #{activeGenIndex + 1}
                    </h3>
                    {activeGen.cutoffUtc && (
                      <span className="font-mono tabular-nums text-[11px] text-[var(--pi-text-muted)]">
                        ({formatUtcShortDateTime(activeGen.cutoffUtc) || activeGen.cutoffUtc})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeGen.policyVerdict === 'UNCONFIGURED' ? (
                      <PiWarningBadge title="Absence de politique de risque configurée (aucun seuil décisionnel actif).">
                        policy_verdict : UNCONFIGURED
                      </PiWarningBadge>
                    ) : (
                      <PiOperationalBadge tone="none">
                        policy_verdict : {activeGen.policyVerdict || 'UNKNOWN'}
                      </PiOperationalBadge>
                    )}
                    {activeGen.reason && (
                      <PiOperationalBadge tone="none">{activeGen.reason}</PiOperationalBadge>
                    )}
                    <PiOperationalBadge tone={formatTrivalentIntegrity(activeGen.isValidIntegrity).tone}>
                      Intégrité : {formatTrivalentIntegrity(activeGen.isValidIntegrity).label}
                    </PiOperationalBadge>
                  </div>
                </div>

                <PiTechnicalButton
                  expanded={showGenTech}
                  onClick={() => setShowGenTech((prev) => !prev)}
                >
                  Identifiants &amp; SHA-256 (N4)
                </PiTechnicalButton>
              </div>

              {showGenTech && (
                <PiWell className="p-2.5 font-mono text-[10.5px] text-[var(--pi-text-muted)] flex flex-col gap-1 break-all">
                  <div>generation_id : <strong className="text-[var(--pi-text-primary)]">{activeGen.generationId}</strong></div>
                  <div>wave_id : {activeGen.waveId || '—'}</div>
                  <div>cutoff_utc : {activeGen.cutoffUtc || '—'} · decision_authority : {activeGen.decisionAuthority}</div>
                  <div>source_portfolio_sha256 : {activeGen.sourcePortfolioSha256 || '—'}</div>
                  <div className="inline-flex items-center gap-1 flex-wrap">
                    <GitBranch size={11} className="shrink-0" aria-hidden="true" />
                    <span>
                      previous_generations :{' '}
                      {activeGen.previousGenerations.length > 0 ? activeGen.previousGenerations.join(', ') : '[] (non chaînée)'}
                    </span>
                  </div>
                </PiWell>
              )}

              {/* 6 métriques natives (zéro recalcul) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6 gap-2 min-w-0">
                {[
                  { label: 'Tickets uniques', val: activeGen.metrics.portfolioTicketCount ?? activeGen.ticketIdsCount },
                  { label: 'Memberships', val: activeGen.totalTicketMembershipsCount ?? '—' },
                  { label: 'Instances jambes', val: activeGen.metrics.portfolioLegInstanceCount ?? '—' },
                  { label: 'Bet_IDs uniques', val: activeGen.metrics.uniqueBetIdCount ?? '—' },
                  { label: 'Matchs uniques', val: activeGen.metrics.uniqueMatchIdCount ?? '—' },
                  { label: 'Paires chevauch.', val: activeGen.metrics.ticketOverlapPairsCount ?? '—' }
                ].map((m) => (
                  <PiWell key={m.label} className="px-2.5 py-2 min-w-0">
                    <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] truncate">
                      {m.label}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-base font-extrabold text-[var(--pi-text-primary)]">
                      {typeof m.val === 'number' ? m.val.toLocaleString('fr-FR') : m.val}
                    </div>
                  </PiWell>
                ))}
              </div>

              {/* Bloc prioritaire 1 : Expositions imbriquées (nested_count_exposures) */}
              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)] flex items-center gap-1.5">
                    <AlertTriangle size={13} style={{ color: 'var(--pi-warn-bd)' }} aria-hidden="true" />
                    <span>Expositions imbriquées détectées ({activeGen.nestedCountExposures.length})</span>
                  </div>
                  <span className="text-[10.5px] text-[var(--pi-text-muted)]">
                    Même match · Même famille · Lignes corrélées
                  </span>
                </div>

                {activeGen.nestedCountExposures.length === 0 ? (
                  <PiWell className="p-2.5 text-[11px] text-[var(--pi-text-muted)]">
                    Aucune exposition imbriquée signalée sur cette génération.
                  </PiWell>
                ) : (
                  <div className="flex flex-col gap-2">
                    {activeGen.nestedCountExposures.map((exp, idx) => {
                      const identity = resolveCanonicalMatchIdentity(matchRegistry, exp.match_id);
                      const lineEntries = Object.entries(exp.lines || {}).sort((a, b) => Number(a[1]) - Number(b[1]));
                      const nestKey = `${activeGen.generationId}-nest-${idx}`;
                      const showBetIds = Boolean(expandedNestedIds[nestKey]);

                      return (
                        <div
                          key={nestKey}
                          className="p-3 rounded-lg border flex flex-col gap-2 min-w-0"
                          style={{
                            backgroundColor: 'var(--pi-warn-bg)',
                            borderColor: 'var(--pi-warn-bd)'
                          }}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                              <PiResolvedMatchIdentity
                                identity={identity}
                                rawMatchId={exp.match_id}
                                leagueLabel={identity.league ? getLeagueDisplayName(identity.league) : null}
                                size="xs"
                                compact
                                titleClassName="font-bold"
                              />
                              <div className="text-[11px] text-[var(--pi-text-secondary)]">
                                {formatReadableMarketLabel(exp.market)} ({exp.side} {exp.direction})
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {lineEntries.map(([betId, line], lIdx) => (
                                <React.Fragment key={betId}>
                                  {lIdx > 0 && (
                                    <span className="font-mono text-xs text-[var(--pi-text-muted)]" aria-hidden="true">
                                      ⊂
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-strong)] font-mono tabular-nums text-[11px] font-bold text-[var(--pi-text-primary)]">
                                    Ligne {line}
                                  </span>
                                </React.Fragment>
                              ))}
                              <PiDisclosureButton
                                expanded={showBetIds}
                                onClick={() =>
                                  setExpandedNestedIds((prev) => ({ ...prev, [nestKey]: !prev[nestKey] }))
                                }
                                className="text-[10.5px] py-0.5"
                              >
                                {lineEntries.length} Bet_ID(s)
                              </PiDisclosureButton>
                            </div>
                          </div>

                          {showBetIds && (
                            <PiWell className="p-2 font-mono text-[10px] text-[var(--pi-text-muted)] flex flex-col gap-1 break-all">
                              {lineEntries.map(([betId, line]) => (
                                <div key={betId}>
                                  Ligne <strong className="text-[var(--pi-text-primary)]">{line}</strong> ← {betId}
                                </div>
                              ))}
                            </PiWell>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bloc prioritaire 2 : 2 colonnes Desktop — Dépendances & Compositions B/C | Concentrations natives */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start min-w-0">
                {/* Dépendances & Compositions partagées B/C */}
                <div className="pi-card p-3 flex flex-col gap-2.5 min-w-0">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)]">
                    Dépendances &amp; Compositions B / C ({activeGen.bcTicketMemberships.length})
                  </div>

                  {activeGen.metrics.sharedMatchPairsCount !== null && (
                    <PiWell className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--pi-text-secondary)]">
                        Paires de tickets partageant un match (<code>shared_match_pairs_count</code>)
                      </span>
                      <strong className="font-mono tabular-nums text-[var(--pi-text-primary)] shrink-0">
                        {activeGen.metrics.sharedMatchPairsCount.toLocaleString('fr-FR')}
                      </strong>
                    </PiWell>
                  )}

                  {activeGen.bcTicketMemberships.length === 0 ? (
                    <div className="text-[11px] text-[var(--pi-text-muted)]">
                      Aucune composition B/C dans ce portefeuille local.
                    </div>
                  ) : (
                    <div className="pi-well pi-divider-list">
                      {activeGen.bcTicketMemberships.map((m) => {
                        const summary = bcTicketSummaryById.get(m.ticketId) || null;
                        const sharedA = m.lanes.includes('a');
                        const lanesText = m.lanes.map((l) => String(l).toUpperCase()).join(' + ');
                        return (
                          <div key={m.ticketId} className="px-2.5 py-2 flex items-start justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              {summary ? (
                                <div className="flex items-start gap-2 min-w-0">
                                  <PiMatchupLogos
                                    homeTeam={summary.homeTeam}
                                    awayTeam={summary.awayTeam}
                                    league={summary.league}
                                    size="xs"
                                    className="mt-0.5"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-[var(--pi-text-primary)] truncate">
                                      {summary.matchup}
                                    </div>
                                    <div className="text-[10.5px] text-[var(--pi-text-secondary)] truncate">
                                      {summary.marketLabel}{summary.selectionSummary ? ` · ${summary.selectionSummary}` : ''}
                                    </div>
                                    <div className="font-mono text-[9.5px] text-[var(--pi-text-dim)] truncate" title={m.ticketId}>
                                      {m.ticketId}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="font-mono text-[10.5px] font-semibold text-[var(--pi-text-primary)] break-all">
                                  {m.ticketId}
                                </div>
                              )}
                            </div>
                            <div className="shrink-0">
                              {sharedA ? (
                                <PiOperationalBadge tone="retain" title="Ticket présent en Baseline A ainsi qu'en B/C">
                                  Voies {lanesText}
                                </PiOperationalBadge>
                              ) : (
                                <PiLocalProposalBadge>Voie {lanesText}</PiLocalProposalBadge>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Concentrations natives + unités et dénominateurs explicites */}
                <div className="pi-card p-3 flex flex-col gap-2.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)]">
                      Concentrations natives
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <PiFilterChip
                        selected={concTab === 'family'}
                        onClick={() => setConcTab('family')}
                      >
                        Familles ({activeGen.familyDistribution.length})
                      </PiFilterChip>
                      <PiFilterChip
                        selected={concTab === 'league'}
                        onClick={() => setConcTab('league')}
                      >
                        Ligues ({activeGen.leagueDistribution.length})
                      </PiFilterChip>
                      <PiFilterChip
                        selected={concTab === 'match'}
                        onClick={() => setConcTab('match')}
                      >
                        Matchs ({activeGen.topReusedMatches.length})
                      </PiFilterChip>
                    </div>
                  </div>

                  {/* Unité & dénominateur explicites (ne jamais assimiler une fréquence à une exposition financière) */}
                  <div className="text-[10.5px] text-[var(--pi-text-muted)] leading-snug bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] rounded px-2.5 py-1.5">
                    {concTab === 'match' ? (
                      <>
                        <strong>Unité :</strong> occurrences de match dans les jambes (sur <strong>{denomText}</strong>). Fréquence d&apos;apparition uniquement — <strong>≠ exposition financière</strong>.
                      </>
                    ) : (
                      <>
                        <strong>Unité :</strong> part des instances de jambes (dénominateur : <strong>{denomText}</strong>). Fréquence d&apos;apparition uniquement — <strong>≠ exposition financière</strong>.
                      </>
                    )}
                  </div>

                  {concTab === 'family' && (
                    activeGen.familyDistribution.length === 0 ? (
                      <div className="text-[11px] text-[var(--pi-text-muted)]">Aucune répartition par famille disponible.</div>
                    ) : (
                      <div className="pi-well pi-divider-list max-h-72 overflow-y-auto custom-scrollbar">
                        {activeGen.familyDistribution.map((f) => (
                          <div key={f.family} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] min-w-0">
                            <span className="text-[var(--pi-text-primary)] font-medium truncate" title={f.family}>
                              {getPortfolioFamilyLabel(f.family)}
                            </span>
                            <span className="font-mono tabular-nums shrink-0 text-[var(--pi-text-secondary)]">
                              <strong className="text-[var(--pi-text-primary)]">{f.count}</strong>
                              {typeof denomLegs === 'number' ? <span className="text-[var(--pi-text-dim)]">/{denomLegs}</span> : null}
                              <span className="ml-1.5 text-[var(--pi-text-muted)]">({formatSharePct(f.share)})</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {concTab === 'league' && (
                    activeGen.leagueDistribution.length === 0 ? (
                      <div className="text-[11px] text-[var(--pi-text-muted)]">Aucune répartition par ligue disponible.</div>
                    ) : (
                      <div className="pi-well pi-divider-list max-h-72 overflow-y-auto custom-scrollbar">
                        {activeGen.leagueDistribution.map((l) => (
                          <div key={l.league} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] min-w-0">
                            <span className="inline-flex items-center gap-1.5 min-w-0 text-[var(--pi-text-primary)] font-medium">
                              <LeagueLogo league={l.league} size="xs" />
                              <span className="truncate">{getLeagueDisplayName(l.league)}</span>
                            </span>
                            <span className="font-mono tabular-nums shrink-0 text-[var(--pi-text-secondary)]">
                              <strong className="text-[var(--pi-text-primary)]">{l.count}</strong>
                              <span className="ml-1.5 text-[var(--pi-text-muted)]">({formatSharePct(l.share)})</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {concTab === 'match' && (
                    activeGen.topReusedMatches.length === 0 ? (
                      <div className="text-[11px] text-[var(--pi-text-muted)]">Aucune réutilisation de match disponible.</div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        <div className="pi-well pi-divider-list max-h-72 overflow-y-auto custom-scrollbar">
                          {(showAllMatches ? activeGen.topReusedMatches : activeGen.topReusedMatches.slice(0, 15)).map((m) => {
                            const identity = resolveCanonicalMatchIdentity(matchRegistry, m.matchId);
                            return (
                              <div key={m.matchId} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] min-w-0">
                                <PiResolvedMatchIdentity
                                  identity={identity}
                                  rawMatchId={m.matchId}
                                  size="xs"
                                  compact
                                  className="flex-1"
                                />
                                <span className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)] shrink-0">
                                  {m.count}×
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        {activeGen.topReusedMatches.length > 15 && (
                          <PiDisclosureButton
                            expanded={showAllMatches}
                            onClick={() => setShowAllMatches((prev) => !prev)}
                            className="self-start text-[11px]"
                          >
                            {showAllMatches
                              ? 'Réduire au Top 15'
                              : `Afficher tous les matchs (${activeGen.topReusedMatches.length})`}
                          </PiDisclosureButton>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default PortfolioIntelligenceView;
