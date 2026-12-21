import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trophy,
  Users,
  X
} from 'lucide-react';
import {
  getEventDisplayMeta,
  getEventLineGroupSiblings,
  getEventTicketJoin
} from '../../utils/piLightLoader';
import {
  buildReadableReferenceChips,
  classifyLightMarket,
  formatLightOdds,
  formatLightProbability,
  formatLightSelectionSummary,
  formatScalar,
  getAiVerdictMeta,
  getLightDiscoveryDecisionMeta,
  getLightDiscoveryReasonLabel,
  getLightLaneMeta,
  getNativeAdmissionMeta,
  getPythonTierMeta,
  groupLightLeagueEvents
} from '../../utils/piLightPresentation';
import {
  buildLightAnalyticalFilterChips,
  computeAnalyticalWhatIfCounts,
  countActiveAnalyticalFilters,
  ESTIMATED_LIVE_WINDOW_MINUTES,
  INITIAL_LIGHT_LEAGUE_FILTERS,
  isLightEventLive,
  leagueEventPassesFilters,
  sortLightLeagueEvents
} from '../../utils/piLightFilters';
import { buildSeriesDiagnosticTableModel } from '../../utils/predictionIntelligencePresentation';
import { PiLightAnalyticalFiltersDrawer } from './PiLightAnalyticalFiltersDrawer';
import { MatchSelectorPopover } from './PredictionSelectorsBar';
import { TeamLogo } from '../../utils/teamLogos';
import { getLeagueDisplayName, LeagueLogo } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiInspectButton,
  PiLocalProposalBadge,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';
import {
  LightAiArgumentsBlock,
  LightComparisonCard,
  LightDataTable,
  LightLeagueSelector,
  LightMarketFamilyIcon,
  LightMatchIdentity,
  LightMetricTile,
  LightReferenceChip,
  LightStructuredFields,
  PiDockModeControls,
  useIsDesktopXl,
  usePiExplorerDock
} from './PiLightShared';

const MARKET_FAMILY_CHIPS = [
  { id: 'ALL', label: 'Toutes familles' },
  { id: 'SHOTS', label: 'Tirs' },
  { id: 'SOT', label: 'Tirs cadrés' },
  { id: 'CORNERS', label: 'Corners' },
  { id: 'THROWS', label: 'Touches' },
  { id: 'CLASSIC', label: 'Classiques' }
];

const SCOPE_OPTIONS = [
  { id: 'ALL', label: 'Tous scopes' },
  { id: 'MATCH_TOTAL', label: 'Match Total' },
  { id: 'H2H_STATS', label: 'H2H Statistiques' },
  { id: 'TEAM_HOME', label: 'Team Domicile' },
  { id: 'TEAM_AWAY', label: 'Team Extérieur' },
  { id: 'CLASSIC', label: 'Classiques' }
];

function renderScopeIcon(scope) {
  switch (scope) {
    case 'MATCH_TOTAL':
      return <Layers size={12} className="text-[var(--pi-dom-det)] shrink-0" />;
    case 'H2H_STATS':
      return <ArrowLeftRight size={12} className="text-[var(--pi-dom-expert)] shrink-0" />;
    case 'TEAM_HOME':
    case 'TEAM_AWAY':
      return <Users size={12} className="text-[var(--pi-dom-fi)] shrink-0" />;
    default:
      return <Trophy size={12} className="text-[var(--pi-text-muted)] shrink-0" />;
  }
}

/**
 * Panneau métier structuré du contexte P0 d'un match isolé (zéro JSON brut par défaut).
 */
function LightMatchContextPanel({ matchObj, onReference }) {
  const [expanded, setExpanded] = useState(false);
  const [showRawN4, setShowRawN4] = useState(false);

  if (!matchObj) return null;

  const gds = matchObj.goal_distribution_summary || {};
  const dyn = matchObj.match_context_and_dynamics || {};
  const ks = dyn.kill_switch_diagnostics || null;
  const psych = dyn.team_psychology || null;
  const redFlags = dyn.tactical_red_flags || null;
  const teamQual = matchObj.team_line_analysis?.qualification_by_market || null;
  const topScores = Object.values(gds.top_3_exact_scores || {});

  return (
    <PiSurfacePanel className="px-3.5 py-2.5 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LightMatchIdentity
          matchup={matchObj.matchup}
          matchId={matchObj.match_id}
          league={matchObj.league}
          kickoffUtc={matchObj.kickoff_utc}
          size="xs"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {typeof gds.lambda_home === 'number' && typeof gds.lambda_away === 'number' && (
            <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[11px]">
              λ Dom. <strong>{gds.lambda_home.toFixed(2)}</strong> · λ Ext.{' '}
              <strong>{gds.lambda_away.toFixed(2)}</strong>
            </span>
          )}
          {ks && (
            <PiOperationalBadge tone={ks.active ? 'refuse' : 'retain'} title={`${ks.rule_id || ''} · ${ks.input_name || ''}`}>
              Kill Switch : {ks.active ? 'Actif' : 'Inactif'}
            </PiOperationalBadge>
          )}
          <PiSecondaryButton onClick={() => setExpanded(prev => !prev)} className="px-2.5 py-1 text-[11px]">
            {expanded ? 'Masquer le contexte match' : 'Contexte P0 & dynamiques'}
          </PiSecondaryButton>
        </div>
      </div>

      {expanded && (
        <div className="pt-2.5 border-t border-[var(--pi-border-subtle)] flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <PiWell className="p-2.5 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-dom-det)]">
                Modèle de buts &amp; Scores
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div>
                  Indice conf. : <strong className="font-mono">{formatScalar(gds.confidence_index)}</strong>
                </div>
                <div>
                  Rho dyn. : <strong className="font-mono">{formatScalar(gds.rho_dynamic)}</strong>
                </div>
              </div>
              {topScores.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {topScores.map((s, idx) => (
                    <span
                      key={idx}
                      className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] font-mono text-[10.5px]"
                    >
                      {s.Score || s.score} ({formatLightProbability(s.Prob ?? s.probability, 2).text})
                    </span>
                  ))}
                </div>
              )}
            </PiWell>

            <PiWell className="p-2.5 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-dom-risk)]">
                Dynamiques &amp; Garde-fous
              </div>
              <div className="space-y-1 text-[11px]">
                {redFlags && (
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      Ouverture : <strong className="font-mono">{formatScalar(redFlags.match_openness_index)}</strong>
                    </span>
                    <span>
                      Faux favori : <strong>{redFlags.IS_FALSE_FAVORITE ? 'OUI' : 'Non'}</strong>
                    </span>
                  </div>
                )}
                {ks && (
                  <div className="font-mono text-[10.5px] text-[var(--pi-text-secondary)]">
                    KS {ks.rule_id} : val {formatScalar(ks.input_value)} / seuil {formatScalar(ks.threshold)} (marge{' '}
                    {formatScalar(ks.margin)})
                  </div>
                )}
              </div>
            </PiWell>

            <PiWell className="p-2.5 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-dom-fi)]">
                JUSTICE TENSION &amp; Motivation
              </div>
              {psych ? (
                <div className="grid grid-cols-2 gap-1 text-[11px] font-mono">
                  <span>Z Dom. : <strong>{formatScalar(psych.home_justice_z_score)}</strong></span>
                  <span>Z Ext. : <strong>{formatScalar(psych.away_justice_z_score)}</strong></span>
                  <span>Net : <strong>{formatScalar(psych.net_justice_tension)}</strong></span>
                  <span>
                    Motiv. : <strong>{formatScalar(psych.motivation_home)}</strong> / <strong>{formatScalar(psych.motivation_away)}</strong>
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-[var(--pi-text-muted)]">Données psychologiques non publiées.</span>
              )}
            </PiWell>
          </div>

          {teamQual && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Team Stats :
              </span>
              {Object.entries(teamQual).map(([mkt, info]) => (
                <span
                  key={mkt}
                  className="px-2 py-0.5 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] font-mono text-[10.5px]"
                >
                  {mkt} : <strong>{info.supported}/{info.assessed}</strong> ({info.status})
                </span>
              ))}
            </div>
          )}

          <div>
            <PiTechnicalButton expanded={showRawN4} onClick={() => setShowRawN4(prev => !prev)}>
              Contexte brut du match (N4)
            </PiTechnicalButton>
            {showRawN4 && (
              <PiWell className="p-2.5 mt-1.5">
                <LightStructuredFields value={matchObj} onReference={onReference} />
              </PiWell>
            )}
          </div>
        </div>
      )}
    </PiSurfacePanel>
  );
}

/**
 * Inspecteur latéral d'événement inspiré de PredictionInspectorDrawer (4 niveaux N1–N4).
 */
function PiLightEventInspector({
  eventId,
  event,
  events,
  resolvedEvents,
  matchObj,
  judgments,
  ticketData,
  lanesData,
  hasLanesDocument,
  ticketIndexes,
  loadingPath,
  onLoadTicketsAndLanes,
  onSelectEvent,
  onOpenTicket,
  onReference,
  ticketLabel,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  currentIndex,
  totalCount,
  mode = 'inline'
}) {
  const [showN4, setShowN4] = useState(false);

  useEffect(() => {
    setShowN4(false);
  }, [eventId]);

  useEffect(() => {
    if (!event) return;
    const onKey = e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && hasPrev) {
        e.preventDefault();
        onPrev?.();
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && hasNext) {
        e.preventDefault();
        onNext?.();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [event, hasPrev, hasNext, onClose, onPrev, onNext]);

  const matchName = matchObj?.matchup || event?.identity?.match_id || '';
  const eventDisplay = useMemo(() => (event ? getEventDisplayMeta(event, matchName) : null), [event, matchName]);
  const marketCls = useMemo(() => (event ? classifyLightMarket(event) : null), [event]);
  const lineGroupSiblings = useMemo(() => (event ? getEventLineGroupSiblings(events, event) : []), [events, event]);
  const eventTicketJoin = useMemo(() => (event ? getEventTicketJoin(event, ticketIndexes) : null), [event, ticketIndexes]);

  if (!event || !eventDisplay || !marketCls) return null;

  const probDisp = formatLightProbability(event.prediction?.probability, 2);
  const candProbDisp = formatLightProbability(event.candidate_probability, 2);
  const refOddsDisp = formatLightOdds(event.reference_odds);
  const bookPriceDisp = formatLightOdds(event.bookmaker_price);

  const pyMeta = getPythonTierMeta(event.analyst_python?.qualitative_tier);
  const aiMeta = getAiVerdictMeta(event.analyst_ai?.effective_verdict, event.analyst_ai?.coverage);
  const nativeMeta = getNativeAdmissionMeta(event.native_admission);
  const discMeta = event.discovery?.decision ? getLightDiscoveryDecisionMeta(event.discovery.decision) : null;

  const comparisons = (event.alternatives?.comparisons || []).map(cid => [cid, judgments?.comparisons?.[cid]]);
  const seriesTable = event.analyst_python?.series_contexts?.length
    ? buildSeriesDiagnosticTableModel({
        signal_state: event.analyst_python?.series_signal_state || 'AVAILABLE',
        contexts: event.analyst_python.series_contexts
      })
    : null;

  const evidenceRefs = Object.values(event.evidence || {}).filter(val => typeof val === 'string' && val);
  const evidenceChips = buildReadableReferenceChips(evidenceRefs, { resolvedEvents });

  const body = (
    <>
      <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)]">
            Inspecteur événement
          </span>
          {totalCount > 0 && currentIndex >= 0 && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10.5px] font-mono text-[var(--pi-text-secondary)]">
              {currentIndex + 1}/{totalCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {(hasPrev || hasNext) && (
            <>
              <PiSecondaryButton disabled={!hasPrev} onClick={onPrev} aria-label="Événement précédent" className="p-1.5">
                <ChevronLeft size={14} />
              </PiSecondaryButton>
              <PiSecondaryButton disabled={!hasNext} onClick={onNext} aria-label="Événement suivant" className="p-1.5">
                <ChevronRight size={14} />
              </PiSecondaryButton>
            </>
          )}
          <PiSecondaryButton onClick={onClose} aria-label="Fermer l'inspecteur" className="p-1.5 ml-1">
            <X size={14} />
          </PiSecondaryButton>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 flex flex-col gap-4 custom-scrollbar text-xs">
        {/* N1 — Lecture immédiate */}
        <section className="flex flex-col gap-2.5">
          <span className="pi-level-tag">N1 · Lecture immédiate</span>

          <LightMatchIdentity
            matchup={matchObj?.matchup}
            matchId={event.identity?.match_id}
            league={event.identity?.league}
            kickoffUtc={matchObj?.kickoff_utc || event.temporal_status?.kickoff_utc}
            size="xs"
          />

          <div className="flex items-start justify-between gap-3 pt-1">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--pi-text-primary)] leading-snug">
                <LightMarketFamilyIcon family={marketCls.family} size={14} className="shrink-0 text-[var(--pi-text-muted)]" />
                <span>{marketCls.marketLabel}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span className="px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[11px] font-bold text-[var(--pi-text-primary)]">
                  {event.identity?.direction || '—'}
                  {event.identity?.line !== null && event.identity?.line !== undefined ? ` ${event.identity.line}` : ''}
                </span>
                <span className="font-mono text-[11px] text-[var(--pi-text-muted)]">{event.identity?.side}</span>
                {eventDisplay.isTeamEvent && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--pi-text-primary)]">
                    <TeamLogo teamName={event.identity.team} league={event.identity?.league} size="xs" />
                    <span>{event.identity.team}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Prob. native
              </div>
              <PiNativeProbability
                valueText={probDisp.text}
                rawTitle={probDisp.raw ? `Valeur source exacte : ${probDisp.raw}` : undefined}
                className="text-xl leading-tight"
              />
              {event.prediction?.probabilistic_stage && (
                <div className="font-mono text-[9.5px] text-[var(--pi-text-dim)]">
                  {event.prediction.probabilistic_stage}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
            <PiAnalyticalBadge tone={pyMeta.tone} title={`Python P0 : ${pyMeta.code}`}>
              P0 : {pyMeta.label}
            </PiAnalyticalBadge>
            <PiAnalyticalBadge tone={aiMeta.tone} title={`IA P1 : ${aiMeta.code} (couverture ${event.analyst_ai?.coverage || 'NOT_REVIEWED'})`}>
              IA : {aiMeta.label}
            </PiAnalyticalBadge>
            <PiOperationalBadge tone={nativeMeta.tone} title={`Admission native : ${nativeMeta.code}`}>
              {nativeMeta.shortLabel}
            </PiOperationalBadge>
            <PiOperationalBadge
              tone={event.admitted ? 'retain' : 'none'}
              title={`Sélection P3 (admitted=${String(event.admitted)})`}
            >
              P3 : {event.admitted ? `Sélectionné (${event.selected_ticket_ids?.length || 0})` : 'Hors P3'}
            </PiOperationalBadge>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <PiWell className="px-2.5 py-1.5">
              <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Prob. candidate</div>
              <div className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)]" title={candProbDisp.raw || undefined}>
                {candProbDisp.text}
              </div>
            </PiWell>
            <PiWell className="px-2.5 py-1.5">
              <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Cote réf.</div>
              <div className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)]" title={refOddsDisp.raw || undefined}>
                {refOddsDisp.text}
              </div>
            </PiWell>
            <PiWell className="px-2.5 py-1.5">
              <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Prix book</div>
              <div className="font-mono tabular-nums font-bold text-[var(--pi-text-primary)]" title={event.bookmaker_price_status || undefined}>
                {bookPriceDisp.text}
              </div>
              {event.bookmaker_price_status && (
                <div className="text-[9px] font-mono text-[var(--pi-text-dim)] truncate">
                  {event.bookmaker_price_status}
                </div>
              )}
            </PiWell>
          </div>
        </section>

        {/* N2 — Lignes alternatives & Comparaisons */}
        {(lineGroupSiblings.length > 0 || comparisons.length > 0) && (
          <section className="flex flex-col gap-2.5 pt-3 border-t border-[var(--pi-border-strong)]">
            <div className="flex items-center justify-between gap-2">
              <span className="pi-level-tag">N2 · Lignes alternatives ({lineGroupSiblings.length})</span>
              {event.alternatives?.preference && (
                <span className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                  Préférence : <strong className="text-[var(--pi-text-primary)]">{event.alternatives.preference}</strong>
                </span>
              )}
            </div>

            {lineGroupSiblings.length > 0 && (
              <div className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] overflow-hidden">
                <table className="w-full text-left text-[11px] border-collapse">
                  <thead className="pi-table-head">
                    <tr>
                      <th className="px-2 py-1.5 font-extrabold uppercase text-[9.5px]">Ligne</th>
                      <th className="px-2 py-1.5 font-extrabold uppercase text-[9.5px] text-right">Prob.</th>
                      <th className="px-2 py-1.5 font-extrabold uppercase text-[9.5px]">P0 / IA</th>
                      <th className="px-2 py-1.5 font-extrabold uppercase text-[9.5px] text-right">P3</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                    {lineGroupSiblings.map(([sibId, sib]) => {
                      const isActive = sibId === eventId;
                      const sibProb = formatLightProbability(sib.prediction?.probability, 2);
                      const sibAi = getAiVerdictMeta(sib.analyst_ai?.effective_verdict, sib.analyst_ai?.coverage);
                      const sibPy = getPythonTierMeta(sib.analyst_python?.qualitative_tier);
                      return (
                        <tr
                          key={sibId}
                          onClick={() => onSelectEvent(sibId)}
                          className={`pi-table-row cursor-pointer ${isActive ? 'pi-row-selected' : ''}`}
                        >
                          <td className="px-2 py-1.5 font-mono font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
                            {sib.identity?.direction} {formatScalar(sib.identity?.line)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)]" title={sibProb.raw || undefined}>
                            {sibProb.text}
                          </td>
                          <td className="px-2 py-1.5">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] text-[var(--pi-text-muted)]" title={`Python : ${sibPy.code}`}>
                                {sibPy.label}
                              </span>
                              {sib.analyst_ai?.coverage !== 'NOT_REVIEWED' && (
                                <PiAnalyticalBadge tone={sibAi.tone} className="px-1.5 py-0 text-[9.5px]" title={`IA : ${sibAi.code}`}>
                                  {sibAi.shortLabel}
                                </PiAnalyticalBadge>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            {sib.admitted ? (
                              <PiOperationalBadge tone="retain" className="px-1.5 py-0 text-[9.5px]">
                                Oui
                              </PiOperationalBadge>
                            ) : (
                              <span className="text-[10px] text-[var(--pi-text-dim)]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {comparisons.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                  Comparaisons publiées ({comparisons.length})
                </div>
                {comparisons.map(([cid, comp]) => {
                  const arg = comp ? judgments?.independent_arguments?.[comp.request_id]?.[comp.argument] : null;
                  return (
                    <LightComparisonCard
                      key={cid}
                      compId={cid}
                      comp={comp}
                      arg={arg}
                      judgments={judgments}
                      resolvedEvents={resolvedEvents}
                      onReference={onReference}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* N3 — Soutien analytique Python P0 & Jugement IA P1 */}
        <section className="flex flex-col gap-2.5 pt-3 border-t border-[var(--pi-border-strong)]">
          <span className="pi-level-tag">N3 · Analyse Python P0 &amp; Jugement IA P1</span>

          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-dom-expert)]">
              Jugement IA P1 &amp; Confrontation
            </div>
            <LightAiArgumentsBlock
              analystAi={event.analyst_ai}
              judgments={judgments}
              resolvedEvents={resolvedEvents}
              onReference={onReference}
              compact
            />
          </div>

          {event.analyst_python && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-dom-det)]">
                  Préqualification Python P0
                </span>
                <PiAnalyticalBadge tone={pyMeta.tone} title={pyMeta.code}>
                  {pyMeta.label}
                </PiAnalyticalBadge>
              </div>

              {event.analyst_python.rationale && (
                <p className="text-[11.5px] leading-relaxed text-[var(--pi-text-primary)]">
                  {event.analyst_python.rationale}
                </p>
              )}

              {Array.isArray(event.analyst_python.limitations) && event.analyst_python.limitations.length > 0 && (
                <div className="rounded border border-amber-500/30 bg-amber-500/5 p-2 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                    Limitations documentées P0
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
                    {event.analyst_python.limitations.map((lim, i) => (
                      <li key={i}>{lim}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(event.analyst_python.counter_signals) && event.analyst_python.counter_signals.length > 0 && (
                <div className="rounded border border-rose-500/30 bg-rose-500/5 p-2 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">
                    Contre-signaux P0
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
                    {event.analyst_python.counter_signals.map((sig, i) => (
                      <li key={i}>{sig}</li>
                    ))}
                  </ul>
                </div>
              )}

              {seriesTable && seriesTable.contextRows.length > 0 && (
                <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
                  <table className="w-full text-left text-[10.5px] border-collapse">
                    <thead className="pi-table-head">
                      <tr>
                        <th className="px-2 py-1 font-bold uppercase text-[9.5px]">Rôle / Scope</th>
                        <th className="px-2 py-1 font-bold uppercase text-[9.5px] text-right">Moy.</th>
                        <th className="px-2 py-1 font-bold uppercase text-[9.5px] text-right">Q20 / Q50 / Q80</th>
                        <th className="px-2 py-1 font-bold uppercase text-[9.5px]">Tendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                      {seriesTable.contextRows.map(ctx => (
                        <tr key={ctx.id}>
                          <td className="px-2 py-1">
                            <div className="font-semibold text-[var(--pi-text-primary)]">{ctx.roleLabel}</div>
                            <div className="text-[9.5px] text-[var(--pi-text-muted)]">{ctx.scopeLabel}</div>
                          </td>
                          <td className="px-2 py-1 text-right font-mono tabular-nums">{ctx.profileMean}</td>
                          <td className="px-2 py-1 text-right font-mono tabular-nums text-[var(--pi-text-muted)]">
                            {ctx.q20} / {ctx.q50} / {ctx.q80}
                          </td>
                          <td className="px-2 py-1 text-[var(--pi-text-secondary)]">
                            {ctx.trendLabel || ctx.trendStatus || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* N4 — Nomination, Voies, Admissions, Tickets, Preuves & Contrat brut */}
        <section className="flex flex-col gap-2.5 pt-3 border-t border-[var(--pi-border-strong)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pi-level-tag">N4 · Voies, Admissions &amp; Preuves</span>
            {(!ticketData || (hasLanesDocument && !lanesData)) && (
              <PiSecondaryButton
                disabled={Boolean(loadingPath)}
                onClick={onLoadTicketsAndLanes}
                className="px-2 py-0.5 text-[10.5px]"
              >
                {loadingPath ? 'Chargement…' : 'Charger tickets & voies'}
              </PiSecondaryButton>
            )}
          </div>

          <PiWell className="p-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <PiOperationalBadge tone={nativeMeta.tone} title={nativeMeta.code}>
                Natif : {nativeMeta.label}
              </PiOperationalBadge>
              {discMeta && event.discovery?.decision !== 'NOT_REQUESTED' && (
                discMeta.kind === 'proposal' ? (
                  <PiLocalProposalBadge title={discMeta.code}>{discMeta.label}</PiLocalProposalBadge>
                ) : (
                  <PiOperationalBadge tone={discMeta.kind === 'refuse' ? 'refuse' : 'none'} title={discMeta.code}>
                    Voie C : {discMeta.shortLabel}
                  </PiOperationalBadge>
                )
              )}
              {eventTicketJoin?.laneEntries?.map(entry => (
                <PiLocalProposalBadge key={`${entry.lane}-${entry.rank}`}>
                  {getLightLaneMeta(entry.lane).shortLabel} · rang #{entry.rank}
                </PiLocalProposalBadge>
              ))}
            </div>

            {Array.isArray(event.discovery?.reasons) && event.discovery.reasons.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {event.discovery.reasons.map(r => (
                  <PiWarningBadge key={r} title={r}>
                    {getLightDiscoveryReasonLabel(r)}
                  </PiWarningBadge>
                ))}
              </div>
            )}

            {eventTicketJoin?.selectedTickets?.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-[var(--pi-border-subtle)]">
                <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">
                  Tickets sélectionnés P3 ({eventTicketJoin.selectedTickets.length})
                </div>
                {eventTicketJoin.selectedTickets.map(({ ticket_id, ticket }) => (
                  <button
                    key={ticket_id}
                    type="button"
                    onClick={() => onOpenTicket(ticket_id, `Ligues · ${eventDisplay.title}`)}
                    className="w-full text-left px-2 py-1 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] hover:bg-[var(--pi-bg-row-hover)] flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-[var(--pi-text-primary)]">
                      {ticket ? ticketLabel(ticket_id) : 'Ticket sélectionné P3'}
                    </span>
                    <ExternalLink size={11} className="shrink-0 text-[var(--pi-tab-active)]" />
                  </button>
                ))}
              </div>
            )}

            {ticketData && eventTicketJoin?.candidateTickets?.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-[var(--pi-border-subtle)]">
                <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">
                  Tickets liés à la sélection ({eventTicketJoin.candidateTickets.length})
                </div>
                {eventTicketJoin.candidateTickets.map(ticket => (
                  <button
                    key={ticket.ticket_id}
                    type="button"
                    onClick={() => onOpenTicket(ticket.ticket_id, `Ligues · ${eventDisplay.title}`)}
                    className="w-full text-left px-2 py-1 rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] hover:bg-[var(--pi-bg-row-hover)] flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-[var(--pi-text-primary)]">
                      <span className="font-mono text-[10px] mr-1.5 text-[var(--pi-text-muted)]">{ticket.product_code}</span>
                      {ticketLabel(ticket.ticket_id)}
                    </span>
                    <ExternalLink size={11} className="shrink-0 text-[var(--pi-tab-active)]" />
                  </button>
                ))}
              </div>
            )}
          </PiWell>

          {evidenceChips.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Preuves statistiques liées ({evidenceChips.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {evidenceChips.map(chip => (
                  <LightReferenceChip
                    key={chip.ref}
                    reference={chip.ref}
                    label={chip.label}
                    onReference={onReference}
                  />
                ))}
              </div>
            </div>
          )}

          <PiTechnicalButton expanded={showN4} onClick={() => setShowN4(prev => !prev)}>
            Détails contractuels bruts (N4)
          </PiTechnicalButton>

          {showN4 && (
            <PiWell className="p-2.5">
              <LightStructuredFields
                value={{
                  identity: event.identity,
                  prediction: event.prediction,
                  b_selection: event.b_selection ?? null,
                  candidate_id: event.candidate_id ?? null,
                  native_admission: event.native_admission,
                  rule_qualification: event.rule_qualification,
                  operational_admission: event.operational_admission,
                  temporal_status: event.temporal_status,
                  ...(Object.hasOwn(event, 'composition_status') ? { composition_status: event.composition_status } : {}),
                  native_path: event.native_path,
                  hub: event.hub,
                  evidence: event.evidence
                }}
                onReference={onReference}
              />
            </PiWell>
          )}
        </section>
      </div>
    </>
  );

  if (mode === 'inline') {
    return (
      <aside
        aria-label="Inspecteur latéral événement PI Light"
        className="pi-inspector-surface pi-split-inspector flex flex-col overflow-hidden max-h-[calc(100vh-140px)]"
        style={{ top: '124px' }}
      >
        {body}
      </aside>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur événement PI Light"
    >
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside className="pi-inspector-surface relative z-10 w-full sm:w-[480px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>
        {body}
      </aside>
    </div>
  );
}

export function PiLightLeaguesView({
  indexProfile = '1.0',
  eventIndex = null,
  eventIndexLoading = false,
  leagueOptions = [],
  loadedDocs = {},
  resolvedEvents = {},
  leaguePath,
  league,
  loading,
  loadingPath,
  filters,
  onChangeFilters,
  onResetFilters,
  onSelectLeague,
  onLoadLeagueDetail = null,
  eventId,
  onSelectEvent,
  judgments,
  ticketData,
  lanesData,
  hasLanesDocument,
  ticketIndexes,
  onLoadTicketsAndLanes,
  onOpenTicket,
  onReference,
  ticketLabel,
  stickyDockTop = '42px',
  nowMs = Date.now()
}) {
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' | 'table'
  const [leagueSelectorOpen, setLeagueSelectorOpen] = useState(false);
  const [matchSelectorOpen, setMatchSelectorOpen] = useState(false);
  const [visibleMatchesCount, setVisibleMatchesCount] = useState(6);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDesktopXl = useIsDesktopXl();
  const anySelectorOpen = leagueSelectorOpen || matchSelectorOpen;
  const {
    dockRef,
    dockMode,
    dockCollapsed,
    handleSelectDockMode,
    handleToggleDockCollapsed,
    dockEventHandlers
  } = usePiExplorerDock({
    isPaused: anySelectorOpen || drawerOpen,
    onForceClosePopovers: () => {
      setLeagueSelectorOpen(false);
      setMatchSelectorOpen(false);
    }
  });

  // En profil 1.1, l'exploration de la ligue utilise immédiatement le catalogue compact
  // sans télécharger leagues/<slug>.json tant qu'aucun événement détaillé n'est inspecté.
  const effectiveLeague = useMemo(() => {
    if (league) return league;
    if (!leaguePath || !eventIndex) return null;
    const matches = eventIndex.matchesByLeaguePath.get(leaguePath) || [];
    const ids = eventIndex.eventIdsByLeaguePath.get(leaguePath) || [];
    if (matches.length === 0 && ids.length === 0) return null;
    const eventsObj = {};
    for (const id of ids) {
      const rec = eventIndex.eventsById.get(id);
      if (rec) eventsObj[id] = rec;
    }
    return {
      isCompactLeague: true,
      league: matches[0]?.league || leaguePath.slice(8, -5),
      league_slug: matches[0]?.league_slug || leaguePath.slice(8, -5),
      match_count: matches.length,
      matches,
      events: eventsObj
    };
  }, [league, leaguePath, eventIndex]);

  const events = effectiveLeague?.events || {};
  const matchById = useMemo(
    () => new Map((effectiveLeague?.matches || []).map(item => [item.match_id, item])),
    [effectiveLeague]
  );
  const matchNamesMap = useMemo(
    () => Object.fromEntries((effectiveLeague?.matches || []).map(item => [item.match_id, item.matchup || item.match_id])),
    [effectiveLeague]
  );

  const allEntries = useMemo(() => Object.entries(events), [events]);

  const evalEntry = useMemo(
    () => (entry, testFilters) => {
      const [, ev] = entry;
      const matchName = matchNamesMap[ev.identity?.match_id] || '';
      const ticketJoin = ticketIndexes ? getEventTicketJoin(ev, ticketIndexes) : null;
      return leagueEventPassesFilters(ev, testFilters, { matchName, ticketJoin, nowMs });
    },
    [matchNamesMap, ticketIndexes, nowMs]
  );

  // Options dynamiques issues des événements réellement publiés dans la ligue chargée
  const filterOptions = useMemo(() => {
    const families = new Set();
    const scopes = new Set();
    const markets = new Set();
    const teams = new Set();
    const directions = new Set();
    const lines = new Set();
    const pyTiers = new Set();
    const aiCoverages = new Set();
    const aiIndependentVerdicts = new Set();
    const aiEffectiveVerdicts = new Set();
    const hubLinkStatuses = new Set();
    const nativeAdmissions = new Set();
    const ruleQualifications = new Set();
    const operationalAdmissions = new Set();
    const discoveryDecisions = new Set();
    const probabilisticStages = new Set();
    const parameterProvenances = new Set();
    const lineOrigins = new Set();

    for (const [, e] of allEntries) {
      if (filters.match && e.identity?.match_id !== filters.match) continue;
      const cls = classifyLightMarket(e);
      if (cls.family) families.add(cls.family);
      if (cls.scope) scopes.add(cls.scope);
      if (e.identity?.market) markets.add(e.identity.market);
      if (e.identity?.team) teams.add(e.identity.team);
      if (e.identity?.direction) directions.add(e.identity.direction);
      if (e.identity?.line !== null && e.identity?.line !== undefined) lines.add(e.identity.line);
      if (e.analyst_python?.qualitative_tier) pyTiers.add(e.analyst_python.qualitative_tier);
      if (e.analyst_ai?.coverage) aiCoverages.add(e.analyst_ai.coverage);
      if (e.analyst_ai?.independent?.verdict) aiIndependentVerdicts.add(e.analyst_ai.independent.verdict);
      if (e.analyst_ai?.effective_verdict) aiEffectiveVerdicts.add(e.analyst_ai.effective_verdict);
      if (e.native_path?.link_status) hubLinkStatuses.add(e.native_path.link_status);
      if (typeof e.native_admission === 'string') nativeAdmissions.add(e.native_admission);
      if (e.rule_qualification?.status) ruleQualifications.add(e.rule_qualification.status);
      if (e.operational_admission?.status) operationalAdmissions.add(e.operational_admission.status);
      if (e.discovery?.decision) discoveryDecisions.add(e.discovery.decision);
      if (e.prediction?.probabilistic_stage) probabilisticStages.add(e.prediction.probabilistic_stage);
      if (e.prediction?.parameter_provenance) parameterProvenances.add(e.prediction.parameter_provenance);
      if (e.prediction?.line_origin) lineOrigins.add(e.prediction.line_origin);
    }

    // Préserver la visibilité des critères actifs même s'ils sont absents de la ligue courante
    // (évite toute disparition silencieuse dans les filtres rapides ou le tiroir avancé).
    const addActive = (set, arr) => {
      for (const v of arr || []) {
        if (v !== null && v !== undefined && v !== '') set.add(v);
      }
    };
    addActive(families, filters.families);
    addActive(scopes, filters.scopes);
    addActive(markets, filters.markets);
    if (filters.team) teams.add(filters.team);
    addActive(directions, filters.directions);
    if (filters.line !== '' && filters.line !== null && filters.line !== undefined) {
      const existingLineStrings = new Set([...lines].map(String));
      if (!existingLineStrings.has(String(filters.line))) lines.add(filters.line);
    }
    addActive(pyTiers, filters.pyTiers);
    addActive(aiCoverages, filters.aiCoverages);
    addActive(aiIndependentVerdicts, filters.aiIndependentVerdicts);
    addActive(aiEffectiveVerdicts, filters.aiEffectiveVerdicts);
    addActive(hubLinkStatuses, filters.hubLinkStatuses);
    addActive(nativeAdmissions, filters.nativeAdmissions);
    addActive(ruleQualifications, filters.ruleQualifications);
    addActive(operationalAdmissions, filters.operationalAdmissions);
    addActive(discoveryDecisions, filters.discoveryDecisions);
    addActive(probabilisticStages, filters.probabilisticStages);
    addActive(parameterProvenances, filters.parameterProvenances);
    addActive(lineOrigins, filters.lineOrigins);

    const famOrder = ['SHOTS', 'SOT', 'CORNERS', 'THROWS', 'CLASSIC'];
    const scopeOrder = ['MATCH_TOTAL', 'H2H_STATS', 'TEAM_HOME', 'TEAM_AWAY', 'CLASSIC'];
    const orderedFamilies = [
      ...famOrder.filter(f => families.has(f)),
      ...[...families].filter(f => !famOrder.includes(f)).sort()
    ];
    const orderedScopes = [
      ...scopeOrder.filter(s => scopes.has(s)),
      ...[...scopes].filter(s => !scopeOrder.includes(s)).sort()
    ];

    return {
      matches: (effectiveLeague?.matches || []).map(m => ({
        id: m.match_id,
        match_id: m.match_id,
        matchup: m.matchup || m.match_id,
        label: m.matchup || m.match_id,
        league: m.league || effectiveLeague?.league || '',
        kickoff_utc: m.kickoff_utc || null,
        match_date: m.match_date || null
      })),
      families: orderedFamilies,
      scopes: orderedScopes,
      markets: [...markets].sort(),
      teams: [...teams].sort((a, b) => a.localeCompare(b, 'fr')),
      directions: [...directions].sort(),
      lines: [...lines].sort((a, b) => {
        const na = Number(a);
        const nb = Number(b);
        if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
        return String(a).localeCompare(String(b));
      }),
      pyTiers: [...pyTiers].sort(),
      aiCoverages: [...aiCoverages].sort(),
      aiIndependentVerdicts: [...aiIndependentVerdicts].sort(),
      aiEffectiveVerdicts: [...aiEffectiveVerdicts].sort(),
      hubLinkStatuses: [...hubLinkStatuses].sort(),
      nativeAdmissions: [...nativeAdmissions].sort(),
      ruleQualifications: [...ruleQualifications].sort(),
      operationalAdmissions: [...operationalAdmissions].sort(),
      discoveryDecisions: [...discoveryDecisions].sort(),
      probabilisticStages: [...probabilisticStages].sort(),
      parameterProvenances: [...parameterProvenances].sort(),
      lineOrigins: [...lineOrigins].sort()
    };
  }, [allEntries, filters, effectiveLeague]);

  const filteredEntries = useMemo(() => {
    const matched = allEntries.filter(entry => evalEntry(entry, filters));
    if (filters.sortBy && filters.sortBy !== 'prob_desc') {
      const sortedEvs = sortLightLeagueEvents(
        matched.map(([, ev]) => ev),
        filters.sortBy
      );
      const byId = new Map(matched);
      return sortedEvs.map(ev => [ev.identity?.event_id, byId.get(ev.identity?.event_id) || ev]);
    }
    return matched;
  }, [allEntries, filters, evalEntry]);

  // Compteurs d'événements filtrés / totaux par match (pour le sélecteur structuré compact)
  const eventCountsByMatch = useMemo(() => {
    const map = new Map();
    for (const [, ev] of allEntries) {
      const mid = ev.identity?.match_id;
      if (!mid) continue;
      const cur = map.get(mid) || { filtered: 0, total: 0 };
      cur.total += 1;
      map.set(mid, cur);
    }
    for (const [, ev] of filteredEntries) {
      const mid = ev.identity?.match_id;
      if (!mid) continue;
      const cur = map.get(mid) || { filtered: 0, total: 0 };
      cur.filtered += 1;
      map.set(mid, cur);
    }
    return map;
  }, [allEntries, filteredEntries]);

  // Compteurs dynamiques prospectifs (what-if) sur la ligue chargée
  const familyCounts = useMemo(
    () => computeAnalyticalWhatIfCounts(allEntries, filters, evalEntry, 'families', filterOptions.families),
    [allEntries, filters, evalEntry, filterOptions.families]
  );

  const scopeCounts = useMemo(
    () => computeAnalyticalWhatIfCounts(allEntries, filters, evalEntry, 'scopes', filterOptions.scopes),
    [allEntries, filters, evalEntry, filterOptions.scopes]
  );

  const liveWhatIfCount = useMemo(
    () => computeAnalyticalWhatIfCounts(allEntries, filters, evalEntry, 'liveEstimatedOnly', [true])[true] ?? 0,
    [allEntries, filters, evalEntry]
  );

  const drawerOptions = useMemo(
    () => ({
      ...filterOptions,
      familyCounts,
      scopeCounts
    }),
    [filterOptions, familyCounts, scopeCounts]
  );

  const groupedMatches = useMemo(
    () => groupLightLeagueEvents(filteredEntries, matchById),
    [filteredEntries, matchById]
  );

  useEffect(() => {
    setVisibleMatchesCount(6);
  }, [leaguePath, filters]);

  const flatOrderedIds = useMemo(() => {
    if (viewMode === 'grouped') {
      return groupedMatches.flatMap(m => m.scopes.flatMap(s => s.lineGroups.flatMap(lg => lg.items.map(i => i.id))));
    }
    return filteredEntries.map(([id]) => id);
  }, [viewMode, groupedMatches, filteredEntries]);

  const currentEventIndex = eventId ? flatOrderedIds.indexOf(eventId) : -1;
  const activeEvent = eventId ? events[eventId] : null;
  const activeMatchObj = activeEvent ? matchById.get(activeEvent.identity?.match_id) : null;

  const tableRows = useMemo(
    () =>
      filteredEntries.map(([id, item]) => {
        const cls = classifyLightMarket(item);
        const matchObj = matchById.get(item.identity?.match_id);
        return {
          key: id,
          id,
          event: item,
          cls,
          matchObj,
          matchName: matchObj?.matchup || item.identity?.match_id || '—'
        };
      }),
    [filteredEntries, matchById]
  );

  const tableColumns = useMemo(
    () => [
      {
        key: 'matchName',
        label: 'Match',
        render: row => (
          <div className="min-w-[180px] max-w-[260px]">
            <LightMatchIdentity
              matchup={row.matchName}
              matchId={row.event?.identity?.match_id}
              league={row.event?.identity?.league}
              size="xs"
              showLeague={false}
              compact
            />
            <div className="text-[10px] text-[var(--pi-text-muted)] mt-0.5">{row.cls.scopeLabel}</div>
          </div>
        )
      },
      {
        key: 'market',
        label: 'Marché & Sélection',
        value: row => `${row.cls.marketLabel} ${formatLightSelectionSummary(row.event)}`,
        render: row => (
          <div>
            <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--pi-text-primary)]" title={row.cls.marketCode}>
              <LightMarketFamilyIcon family={row.cls.family} size={12} className="shrink-0 text-[var(--pi-text-muted)]" />
              <span>{row.cls.marketLabel}</span>
            </div>
            <div className="font-mono text-[10.5px] text-[var(--pi-text-secondary)]">
              {formatLightSelectionSummary(row.event)}
            </div>
          </div>
        )
      },
      {
        key: 'line',
        label: 'Ligne',
        align: 'right',
        value: row => row.event?.identity?.line,
        render: row => <span className="font-mono tabular-nums">{formatScalar(row.event?.identity?.line)}</span>
      },
      {
        key: 'probability',
        label: 'Prob.',
        align: 'right',
        defaultDir: -1,
        value: row => row.event?.prediction?.probability,
        render: row => {
          const p = formatLightProbability(row.event?.prediction?.probability, 2);
          return <PiNativeProbability valueText={p.text} rawTitle={p.raw ? `Exact : ${p.raw}` : undefined} />;
        }
      },
      {
        key: 'python',
        label: 'Python P0',
        value: row => row.event?.analyst_python?.qualitative_tier,
        render: row => {
          const meta = getPythonTierMeta(row.event?.analyst_python?.qualitative_tier);
          return (
            <PiAnalyticalBadge tone={meta.tone} title={meta.code} className="text-[10px]">
              {meta.label}
            </PiAnalyticalBadge>
          );
        }
      },
      {
        key: 'ai',
        label: 'IA P1',
        value: row => row.event?.analyst_ai?.effective_verdict || row.event?.analyst_ai?.coverage,
        render: row => {
          const meta = getAiVerdictMeta(row.event?.analyst_ai?.effective_verdict, row.event?.analyst_ai?.coverage);
          return (
            <PiAnalyticalBadge tone={meta.tone} title={meta.code} className="text-[10px]">
              {meta.shortLabel}
            </PiAnalyticalBadge>
          );
        }
      },
      {
        key: 'native_admission',
        label: 'Admission native',
        value: row => row.event?.native_admission,
        render: row => {
          const meta = getNativeAdmissionMeta(row.event?.native_admission);
          return (
            <PiOperationalBadge tone={meta.tone} title={meta.code}>
              {meta.shortLabel}
            </PiOperationalBadge>
          );
        }
      },
      {
        key: 'p3_selection',
        label: 'Sélection P3',
        value: row => (row.event?.admitted ? row.event?.selected_ticket_ids?.length || 1 : 0),
        render: row =>
          row.event?.admitted ? (
            <PiOperationalBadge tone="retain">Oui ({row.event.selected_ticket_ids?.length || 0})</PiOperationalBadge>
          ) : (
            <span className="text-[11px] text-[var(--pi-text-dim)]">Non</span>
          )
      },
      {
        key: 'action',
        label: '',
        sortable: false,
        align: 'right',
        render: row => (
          <PiInspectButton
            icon={false}
            onClick={e => {
              e.stopPropagation();
              onSelectEvent(row.id);
            }}
            className="px-2 py-0.5 text-[10.5px]"
          >
            {eventId === row.id ? 'Actif' : 'Inspecter'}
          </PiInspectButton>
        )
      }
    ],
    [eventId, onSelectEvent]
  );

  const activeFilterCount = useMemo(
    () => countActiveAnalyticalFilters(filters, INITIAL_LIGHT_LEAGUE_FILTERS),
    [filters]
  );

  const activeChips = useMemo(
    () => buildLightAnalyticalFilterChips(filters, { matchNames: matchNamesMap, formatLeague: getLeagueDisplayName }),
    [filters, matchNamesMap]
  );

  const toggleLeagueArrayFilter = (key, val) => {
    onChangeFilters(prev => {
      const cur = Array.isArray(prev[key]) ? prev[key] : [];
      return { ...prev, [key]: cur.includes(val) ? cur.filter(x => x !== val) : [...cur, val] };
    });
  };

  const filterResetKey = `${leaguePath}|${JSON.stringify(filters)}`;
  const leagueStats = useMemo(() => {
    let reviewed = 0;
    let admitted = 0;
    for (const [, ev] of filteredEntries) {
      if (ev?.analyst_ai?.coverage === 'REVIEWED') reviewed++;
      if (ev?.admitted) admitted++;
    }
    return { total: filteredEntries.length, reviewed, admitted };
  }, [filteredEntries]);

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* Control Dock inspiré de PI Advanced (sticky + Épinglé/Auto/Manuel & Réduire/Développer) */}
      <section
        ref={dockRef}
        {...dockEventHandlers}
        style={{ top: stickyDockTop }}
        className={`md:sticky ${anySelectorOpen ? 'z-[35]' : 'z-[25]'} focus-within:z-[35] pi-dock-surface p-2 sm:p-2.5 flex flex-col gap-2`}
      >
        {dockCollapsed ? (
          <div className="pi-dock-animate-in flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {leaguePath ? (
                <div className="inline-flex items-center gap-1.5 min-w-0">
                  <LeagueLogo league={effectiveLeague?.league || leagueOptions.find(o => o.path === leaguePath)?.league} size="xs" className="shrink-0" />
                  <span className="font-bold text-[var(--pi-text-primary)] truncate max-w-[160px] sm:max-w-[220px]">
                    {getLeagueDisplayName(effectiveLeague?.league || leagueOptions.find(o => o.path === leaguePath)?.league || '')}
                  </span>
                </div>
              ) : (
                <span className="font-semibold text-[var(--pi-text-muted)]">Aucune ligue</span>
              )}
              {filters.match && matchById.get(filters.match) && (
                <>
                  <span className="text-[var(--pi-border-strong)]" aria-hidden="true">/</span>
                  <span className="font-semibold text-[var(--pi-text-primary)] truncate max-w-[200px]">
                    {matchById.get(filters.match).matchup}
                  </span>
                </>
              )}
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
              {effectiveLeague && (
                <span className="hidden sm:inline text-[11px] font-mono text-[var(--pi-text-muted)]">
                  · <strong className="text-[var(--pi-text-primary)]">{filteredEntries.length}</strong> / {allEntries.length} évts
                </span>
              )}
            </div>
            <PiDockModeControls
              dockMode={dockMode}
              dockCollapsed={dockCollapsed}
              onSelectMode={handleSelectDockMode}
              onToggleCollapsed={handleToggleDockCollapsed}
              contextLabel="panneau de contrôle Ligues"
              className="ml-auto"
            />
          </div>
        ) : (
          <div className="pi-dock-animate-in flex flex-col gap-2">
        {/* Rangée 1 : Ligue + Match + Recherche + LIVE estimé + Filtres avancés + Tri + Mode Vue + Dock */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-60 shrink-0">
            <LightLeagueSelector
              leagueOptions={leagueOptions}
              selectedPath={leaguePath}
              loadedPaths={loadedDocs}
              loadingPath={loading ? leaguePath : loadingPath}
              onSelect={onSelectLeague}
              onOpenChange={setLeagueSelectorOpen}
              placeholder="Choisir une ligue à explorer…"
              ariaLabel="Choisir une ligue"
              showReviewCounts
            />
          </div>

          <div className="w-full sm:w-64 shrink-0">
            <MatchSelectorPopover
              visibleMatches={effectiveLeague?.matches || []}
              selectedMatchId={filters.match || ''}
              allValue=""
              onSelectMatch={id => onChangeFilters({ match: id })}
              predictionCountsByMatch={eventCountsByMatch}
              countUnitLabel="évts"
              disabled={!effectiveLeague}
              nowMs={nowMs}
              density="compact"
              onOpenChange={setMatchSelectorOpen}
              placeholderLabel="Matchs (choisir une ligue)"
              ariaLabel="Filtrer par match"
            />
          </div>

          <div className="relative flex-1 min-w-[180px]">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
            <input
              aria-label="Rechercher un événement dans la ligue"
              disabled={!effectiveLeague}
              className="pi-control-field w-full h-9 pl-8 pr-2.5 text-xs placeholder:text-[var(--pi-text-dim)]"
              value={filters.search || ''}
              onChange={e => onChangeFilters({ search: e.target.value })}
              placeholder="Match, équipe, marché, stade ou ID…"
            />
          </div>

          {effectiveLeague && (
            <>
              {/* Bouton LIVE estimé (fenêtre conventionnelle 0–115 min, indépendant de live_eligible) */}
              <button
                type="button"
                aria-pressed={Boolean(filters.liveEstimatedOnly)}
                onClick={() => onChangeFilters(prev => ({ ...prev, liveEstimatedOnly: !prev.liveEstimatedOnly }))}
                title={`Fenêtre conventionnelle LIVE estimé (0 à ${ESTIMATED_LIVE_WINDOW_MINUTES} min après kickoff_utc · consultation temporelle uniquement).`}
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

              {/* Bouton Panneau avancé multi-domaines (modèle PI Advanced) */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  activeFilterCount > 0
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40'
                    : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)] hover:border-emerald-500/40'
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Filtres avancés</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-[10px] leading-none">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Tri */}
              <select
                aria-label="Trier les événements"
                className="pi-control-field h-9 px-2 text-xs"
                value={filters.sortBy || 'prob_desc'}
                onChange={e => onChangeFilters({ sortBy: e.target.value })}
              >
                <option value="prob_desc">Probabilité ↓</option>
                <option value="prob_asc">Probabilité ↑</option>
                <option value="kickoff_asc">Coup d&apos;envoi ↑</option>
                <option value="market_asc">Marché A→Z</option>
              </select>
            </>
          )}

          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            <div className="pi-segmented-group" role="radiogroup" aria-label="Mode d'affichage Ligues">
              <button
                type="button"
                role="radio"
                aria-checked={viewMode === 'grouped'}
                data-selected={viewMode === 'grouped' ? 'true' : 'false'}
                onClick={() => setViewMode('grouped')}
                className="pi-segmented-btn"
                title="Vue groupée par match et groupes de lignes"
              >
                <LayoutGrid size={11} /> Groupé
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={viewMode === 'table'}
                data-selected={viewMode === 'table' ? 'true' : 'false'}
                onClick={() => setViewMode('table')}
                className="pi-segmented-btn"
                title="Tableau analytique triable complet"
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
              contextLabel="panneau de contrôle Ligues"
            />
          </div>
        </div>

        {/* Rangée 2 : Filtres rapides essentiels (Familles + Scopes + P3) */}
        {effectiveLeague && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--pi-border-subtle)]">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-pressed={(filters.families?.length || 0) === 0}
                data-selected={(filters.families?.length || 0) === 0 ? 'true' : 'false'}
                onClick={() => onChangeFilters({ families: [] })}
                className="pi-filter-chip px-2 py-1 text-[11px]"
              >
                Toutes familles
              </button>
              {MARKET_FAMILY_CHIPS.filter(c => c.id !== 'ALL' && filterOptions.families.includes(c.id)).map(chip => {
                const selected = (filters.families || []).includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={selected}
                    data-selected={selected ? 'true' : 'false'}
                    onClick={() => toggleLeagueArrayFilter('families', chip.id)}
                    className="pi-filter-chip px-2 py-1 text-[11px] inline-flex items-center gap-1"
                  >
                    <LightMarketFamilyIcon family={chip.id} size={12} className="shrink-0" />
                    <span>{chip.label}</span>
                    <span className="font-mono text-[10px] opacity-75">({familyCounts[chip.id] ?? 0})</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SCOPE_OPTIONS.filter(s => s.id !== 'ALL' && filterOptions.scopes.includes(s.id)).map(opt => {
                const selected = (filters.scopes || []).includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    data-selected={selected ? 'true' : 'false'}
                    onClick={() => toggleLeagueArrayFilter('scopes', opt.id)}
                    className="pi-filter-chip px-2 py-1 text-[10.5px] inline-flex items-center gap-1"
                  >
                    {renderScopeIcon(opt.id)}
                    <span>{opt.label}</span>
                    <span className="font-mono text-[9.5px] opacity-75">({scopeCounts[opt.id] ?? 0})</span>
                  </button>
                );
              })}

              <button
                type="button"
                aria-pressed={filters.p3Selection === 'ADMITTED'}
                data-selected={filters.p3Selection === 'ADMITTED' ? 'true' : 'false'}
                onClick={() =>
                  onChangeFilters(prev => ({
                    ...prev,
                    p3Selection: prev.p3Selection === 'ADMITTED' ? 'ALL' : 'ADMITTED'
                  }))
                }
                className="pi-filter-chip px-2 py-1 text-[10.5px]"
              >
                Retenus P3
              </button>
            </div>
          </div>
        )}

        {/* Rangée 3 : Pastilles de critères actifs & réinitialisation */}
        {effectiveLeague && activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--pi-border-subtle)]">
            <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)] mr-1">
              {filteredEntries.length} / {allEntries.length} événements (ligue chargée)
            </span>
            {activeChips.map(chip => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onChangeFilters(prev => chip.remove(prev))}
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

      {/* Panneau de filtres analytiques avancés (modèle PI Advanced) */}
      <PiLightAnalyticalFiltersDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        mode="leagues"
        filters={filters}
        onChangeFilters={onChangeFilters}
        onReset={onResetFilters}
        options={drawerOptions}
        activeChips={activeChips}
        totalCount={allEntries.length}
        filteredCount={filteredEntries.length}
        liveCount={liveWhatIfCount}
        hasTemporalData={true}
        nowMs={nowMs}
      />

      {/* État vide : aucune ligue sélectionnée */}
      {!leaguePath && (
        <PiSurfacePanel className="p-6 flex flex-col gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-extrabold text-[var(--pi-text-primary)]">
              Sélectionnez une ligue pour démarrer l&apos;exploration
            </h2>
            <p className="text-[11.5px] text-[var(--pi-text-muted)]">
              Chargement sélectif à la demande (vérifié SHA-256) : aucune ligue n&apos;est téléchargée tant qu&apos;elle
              n&apos;est pas sélectionnée.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {leagueOptions.map(opt => {
              const isLoaded = Boolean(loadedDocs[opt.path]);
              return (
                <button
                  key={opt.path}
                  type="button"
                  onClick={() => onSelectLeague(opt.path)}
                  className="pi-kpi-tile p-3 text-left flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <LeagueLogo league={opt.league} size="sm" className="shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--pi-text-primary)] truncate">
                        {getLeagueDisplayName(opt.league)}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                        {opt.total > 0 ? `${opt.total} évts · ${opt.reviewed} P1` : 'Cliquer pour charger'}
                      </div>
                    </div>
                  </div>
                  {isLoaded && (
                    <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </PiSurfacePanel>
      )}

      {/* Chargement catalogue compact 1.1 ou ligue détaillée 1.0 */}
      {leaguePath && !effectiveLeague && (loading || eventIndexLoading) && (
        <PiSurfacePanel className="py-12 flex flex-col items-center justify-center gap-2 text-[var(--pi-text-muted)]">
          <Loader2 size={18} className="animate-spin text-[var(--pi-tab-active)]" />
          <span className="font-mono text-xs">
            {eventIndexLoading
              ? 'Chargement et vérification SHA-256 du catalogue compact…'
              : `Chargement et vérification SHA-256 de ${leaguePath}…`}
          </span>
        </PiSurfacePanel>
      )}

      {/* Corps principal : Split View sur XL si événement actif */}
      {effectiveLeague && (
        <>
          {/* Bandeau synthèse ligue filtrée */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <LightMetricTile
              label="Événements affichés"
              value={leagueStats.total}
              note={`sur ${allEntries.length.toLocaleString('fr-FR')} publiés`}
            />
            <LightMetricTile
              label="Matchs filtrés"
              value={groupedMatches.length}
              note={`sur ${effectiveLeague.match_count || effectiveLeague.matches?.length || 0} matchs`}
            />
            <LightMetricTile
              label="Examinés IA (P1)"
              value={leagueStats.reviewed}
              accentClass="text-[var(--pi-st-strong-text)]"
            />
            <LightMetricTile
              label="Sélectionnés P3"
              value={leagueStats.admitted}
              accentClass="text-[var(--pi-op-retain-text)]"
            />
          </div>

          {filters.match && matchById.get(filters.match) && (
            league ? (
              <LightMatchContextPanel matchObj={matchById.get(filters.match)} onReference={onReference} />
            ) : (
              <PiSurfacePanel className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <LightMatchIdentity
                  matchup={matchById.get(filters.match).matchup}
                  matchId={matchById.get(filters.match).match_id}
                  league={matchById.get(filters.match).league}
                  kickoffUtc={matchById.get(filters.match).kickoff_utc}
                  size="xs"
                />
                {onLoadLeagueDetail && (
                  <PiSecondaryButton
                    disabled={loadingPath === leaguePath}
                    onClick={() => onLoadLeagueDetail(leaguePath)}
                    className="px-2.5 py-1 text-[11px]"
                  >
                    {loadingPath === leaguePath ? 'Chargement…' : 'Charger le contexte P0 & dynamiques'}
                  </PiSecondaryButton>
                )}
              </PiSurfacePanel>
            )
          )}

          <div
            className={
              activeEvent
                ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_450px] gap-3 items-start'
                : 'flex flex-col gap-3'
            }
          >
            {/* Colonne gauche : Vue Groupée ou Tableau Complet */}
            <div className="min-w-0 flex flex-col gap-3">
              {viewMode === 'table' ? (
                <LightDataTable
                  rows={tableRows}
                  columns={tableColumns}
                  resetKey={filterResetKey}
                  pageSize={30}
                  defaultSortKey="probability"
                  defaultSortDir={-1}
                  selectedRowKey={eventId || null}
                  onRowClick={row => onSelectEvent(row.id)}
                  ariaLabel="Tableau des événements de la ligue"
                />
              ) : groupedMatches.length === 0 ? (
                <PiWell className="p-8 text-center text-xs text-[var(--pi-text-muted)]">
                  Aucun événement ne correspond aux filtres actifs.
                </PiWell>
              ) : (
                <>
                  {groupedMatches.slice(0, visibleMatchesCount).map(matchGroup => (
                    <section key={matchGroup.matchId} className="pi-panel overflow-hidden">
                      {/* En-tête match */}
                      <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <LightMatchIdentity
                            matchup={matchGroup.matchup}
                            matchId={matchGroup.matchId}
                            league={matchGroup.league}
                            kickoffUtc={matchGroup.kickoffUtc}
                            size="xs"
                            showLeague={false}
                          />
                          {isLightEventLive({ kickoff_utc: matchGroup.kickoffUtc }, nowMs) && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9.5px] font-bold uppercase tracking-wider shrink-0"
                              title={`Fenêtre conventionnelle LIVE estimé (0–${ESTIMATED_LIVE_WINDOW_MINUTES} min)`}
                            >
                              <Radio size={9} /> LIVE
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-mono text-[10.5px] text-[var(--pi-text-muted)]">
                          <span>
                            <strong className="text-[var(--pi-text-primary)]">{matchGroup.totalCount}</strong> évts
                          </span>
                          <span>·</span>
                          <span className="text-[var(--pi-st-strong-text)] font-semibold">
                            {matchGroup.reviewedCount} P1
                          </span>
                          {matchGroup.admittedCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-[var(--pi-op-retain-text)] font-bold">
                                {matchGroup.admittedCount} P3
                              </span>
                            </>
                          )}
                          {!filters.match && (
                            <PiSecondaryButton
                              onClick={() => onChangeFilters({ match: matchGroup.matchId })}
                              className="px-2 py-0.5 text-[10.5px]"
                            >
                              Isoler
                            </PiSecondaryButton>
                          )}
                        </div>
                      </div>

                      {/* Scopes & groupes de lignes */}
                      <div className="divide-y divide-[var(--pi-border-subtle)]">
                        {matchGroup.scopes.map(scope => (
                          <div key={scope.key} className="p-3 flex flex-col gap-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-secondary)]">
                                {renderScopeIcon(scope.scope)}
                                <span>{scope.title}</span>
                              </div>
                              <span className="font-mono text-[10px] text-[var(--pi-text-muted)]">
                                {scope.count} événement(s) · {scope.lineGroups.length} groupe(s)
                              </span>
                            </div>

                            <div className="grid grid-cols-1 gap-2">
                              {scope.lineGroups.map(lg => (
                                <div
                                  key={lg.key}
                                  className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] overflow-hidden"
                                >
                                  <div className="px-2.5 py-1.5 bg-[var(--pi-bg-table-head)] border-b border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <LightMarketFamilyIcon
                                        family={lg.family || (lg.items?.[0]?.event ? classifyLightMarket(lg.items[0].event).family : null)}
                                        size={12}
                                        className="shrink-0 text-[var(--pi-text-muted)]"
                                      />
                                      {lg.team && (
                                        <TeamLogo teamName={lg.team} league={matchGroup.league} size="xs" className="shrink-0" />
                                      )}
                                      <span
                                        className="font-bold text-[11.5px] text-[var(--pi-text-primary)]"
                                        title={lg.lineGroupId ? `${lg.market} · ${lg.lineGroupId}` : lg.market}
                                      >
                                        {lg.marketLabel}
                                      </span>
                                      {lg.team && (
                                        <span className="text-[10.5px] text-[var(--pi-text-muted)]">· {lg.team}</span>
                                      )}
                                    </div>
                                    <span className="font-mono text-[10px] text-[var(--pi-text-muted)]">
                                      {lg.items.length} ligne(s)
                                    </span>
                                  </div>

                                  <div className="divide-y divide-[var(--pi-border-subtle)]">
                                    {lg.items.map(({ id, event: item }) => {
                                      const isSelected = eventId === id;
                                      const p = formatLightProbability(item.prediction?.probability, 2);
                                      const pyMeta = getPythonTierMeta(item.analyst_python?.qualitative_tier);
                                      const aiMeta = getAiVerdictMeta(
                                        item.analyst_ai?.effective_verdict,
                                        item.analyst_ai?.coverage
                                      );
                                      const nativeMeta = getNativeAdmissionMeta(item.native_admission);
                                      return (
                                        <div
                                          key={id}
                                          onClick={() => onSelectEvent(id)}
                                          role="button"
                                          tabIndex={0}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              onSelectEvent(id);
                                            }
                                          }}
                                          className={`pi-table-row px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer ${
                                            isSelected ? 'pi-row-selected' : ''
                                          }`}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-[130px]">
                                            <span className="font-mono font-bold text-[11.5px] text-[var(--pi-text-primary)] w-24 shrink-0">
                                              {item.identity?.direction || '—'}
                                              {item.identity?.line !== null && item.identity?.line !== undefined
                                                ? ` ${item.identity.line}`
                                                : ''}
                                            </span>
                                            <PiNativeProbability
                                              valueText={p.text}
                                              rawTitle={p.raw ? `Valeur exacte : ${p.raw}` : undefined}
                                              className="text-xs w-16 text-right shrink-0"
                                            />
                                          </div>

                                          <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
                                            <PiAnalyticalBadge
                                              tone={pyMeta.tone}
                                              title={`Python P0 : ${pyMeta.code}`}
                                              className="text-[10px] px-1.5 py-0"
                                            >
                                              P0: {pyMeta.label}
                                            </PiAnalyticalBadge>
                                            <PiAnalyticalBadge
                                              tone={aiMeta.tone}
                                              title={`IA P1 : ${aiMeta.code}`}
                                              className="text-[10px] px-1.5 py-0"
                                            >
                                              IA: {aiMeta.shortLabel}
                                            </PiAnalyticalBadge>
                                            <PiOperationalBadge
                                              tone={nativeMeta.tone}
                                              title={`Admission native : ${nativeMeta.code}`}
                                              className="text-[9.5px] px-1.5 py-0"
                                            >
                                              {nativeMeta.shortLabel}
                                            </PiOperationalBadge>
                                            {item.admitted && (
                                              <PiOperationalBadge
                                                tone="retain"
                                                title="Sélectionné P3 (admitted=true)"
                                                className="text-[9.5px] px-1.5 py-0"
                                              >
                                                P3 ({item.selected_ticket_ids?.length || 0})
                                              </PiOperationalBadge>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}

                  {groupedMatches.length > visibleMatchesCount && (
                    <div className="flex flex-wrap items-center justify-center gap-2 py-2">
                      <PiSecondaryButton onClick={() => setVisibleMatchesCount(c => c + 6)}>
                        Afficher 6 matchs supplémentaires ({visibleMatchesCount}/{groupedMatches.length})
                      </PiSecondaryButton>
                      <PiSecondaryButton onClick={() => setVisibleMatchesCount(groupedMatches.length)}>
                        Tout afficher ({groupedMatches.length} matchs)
                      </PiSecondaryButton>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Colonne droite XL : Split View Inspecteur latéral */}
            {activeEvent && isDesktopXl && (
              <PiLightEventInspector
                mode="inline"
                eventId={eventId}
                event={activeEvent}
                events={events}
                resolvedEvents={resolvedEvents}
                matchObj={activeMatchObj}
                judgments={judgments}
                ticketData={ticketData}
                lanesData={lanesData}
                hasLanesDocument={hasLanesDocument}
                ticketIndexes={ticketIndexes}
                loadingPath={loadingPath}
                onLoadTicketsAndLanes={onLoadTicketsAndLanes}
                onSelectEvent={onSelectEvent}
                onOpenTicket={onOpenTicket}
                onReference={onReference}
                ticketLabel={ticketLabel}
                onClose={() => onSelectEvent('')}
                hasPrev={currentEventIndex > 0}
                hasNext={currentEventIndex >= 0 && currentEventIndex < flatOrderedIds.length - 1}
                onPrev={() => currentEventIndex > 0 && onSelectEvent(flatOrderedIds[currentEventIndex - 1])}
                onNext={() =>
                  currentEventIndex >= 0 &&
                  currentEventIndex < flatOrderedIds.length - 1 &&
                  onSelectEvent(flatOrderedIds[currentEventIndex + 1])
                }
                currentIndex={currentEventIndex}
                totalCount={flatOrderedIds.length}
              />
            )}
          </div>

          {/* Tiroir overlay sur mobile / tablette (< xl) */}
          {activeEvent && !isDesktopXl && (
            <PiLightEventInspector
              mode="overlay"
              eventId={eventId}
              event={activeEvent}
              events={events}
              resolvedEvents={resolvedEvents}
              matchObj={activeMatchObj}
              judgments={judgments}
              ticketData={ticketData}
              lanesData={lanesData}
              hasLanesDocument={hasLanesDocument}
              ticketIndexes={ticketIndexes}
              loadingPath={loadingPath}
              onLoadTicketsAndLanes={onLoadTicketsAndLanes}
              onSelectEvent={onSelectEvent}
              onOpenTicket={onOpenTicket}
              onReference={onReference}
              ticketLabel={ticketLabel}
              onClose={() => onSelectEvent('')}
              hasPrev={currentEventIndex > 0}
              hasNext={currentEventIndex >= 0 && currentEventIndex < flatOrderedIds.length - 1}
              onPrev={() => currentEventIndex > 0 && onSelectEvent(flatOrderedIds[currentEventIndex - 1])}
              onNext={() =>
                currentEventIndex >= 0 &&
                currentEventIndex < flatOrderedIds.length - 1 &&
                onSelectEvent(flatOrderedIds[currentEventIndex + 1])
              }
              currentIndex={currentEventIndex}
              totalCount={flatOrderedIds.length}
            />
          )}
        </>
      )}
    </div>
  );
}
