import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import {
  CTSO_SERIES_CHANGE_META,
  CTSO_SERIES_STATUS_META,
} from '../../utils/ctsoIntelligenceSelectors';

function changeBadgeClass(tone) {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'amber':
      return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'indigo':
      return 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    case 'muted':
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700';
    default:
      return 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  }
}

function formatHistoryScope(scope) {
  if (scope === 'OVERALL') return 'Tous lieux';
  if (scope === 'VENUE_HOME') return 'Domicile';
  if (scope === 'VENUE_AWAY') return 'Extérieur';
  return scope || '—';
}

function formatRoleLabel(role) {
  if (role === 'TARGET_OWN_COUNTS') return 'Propres';
  if (role === 'OPPONENT_CONCESSIONS') return 'Concédés adv.';
  return role || '—';
}

function formatH2hState(state) {
  if (state === 'FAVORABLE') {
    return { label: 'FAVORABLE', cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' };
  }
  if (state === 'UNFAVORABLE') {
    return { label: 'UNFAVORABLE', cls: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' };
  }
  return { label: state || 'INDISPONIBLE', cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700' };
}

/**
 * Restitution Series conforme à la doctrine L4 :
 * - Sépare strictement : (1) évolution L3→L4 (`change` + `reason`),
 *   (2) preuve événementielle (`status`, où `QUALIFIED` != confirmation directionnelle),
 *   (3) panneaux historiques et tendances qualifiées (`proof`).
 * - Aucun déclassement ni badge d'alarme sur l'absence de confirmation historique.
 */
export function CtsoSeriesConfrontationBlock({ series, market, defaultExpanded = false }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  if (!series) return null;

  const changeMeta = CTSO_SERIES_CHANGE_META[series.change] || {
    label: series.change || '—',
    tone: 'neutral',
  };
  const statusMeta = CTSO_SERIES_STATUS_META[series.status] || {
    label: series.status || '—',
    description: 'Statut de la preuve historique sur l’événement exact.',
  };

  const proof = series.proof || {};
  const isTeam = market === 'TEAM' && Array.isArray(proof.windows);
  const isTotal = market === 'TOTAL' && proof.sides && typeof proof.sides === 'object';
  const isH2h = market === 'H2H' && ('v1' in proof || 'v2' in proof || 'v3' in proof);

  return (
    <div className="mt-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Series L4
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${changeBadgeClass(changeMeta.tone)}`}
          >
            {changeMeta.label}
          </span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-300"
            title={statusMeta.description}
          >
            Preuve : {statusMeta.label}
            <Info size={10} className="text-slate-400 shrink-0" />
          </span>
          {series.v4 && isH2h && (
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              V4 : {series.v4}
            </span>
          )}
        </div>

        {(isTeam || isTotal || isH2h) && (
          <button
            type="button"
            onClick={() => setExpanded(prev => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline shrink-0"
          >
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>{expanded ? 'Masquer panneaux' : 'Panneaux historiques'}</span>
          </button>
        )}
      </div>

      {series.reason && (
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-300">
          {series.reason}
        </p>
      )}

      {/* Aperçu inline ultra-compact des volets H2H */}
      {isH2h && !expanded && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {['v1', 'v2', 'v3'].map(k => {
            const item = proof[k];
            if (!item) return null;
            const meta = formatH2hState(item.state);
            return (
              <span
                key={k}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border ${meta.cls}`}
                title={item.reason || ''}
              >
                <span className="uppercase font-bold">{k}</span>
                <span>{meta.label}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Panneaux détaillés dépliables */}
      {expanded && (
        <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
          <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
            {statusMeta.description}
            {isTeam && ' Les fenêtres OVERALL et VENUE se recouvrent : elles ne s’additionnent pas.'}
            {isTotal && ' Les historiques Total portent sur le compteur Total combiné.'}
          </div>

          {isTeam && (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-1 pr-2 font-semibold">Équipe</th>
                    <th className="py-1 pr-2 font-semibold">Rôle</th>
                    <th className="py-1 pr-2 font-semibold">Fenêtre</th>
                    <th className="py-1 pr-2 font-semibold text-right">O / U</th>
                    <th className="py-1 pr-2 font-semibold">Statut panneau</th>
                    <th className="py-1 font-semibold">Tendance qualifiée</th>
                  </tr>
                </thead>
                <tbody>
                  {proof.windows.map((w, idx) => (
                    <tr
                      key={`${w.owner_team}-${w.role}-${w.history_scope}-${idx}`}
                      className="border-b border-slate-200/50 dark:border-slate-800/60 last:border-b-0"
                    >
                      <td className="py-1 pr-2 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {w.owner_team || '—'}
                      </td>
                      <td className="py-1 pr-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatRoleLabel(w.role)}
                      </td>
                      <td className="py-1 pr-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatHistoryScope(w.history_scope)}
                      </td>
                      <td className="py-1 pr-2 font-mono text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {w.over_count ?? '—'} / {w.under_count ?? '—'}
                      </td>
                      <td className="py-1 pr-2 font-mono text-[10px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {w.status || '—'}
                      </td>
                      <td className="py-1 whitespace-nowrap">
                        {w.direction ? (
                          <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                            {w.direction}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            Aucune
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {isTotal && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {['home', 'away'].map(sideKey => {
                const side = proof.sides[sideKey];
                if (!side) return null;
                return (
                  <div
                    key={sideKey}
                    className="rounded-md border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-950/50 px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <span>Volet {sideKey.toUpperCase()}</span>
                      {side.trend?.direction ? (
                        <span className="px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono">
                          {side.trend.direction} {side.trend.successes}/{side.trend.window}
                        </span>
                      ) : (
                        <span className="font-normal text-slate-400">Sans tendance</span>
                      )}
                    </div>
                    {side.counts ? (
                      <div className="mt-1 text-[11px] font-mono text-slate-800 dark:text-slate-200">
                        Over {side.counts.over ?? '—'} · Under {side.counts.under ?? '—'}
                        {side.observations !== null && side.observations !== undefined && (
                          <span className="text-slate-500"> (n={side.observations})</span>
                        )}
                      </div>
                    ) : (
                      <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Indisponible{side.reason ? ` — ${side.reason}` : ''}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {isH2h && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {['v1', 'v2', 'v3'].map(k => {
                const item = proof[k];
                if (!item) return null;
                const meta = formatH2hState(item.state);
                return (
                  <div
                    key={k}
                    className="rounded-md border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-950/50 px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                        {k}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-1 text-[10.5px] text-slate-600 dark:text-slate-400 font-mono">
                      direction : {item.direction ?? '—'}
                      {item.reason ? ` · ${item.reason}` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
