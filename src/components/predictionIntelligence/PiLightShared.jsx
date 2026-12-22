import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CornerUpRight,
  Crosshair,
  ExternalLink,
  Flag,
  Hand,
  Link2,
  Loader2,
  Pin,
  Search,
  Target,
  Trophy,
  X,
  Zap
} from 'lucide-react';
import { isLightReference, parseLightReference } from '../../utils/piLightLoader';
import {
  buildReadableReferenceChips,
  classifyLightMarket,
  formatLightProbability,
  formatLightReferenceLabel,
  formatLightSelectionSummary,
  formatLightUtcTimestamp,
  formatScalar,
  getAiVerdictMeta,
  getArgumentRoleMeta,
  getConfrontationMeta,
  getHubLinkMeta,
  getPythonTierMeta
} from '../../utils/piLightPresentation';
import {
  buildFeRelayComparisonModel,
  buildSeriesDiagnosticTableModel,
  groupLeaguesCanonically,
  parseMatchupTeams
} from '../../utils/predictionIntelligencePresentation';
import { getTeamDisplayName } from '../../utils/teamDisplayNames';
import {
  getLeagueCountryLabel,
  getLeagueDisplayName,
  LeagueLogo,
  TeamLogo
} from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiTechnicalButton,
  PiWell
} from './piPrimitives';

/**
 * Détecte le breakpoint Tailwind `xl` (>= 1280px) pour monter un seul inspecteur
 * (Split View inline sur desktop, tiroir overlay sur tablette/mobile).
 */
export function useIsDesktopXl() {
  const [isXl, setIsXl] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1280px)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(min-width: 1280px)');
    const onChange = e => setIsXl(e.matches);
    setIsXl(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isXl;
}

/**
 * Présentation unifiée de l'identité d'un match avec logos Domicile / Extérieur et logo Ligue.
 * Affiche un état explicite lorsque l'identité du match n'est pas encore chargée en mémoire.
 */
export function LightMatchIdentity({
  matchup,
  matchId = '',
  league = '',
  kickoffUtc = null,
  size = 'xs',
  showLeague = true,
  compact = false,
  unresolvedHint = 'Ligue non chargée en mémoire',
  className = ''
}) {
  const cleanMatchup = typeof matchup === 'string' && matchup.trim() ? matchup.trim() : '';
  const hasResolvedName = Boolean(cleanMatchup) && cleanMatchup !== matchId;

  if (!hasResolvedName) {
    return (
      <div className={`min-w-0 flex flex-col gap-0.5 ${className}`.trim()}>
        <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--pi-text-secondary)]">
          {league && <LeagueLogo league={league} size="xs" className="shrink-0" />}
          <span>{unresolvedHint}</span>
        </div>
        {league && showLeague && (
          <span className="text-[10px] text-[var(--pi-text-muted)]">{getLeagueDisplayName(league)}</span>
        )}
      </div>
    );
  }

  const { homeTeam, awayTeam } = parseMatchupTeams(cleanMatchup);
  const displayHome = homeTeam ? getTeamDisplayName(homeTeam, league) || homeTeam : cleanMatchup;
  const displayAway = awayTeam ? getTeamDisplayName(awayTeam, league) || awayTeam : '';
  const kickoffText = kickoffUtc ? formatLightUtcTimestamp(kickoffUtc) : null;

  return (
    <div className={`min-w-0 flex flex-col gap-0.5 ${className}`.trim()}>
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {homeTeam && (
          <span className="inline-flex items-center gap-1 min-w-0">
            <TeamLogo teamName={homeTeam} league={league} size={size} className="shrink-0" />
            <span className="font-bold text-[var(--pi-text-primary)] truncate" title={displayHome}>
              {displayHome}
            </span>
          </span>
        )}
        {displayAway && (
          <>
            <span className="text-[10px] text-[var(--pi-text-dim)] shrink-0">vs</span>
            <span className="inline-flex items-center gap-1 min-w-0">
              <TeamLogo teamName={awayTeam} league={league} size={size} className="shrink-0" />
              <span className="font-bold text-[var(--pi-text-primary)] truncate" title={displayAway}>
                {displayAway}
              </span>
            </span>
          </>
        )}
        {!homeTeam && (
          <span className="font-bold text-[var(--pi-text-primary)] truncate">{cleanMatchup}</span>
        )}
      </div>

      {!compact && ((showLeague && league) || (kickoffText && kickoffText !== '—')) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-[var(--pi-text-muted)]">
          {showLeague && league && (
            <span className="inline-flex items-center gap-1">
              <LeagueLogo league={league} size="xs" className="shrink-0" />
              <span>{getLeagueDisplayName(league)}</span>
            </span>
          )}
          {kickoffText && kickoffText !== '—' && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Clock size={10} className="shrink-0" aria-hidden="true" />
              <span>{kickoffText}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Tuile KPI sobre harmonisée avec Prediction Intelligence Advanced.
 */
export function LightMetricTile({
  label,
  value,
  note = null,
  accentClass = 'text-[var(--pi-text-primary)]',
  active = false,
  onClick = null,
  className = ''
}) {
  const interactive = typeof onClick === 'function';
  const Tag = interactive ? 'button' : 'div';
  return (
    <Tag
      type={interactive ? 'button' : undefined}
      onClick={onClick || undefined}
      data-active={interactive ? (active ? 'true' : 'false') : undefined}
      aria-pressed={interactive ? active : undefined}
      className={`${
        interactive ? 'pi-kpi-tile text-left cursor-pointer' : 'pi-well'
      } px-3 py-2.5 min-w-0 flex flex-col justify-between gap-0.5 ${className}`.trim()}
    >
      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] truncate">
        {label}
      </div>
      <div className={`text-xl font-extrabold font-mono tabular-nums leading-tight ${accentClass}`}>
        {typeof value === 'number' ? value.toLocaleString('fr-FR') : formatScalar(value)}
      </div>
      {note && (
        <div className="text-[10.5px] text-[var(--pi-text-muted)] leading-snug truncate" title={typeof note === 'string' ? note : undefined}>
          {note}
        </div>
      )}
    </Tag>
  );
}

/**
 * Barre segmentée compacte de répartition descriptive.
 */
export function LightStackedBar({ segments = [], total = null, label = null, className = '' }) {
  const computedTotal =
    typeof total === 'number' && total > 0
      ? total
      : segments.reduce((acc, s) => acc + (Number(s.value) || 0), 0);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
      {label && (
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">{label}</span>
          <span className="font-mono tabular-nums text-[var(--pi-text-secondary)]">
            {computedTotal.toLocaleString('fr-FR')}
          </span>
        </div>
      )}
      <div className="pi-coverage-bar h-2 w-full flex" role="img" aria-label={label || 'Répartition'}>
        {computedTotal > 0 ? (
          segments.map(seg => {
            const val = Number(seg.value) || 0;
            if (val <= 0) return null;
            const pct = (val / computedTotal) * 100;
            return (
              <div
                key={seg.key || seg.label}
                style={{ width: `${pct}%`, backgroundColor: seg.color }}
                title={`${seg.label} : ${val.toLocaleString('fr-FR')} (${pct.toFixed(1)} %)`}
              />
            );
          })
        ) : (
          <div className="w-full h-full bg-transparent" />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[var(--pi-text-secondary)]">
        {segments.map(seg => {
          const val = Number(seg.value) || 0;
          const pct = computedTotal > 0 ? ((val / computedTotal) * 100).toFixed(1) : '0.0';
          return (
            <span key={seg.key || seg.label} className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
                aria-hidden="true"
              />
              <span className="font-sans text-[10.5px] text-[var(--pi-text-muted)]">{seg.label}</span>
              <strong className="text-[var(--pi-text-primary)]">{val.toLocaleString('fr-FR')}</strong>
              <span className="text-[10px] text-[var(--pi-text-dim)]">({pct}%)</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Bloc dépliable discret (données contractuelles N4 à la demande).
 */
export function LightLazyDisclosure({ title, children, defaultOpen = false, technical = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="flex flex-col gap-1.5">
      <div>
        {technical ? (
          <PiTechnicalButton expanded={open} onClick={() => setOpen(prev => !prev)}>
            {title}
          </PiTechnicalButton>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(prev => !prev)}
            className="pi-btn-disclosure inline-flex items-center gap-1 px-2 py-1 text-[11px]"
          >
            {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <span>{title}</span>
          </button>
        )}
      </div>
      {open && <div className="pl-1">{children}</div>}
    </div>
  );
}

/**
 * Restitution structurée de champs contractuels N4 avec résolution cliquable des références.
 */
export function LightStructuredFields({ value, onReference, depth = 0 }) {
  if (value === null || typeof value !== 'object') {
    if (isLightReference(value) && onReference) {
      return (
        <button
          type="button"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-600 dark:text-sky-400 hover:underline break-all text-left"
          onClick={() => onReference(value)}
        >
          <Link2 size={10} className="shrink-0" aria-hidden="true" />
          <span>{value}</span>
        </button>
      );
    }
    return <span className="break-words text-[var(--pi-text-primary)]">{formatScalar(value)}</span>;
  }

  const entries = Object.entries(value);
  if (!entries.length) return <span className="text-[var(--pi-text-muted)] italic">Aucun élément</span>;

  return (
    <dl className="divide-y divide-[var(--pi-border-subtle)] text-[11px]">
      {entries.map(([key, item]) => {
        const label = Array.isArray(value) ? `#${Number(key) + 1}` : key;
        const isComplex = item !== null && typeof item === 'object';
        return (
          <div key={key} className="py-1.5 first:pt-0.5 last:pb-0.5">
            {isComplex ? (
              <LightLazyDisclosure
                title={
                  <span className="font-mono">
                    {label}{' '}
                    <span className="font-normal text-[var(--pi-text-muted)]">
                      ({Array.isArray(item) ? `${item.length} élém.` : `${Object.keys(item).length} clés`})
                    </span>
                  </span>
                }
              >
                <div className="pl-3 pt-1 border-l border-[var(--pi-border-subtle)]">
                  <LightStructuredFields value={item} onReference={onReference} depth={depth + 1} />
                </div>
              </LightLazyDisclosure>
            ) : (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <dt className="font-mono text-[10.5px] font-semibold text-[var(--pi-text-muted)] break-all">
                  {label}
                </dt>
                <dd className="font-mono text-[11px] text-right">
                  <LightStructuredFields value={item} onReference={onReference} depth={depth + 1} />
                </dd>
              </div>
            )}
          </div>
        );
      })}
    </dl>
  );
}

/**
 * Pastille lisible pour une référence contractuelle (aucun hash exposé dans le libellé principal ;
 * l'identifiant exact reste conservé dans l'attribut `title`).
 */
export function LightReferenceChip({ reference, label = null, onReference }) {
  if (!reference) return null;
  const meta = formatLightReferenceLabel(reference);
  const displayLabel = label || meta.label;

  return (
    <button
      type="button"
      onClick={() => onReference?.(reference)}
      title={`Ouvrir la référence : ${reference}`}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--pi-border-strong)] bg-[var(--pi-bg-control)] hover:bg-[var(--pi-bg-control-hover)] text-[11px] font-semibold text-[var(--pi-text-primary)] transition-colors"
    >
      <Link2 size={11} className="text-[var(--pi-tab-active)] shrink-0" aria-hidden="true" />
      <span className="truncate max-w-[230px]">{displayLabel}</span>
    </button>
  );
}

/**
 * Restitution analytique structurée des arguments IA P1 & confrontation (sans identifiants techniques visibles).
 */
export function LightAiArgumentsBlock({
  analystAi,
  judgments,
  resolvedEvents = {},
  onReference,
  compact = false
}) {
  if (!analystAi) {
    return (
      <PiWell className="p-2.5 text-[11px] text-[var(--pi-text-muted)]">
        Aucun détail de jugement IA P1 disponible pour cet événement.
      </PiWell>
    );
  }

  const ind = analystAi.independent;
  const catalogue = judgments?.independent_arguments?.[ind?.request_id] || {};
  const roleOrder = ['mechanism', 'supporting', 'counter_signals', 'limitations', 'dependencies'];

  const grouped = roleOrder
    .map(role => {
      const raw = ind?.[role];
      const ids = Array.isArray(raw) ? raw : raw ? [raw] : [];
      return {
        meta: getArgumentRoleMeta(role),
        items: ids.map(argId => ({ id: argId, entry: catalogue[argId] || null }))
      };
    })
    .filter(group => group.items.length > 0);

  const confrontation = analystAi.confrontation || null;
  const confMeta = confrontation ? getConfrontationMeta(confrontation.position) : null;
  const confChips = confrontation?.reason?.evidence_ids
    ? buildReadableReferenceChips(confrontation.reason.evidence_ids, { resolvedEvents })
    : [];

  return (
    <div className="flex flex-col gap-2.5">
      {confrontation && (
        <div
          className="rounded-lg border p-2.5 flex flex-col gap-1.5"
          style={{
            borderColor: 'var(--pi-border-strong)',
            backgroundColor: 'var(--pi-bg-well)'
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-dom-expert)]">
              Confrontation IA P1 ↔ Python P0
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <PiAnalyticalBadge tone={confMeta.tone} title={confrontation.position}>
                {confMeta.label}
              </PiAnalyticalBadge>
              {confrontation.revision && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border border-[var(--pi-border-strong)] bg-[var(--pi-bg-card)] text-[var(--pi-text-primary)]">
                  Révision : {confrontation.revision}
                </span>
              )}
            </div>
          </div>
          {confrontation.reason?.claim && (
            <p className="text-[11.5px] leading-relaxed text-[var(--pi-text-primary)]">
              {confrontation.reason.claim}
            </p>
          )}
          {confChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {confChips.map(chip => (
                <LightReferenceChip key={chip.ref} reference={chip.ref} label={chip.label} onReference={onReference} />
              ))}
            </div>
          )}
        </div>
      )}

      {grouped.length > 0 ? (
        <div className="flex flex-col gap-2">
          {grouped.map(({ meta, items }) => (
            <div
              key={meta.role}
              className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] overflow-hidden"
            >
              <div
                className="px-2.5 py-1.5 border-b border-[var(--pi-border-subtle)] flex items-center justify-between gap-2"
                style={{ backgroundColor: meta.wash }}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: meta.accent }}>
                  {meta.label}
                </span>
                <span className="font-mono text-[10px] text-[var(--pi-text-muted)]">{items.length}</span>
              </div>
              <div className="divide-y divide-[var(--pi-border-subtle)]">
                {items.map(({ id, entry }) => {
                  const argChips = entry?.evidence_ids
                    ? buildReadableReferenceChips(entry.evidence_ids, { resolvedEvents })
                    : [];
                  return (
                    <div key={id} className={compact ? 'p-2 space-y-1.5' : 'p-2.5 space-y-1.5'}>
                      {entry?.claim ? (
                        <p
                          className="text-[11.5px] leading-relaxed text-[var(--pi-text-primary)]"
                          title={`Référence argument : ${id}`}
                        >
                          {entry.claim}
                        </p>
                      ) : (
                        <p className="text-[11px] text-[var(--pi-text-muted)]">
                          Argument analytique non chargé en mémoire (réf. {id}).
                        </p>
                      )}
                      {argChips.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {argChips.map(chip => (
                            <LightReferenceChip
                              key={chip.ref}
                              reference={chip.ref}
                              label={chip.label}
                              onReference={onReference}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <PiWell className="p-2.5 text-[11px] text-[var(--pi-text-muted)]">
          {analystAi.coverage === 'NOT_REVIEWED'
            ? 'Événement non examiné en revue indépendante P1 (ne représente pas un rejet).'
            : analystAi.coverage === 'ABSTAINED'
              ? 'Abstention explicite en revue indépendante P1.'
              : 'Aucun argument indépendant indexé pour cet événement.'}
        </PiWell>
      )}
    </div>
  );
}

/**
 * Carte analytique structurée pour une comparaison publiée (`judgments.comparisons`).
 * Présente les événements comparés côte à côte (marché, équipe, direction/ligne, probabilité, verdicts),
 * l'argument original publié, des liens de preuves lisibles et dédupliqués, et la traçabilité N4 repliée.
 */
export function LightComparisonCard({
  compId,
  comp,
  arg,
  judgments,
  resolvedEvents = {},
  compactEventsById = null,
  eventHintsById = null,
  loadingPaths = null,
  onLoadLeaguesOnDemand = null,
  onReference,
  onOpenInLeagues = null
}) {
  const [showTech, setShowTech] = useState(false);

  const eventIds = Array.isArray(comp?.event_ids) ? comp.event_ids : [];
  const resolvedItems = eventIds.map(eid => {
    const detailed = resolvedEvents[eid] || null;
    const compact = !detailed ? compactEventsById?.get?.(eid) || null : null;
    return {
      eid,
      ev: detailed || compact,
      isDetailed: Boolean(detailed),
      hint: !detailed && !compact ? eventHintsById?.get?.(eid) || null : null,
      p1: judgments?.p1_comparison?.events?.[eid] || null
    };
  });

  // Ligues exactement identifiées (catalogue compact ou jointure Bet_ID) mais pas encore chargées en détail
  const missingExactLeaguePaths = [
    ...new Set(
      resolvedItems
        .filter(item => !item.isDetailed && (item.ev?.leaguePath || item.hint?.leaguePath))
        .map(item => item.ev?.leaguePath || item.hint?.leaguePath)
    )
  ];
  const isEnriching = Boolean(loadingPaths && missingExactLeaguePaths.some(p => loadingPaths.has(p)));

  // Si les événements résolus (ou hints exacts) appartiennent au même match, on affiche son identité avec logos en tête
  const uniqueResolvedMatchIds = [
    ...new Set(
      resolvedItems.map(item => item.ev?.identity?.match_id || item.hint?.matchId).filter(Boolean)
    )
  ];
  const sharedSource =
    uniqueResolvedMatchIds.length === 1
      ? resolvedItems.find(item => (item.ev?.identity?.match_id || item.hint?.matchId) === uniqueResolvedMatchIds[0])
      : null;
  const sharedMatchItem = sharedSource?.ev || null;
  const sharedMatchHint = !sharedMatchItem ? sharedSource?.hint || null : null;

  const proofChips = buildReadableReferenceChips(arg?.evidence_ids || [], {
    resolvedEvents,
    excludeEventIds: eventIds
  });

  return (
    <article className="rounded-xl border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] overflow-hidden flex flex-col">
      {/* En-tête métier : Identité du match si disponible, sinon titre comparatif propre */}
      <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex flex-wrap items-center justify-between gap-2">
        {sharedMatchItem ? (
          <LightMatchIdentity
            matchup={sharedMatchItem.matchName}
            matchId={sharedMatchItem.identity?.match_id}
            league={sharedMatchItem.identity?.league}
            kickoffUtc={sharedMatchItem.temporal_status?.kickoff_utc}
            size="xs"
          />
        ) : sharedMatchHint ? (
          <LightMatchIdentity
            matchup={sharedMatchHint.matchName}
            matchId={sharedMatchHint.matchId}
            league={sharedMatchHint.league}
            kickoffUtc={sharedMatchHint.kickoffUtc}
            size="xs"
          />
        ) : (
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--pi-text-primary)]">
              Comparaison analytique ({eventIds.length} événements)
            </div>
            <div className="text-[10.5px] text-[var(--pi-text-muted)]">
              {resolvedItems.some(i => !i.ev)
                ? 'Chargez la ligue concernée pour afficher les matchs, probabilités et marchés exacts.'
                : 'Comparaison entre sélections de matchs distincts.'}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {missingExactLeaguePaths.length > 0 && onLoadLeaguesOnDemand && (
            <PiSecondaryButton
              disabled={isEnriching}
              onClick={() => onLoadLeaguesOnDemand(missingExactLeaguePaths)}
              className="px-2 py-0.5 text-[10.5px]"
              title="Charge uniquement les ligues exactement identifiées pour cette comparaison"
            >
              {isEnriching ? (
                <>
                  <Loader2 size={11} className="animate-spin" /> Chargement…
                </>
              ) : (
                `Enrichir (${missingExactLeaguePaths.length} ligue${missingExactLeaguePaths.length > 1 ? 's' : ''})`
              )}
            </PiSecondaryButton>
          )}
          <PiAnalyticalBadge tone="conditional" className="shrink-0">
            Revue comparative
          </PiAnalyticalBadge>
        </div>
      </div>

      {/* Grille des événements comparés */}
      <div className="p-3.5 flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {resolvedItems.map(({ eid, ev, hint, p1 }, idx) => {
            const cls = ev ? classifyLightMarket(ev) : null;
            // Séparation stricte des probabilités : prediction.probability uniquement pour la probabilité analytique.
            // En profil 1.0 (Bet_ID hint sans catalogue compact), ticketLegProbability est affiché séparément.
            const prob = ev ? formatLightProbability(ev.prediction?.probability, 2) : null;
            const ticketProb = !ev && hint?.ticketLegProbability != null ? formatLightProbability(hint.ticketLegProbability, 2) : null;
            const pyMeta = getPythonTierMeta(p1?.python_tier || ev?.analyst_python?.qualitative_tier);
            const aiMeta = getAiVerdictMeta(ev?.analyst_ai?.effective_verdict || p1?.independent_verdict, ev?.analyst_ai?.coverage);
            return (
              <div
                key={eid}
                className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Option {idx + 1}
                    </span>
                    {prob && (
                      <PiNativeProbability
                        valueText={prob.text}
                        rawTitle={prob.raw ? `Exact : ${prob.raw}` : undefined}
                        className="text-sm"
                      />
                    )}
                    {ticketProb && (
                      <span
                        className="font-mono text-[11px] text-[var(--pi-text-secondary)]"
                        title={`Probabilité jambe ticket (legs[].Prob = ${ticketProb.raw}) — distincte de prediction.probability`}
                      >
                        Ticket : {ticketProb.text}
                      </span>
                    )}
                  </div>

                  {ev ? (
                    <>
                      {!sharedMatchItem && (
                        <LightMatchIdentity
                          matchup={ev.matchName}
                          matchId={ev.identity?.match_id}
                          league={ev.identity?.league}
                          size="xs"
                          compact
                        />
                      )}
                      <div className="font-bold text-xs text-[var(--pi-text-primary)]">{cls.marketLabel}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] font-mono font-bold text-[var(--pi-text-primary)]">
                          {ev.identity?.direction}
                          {ev.identity?.line !== null && ev.identity?.line !== undefined ? ` ${ev.identity.line}` : ''}
                        </span>
                        {ev.identity?.team && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--pi-text-secondary)]">
                            <TeamLogo teamName={ev.identity.team} league={ev.identity?.league} size="xs" />
                            <span>{ev.identity.team}</span>
                          </span>
                        )}
                      </div>
                    </>
                  ) : hint ? (
                    <>
                      {!sharedMatchHint && (
                        <LightMatchIdentity
                          matchup={hint.matchName}
                          matchId={hint.matchId}
                          league={hint.league}
                          size="xs"
                          compact
                        />
                      )}
                      <div className="font-bold text-xs text-[var(--pi-text-primary)]">{hint.marketLabel}</div>
                      <div className="text-[10px] text-[var(--pi-text-muted)]">
                        Identité résolue par jointure exacte Bet_ID · cliquez sur « Enrichir » pour le détail complet.
                      </div>
                    </>
                  ) : (
                    <div className="text-[11px] font-medium text-[var(--pi-text-secondary)]">
                      Détails marché en attente du chargement de la ligue
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-[var(--pi-border-subtle)]">
                  <div className="flex flex-wrap items-center gap-1">
                    <PiAnalyticalBadge tone={aiMeta.tone} className="text-[9.5px] px-1.5 py-0" title={aiMeta.code}>
                      IA : {aiMeta.label}
                    </PiAnalyticalBadge>
                    <PiAnalyticalBadge tone={pyMeta.tone} className="text-[9.5px] px-1.5 py-0" title={pyMeta.code}>
                      P0 : {pyMeta.label}
                    </PiAnalyticalBadge>
                    {ev?.admitted && (
                      <PiOperationalBadge tone="retain" className="text-[9.5px] px-1.5 py-0">
                        P3
                      </PiOperationalBadge>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {ev && onOpenInLeagues ? (
                      <button
                        type="button"
                        onClick={() => onOpenInLeagues(ev.path, eid, 'Comparaisons')}
                        className="inline-flex items-center gap-1 text-[10.5px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        <span>Voir l&apos;événement</span>
                        <ExternalLink size={10} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onReference?.(eid)}
                        title={`Résoudre l'événement (${eid})`}
                        className="inline-flex items-center gap-1 text-[10.5px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        <span>Voir l&apos;événement</span>
                        <Link2 size={10} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Argument analytique publié */}
        {arg?.claim && (
          <div className="rounded-lg border-l-2 border-[var(--pi-dom-expert)] bg-[var(--pi-bg-well)] px-3 py-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-dom-expert)] mb-0.5">
              Argument analytique publié
            </div>
            <p className="text-[11.5px] leading-relaxed text-[var(--pi-text-primary)]">{arg.claim}</p>
          </div>
        )}

        {/* Preuves associées dédupliquées + Traçabilité N4 repliée */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--pi-border-subtle)]">
          <div className="flex flex-wrap items-center gap-1.5">
            {proofChips.map(chip => (
              <LightReferenceChip key={chip.ref} reference={chip.ref} label={chip.label} onReference={onReference} />
            ))}
          </div>

          <PiTechnicalButton expanded={showTech} onClick={() => setShowTech(prev => !prev)} className="text-[10px]">
            Références techniques
          </PiTechnicalButton>
        </div>

        {showTech && (
          <PiWell className="p-2.5">
            <LightStructuredFields
              value={{
                comparison_id: compId,
                argument_id: comp?.argument,
                request_id: comp?.request_id,
                event_ids: eventIds,
                evidence_ids: arg?.evidence_ids || []
              }}
              onReference={onReference}
            />
          </PiWell>
        )}
      </div>
    </article>
  );
}

/**
 * Tableau analytique triable, paginé et accessible (header sticky, région scrollable au clavier).
 */
export function LightDataTable({
  rows = [],
  columns = [],
  empty = 'Aucun résultat ne correspond aux filtres actifs.',
  resetKey = '',
  pageSize = 25,
  defaultSortKey = null,
  defaultSortDir = 1,
  selectedRowKey = null,
  onRowClick = null,
  ariaLabel = 'Tableau analytique'
}) {
  const [sort, setSort] = useState({
    key: defaultSortKey || columns[0]?.key || '',
    direction: defaultSortDir
  });
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [resetKey, sort.key, sort.direction]);

  const ordered = useMemo(() => {
    const column = columns.find(item => item.key === sort.key);
    if (!column || column.sortable === false) return rows;
    return [...rows].sort((a, b) => {
      const left = column.value ? column.value(a) : a[sort.key];
      const right = column.value ? column.value(b) : b[sort.key];
      if (left == null || left === '') return right == null || right === '' ? 0 : 1;
      if (right == null || right === '') return -1;
      if (typeof left === 'number' && typeof right === 'number') {
        return (left - right) * sort.direction;
      }
      if (typeof left === 'boolean' && typeof right === 'boolean') {
        return (Number(left) - Number(right)) * sort.direction;
      }
      return String(left).localeCompare(String(right), 'fr', { numeric: true, sensitivity: 'base' }) * sort.direction;
    });
  }, [rows, columns, sort]);

  const totalPages = Math.max(1, Math.ceil(ordered.length / pageSize));
  useEffect(() => {
    if (page >= totalPages) setPage(Math.max(0, totalPages - 1));
  }, [totalPages, page]);

  const pageSlice = ordered.slice(page * pageSize, (page + 1) * pageSize);

  if (!ordered.length) {
    return (
      <PiWell className="p-6 text-center text-xs text-[var(--pi-text-muted)]">
        {empty}
      </PiWell>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        className="overflow-x-auto rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] focus-visible:outline-2 focus-visible:outline-[var(--pi-focus-ring)]"
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead className="pi-table-head sticky top-0 z-10">
            <tr>
              {columns.map(column => {
                const isSorted = sort.key === column.key;
                const sortable = column.sortable !== false;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={isSorted ? (sort.direction === 1 ? 'ascending' : 'descending') : 'none'}
                    className={`px-2.5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider whitespace-nowrap ${
                      column.align === 'right' ? 'text-right' : ''
                    } ${column.headerClassName || ''}`}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSort(current => ({
                            key: column.key,
                            direction: current.key === column.key ? -current.direction : column.defaultDir || 1
                          }))
                        }
                        className={`inline-flex items-center gap-1 hover:text-[var(--pi-text-primary)] transition-colors ${
                          isSorted ? 'text-[var(--pi-tab-active)]' : ''
                        }`}
                      >
                        <span>{column.label}</span>
                        {isSorted ? (
                          <span aria-hidden="true">{sort.direction === 1 ? '↑' : '↓'}</span>
                        ) : (
                          <ArrowUpDown size={10} className="opacity-40" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      <span>{column.label}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--pi-border-subtle)]">
            {pageSlice.map((row, idx) => {
              const rowKey = row.key ?? idx;
              const isSelected = selectedRowKey !== null && selectedRowKey === rowKey;
              return (
                <tr
                  key={rowKey}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`pi-table-row ${onRowClick ? 'cursor-pointer' : ''} ${
                    isSelected ? 'pi-row-selected' : ''
                  }`}
                >
                  {columns.map(column => (
                    <td
                      key={column.key}
                      className={`px-2.5 py-2 align-middle ${
                        column.align === 'right' ? 'text-right' : ''
                      } ${column.cellClassName || ''}`}
                    >
                      {column.render ? column.render(row) : formatScalar(row[column.key])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--pi-text-muted)]">
        <span className="font-mono tabular-nums">
          Affichage{' '}
          <strong className="text-[var(--pi-text-primary)]">
            {page * pageSize + 1}–{Math.min((page + 1) * pageSize, ordered.length)}
          </strong>{' '}
          sur <strong className="text-[var(--pi-text-primary)]">{ordered.length.toLocaleString('fr-FR')}</strong>
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <PiSecondaryButton
              disabled={page === 0}
              onClick={() => setPage(p => Math.max(0, p - 1))}
              className="px-2 py-1 text-[11px]"
            >
              <ChevronLeft size={12} /> Précédent
            </PiSecondaryButton>
            <span className="px-2 font-mono tabular-nums text-[var(--pi-text-secondary)]">
              {page + 1} / {totalPages}
            </span>
            <PiSecondaryButton
              disabled={page + 1 >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              className="px-2 py-1 text-[11px]"
            >
              Suivant <ChevronRight size={12} />
            </PiSecondaryButton>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Icônes de familles de marchés identiques à PI Advanced (PredictionFiltersBar / PredictionComparisonTable).
 */
export function LightMarketFamilyIcon({ family, size = 12, className = '' }) {
  switch (family) {
    case 'SHOTS':
      return <Crosshair size={size} className={className} aria-hidden="true" />;
    case 'SOT':
      return <Target size={size} className={className} aria-hidden="true" />;
    case 'CORNERS':
      return <Flag size={size} className={className} aria-hidden="true" />;
    case 'THROWS':
      return <CornerUpRight size={size} className={className} aria-hidden="true" />;
    case 'CLASSIC':
      return <Trophy size={size} className={className} aria-hidden="true" />;
    default:
      return null;
  }
}

/* ==========================================================================
 * Dock Mode (Épinglé / Auto / Manuel + Réduire / Développer)
 * Reprend exactement le contrat, les seuils de défilement et la clé de
 * persistance de l'Explorateur PI Advanced (`PredictionIntelligenceView.jsx`),
 * avec présentation compacte uniquement par icônes pour PI Light.
 * ========================================================================== */
export const PI_DOCK_MODE_STORAGE_KEY = 'titanium_pi_explorer_dock_mode_v1';
const VALID_DOCK_MODES = ['pinned', 'auto', 'manual'];
const DOCK_MODE_ITEMS = [
  {
    id: 'pinned',
    label: 'Épinglé',
    icon: Pin,
    title: 'Épinglé : le panneau reste toujours visible pendant le défilement'
  },
  {
    id: 'auto',
    label: 'Auto',
    icon: Zap,
    title: 'Automatique : se replie au défilement descendant et réapparaît au défilement ascendant'
  },
  {
    id: 'manual',
    label: 'Manuel',
    icon: Hand,
    title: 'Manuel : repli et déploiement uniquement sur action manuelle'
  }
];

let fallbackMemoryDockMode = null;
const dockModeListeners = new Set();

function readStoredDockMode() {
  if (typeof window === 'undefined') return 'pinned';
  try {
    const raw = window.localStorage.getItem(PI_DOCK_MODE_STORAGE_KEY);
    if (VALID_DOCK_MODES.includes(raw)) return raw;
  } catch {
    // Fallback mémoire si le stockage est indisponible
  }
  return VALID_DOCK_MODES.includes(fallbackMemoryDockMode) ? fallbackMemoryDockMode : 'pinned';
}

function writeStoredDockMode(mode) {
  fallbackMemoryDockMode = mode;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PI_DOCK_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota / privacy errors
    }
  }
  for (const listener of dockModeListeners) {
    listener(mode);
  }
}

function resolveDockScrollContainer(el) {
  if (typeof window === 'undefined') return null;
  let curr = el?.parentElement || null;
  while (curr && curr !== document.body && curr !== document.documentElement) {
    const style = window.getComputedStyle(curr);
    if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
      return curr;
    }
    curr = curr.parentElement;
  }
  return window;
}

function getDockScrollTop(target) {
  if (!target) return 0;
  if (target === window) {
    return window.scrollY || document.documentElement.scrollTop || 0;
  }
  return target.scrollTop || 0;
}

export function usePiExplorerDock({ isPaused = false, onForceClosePopovers = null } = {}) {
  const [dockMode, setDockMode] = useState(() => readStoredDockMode());
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [keyboardDockActive, setKeyboardDockActive] = useState(false);

  const dockRef = useRef(null);
  const lastPointerDownInDockRef = useRef(0);
  const lastScrollTopRef = useRef(0);
  const scrollDeltaAccumRef = useRef(0);
  const dockTransitionCooldownUntilRef = useRef(0);
  const onForceCloseRef = useRef(onForceClosePopovers);
  onForceCloseRef.current = onForceClosePopovers;

  useEffect(() => {
    const onLocalSync = nextMode => {
      if (VALID_DOCK_MODES.includes(nextMode)) setDockMode(nextMode);
    };
    const onStorageSync = e => {
      if (e.key === PI_DOCK_MODE_STORAGE_KEY && VALID_DOCK_MODES.includes(e.newValue)) {
        setDockMode(e.newValue);
      }
    };
    dockModeListeners.add(onLocalSync);
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorageSync);
    }
    return () => {
      dockModeListeners.delete(onLocalSync);
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorageSync);
      }
    };
  }, []);

  const handleSelectDockMode = useCallback(nextMode => {
    if (!VALID_DOCK_MODES.includes(nextMode)) return;
    setDockMode(nextMode);
    writeStoredDockMode(nextMode);
    scrollDeltaAccumRef.current = 0;
    dockTransitionCooldownUntilRef.current = Date.now() + 200;
    if (nextMode === 'pinned') {
      setDockCollapsed(false);
    } else if (nextMode === 'auto') {
      const target = resolveDockScrollContainer(dockRef.current);
      lastScrollTopRef.current = getDockScrollTop(target);
    }
  }, []);

  const handleToggleDockCollapsed = useCallback(() => {
    scrollDeltaAccumRef.current = 0;
    dockTransitionCooldownUntilRef.current = Date.now() + 280;
    if (dockMode === 'pinned') {
      // Un repli explicite bascule en mode Manuel pour respecter le contrat Épinglé
      setDockMode('manual');
      writeStoredDockMode('manual');
      setDockCollapsed(true);
      onForceCloseRef.current?.();
      return;
    }
    setDockCollapsed(prev => {
      const next = !prev;
      if (next) onForceCloseRef.current?.();
      return next;
    });
  }, [dockMode]);

  useEffect(() => {
    if (dockMode !== 'auto') return undefined;
    const scrollTarget = resolveDockScrollContainer(dockRef.current);
    if (!scrollTarget) return undefined;

    const initialTop = getDockScrollTop(scrollTarget);
    lastScrollTopRef.current = initialTop;
    scrollDeltaAccumRef.current = 0;
    if (initialTop <= 24 && dockCollapsed) {
      setDockCollapsed(false);
    }

    const handleScroll = () => {
      // Ne replie pas automatiquement sur mobile (< md), où la barre n'est pas sticky
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        return;
      }

      const currentTop = getDockScrollTop(scrollTarget);
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      const formFieldFocusedInDock = Boolean(
        activeEl &&
          dockRef.current?.contains(activeEl) &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')
      );
      const openPopoverInDock = Boolean(
        dockRef.current?.querySelector('details[open], [aria-expanded="true"]:not([data-dock-toggle="true"])')
      );
      const dialogOpen = typeof document !== 'undefined' && Boolean(document.querySelector('[role="dialog"]'));

      if (
        isPaused ||
        openPopoverInDock ||
        dialogOpen ||
        keyboardDockActive ||
        formFieldFocusedInDock
      ) {
        lastScrollTopRef.current = currentTop;
        scrollDeltaAccumRef.current = 0;
        return;
      }

      if (Date.now() < dockTransitionCooldownUntilRef.current) {
        lastScrollTopRef.current = currentTop;
        scrollDeltaAccumRef.current = 0;
        return;
      }

      const delta = currentTop - lastScrollTopRef.current;
      if (Math.abs(delta) < 1) return;
      lastScrollTopRef.current = currentTop;

      if (
        (delta > 0 && scrollDeltaAccumRef.current < 0) ||
        (delta < 0 && scrollDeltaAccumRef.current > 0)
      ) {
        scrollDeltaAccumRef.current = delta;
      } else {
        scrollDeltaAccumRef.current += delta;
      }

      if (!dockCollapsed) {
        if (currentTop > 140 && scrollDeltaAccumRef.current >= 36) {
          dockTransitionCooldownUntilRef.current = Date.now() + 280;
          scrollDeltaAccumRef.current = 0;
          setDockCollapsed(true);
        }
      } else if (currentTop <= 24 || scrollDeltaAccumRef.current <= -28) {
        dockTransitionCooldownUntilRef.current = Date.now() + 280;
        scrollDeltaAccumRef.current = 0;
        setDockCollapsed(false);
      }
    };

    scrollTarget.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      scrollTarget.removeEventListener('scroll', handleScroll);
    };
  }, [dockMode, dockCollapsed, isPaused, keyboardDockActive]);

  const dockEventHandlers = useMemo(
    () => ({
      onPointerDownCapture: () => {
        lastPointerDownInDockRef.current = Date.now();
        setKeyboardDockActive(false);
      },
      onKeyDownCapture: e => {
        if (
          e.key === 'Tab' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight'
        ) {
          setKeyboardDockActive(true);
        }
      },
      onFocusCapture: () => {
        if (Date.now() - lastPointerDownInDockRef.current > 250) {
          setKeyboardDockActive(true);
        }
      },
      onBlurCapture: e => {
        if (!dockRef.current?.contains(e.relatedTarget)) {
          setKeyboardDockActive(false);
        }
      }
    }),
    []
  );

  return {
    dockRef,
    dockMode,
    dockCollapsed,
    handleSelectDockMode,
    handleToggleDockCollapsed,
    dockEventHandlers
  };
}

/**
 * Commandes compactes par icônes (Épinglé / Auto / Manuel + Réduire / Développer)
 * reproduisant la surbrillance, les infobulles et l'accessibilité de PI Advanced.
 */
export function PiDockModeControls({
  dockMode,
  dockCollapsed,
  onSelectMode,
  onToggleCollapsed,
  contextLabel = 'panneau de contrôle',
  className = ''
}) {
  return (
    <div className={`inline-flex items-center gap-1.5 shrink-0 ${className}`.trim()}>
      <div
        role="radiogroup"
        aria-label={`Mode du ${contextLabel}`}
        className="pi-segmented-group"
      >
        {DOCK_MODE_ITEMS.map(m => {
          const ModeIcon = m.icon;
          const active = dockMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              title={m.title}
              aria-label={`Mode ${m.label}`}
              aria-checked={active}
              data-selected={active ? 'true' : 'false'}
              data-active={active ? 'true' : 'false'}
              onClick={() => onSelectMode(m.id)}
              className="pi-segmented-btn !px-0 w-[24px] h-[24px]"
            >
              <ModeIcon size={12} className="shrink-0" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        data-dock-toggle="true"
        onClick={onToggleCollapsed}
        aria-expanded={!dockCollapsed}
        aria-label={
          dockCollapsed
            ? `Développer le ${contextLabel}`
            : `Réduire le ${contextLabel}`
        }
        title={
          dockCollapsed
            ? `Développer le ${contextLabel}`
            : `Réduire le ${contextLabel}`
        }
        className="pi-icon-btn shrink-0"
      >
        {dockCollapsed ? (
          <ChevronDown size={14} aria-hidden="true" />
        ) : (
          <ChevronUp size={14} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

/**
 * Sélecteur de ligue ergonomique (groupes canoniques, logos, pays, indicateur "Chargée").
 * Supporte `onOpenChange` et géométrie adaptative pour éviter tout masquage au défilement.
 */
export function LightLeagueSelector({
  leagueOptions = [],
  selectedPath = '',
  loadedPaths = {},
  loadingPath = '',
  onSelect,
  onOpenChange = null,
  placeholder = 'Choisir une ligue…',
  ariaLabel = 'Sélectionner une ligue',
  showReviewCounts = false,
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [popoverLayout, setPopoverLayout] = useState({ placement: 'bottom', maxHeight: 380 });
  const containerRef = useRef(null);
  const searchRef = useRef(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    onOpenChangeRef.current?.(open);
  }, [open]);

  useEffect(() => {
    return () => {
      onOpenChangeRef.current?.(false);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const updateLayout = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 768;
      const spaceBelow = viewportH - rect.bottom;
      const spaceAbove = rect.top;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const available = openUp ? spaceAbove : spaceBelow;
      const maxHeight = Math.min(380, Math.max(180, Math.floor(available - 16)));
      setPopoverLayout({ placement: openUp ? 'top' : 'bottom', maxHeight });
    };
    updateLayout();
    const onOutside = e => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = e => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', updateLayout, true);
    window.addEventListener('resize', updateLayout);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', updateLayout, true);
      window.removeEventListener('resize', updateLayout);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  const selectedOpt = useMemo(
    () => leagueOptions.find(opt => opt.path === selectedPath) || null,
    [leagueOptions, selectedPath]
  );

  const grouped = useMemo(
    () =>
      groupLeaguesCanonically(leagueOptions, {
        query,
        getDisplayName: getLeagueDisplayName,
        getCountry: getLeagueCountryLabel
      }),
    [leagueOptions, query]
  );

  return (
    <div ref={containerRef} className={`relative min-w-0 ${className}`.trim()}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        data-active={open ? 'true' : 'false'}
        onClick={() => setOpen(prev => !prev)}
        className="pi-control-field w-full h-9 px-2.5 flex items-center justify-between gap-2 text-left text-xs"
      >
        {selectedOpt ? (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <LeagueLogo league={selectedOpt.league} size="xs" className="shrink-0" />
            <span className="font-bold text-[var(--pi-text-primary)] truncate">
              {getLeagueDisplayName(selectedOpt.league)}
            </span>
            {loadedPaths[selectedOpt.path] && (
              <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                Chargée
              </span>
            )}
          </div>
        ) : (
          <span className="text-[var(--pi-text-muted)] truncate">{placeholder}</span>
        )}
        <div className="flex items-center gap-1 shrink-0">
          {loadingPath && <Loader2 size={13} className="animate-spin text-[var(--pi-tab-active)]" />}
          <ChevronDown size={14} className={`text-[var(--pi-text-muted)] transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {open && (
        <div
          role="listbox"
          style={{ maxHeight: `${popoverLayout.maxHeight}px` }}
          className={`pi-popover-surface absolute left-0 right-0 sm:min-w-[320px] z-50 overflow-hidden flex flex-col ${
            popoverLayout.placement === 'top' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'
          }`}
        >
          <div className="p-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-panel)]">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Rechercher une ligue ou un pays…"
                className="pi-control-field w-full h-8 pl-8 pr-2 text-xs"
              />
            </div>
          </div>

          <div className="overflow-y-auto p-1.5 flex flex-col gap-2 custom-scrollbar">
            {grouped.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--pi-text-muted)]">Aucune ligue trouvée.</div>
            ) : (
              grouped.map(group => (
                <div key={group.id} className="flex flex-col gap-0.5">
                  <div className="px-2 py-1 text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    {group.label}
                  </div>
                  {group.items.map(opt => {
                    const isSelected = opt.path === selectedPath;
                    const isLoaded = Boolean(loadedPaths[opt.path]);
                    const isLoading = loadingPath === opt.path;
                    const reviewedTotal = (opt.reviewed || 0) + (opt.abstained || 0);
                    return (
                      <button
                        key={opt.path}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelect?.(opt.path);
                          setOpen(false);
                        }}
                        className={`w-full px-2 py-1.5 rounded-md flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                          isSelected
                            ? 'bg-[var(--pi-bg-row-selected)] text-[var(--pi-text-primary)] font-bold'
                            : 'hover:bg-[var(--pi-bg-row-hover)] text-[var(--pi-text-secondary)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <LeagueLogo league={opt.league} size="xs" className="shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold text-[var(--pi-text-primary)]">
                              {getLeagueDisplayName(opt.league)}
                            </div>
                            <div className="text-[10px] text-[var(--pi-text-muted)] flex items-center gap-1.5">
                              <span>{getLeagueCountryLabel(opt.league) || opt.slug}</span>
                              {showReviewCounts && reviewedTotal > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                                    {reviewedTotal} P1
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isLoading && <Loader2 size={12} className="animate-spin text-[var(--pi-tab-active)]" />}
                          {isLoaded && (
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              ✓
                            </span>
                          )}
                          {isSelected && <Check size={13} className="text-[var(--pi-tab-active)]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Restitution métier structurée des différents types de preuves résolues (`facts_*.json`, `p0.*`, `hub.*`, `event`).
 * Aucun JSON brut n'est affiché par défaut ; les champs complets restent accessibles en N4.
 */
function LightFactRenderer({ parsed, result, onReference }) {
  if (!result || typeof result !== 'object') {
    return <PiWell className="p-3 text-xs">{formatScalar(result)}</PiWell>;
  }

  // 1. Fiche événement complète
  if (parsed?.kind === 'event' && result.identity) {
    const cls = classifyLightMarket(result);
    const prob = formatLightProbability(result.prediction?.probability, 2);
    const pyMeta = getPythonTierMeta(result.analyst_python?.qualitative_tier);
    const aiMeta = getAiVerdictMeta(result.analyst_ai?.effective_verdict, result.analyst_ai?.coverage);
    return (
      <div className="flex flex-col gap-3">
        <PiWell className="p-3 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-bold text-sm text-[var(--pi-text-primary)]">{cls.marketLabel}</div>
              <div className="font-mono text-xs text-[var(--pi-text-secondary)] mt-0.5">
                {formatLightSelectionSummary(result)}
              </div>
            </div>
            <PiNativeProbability valueText={prob.text} rawTitle={prob.raw || undefined} className="text-lg" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <PiAnalyticalBadge tone={pyMeta.tone}>P0 : {pyMeta.label}</PiAnalyticalBadge>
            <PiAnalyticalBadge tone={aiMeta.tone}>IA : {aiMeta.label}</PiAnalyticalBadge>
            <PiOperationalBadge tone={result.admitted ? 'retain' : 'none'}>
              {result.admitted ? 'Sélectionné P3' : 'Hors P3'}
            </PiOperationalBadge>
          </div>
          {result.analyst_python?.rationale && (
            <p className="text-[11.5px] text-[var(--pi-text-primary)]">{result.analyst_python.rationale}</p>
          )}
        </PiWell>
      </div>
    );
  }

  // 2. Analyse Python P0 (p0.*)
  if (parsed?.kind === 'p0') {
    const py = result.analyst_python || {};
    const pyMeta = getPythonTierMeta(result.python_tier || py.qualitative_tier);
    return (
      <div className="flex flex-col gap-2.5">
        <PiWell className="p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[var(--pi-text-primary)]">Soutien analytique Python P0</span>
            <PiAnalyticalBadge tone={pyMeta.tone}>{pyMeta.label}</PiAnalyticalBadge>
          </div>
          {py.rationale && <p className="text-[11.5px] text-[var(--pi-text-primary)]">{py.rationale}</p>}
          {Array.isArray(py.limitations) && py.limitations.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">Limitations</div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
                {py.limitations.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          )}
          {Array.isArray(py.counter_signals) && py.counter_signals.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Contre-signaux</div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
                {py.counter_signals.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </PiWell>
      </div>
    );
  }

  // 3. Liaison HUB (hub.*)
  if (parsed?.kind === 'hub') {
    const hubMeta = getHubLinkMeta(result.hub_event_link_status);
    return (
      <PiWell className="p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[var(--pi-text-primary)]">Statut de liaison au Master Hub</span>
          <PiOperationalBadge tone={hubMeta.tone}>{hubMeta.label}</PiOperationalBadge>
        </div>
        {result.hub && (
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
              <div className="text-[10px] text-[var(--pi-text-muted)]">Pool validé</div>
              <div className="font-bold">{result.hub.validated_pool?.observed ? 'Présent' : 'Absent'}</div>
            </div>
            <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
              <div className="text-[10px] text-[var(--pi-text-muted)]">CHOIX FINAUX</div>
              <div className="font-bold">{result.hub.choix_finaux?.observed ? 'Retenu' : 'Absent'}</div>
            </div>
          </div>
        )}
      </PiWell>
    );
  }

  const factType = parsed?.factType;

  // 4. Preuve du modèle (model.*)
  if (factType === 'model') {
    const pubOver = formatLightProbability(result.published_over, 2);
    const baseline = formatLightProbability(result.v9_baseline_before_fe001, 2);
    const b1Prob = formatLightProbability(result.b1_probability_at_event, 2);
    return (
      <PiWell className="p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[var(--pi-text-primary)]">Paramètres du modèle statistique</span>
          <PiAnalyticalBadge tone="conditional">{result.fe001_status || 'MODÈLE'}</PiAnalyticalBadge>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
            <div className="text-[10px] text-[var(--pi-text-muted)]">Lambda publié</div>
            <div className="font-mono font-bold text-sm">{formatScalar(result.lambda_published)}</div>
          </div>
          <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
            <div className="text-[10px] text-[var(--pi-text-muted)]">Écart vs référence</div>
            <div className="font-mono font-bold text-sm">
              {typeof result.lambda_minus_reference === 'number'
                ? `${result.lambda_minus_reference >= 0 ? '+' : ''}${result.lambda_minus_reference.toFixed(2)}`
                : '—'}
            </div>
          </div>
          <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
            <div className="text-[10px] text-[var(--pi-text-muted)]">Prob. Over publiée</div>
            <div className="font-mono font-bold text-sm">{pubOver.text}</div>
          </div>
          <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
            <div className="text-[10px] text-[var(--pi-text-muted)]">Baseline V9</div>
            <div className="font-mono font-bold text-sm">{baseline.text}</div>
          </div>
          <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
            <div className="text-[10px] text-[var(--pi-text-muted)]">Prob. B1</div>
            <div className="font-mono font-bold text-sm">{b1Prob.text}</div>
          </div>
          <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)]">
            <div className="text-[10px] text-[var(--pi-text-muted)]">Comptes Over / Under</div>
            <div className="font-mono font-bold text-sm">
              {formatScalar(result.native_over_min_count)} / {formatScalar(result.native_under_max_count)}
            </div>
          </div>
        </div>
      </PiWell>
    );
  }

  // 5. Observations statistiques (observations.*)
  if (factType === 'observations') {
    const sections = [
      { title: 'Faits observés', items: result.observed_facts },
      { title: 'Inférences mécanistiques', items: result.mechanistic_inferences },
      { title: 'Preuves historiques', items: result.historical_evidence }
    ].filter(s => Array.isArray(s.items) && s.items.length > 0);

    return (
      <div className="flex flex-col gap-2">
        {sections.map(sec => (
          <PiWell key={sec.title} className="p-2.5 space-y-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
              {sec.title}
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11.5px] text-[var(--pi-text-primary)]">
              {sec.items.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </PiWell>
        ))}
      </div>
    );
  }

  // 6. Mécanismes analytiques (mechanisms.*)
  if (factType === 'mechanisms') {
    return (
      <div className="flex flex-col gap-2">
        {Array.isArray(result.supporting_mechanisms) && result.supporting_mechanisms.length > 0 && (
          <PiWell className="p-2.5 space-y-1">
            <div className="text-[10px] font-extrabold uppercase text-[var(--pi-st-strong-text)]">
              Mécanismes favorables ({result.supporting_mechanisms.length})
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11.5px]">
              {result.supporting_mechanisms.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </PiWell>
        )}
        {Array.isArray(result.fragilities_and_contradictions) && result.fragilities_and_contradictions.length > 0 && (
          <PiWell className="p-2.5 space-y-1">
            <div className="text-[10px] font-extrabold uppercase text-[var(--pi-st-frag-text)]">
              Fragilités &amp; contradictions ({result.fragilities_and_contradictions.length})
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11.5px]">
              {result.fragilities_and_contradictions.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </PiWell>
        )}
      </div>
    );
  }

  // 7. Diagnostic Series (series.*)
  if (factType === 'series') {
    const relayModel = result.fe_relay ? buildFeRelayComparisonModel(result.fe_relay) : null;
    const pOver = formatLightProbability(result.proof?.p_over, 2);
    return (
      <div className="flex flex-col gap-2.5">
        <PiWell className="p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[var(--pi-text-primary)]">
              {result.direction || 'Signal'} {result.proof?.line ?? ''} · {result.proof?.family || ''}
            </span>
            <PiAnalyticalBadge tone={result.signal_state === 'FAVORABLE_SIGNAL' ? 'strong' : 'insufficient'}>
              {result.signal_state}
            </PiAnalyticalBadge>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <span className="text-[var(--pi-text-muted)]">Source :</span>{' '}
              <strong>{result.source || '—'}</strong>
            </div>
            <div>
              <span className="text-[var(--pi-text-muted)]">Référence :</span>{' '}
              <strong className="font-mono">{formatScalar(result.proof?.reference)}</strong>
            </div>
            <div>
              <span className="text-[var(--pi-text-muted)]">Prob. Over :</span>{' '}
              <strong className="font-mono">{pOver.text}</strong>
            </div>
          </div>
          {result.reason && (
            <div className="text-[11px] text-[var(--pi-text-secondary)]">Motif : {result.reason}</div>
          )}
        </PiWell>

        {relayModel?.mode === 'TEAM_VS_OPPONENT' && (
          <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead className="pi-table-head">
                <tr>
                  <th className="px-2 py-1.5 font-bold uppercase text-[9.5px]">Indicateur L5</th>
                  <th className="px-2 py-1.5 font-bold uppercase text-[9.5px] text-right">Équipe (Pour)</th>
                  <th className="px-2 py-1.5 font-bold uppercase text-[9.5px] text-right">Adversaire (Conc.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                {relayModel.rows.map(r => (
                  <tr key={r.id}>
                    <td className="px-2 py-1 font-medium">{r.label}</td>
                    <td className="px-2 py-1 text-right font-mono">{r.left}</td>
                    <td className="px-2 py-1 text-right font-mono">{r.right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // 8. Forme L5 (l5.*) & Historique de ligne (line_history.*)
  if (factType === 'l5') {
    const relayModel = buildFeRelayComparisonModel(result);
    if (relayModel?.mode === 'HOME_VS_AWAY') {
      return (
        <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
          <table className="w-full text-left text-[10.5px] border-collapse">
            <thead className="pi-table-head">
              <tr>
                <th className="px-2 py-1.5 font-bold uppercase text-[9.5px]">Métrique L5</th>
                <th className="px-2 py-1.5 font-bold uppercase text-[9.5px] text-right">Dom. WMA (Série)</th>
                <th className="px-2 py-1.5 font-bold uppercase text-[9.5px] text-right">Ext. WMA (Série)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pi-border-subtle)]">
              {relayModel.allRows.map(r => (
                <tr key={r.id}>
                  <td className="px-2 py-1 font-semibold">{r.label}</td>
                  <td className="px-2 py-1 text-right font-mono">
                    <strong>{r.homeWma}</strong> <span className="text-[9.5px] text-[var(--pi-text-muted)]">{r.homeRecent}</span>
                  </td>
                  <td className="px-2 py-1 text-right font-mono">
                    <strong>{r.awayWma}</strong> <span className="text-[9.5px] text-[var(--pi-text-muted)]">{r.awayRecent}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }

  if (factType === 'line_history') {
    const t = result.team_l5_for;
    const o = result.opponent_l5_conceded;
    return (
      <PiWell className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] space-y-1">
          <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Équipe (Pour · L5)</div>
          <div>WMA : <strong className="font-mono">{formatScalar(t?.wma)}</strong> · Réussites : <strong className="font-mono">{t?.successes ?? '—'}/{t?.observations ?? '—'}</strong></div>
          <div className="font-mono text-[10.5px] text-[var(--pi-text-secondary)]">Série : [{(t?.values || []).join(', ')}]</div>
        </div>
        <div className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] space-y-1">
          <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Adversaire (Concédé · L5)</div>
          <div>WMA : <strong className="font-mono">{formatScalar(o?.wma)}</strong> · Réussites : <strong className="font-mono">{o?.successes ?? '—'}/{o?.observations ?? '—'}</strong></div>
          <div className="font-mono text-[10.5px] text-[var(--pi-text-secondary)]">Série : [{(o?.values || []).join(', ')}]</div>
        </div>
      </PiWell>
    );
  }

  // 9. Fiche match (fixture.*)
  if (factType === 'fixture') {
    return (
      <PiWell className="p-3">
        <LightMatchIdentity
          matchup={result.matchup}
          matchId={result.match_id}
          league={result.league}
          kickoffUtc={result.kickoff_utc}
          size="sm"
        />
      </PiWell>
    );
  }

  // 10. Autres preuves structurées (goal_model, total_context, fi, tactical, contextual_tables)
  return (
    <PiWell className="p-3 space-y-2">
      <div className="text-[11px] font-semibold text-[var(--pi-text-secondary)]">
        Preuve statistique structurée ({formatLightReferenceLabel(parsed?.ref || '').label})
      </div>
      <LightStructuredFields value={result} onReference={onReference} />
    </PiWell>
  );
}

/**
 * Tiroir latéral d'inspection des références contractuelles (facts, event, p0.*, hub.*),
 * avec restitution métier prioritaire et contrat brut en N4.
 */
export function LightReferenceInspectorDrawer({
  client,
  resolvedRawEvents,
  eventLeagueById,
  compactEventsById = null,
  eventHintsById = null,
  leaguePath,
  leagueOptions,
  reference,
  canGoBack,
  onBack,
  onNavigateReference,
  onLeagueLoaded,
  onClose,
  onOpenInLeagues
}) {
  const [showRawN4, setShowRawN4] = useState(false);
  const parsed = useMemo(() => parseLightReference(reference), [reference]);
  const refMeta = useMemo(() => formatLightReferenceLabel(reference), [reference]);
  const knownLeaguePath = parsed?.eventId
    ? eventLeagueById[parsed.eventId] ||
      compactEventsById?.get?.(parsed.eventId)?.leaguePath ||
      eventHintsById?.get?.(parsed.eventId)?.leaguePath ||
      ''
    : '';
  const [target, setTarget] = useState(knownLeaguePath || leaguePath || '');
  const [result, setResult] = useState(undefined);
  const [resolvedLeaguePath, setResolvedLeaguePath] = useState(knownLeaguePath || leaguePath || '');
  const [resolving, setResolving] = useState(false);
  const [failure, setFailure] = useState('');
  const reqIdRef = useRef(0);

  useEffect(() => {
    setShowRawN4(false);
  }, [reference]);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const runResolve = useCallback(
    async chosenLeaguePath => {
      const reqId = ++reqIdRef.current;
      setResolving(true);
      setFailure('');
      setResult(undefined);
      try {
        let localEvents = resolvedRawEvents;
        let effectiveLeague = knownLeaguePath || chosenLeaguePath || leaguePath || '';
        if (
          parsed &&
          (parsed.kind === 'event' || parsed.kind === 'p0') &&
          !Object.hasOwn(localEvents, parsed.eventId) &&
          effectiveLeague
        ) {
          const loadedDoc = await client.load(effectiveLeague);
          if (reqId !== reqIdRef.current) return;
          onLeagueLoaded(effectiveLeague, loadedDoc);
          localEvents = loadedDoc.events || {};
        }
        const value = await client.resolve(reference, localEvents, effectiveLeague || null);
        if (reqId !== reqIdRef.current) return;
        setResult(value);
        setResolvedLeaguePath(effectiveLeague);
      } catch (e) {
        if (reqId !== reqIdRef.current) return;
        setFailure(e.message);
      } finally {
        if (reqId === reqIdRef.current) setResolving(false);
      }
    },
    [client, knownLeaguePath, leaguePath, onLeagueLoaded, parsed, reference, resolvedRawEvents]
  );

  useEffect(() => {
    const initialTarget = knownLeaguePath || leaguePath || '';
    setTarget(initialTarget);
    setResult(undefined);
    setFailure('');
    setResolvedLeaguePath(initialTarget);
    if (!parsed) {
      setFailure(`Prediction Intelligence Light : référence inconnue : ${reference}`);
      return;
    }
    const canAutoResolve =
      parsed.kind === 'fact' ||
      parsed.kind === 'hub' ||
      Object.hasOwn(resolvedRawEvents, parsed.eventId) ||
      Boolean(initialTarget);
    if (canAutoResolve) {
      runResolve(initialTarget);
    }
    return () => {
      reqIdRef.current += 1;
    };
  }, [reference, knownLeaguePath, leaguePath]);

  const needsLeagueChoice =
    parsed && (parsed.kind === 'event' || parsed.kind === 'p0') && !Object.hasOwn(resolvedRawEvents, parsed.eventId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur de référence contractuelle"
    >
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside className="pi-drawer-panel relative z-10 w-full sm:w-[540px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full border-t sm:border-t-0 sm:border-l rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>

        <header className="px-4 py-3 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-dom-audit)]">
              Inspecteur de référence · {refMeta.shortTag}
            </div>
            <div className="text-sm font-extrabold text-[var(--pi-text-primary)] truncate mt-0.5" title={reference}>
              {refMeta.label}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canGoBack && (
              <PiSecondaryButton onClick={onBack} className="px-2 py-1 text-[11px]">
                <ArrowLeft size={12} /> Retour
              </PiSecondaryButton>
            )}
            <PiSecondaryButton onClick={onClose} aria-label="Fermer l'inspecteur de référence" className="p-1.5">
              <X size={14} />
            </PiSecondaryButton>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3 text-xs custom-scrollbar">
          {parsed && (parsed.kind === 'event' || parsed.kind === 'p0') && (
            <PiWell className="p-3 flex flex-col gap-2">
              <p className="text-[11px] text-[var(--pi-text-secondary)]">
                {needsLeagueChoice
                  ? 'Événement non chargé en mémoire : sélectionnez sa ligue pour résoudre cette référence.'
                  : 'Résolution inter-ligues disponible en sélectionnant une autre ligue.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Ligue cible pour résolution"
                  className="pi-control-field h-8 px-2 text-xs flex-1 min-w-[180px]"
                  value={target}
                  onChange={e => {
                    const nextPath = e.target.value;
                    setTarget(nextPath);
                    if (nextPath) runResolve(nextPath);
                  }}
                >
                  <option value="">Ligue courante / en mémoire</option>
                  {leagueOptions.map(opt => (
                    <option key={opt.path} value={opt.path}>
                      {getLeagueDisplayName(opt.league)}
                    </option>
                  ))}
                </select>
                {failure && (
                  <PiSecondaryButton disabled={resolving} onClick={() => runResolve(target)}>
                    Réessayer
                  </PiSecondaryButton>
                )}
              </div>
            </PiWell>
          )}

          {resolving && (
            <div className="flex items-center gap-2 py-6 justify-center text-[var(--pi-text-muted)]">
              <Loader2 size={15} className="animate-spin text-[var(--pi-tab-active)]" />
              <span>Résolution vérifiée SHA-256 en cours…</span>
            </div>
          )}

          {failure && (
            <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-600 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>{failure}</span>
            </div>
          )}

          {result !== undefined && (
            <div className="flex flex-col gap-3">
              {result?.available_in_p1_comparison === false && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">
                  Événement absent du catalogue de comparaison P1 (aucune substitution effectuée).
                </div>
              )}

              {result?.identity?.event_id && resolvedLeaguePath && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-panel)]">
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--pi-text-primary)] truncate">
                      {classifyLightMarket(result).marketLabel} · {formatLightSelectionSummary(result)}
                    </div>
                    <div className="text-[10.5px] text-[var(--pi-text-muted)]">
                      {getLeagueDisplayName(result.identity.league || resolvedLeaguePath.slice(8, -5))}
                    </div>
                  </div>
                  <PiSecondaryButton
                    onClick={() => onOpenInLeagues(resolvedLeaguePath, result.identity.event_id)}
                    className="shrink-0"
                  >
                    <ExternalLink size={12} /> Ouvrir dans Ligues
                  </PiSecondaryButton>
                </div>
              )}

              {/* Restitution métier structurée */}
              <LightFactRenderer parsed={parsed} result={result} onReference={onNavigateReference} />

              {/* Traçabilité N4 repliée */}
              <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-2">
                <div>
                  <PiTechnicalButton expanded={showRawN4} onClick={() => setShowRawN4(prev => !prev)}>
                    Données brutes &amp; identifiant technique (N4)
                  </PiTechnicalButton>
                </div>
                {showRawN4 && (
                  <PiWell className="p-3 space-y-2">
                    <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] break-all">
                      Référence : {reference}
                    </div>
                    <LightStructuredFields value={result} onReference={onNavigateReference} />
                  </PiWell>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
