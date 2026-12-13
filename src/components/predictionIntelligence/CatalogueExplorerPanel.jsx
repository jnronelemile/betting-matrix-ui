import React, { useMemo, useState } from 'react';
import { Search, Download, ChevronDown, ChevronRight, Database } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import { formatReadableMarketLabel, getTierBadgeMeta } from '../../utils/predictionIntelligencePresentation';
import { classifyEventOrigin } from '../../utils/predictionIntelligenceExpertModels';

const PAGE_SIZE = 30;

export function CatalogueExplorerPanel({
  lane = 'b',
  catalogueState,
  onRequestLoad,
  requireExplicitOptIn = false
}) {
  const [query, setQuery] = useState('');
  const [matchFilter, setMatchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [expandedHub, setExpandedHub] = useState({});

  const doc = catalogueState?.data || null;
  const entries = useMemo(() => (Array.isArray(doc?.entries) ? doc.entries : []), [doc]);

  const matchOptions = useMemo(
    () => Array.from(new Set(entries.map((e) => e.event?.match_id).filter(Boolean))).sort(),
    [entries]
  );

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
        const hay = [
          ev.match_id,
          ev.market,
          ev.side,
          ev.direction,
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
  }, [entries, matchFilter, originFilter, statusFilter, query, lane]);

  if (!doc && !catalogueState?.loading && !catalogueState?.error) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center flex flex-col items-center gap-3 text-xs">
        <Database size={22} className="text-indigo-500" />
        <div className="font-bold text-slate-900 dark:text-white text-sm">
          {lane === 'c'
            ? 'Catalogue C complet — Chargement manuel à la demande (~4 Mo)'
            : 'Catalogue B — Confrontation HUB + Expert'}
        </div>
        <p className="text-slate-500 max-w-lg leading-relaxed">
          {requireExplicitOptIn
            ? "Pour préserver les performances desktop et mobile, catalogues/c.json n'est jamais chargé automatiquement. Cliquez ci-dessous pour charger, vérifier son empreinte SHA-256 et explorer les entrées paginées."
            : 'Cliquez ci-dessous pour charger et vérifier catalogues/b.json depuis index.json.'}
        </p>
        <button
          type="button"
          onClick={() => onRequestLoad?.()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors"
        >
          <Download size={14} />
          <span>{lane === 'c' ? 'Charger le catalogue C complet' : 'Charger le catalogue B'}</span>
        </button>
      </div>
    );
  }

  if (catalogueState?.loading) {
    return (
      <div className="flex flex-col items-center justify-center py-14 gap-3 text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">
          Chargement &amp; vérification SHA-256 de catalogues/{lane}.json...
        </span>
      </div>
    );
  }

  if (catalogueState?.error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
        <span>{catalogueState.error}</span>
        <button
          type="button"
          onClick={() => onRequestLoad?.()}
          className="px-3 py-1 rounded bg-rose-600 text-white font-semibold shrink-0"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
              Catalogue {lane.toUpperCase()} ({filtered.length} / {entries.length})
            </span>
            {catalogueState?.integrity && (
              <Badge variant={catalogueState.integrity.status === 'VERIFIED' ? 'success' : 'warning'}>
                SHA-256: {catalogueState.integrity.status}
              </Badge>
            )}
          </div>
          <span className="font-mono text-[10.5px] text-slate-500">
            LOCAL_PROPOSALS_ONLY · Lecture seule
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Match, marché, bet_id, verdict..."
              className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <select
            value={matchFilter}
            onChange={(e) => {
              setMatchFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label="Filtrer catalogue par match"
            className="h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs max-w-[240px]"
          >
            <option value="ALL">Tous les matchs ({matchOptions.length})</option>
            {matchOptions.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label="Filtrer catalogue par statut"
            className="h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          >
            <option value="ALL">{lane === 'b' ? 'Confrontation: Toutes' : 'Découverte C: Toutes'}</option>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={originFilter}
            onChange={(e) => {
              setOriginFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label="Filtrer catalogue par origine"
            className="h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          >
            <option value="ALL">Origine: Toutes</option>
            <option value="NATIVE">NATIF</option>
            <option value="POISSON_DERIVED">POISSON_DERIVED</option>
          </select>
        </div>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {filtered.slice(0, visibleLimit).map((item, idx) => {
          const ev = item.event || {};
          const prob = formatNativeProbability(ev.probability);
          const origin = classifyEventOrigin(ev.probabilistic_stage, ev.parameter_provenance);
          const tier = item.judgment?.support ? getTierBadgeMeta(item.judgment.support) : null;
          const rowKey = `${item.generation_id || ''}-${item.event_id || idx}-${ev.match_id || ''}`;
          const hubOpen = Boolean(expandedHub[rowKey]);

          return (
            <div key={rowKey} className="p-3 flex flex-col gap-1.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {ev.match_id} · {formatReadableMarketLabel(ev.market)} ({ev.side} {ev.direction}{' '}
                    {ev.line !== null && ev.line !== undefined ? ev.line : ''})
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 flex flex-wrap gap-x-2.5 gap-y-0.5">
                    <span>{item.event_id}</span>
                    <span>{ev.probabilistic_stage}</span>
                    <span>prob: {prob.percentText}</span>
                    <span>review: {item.review_status}</span>
                    <span>adm: {item.admission}</span>
                    {item.bet_id && <span>bet_id: {item.bet_id}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  <Badge variant={origin === 'POISSON_DERIVED' ? 'warning' : 'default'}>{origin}</Badge>
                  {lane === 'b' && item.expert_confrontation && (
                    <Badge variant="info">{item.expert_confrontation}</Badge>
                  )}
                  {lane === 'c' && item.discovery_admission?.decision && (
                    <Badge variant={item.discovery_admission.decision === 'SELECTED' ? 'success' : item.discovery_admission.decision === 'QUALIFIED' ? 'warning' : 'danger'}>
                      {item.discovery_admission.decision}
                    </Badge>
                  )}
                  {tier && (
                    <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${tier.className}`}>
                      {item.judgment.support}
                    </span>
                  )}
                </div>
              </div>

              <div className="font-mono text-[10px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                <span>cutoff_elig: {String(item.eligible_at_generation_cutoff)}</span>
                <span>consult_elig: {String(item.eligible_at_consultation)}</span>
                <span>outside_hub: {String(item.outside_verified_hub_pool)}</span>
                {item.profiles?.length > 0 && <span>profils: {item.profiles.join(', ')}</span>}
              </div>

              {item.judgment?.verdict && (
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{item.judgment.verdict}</p>
              )}

              {item.hub && (
                <div>
                  <button
                    type="button"
                    onClick={() => setExpandedHub((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }))}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {hubOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    <span>Trace pipeline HUB</span>
                  </button>
                  {hubOpen && (
                    <div className="mt-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                      {Object.entries(item.hub).map(([stage, val]) => (
                        <div key={stage} className="truncate">
                          <strong>{stage}:</strong>{' '}
                          {typeof val === 'object' && val !== null
                            ? `obs=${String(val.observed)} ver=${String(val.verified)}`
                            : String(val)}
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

      {visibleLimit < filtered.length && (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            className="w-full py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Afficher {Math.min(PAGE_SIZE, filtered.length - visibleLimit)} entrées supplémentaires ({filtered.length - visibleLimit} restantes)
          </button>
        </div>
      )}
    </div>
  );
}

export default CatalogueExplorerPanel;
