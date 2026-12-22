import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  List,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Ticket as TicketIcon,
  X
} from 'lucide-react';
import {
  formatLightOdds,
  formatLightProbability,
  getLightLaneMeta,
  getLightProductMeta
} from '../../utils/piLightPresentation';
import {
  buildLightTicketFilterChips,
  computeLightTicketWhatIfCounts,
  countActiveLightTicketFilters,
  ESTIMATED_LIVE_WINDOW_MINUTES,
  extractTicketLegTeams,
  filterLightTickets,
  isLightTicketLive,
  synchronizeLightTicketFilters,
  ticketPassesLightExtensions
} from '../../utils/piLightFilters';
import { getLeagueDisplayName } from '../../utils/teamLogos';
import { ManagedTicketFilterDrawer, TicketDimensionControls } from '../filters/TicketFilterDrawer';
import { NativeTicketCard } from '../tickets/NativeTicketCard';
import {
  PiDomainCard,
  PiLocalProposalBadge,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTabButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';
import {
  LightDataTable,
  LightMatchIdentity,
  LightMetricTile,
  LightStructuredFields,
  PiDockModeControls,
  usePiExplorerDock
} from './PiLightShared';

function LaneBadges({ lanes = [] }) {
  if (!lanes.length) return <span className="text-[10.5px] text-[var(--pi-text-dim)]">—</span>;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {lanes.map(code => {
        const meta = getLightLaneMeta(code);
        if (code === 'a') {
          return (
            <PiOperationalBadge key={code} tone="retain" title={meta.description}>
              {meta.shortLabel}
            </PiOperationalBadge>
          );
        }
        return (
          <PiLocalProposalBadge key={code} title={meta.description}>
            {meta.shortLabel}
          </PiLocalProposalBadge>
        );
      })}
    </div>
  );
}

function LightNativeTicketWrapper({
  ticket,
  lanes,
  buildStatusesByLane,
  isLive = false,
  onReference,
  highlighted = false,
  onClearHighlight = null
}) {
  const rawOdds =
    ticket.metrics?.reference_odds_floor_product ??
    (ticket.legs?.length === 1 ? ticket.legs[0]?.Cote_Ref : null);
  const jointRaw = ticket.metrics?.joint_ticket_probability;
  const jointOverride =
    jointRaw === 'NOT_AVAILABLE'
      ? 'Non disponible'
      : typeof jointRaw === 'number' && Number.isFinite(jointRaw)
        ? `${(jointRaw * 100).toFixed(2)} %`
        : 'Non disponible';

  const statuses = buildStatusesByLane || [];

  return (
    <NativeTicketCard
      ticket={ticket}
      hideHumanId
      showLiveBadge={isLive}
      isLive={isLive}
      probabilityDecimals={2}
      density="compact"
      rawOddsOverride={rawOdds}
      jointProbabilityOverride={jointOverride}
      highlighted={highlighted}
      onClearHighlight={onClearHighlight}
      headerExtra={
        <>
          <LaneBadges lanes={lanes} />
          {statuses.map(({ lane, status }) => (
            <span
              key={`${lane}-${status}`}
              className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              title={`Statut Builder Voie ${lane.toUpperCase()} : ${status}`}
            >
              {lane.toUpperCase()} : {status}
            </span>
          ))}
        </>
      }
      traceabilityExtra={
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Contrat complet du ticket (N4)
          </div>
          <LightStructuredFields value={ticket} onReference={onReference} />
        </div>
      }
    />
  );
}

export function PiLightTicketsView({
  ticketData,
  lanesData,
  hasLanesDocument,
  loadingPath,
  ticketIndexes,
  filters,
  onChangeFilters,
  onResetFilters,
  focusedTicketId,
  onFocusTicket,
  onLoadLanes,
  onReference,
  betLabel,
  stickyDockTop = '42px',
  nowMs = Date.now()
}) {
  const [subTab, setSubTab] = useState('tickets'); // 'tickets' | 'builds' | 'lanes'
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [cardPage, setCardPage] = useState(0);
  const [buildLaneFilter, setBuildLaneFilter] = useState('all');
  const [lanePages, setLanePages] = useState({ a: 0, b: 0, c: 0 });
  const [showLightExtras, setShowLightExtras] = useState(false);
  const drawerRef = useRef(null);
  const {
    dockRef,
    dockMode,
    dockCollapsed,
    handleSelectDockMode,
    handleToggleDockCollapsed,
    dockEventHandlers
  } = usePiExplorerDock();

  const items = ticketData?.items || [];
  const memberships = ticketData?.memberships || {};

  const buildStatusesByTicketId = useMemo(() => {
    const map = new Map();
    for (const [laneCode, entries] of Object.entries(ticketData?.builds || {})) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (!entry?.ticket_id) continue;
        if (!map.has(entry.ticket_id)) map.set(entry.ticket_id, []);
        map.get(entry.ticket_id).push({ lane: laneCode, status: entry.status, reasons: entry.reasons || [] });
      }
    }
    return map;
  }, [ticketData]);

  // Catalogue enrichi des métadonnées PI Light (sans muter les jambes ni recalculer aucune métrique)
  const enrichedItems = useMemo(
    () =>
      items.map((t, idx) => ({
        ...t,
        canonical_index: t.canonical_index ?? idx,
        _lanes: memberships[t.ticket_id] || [],
        _buildStatuses: buildStatusesByTicketId.get(t.ticket_id) || []
      })),
    [items, memberships, buildStatusesByTicketId]
  );

  // Mise à jour compatible avec ManagedTicketFilterDrawer (updater ou patch partiel)
  const setFiltersCompat = useCallback(
    updater => {
      onChangeFilters(prev => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        return synchronizeLightTicketFilters(prev, next);
      });
    },
    [onChangeFilters]
  );

  const filterOptions = useMemo(
    () => ({ nowMs, memberships, buildStatusesByTicketId }),
    [nowMs, memberships, buildStatusesByTicketId]
  );

  const meta = useMemo(() => {
    const products = new Set();
    const buildStatuses = new Set();
    const teams = new Set();
    let multiLaneCount = 0;
    for (const t of enrichedItems) {
      if (t.product_code) products.add(t.product_code);
      if (t._lanes.length > 1) multiLaneCount += 1;
      for (const b of t._buildStatuses) {
        if (b?.status) buildStatuses.add(b.status);
      }
      for (const leg of t.legs || []) {
        for (const tm of extractTicketLegTeams(leg)) teams.add(tm);
      }
    }
    return {
      products: [...products].sort(),
      buildStatuses: [...buildStatuses].sort(),
      teams: [...teams].sort((a, b) => a.localeCompare(b, 'fr')),
      multiLaneCount
    };
  }, [enrichedItems]);

  // Sous-ensemble filtré uniquement par les extensions PI Light : transmis au drawer HUB
  // afin que chaque compteur what-if natif du HUB reflète fidèlement les voies / Builder / LIVE actifs.
  const hubDrawerPool = useMemo(
    () => enrichedItems.filter(t => ticketPassesLightExtensions(t, filters, filterOptions)),
    [enrichedItems, filters, filterOptions]
  );

  const filteredTickets = useMemo(
    () => filterLightTickets(enrichedItems, filters, filterOptions),
    [enrichedItems, filters, filterOptions]
  );

  // Compteurs prospectifs pour les dimensions spécifiques PI Light & LIVE estimé
  const laneWhatIfCounts = useMemo(
    () => computeLightTicketWhatIfCounts(enrichedItems, filters, 'selectedLanes', ['a', 'b', 'c'], filterOptions),
    [enrichedItems, filters, filterOptions]
  );

  const multiLaneWhatIfCount = useMemo(
    () =>
      computeLightTicketWhatIfCounts(enrichedItems, filters, 'multiLaneOnly', [true], filterOptions)[true] ?? 0,
    [enrichedItems, filters, filterOptions]
  );

  const liveWhatIfCount = useMemo(
    () =>
      computeLightTicketWhatIfCounts(enrichedItems, filters, 'liveEstimatedOnly', [true], filterOptions)[true] ?? 0,
    [enrichedItems, filters, filterOptions]
  );

  const totalLiveTicketsCount = useMemo(
    () => enrichedItems.filter(t => isLightTicketLive(t, nowMs)).length,
    [enrichedItems, nowMs]
  );

  const activeFilterCount = useMemo(() => countActiveLightTicketFilters(filters), [filters]);
  const activeChips = useMemo(
    () => buildLightTicketFilterChips(filters, { formatLeague: getLeagueDisplayName }),
    [filters]
  );

  useEffect(() => {
    setCardPage(0);
  }, [filters]);

  const focusedTicket = focusedTicketId ? ticketIndexes.ticketsById.get(focusedTicketId) : null;

  const tableRows = useMemo(
    () =>
      filteredTickets.map(t => ({
        ...t,
        key: t.ticket_id,
        lanes: memberships[t.ticket_id] || []
      })),
    [filteredTickets, memberships]
  );

  const tableColumns = useMemo(
    () => [
      {
        key: 'product_code',
        label: 'Produit',
        render: t => (
          <span className="font-bold text-[var(--pi-text-primary)]" title={t.product_code}>
            {getLightProductMeta(t.product_code).label}
          </span>
        )
      },
      {
        key: 'lanes',
        label: 'Voies',
        value: t => t.lanes.join('+'),
        render: t => <LaneBadges lanes={t.lanes} />
      },
      {
        key: 'matches',
        label: 'Matchs & Sélections',
        value: t => (t.legs || []).map(l => `${l.Match} ${l.Marche}`).join(' / '),
        render: t => (
          <div className="space-y-1.5 min-w-[230px]">
            {(t.legs || []).map((leg, i) => (
              <div key={leg.Bet_ID || i} className="space-y-0.5">
                <LightMatchIdentity
                  matchup={leg.Match}
                  matchId={leg.Match_ID}
                  league={leg.League}
                  size="xs"
                  showLeague={false}
                  compact
                />
                <div className="text-[11px] font-semibold text-[var(--pi-text-secondary)]">{leg.Marche}</div>
              </div>
            ))}
          </div>
        )
      },
      {
        key: 'prob',
        label: 'Prob. jambes',
        align: 'right',
        defaultDir: -1,
        value: t => t.metrics?.mean_leg_model_probability ?? t.legs?.[0]?.Prob,
        render: t => (
          <div className="space-y-0.5 text-right">
            {(t.legs || []).map((l, i) => {
              const p = formatLightProbability(l.Prob, 2);
              return (
                <div key={l.Bet_ID || i}>
                  <PiNativeProbability valueText={p.text} rawTitle={p.raw || undefined} />
                </div>
              );
            })}
          </div>
        )
      },
      {
        key: 'odds',
        label: 'Cotes réf.',
        align: 'right',
        defaultDir: -1,
        value: t => t.metrics?.reference_odds_floor_product ?? t.legs?.[0]?.Cote_Ref,
        render: t => (
          <span className="font-mono tabular-nums text-[var(--pi-text-secondary)]">
            {(t.legs || []).map(l => formatLightOdds(l.Cote_Ref).text).join(' / ')}
          </span>
        )
      },
      {
        key: 'joint',
        label: 'Prob. conjointe',
        value: t => t.metrics?.joint_ticket_probability,
        render: t => {
          const raw = t.metrics?.joint_ticket_probability;
          if (raw === 'NOT_AVAILABLE') {
            return (
              <span className="text-[10.5px] text-[var(--pi-text-muted)]" title="NOT_AVAILABLE">
                Non disponible
              </span>
            );
          }
          const d = formatLightProbability(raw, 2);
          return <PiNativeProbability valueText={d.text} rawTitle={d.raw || undefined} />;
        }
      },
      {
        key: 'action',
        label: '',
        sortable: false,
        align: 'right',
        render: t => (
          <PiSecondaryButton onClick={() => onFocusTicket(t.ticket_id)} className="px-2 py-0.5 text-[10.5px]">
            Ouvrir
          </PiSecondaryButton>
        )
      }
    ],
    [onFocusTicket]
  );

  // Résultats Builder structurés par voie
  const buildRows = useMemo(() => {
    const out = [];
    for (const [laneCode, list] of Object.entries(ticketData?.builds || {})) {
      if (!Array.isArray(list)) continue;
      if (buildLaneFilter !== 'all' && laneCode !== buildLaneFilter) continue;
      list.forEach((entry, idx) => {
        const ticket = ticketIndexes.ticketsById.get(entry.ticket_id);
        const firstLeg = ticket?.legs?.[0];
        out.push({
          key: `${laneCode}-${entry.ticket_id || idx}-${idx}`,
          lane: laneCode,
          product: entry.product,
          status: entry.status,
          reasons: entry.reasons || [],
          ticket_id: entry.ticket_id,
          ticket,
          firstLeg,
          summary: ticket ? (ticket.legs || []).map(l => `${l.Match} · ${l.Marche}`).join(' / ') : '—'
        });
      });
    }
    return out;
  }, [ticketData, buildLaneFilter, ticketIndexes]);

  const buildColumns = useMemo(
    () => [
      {
        key: 'lane',
        label: 'Voie',
        render: r => <LaneBadges lanes={[r.lane]} />
      },
      {
        key: 'product',
        label: 'Produit',
        render: r => (
          <span className="font-bold text-[var(--pi-text-primary)]" title={r.product}>
            {getLightProductMeta(r.product).label}
          </span>
        )
      },
      {
        key: 'status',
        label: 'Statut Builder',
        render: r => (
          <PiOperationalBadge tone={r.status === 'PROPOSED' ? 'retain' : 'none'}>{r.status}</PiOperationalBadge>
        )
      },
      {
        key: 'summary',
        label: 'Match & Sélection',
        render: r => (
          <button
            type="button"
            onClick={() => {
              onFocusTicket(r.ticket_id);
              setSubTab('tickets');
            }}
            className="text-left hover:underline space-y-0.5 min-w-[220px]"
          >
            {r.firstLeg ? (
              <>
                <LightMatchIdentity
                  matchup={r.firstLeg.Match}
                  matchId={r.firstLeg.Match_ID}
                  league={r.firstLeg.League}
                  size="xs"
                  showLeague={false}
                  compact
                />
                <div className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  {(r.ticket?.legs || []).map(l => l.Marche).join(' / ')}
                </div>
              </>
            ) : (
              <span className="text-[var(--pi-text-primary)]">{r.summary}</span>
            )}
          </button>
        )
      },
      {
        key: 'reasons',
        label: 'Motifs',
        value: r => r.reasons.join(' '),
        render: r => <span className="text-[11px] text-[var(--pi-text-muted)]">{r.reasons.join(', ') || '—'}</span>
      }
    ],
    [onFocusTicket]
  );

  const cardsPageSize = 16;
  const totalCardPages = Math.max(1, Math.ceil(filteredTickets.length / cardsPageSize));

  const toggleLaneFilter = useCallback(
    code => {
      setFiltersCompat(prev => {
        const cur = prev.selectedLanes || [];
        const next = cur.includes(code) ? cur.filter(x => x !== code) : [...cur, code];
        return { ...prev, selectedLanes: next };
      });
    },
    [setFiltersCompat]
  );

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* KPI synthétiques : unicité vs appartenances A/B/C */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
        <LightMetricTile
          label="Tickets uniques"
          value={items.length}
          note={`${meta.multiLaneCount} présents dans ≥ 2 voies`}
          active={!filters.multiLaneOnly && (filters.selectedLanes?.length || 0) === 0}
          onClick={() => setFiltersCompat(prev => ({ ...prev, selectedLanes: [], multiLaneOnly: false }))}
        />
        {['a', 'b', 'c'].map(code => {
          const lm = getLightLaneMeta(code);
          const isSelected = (filters.selectedLanes || []).includes(code);
          return (
            <LightMetricTile
              key={code}
              label={lm.label}
              value={ticketIndexes.laneCounts[code] || 0}
              note="Appartenances (non additives)"
              active={isSelected}
              onClick={() => toggleLaneFilter(code)}
            />
          );
        })}
        <LightMetricTile
          label="Multi-voies"
          value={meta.multiLaneCount}
          note="Identité unique partagée"
          active={Boolean(filters.multiLaneOnly)}
          onClick={() => setFiltersCompat(prev => ({ ...prev, multiLaneOnly: !prev.multiLaneOnly }))}
        />
      </div>

      {/* Sous-navigation Tickets */}
      <div className="pi-panel p-2 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Sous-vues Tickets Light" className="pi-tab-list pi-subtab-list">
          <PiTabButton
            active={subTab === 'tickets'}
            onClick={() => setSubTab('tickets')}
            count={filteredTickets.length}
            alwaysShowCount
          >
            Tickets uniques
          </PiTabButton>
          <PiTabButton
            active={subTab === 'builds'}
            onClick={() => setSubTab('builds')}
            count={Object.values(ticketData?.builds || {}).reduce((acc, v) => acc + (Array.isArray(v) ? v.length : 0), 0)}
            alwaysShowCount
          >
            Résultats Builder
          </PiTabButton>
          {hasLanesDocument && (
            <PiTabButton
              active={subTab === 'lanes'}
              onClick={() => setSubTab('lanes')}
              count={lanesData ? 'Chargé' : 'À la demande'}
              alwaysShowCount
            >
              File de priorité par voie
            </PiTabButton>
          )}
        </div>

        <PiWarningBadge title="Les appartenances A, B et C peuvent partager les mêmes tickets uniques. Ne jamais additionner A + B + C.">
          Identité unique · Ne pas additionner A+B+C
        </PiWarningBadge>
      </div>

      {/* Focus ticket ciblé avec composant natif */}
      {focusedTicket && (
        <PiDomainCard
          domain="tickets"
          title="Ticket ciblé"
          headerRight={
            <PiSecondaryButton onClick={() => onFocusTicket('')} className="px-2 py-0.5 text-[11px]">
              Fermer le focus
            </PiSecondaryButton>
          }
        >
          <div className="p-3">
            <LightNativeTicketWrapper
              ticket={focusedTicket}
              lanes={memberships[focusedTicket.ticket_id] || []}
              buildStatusesByLane={buildStatusesByTicketId.get(focusedTicket.ticket_id)}
              isLive={isLightTicketLive(focusedTicket, nowMs)}
              onReference={onReference}
              highlighted
              onClearHighlight={() => onFocusTicket('')}
            />
          </div>
        </PiDomainCard>
      )}

      {/* SOUS-ONGLET 1 : TICKETS UNIQUES */}
      {subTab === 'tickets' && (
        <>
          <section
            ref={dockRef}
            {...dockEventHandlers}
            style={{ top: stickyDockTop }}
            className="md:sticky z-[25] focus-within:z-[35] pi-dock-surface p-2 sm:p-2.5 flex flex-col gap-2"
          >
            {dockCollapsed ? (
              <div className="pi-dock-animate-in flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-bold text-[var(--pi-text-primary)]">Tickets</span>
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono font-bold shrink-0"
                    style={
                      activeFilterCount > 0
                        ? {
                            backgroundColor: 'var(--pi-filter-active-bg)',
                            color: 'var(--pi-filter-active-text)',
                            border: '1px solid var(--pi-filter-active-bd)'
                          }
                        : {
                            backgroundColor: 'var(--pi-bg-well)',
                            color: 'var(--pi-text-muted)',
                            border: '1px solid var(--pi-border-subtle)'
                          }
                    }
                  >
                    <SlidersHorizontal size={10} />
                    <span>{activeFilterCount} filtre{activeFilterCount > 1 ? 's' : ''}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--pi-text-muted)]">
                    · <strong className="text-[var(--pi-text-primary)]">{filteredTickets.length}</strong> / {items.length} tickets uniques
                  </span>
                </div>
                <PiDockModeControls
                  dockMode={dockMode}
                  dockCollapsed={dockCollapsed}
                  onSelectMode={handleSelectDockMode}
                  onToggleCollapsed={handleToggleDockCollapsed}
                  contextLabel="panneau de contrôle Tickets"
                  className="ml-auto"
                />
              </div>
            ) : (
              <div className="pi-dock-animate-in flex flex-col gap-2">
            {/* Ligne 1 : Recherche + LIVE estimé + Voies A/B/C + Filtres avancés HUB + Tri + Mode + Dock */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
                <input
                  aria-label="Rechercher un ticket"
                  className="pi-control-field w-full h-9 pl-8 pr-2.5 text-xs"
                  value={filters.searchQuery || ''}
                  onChange={e => setFiltersCompat(prev => ({ ...prev, searchQuery: e.target.value }))}
                  placeholder="Match, équipe, marché, ligue ou identifiant…"
                />
              </div>

              {/* Bouton LIVE estimé (convention canonique 0–115 min après kickoff_utc) */}
              <button
                type="button"
                aria-pressed={Boolean(filters.liveEstimatedOnly)}
                onClick={() => setFiltersCompat(prev => ({ ...prev, liveEstimatedOnly: !prev.liveEstimatedOnly }))}
                title={`Fenêtre conventionnelle LIVE estimé (0 à ${ESTIMATED_LIVE_WINDOW_MINUTES} min après coup d'envoi · consultation temporelle uniquement). ${totalLiveTicketsCount} ticket(s) au total dans le pool.`}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  filters.liveEstimatedOnly
                    ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                    : liveWhatIfCount > 0
                      ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/35 hover:bg-rose-500/20'
                      : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)] border-[var(--pi-border-subtle)] hover:text-[var(--pi-text-primary)]'
                }`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  {liveWhatIfCount > 0 && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      filters.liveEstimatedOnly ? 'bg-white' : liveWhatIfCount > 0 ? 'bg-rose-500' : 'bg-slate-400'
                    }`}
                  />
                </span>
                <Radio size={12} />
                <span>LIVE estimé</span>
                <span className="font-mono text-[10.5px] opacity-90">({liveWhatIfCount})</span>
              </button>

              {/* Bouton Filtres avancés Master HUB */}
              <button
                type="button"
                onClick={() => drawerRef.current?.open()}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  activeFilterCount > 0
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40'
                    : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)] hover:border-emerald-500/40'
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Filtres HUB</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-[10px] leading-none">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Extension PI Light (Builder, Équipes, Bornes Prob/Cotes) */}
              <button
                type="button"
                aria-expanded={showLightExtras}
                onClick={() => setShowLightExtras(v => !v)}
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                  showLightExtras ||
                  (filters.selectedBuildStatuses?.length || 0) > 0 ||
                  (filters.selectedTeams?.length || 0) > 0 ||
                  filters.maxProbThreshold != null ||
                  filters.minOddsThreshold != null ||
                  filters.maxOddsThreshold != null
                    ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/40'
                    : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-secondary)] border-[var(--pi-border-subtle)] hover:text-[var(--pi-text-primary)]'
                }`}
              >
                <span>Critères PI Light</span>
              </button>

              {/* Tri */}
              <select
                aria-label="Trier les tickets"
                className="pi-control-field h-9 px-2.5 text-xs"
                value={filters.sortBy || 'canonical'}
                onChange={e => setFiltersCompat(prev => ({ ...prev, sortBy: e.target.value }))}
              >
                <option value="canonical">Ordre publié</option>
                <option value="mean_prob">Prob. moyenne ↓</option>
                <option value="min_prob">Prob. min jambe ↓</option>
                <option value="odds">Cote réf. ↓</option>
                <option value="legs">Nb jambes ↓</option>
                <option value="kickoff_asc">Coup d&apos;envoi ↑</option>
              </select>

              <div className="flex items-center gap-1.5 ml-auto shrink-0">
                {/* Mode Cartes / Table */}
                <div className="pi-segmented-group" role="radiogroup" aria-label="Mode affichage Tickets">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={viewMode === 'cards'}
                    data-selected={viewMode === 'cards' ? 'true' : 'false'}
                    onClick={() => setViewMode('cards')}
                    className="pi-segmented-btn"
                  >
                    <LayoutGrid size={11} /> Cartes
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={viewMode === 'table'}
                    data-selected={viewMode === 'table' ? 'true' : 'false'}
                    onClick={() => setViewMode('table')}
                    className="pi-segmented-btn"
                  >
                    <List size={11} /> Table
                  </button>
                </div>

                <span className="pi-cmd-sep hidden sm:inline-block" aria-hidden="true" />

                <PiDockModeControls
                  dockMode={dockMode}
                  dockCollapsed={dockCollapsed}
                  onSelectMode={handleSelectDockMode}
                  onToggleCollapsed={handleToggleDockCollapsed}
                  contextLabel="panneau de contrôle Tickets"
                />
              </div>
            </div>

            {/* Ligne 2 : Voies A/B/C & Multi-voies (compteurs dynamiques) + Popovers rapides du Master HUB */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--pi-border-subtle)]">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrer par voies PI Light">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mr-1">
                  Voies :
                </span>
                {['a', 'b', 'c'].map(code => {
                  const lm = getLightLaneMeta(code);
                  const selected = (filters.selectedLanes || []).includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={selected}
                      data-selected={selected ? 'true' : 'false'}
                      onClick={() => toggleLaneFilter(code)}
                      className="pi-filter-chip px-2 py-1 text-[11px] inline-flex items-center gap-1"
                    >
                      <span>{lm.shortLabel}</span>
                      <span className="font-mono text-[10px] opacity-75">({laneWhatIfCounts[code] ?? 0})</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={Boolean(filters.multiLaneOnly)}
                  data-selected={filters.multiLaneOnly ? 'true' : 'false'}
                  onClick={() => setFiltersCompat(prev => ({ ...prev, multiLaneOnly: !prev.multiLaneOnly }))}
                  className="pi-filter-chip px-2 py-1 text-[11px] inline-flex items-center gap-1"
                  title="Tickets uniques présents dans au moins 2 voies"
                >
                  <span>Multi-voies</span>
                  <span className="font-mono text-[10px] opacity-75">({multiLaneWhatIfCount})</span>
                </button>
              </div>

              <div className="h-4 w-px bg-[var(--pi-border-subtle)] hidden sm:block" />

              {/* Filtres rapides natifs du Master HUB (Marchés, Périmètres & horaires, Ligues, Structure, Combinés) */}
              <div className="flex-1 min-w-[260px]">
                <TicketDimensionControls
                  tickets={hubDrawerPool}
                  filters={filters}
                  setFilters={setFiltersCompat}
                  isTickets={true}
                  quick={true}
                  nowMs={nowMs}
                  isTicketLive={isLightTicketLive}
                  onReset={onResetFilters}
                  filteredResultsCount={filteredTickets.length}
                />
              </div>
            </div>

            {/* Ligne 2bis (dépliable) : Extensions PI Light (Statut Builder, Équipe, Bornes Probabilité & Cotes) */}
            {showLightExtras && (
              <div className="pt-2.5 border-t border-[var(--pi-border-subtle)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {meta.buildStatuses.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Statut Builder
                    </label>
                    <select
                      aria-label="Filtrer par statut Builder"
                      className="pi-control-field h-8 px-2 text-xs"
                      value={filters.selectedBuildStatuses?.[0] || ''}
                      onChange={e =>
                        setFiltersCompat(prev => ({
                          ...prev,
                          selectedBuildStatuses: e.target.value ? [e.target.value] : []
                        }))
                      }
                    >
                      <option value="">Tous statuts</option>
                      {meta.buildStatuses.map(st => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Équipe
                  </label>
                  <select
                    aria-label="Filtrer par équipe"
                    className="pi-control-field h-8 px-2 text-xs"
                    value={filters.selectedTeams?.[0] || ''}
                    onChange={e =>
                      setFiltersCompat(prev => ({
                        ...prev,
                        selectedTeams: e.target.value ? [e.target.value] : []
                      }))
                    }
                  >
                    <option value="">Toutes équipes ({meta.teams.length})</option>
                    {meta.teams.map(tm => (
                      <option key={tm} value={tm}>
                        {tm}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Prob. moyenne max (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    placeholder="Ex: 85"
                    className="pi-control-field h-8 px-2 text-xs font-mono"
                    value={typeof filters.maxProbThreshold === 'number' ? Math.round(filters.maxProbThreshold * 100) : ''}
                    onChange={e => {
                      const v = e.target.value;
                      setFiltersCompat(prev => ({
                        ...prev,
                        maxProbThreshold: v === '' ? null : Math.min(1, Math.max(0, Number(v) / 100))
                      }));
                    }}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Cote réf. min
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.05"
                    placeholder="Ex: 1.30"
                    className="pi-control-field h-8 px-2 text-xs font-mono"
                    value={filters.minOddsThreshold ?? ''}
                    onChange={e => {
                      const v = e.target.value;
                      setFiltersCompat(prev => ({
                        ...prev,
                        minOddsThreshold: v === '' ? null : Math.max(0, Number(v))
                      }));
                    }}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Cote réf. max
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.05"
                    placeholder="Ex: 2.50"
                    className="pi-control-field h-8 px-2 text-xs font-mono"
                    value={filters.maxOddsThreshold ?? ''}
                    onChange={e => {
                      const v = e.target.value;
                      setFiltersCompat(prev => ({
                        ...prev,
                        maxOddsThreshold: v === '' ? null : Math.max(0, Number(v))
                      }));
                    }}
                  />
                </div>
              </div>
            )}

            {/* Ligne 3 : Pastilles de critères actifs & réinitialisation */}
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
                <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)] mr-1">
                  {filteredTickets.length} / {items.length} tickets uniques
                </span>
                {activeChips.map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFiltersCompat(prev => chip.remove(prev))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-[11px] font-medium text-[var(--pi-text-primary)] hover:bg-emerald-500/20"
                  >
                    <span>{chip.label}</span>
                    <X size={10} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-[var(--pi-text-muted)] hover:text-rose-500"
                >
                  <RotateCcw size={10} /> Tout réinitialiser
                </button>
              </div>
            )}
              </div>
            )}
          </section>

          {/* Drawer avancé natif du Master HUB */}
          <ManagedTicketFilterDrawer
            ref={drawerRef}
            tab="strategies"
            tickets={hubDrawerPool}
            ticketFilters={filters}
            setTicketFilters={setFiltersCompat}
            onResetTicketFilters={onResetFilters}
            filteredTicketsCount={filteredTickets.length}
            nowMs={nowMs}
            isTicketLive={isLightTicketLive}
          />

          {viewMode === 'table' ? (
            <LightDataTable
              rows={tableRows}
              columns={tableColumns}
              resetKey={JSON.stringify(filters)}
              pageSize={25}
              selectedRowKey={focusedTicketId || null}
              onRowClick={row => onFocusTicket(row.ticket_id)}
              ariaLabel="Tableau des tickets proposés"
            />
          ) : filteredTickets.length === 0 ? (
            <PiWell className="p-8 text-center text-[var(--pi-text-muted)]">
              Aucun ticket ne correspond aux filtres sélectionnés.
            </PiWell>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {filteredTickets
                  .slice(cardPage * cardsPageSize, (cardPage + 1) * cardsPageSize)
                  .map(ticket => (
                    <LightNativeTicketWrapper
                      key={ticket.ticket_id}
                      ticket={ticket}
                      lanes={memberships[ticket.ticket_id] || []}
                      buildStatusesByLane={buildStatusesByTicketId.get(ticket.ticket_id)}
                      isLive={isLightTicketLive(ticket, nowMs)}
                      onReference={onReference}
                      highlighted={focusedTicketId === ticket.ticket_id}
                    />
                  ))}
              </div>

              {totalCardPages > 1 && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--pi-text-muted)]">
                  <span className="font-mono tabular-nums">
                    Affichage{' '}
                    <strong className="text-[var(--pi-text-primary)]">
                      {cardPage * cardsPageSize + 1}–{Math.min((cardPage + 1) * cardsPageSize, filteredTickets.length)}
                    </strong>{' '}
                    sur <strong className="text-[var(--pi-text-primary)]">{filteredTickets.length}</strong> tickets uniques
                  </span>
                  <div className="flex items-center gap-1.5">
                    <PiSecondaryButton disabled={cardPage === 0} onClick={() => setCardPage(p => Math.max(0, p - 1))}>
                      <ChevronLeft size={12} /> Précédent
                    </PiSecondaryButton>
                    <span className="px-2 font-mono">
                      {cardPage + 1} / {totalCardPages}
                    </span>
                    <PiSecondaryButton
                      disabled={cardPage + 1 >= totalCardPages}
                      onClick={() => setCardPage(p => Math.min(totalCardPages - 1, p + 1))}
                    >
                      Suivant <ChevronRight size={12} />
                    </PiSecondaryButton>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* SOUS-ONGLET 2 : RÉSULTATS BUILDER PAR VOIE */}
      {subTab === 'builds' && (
        <PiSurfacePanel className="p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {['all', 'a', 'b', 'c'].map(code => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={buildLaneFilter === code}
                  data-selected={buildLaneFilter === code ? 'true' : 'false'}
                  onClick={() => setBuildLaneFilter(code)}
                  className="pi-filter-chip px-2.5 py-1 text-[11px]"
                >
                  {code === 'all' ? 'Toutes voies' : getLightLaneMeta(code).shortLabel}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-[var(--pi-text-muted)]">
              Décisions Builder par voie (cliquez sur un match pour ouvrir le ticket natif).
            </span>
          </div>

          <LightDataTable
            rows={buildRows}
            columns={buildColumns}
            resetKey={buildLaneFilter}
            pageSize={25}
            ariaLabel="Résultats Builder par voie"
          />
        </PiSurfacePanel>
      )}

      {/* SOUS-ONGLET 3 : FILE DE PRIORITÉ PAR VOIE */}
      {subTab === 'lanes' && (
        <PiSurfacePanel className="p-3.5 flex flex-col gap-3">
          {!lanesData ? (
            <div className="py-8 text-center flex flex-col items-center gap-3">
              <TicketIcon size={20} className="text-[var(--pi-text-muted)]" />
              <div className="font-bold text-sm text-[var(--pi-text-primary)]">
                File de priorité ordonnée par voie
              </div>
              <p className="text-[11.5px] text-[var(--pi-text-muted)] max-w-lg">
                Ce catalogue ordonné des sélections éligibles par voie (A, B et C) est chargé à la demande pour préserver
                la réactivité de l&apos;interface.
              </p>
              <PiSecondaryButton disabled={loadingPath === 'catalogues/lanes.json'} onClick={onLoadLanes}>
                {loadingPath === 'catalogues/lanes.json' ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Chargement en cours…
                  </>
                ) : (
                  <>
                    <Download size={13} /> Charger la file de priorité par voie
                  </>
                )}
              </PiSecondaryButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {['a', 'b', 'c'].map(code => {
                const lm = getLightLaneMeta(code);
                const ordered = lanesData.ordered_bet_ids?.[code] || [];
                const size = 25;
                const page = lanePages[code] || 0;
                const maxPage = Math.max(0, Math.ceil(ordered.length / size) - 1);
                const slice = ordered.slice(page * size, (page + 1) * size);
                return (
                  <PiWell key={code} className="p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--pi-border-subtle)]">
                      <span className="font-extrabold text-[var(--pi-text-primary)]">{lm.label}</span>
                      <span className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">
                        {ordered.length} sélections
                      </span>
                    </div>

                    {slice.length === 0 ? (
                      <p className="text-[11px] text-[var(--pi-text-muted)] py-3">Aucune sélection dans cette voie.</p>
                    ) : (
                      <div className="divide-y divide-[var(--pi-border-subtle)]">
                        {slice.map((betId, i) => {
                          const rank = page * size + i + 1;
                          const leg = ticketIndexes.betsById.get(betId);
                          const linked = ticketIndexes.ticketsByBetId.get(betId) || [];
                          return (
                            <div key={`${code}-${betId}-${rank}`} className="py-2 flex flex-col gap-1">
                              <div className="flex items-start gap-2">
                                <span className="font-mono text-[10px] font-bold text-[var(--pi-text-dim)] w-7 shrink-0 pt-0.5">
                                  #{rank}
                                </span>
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  {leg ? (
                                    <>
                                      <LightMatchIdentity
                                        matchup={leg.Match}
                                        matchId={leg.Match_ID}
                                        league={leg.League}
                                        size="xs"
                                        showLeague={false}
                                        compact
                                      />
                                      <div className="text-[11px] font-semibold text-[var(--pi-text-secondary)]">
                                        {leg.Marche}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="font-medium text-[var(--pi-text-primary)]" title={betId}>
                                      {betLabel(betId)}
                                    </span>
                                  )}
                                  {linked.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                      {linked.map(t => (
                                        <button
                                          key={t.ticket_id}
                                          type="button"
                                          onClick={() => {
                                            onFocusTicket(t.ticket_id);
                                            setSubTab('tickets');
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] hover:border-sky-500/50 text-[10px] font-semibold text-sky-600 dark:text-sky-400"
                                          title={`Ouvrir le ticket (${t.ticket_id})`}
                                        >
                                          {getLightProductMeta(t.product_code).shortLabel}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {maxPage > 0 && (
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--pi-border-subtle)] text-[10.5px]">
                        <PiSecondaryButton
                          disabled={page === 0}
                          onClick={() => setLanePages(p => ({ ...p, [code]: Math.max(0, (p[code] || 0) - 1) }))}
                          className="px-2 py-0.5 text-[10.5px]"
                        >
                          Préc.
                        </PiSecondaryButton>
                        <span className="font-mono text-[var(--pi-text-muted)]">
                          {page + 1} / {maxPage + 1}
                        </span>
                        <PiSecondaryButton
                          disabled={page >= maxPage}
                          onClick={() => setLanePages(p => ({ ...p, [code]: Math.min(maxPage, (p[code] || 0) + 1) }))}
                          className="px-2 py-0.5 text-[10.5px]"
                        >
                          Suiv.
                        </PiSecondaryButton>
                      </div>
                    )}
                  </PiWell>
                );
              })}
            </div>
          )}
        </PiSurfacePanel>
      )}
    </div>
  );
}
