import React, { useMemo, useState } from 'react';
import { Database, Download, Search } from 'lucide-react';
import { getLeagueDisplayName } from '../../utils/teamLogos';
import { formatEnumLabel } from '../../utils/predictionIntelligenceLoader';
import {
  formatDiscoveryAdmissionLabel,
  formatExpertConfrontationLabel,
  formatPlainProbabilityPercent,
  formatReadableMarketLabel,
  mapTierToAnalyticalTone
} from '../../utils/predictionIntelligencePresentation';
import {
  classifyEventOrigin,
  resolveCanonicalMatchIdentity
} from '../../utils/predictionIntelligenceExpertModels';
import {
  PiAnalyticalBadge,
  PiDisclosureButton,
  PiLocalProposalBadge,
  PiNativeProbability,
  PiOperationalBadge,
  PiPrimaryButton,
  PiResolvedMatchIdentity,
  PiSecondaryButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

const PAGE_SIZE = 30;

function shortHash(value, len = 14) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

function CatalogueAdmissionBadge({ lane, item }) {
  if (lane === 'b') {
    const adm = item.admission || null;
    if (!adm) return <span className="text-[var(--pi-text-dim)]">—</span>;
    if (adm === 'VERIFIED_EXACT_ADMISSION') {
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-bold border whitespace-nowrap"
          style={{
            color: 'var(--pi-st-strong-text)',
            backgroundColor: 'var(--pi-st-strong-bg)',
            borderColor: 'var(--pi-st-strong-bd)'
          }}
          title={adm}
        >
          Admis HUB
        </span>
      );
    }
    if (adm === 'EXACT_EVENT_NOT_ADMITTED') {
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-semibold border whitespace-nowrap"
          style={{
            color: 'var(--pi-text-secondary)',
            backgroundColor: 'var(--pi-bg-well)',
            borderColor: 'var(--pi-border-subtle)'
          }}
          title={adm}
        >
          Non admis HUB
        </span>
      );
    }
    if (adm === 'VERIFIED_CATALOGUE_UNAVAILABLE') {
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-semibold border whitespace-nowrap"
          style={{
            color: 'var(--pi-text-muted)',
            backgroundColor: 'var(--pi-bg-well)',
            borderColor: 'var(--pi-border-subtle)'
          }}
          title={adm}
        >
          Cat. non vérifié
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-mono border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-secondary)] whitespace-nowrap">
        {adm}
      </span>
    );
  }

  const decision = item.discovery_admission?.decision || null;
  if (!decision || decision === 'NO_DISCOVERY_ADMISSION') {
    return (
      <span
        className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-medium border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)] whitespace-nowrap"
        title="NO_DISCOVERY_ADMISSION — Absence d'admission C (distinct d'un refus)"
      >
        {formatDiscoveryAdmissionLabel('NO_DISCOVERY_ADMISSION')}
      </span>
    );
  }
  if (decision === 'SELECTED') {
    return <PiLocalProposalBadge title={decision}>{formatDiscoveryAdmissionLabel(decision)}</PiLocalProposalBadge>;
  }
  if (decision === 'QUALIFIED') {
    return <PiWarningBadge title={decision}>{formatDiscoveryAdmissionLabel(decision)}</PiWarningBadge>;
  }
  if (decision === 'EXPIRED_AFTER_SELECTION') {
    return (
      <PiWarningBadge title={decision}>
        {formatDiscoveryAdmissionLabel(decision)}
      </PiWarningBadge>
    );
  }
  return <PiOperationalBadge tone="refuse" title={decision}>{formatDiscoveryAdmissionLabel(decision)}</PiOperationalBadge>;
}

function CatalogueExpertVerdict({ lane, item }) {
  const support = item.judgment?.support || null;
  const prefersAlt = lane === 'b' && item.expert_confrontation === 'PREFERS_ALTERNATIVE';

  if (support) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        <PiAnalyticalBadge tone={mapTierToAnalyticalTone(support)}>
          {formatEnumLabel(support)}
        </PiAnalyticalBadge>
        {prefersAlt && (
          <PiWarningBadge title="Confrontation experte : PREFERS_ALTERNATIVE">
            Préfère alt.
          </PiWarningBadge>
        )}
      </div>
    );
  }
  return (
    <span className="text-[11px] text-[var(--pi-text-dim)]" title={item.review_status || ''}>
      {item.review_status === 'NOT_REVIEWED' ? 'Non revu' : item.review_status || 'Non revu'}
    </span>
  );
}

export function CatalogueExplorerPanel({
  lane = 'b',
  catalogueState,
  matchRegistry = null,
  onRequestLoad,
  requireExplicitOptIn = false
}) {
  const [query, setQuery] = useState('');
  const [matchFilter, setMatchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [expandedDetail, setExpandedDetail] = useState({});

  const doc = catalogueState?.data || null;
  const entries = useMemo(() => (Array.isArray(doc?.entries) ? doc.entries : []), [doc]);

  const matchOptions = useMemo(() => {
    const ids = Array.from(new Set(entries.map((e) => e.event?.match_id).filter(Boolean)));
    return ids
      .map((id) => {
        const identity = resolveCanonicalMatchIdentity(matchRegistry, id);
        return {
          id,
          label: identity.status === 'RESOLVED' && identity.matchup ? identity.matchup : id
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }));
  }, [entries, matchRegistry]);

  const statusOptions = useMemo(() => {
    if (lane === 'b') {
      return Array.from(new Set(entries.map((e) => e.expert_confrontation).filter(Boolean))).sort();
    }
    return ['SELECTED', 'QUALIFIED', 'REFUSED', 'EXPIRED_AFTER_SELECTION', 'NO_DISCOVERY_ADMISSION'];
  }, [entries, lane]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      const ev = e.event || {};
      if (matchFilter !== 'ALL' && ev.match_id !== matchFilter) return false;
      if (originFilter !== 'ALL') {
        const origin = classifyEventOrigin(ev.probabilistic_stage, ev.parameter_provenance);
        if (origin !== originFilter) return false;
      }
      if (statusFilter !== 'ALL') {
        if (lane === 'b') {
          if (e.expert_confrontation !== statusFilter) return false;
        } else {
          const dec = e.discovery_admission?.decision || 'NO_DISCOVERY_ADMISSION';
          if (dec !== statusFilter) return false;
        }
      }
      if (q) {
        const identity = resolveCanonicalMatchIdentity(matchRegistry, ev.match_id);
        const hay = [
          ev.match_id,
          identity?.matchup,
          identity?.league,
          ev.market,
          formatReadableMarketLabel(ev.market),
          ev.side,
          ev.direction,
          ev.team,
          ev.line !== null && ev.line !== undefined ? String(ev.line) : '',
          e.event_id,
          e.bet_id,
          e.judgment?.verdict
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, matchFilter, originFilter, statusFilter, query, lane, matchRegistry]);

  if (!doc && !catalogueState?.loading && !catalogueState?.error) {
    return (
      <div className="pi-panel p-6 text-center flex flex-col items-center gap-3 text-xs">
        <Database size={22} style={{ color: 'var(--pi-dom-tickets)' }} aria-hidden="true" />
        <div className="font-bold text-[var(--pi-text-primary)] text-sm">
          {lane === 'c'
            ? 'Catalogue C complet — Chargement manuel à la demande (~4 Mo)'
            : 'Catalogue B — Confrontation HUB + Expert'}
        </div>
        <p className="text-[var(--pi-text-muted)] max-w-lg leading-relaxed">
          {requireExplicitOptIn
            ? "Pour préserver les performances desktop et mobile, catalogues/c.json n'est jamais chargé automatiquement. Cliquez ci-dessous pour charger, vérifier son empreinte SHA-256 et explorer les entrées paginées."
            : 'Cliquez ci-dessous pour charger et vérifier catalogues/b.json depuis index.json.'}
        </p>
        <PiPrimaryButton onClick={() => onRequestLoad?.()} className="px-4 py-2">
          <Download size={14} aria-hidden="true" />
          <span>{lane === 'c' ? 'Charger le catalogue C complet' : 'Charger le catalogue B'}</span>
        </PiPrimaryButton>
      </div>
    );
  }

  if (catalogueState?.loading) {
    return (
      <div className="pi-panel flex flex-col items-center justify-center py-14 gap-3 text-[var(--pi-text-muted)]">
        <div className="w-5 h-5 border-2 border-[var(--pi-tab-active)] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">
          Chargement &amp; vérification SHA-256 de catalogues/{lane}.json...
        </span>
      </div>
    );
  }

  if (catalogueState?.error) {
    return (
      <div className="pi-panel p-4 border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
        <span>{catalogueState.error}</span>
        <PiSecondaryButton onClick={() => onRequestLoad?.()} className="shrink-0">
          Réessayer
        </PiSecondaryButton>
      </div>
    );
  }

  return (
    <section className="pi-panel overflow-hidden flex flex-col text-xs">
      {/* En-tête & barre de filtres */}
      <div className="p-3 border-b border-[var(--pi-border-subtle)] flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
              Catalogue {lane.toUpperCase()} — {lane === 'b' ? 'Confrontation HUB + Expert' : 'Exploration complète'}
            </h3>
            <span className="font-mono tabular-nums text-[11px] text-[var(--pi-text-muted)]">
              ({filtered.length} / {entries.length})
            </span>
            {catalogueState?.integrity && (
              <PiOperationalBadge tone={catalogueState.integrity.status === 'VERIFIED' ? 'retain' : 'none'}>
                SHA-256 : {catalogueState.integrity.status}
              </PiOperationalBadge>
            )}
          </div>
          <PiLocalProposalBadge>LOCAL_PROPOSALS_ONLY · Lecture seule</PiLocalProposalBadge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Match, marché, verdict, bet_id..."
              aria-label={`Rechercher dans le catalogue ${lane.toUpperCase()}`}
              className="pi-control-field w-full h-8 pl-8 pr-2.5 text-xs placeholder:text-[var(--pi-text-dim)]"
            />
          </div>

          <select
            value={matchFilter}
            onChange={(e) => {
              setMatchFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label="Filtrer catalogue par match"
            className="pi-control-field h-8 px-2 text-xs max-w-[240px]"
          >
            <option value="ALL">Tous les matchs ({matchOptions.length})</option>
            {matchOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label="Filtrer catalogue par statut"
            className="pi-control-field h-8 px-2 text-xs"
          >
            <option value="ALL">{lane === 'b' ? 'Confrontation : Toutes' : 'Découverte C : Toutes'}</option>
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {lane === 'b' ? formatExpertConfrontationLabel(s) : formatDiscoveryAdmissionLabel(s)}
              </option>
            ))}
          </select>

          <select
            value={originFilter}
            onChange={(e) => {
              setOriginFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label="Filtrer catalogue par origine"
            className="pi-control-field h-8 px-2 text-xs"
          >
            <option value="ALL">Origine : Toutes</option>
            <option value="NATIVE">NATIF</option>
            <option value="POISSON_DERIVED">POISSON_DERIVED</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-[var(--pi-text-muted)]">
          Aucune entrée ne correspond aux filtres sélectionnés.
        </div>
      ) : (
        <>
          {/* Table Desktop compacte et dédupliquée */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="pi-table-head text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-2 px-3">Match &amp; Marché</th>
                  <th className="py-2 px-3 text-right">Prob. native</th>
                  <th className="py-2 px-3">{lane === 'b' ? 'Admission HUB' : 'Admission C'}</th>
                  <th className="py-2 px-3">Verdict expert</th>
                  <th className="py-2 px-3 text-right">Trace &amp; N4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                {filtered.slice(0, visibleLimit).map((item, idx) => {
                  const ev = item.event || {};
                  const origin = classifyEventOrigin(ev.probabilistic_stage, ev.parameter_provenance);
                  const identity = resolveCanonicalMatchIdentity(matchRegistry, ev.match_id);
                  const rowKey = `${item.generation_id || ''}-${item.event_id || idx}-${ev.match_id || ''}`;
                  const detailOpen = Boolean(expandedDetail[rowKey]);

                  return (
                    <React.Fragment key={rowKey}>
                      <tr className="pi-table-row align-top">
                        <td className="py-2.5 px-3 max-w-[460px]">
                          <PiResolvedMatchIdentity
                            identity={identity}
                            rawMatchId={ev.match_id}
                            leagueLabel={identity.league ? getLeagueDisplayName(identity.league) : null}
                            size="xs"
                            compact
                          />
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pi-text-secondary)]">
                            <span>{formatReadableMarketLabel(ev.market)}</span>
                            <span className="font-mono text-[10.5px] text-[var(--pi-text-primary)]">
                              · {ev.side} {ev.direction}{ev.line !== null && ev.line !== undefined ? ` ${ev.line}` : ''}
                            </span>
                            {ev.team && <span className="text-[var(--pi-text-muted)]">({ev.team})</span>}
                            {origin === 'POISSON_DERIVED' && (
                              <PiWarningBadge>POISSON_DERIVED</PiWarningBadge>
                            )}
                          </div>
                          {item.judgment?.verdict && (
                            <p className="mt-1 text-[11px] text-[var(--pi-text-muted)] leading-snug">
                              {item.judgment.verdict}
                            </p>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <PiNativeProbability
                            valueText={formatPlainProbabilityPercent(ev.probability)}
                            rawTitle={ev.probability !== undefined ? String(ev.probability) : undefined}
                          />
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <CatalogueAdmissionBadge lane={lane} item={item} />
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <CatalogueExpertVerdict lane={lane} item={item} />
                        </td>

                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <PiDisclosureButton
                            expanded={detailOpen}
                            onClick={() =>
                              setExpandedDetail((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }))
                            }
                            className="text-[11px]"
                          >
                            {item.hub ? 'HUB & N4' : 'Détails N4'}
                          </PiDisclosureButton>
                        </td>
                      </tr>

                      {detailOpen && (
                        <tr className="bg-[var(--pi-bg-well)]">
                          <td colSpan={5} className="px-3 py-2.5">
                            <div className="flex flex-col gap-2 font-mono text-[10.5px] text-[var(--pi-text-muted)] break-all">
                              <div className="flex flex-wrap gap-x-4 gap-y-1">
                                <span>event_id : <strong className="text-[var(--pi-text-primary)]">{item.event_id || '—'}</strong></span>
                                <span>stage : {ev.probabilistic_stage || '—'}</span>
                                <span>origin : {origin}</span>
                                <span>review : {item.review_status || '—'}</span>
                                <span>admission : {item.admission || '—'}</span>
                                {lane === 'c' && (
                                  <span>
                                    discovery_admission : {item.discovery_admission?.decision || 'NO_DISCOVERY_ADMISSION'}
                                  </span>
                                )}
                                {lane === 'b' && item.expert_confrontation && (
                                  <span>expert_confrontation : {item.expert_confrontation}</span>
                                )}
                                {item.bet_id && <span>bet_id : {item.bet_id}</span>}
                              </div>
                              <div className="flex flex-wrap gap-x-4 gap-y-1">
                                <span>cutoff_elig : {String(item.eligible_at_generation_cutoff)}</span>
                                <span>consult_elig : {String(item.eligible_at_consultation)}</span>
                                <span>outside_hub : {String(item.outside_verified_hub_pool)}</span>
                                {item.profiles?.length > 0 && <span>profils : {item.profiles.join(', ')}</span>}
                              </div>
                              {item.hub && (
                                <div className="pt-1.5 border-t border-[var(--pi-border-subtle)] grid grid-cols-2 md:grid-cols-3 gap-1.5 text-[10px]">
                                  {Object.entries(item.hub).map(([stage, val]) => (
                                    <div key={stage} className="truncate">
                                      <strong className="text-[var(--pi-text-secondary)]">{stage} :</strong>{' '}
                                      {typeof val === 'object' && val !== null
                                        ? `obs=${String(val.observed)} ver=${String(val.verified)}`
                                        : String(val)}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cartes Mobile / Tablette */}
          <div className="lg:hidden pi-divider-list">
            {filtered.slice(0, visibleLimit).map((item, idx) => {
              const ev = item.event || {};
              const origin = classifyEventOrigin(ev.probabilistic_stage, ev.parameter_provenance);
              const identity = resolveCanonicalMatchIdentity(matchRegistry, ev.match_id);
              const rowKey = `${item.generation_id || ''}-${item.event_id || idx}-${ev.match_id || ''}`;
              const detailOpen = Boolean(expandedDetail[rowKey]);

              return (
                <div key={rowKey} className="p-3 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <PiResolvedMatchIdentity
                        identity={identity}
                        rawMatchId={ev.match_id}
                        leagueLabel={identity.league ? getLeagueDisplayName(identity.league) : null}
                        size="xs"
                        compact
                      />
                      <div className="text-[11px] text-[var(--pi-text-secondary)]">
                        {formatReadableMarketLabel(ev.market)} ·{' '}
                        <span className="font-mono text-[10.5px]">
                          {ev.side} {ev.direction}{ev.line !== null && ev.line !== undefined ? ` ${ev.line}` : ''}
                        </span>
                      </div>
                    </div>
                    <PiNativeProbability
                      valueText={formatPlainProbabilityPercent(ev.probability)}
                      rawTitle={ev.probability !== undefined ? String(ev.probability) : undefined}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <CatalogueAdmissionBadge lane={lane} item={item} />
                    <CatalogueExpertVerdict lane={lane} item={item} />
                    {origin === 'POISSON_DERIVED' && <PiWarningBadge>POISSON_DERIVED</PiWarningBadge>}
                  </div>

                  {item.judgment?.verdict && (
                    <p className="text-[11px] text-[var(--pi-text-muted)] leading-snug">{item.judgment.verdict}</p>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[var(--pi-text-dim)] truncate">
                      {item.event_id} {item.bet_id ? `· ${shortHash(item.bet_id, 12)}` : ''}
                    </span>
                    <PiDisclosureButton
                      expanded={detailOpen}
                      onClick={() =>
                        setExpandedDetail((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }))
                      }
                      className="text-[10.5px] py-0.5"
                    >
                      {item.hub ? 'HUB & N4' : 'Détails N4'}
                    </PiDisclosureButton>
                  </div>

                  {detailOpen && (
                    <PiWell className="p-2 font-mono text-[10px] text-[var(--pi-text-muted)] flex flex-col gap-1 break-all">
                      <div>
                        stage : {ev.probabilistic_stage || '—'} · review : {item.review_status || '—'}
                        {lane === 'c' && ` · discovery_admission : ${item.discovery_admission?.decision || 'NO_DISCOVERY_ADMISSION'}`}
                        {lane === 'b' && item.expert_confrontation && ` · expert_confrontation : ${item.expert_confrontation}`}
                      </div>
                      <div>cutoff_elig : {String(item.eligible_at_generation_cutoff)} · consult_elig : {String(item.eligible_at_consultation)} · outside_hub : {String(item.outside_verified_hub_pool)}</div>
                      {item.hub && (
                        <div className="pt-1 border-t border-[var(--pi-border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-1">
                          {Object.entries(item.hub).map(([stage, val]) => (
                            <div key={stage}>
                              <strong>{stage} :</strong>{' '}
                              {typeof val === 'object' && val !== null
                                ? `obs=${String(val.observed)} ver=${String(val.verified)}`
                                : String(val)}
                            </div>
                          ))}
                        </div>
                      )}
                    </PiWell>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {visibleLimit < filtered.length && (
        <div className="p-3 border-t border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]">
          <PiSecondaryButton
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            className="w-full py-2"
          >
            Afficher {Math.min(PAGE_SIZE, filtered.length - visibleLimit)} entrées supplémentaires ({filtered.length - visibleLimit} restantes)
          </PiSecondaryButton>
        </div>
      )}
    </section>
  );
}

export default CatalogueExplorerPanel;
