import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react';
import {
  CTSO_SERIES_CHANGE_META,
  CTSO_TICKET_FAMILY_LABELS,
  formatNativeProb,
  getCtsoTicketMarketMeta,
} from '../../utils/ctsoIntelligenceSelectors';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { formatKickoffExplicit } from '../../utils/ticketIdentifier';
import { Badge } from '../ui/Badge';

function seriesBadgeVariant(tone) {
  if (tone === 'emerald') return 'success';
  if (tone === 'amber') return 'warning';
  if (tone === 'indigo') return 'info';
  return 'default';
}

function marketBadgeShort(market, family) {
  const fam = CTSO_TICKET_FAMILY_LABELS[family] || family || '';
  if (market === 'H2H') return `${fam} · H2H`;
  if (market === 'TOTAL') return `${fam} · Total`;
  return `${fam} · Team`;
}

/**
 * Ticket simple CTSO modelé sur les véritables tickets Singles de TITANIUM
 * (`TicketsView.jsx` + `ticketFilters.js::getMarketFamilyMeta` + `ui/Badge.jsx`).
 *
 * - Aucun étage L0–L4 ni identifiant technique au premier niveau.
 * - Vocabulaire hybride 1xBet-compatible (`V1 — Équipe`, `V2 — Équipe`, `Over/Under <Ligne>`).
 * - Un label binaire H2H n'est JAMAIS affiché comme une probabilité de victoire stricte.
 * - Series demeure une information complémentaire sans déclassement ni filtrage obligatoire.
 */
function CtsoSingleTicketCard({
  row,
  coreMatch,
  onOpenMatch,
  onNavigateToCoreMatch,
  defaultExpanded = false,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const marketMeta = getCtsoTicketMarketMeta(row.market);
  const kickoffMeta = formatKickoffExplicit({
    kickoff_utc: coreMatch?.kickoff_utc || row.kickoffUtc,
    Match_Date: coreMatch?.Match_Date || row.matchDate,
    Heure: coreMatch?.hours || coreMatch?.Heure,
  });

  const isH2h = row.market === 'H2H';
  const hasNativeProb = !isH2h && typeof row.probability === 'number';
  const hasBinaryLabel = isH2h && typeof row.nativeBinaryHomeProb === 'number';
  const seriesMeta =
    row.series?.change && row.series.change !== 'confrontation_indisponible'
      ? CTSO_SERIES_CHANGE_META[row.series.change] || { label: row.series.change, tone: 'neutral' }
      : null;

  const isRetained = row.stance === 'retained';
  const isAlternative = row.stance === 'alternative';
  const isAbstention = row.stance === 'abstention';
  const isUnspecified = !isRetained && !isAlternative && !isAbstention;
  const prov = row.dispositionProvenance || null;
  const conditionQuotes = Array.isArray(row.conditionQuotes) ? row.conditionQuotes : [];
  const relatedAlternatives = Array.isArray(row.relatedAlternatives) ? row.relatedAlternatives : [];
  const hasVisibleAlternativeConditions =
    isAlternative &&
    (row.hasContradictions ||
      Boolean(row.uncertainty) ||
      conditionQuotes.length > 0 ||
      relatedAlternatives.length > 0 ||
      Boolean(prov?.changed_in_l4 && prov?.change_reason));

  const cardAccentClass = isRetained
    ? 'border-emerald-500/30 hover:border-emerald-500/50'
    : isAlternative
      ? 'border-sky-500/30 hover:border-sky-500/50'
      : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600';

  const provenanceSummary = (() => {
    if (isUnspecified) {
      return 'Archive sans disposition explicite · jugement conservé sans classement décisionnel';
    }
    if (prov?.changed_in_l4) {
      return 'Disposition scellée · révisée après confrontation Series';
    }
    if (prov?.authoritative_unit === 'l4') {
      return 'Disposition scellée · jugement final';
    }
    if (prov?.authoritative_unit === 'l3') {
      return 'Disposition scellée · jugement initial';
    }
    return 'Disposition scellée CTSO';
  })();

  return (
    <article
      className={`bg-white dark:bg-slate-900 rounded-2xl border ${cardAccentClass} shadow-sm hover:shadow-md transition-all p-4 flex flex-col gap-3`}
    >
      {/* 1. En-tête : distinction stricte entre Single retenu, Alternative conditionnelle, Abstention et Archive neutre */}
      <div className="flex items-start justify-between gap-2 min-h-[30px]">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {isRetained ? (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 shrink-0 whitespace-nowrap"
              title="Disposition analytique retenue (sans autorisation de pari ni instruction de mise)."
            >
              Single CTSO
            </span>
          ) : isAlternative ? (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/35 shrink-0 whitespace-nowrap"
              title="Alternative conditionnelle CTSO : ne constitue pas un Single retenu."
            >
              Alternative conditionnelle
            </span>
          ) : isAbstention ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shrink-0 whitespace-nowrap">
              Abstention CTSO
            </span>
          ) : (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300/80 dark:border-slate-700 shrink-0 whitespace-nowrap"
              title="Archive historique sans disposition explicite scellée : aucun classement décisionnel inventé."
            >
              Archive · Sans disposition
            </span>
          )}
          <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border shrink-0 whitespace-nowrap ${marketMeta.badgeClass}`}>
            {marketBadgeShort(row.market, row.family)}
          </span>
        </div>

        <div className="text-right shrink-0">
          {hasNativeProb ? (
            <div className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono leading-none">
              Prob. {formatNativeProb(row.probability, 1)}
            </div>
          ) : hasBinaryLabel ? (
            <div
              className="flex flex-col items-end leading-tight"
              title="Label binaire natif : la probabilité de victoire stricte et l’égalité restent distinctes."
            >
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                {row.nativeBinaryIsComplement ? 'Label binaire (comp.)' : 'Label binaire'}
              </span>
              <span className="text-sm font-black text-slate-700 dark:text-slate-200 font-mono">
                {formatNativeProb(row.nativeBinaryHomeProb, 1)}
              </span>
              <span className="text-[9.5px] text-slate-400 dark:text-slate-500">
                Victoire stricte ≠ label
              </span>
            </div>
          ) : (
            <span className="text-xs font-mono text-slate-400">—</span>
          )}
        </div>
      </div>

      {/* 2. Bloc Rencontre (structure exacte TicketsView Single, noms courts canoniques) */}
      <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-1.5 flex-1 min-w-0 justify-end">
          <span
            className="text-xs font-bold text-slate-900 dark:text-white truncate text-right"
            title={row.teams?.HOME || undefined}
          >
            {row.displayTeams?.HOME || row.teams?.HOME}
          </span>
          <div className="w-6 h-6 shrink-0 rounded-full bg-white dark:bg-slate-800 flex items-center justify-center p-0.5 border border-slate-200 dark:border-slate-700">
            <TeamLogo
              teamName={row.teams?.HOME}
              league={row.league}
              size="sm"
              alt={row.teams?.HOME}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
        <span className="text-[11px] font-mono text-slate-400 shrink-0">vs</span>
        <div className="flex items-center gap-1.5 flex-1 min-w-0 justify-start">
          <div className="w-6 h-6 shrink-0 rounded-full bg-white dark:bg-slate-800 flex items-center justify-center p-0.5 border border-slate-200 dark:border-slate-700">
            <TeamLogo
              teamName={row.teams?.AWAY}
              league={row.league}
              size="sm"
              alt={row.teams?.AWAY}
              className="w-full h-full object-contain"
            />
          </div>
          <span
            className="text-xs font-bold text-slate-900 dark:text-white truncate text-left"
            title={row.teams?.AWAY || undefined}
          >
            {row.displayTeams?.AWAY || row.teams?.AWAY}
          </span>
        </div>
      </div>

      {/* 3. Ligue & Horaire */}
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold inline-flex items-center gap-1.5 min-w-0 truncate">
          <LeagueLogo league={row.league} size="xs" className="shrink-0" />
          <span className="truncate">{getLeagueDisplayName(row.league)}</span>
        </span>
        <span className="font-mono text-[11px] shrink-0" title={kickoffMeta.title || undefined}>
          {kickoffMeta.display}
        </span>
      </div>

      {/* 4. Zone Sélection colorée (réutilise getMarketFamilyMeta des tickets Singles TITANIUM) */}
      <div className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${marketMeta.containerClass}`}>
        <span className={`text-xs sm:text-[13px] font-black leading-snug min-w-0 ${marketMeta.labelClass}`}>
          {row.selectionLabel}
        </span>
        <span
          className="text-[11px] font-bold font-mono text-slate-900 dark:text-slate-100 bg-white/85 dark:bg-slate-900/85 px-2 py-0.5 rounded border border-slate-200/80 dark:border-slate-700 shrink-0 whitespace-nowrap"
          title="Lambda natif pertinent"
        >
          {row.relevantLambda?.shortLabel || 'λ'} {row.relevantLambda?.display || '—'}
        </span>
      </div>

      {/* 5. Justification CTSO concise + conditions directes des alternatives + badges complémentaires */}
      <div className="space-y-2">
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {row.conclusion}
        </p>

        {hasVisibleAlternativeConditions && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] dark:bg-amber-500/[0.08] px-2.5 py-2 space-y-1.5 text-[11px]">
            <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
              <AlertCircle size={12} className="shrink-0" />
              <span>Conditions &amp; réserves</span>
            </div>
            {row.contradictions.map((c, idx) => (
              <p key={idx} className="text-slate-700 dark:text-slate-300 leading-snug">
                {c.text}
              </p>
            ))}
            {row.uncertainty && (
              <p className="text-slate-600 dark:text-slate-400 leading-snug">
                Limite : {row.uncertainty}
              </p>
            )}
            {conditionQuotes.map((quote, idx) => (
              <p key={`cq-${idx}`} className="text-slate-600 dark:text-slate-400 leading-snug italic">
                « {quote} »
              </p>
            ))}
            {relatedAlternatives.length > 0 && (
              <p className="text-sky-700 dark:text-sky-300 font-medium leading-snug">
                Expression liée : {relatedAlternatives.map(item => item.label).join(' · ')}
              </p>
            )}
            {prov?.changed_in_l4 && prov?.change_reason && (
              <p className="text-slate-700 dark:text-slate-300 leading-snug">
                <strong>Révision disposition :</strong> {prov.change_reason}
              </p>
            )}
          </div>
        )}

        {!isAlternative && prov?.changed_in_l4 && prov?.change_reason && (
          <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800 leading-snug">
            <strong className="text-slate-700 dark:text-slate-300">Révision disposition :</strong>{' '}
            {prov.change_reason}
          </p>
        )}

        {isUnspecified && (
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800 leading-snug">
            {provenanceSummary}
          </p>
        )}

        {(seriesMeta || row.depthLabel || (row.hasContradictions && !isAlternative) || isAbstention) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {row.depthLabel && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                {row.depthLabel}
              </span>
            )}
            {seriesMeta && (
              <Badge
                variant={seriesBadgeVariant(seriesMeta.tone)}
                className="normal-case tracking-normal font-semibold px-2 py-0.5"
              >
                Series : {seriesMeta.label}
              </Badge>
            )}
            {isAbstention && (
              <Badge variant="default" className="normal-case tracking-normal font-semibold px-2 py-0.5">
                Abstention
              </Badge>
            )}
            {row.hasContradictions && !isAlternative && (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                <AlertCircle size={11} className="text-amber-500 shrink-0" />
                {row.contradictions.length} réserve{row.contradictions.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 6. Détails repliables (conditions, contradictions, raison Series, provenance) */}
      {expanded && (
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2 text-[11.5px]">
          {!isAlternative && row.hasContradictions && (
            <div className="space-y-1">
              {row.contradictions.map((c, idx) => (
                <div
                  key={idx}
                  className="flex gap-1.5 text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800"
                >
                  <AlertCircle size={12} className="text-amber-500 shrink-0 mt-0.5" />
                  <span>{c.text}</span>
                </div>
              ))}
            </div>
          )}
          {!isAlternative && row.uncertainty && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Condition / limite : {row.uncertainty}
            </p>
          )}
          {row.series?.reason && (
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50/80 dark:bg-slate-950/50 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800">
              <strong className="text-slate-700 dark:text-slate-300">Series :</strong> {row.series.reason}
            </p>
          )}
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
            Provenance : {provenanceSummary}
          </p>
        </div>
      )}

      {/* 7. Pied de ticket exact Singles (Voir Match ↗ + bascule Détails) */}
      <div className="mt-auto pt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onNavigateToCoreMatch && coreMatch
              ? onNavigateToCoreMatch(coreMatch)
              : onOpenMatch(row)
          }
          className="flex-1 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:bg-emerald-600 dark:hover:bg-emerald-400 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
        >
          <span>Voir Match</span>
          <ArrowUpRight size={14} />
        </button>

        {(row.hasContradictions || row.uncertainty || row.series?.reason) && (
          <button
            type="button"
            onClick={() => setExpanded(prev => !prev)}
            className="px-2.5 py-2 rounded-xl text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1 shrink-0"
            aria-expanded={expanded}
          >
            <span>Détails</span>
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * Vue principale : Tickets simples CTSO inspirés des véritables Singles de TITANIUM.
 * - Retenues par défaut
 * - Alternatives séparées
 * - Abstentions séparées (jamais mélangées avec les retenues)
 */
export function CtsoSelectionsView({
  rows,
  totalCounts,
  stanceScope,
  onChangeStanceScope,
  leagueEntries,
  loadedLeagues,
  loadingPaths,
  coreByMatchId,
  onToggleLeague,
  onOpenMatch,
  onNavigateToCoreMatch,
}) {
  const allLoadedRows = Object.values(loadedLeagues || {}).flatMap(l => l?.selectionRows || []);
  const loadedUnspecifiedCount = allLoadedRows.filter(r => r.stance === 'unspecified').length;
  const loadedAbstentionCount = allLoadedRows.filter(r => r.stance === 'abstention').length;
  const rawUnspecified = totalCounts?.unspecified;
  const displayUnspecified =
    typeof rawUnspecified === 'number'
      ? rawUnspecified
      : loadedUnspecifiedCount === 0
        ? 0
        : loadedAbstentionCount === 0
          ? (totalCounts?.abstention ?? loadedUnspecifiedCount)
          : totalCounts?.all === allLoadedRows.length
            ? loadedUnspecifiedCount
            : Math.min(loadedUnspecifiedCount, totalCounts?.abstention ?? loadedUnspecifiedCount);
  const displayAbstention =
    typeof rawUnspecified === 'number'
      ? (totalCounts?.abstention ?? 0)
      : loadedUnspecifiedCount === 0
        ? (totalCounts?.abstention ?? 0)
        : loadedAbstentionCount === 0
          ? 0
          : Math.max(0, (totalCounts?.abstention ?? 0) - displayUnspecified);

  const tabs = [
    { id: 'retained', label: 'Retenues', count: totalCounts?.retained ?? 0 },
    { id: 'alternative', label: 'Alternatives', count: totalCounts?.alternative ?? 0 },
    { id: 'abstention', label: 'Abstentions', count: displayAbstention },
  ];
  if (displayUnspecified > 0 || stanceScope === 'unspecified') {
    tabs.push({
      id: 'unspecified',
      label: 'Archives sans disposition',
      count: displayUnspecified,
    });
  }

  return (
    <div className="space-y-3">
      {/* Barre compacte : Retenues / Alternatives / Abstentions (+ Archives neutres) + chargement sélectif par ligue */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 space-y-2 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="inline-flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Catégorie des conclusions CTSO"
          >
            {tabs.map(opt => {
              const active = stanceScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeStanceScope(opt.id)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold border transition-colors ${
                    active
                      ? opt.id === 'retained'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : opt.id === 'alternative'
                          ? 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'border-slate-400/50 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}{' '}
                  <span className="font-mono text-[10.5px] opacity-80">({opt.count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {leagueEntries.map(entry => {
              const isLoaded = Boolean(loadedLeagues[entry.path]);
              const isLoading = Boolean(loadingPaths[entry.path]);
              const leagueLabel = loadedLeagues[entry.path]?.league || entry.slug;
              return (
                <button
                  key={entry.path}
                  type="button"
                  onClick={() => onToggleLeague(entry.path)}
                  title={
                    isLoaded
                      ? `${getLeagueDisplayName(leagueLabel)} chargée`
                      : `Charger ${getLeagueDisplayName(leagueLabel)}`
                  }
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    isLoaded
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 hover:border-emerald-500/35 hover:text-emerald-700 dark:hover:text-emerald-300'
                  }`}
                >
                  <LeagueLogo league={leagueLabel} size="xs" className="shrink-0" />
                  <span>{getLeagueDisplayName(leagueLabel)}</span>
                  {isLoading ? (
                    <Loader2 size={11} className="animate-spin text-emerald-500" />
                  ) : isLoaded ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Classement fondé exclusivement sur la disposition scellée CTSO (aucune promotion textuelle). Une disposition retenue est analytique et ne vaut ni autorisation de pari ni instruction de mise. Les archives sans disposition explicite restent neutres. Series reste informatif et non bloquant.
        </p>
      </div>

      {/* Grille de cartes CTSO (1 / 2 / 3 colonnes) */}
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
          <div>Aucun élément dans cette catégorie pour les filtres actifs.</div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {stanceScope === 'retained' && (totalCounts?.alternative ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => onChangeStanceScope('alternative')}
                className="text-sky-700 dark:text-sky-400 font-semibold hover:underline"
              >
                Voir les alternatives ({totalCounts.alternative})
              </button>
            )}
            {stanceScope !== 'unspecified' && displayUnspecified > 0 && (
              <button
                type="button"
                onClick={() => onChangeStanceScope('unspecified')}
                className="text-slate-700 dark:text-slate-300 font-semibold hover:underline"
              >
                Consulter les archives sans disposition ({displayUnspecified})
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {rows.map(row => (
            <CtsoSingleTicketCard
              key={row.expressionId}
              row={row}
              coreMatch={coreByMatchId.get(row.matchId) || null}
              onOpenMatch={onOpenMatch}
              onNavigateToCoreMatch={onNavigateToCoreMatch}
            />
          ))}
        </div>
      )}
    </div>
  );
}
