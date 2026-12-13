import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Lock,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import { formatReadableMarketLabel, getTierBadgeMeta } from '../../utils/predictionIntelligencePresentation';
import {
  buildBaselineAViewModel,
  buildBcTicketViewModel,
  buildHistoricalSingleViewModel
} from '../../utils/predictionIntelligenceExpertModels';
import { CatalogueExplorerPanel } from './CatalogueExplorerPanel';

function shortHash(value, len = 10) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

function formatBoolTrivalent(value) {
  if (value === true) return 'true (OUI)';
  if (value === false) return 'false (NON)';
  return 'null (Non évalué)';
}

function formatOddsNullable(odds) {
  if (odds === null || odds === undefined) return 'Non fournie (null)';
  return typeof odds === 'number' && Number.isFinite(odds) ? odds.toFixed(2) : String(odds);
}

export function TicketIntelligenceView({
  ticketsState,
  discoveriesState,
  portfolioState,
  catalogueBState,
  catalogueCState,
  onRetryTickets,
  onRetryDiscoveries,
  onLoadCatalogueB,
  onLoadCatalogueC,
  onNavigateToCoreTickets = null
}) {
  const [subTab, setSubTab] = useState('abc'); // 'abc' | 'discoveries' | 'catalogue_b' | 'catalogue_c'
  const [showBaselineGen, setShowBaselineGen] = useState(false);
  const [showBuilds, setShowBuilds] = useState(false);
  const [expandedProofs, setExpandedProofs] = useState({});
  const [refusedReasonFilter, setRefusedReasonFilter] = useState('ALL');

  const ticketsDoc = ticketsState?.data || null;
  const discoveriesDoc = discoveriesState?.data || null;

  const portfolioMembershipsByTicketId = useMemo(() => {
    const map = {};
    const gens = portfolioState?.data?.per_generation_assessments || [];
    for (const g of gens) {
      for (const [tid, lanes] of Object.entries(g.bc_ticket_memberships || {})) {
        const set = new Set([...(map[tid] || []), ...(Array.isArray(lanes) ? lanes : [])]);
        map[tid] = Array.from(set).sort();
      }
    }
    return map;
  }, [portfolioState]);

  const baselineA = useMemo(() => buildBaselineAViewModel(ticketsDoc), [ticketsDoc]);

  const bcTickets = useMemo(() => {
    const list = ticketsDoc?.bc_tickets || [];
    return list.map((entry) => buildBcTicketViewModel(entry, portfolioMembershipsByTicketId)).filter(Boolean);
  }, [ticketsDoc, portfolioMembershipsByTicketId]);

  const historicalSingles = useMemo(() => {
    const list = ticketsDoc?.historical_singles || [];
    return list.map(buildHistoricalSingleViewModel).filter(Boolean);
  }, [ticketsDoc]);

  const buildsSummary = useMemo(
    () => (Array.isArray(ticketsDoc?.builds_summary) ? ticketsDoc.builds_summary : []),
    [ticketsDoc]
  );

  const filteredRefused = useMemo(() => {
    const list = discoveriesDoc?.refused_references || [];
    if (refusedReasonFilter === 'ALL') return list;
    return list.filter((r) => Array.isArray(r.reasons) && r.reasons.includes(refusedReasonFilter));
  }, [discoveriesDoc, refusedReasonFilter]);

  const handleSelectSubTab = (tabId) => {
    setSubTab(tabId);
    if (tabId === 'catalogue_b' && !catalogueBState?.data && !catalogueBState?.loading) {
      onLoadCatalogueB?.();
    }
  };

  if (ticketsState?.loading && !ticketsDoc) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">Chargement tickets.json &amp; discoveries.json...</span>
      </div>
    );
  }

  if (ticketsState?.error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-bold uppercase tracking-wider">Erreur de chargement tickets.json</div>
          <div className="mt-0.5">{ticketsState.error}</div>
        </div>
        {onRetryTickets && (
          <button
            type="button"
            onClick={onRetryTickets}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0"
          >
            Réessayer
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* Bandeau d'autorité & non-additivité A/B/C */}
      <div className="bg-white dark:bg-slate-900 border border-indigo-500/30 rounded-xl p-3.5 shadow-sm flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert size={15} className="text-indigo-500 shrink-0" />
            <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
              Ticket Intelligence — Voies A / B / C &amp; Découvertes
            </span>
            <Badge variant="default">B/C: LOCAL_PROPOSALS_ONLY</Badge>
            <Badge variant="default">decision_authority: NONE</Badge>
            {ticketsState?.integrity && (
              <Badge variant={ticketsState.integrity.status === 'VERIFIED' ? 'success' : 'warning'}>
                SHA-256: {ticketsState.integrity.status}
              </Badge>
            )}
          </div>
          {onNavigateToCoreTickets && (
            <button
              type="button"
              onClick={onNavigateToCoreTickets}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px]"
            >
              <span>Ouvrir Baseline A (Master Hub)</span>
              <ExternalLink size={12} />
            </button>
          )}
        </div>
        <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          <strong>Séparation stricte :</strong> la Baseline A est la référence opérationnelle publiée dans le Master Hub (non dupliquée ici). Les propositions B/C ne sont <strong>pas</strong> des tickets opérationnels natifs et ne sont jamais automatiquement exécutables. <strong>Ne jamais additionner naïvement</strong> les effectifs A et B/C lorsque des compositions partagent le même <code>ticket_id</code>.
        </div>
      </div>

      {/* Sous-onglets internes */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'abc', label: `Voies A/B/C & Historiques (${bcTickets.length} B/C)` },
          {
            id: 'discoveries',
            label: `Découvertes C (${discoveriesDoc?.counts?.selected ?? 0} sel. / ${discoveriesDoc?.counts?.qualified ?? 0} qual. / ${discoveriesDoc?.counts?.refused ?? 0} ref.)`
          },
          { id: 'catalogue_b', label: 'Catalogue B (HUB + Expert)' },
          { id: 'catalogue_c', label: 'Catalogue C (Opt-in complet)' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleSelectSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border shrink-0 transition-colors ${
              subTab === t.id
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SOUS-ONGLET 1 : BASELINE A + B/C DÉDUPLIQUÉS + BUILDS + HISTORIQUES */}
      {subTab === 'abc' && (
        <div className="flex flex-col gap-3.5">
          {/* Baseline A — 4 indicateurs strictement séparés (Amendement C) */}
          <section className="bg-white dark:bg-slate-900 border border-emerald-500/30 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">BASELINE A · RÉFÉRENCE OPÉRATIONNELLE</Badge>
                <span className="text-[11px] text-slate-500">
                  Tickets natifs consultables dans Master Hub (non dupliqués ici)
                </span>
              </div>
              {baselineA.byGeneration.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowBaselineGen((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {showBaselineGen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  <span>Détail par génération ({baselineA.totalGenerations})</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <div className="text-[10px] font-bold uppercase text-slate-500">Effectif opérationnel vérifié</div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  {baselineA.operationalVerifiedTicketCount ?? 'null'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <div className="text-[10px] font-bold uppercase text-slate-500">Cohérence SHA-256 archives</div>
                <div className="mt-1">
                  <Badge variant={baselineA.archiveSha256Consistent === true ? 'success' : baselineA.archiveSha256Consistent === false ? 'danger' : 'default'}>
                    {formatBoolTrivalent(baselineA.archiveSha256Consistent)}
                  </Badge>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <div className="text-[10px] font-bold uppercase text-slate-500">Cohérence inter-générations</div>
                <div className="mt-1">
                  <Badge variant={baselineA.consistentAcrossGenerations === true ? 'success' : baselineA.consistentAcrossGenerations === false ? 'warning' : 'default'}>
                    {formatBoolTrivalent(baselineA.consistentAcrossGenerations)}
                  </Badge>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <div className="text-[10px] font-bold uppercase text-slate-500">Générations catalogue vérifié</div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  {baselineA.catalogueVerifiedGenerationCount ?? '—'} / {baselineA.totalGenerations}
                </div>
              </div>
            </div>

            {baselineA.consistentAcrossGenerations === false && (
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200">
                <strong>consistent_across_generations = false :</strong> toutes les générations ne disposent pas d&apos;une vérification identique des identifiants catalogue (<code>catalogue_verified_generation_count = {baselineA.catalogueVerifiedGenerationCount}</code> sur {baselineA.totalGenerations}), bien que <code>archive_sha256_consistent = {String(baselineA.archiveSha256Consistent)}</code>.
              </div>
            )}

            {showBaselineGen && (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left border-collapse text-[11px] font-mono">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-500">
                      <th className="py-1.5 px-2.5">Génération</th>
                      <th className="py-1.5 px-2.5">Cutoff UTC</th>
                      <th className="py-1.5 px-2.5">Statut</th>
                      <th className="py-1.5 px-2.5">catalogue_ids_verified</th>
                      <th className="py-1.5 px-2.5">Archives (op / prof / shad / leg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {baselineA.byGeneration.map((g) => (
                      <tr key={g.generationId}>
                        <td className="py-1.5 px-2.5" title={g.generationId}>{shortHash(g.generationId, 12)}</td>
                        <td className="py-1.5 px-2.5">{g.cutoffUtc || '—'}</td>
                        <td className="py-1.5 px-2.5">{g.status || '—'}</td>
                        <td className="py-1.5 px-2.5">
                          <Badge variant={g.catalogueIdsVerified === true ? 'success' : 'warning'}>
                            {formatBoolTrivalent(g.catalogueIdsVerified)}
                          </Badge>
                        </td>
                        <td className="py-1.5 px-2.5">
                          {g.archives?.operational?.verified_ticket_count ?? '—'} /{' '}
                          {g.archives?.profiles?.verified_ticket_count ?? '—'} /{' '}
                          {g.archives?.shadow?.verified_ticket_count ?? '—'} /{' '}
                          {g.archives?.legacy?.verified_ticket_count ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Propositions B/C dédupliquées par ticket_id */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Layers size={14} className="text-indigo-500" />
                <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
                  Propositions B / C dédupliquées par ticket_id ({bcTickets.length})
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                LOCAL_PROPOSALS_ONLY · Non automatiquement exécutables
              </span>
            </div>

            {bcTickets.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500">
                Aucune proposition B/C dans ce snapshot consolidé.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {bcTickets.map((bt) => {
                  const proofsOpen = Boolean(expandedProofs[bt.ticketId]);
                  return (
                    <div
                      key={bt.ticketId}
                      className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex flex-col gap-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-extrabold text-slate-900 dark:text-white break-all">
                              {bt.ticketId}
                            </span>
                            <Badge variant="info">{bt.product || 'TICKET'}</Badge>
                            {bt.profile && <Badge variant="default">{bt.profile}</Badge>}
                            <Badge variant="warning">LOCAL_PROPOSALS_ONLY</Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                            <span className="text-slate-500">Voies B/C:</span>
                            {bt.lanes.map((l) => (
                              <span
                                key={l}
                                className="px-1.5 py-0.2 rounded bg-indigo-500/15 border border-indigo-500/35 text-indigo-700 dark:text-indigo-300 font-bold uppercase"
                              >
                                {l}
                              </span>
                            ))}
                            {bt.sharedWithBaselineA && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-bold">
                                Partagé avec Baseline A ({bt.portfolioLanes.join('+')})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="font-mono text-[10.5px] text-slate-500 text-right">
                          <div>Générations: {bt.sourceGenerations.map((g) => shortHash(g, 8)).join(', ')}</div>
                          <div>Vagues: {bt.sourceWaves.map((w) => shortHash(w, 8)).join(', ')}</div>
                        </div>
                      </div>

                      {/* Double temporalité obligatoire (Amendement B) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] font-mono">
                        <div>
                          <div className="text-[10px] font-sans font-bold uppercase text-slate-400">
                            Éligibilité au cutoff de génération (consolidé)
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <Badge variant={bt.temporality.eligibleAtGenerationCutoff === true ? 'success' : 'warning'}>
                              eligible_at_generation_cutoff: {String(bt.temporality.eligibleAtGenerationCutoff)}
                            </Badge>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            cutoff(s): {bt.temporality.generationCutoffUtcs.join(', ') || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans font-bold uppercase text-slate-400">
                            Éligibilité à la consultation du snapshot (≠ disponibilité courante)
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <Badge variant={bt.temporality.eligibleAtConsultation === true ? 'info' : 'default'}>
                              eligible_at_consultation: {String(bt.temporality.eligibleAtConsultation)}
                            </Badge>
                            {bt.temporality.consultationEligibilityReason && (
                              <span className="text-[10px] text-slate-600 dark:text-slate-300">
                                ({bt.temporality.consultationEligibilityReason})
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            consultation_utc: {bt.temporality.consultationUtc || '—'}
                          </div>
                        </div>
                      </div>

                      {/* Appartenances détaillées par membership (Amendement B) */}
                      {bt.temporality.perMembership.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Memberships ({bt.temporality.perMembership.length}) — éligibilité par génération/voie
                          </div>
                          <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                            {bt.temporality.perMembership.map((m, idx) => (
                              <span
                                key={`${m.generationId}-${m.lane}-${idx}`}
                                className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                              >
                                lane:<strong>{m.lane}</strong> · gen:{shortHash(m.generationId, 8)} · cutoff_elig:
                                <strong>{String(m.eligibleAtGenerationCutoff)}</strong> ({m.cutoffUtc || '—'})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Jambes natives TicketV2 */}
                      <div className="flex flex-col gap-1.5">
                        {bt.legs.map((leg, idx) => {
                          const prob = formatNativeProbability(leg.model_probability);
                          return (
                            <div
                              key={`${bt.ticketId}-leg-${idx}`}
                              className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {leg.match_id} · {formatReadableMarketLabel(leg.market)} ({leg.side} {leg.direction} {leg.line ?? ''})
                                </div>
                                <div className="font-mono text-[10px] text-slate-500 break-all">
                                  bet_id: {leg.bet_id || '—'} · kickoff_utc: {leg.kickoff_utc || '—'}
                                </div>
                              </div>
                              <div className="font-mono text-[11px] text-right shrink-0">
                                <div>Prob. native: <strong>{prob.percentText}</strong></div>
                                <div className="text-[10px] text-slate-500">
                                  Cote réf.: {formatOddsNullable(leg.reference_odds)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Preuves d'admission & evidence_bet_ids */}
                      <div className="pt-1 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-slate-500 break-all">
                            evidence_bet_ids ({bt.evidenceBetIds.length}): {bt.evidenceBetIds.join(', ') || 'Aucun'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedProofs((prev) => ({ ...prev, [bt.ticketId]: !prev[bt.ticketId] }))
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                          >
                            {proofsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                            <span>Preuves d&apos;admission ({bt.admissionProofs.length})</span>
                          </button>
                        </div>

                        {proofsOpen && bt.admissionProofs.length > 0 && (
                          <div className="flex flex-col gap-2">
                            {bt.admissionProofs.map((proof, pIdx) => (
                              <div
                                key={`${bt.ticketId}-proof-${pIdx}`}
                                className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-500/25 flex flex-col gap-1.5 text-[11px]"
                              >
                                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                  <Badge variant="info">lane: {proof.lane}</Badge>
                                  <span>{proof.event_id}</span>
                                  <span>admission: <strong>{proof.admission}</strong></span>
                                  <span>outside_hub: <strong>{String(proof.outside_verified_hub_pool)}</strong></span>
                                  <span>review: {proof.review_status}</span>
                                </div>
                                {proof.discovery_admission && (
                                  <div className="font-mono text-[10px] text-sky-800 dark:text-sky-300">
                                    discovery_admission: <strong>{proof.discovery_admission.decision}</strong>
                                    {proof.discovery_admission.policy ? ` (${proof.discovery_admission.policy})` : ''}
                                  </div>
                                )}
                                {proof.judgment?.verdict && (
                                  <div className="text-slate-700 dark:text-slate-300">
                                    <strong>Jugement ({proof.judgment.support}) :</strong> {proof.judgment.verdict}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Builds summary repliable */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 shadow-sm">
            <button
              type="button"
              onClick={() => setShowBuilds((prev) => !prev)}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              {showBuilds ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>Synthèse des builds B/C &amp; abstentions ({buildsSummary.length})</span>
            </button>
            {showBuilds && (
              <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10.5px]">
                {buildsSummary.map((b, idx) => (
                  <div
                    key={`${b.generation_id}-${b.lane}-${idx}`}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong>lane {String(b.lane).toUpperCase()} · gen {shortHash(b.generation_id, 10)}</strong>
                      <span>{b.build_count} build(s)</span>
                    </div>
                    <div className="text-slate-500">
                      {Object.entries(b.status_counts || {})
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' · ') || 'Aucun statut'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tickets historiques — strictement non exécutables */}
          <section className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-3.5 shadow-sm flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock size={14} className="text-slate-500" />
                <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-slate-800 dark:text-slate-200">
                  Tickets Historiques ({historicalSingles.length})
                </h3>
                <Badge variant="default">HISTORICAL_SINGLE</Badge>
                <Badge variant="danger">currently_executable = false</Badge>
              </div>
              <span className="text-[10.5px] font-mono text-slate-500">NON EXÉCUTABLES (kickoff ≤ cutoff)</span>
            </div>

            {historicalSingles.length === 0 ? (
              <div className="text-[11px] text-slate-500">
                Aucun ticket historique (<code>historical_singles: []</code>) dans ce snapshot consolidé.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {historicalSingles.map((hs) => (
                  <div
                    key={hs.ticketId}
                    className="p-2.5 rounded-lg bg-slate-100/80 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <strong>{hs.ticketId}</strong>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="default">{hs.status}</Badge>
                        <Badge variant="danger">currently_executable: {String(hs.currentlyExecutable)}</Badge>
                        <Badge variant="default">lanes: {hs.lanes.join(', ')}</Badge>
                      </div>
                    </div>
                    {hs.legs.map((leg, idx) => (
                      <div key={idx} className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        {leg.match_id} · {leg.market} ({leg.side} {leg.direction} {leg.line ?? ''}) · kickoff: {leg.kickoff_utc || '—'}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SOUS-ONGLET 2 : DÉCOUVERTES C */}
      {subTab === 'discoveries' && (
        <div className="flex flex-col gap-3.5">
          {discoveriesState?.loading && !discoveriesDoc ? (
            <div className="p-8 text-center text-slate-500 font-mono">Chargement discoveries.json...</div>
          ) : discoveriesState?.error ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
              <span>{discoveriesState.error}</span>
              {onRetryDiscoveries && (
                <button type="button" onClick={onRetryDiscoveries} className="px-3 py-1 rounded bg-rose-600 text-white font-semibold">
                  Réessayer
                </button>
              )}
            </div>
          ) : discoveriesDoc ? (
            <>
              {/* KPI Découvertes */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-sky-500/5 border border-sky-500/30">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-sky-700 dark:text-sky-300">
                    <span>SELECTED</span>
                    <CheckCircle2 size={14} />
                  </div>
                  <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                    {discoveriesDoc.counts?.selected ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/30">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                    <span>QUALIFIED (Abstention)</span>
                    <AlertTriangle size={14} />
                  </div>
                  <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                    {discoveriesDoc.counts?.qualified ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/30">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">
                    <span>REFUSED</span>
                    <XCircle size={14} />
                  </div>
                  <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                    {discoveriesDoc.counts?.refused ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                    <span>Scellés non composés</span>
                    <Clock size={14} />
                  </div>
                  <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                    {discoveriesDoc.counts?.sealed_not_composed_matches ?? 0}
                  </div>
                </div>
              </div>

              {/* SELECTED */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
                <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-sky-700 dark:text-sky-300">
                  Découvertes C Sélectionnées — SELECTED ({discoveriesDoc.selected.length})
                </h3>
                {discoveriesDoc.selected.length === 0 ? (
                  <div className="text-slate-500">Aucune découverte C sélectionnée.</div>
                ) : (
                  discoveriesDoc.selected.map((item, idx) => {
                    const ev = item.event || {};
                    const prob = formatNativeProbability(ev.probability);
                    const tier = item.judgment?.support ? getTierBadgeMeta(item.judgment.support) : null;
                    return (
                      <div key={`sel-${idx}`} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-sky-500/25 flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {ev.match_id} · {formatReadableMarketLabel(ev.market)} ({ev.side} {ev.direction} {ev.line ?? ''})
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="info">{item.discovery_admission?.decision || 'SELECTED'}</Badge>
                            {tier && (
                              <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${tier.className}`}>
                                {item.judgment.support}
                              </span>
                            )}
                            <span className="font-mono font-bold">{prob.percentText}</span>
                          </div>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 break-all">
                          bet_id: {item.bet_id || '—'} · stage: {ev.probabilistic_stage} · policy: {item.discovery_admission?.policy || '—'}
                        </div>
                        {item.judgment?.verdict && (
                          <p className="text-slate-700 dark:text-slate-300">{item.judgment.verdict}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </section>

              {/* QUALIFIED — ABSTENTION */}
              <section className="bg-white dark:bg-slate-900 border border-amber-500/35 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-amber-700 dark:text-amber-300">
                    Découvertes Qualifiées (Abstentions) — QUALIFIED ({discoveriesDoc.qualified.length})
                  </h3>
                  <Badge variant="warning">QUALIFIED ≠ SÉLECTION EXÉCUTABLE</Badge>
                </div>
                <div className="text-[11px] text-amber-900 dark:text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2">
                  Une admission <code>QUALIFIED</code> a passé les contrôles Risk/Series mais n&apos;est <strong>pas sélectionnée</strong> (abstention explicite, ex. plusieurs candidats qualifiés dans la même famille).
                </div>
                {discoveriesDoc.qualified.length === 0 ? (
                  <div className="text-slate-500">Aucune découverte qualifiée en abstention.</div>
                ) : (
                  discoveriesDoc.qualified.map((item, idx) => {
                    const ev = item.event || {};
                    const prob = formatNativeProbability(ev.probability);
                    return (
                      <div key={`qual-${idx}`} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-amber-500/25 flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {ev.match_id} · {formatReadableMarketLabel(ev.market)} ({ev.side} {ev.direction} {ev.line ?? ''})
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="warning">QUALIFIED · ABSTENTION</Badge>
                            <span className="font-mono font-bold">{prob.percentText}</span>
                          </div>
                        </div>
                        <div className="font-mono text-[10px] text-amber-800 dark:text-amber-300">
                          Motifs: {(item.discovery_admission?.reasons || []).join(', ') || '—'}
                        </div>
                        {item.judgment?.verdict && (
                          <p className="text-slate-700 dark:text-slate-300">{item.judgment.verdict}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </section>

              {/* REFUSED */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-rose-700 dark:text-rose-300">
                    Découvertes Refusées — REFUSED ({discoveriesDoc.refused_references.length})
                  </h3>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setRefusedReasonFilter('ALL')}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                        refusedReasonFilter === 'ALL'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Tous ({discoveriesDoc.refused_references.length})
                    </button>
                    {Object.entries(discoveriesDoc.refused_reason_counts || {}).map(([reason, count]) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setRefusedReasonFilter(reason)}
                        className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                          refusedReasonFilter === reason
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {reason} ({count})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  {filteredRefused.map((ref, idx) => (
                    <div
                      key={`ref-${ref.match_id}-${ref.event_id}-${idx}`}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col gap-1 font-mono text-[10.5px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-slate-900 dark:text-slate-100">
                          {ref.match_id} · {ref.market} ({ref.side} {ref.direction} {ref.line ?? ''})
                        </strong>
                        <span className="text-slate-500">{ref.event_id} · gen:{shortHash(ref.generation_id, 8)}</span>
                      </div>
                      <div className="text-rose-700 dark:text-rose-300">
                        Motifs: {(ref.reasons || []).join(', ') || '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Matchs scellés non composés */}
              {discoveriesDoc.sealed_not_composed_matches?.length > 0 && (
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-1.5">
                  <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-slate-700 dark:text-slate-300">
                    Matchs scellés en attente de composition ({discoveriesDoc.sealed_not_composed_matches.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                    {discoveriesDoc.sealed_not_composed_matches.map((m) => (
                      <span
                        key={m.match_id}
                        className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300"
                      >
                        {m.match_id} ({m.judgments_count ?? '—'} jugements)
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* SOUS-ONGLET 3 : CATALOGUE B (À LA DEMANDE) */}
      {subTab === 'catalogue_b' && (
        <CatalogueExplorerPanel
          lane="b"
          catalogueState={catalogueBState}
          onRequestLoad={onLoadCatalogueB}
        />
      )}

      {/* SOUS-ONGLET 4 : CATALOGUE C (OPT-IN MANUEL EXPLICITE) */}
      {subTab === 'catalogue_c' && (
        <CatalogueExplorerPanel
          lane="c"
          catalogueState={catalogueCState}
          onRequestLoad={onLoadCatalogueC}
          requireExplicitOptIn
        />
      )}
    </div>
  );
}

export default TicketIntelligenceView;
