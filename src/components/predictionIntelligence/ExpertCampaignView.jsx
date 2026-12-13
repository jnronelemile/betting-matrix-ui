import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  Search,
  ChevronDown,
  ChevronRight,
  Eye,
  ArrowUpRight,
  Layers,
  CheckCircle2,
  Clock,
  Lock,
  MinusCircle
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { getLeagueDisplayName } from '../../utils/teamLogos';
import { filterCoverageMatches } from '../../utils/predictionIntelligenceExpertModels';

export const COVERAGE_STATUS_META = {
  COMPOSED: {
    label: 'COMPOSED',
    shortLabel: 'Composé',
    variant: 'success',
    description: 'Revue scellée et intégrée dans une génération A/B/C vérifiée.'
  },
  SEALED_NOT_COMPOSED: {
    label: 'SEALED_NOT_COMPOSED',
    shortLabel: 'Scellé (non composé)',
    variant: 'warning',
    description: 'Revue experte scellée, en attente de composition A/B/C.'
  },
  PENDING_IN_SCOPE: {
    label: 'PENDING_IN_SCOPE',
    shortLabel: 'En attente (scope)',
    variant: 'info',
    description: 'Dans le périmètre de campagne, non encore examiné (jamais assimilé à un rejet).'
  },
  OUTSIDE_SCOPE: {
    label: 'OUTSIDE_SCOPE',
    shortLabel: 'Hors périmètre',
    variant: 'default',
    description: 'Hors périmètre de la campagne experte (analyse déterministe disponible uniquement).'
  }
};

function shortHash(value, len = 10) {
  if (!value || typeof value !== 'string') return '—';
  return value.length > len ? `${value.slice(0, len)}…` : value;
}

function formatTrivalentBool(value) {
  if (value === true) return 'OUI (true)';
  if (value === false) return 'NON (false)';
  return 'Non évalué (null)';
}

export function ExpertCampaignView({
  coverageState,
  campaignWarnings = [],
  onRetryCoverage,
  onOpenMatchReview,
  onOpenMatchInExplorer
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [leagueFilter, setLeagueFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [showWaves, setShowWaves] = useState(false);

  const coverageDoc = coverageState?.data || null;
  const integrity = coverageState?.integrity || null;

  const leagues = useMemo(() => {
    const matches = coverageDoc?.matches || [];
    return Array.from(new Set(matches.map((m) => m.league_slug).filter(Boolean))).sort();
  }, [coverageDoc]);

  const filteredMatches = useMemo(
    () =>
      filterCoverageMatches(coverageDoc?.matches || [], {
        status: statusFilter,
        leagueSlug: leagueFilter,
        query
      }),
    [coverageDoc, statusFilter, leagueFilter, query]
  );

  if (coverageState?.loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">Chargement de la couverture experte...</span>
      </div>
    );
  }

  if (coverageState?.error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-bold uppercase tracking-wider">Erreur de chargement coverage.json</div>
          <div className="mt-0.5">{coverageState.error}</div>
        </div>
        {onRetryCoverage && (
          <button
            type="button"
            onClick={onRetryCoverage}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0 self-start sm:self-auto"
          >
            Réessayer
          </button>
        )}
      </div>
    );
  }

  if (!coverageDoc) return null;

  const counts = coverageDoc.counts || {};
  const runMatches = counts.run_matches ?? 0;
  const inScope = counts.in_campaign_scope ?? 0;
  const composed = counts.composed_in_generations ?? 0;
  const sealedNotComposed = counts.sealed_not_composed ?? 0;
  const pendingInScope = counts.pending_in_scope ?? 0;
  const outsideScope = counts.outside_scope ?? 0;
  const expertSealed = counts.expert_sealed ?? 0;

  const denom = Math.max(1, runMatches);
  const profile = coverageDoc.campaign_profile || null;
  const waves = Array.isArray(coverageDoc.waves) ? coverageDoc.waves : [];
  const subScopes = Array.isArray(coverageDoc.sub_scopes) ? coverageDoc.sub_scopes : [];

  const allWarnings = Array.from(
    new Set([
      ...campaignWarnings,
      ...(profile?.environment === 'CODEX' ? ['ISOLATION_UNVERIFIED'] : [])
    ])
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Bandeau gouvernance campagne experte */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert size={15} className="text-amber-500 shrink-0" />
            <span className="font-extrabold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
              Campagne Experte — Couverture &amp; Gouvernance
            </span>
            <Badge variant="default">decision_authority: NONE</Badge>
            {integrity && (
              <Badge variant={integrity.status === 'VERIFIED' ? 'success' : 'warning'}>
                SHA-256: {integrity.status}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {allWarnings.map((w) => (
              <span
                key={w}
                className="px-2 py-0.5 rounded bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold"
              >
                {w}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
          <div className="truncate" title={coverageDoc.campaign_scope_id || 'Aucun'}>
            <span className="text-slate-400">scope_id: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {shortHash(coverageDoc.campaign_scope_id, 14)}
            </strong>
          </div>
          <div className="truncate">
            <span className="text-slate-400">résolution: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {coverageDoc.scope_resolution_method || 'NONE'}
            </strong>
          </div>
          <div className="truncate">
            <span className="text-slate-400">consultation_utc: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {coverageDoc.consultation_utc || '—'}
            </strong>
          </div>
          <div className="truncate">
            <span className="text-slate-400">profil: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {profile
                ? `${profile.environment || '?'} · ${profile.provider || '?'}/${profile.model || '?'} (${profile.effort || '?'})`
                : 'Aucun profil de campagne'}
            </strong>
          </div>
        </div>

        {expertSealed === 0 && (
          <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-900 dark:text-sky-200 text-xs">
            <strong>Campagne experte vide ou non démarrée :</strong> aucune revue experte scellée n&apos;est présente dans ce snapshot consolidé ({inScope} match(s) en scope sur {runMatches} matchs du RUN). L&apos;analyse déterministe reste intégralement consultable dans l&apos;Explorateur.
          </div>
        )}
      </div>

      {/* 4 états strictement disjoints de couverture */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          {
            key: 'COMPOSED',
            count: composed,
            icon: <CheckCircle2 size={14} className="text-emerald-500" />,
            accent: 'border-emerald-500/30 bg-emerald-500/5'
          },
          {
            key: 'SEALED_NOT_COMPOSED',
            count: sealedNotComposed,
            icon: <Lock size={14} className="text-amber-500" />,
            accent: 'border-amber-500/30 bg-amber-500/5'
          },
          {
            key: 'PENDING_IN_SCOPE',
            count: pendingInScope,
            icon: <Clock size={14} className="text-sky-500" />,
            accent: 'border-sky-500/30 bg-sky-500/5'
          },
          {
            key: 'OUTSIDE_SCOPE',
            count: outsideScope,
            icon: <MinusCircle size={14} className="text-slate-400" />,
            accent: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
          }
        ].map((tile) => {
          const meta = COVERAGE_STATUS_META[tile.key];
          const active = statusFilter === tile.key;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === tile.key ? 'ALL' : tile.key))}
              className={`text-left rounded-xl p-3 border transition-all flex flex-col gap-1.5 ${tile.accent} ${
                active
                  ? 'ring-2 ring-emerald-500 border-emerald-500'
                  : 'hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 truncate">
                  {meta.label}
                </span>
                {tile.icon}
              </div>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-xl font-extrabold text-slate-900 dark:text-white">{tile.count}</span>
                <span className="text-[11px] text-slate-500">/ {runMatches}</span>
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug">
                {meta.shortLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Barre de répartition proportionnelle + rappel de non-rejet */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col gap-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-400 font-mono">
          <span>
            Scope campagne : <strong className="text-slate-900 dark:text-white">{inScope}</strong> / {runMatches} matchs · Revues scellées : <strong className="text-slate-900 dark:text-white">{expertSealed}</strong> ({composed} composés + {sealedNotComposed} non composés)
          </span>
          <span className="text-[10.5px] font-sans text-slate-500">
            Un match PENDING_IN_SCOPE ou OUTSIDE_SCOPE n&apos;est jamais un rejet expert.
          </span>
        </div>
        <div className="w-full h-2 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
          <div style={{ width: `${(composed / denom) * 100}%` }} className="bg-emerald-500" title={`COMPOSED: ${composed}`} />
          <div style={{ width: `${(sealedNotComposed / denom) * 100}%` }} className="bg-amber-500" title={`SEALED_NOT_COMPOSED: ${sealedNotComposed}`} />
          <div style={{ width: `${(pendingInScope / denom) * 100}%` }} className="bg-sky-500" title={`PENDING_IN_SCOPE: ${pendingInScope}`} />
          <div style={{ width: `${(outsideScope / denom) * 100}%` }} className="bg-slate-300 dark:bg-slate-700" title={`OUTSIDE_SCOPE: ${outsideScope}`} />
        </div>
      </div>

      {/* Vagues & Sous-scopes (repliable) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 shadow-sm text-xs">
        <button
          type="button"
          onClick={() => setShowWaves((prev) => !prev)}
          aria-expanded={showWaves}
          className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400"
        >
          {showWaves ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Layers size={13} />
          <span>Vagues ({waves.length}) &amp; Sous-scopes ({subScopes.length})</span>
        </button>

        {showWaves && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Vagues de campagne</div>
              {waves.length === 0 ? (
                <div className="text-[11px] text-slate-500 italic">Aucune vague enregistrée.</div>
              ) : (
                waves.map((w) => (
                  <div
                    key={w.wave_id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1 font-mono text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200" title={w.wave_id}>
                        wave: {shortHash(w.wave_id, 14)}
                      </span>
                      <Badge variant={w.status === 'COMPOSED' ? 'success' : 'warning'}>
                        {w.status || 'UNKNOWN'}
                      </Badge>
                    </div>
                    <div className="text-[10.5px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>lock: {formatTrivalentBool(w.has_controller_lock)}</span>
                      <span>
                        générations: {(w.composed_generations || []).length > 0
                          ? w.composed_generations.map((g) => shortHash(g, 10)).join(', ')
                          : 'Aucune'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Sous-scopes vérifiés</div>
              {subScopes.length === 0 ? (
                <div className="text-[11px] text-slate-500 italic">Aucun sous-scope enregistré.</div>
              ) : (
                subScopes.map((s) => (
                  <div
                    key={s.scope_id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-1 font-mono text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200" title={s.scope_id}>
                        sub_scope: {shortHash(s.scope_id, 14)}
                      </span>
                      <Badge variant={s.subset_verified === true ? 'success' : 'warning'}>
                        subset_verified: {String(s.subset_verified)}
                      </Badge>
                    </div>
                    <div className="text-[10.5px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>matchs: {s.match_count ?? '—'}</span>
                      <span>jours: {(s.days || []).length > 0 ? s.days.join(', ') : 'Tous'}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Table / Cartes filtrables des matchs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `Tous (${runMatches})` },
              { id: 'COMPOSED', label: `Composés (${composed})` },
              { id: 'SEALED_NOT_COMPOSED', label: `Scellés non composés (${sealedNotComposed})` },
              { id: 'PENDING_IN_SCOPE', label: `En attente (${pendingInScope})` },
              { id: 'OUTSIDE_SCOPE', label: `Hors scope (${outsideScope})` }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              aria-label="Filtrer par ligue"
              className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Toutes les ligues ({leagues.length})</option>
              {leagues.map((slug) => (
                <option key={slug} value={slug}>
                  {getLeagueDisplayName(slug)}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Match ID, vague, génération..."
                aria-label="Rechercher un match dans la couverture"
                className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>

        <div className="px-3 py-1.5 bg-slate-50/70 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500">
          {filteredMatches.length} match(s) affiché(s) sur {runMatches}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2 px-3">Match ID</th>
                <th className="py-2 px-3">Ligue</th>
                <th className="py-2 px-3">Statut couverture</th>
                <th className="py-2 px-3">Événements jugés</th>
                <th className="py-2 px-3">Vague / Génération</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {filteredMatches.map((m) => {
                const meta = COVERAGE_STATUS_META[m.status] || COVERAGE_STATUS_META.OUTSIDE_SCOPE;
                const canInspectReview = m.status === 'COMPOSED' || m.status === 'SEALED_NOT_COMPOSED';
                return (
                  <tr key={m.match_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2 px-3 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                      {m.match_id}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                      {getLeagueDisplayName(m.league_slug)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {m.reviewed !== null && m.events !== null ? `${m.reviewed} / ${m.events}` : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10.5px] text-slate-500">
                      <div title={m.wave_id || ''}>w: {shortHash(m.wave_id, 10)}</div>
                      <div title={m.generation_id || ''}>g: {shortHash(m.generation_id, 10)}</div>
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canInspectReview && (
                          <button
                            type="button"
                            onClick={() => onOpenMatchReview?.(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-colors"
                          >
                            <Eye size={12} />
                            <span>Revue experte</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenMatchInExplorer?.(m.league_slug, m.match_id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold border border-slate-200 dark:border-slate-700"
                        >
                          <span>Explorateur</span>
                          <ArrowUpRight size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
          {filteredMatches.map((m) => {
            const meta = COVERAGE_STATUS_META[m.status] || COVERAGE_STATUS_META.OUTSIDE_SCOPE;
            const canInspectReview = m.status === 'COMPOSED' || m.status === 'SEALED_NOT_COMPOSED';
            return (
              <div key={m.match_id} className="p-3 flex flex-col gap-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-[11px] text-slate-900 dark:text-slate-100 break-all">
                      {m.match_id}
                    </div>
                    <div className="text-[11px] text-slate-500">{getLeagueDisplayName(m.league_slug)}</div>
                  </div>
                  <Badge variant={meta.variant} className="shrink-0">{meta.shortLabel}</Badge>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10.5px] text-slate-500">
                  <span>Jugés: {m.reviewed !== null && m.events !== null ? `${m.reviewed}/${m.events}` : '—'}</span>
                  {m.generation_id && <span>gen: {shortHash(m.generation_id, 8)}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canInspectReview && (
                    <button
                      type="button"
                      onClick={() => onOpenMatchReview?.(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold"
                    >
                      <Eye size={12} />
                      <span>Revue experte</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenMatchInExplorer?.(m.league_slug, m.match_id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    <span>Explorateur</span>
                    <ArrowUpRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ExpertCampaignView;
