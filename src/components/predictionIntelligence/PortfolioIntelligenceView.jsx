import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Layers,
  GitBranch
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { buildPortfolioViewModel } from '../../utils/predictionIntelligenceExpertModels';

function shortHash(value, len = 12) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

function formatTrivalentIntegrity(value) {
  if (value === true) return { label: 'true (Vérifiée)', variant: 'success' };
  if (value === false) return { label: 'false (Invalide)', variant: 'danger' };
  return { label: 'null (Non évaluée)', variant: 'default' };
}

function formatSharePct(share) {
  if (typeof share !== 'number' || !Number.isFinite(share)) return '—';
  return `${(share * 100).toFixed(1)}%`;
}

export function PortfolioIntelligenceView({
  portfolioState,
  onRetryPortfolio
}) {
  const [expandedDist, setExpandedDist] = useState({});

  const model = useMemo(
    () => buildPortfolioViewModel(portfolioState?.data || null),
    [portfolioState]
  );

  if (portfolioState?.loading && !portfolioState?.data) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">Chargement portfolio.json...</span>
      </div>
    );
  }

  if (portfolioState?.error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-bold uppercase tracking-wider">Erreur de chargement portfolio.json</div>
          <div className="mt-0.5">{portfolioState.error}</div>
        </div>
        {onRetryPortfolio && (
          <button
            type="button"
            onClick={onRetryPortfolio}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0"
          >
            Réessayer
          </button>
        )}
      </div>
    );
  }

  if (!model.available) return null;

  const cw = model.crossWave;

  return (
    <div className="flex flex-col gap-3.5 text-xs">
      {/* Bandeau consultatif permanent & statut inter-vagues */}
      <div className="bg-white dark:bg-slate-900 border border-amber-500/35 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert size={15} className="text-amber-500 shrink-0" />
            <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
              Portfolio Intelligence — Évaluations Consultatives Locales
            </span>
            <Badge variant="default">decision_authority: {model.decisionAuthority}</Badge>
            <Badge variant="warning">cross_wave: {cw?.status || 'NOT_CHAINED'}</Badge>
            {portfolioState?.integrity && (
              <Badge variant={portfolioState.integrity.status === 'VERIFIED' ? 'success' : 'warning'}>
                SHA-256: {portfolioState.integrity.status}
              </Badge>
            )}
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-950 dark:text-amber-200 flex flex-col gap-1 text-[11px] leading-relaxed">
          <div>
            <strong>Politique de risque &amp; portée consultative :</strong> la présence d&apos;une évaluation portefeuille ne signifie <strong>jamais</strong> que la politique de risque est configurée ou validée (<code>UNCONFIGURED</code> indique l&apos;absence de seuils de décision actifs).
          </div>
          <div className="font-mono text-[10.5px]">
            cross_wave_portfolio.status = <strong>{cw?.status}</strong> · reason ={' '}
            <strong>{cw?.reason || '—'}</strong> · previous_generations_linked ={' '}
            <strong>{String(cw?.previousGenerationsLinked)}</strong> · composed_generation_count ={' '}
            <strong>{cw?.composedGenerationCount ?? 0}</strong>
          </div>
          <div>
            Aucune évaluation portefeuille globale inter-vagues n&apos;est produite : les évaluations ci-dessous sont strictement locales à chaque génération et ne doivent pas être agrégées côté client.
          </div>
        </div>
      </div>

      {/* Liste des évaluations par génération */}
      {model.generations.length === 0 ? (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 text-center">
          Aucune génération composée disponible dans <code>portfolio.json</code> ({cw?.reason || 'NO_COMPOSED_GENERATIONS'}).
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {model.generations.map((gen) => {
            const integMeta = formatTrivalentIntegrity(gen.isValidIntegrity);
            const distOpen = Boolean(expandedDist[gen.generationId]);
            return (
              <section
                key={gen.generationId}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3"
              >
                {/* En-tête génération */}
                <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Layers size={14} className="text-indigo-500 shrink-0" />
                      <span className="font-mono font-extrabold text-slate-900 dark:text-white" title={gen.generationId}>
                        generation: {shortHash(gen.generationId, 16)}
                      </span>
                      <Badge variant={gen.policyVerdict === 'UNCONFIGURED' ? 'warning' : 'default'}>
                        policy_verdict: {gen.policyVerdict || 'UNKNOWN'}
                      </Badge>
                      {gen.reason && <Badge variant="default">{gen.reason}</Badge>}
                      <Badge variant={integMeta.variant}>integrity: {integMeta.label}</Badge>
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span title={gen.waveId || ''}>wave: {shortHash(gen.waveId, 12)}</span>
                      <span>cutoff_utc: {gen.cutoffUtc || '—'}</span>
                      <span>authority: {gen.decisionAuthority}</span>
                      <span className="inline-flex items-center gap-1">
                        <GitBranch size={10} />
                        previous_generations: {gen.previousGenerations.length > 0 ? gen.previousGenerations.join(', ') : '[]'}
                      </span>
                    </div>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400" title={gen.sourcePortfolioSha256 || ''}>
                    sha256: {shortHash(gen.sourcePortfolioSha256, 12)}
                  </div>
                </div>

                {/* Métriques natives (zéro recalcul) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono">
                  {[
                    { label: 'Tickets uniques', val: gen.metrics.portfolioTicketCount ?? gen.ticketIdsCount },
                    { label: 'Memberships totaux', val: gen.totalTicketMembershipsCount ?? '—' },
                    { label: 'Instances jambes', val: gen.metrics.portfolioLegInstanceCount ?? '—' },
                    { label: 'Bet_IDs uniques', val: gen.metrics.uniqueBetIdCount ?? '—' },
                    { label: 'Matchs uniques', val: gen.metrics.uniqueMatchIdCount ?? '—' },
                    { label: 'Paires chevauchement', val: gen.metrics.ticketOverlapPairsCount ?? '—' }
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
                    >
                      <div className="text-[9.5px] font-sans font-bold uppercase text-slate-500">{m.label}</div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {typeof m.val === 'number' ? m.val.toLocaleString('fr-FR') : m.val}
                      </div>
                    </div>
                  ))}
                </div>

                {gen.metrics.sharedMatchPairsCount !== null && (
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                    Dépendances matchs partagés (<code>shared_match_pairs_count</code>) :{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {gen.metrics.sharedMatchPairsCount.toLocaleString('fr-FR')}
                    </strong>{' '}
                    · Chevauchements tickets (<code>ticket_overlap_pairs_count</code>) :{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {(gen.metrics.ticketOverlapPairsCount ?? 0).toLocaleString('fr-FR')}
                    </strong>
                  </div>
                )}

                {/* Expositions imbriquées */}
                <div className="flex flex-col gap-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Expositions imbriquées — nested_count_exposures ({gen.nestedCountExposures.length})
                  </div>
                  {gen.nestedCountExposures.length === 0 ? (
                    <div className="text-[11px] text-slate-500">Aucune exposition imbriquée signalée sur cette génération.</div>
                  ) : (
                    gen.nestedCountExposures.map((exp, idx) => (
                      <div
                        key={`nest-${idx}`}
                        className="p-2.5 rounded-lg bg-amber-500/8 border border-amber-500/30 flex flex-col gap-1 font-mono text-[10.5px]"
                      >
                        <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                          <AlertTriangle size={12} className="text-amber-500 shrink-0" />
                          <span>
                            {exp.match_id} · {exp.market} ({exp.side} {exp.direction})
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-700 dark:text-slate-300">
                          {Object.entries(exp.lines || {}).map(([betId, line]) => (
                            <span
                              key={betId}
                              className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-amber-500/25 break-all"
                            >
                              ligne <strong>{line}</strong> ← {betId}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Compositions partagées B/C */}
                <div className="flex flex-col gap-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Compositions partagées B / C — bc_ticket_memberships ({gen.bcTicketMemberships.length})
                  </div>
                  {gen.bcTicketMemberships.length === 0 ? (
                    <div className="text-[11px] text-slate-500">Aucune composition B/C dans ce portefeuille local.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                      {gen.bcTicketMemberships.map((m) => (
                        <span
                          key={m.ticketId}
                          className="px-2.5 py-1 rounded-lg bg-indigo-500/8 border border-indigo-500/25 text-slate-800 dark:text-slate-200"
                        >
                          <strong>{m.ticketId}</strong> → voies: [{m.lanes.join(', ')}]
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Répartitions natives de concentration (dépliable) */}
                {(gen.familyDistribution.length > 0 || gen.leagueDistribution.length > 0) && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDist((prev) => ({ ...prev, [gen.generationId]: !prev[gen.generationId] }))
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {distOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <span>
                        Concentrations natives ({gen.familyDistribution.length} familles · {gen.leagueDistribution.length} ligues · {gen.topReusedMatches.length} matchs)
                      </span>
                    </button>

                    {distOpen && (
                      <div className="mt-2.5 grid grid-cols-1 lg:grid-cols-3 gap-3 text-[11px]">
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Par famille de marché</div>
                          {gen.familyDistribution.map((f) => (
                            <div key={f.family} className="flex items-center justify-between gap-2 font-mono">
                              <span className="truncate">{f.family}</span>
                              <span>
                                <strong>{f.count}</strong> ({formatSharePct(f.share)})
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Par ligue</div>
                          {gen.leagueDistribution.map((l) => (
                            <div key={l.league} className="flex items-center justify-between gap-2 font-mono">
                              <span className="truncate">{l.league}</span>
                              <span>
                                <strong>{l.count}</strong> ({formatSharePct(l.share)})
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Top matchs réutilisés</div>
                          {gen.topReusedMatches.slice(0, 15).map((m) => (
                            <div key={m.matchId} className="flex items-center justify-between gap-2 font-mono text-[10px]">
                              <span className="truncate" title={m.matchId}>{m.matchId}</span>
                              <strong className="shrink-0">{m.count}×</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PortfolioIntelligenceView;
