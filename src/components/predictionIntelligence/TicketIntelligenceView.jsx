import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Lock,
  ShieldAlert,
  XCircle
} from 'lucide-react';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { formatEnumLabel } from '../../utils/predictionIntelligenceLoader';
import {
  formatDiscoveryReasonLabel,
  formatPlainProbabilityPercent,
  formatReadableMarketLabel,
  formatUtcShortDateTime,
  mapTierToAnalyticalTone
} from '../../utils/predictionIntelligencePresentation';
import {
  buildBaselineAViewModel,
  buildBcTicketViewModel,
  buildHistoricalSingleViewModel,
  normalizeTicketV2Leg,
  resolveCanonicalMatchIdentity
} from '../../utils/predictionIntelligenceExpertModels';
import { CatalogueExplorerPanel } from './CatalogueExplorerPanel';
import {
  PiAnalyticalBadge,
  PiDisclosureButton,
  PiExternalButton,
  PiFilterChip,
  PiLocalProposalBadge,
  PiMatchupLogos,
  PiNativeProbability,
  PiOperationalBadge,
  PiResolvedMatchIdentity,
  PiSecondaryButton,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

function shortHash(value, len = 10) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

function formatBoolTrivalent(value) {
  if (value === true) return 'TRUE (OUI)';
  if (value === false) return 'FALSE (NON)';
  return 'NULL (Non évalué)';
}

function formatOddsExact(odds) {
  if (odds === undefined) return 'Absente';
  if (odds === null) return 'Non fournie (null)';
  return typeof odds === 'number' && Number.isFinite(odds) ? odds.toFixed(2) : String(odds);
}

function formatLegProbabilityDisplay(normLeg) {
  if (normLeg.probabilityUnit === 'RATIO_0_1') {
    return {
      text: formatPlainProbabilityPercent(normLeg.probability),
      rawTitle: String(normLeg.probability)
    };
  }
  if (normLeg.probabilityUnit === 'OUT_OF_UNIT_RANGE') {
    return {
      text: String(normLeg.probability),
      rawTitle: `Valeur brute hors [0, 1] : ${normLeg.probability}`
    };
  }
  if (normLeg.probabilityUnit === 'NULL') {
    return { text: 'null', rawTitle: 'Probabilité native null' };
  }
  return { text: 'N/A', rawTitle: 'Probabilité absente' };
}

function ResolvedMatchHeadline({ matchRegistry, matchId, fallbackLeague = null }) {
  const identity = resolveCanonicalMatchIdentity(matchRegistry, matchId, fallbackLeague);
  const leagueLabel = identity.league ? getLeagueDisplayName(identity.league) : null;
  return (
    <PiResolvedMatchIdentity
      identity={identity}
      rawMatchId={matchId}
      leagueLabel={leagueLabel}
      size="xs"
      compact
      titleClassName="font-bold"
    />
  );
}

function TicketV2LegRow({ leg, matchRegistry }) {
  const norm = normalizeTicketV2Leg(leg, matchRegistry);
  const probDisp = formatLegProbabilityDisplay(norm);
  const kickoffText = formatUtcShortDateTime(norm.kickoffUtc);
  const leagueName = norm.league ? getLeagueDisplayName(norm.league) : null;

  return (
    <div className="py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
      <div className="min-w-0 flex-1 flex flex-col gap-1">
        {/* Match + Ligue + Horaire */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <PiMatchupLogos
            homeTeam={norm.homeTeam}
            awayTeam={norm.awayTeam}
            league={norm.league}
            size="xs"
          />
          <span className="font-bold text-[var(--pi-text-primary)]">
            {norm.matchup || (
              <span className="font-mono text-[11px] break-all">
                {norm.matchId || 'Match non renseigné'}
              </span>
            )}
          </span>
          {leagueName && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--pi-text-muted)]">
              <LeagueLogo league={norm.league} size="xs" />
              <span>{leagueName}</span>
            </span>
          )}
          {kickoffText && (
            <span className="font-mono tabular-nums text-[10.5px] text-[var(--pi-text-muted)]">
              · {kickoffText}
            </span>
          )}
        </div>

        {/* Marché + Sélection structurée + Équipe */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          {norm.isIncomplete ? (
            <span className="text-[var(--pi-text-muted)] italic">Marché non renseigné</span>
          ) : (
            <>
              {norm.marketLabel && (
                <span className="font-semibold text-[var(--pi-text-secondary)]">
                  {norm.marketLabel}
                </span>
              )}
              {norm.selectionSummary && (
                <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[11px] font-bold text-[var(--pi-text-primary)]">
                  {norm.selectionSummary}
                </span>
              )}
              {norm.team && (
                <span className="text-[11px] text-[var(--pi-text-muted)]">({norm.team})</span>
              )}
            </>
          )}
          {norm.validationOnly === true && (
            <PiWarningBadge>validation_only</PiWarningBadge>
          )}
          {norm.superSignal === true && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border border-[var(--pi-border-strong)] bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)]">
              SUPER_SIGNAL
            </span>
          )}
          {norm.streakStatus && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)]">
              {norm.streakStatus}
            </span>
          )}
        </div>
      </div>

      {/* Probabilité native neutre & Cote de référence */}
      <div className="flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-start gap-2 sm:gap-0.5 shrink-0 border-t sm:border-t-0 border-[var(--pi-border-subtle)] pt-1.5 sm:pt-0">
        <div className="flex sm:flex-col items-baseline sm:items-end gap-1.5 sm:gap-0">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
            Prob. native
          </span>
          <PiNativeProbability
            valueText={probDisp.text}
            rawTitle={probDisp.rawTitle}
            className="text-sm"
          />
        </div>
        <div className="font-mono tabular-nums text-[10.5px] text-[var(--pi-text-muted)]">
          Cote réf. : <span className="text-[var(--pi-text-secondary)]">{formatOddsExact(norm.referenceOdds)}</span>
        </div>
      </div>
    </div>
  );
}

export function TicketIntelligenceView({
  ticketsState,
  discoveriesState,
  portfolioState,
  catalogueBState,
  catalogueCState,
  matchRegistry = null,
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
  const [expandedTech, setExpandedTech] = useState({});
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

  const subTabListRef = useRef(null);

  // Maintient automatiquement visible le sous-onglet actif sur Mobile (défilement horizontal maîtrisé)
  useEffect(() => {
    const activeBtn = subTabListRef.current?.querySelector('[data-active="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [subTab]);

  const handleSelectSubTab = (tabId) => {
    setSubTab(tabId);
    if (tabId === 'catalogue_b' && !catalogueBState?.data && !catalogueBState?.loading) {
      onLoadCatalogueB?.();
    }
  };

  if (ticketsState?.loading && !ticketsDoc) {
    return (
      <div className="pi-panel flex flex-col items-center justify-center py-14 gap-3 text-[var(--pi-text-muted)]">
        <div className="w-5 h-5 border-2 border-[var(--pi-tab-active)] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">Chargement tickets.json &amp; discoveries.json...</span>
      </div>
    );
  }

  if (ticketsState?.error) {
    return (
      <div className="pi-panel p-4 border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-bold uppercase tracking-wider">Erreur de chargement tickets.json</div>
          <div className="mt-0.5">{ticketsState.error}</div>
        </div>
        {onRetryTickets && (
          <PiSecondaryButton onClick={onRetryTickets} className="shrink-0 self-start sm:self-auto">
            Réessayer
          </PiSecondaryButton>
        )}
      </div>
    );
  }

  const discCounts = discoveriesDoc?.counts || {};

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* Barre de navigation interne + rappel compact de séparation A ≠ B/C */}
      <div className="pi-panel p-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2 min-w-0">
        <div ref={subTabListRef} className="pi-tab-list pi-subtab-list min-w-0" role="tablist" aria-label="Sous-vues Tickets et Catalogues">
          <PiTabButton
            active={subTab === 'abc'}
            onClick={() => handleSelectSubTab('abc')}
            count={`${bcTickets.length} B/C`}
            alwaysShowCount
            shortLabel="Voies A/B/C"
          >
            Voies A/B/C &amp; Historiques
          </PiTabButton>
          <PiTabButton
            active={subTab === 'discoveries'}
            onClick={() => handleSelectSubTab('discoveries')}
            count={`${discCounts.selected ?? 0}/${discCounts.qualified ?? 0}/${discCounts.refused ?? 0}`}
            alwaysShowCount
            shortLabel="Découvertes C"
          >
            Découvertes C
          </PiTabButton>
          <PiTabButton
            active={subTab === 'catalogue_b'}
            onClick={() => handleSelectSubTab('catalogue_b')}
            count={catalogueBState?.data?.entries?.length ?? null}
            alwaysShowCount
            shortLabel="Cat. B"
          >
            Catalogue B
          </PiTabButton>
          <PiTabButton
            active={subTab === 'catalogue_c'}
            onClick={() => handleSelectSubTab('catalogue_c')}
            count={catalogueCState?.data?.entries?.length ?? null}
            alwaysShowCount
            shortLabel="Cat. C (Opt-in)"
          >
            Catalogue C (Opt-in)
          </PiTabButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <PiWarningBadge title="La Baseline A est opérationnelle (Master Hub). Les voies B/C sont des propositions locales non exécutables automatiquement. Ne jamais additionner naïvement A et B/C.">
            Séparation stricte A ≠ B/C · Ne jamais additionner
          </PiWarningBadge>
          {ticketsState?.integrity && (
            <PiOperationalBadge tone={ticketsState.integrity.status === 'VERIFIED' ? 'retain' : 'none'}>
              SHA-256 : {ticketsState.integrity.status}
            </PiOperationalBadge>
          )}
        </div>
      </div>

      {/* SOUS-ONGLET 1 : BASELINE A + PROPOSITIONS LOCALES B/C + BUILDS + HISTORIQUES */}
      {subTab === 'abc' && (
        <div className="grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] gap-3 items-start">
          {/* Colonne gauche : BASELINE A — RÉFÉRENCE OPÉRATIONNELLE (distincte de B/C) */}
          <aside className="pi-baseline-surface p-3.5 flex flex-col gap-3 min-w-0">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <PiOperationalBadge tone="retain">
                  BASELINE A · RÉFÉRENCE OPÉRATIONNELLE
                </PiOperationalBadge>
              </div>
              <p className="text-[11px] text-[var(--pi-text-muted)] leading-snug mt-0.5">
                Tickets natifs publiés dans le Master Hub (non dupliqués ici). Autorité opérationnelle distincte des propositions locales B/C.
              </p>
            </div>

            <PiWell className="p-3 text-center flex flex-col items-center gap-0.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Effectif opérationnel vérifié
              </div>
              <div className="font-mono tabular-nums text-2xl font-extrabold text-[var(--pi-text-primary)]">
                {baselineA.operationalVerifiedTicketCount ?? 'null'}
              </div>
            </PiWell>

            {onNavigateToCoreTickets && (
              <PiExternalButton onClick={onNavigateToCoreTickets} className="w-full justify-center">
                Ouvrir Baseline A dans Master Hub
              </PiExternalButton>
            )}

            {/* 4 contrôles d'intégrité strictement séparés (Amendement C) */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Contrôles d&apos;intégrité inter-générations
              </div>

              <div className="pi-well pi-divider-list text-[11px]">
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="text-[var(--pi-text-secondary)]">SHA-256 archives</span>
                  <PiOperationalBadge
                    tone={
                      baselineA.archiveSha256Consistent === true
                        ? 'retain'
                        : baselineA.archiveSha256Consistent === false
                          ? 'refuse'
                          : 'none'
                    }
                  >
                    {formatBoolTrivalent(baselineA.archiveSha256Consistent)}
                  </PiOperationalBadge>
                </div>

                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="text-[var(--pi-text-secondary)]">Cohérence inter-gén.</span>
                  <PiOperationalBadge
                    tone={
                      baselineA.consistentAcrossGenerations === true
                        ? 'retain'
                        : baselineA.consistentAcrossGenerations === false
                          ? 'none'
                          : 'none'
                    }
                  >
                    {formatBoolTrivalent(baselineA.consistentAcrossGenerations)}
                  </PiOperationalBadge>
                </div>

                <div className="px-2.5 py-2 flex items-center justify-between gap-2 font-mono tabular-nums">
                  <span className="font-sans text-[var(--pi-text-secondary)]">Catalogue vérifié</span>
                  <strong className="text-[var(--pi-text-primary)]">
                    {baselineA.catalogueVerifiedGenerationCount ?? '—'} / {baselineA.totalGenerations} gén.
                  </strong>
                </div>
              </div>

              {baselineA.consistentAcrossGenerations === false && (
                <PiWell
                  className="p-2 text-[10.5px] leading-snug"
                  style={{
                    backgroundColor: 'var(--pi-warn-bg)',
                    borderColor: 'var(--pi-warn-bd)',
                    color: 'var(--pi-warn-text)'
                  }}
                >
                  <code>consistent_across_generations = false</code> : seule{' '}
                  <strong>{baselineA.catalogueVerifiedGenerationCount}</strong> / {baselineA.totalGenerations} génération(s) dispose d&apos;identifiants catalogue vérifiés (<code>archive_sha256_consistent = {String(baselineA.archiveSha256Consistent)}</code>).
                </PiWell>
              )}

              {baselineA.byGeneration.length > 0 && (
                <div className="pt-1">
                  <PiDisclosureButton
                    expanded={showBaselineGen}
                    onClick={() => setShowBaselineGen((prev) => !prev)}
                  >
                    Détail par génération ({baselineA.totalGenerations})
                  </PiDisclosureButton>

                  {showBaselineGen && (
                    <div className="mt-2 overflow-x-auto pi-well">
                      <table className="w-full text-left border-collapse text-[10.5px] font-mono">
                        <thead>
                          <tr className="pi-table-head text-[9.5px]">
                            <th className="py-1.5 px-2">Gén.</th>
                            <th className="py-1.5 px-2">Cat. IDs</th>
                            <th className="py-1.5 px-2">op / prof / sh / leg</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                          {baselineA.byGeneration.map((g) => (
                            <tr key={g.generationId}>
                              <td className="py-1.5 px-2" title={`${g.generationId} · ${g.cutoffUtc || ''}`}>
                                <div>{shortHash(g.generationId, 8)}</div>
                                <div className="text-[9.5px] text-[var(--pi-text-muted)]">
                                  {formatUtcShortDateTime(g.cutoffUtc) || g.status || '—'}
                                </div>
                              </td>
                              <td className="py-1.5 px-2">
                                {g.catalogueIdsVerified === true ? 'true' : g.catalogueIdsVerified === false ? 'false' : 'null'}
                              </td>
                              <td className="py-1.5 px-2 tabular-nums whitespace-nowrap">
                                {g.archives?.operational?.verified_ticket_count ?? '—'}/
                                {g.archives?.profiles?.verified_ticket_count ?? '—'}/
                                {g.archives?.shadow?.verified_ticket_count ?? '—'}/
                                {g.archives?.legacy?.verified_ticket_count ?? '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* Colonne droite : PROPOSITIONS LOCALES B/C + BUILDS + HISTORIQUES */}
          <div className="flex flex-col gap-3 min-w-0">
            <section className="pi-panel p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--pi-border-subtle)]">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers size={14} style={{ color: 'var(--pi-dom-tickets)' }} aria-hidden="true" />
                  <h2 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
                    Propositions locales B / C dédupliquées ({bcTickets.length})
                  </h2>
                  <PiLocalProposalBadge>LOCAL_PROPOSALS_ONLY</PiLocalProposalBadge>
                  <PiOperationalBadge tone="none">decision_authority : NONE</PiOperationalBadge>
                </div>

                {buildsSummary.length > 0 && (
                  <PiDisclosureButton expanded={showBuilds} onClick={() => setShowBuilds((prev) => !prev)}>
                    Synthèse builds &amp; abstentions ({buildsSummary.length})
                  </PiDisclosureButton>
                )}
              </div>

              {showBuilds && buildsSummary.length > 0 && (
                <PiWell className="p-2.5 grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10.5px]">
                  {buildsSummary.map((b, idx) => (
                    <div
                      key={`${b.generation_id}-${b.lane}-${idx}`}
                      className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[var(--pi-text-primary)]">
                        <strong>Voie {String(b.lane).toUpperCase()} · gén. {shortHash(b.generation_id, 10)}</strong>
                        <span>{b.build_count} build(s)</span>
                      </div>
                      <div className="text-[var(--pi-text-muted)]">
                        {Object.entries(b.status_counts || {})
                          .map(([k, v]) => `${k} : ${v}`)
                          .join(' · ') || 'Aucun statut'}
                      </div>
                    </div>
                  ))}
                </PiWell>
              )}

              {bcTickets.length === 0 ? (
                <PiWell className="p-4 text-[var(--pi-text-muted)]">
                  Aucune proposition locale B/C dans ce snapshot consolidé.
                </PiWell>
              ) : (
                <div className="flex flex-col gap-3">
                  {bcTickets.map((bt) => {
                    const proofsOpen = Boolean(expandedProofs[bt.ticketId]);
                    const techOpen = Boolean(expandedTech[bt.ticketId]);
                    const primaryVerdict = bt.admissionProofs.find((p) => p.judgment?.verdict)?.judgment?.verdict || null;
                    const lanesLabel = `VOIE ${bt.lanes.map((l) => String(l).toUpperCase()).join(' + ')}`;

                    return (
                      <article key={bt.ticketId} className="pi-proposal-card p-3 flex flex-col gap-2.5">
                        {/* Bandeau supérieur : Voie B/C, produit, chevauchement Baseline A, double temporalité compacte */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--pi-border-subtle)]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PiLocalProposalBadge>{lanesLabel}</PiLocalProposalBadge>
                            {bt.product && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10.5px] font-bold text-[var(--pi-text-secondary)]">
                                {bt.product}
                              </span>
                            )}
                            {bt.strategyCode && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10px] text-[var(--pi-text-muted)]">
                                {bt.strategyCode}
                              </span>
                            )}
                            {bt.sharedWithBaselineA && (
                              <PiOperationalBadge
                                tone="retain"
                                title="Même ticket_id également présent en Baseline A : ne pas additionner les effectifs."
                              >
                                Partagé Baseline A ({bt.portfolioLanes.join('+')})
                              </PiOperationalBadge>
                            )}
                          </div>

                          {/* Double temporalité compacte (Amendement B : cutoff génération ≠ consultation snapshot) */}
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                            <span
                              className="px-2 py-0.5 rounded border"
                              style={
                                bt.temporality.eligibleAtGenerationCutoff === true
                                  ? {
                                      color: 'var(--pi-st-strong-text)',
                                      backgroundColor: 'var(--pi-st-strong-bg)',
                                      borderColor: 'var(--pi-st-strong-bd)'
                                    }
                                  : {
                                      color: 'var(--pi-warn-text)',
                                      backgroundColor: 'var(--pi-warn-bg)',
                                      borderColor: 'var(--pi-warn-bd)'
                                    }
                              }
                              title={`eligible_at_generation_cutoff = ${String(bt.temporality.eligibleAtGenerationCutoff)}`}
                            >
                              Cutoff gén. : {bt.temporality.eligibleAtGenerationCutoff === true ? 'Éligible' : String(bt.temporality.eligibleAtGenerationCutoff)}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-secondary)]"
                              title={`eligible_at_consultation = ${String(bt.temporality.eligibleAtConsultation)} (snapshot ≠ disponibilité courante)`}
                            >
                              Snapshot : {bt.temporality.consultationEligibilityReason || String(bt.temporality.eligibleAtConsultation)}
                            </span>
                          </div>
                        </div>

                        {/* Jambes natives TicketV2 (mapping exact corrigé) */}
                        <div className="pi-divider-list">
                          {bt.legs.map((leg, idx) => (
                            <TicketV2LegRow
                              key={`${bt.ticketId}-leg-${idx}`}
                              leg={leg}
                              matchRegistry={matchRegistry}
                            />
                          ))}
                        </div>

                        {/* Résumé du jugement expert d'admission */}
                        {primaryVerdict && (
                          <div className="text-[11.5px] text-[var(--pi-text-secondary)] pl-2.5 border-l-2 border-[var(--pi-border-strong)] leading-relaxed">
                            {primaryVerdict}
                          </div>
                        )}

                        {/* Barre de contrôles N2 / N4 */}
                        <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PiDisclosureButton
                              expanded={proofsOpen}
                              onClick={() =>
                                setExpandedProofs((prev) => ({ ...prev, [bt.ticketId]: !prev[bt.ticketId] }))
                              }
                            >
                              Preuves d&apos;admission ({bt.admissionProofs.length})
                            </PiDisclosureButton>
                            <PiTechnicalButton
                              expanded={techOpen}
                              onClick={() =>
                                setExpandedTech((prev) => ({ ...prev, [bt.ticketId]: !prev[bt.ticketId] }))
                              }
                            >
                              Memberships, Cutoffs &amp; IDs (N4)
                            </PiTechnicalButton>
                          </div>

                          <span className="font-mono text-[10px] text-[var(--pi-text-dim)] truncate max-w-[260px]" title={bt.ticketId}>
                            {bt.ticketId}
                          </span>
                        </div>

                        {/* Preuves d'admission détaillées */}
                        {proofsOpen && bt.admissionProofs.length > 0 && (
                          <div className="pi-well pi-divider-list text-[11px]">
                            {bt.admissionProofs.map((proof, pIdx) => (
                              <div key={`${bt.ticketId}-proof-${pIdx}`} className="p-2.5 flex flex-col gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                  <PiLocalProposalBadge>lane : {proof.lane}</PiLocalProposalBadge>
                                  <span className="text-[var(--pi-text-primary)] font-semibold">
                                    admission : {proof.admission}
                                  </span>
                                  <span className="text-[var(--pi-text-muted)]">
                                    outside_hub : {String(proof.outside_verified_hub_pool)}
                                  </span>
                                  <span className="text-[var(--pi-text-muted)]">
                                    review : {proof.review_status}
                                  </span>
                                  {proof.discovery_admission && (
                                    <span className="text-[var(--pi-text-secondary)]">
                                      discovery : <strong>{proof.discovery_admission.decision}</strong>
                                      {proof.discovery_admission.policy ? ` (${proof.discovery_admission.policy})` : ''}
                                    </span>
                                  )}
                                </div>
                                {proof.judgment?.verdict && (
                                  <div className="text-[var(--pi-text-secondary)] leading-relaxed">
                                    <PiAnalyticalBadge tone={mapTierToAnalyticalTone(proof.judgment.support)} className="mr-1.5">
                                      {formatEnumLabel(proof.judgment.support)}
                                    </PiAnalyticalBadge>
                                    <span>{proof.judgment.verdict}</span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Détails techniques N4 : Memberships, double temporalité brute, IDs */}
                        {techOpen && (
                          <PiWell className="p-2.5 font-mono text-[10.5px] text-[var(--pi-text-muted)] flex flex-col gap-2 break-all">
                            <div className="pi-level-tag">N4 · Provenance, Double Temporalité &amp; Identifiants</div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              <div>
                                <div className="text-[10px] text-[var(--pi-text-dim)]">ticket_id · attempt_id</div>
                                <div className="text-[var(--pi-text-primary)]">{bt.ticketId}</div>
                                <div>attempt : {bt.attemptId || '—'}</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-[var(--pi-text-dim)]">evidence_bet_ids ({bt.evidenceBetIds.length})</div>
                                <div className="text-[var(--pi-text-primary)]">{bt.evidenceBetIds.join(', ') || 'Aucun'}</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-[var(--pi-text-dim)]">Éligibilité cutoff génération</div>
                                <div>
                                  eligible_at_generation_cutoff = <strong>{String(bt.temporality.eligibleAtGenerationCutoff)}</strong>
                                </div>
                                <div>cutoffs : {bt.temporality.generationCutoffUtcs.join(', ') || '—'}</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-[var(--pi-text-dim)]">Éligibilité consultation snapshot (≠ live)</div>
                                <div>
                                  eligible_at_consultation = <strong>{String(bt.temporality.eligibleAtConsultation)}</strong>{' '}
                                  ({bt.temporality.consultationEligibilityReason || '—'})
                                </div>
                                <div>consultation_utc : {bt.temporality.consultationUtc || '—'}</div>
                              </div>
                            </div>

                            {bt.temporality.perMembership.length > 0 && (
                              <div className="pt-1.5 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1">
                                <div className="text-[10px] font-bold uppercase text-[var(--pi-text-secondary)]">
                                  Memberships par génération / voie ({bt.temporality.perMembership.length})
                                </div>
                                <div className="flex flex-wrap gap-1.5 text-[10px]">
                                  {bt.temporality.perMembership.map((m, idx) => (
                                    <span
                                      key={`${m.generationId}-${m.lane}-${idx}`}
                                      className="px-2 py-0.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]"
                                    >
                                      lane:<strong>{m.lane}</strong> · gen:{shortHash(m.generationId, 8)} · cutoff_elig:
                                      <strong>{String(m.eligibleAtGenerationCutoff)}</strong> ({m.cutoffUtc || '—'})
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="pt-1.5 border-t border-[var(--pi-border-subtle)] text-[10px]">
                              Jambes Bet_ID :{' '}
                              {bt.legs.map((l) => normalizeTicketV2Leg(l, matchRegistry).betId || '—').join(', ')}
                            </div>
                          </PiWell>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Tickets Historiques — strictement non exécutables */}
            <section className="pi-panel p-3.5 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Lock size={13} className="text-[var(--pi-text-muted)]" aria-hidden="true" />
                  <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
                    Tickets Historiques ({historicalSingles.length})
                  </h3>
                  <PiOperationalBadge tone="none">HISTORICAL_SINGLE</PiOperationalBadge>
                  <PiOperationalBadge tone="refuse">currently_executable = false</PiOperationalBadge>
                </div>
                <span className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">
                  NON EXÉCUTABLES (kickoff ≤ cutoff)
                </span>
              </div>

              {historicalSingles.length === 0 ? (
                <div className="text-[11px] text-[var(--pi-text-muted)]">
                  Aucun ticket historique (<code>historical_singles: []</code>) dans ce snapshot consolidé.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {historicalSingles.map((hs) => (
                    <PiWell key={hs.ticketId} className="p-2.5 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <strong className="text-[var(--pi-text-primary)] break-all">{hs.ticketId}</strong>
                        <div className="flex flex-wrap gap-1">
                          <PiOperationalBadge tone="none">{hs.status}</PiOperationalBadge>
                          <PiOperationalBadge tone="refuse">
                            currently_executable : {String(hs.currentlyExecutable)}
                          </PiOperationalBadge>
                          {hs.lanes.length > 0 && (
                            <PiLocalProposalBadge>voies : {hs.lanes.join(', ')}</PiLocalProposalBadge>
                          )}
                        </div>
                      </div>
                      <div className="pi-divider-list">
                        {hs.legs.map((leg, idx) => (
                          <TicketV2LegRow
                            key={`${hs.ticketId}-hleg-${idx}`}
                            leg={leg}
                            matchRegistry={matchRegistry}
                          />
                        ))}
                      </div>
                    </PiWell>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SOUS-ONGLET 2 : DÉCOUVERTES C */}
      {subTab === 'discoveries' && (
        <div className="flex flex-col gap-3">
          {discoveriesState?.loading && !discoveriesDoc ? (
            <div className="pi-panel p-10 text-center text-[var(--pi-text-muted)] font-mono">
              Chargement discoveries.json...
            </div>
          ) : discoveriesState?.error ? (
            <div className="pi-panel p-4 border-rose-500/40 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
              <span>{discoveriesState.error}</span>
              {onRetryDiscoveries && (
                <PiSecondaryButton onClick={onRetryDiscoveries}>Réessayer</PiSecondaryButton>
              )}
            </div>
          ) : discoveriesDoc ? (
            <>
              {/* KPI Découvertes C + rappel d'autorité */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="pi-card p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--pi-st-strong-text)' }}>
                    <span>SELECTED (Voie C)</span>
                    <CheckCircle2 size={14} aria-hidden="true" />
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--pi-text-primary)]">
                    {discCounts.selected ?? 0}
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">Propositions locales retenues</div>
                </div>

                <div className="pi-card p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--pi-warn-text)' }}>
                    <span>QUALIFIED (Abstention)</span>
                    <AlertTriangle size={14} aria-hidden="true" />
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--pi-text-primary)]">
                    {discCounts.qualified ?? 0}
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">Qualifiées sans sélection</div>
                </div>

                <div className="pi-card p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--pi-st-contra-text)' }}>
                    <span>REFUSED</span>
                    <XCircle size={14} aria-hidden="true" />
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--pi-text-primary)]">
                    {discCounts.refused ?? 0}
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">Écartées par règles natives</div>
                </div>

                <div className="pi-card p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    <span>Scellés non composés</span>
                    <Clock size={14} aria-hidden="true" />
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--pi-text-primary)]">
                    {discCounts.sealed_not_composed_matches ?? 0}
                  </div>
                  <div className="text-[10.5px] text-[var(--pi-text-muted)]">En attente de composition</div>
                </div>
              </div>

              {/* Grille 2 colonnes Desktop : SELECTED & QUALIFIED côte à côte si largeur suffisante */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
                {/* SELECTED */}
                <section className="pi-panel p-3.5 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--pi-border-subtle)]">
                    <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
                      Découvertes C Sélectionnées — SELECTED ({discoveriesDoc.selected.length})
                    </h3>
                    <PiLocalProposalBadge>LOCAL_PROPOSALS_ONLY</PiLocalProposalBadge>
                  </div>

                  {discoveriesDoc.selected.length === 0 ? (
                    <div className="text-[var(--pi-text-muted)]">Aucune découverte C sélectionnée.</div>
                  ) : (
                    <div className="pi-divider-list">
                      {discoveriesDoc.selected.map((item, idx) => {
                        const ev = item.event || {};
                        return (
                          <div key={`sel-${idx}`} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 flex flex-col gap-1">
                                <ResolvedMatchHeadline matchRegistry={matchRegistry} matchId={ev.match_id} />
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="font-semibold text-[var(--pi-text-secondary)]">
                                    {formatReadableMarketLabel(ev.market)}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10.5px] font-bold text-[var(--pi-text-primary)]">
                                    {ev.side} {ev.direction}{ev.line !== null && ev.line !== undefined ? ` ${ev.line}` : ''}
                                  </span>
                                  {ev.team && <span className="text-[var(--pi-text-muted)]">({ev.team})</span>}
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <PiNativeProbability
                                  valueText={formatPlainProbabilityPercent(ev.probability)}
                                  rawTitle={ev.probability !== undefined ? String(ev.probability) : undefined}
                                  className="text-sm"
                                />
                                <PiLocalProposalBadge>
                                  {item.discovery_admission?.decision || 'SELECTED'}
                                </PiLocalProposalBadge>
                              </div>
                            </div>

                            {item.judgment?.verdict && (
                              <p className="text-[var(--pi-text-secondary)] leading-relaxed">{item.judgment.verdict}</p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                              {item.judgment?.support && (
                                <PiAnalyticalBadge tone={mapTierToAnalyticalTone(item.judgment.support)}>
                                  {formatEnumLabel(item.judgment.support)}
                                </PiAnalyticalBadge>
                              )}
                              <span className="font-mono text-[10px] text-[var(--pi-text-dim)] break-all">
                                {ev.probabilistic_stage} · policy : {item.discovery_admission?.policy || '—'} · bet : {shortHash(item.bet_id, 14)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* QUALIFIED — ABSTENTION EXPLICITE */}
                <section className="pi-panel p-3.5 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--pi-border-subtle)]">
                    <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
                      Qualifiées sans sélection (Abstentions) — QUALIFIED ({discoveriesDoc.qualified.length})
                    </h3>
                    <PiWarningBadge>QUALIFIED ≠ SÉLECTION OPÉRATIONNELLE</PiWarningBadge>
                  </div>

                  <PiWell
                    className="p-2 text-[11px] leading-snug"
                    style={{
                      backgroundColor: 'var(--pi-warn-bg)',
                      borderColor: 'var(--pi-warn-bd)',
                      color: 'var(--pi-warn-text)'
                    }}
                  >
                    Une entrée <code>QUALIFIED</code> a satisfait les contrôles Risk/Series mais fait l&apos;objet d&apos;une <strong>abstention explicite</strong> (non sélectionnée, ex. plusieurs candidats qualifiés dans la même famille). Elle ne constitue jamais une sélection opérationnelle.
                  </PiWell>

                  {discoveriesDoc.qualified.length === 0 ? (
                    <div className="text-[var(--pi-text-muted)]">Aucune découverte qualifiée en abstention.</div>
                  ) : (
                    <div className="pi-divider-list">
                      {discoveriesDoc.qualified.map((item, idx) => {
                        const ev = item.event || {};
                        return (
                          <div key={`qual-${idx}`} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 flex flex-col gap-1">
                                <ResolvedMatchHeadline matchRegistry={matchRegistry} matchId={ev.match_id} />
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="font-semibold text-[var(--pi-text-secondary)]">
                                    {formatReadableMarketLabel(ev.market)}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10.5px] font-bold text-[var(--pi-text-primary)]">
                                    {ev.side} {ev.direction}{ev.line !== null && ev.line !== undefined ? ` ${ev.line}` : ''}
                                  </span>
                                  {ev.team && <span className="text-[var(--pi-text-muted)]">({ev.team})</span>}
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <PiNativeProbability
                                  valueText={formatPlainProbabilityPercent(ev.probability)}
                                  rawTitle={ev.probability !== undefined ? String(ev.probability) : undefined}
                                  className="text-sm"
                                />
                                <PiWarningBadge>QUALIFIED · ABSTENTION</PiWarningBadge>
                              </div>
                            </div>

                            <div
                              className="text-[11px]"
                              style={{ color: 'var(--pi-warn-text)' }}
                              title={(item.discovery_admission?.reasons || []).join(', ') || undefined}
                            >
                              Motifs d&apos;abstention :{' '}
                              {(item.discovery_admission?.reasons || []).length > 0
                                ? item.discovery_admission.reasons.map(formatDiscoveryReasonLabel).join(', ')
                                : '—'}
                            </div>

                            {item.judgment?.verdict && (
                              <p className="text-[var(--pi-text-secondary)] leading-relaxed">{item.judgment.verdict}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* REFUSED */}
              <section className="pi-panel p-3.5 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--pi-border-subtle)]">
                  <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
                    Découvertes Refusées — REFUSED ({discoveriesDoc.refused_references.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    <PiFilterChip
                      selected={refusedReasonFilter === 'ALL'}
                      onClick={() => setRefusedReasonFilter('ALL')}
                    >
                      Tous ({discoveriesDoc.refused_references.length})
                    </PiFilterChip>
                    {Object.entries(discoveriesDoc.refused_reason_counts || {}).map(([reason, count]) => (
                      <PiFilterChip
                        key={reason}
                        selected={refusedReasonFilter === reason}
                        onClick={() => setRefusedReasonFilter(reason)}
                        title={reason}
                      >
                        {formatDiscoveryReasonLabel(reason)} ({count})
                      </PiFilterChip>
                    ))}
                  </div>
                </div>

                {filteredRefused.length === 0 ? (
                  <div className="text-[var(--pi-text-muted)]">Aucune référence refusée pour ce motif.</div>
                ) : (
                  <div className="pi-divider-list">
                    {filteredRefused.map((ref, idx) => (
                      <div
                        key={`ref-${ref.match_id}-${ref.event_id}-${idx}`}
                        className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                      >
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <ResolvedMatchHeadline matchRegistry={matchRegistry} matchId={ref.match_id} />
                            <span className="text-[11px] font-semibold text-[var(--pi-text-secondary)]">
                              · {formatReadableMarketLabel(ref.market)} ({ref.side} {ref.direction}
                              {ref.line !== null && ref.line !== undefined ? ` ${ref.line}` : ''})
                            </span>
                          </div>
                          <div
                            className="text-[11px]"
                            style={{ color: 'var(--pi-st-contra-text)' }}
                            title={(ref.reasons || []).join(', ') || undefined}
                          >
                            Motifs :{' '}
                            {(ref.reasons || []).length > 0
                              ? ref.reasons.map(formatDiscoveryReasonLabel).join(', ')
                              : '—'}
                          </div>
                        </div>
                        <div className="font-mono text-[10px] text-[var(--pi-text-dim)] shrink-0">
                          {ref.event_id} · gén. {shortHash(ref.generation_id, 8)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Matchs scellés non composés */}
              {discoveriesDoc.sealed_not_composed_matches?.length > 0 && (
                <section className="pi-panel p-3.5 flex flex-col gap-2">
                  <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
                    Matchs scellés en attente de composition ({discoveriesDoc.sealed_not_composed_matches.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {discoveriesDoc.sealed_not_composed_matches.map((m) => {
                      const identity = resolveCanonicalMatchIdentity(matchRegistry, m.match_id);
                      return (
                        <PiWell key={m.match_id} className="px-2.5 py-1.5 flex items-center gap-2 text-[11px] min-w-0">
                          <PiResolvedMatchIdentity
                            identity={identity}
                            rawMatchId={m.match_id}
                            size="xs"
                            compact
                          />
                          <span className="font-mono tabular-nums text-[10.5px] text-[var(--pi-text-muted)] shrink-0">
                            {m.judgments_count ?? '—'} jugements
                          </span>
                        </PiWell>
                      );
                    })}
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
          matchRegistry={matchRegistry}
          onRequestLoad={onLoadCatalogueB}
        />
      )}

      {/* SOUS-ONGLET 4 : CATALOGUE C (OPT-IN MANUEL EXPLICITE) */}
      {subTab === 'catalogue_c' && (
        <CatalogueExplorerPanel
          lane="c"
          catalogueState={catalogueCState}
          matchRegistry={matchRegistry}
          onRequestLoad={onLoadCatalogueC}
          requireExplicitOptIn
        />
      )}
    </div>
  );
}

export default TicketIntelligenceView;
