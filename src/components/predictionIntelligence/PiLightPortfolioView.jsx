import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Search,
  ShieldAlert
} from 'lucide-react';
import {
  formatLightOdds,
  formatLightProbability,
  formatScalar,
  getLightLaneMeta,
  getLightProductMeta,
  getPortfolioVerdictMeta,
  groupBuilderConflictsByMatch
} from '../../utils/piLightPresentation';
import { formatReadableMarketLabel } from '../../utils/predictionIntelligencePresentation';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiLocalProposalBadge,
  PiOperationalBadge,
  PiSecondaryButton,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';
import {
  LightMatchIdentity,
  LightMetricTile,
  LightStructuredFields
} from './PiLightShared';
import { MatchSelectorPopover } from './PredictionSelectorsBar';

function ProposalTicketRowChip({ ticketId, ticket, lanes = [], onOpenTicket }) {
  const productMeta = getLightProductMeta(ticket?.product_code);
  const legCount = ticket?.metrics?.leg_count ?? ticket?.legs?.length ?? 0;
  const isCombo = legCount > 1;
  const legSummary = ticket
    ? (ticket.legs || []).map(l => l.Marche || l.Match).join(' + ')
    : 'Ticket proposé';
  const odds = formatLightOdds(
    ticket?.metrics?.reference_odds_floor_product ?? (ticket?.legs?.length === 1 ? ticket.legs[0]?.Cote_Ref : null)
  );
  const prob = formatLightProbability(
    isCombo
      ? ticket?.metrics?.mean_leg_model_probability
      : (ticket?.metrics?.mean_leg_model_probability ?? ticket?.legs?.[0]?.Prob),
    2
  );
  const jointRaw = ticket?.metrics?.joint_ticket_probability;
  const probTitle = isCombo
    ? `Probabilité moyenne des jambes (mean_leg_model_probability = ${prob.raw ?? '—'}) · Probabilité conjointe : ${jointRaw === 'NOT_AVAILABLE' || jointRaw == null ? 'non disponible' : jointRaw}`
    : `Probabilité modèle de la sélection (${prob.raw ?? '—'})`;

  return (
    <button
      type="button"
      onClick={() => onOpenTicket(ticketId, 'Portefeuille')}
      title={`Ouvrir dans Tickets (${ticketId})`}
      className="w-full text-left px-2.5 py-1.5 rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] hover:border-sky-500/50 hover:bg-[var(--pi-bg-row-hover)] transition-colors flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
        <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10px] font-bold text-[var(--pi-text-primary)] shrink-0">
          {productMeta.label}
        </span>
        {lanes.map(code => {
          const lm = getLightLaneMeta(code);
          return code === 'a' ? (
            <PiOperationalBadge key={code} tone="retain" className="px-1.5 py-0 text-[9.5px]">
              {lm.upper}
            </PiOperationalBadge>
          ) : (
            <PiLocalProposalBadge key={code} className="px-1.5 py-0 text-[9.5px]">
              {lm.upper}
            </PiLocalProposalBadge>
          );
        })}
        <span className="font-medium text-[11.5px] text-[var(--pi-text-primary)] truncate">{legSummary}</span>
      </div>

      <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
        {prob.isNumeric && (
          <span className="text-[var(--pi-text-secondary)]" title={probTitle}>
            <span className="text-[9.5px] font-sans font-semibold text-[var(--pi-text-muted)] mr-0.5">
              {isCombo ? 'Moy.' : 'Prob.'}
            </span>
            {prob.text}
          </span>
        )}
        {odds.raw !== null && <span className="font-bold text-emerald-600 dark:text-emerald-400">@{odds.text}</span>}
        <ExternalLink size={11} className="text-[var(--pi-tab-active)]" />
      </div>
    </button>
  );
}

export function PiLightPortfolioView({
  portfolio,
  ticketData,
  ticketIndexes,
  onOpenTicket,
  onReference,
  ticketLabel,
  betLabel,
  stickyDockTop = '42px'
}) {
  const [subTab, setSubTab] = useState('shared_matches'); // 'shared_matches' | 'shared_bets' | 'nested' | 'conflicts'
  const [search, setSearch] = useState('');
  const [conflictMatchOpen, setConflictMatchOpen] = useState(false);
  const [expandedMatchIds, setExpandedMatchIds] = useState({});
  const [expandedConflictMatches, setExpandedConflictMatches] = useState({});
  const [expandedConflictPivots, setExpandedConflictPivots] = useState({});
  const [showRawPairsForMatch, setShowRawPairsForMatch] = useState({});
  const [sharedMatchPage, setSharedMatchPage] = useState(0);
  const [nestedPage, setNestedPage] = useState(0);
  const [conflictMatchPage, setConflictMatchPage] = useState(0);
  const [conflictMatchFilter, setConflictMatchFilter] = useState('');
  const [showN4, setShowN4] = useState(false);

  const selectedIds = Array.isArray(portfolio?.selected_ticket_ids) ? portfolio.selected_ticket_ids : [];
  const verdictMeta = getPortfolioVerdictMeta(portfolio?.assessment?.policy_verdict, portfolio?.assessment?.reason);
  const memberships = ticketData?.memberships || {};

  const proposalPoolStats = useMemo(() => {
    const items = ticketData?.items || [];
    const matchSet = new Set();
    const betSet = new Set();
    for (const t of items) {
      for (const mid of t.match_ids || []) matchSet.add(mid);
      for (const bid of t.bet_ids || []) betSet.add(bid);
    }
    return {
      tickets: items.length,
      matches: matchSet.size,
      bets: betSet.size
    };
  }, [ticketData]);

  const matchInfoById = useMemo(() => {
    const map = new Map();
    for (const t of ticketData?.items || []) {
      for (const leg of t.legs || []) {
        if (leg.Match_ID && !map.has(leg.Match_ID)) {
          map.set(leg.Match_ID, {
            matchup: leg.Match || leg.Match_ID,
            league: leg.League || '',
            kickoffUtc: leg.kickoff_utc || null
          });
        }
      }
    }
    return map;
  }, [ticketData]);

  const sharedBetsRows = useMemo(
    () =>
      Object.entries(portfolio?.shared_bets || {}).map(([betId, rawIds]) => {
        const ids = Array.isArray(rawIds) ? rawIds : [];
        const leg = ticketIndexes.betsById.get(betId);
        return {
          key: betId,
          betId,
          ids,
          count: ids.length,
          match: leg?.Match || 'Match non résolu',
          matchId: leg?.Match_ID || '',
          league: leg?.League || '',
          market: leg?.Marche || 'Sélection non résolue',
          prob: leg?.Prob ?? null,
          odds: leg?.Cote_Ref ?? null
        };
      }),
    [portfolio, ticketIndexes]
  );

  const sharedMatchesRows = useMemo(
    () =>
      Object.entries(portfolio?.shared_matches || {})
        .map(([matchId, rawIds]) => {
          const ids = Array.isArray(rawIds) ? rawIds : [];
          const info = matchInfoById.get(matchId);
          const laneBreakdown = { a: 0, b: 0, c: 0 };
          for (const tid of ids) {
            for (const lane of memberships[tid] || []) {
              if (Object.hasOwn(laneBreakdown, lane)) laneBreakdown[lane] += 1;
            }
          }
          return {
            key: matchId,
            id: matchId,
            ids,
            count: ids.length,
            match: info?.matchup || matchId,
            league: info?.league || '',
            kickoffUtc: info?.kickoffUtc || null,
            laneBreakdown
          };
        })
        .sort((a, b) => b.count - a.count || a.match.localeCompare(b.match, 'fr')),
    [portfolio, matchInfoById, memberships]
  );

  const nestedExposures = useMemo(
    () => (Array.isArray(portfolio?.nested_exposures) ? portfolio.nested_exposures : []),
    [portfolio]
  );

  const builderConflicts = useMemo(
    () => (Array.isArray(portfolio?.builder_pair_conflicts) ? portfolio.builder_pair_conflicts : []),
    [portfolio]
  );

  const groupedConflicts = useMemo(
    () => groupBuilderConflictsByMatch(builderConflicts, matchInfoById, betLabel),
    [builderConflicts, matchInfoById, betLabel]
  );

  const conflictMatchOptions = useMemo(
    () =>
      groupedConflicts.map(g => ({
        match_id: g.matchId,
        matchup: g.matchup,
        league: g.league || '',
        kickoff_utc: matchInfoById.get(g.matchId)?.kickoffUtc || null
      })),
    [groupedConflicts, matchInfoById]
  );

  const conflictPairCountsByMatch = useMemo(() => {
    const map = new Map();
    for (const g of groupedConflicts) {
      map.set(g.matchId, g.pairCount);
    }
    return map;
  }, [groupedConflicts]);

  const q = search.trim().toLowerCase();

  const filteredSharedBets = useMemo(
    () =>
      sharedBetsRows.filter(
        r =>
          !q ||
          [r.betId, r.match, r.market, r.league, ...r.ids].some(v => String(v || '').toLowerCase().includes(q))
      ),
    [sharedBetsRows, q]
  );

  const filteredSharedMatches = useMemo(
    () =>
      sharedMatchesRows.filter(
        r =>
          !q ||
          [r.id, r.match, r.league, ...r.ids].some(v => String(v || '').toLowerCase().includes(q))
      ),
    [sharedMatchesRows, q]
  );

  const filteredNested = useMemo(
    () =>
      nestedExposures.filter(row => {
        if (!q) return true;
        const info = matchInfoById.get(row.match_id);
        const hay = [
          row.match_id,
          info?.matchup,
          info?.league,
          row.market,
          row.direction,
          row.side,
          ...Object.keys(row.lines || {}).map(bid => betLabel(bid))
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }),
    [nestedExposures, matchInfoById, betLabel, q]
  );

  const filteredConflictMatches = useMemo(
    () =>
      groupedConflicts.filter(group => {
        if (conflictMatchFilter && group.matchId !== conflictMatchFilter) return false;
        if (!q) return true;
        const hay = [
          group.matchId,
          group.matchup,
          group.league,
          ...group.bySelection.map(s => s.label)
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }),
    [groupedConflicts, conflictMatchFilter, q]
  );

  useEffect(() => {
    setSharedMatchPage(0);
    setNestedPage(0);
    setConflictMatchPage(0);
  }, [q, conflictMatchFilter]);

  const sharedMatchPageSize = 12;
  const sharedMatchTotalPages = Math.max(1, Math.ceil(filteredSharedMatches.length / sharedMatchPageSize));
  const nestedPageSize = 16;
  const nestedTotalPages = Math.max(1, Math.ceil(filteredNested.length / nestedPageSize));
  const conflictMatchPageSize = 10;
  const conflictMatchTotalPages = Math.max(1, Math.ceil(filteredConflictMatches.length / conflictMatchPageSize));

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* SECTION 1 : PORTEFEUILLE EFFECTIVEMENT SÉLECTIONNÉ & ÉVALUÉ */}
      <PiDomainCard
        domain="portfolio"
        title="Portefeuille sélectionné & Évaluation de politique"
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            <PiOperationalBadge tone="none">
              Autorité : {portfolio?.decision_authority || 'NONE'}
            </PiOperationalBadge>
            {verdictMeta.tone === 'warning' ? (
              <PiWarningBadge title={portfolio?.assessment?.reason || ''}>
                {verdictMeta.code}
              </PiWarningBadge>
            ) : (
              <PiOperationalBadge tone="none">{verdictMeta.code}</PiOperationalBadge>
            )}
          </div>
        }
      >
        <div className="p-3.5 flex flex-col gap-3">
          <div
            className="rounded-lg border p-3 flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--pi-warn-bg)',
              borderColor: 'var(--pi-warn-bd)',
              color: 'var(--pi-warn-text)'
            }}
          >
            <ShieldAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-extrabold text-xs flex flex-wrap items-center gap-2">
                <span>{verdictMeta.label}</span>
                <span className="font-mono text-[10.5px] opacity-90">
                  ({portfolio?.assessment?.policy_verdict || '—'} · {portfolio?.assessment?.reason || '—'})
                </span>
              </div>
              <p className="text-[11.5px] leading-relaxed">{verdictMeta.explanation}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Portefeuille effectivement sélectionné ({selectedIds.length} ticket{selectedIds.length > 1 ? 's' : ''})
            </div>

            {selectedIds.length === 0 ? (
              <PiWell className="p-3 text-[11px] text-[var(--pi-text-muted)] flex items-center justify-between gap-2">
                <span>Aucun ticket explicitement retenu. Aucune exposition engagée n&apos;est évaluée.</span>
                <span className="font-mono font-bold text-[var(--pi-text-primary)] shrink-0">0 ticket</span>
              </PiWell>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {selectedIds.map(id => (
                  <ProposalTicketRowChip
                    key={id}
                    ticketId={id}
                    ticket={ticketIndexes.ticketsById.get(id)}
                    lanes={memberships[id] || []}
                    onOpenTicket={onOpenTicket}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </PiDomainCard>

      {/* SECTION 2 : CHEVAUCHEMENTS & CONFLITS STRUCTURELS SUR LE POOL DE PROPOSITIONS */}
      <PiDomainCard
        domain="risk"
        title="Chevauchements & Incompatibilités — Pool des tickets proposés (A/B/C)"
        headerRight={
          <span className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">
            Pool : {proposalPoolStats.tickets} tickets · {proposalPoolStats.matches} matchs ·{' '}
            {proposalPoolStats.bets} sélections
          </span>
        }
      >
        <div className="p-3.5 flex flex-col gap-3">
          <p className="text-[11px] text-[var(--pi-text-secondary)]">
            Ces analyses portent exclusivement sur le <strong>pool complet des tickets proposés</strong> (toutes voies
            confondues) afin d&apos;identifier les recouvrements de matchs, jambes partagées, lignes imbriquées et
            incompatibilités Builder avant toute sélection finale.
          </p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <LightMetricTile
              label="Matchs multi-tickets (pool)"
              value={sharedMatchesRows.length}
              note="Matchs présents dans ≥ 2 tickets"
              active={subTab === 'shared_matches'}
              onClick={() => setSubTab('shared_matches')}
            />
            <LightMetricTile
              label="Jambes partagées (pool)"
              value={sharedBetsRows.length}
              note="Sélections communes à ≥ 2 tickets"
              active={subTab === 'shared_bets'}
              onClick={() => setSubTab('shared_bets')}
            />
            <LightMetricTile
              label="Lignes imbriquées (pool)"
              value={nestedExposures.length}
              note="Lignes proches sur un même marché"
              accentClass="text-[var(--pi-warn-text)]"
              active={subTab === 'nested'}
              onClick={() => setSubTab('nested')}
            />
            <LightMetricTile
              label="Paires incompatibles Builder"
              value={builderConflicts.length}
              note={`${groupedConflicts.length} matchs concernés`}
              accentClass="text-[var(--pi-st-contra-text)]"
              active={subTab === 'conflicts'}
              onClick={() => setSubTab('conflicts')}
            />
          </div>

          <div
            style={{ top: stickyDockTop }}
            className={`md:sticky ${conflictMatchOpen ? 'z-[35]' : 'z-[25]'} focus-within:z-[35] pi-dock-surface p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2`}
          >
            <div role="tablist" aria-label="Analyses structurelles du pool" className="pi-tab-list pi-subtab-list">
              <PiTabButton
                active={subTab === 'shared_matches'}
                onClick={() => setSubTab('shared_matches')}
                count={filteredSharedMatches.length}
                alwaysShowCount
              >
                Matchs multi-tickets
              </PiTabButton>
              <PiTabButton
                active={subTab === 'shared_bets'}
                onClick={() => setSubTab('shared_bets')}
                count={filteredSharedBets.length}
                alwaysShowCount
              >
                Jambes partagées
              </PiTabButton>
              <PiTabButton
                active={subTab === 'nested'}
                onClick={() => setSubTab('nested')}
                count={filteredNested.length}
                alwaysShowCount
              >
                Lignes imbriquées
              </PiTabButton>
              <PiTabButton
                active={subTab === 'conflicts'}
                onClick={() => setSubTab('conflicts')}
                count={filteredConflictMatches.length}
                alwaysShowCount
              >
                Conflits Builder
              </PiTabButton>
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
              <input
                aria-label="Filtrer les expositions et conflits"
                className="pi-control-field w-full h-8 pl-8 pr-2.5 text-xs"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Match, ligue, marché ou sélection…"
              />
            </div>
          </div>

          {/* VUE 1 : MATCHS MULTI-TICKETS (cartes extensibles pleine largeur, plus de liens écrasés) */}
          {subTab === 'shared_matches' && (
            <div className="flex flex-col gap-2.5">
              {filteredSharedMatches.length === 0 ? (
                <PiWell className="p-6 text-center text-[var(--pi-text-muted)]">
                  Aucun match partagé entre plusieurs tickets proposés.
                </PiWell>
              ) : (
                <>
                  <div className="flex flex-col gap-3.5">
                    {filteredSharedMatches
                      .slice(sharedMatchPage * sharedMatchPageSize, (sharedMatchPage + 1) * sharedMatchPageSize)
                      .map(row => {
                        const isOpen = Boolean(expandedMatchIds[row.id]);
                        return (
                          <div
                            key={row.id}
                            className="rounded-xl border border-[var(--pi-border-strong)] border-l-[3px] border-l-sky-500/75 bg-[var(--pi-bg-card)] shadow-xs overflow-hidden"
                          >
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() =>
                                setExpandedMatchIds(prev => ({ ...prev, [row.id]: !prev[row.id] }))
                              }
                              className="w-full px-3.5 py-2.5 bg-[var(--pi-bg-shell)] flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[var(--pi-bg-row-hover)] transition-colors"
                            >
                              <LightMatchIdentity
                                matchup={row.match}
                                matchId={row.id}
                                league={row.league}
                                kickoffUtc={row.kickoffUtc}
                                size="xs"
                              />
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-[var(--pi-text-secondary)] px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)]">
                                  <span>A: <strong>{row.laneBreakdown.a}</strong></span>
                                  <span>·</span>
                                  <span>B: <strong>{row.laneBreakdown.b}</strong></span>
                                  <span>·</span>
                                  <span>C: <strong>{row.laneBreakdown.c}</strong></span>
                                </div>
                                <PiAnalyticalBadge tone="conditional">
                                  {row.count} tickets proposés
                                </PiAnalyticalBadge>
                                <ChevronDown
                                  size={14}
                                  className={`text-[var(--pi-text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                                />
                              </div>
                            </button>

                            {isOpen && (
                              <div className="pl-4 pr-3.5 py-2.5 border-t border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                                  Tickets proposés associés ({row.ids.length})
                                </div>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5">
                                  {row.ids.map(tid => (
                                    <ProposalTicketRowChip
                                      key={tid}
                                      ticketId={tid}
                                      ticket={ticketIndexes.ticketsById.get(tid)}
                                      lanes={memberships[tid] || []}
                                      onOpenTicket={onOpenTicket}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>

                  {sharedMatchTotalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--pi-text-muted)]">
                      <span className="font-mono">
                        {sharedMatchPage * sharedMatchPageSize + 1}–
                        {Math.min((sharedMatchPage + 1) * sharedMatchPageSize, filteredSharedMatches.length)} /{' '}
                        {filteredSharedMatches.length} matchs
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PiSecondaryButton
                          disabled={sharedMatchPage === 0}
                          onClick={() => setSharedMatchPage(p => Math.max(0, p - 1))}
                        >
                          <ChevronLeft size={12} /> Précédent
                        </PiSecondaryButton>
                        <PiSecondaryButton
                          disabled={sharedMatchPage + 1 >= sharedMatchTotalPages}
                          onClick={() => setSharedMatchPage(p => Math.min(sharedMatchTotalPages - 1, p + 1))}
                        >
                          Suivant <ChevronRight size={12} />
                        </PiSecondaryButton>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* VUE 2 : JAMBES PARTAGÉES */}
          {subTab === 'shared_bets' && (
            <div className="flex flex-col gap-3.5">
              {filteredSharedBets.length === 0 ? (
                <PiWell className="p-6 text-center text-[var(--pi-text-muted)]">
                  Aucune jambe partagée entre plusieurs tickets proposés.
                </PiWell>
              ) : (
                filteredSharedBets.map(row => {
                  const p = formatLightProbability(row.prob, 2);
                  const o = formatLightOdds(row.odds);
                  return (
                    <div
                      key={row.betId}
                      className="rounded-xl border border-[var(--pi-border-strong)] border-l-[3px] border-l-amber-500/75 bg-[var(--pi-bg-card)] shadow-xs overflow-hidden flex flex-col"
                    >
                      <div className="px-3.5 py-2.5 bg-[var(--pi-bg-shell)] flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <LightMatchIdentity
                            matchup={row.match}
                            matchId={row.matchId}
                            league={row.league}
                            size="xs"
                          />
                          <div className="text-xs font-extrabold text-[var(--pi-text-primary)]" title={row.betId}>
                            {row.market}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {p.isNumeric && (
                            <span className="font-mono text-xs font-bold text-[var(--pi-text-primary)]">{p.text}</span>
                          )}
                          {o.raw !== null && (
                            <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              @{o.text}
                            </span>
                          )}
                          <PiAnalyticalBadge tone="conditional">
                            {row.count} tickets
                          </PiAnalyticalBadge>
                        </div>
                      </div>

                      <div className="pl-4 pr-3.5 py-2.5 border-t border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                          Tickets proposés associés ({row.ids.length})
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5">
                          {row.ids.map(tid => (
                            <ProposalTicketRowChip
                              key={tid}
                              ticketId={tid}
                              ticket={ticketIndexes.ticketsById.get(tid)}
                              lanes={memberships[tid] || []}
                              onOpenTicket={onOpenTicket}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* VUE 3 : LIGNES IMBRIQUÉES */}
          {subTab === 'nested' && (
            <div className="flex flex-col gap-2.5">
              {filteredNested.length === 0 ? (
                <PiWell className="p-6 text-center text-[var(--pi-text-muted)]">
                  Aucune exposition imbriquée détectée.
                </PiWell>
              ) : (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {filteredNested
                      .slice(nestedPage * nestedPageSize, (nestedPage + 1) * nestedPageSize)
                      .map((row, idx) => {
                        const info = matchInfoById.get(row.match_id);
                        const sortedLines = Object.entries(row.lines || {}).sort((a, b) => Number(a[1]) - Number(b[1]));
                        return (
                          <div
                            key={`${row.match_id}-${row.market}-${row.side}-${row.direction}-${idx}`}
                            className="rounded-xl border border-[var(--pi-border-strong)] border-l-[3px] border-l-amber-500/75 shadow-xs overflow-hidden flex flex-col"
                            style={{
                              backgroundColor: 'var(--pi-warn-bg)'
                            }}
                          >
                            <div className="px-3.5 py-2.5 bg-[var(--pi-bg-shell)] border-b border-[var(--pi-border-subtle)] flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <LightMatchIdentity
                                  matchup={info?.matchup}
                                  matchId={row.match_id}
                                  league={info?.league}
                                  size="xs"
                                />
                                <div className="text-[11px] font-bold text-[var(--pi-text-primary)]">
                                  {formatReadableMarketLabel(row.market)} ·{' '}
                                  <span className="font-mono">
                                    {row.direction} ({row.side})
                                  </span>
                                </div>
                              </div>
                              <PiWarningBadge>{sortedLines.length} lignes</PiWarningBadge>
                            </div>

                            <div className="pl-4 pr-3.5 py-2.5">
                              <div className="flex flex-col gap-1 rounded-lg bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] p-2">
                              {sortedLines.map(([bid, lineVal]) => {
                                const leg = ticketIndexes.betsById.get(bid);
                                const linkedTickets = ticketIndexes.ticketsByBetId.get(bid) || [];
                                const p = formatLightProbability(leg?.Prob, 2);
                                return (
                                  <div
                                    key={bid}
                                    className="flex flex-wrap items-center justify-between gap-2 text-[11px] py-1 border-b last:border-b-0 border-[var(--pi-border-subtle)]"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span className="font-medium text-[var(--pi-text-primary)]">
                                        {leg?.Marche || betLabel(bid)}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {p.isNumeric && (
                                        <span className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">
                                          {p.text}
                                        </span>
                                      )}
                                      <span className="font-mono font-bold text-[var(--pi-text-primary)]">
                                        Ligne {formatScalar(lineVal)}
                                      </span>
                                      {linkedTickets[0] && (
                                        <button
                                          type="button"
                                          onClick={() => onOpenTicket(linkedTickets[0].ticket_id, 'Portefeuille')}
                                          className="text-[10.5px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                                        >
                                          Ticket
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {nestedTotalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--pi-text-muted)]">
                      <span className="font-mono">
                        {nestedPage * nestedPageSize + 1}–{Math.min((nestedPage + 1) * nestedPageSize, filteredNested.length)}{' '}
                        / {filteredNested.length}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PiSecondaryButton disabled={nestedPage === 0} onClick={() => setNestedPage(p => Math.max(0, p - 1))}>
                          <ChevronLeft size={12} /> Précédent
                        </PiSecondaryButton>
                        <PiSecondaryButton
                          disabled={nestedPage + 1 >= nestedTotalPages}
                          onClick={() => setNestedPage(p => Math.min(nestedTotalPages - 1, p + 1))}
                        >
                          Suivant <ChevronRight size={12} />
                        </PiSecondaryButton>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* VUE 4 : CONFLITS BUILDER (regroupés par Match puis par Sélection pivot) */}
          {subTab === 'conflicts' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className={`relative w-full sm:w-80 ${conflictMatchOpen ? 'z-[35]' : ''}`}>
                    <MatchSelectorPopover
                      visibleMatches={conflictMatchOptions}
                      selectedMatchId={conflictMatchFilter}
                      allValue=""
                      onSelectMatch={setConflictMatchFilter}
                      predictionCountsByMatch={conflictPairCountsByMatch}
                      countUnitLabel="paires"
                      density="compact"
                      onOpenChange={setConflictMatchOpen}
                      showLeagueInOption={true}
                      allOptionLabel={`Tous les matchs concernés (${groupedConflicts.length})`}
                      ariaLabel="Filtrer les conflits Builder par match"
                    />
                  </div>
                  {conflictMatchFilter && (
                    <PiSecondaryButton onClick={() => setConflictMatchFilter('')} className="px-2 py-1 text-[11px]">
                      Tous les matchs
                    </PiSecondaryButton>
                  )}
                </div>

                <span className="text-[10.5px] text-[var(--pi-text-muted)]">
                  Incompatibilités d&apos;assemblage Builder sur un même match (ne constitue pas une corrélation statistique).
                </span>
              </div>

              {filteredConflictMatches.length === 0 ? (
                <PiWell className="p-6 text-center text-[var(--pi-text-muted)]">
                  Aucun conflit Builder pour ce filtre.
                </PiWell>
              ) : (
                <>
                  <div className="flex flex-col gap-3.5">
                    {filteredConflictMatches
                      .slice(
                        conflictMatchPage * conflictMatchPageSize,
                        (conflictMatchPage + 1) * conflictMatchPageSize
                      )
                      .map(group => {
                        const isMatchOpen = Boolean(expandedConflictMatches[group.matchId]) || Boolean(conflictMatchFilter);
                        const showRawPairs = Boolean(showRawPairsForMatch[group.matchId]);
                        return (
                          <div
                            key={group.matchId}
                            className="rounded-xl border border-[var(--pi-border-strong)] border-l-[3px] border-l-rose-500/75 bg-[var(--pi-bg-card)] shadow-xs overflow-hidden"
                          >
                            <button
                              type="button"
                              aria-expanded={isMatchOpen}
                              onClick={() =>
                                setExpandedConflictMatches(prev => ({
                                  ...prev,
                                  [group.matchId]: !prev[group.matchId]
                                }))
                              }
                              className="w-full px-3.5 py-2.5 bg-[var(--pi-bg-shell)] flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[var(--pi-bg-row-hover)] transition-colors"
                            >
                              <LightMatchIdentity
                                matchup={group.matchup}
                                matchId={group.matchId}
                                league={group.league}
                                size="xs"
                              />
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] font-mono text-[var(--pi-text-secondary)]">
                                  {group.uniqueBetCount} sélections
                                </span>
                                <PiAnalyticalBadge tone="contradicted">
                                  {group.pairCount} paires incompatibles
                                </PiAnalyticalBadge>
                                <ChevronDown
                                  size={14}
                                  className={`text-[var(--pi-text-muted)] transition-transform ${
                                    isMatchOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </div>
                            </button>

                            {isMatchOpen && (
                              <div className="pl-4 pr-3.5 py-2.5 border-t border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] flex flex-col gap-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                                    Regroupement par sélection commune ({group.bySelection.length} sélections)
                                  </span>
                                  <PiSecondaryButton
                                    onClick={() =>
                                      setShowRawPairsForMatch(prev => ({
                                        ...prev,
                                        [group.matchId]: !prev[group.matchId]
                                      }))
                                    }
                                    className="px-2 py-0.5 text-[10.5px]"
                                  >
                                    {showRawPairs ? 'Vue regroupée par sélection' : `Toutes les ${group.pairCount} paires`}
                                  </PiSecondaryButton>
                                </div>

                                {!showRawPairs ? (
                                  <div className="flex flex-col gap-1.5">
                                    {group.bySelection.map(sel => {
                                      const pivotKey = `${group.matchId}::${sel.betId}`;
                                      const pivotOpen = Boolean(expandedConflictPivots[pivotKey]);
                                      const leg = ticketIndexes.betsById.get(sel.betId);
                                      return (
                                        <div
                                          key={pivotKey}
                                          className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] overflow-hidden"
                                        >
                                          <button
                                            type="button"
                                            aria-expanded={pivotOpen}
                                            onClick={() =>
                                              setExpandedConflictPivots(prev => ({
                                                ...prev,
                                                [pivotKey]: !prev[pivotKey]
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--pi-bg-row-hover)]"
                                          >
                                            <span className="font-semibold text-[11.5px] text-[var(--pi-text-primary)] truncate" title={sel.betId}>
                                              {leg?.Marche || sel.label}
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 font-mono text-[10px] font-bold">
                                                incompatible avec {sel.conflictCount}
                                              </span>
                                              <ChevronDown
                                                size={12}
                                                className={`text-[var(--pi-text-muted)] transition-transform ${
                                                  pivotOpen ? 'rotate-180' : ''
                                                }`}
                                              />
                                            </div>
                                          </button>

                                          {pivotOpen && (
                                            <div className="px-2.5 pb-2 pt-1.5 border-t border-[var(--pi-border-subtle)] flex flex-wrap gap-1.5">
                                              {sel.conflictingBets.map(peer => {
                                                const peerLeg = ticketIndexes.betsById.get(peer.betId);
                                                return (
                                                  <span
                                                    key={peer.betId}
                                                    title={peer.betId}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10.5px] text-[var(--pi-text-secondary)]"
                                                  >
                                                    <AlertTriangle size={10} className="text-rose-500 shrink-0" />
                                                    <span>{peerLeg?.Marche || peer.label}</span>
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div className="divide-y divide-[var(--pi-border-subtle)] rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] max-h-96 overflow-y-auto custom-scrollbar">
                                    {group.pairs.map((pair, pIdx) => (
                                      <div key={pIdx} className="px-2.5 py-1.5 grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px]">
                                        {pair.map(bid => {
                                          const leg = ticketIndexes.betsById.get(bid);
                                          return (
                                            <span key={bid} title={bid} className="truncate text-[var(--pi-text-primary)]">
                                              • {leg?.Marche || betLabel(bid)}
                                            </span>
                                          );
                                        })}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>

                  {conflictMatchTotalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--pi-text-muted)]">
                      <span className="font-mono tabular-nums">
                        {conflictMatchPage * conflictMatchPageSize + 1}–
                        {Math.min((conflictMatchPage + 1) * conflictMatchPageSize, filteredConflictMatches.length)} /{' '}
                        {filteredConflictMatches.length} matchs
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PiSecondaryButton
                          disabled={conflictMatchPage === 0}
                          onClick={() => setConflictMatchPage(p => Math.max(0, p - 1))}
                        >
                          <ChevronLeft size={12} /> Précédent
                        </PiSecondaryButton>
                        <span className="font-mono">
                          {conflictMatchPage + 1} / {conflictMatchTotalPages}
                        </span>
                        <PiSecondaryButton
                          disabled={conflictMatchPage + 1 >= conflictMatchTotalPages}
                          onClick={() => setConflictMatchPage(p => Math.min(conflictMatchTotalPages - 1, p + 1))}
                        >
                          Suivant <ChevronRight size={12} />
                        </PiSecondaryButton>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* N4 Contrat brut */}
          <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-2">
            <div>
              <PiTechnicalButton expanded={showN4} onClick={() => setShowN4(prev => !prev)}>
                Données brutes du portefeuille (N4)
              </PiTechnicalButton>
            </div>
            {showN4 && (
              <PiWell className="p-3">
                <LightStructuredFields value={portfolio} onReference={onReference} />
              </PiWell>
            )}
          </div>
        </div>
      </PiDomainCard>
    </div>
  );
}
