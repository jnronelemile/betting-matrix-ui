import React, { useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Globe,
  Hash,
  Radio,
  X,
  Zap
} from 'lucide-react';
import { getTeamDisplayName } from '../../utils/teamDisplayNames';
import { TeamLogo, LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  getTicketFamilyMeta,
  isValidNumericMetric,
  formatProbabilityMetric,
  formatOddsMetric,
  formatScoreEvMetric,
  formatKickoffExplicit,
  formatIsoTimestampUtc
} from '../../utils/ticketIdentifier';
import { getScopeTypeLabel, getMarketFamilyMeta } from '../../utils/ticketFilters';
import { ticketReferenceOdds } from '../../utils/ticketMetadata';
import { isMatchLive } from '../MatchList';
import { Badge } from '../ui/Badge';

const INITIAL_VISIBLE_LEGS = 3;

export function resolveLegMatchDisplay(matchStr, leagueContext) {
  if (!matchStr || typeof matchStr !== 'string') {
    return {
      homeRaw: 'Home',
      awayRaw: 'Away',
      displayHome: 'Home',
      displayAway: 'Away',
      displayMatchup: 'Match inconnu'
    };
  }
  const parts = matchStr.split(' vs ');
  const homeRaw = (parts[0] || 'Home').trim();
  const awayRaw = (parts[1] || 'Away').trim();
  const displayHome = getTeamDisplayName(homeRaw, leagueContext) || homeRaw;
  const displayAway = getTeamDisplayName(awayRaw, leagueContext) || awayRaw;
  return {
    homeRaw,
    awayRaw,
    displayHome,
    displayAway,
    displayMatchup: `${displayHome} vs ${displayAway}`
  };
}

const isLegLiveLocal = (leg, currentNowMs) => {
  if (!leg) return false;
  const matchObj = leg.Heure && !leg.hours && !leg.Hours
    ? { ...leg, hours: leg.Heure }
    : leg;
  return isMatchLive(matchObj, currentNowMs);
};

const isTicketLiveLocal = (ticket, currentNowMs) => {
  if (!ticket || !Array.isArray(ticket.legs) || ticket.legs.length === 0) return false;
  return ticket.legs.some(leg => isLegLiveLocal(leg, currentNowMs));
};

const confidenceStyles = {
  GOLD: 'border-amber-400/70 bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200',
  PLATINUM: 'border-cyan-400/70 bg-cyan-100 text-cyan-900 dark:bg-cyan-400/20 dark:text-cyan-200',
  SILVER: 'border-slate-400/70 bg-slate-200 text-slate-800 dark:bg-slate-400/20 dark:text-slate-100'
};

export function ConfidenceBadge({ category, level }) {
  if (!category || typeof category !== 'string') return null;
  const style =
    confidenceStyles[category] ||
    'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';
  return (
    <span
      title={`Confiance publiée · ${level}`}
      aria-label={`Confiance ${level} : ${category}`}
      className={`inline-flex items-center rounded border px-1 py-0 text-[9px] font-bold shrink-0 ${style}`}
    >
      {level === 'sélection' ? '• ' : level === 'ticket' ? 'Ticket · ' : ''}
      {category}
    </span>
  );
}

export function NativeTicketLeg({
  leg,
  legIndex,
  onNavigate = null,
  nowMs,
  single = false,
  probabilityDecimals = 1,
  showLiveBadge = true,
  density = 'default'
}) {
  const [expanded, setExpanded] = useState(false);
  const compact = density === 'compact';
  const leagueCode = leg.League || 'ALL';
  const { homeRaw, awayRaw, displayHome, displayAway } = resolveLegMatchDisplay(leg.Match, leg.League);
  const probMeta = formatProbabilityMetric(leg.Prob, probabilityDecimals);
  const oddsMeta = formatOddsMetric(leg.Cote_Ref, 2);
  const evMeta = formatScoreEvMetric(leg.Score_EV, 3);
  const kickoffMeta = formatKickoffExplicit(leg);
  const marketMeta = getMarketFamilyMeta(leg.family_name || leg.Type || leg.Marche);
  const isLegCurrentlyLive = showLiveBadge && isLegLiveLocal(leg, nowMs);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-300/80 dark:border-slate-800 flex flex-col hover:border-slate-400 dark:hover:border-slate-700 transition-all shadow-xs overflow-hidden">
      <div className={compact ? 'p-2 flex flex-col gap-1.5' : 'p-3 flex flex-col gap-2'}>
        {/* Row 1: Leg index badge, Matchup & Direct Navigation CTA */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[10px] font-mono font-black tracking-wider uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0 mt-0.5 shadow-2xs">
              JAMBE {legIndex + 1}
            </span>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <TeamLogo teamName={homeRaw} league={leg.League} size="xs" alt={displayHome} />
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {displayHome}
                </span>
                <span className="text-slate-400 font-normal text-xs">vs</span>
                <TeamLogo teamName={awayRaw} league={leg.League} size="xs" alt={displayAway} />
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {displayAway}
                </span>
                {!single && <ConfidenceBadge category={leg.confidence_category} level="jambe" />}
                {leg.Alpha && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold rounded shrink-0">
                    ALPHA
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                  <LeagueLogo league={leg.League} size="xs" />
                  <span>{getLeagueDisplayName(leg.League) || 'Ligue N/D'}</span>
                </span>
                <span aria-hidden="true">•</span>
                <span className="font-mono text-slate-600 dark:text-slate-400" title={kickoffMeta.title || undefined}>
                  {kickoffMeta.display}
                </span>
                {isLegCurrentlyLive && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono shrink-0"
                    title="Match dans la fenêtre conventionnelle [0 à 115 min après coup d'envoi]"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE estimé
                  </span>
                )}
              </div>
            </div>
          </div>

          {typeof onNavigate === 'function' && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onNavigate(leg.Match_ID || leg.Match, leagueCode);
              }}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-emerald-600 dark:hover:bg-emerald-400 transition-colors shadow-sm ml-auto"
              title={`Ouvrir l'analyse du match ${displayHome} vs ${displayAway}`}
            >
              <span>Voir Match</span>
              <ArrowUpRight size={13} />
            </button>
          )}
        </div>

        {/* Row 2: Distinct Market Zone, Model Probability, Reference Odds & Details toggle */}
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between ${
            compact ? 'gap-1.5 pt-1.5' : 'gap-2 pt-2'
          } border-t border-slate-100 dark:border-slate-800/80`}
        >
          <div
            className={`flex items-center gap-2 ${
              compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
            } rounded-lg border min-w-0 ${marketMeta.containerClass}`}
          >
            <span className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded shadow-2xs shrink-0 ${marketMeta.badgeClass}`}>
              {marketMeta.label}
            </span>
            <span className={`text-xs font-black whitespace-normal break-words ${marketMeta.labelClass}`}>
              {leg.Marche || 'Non spécifié'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
            {!single && (
              <div
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700"
                title={typeof leg.Prob === 'number' ? `Probabilité exacte : ${leg.Prob}` : undefined}
              >
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Prob.</span>
                <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                  {probMeta.display}
                </span>
              </div>
            )}
            {!single && (
              <div
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700"
                title={typeof leg.Cote_Ref === 'number' ? `Cote exacte : ${leg.Cote_Ref}` : undefined}
              >
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Cote Réf.</span>
                <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                  {oddsMeta.display}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-expanded={expanded}
              title={expanded ? 'Masquer les détails de la jambe' : 'Afficher les détails de la jambe'}
            >
              <span>Détails</span>
              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Secondary Leg Info */}
      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {leg.Tier != null && (
              <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] px-2 py-0.5 rounded-md font-bold">
                Tier {leg.Tier}
              </Badge>
            )}
            {(leg.family_name || leg.Type) && (
              <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 text-[11px] px-2 py-0.5 rounded-md font-bold uppercase">
                {leg.family_name || leg.Type}
              </Badge>
            )}
            {leg.Streak_Status && (
              <Badge className="bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] px-2 py-0.5 rounded-md font-mono font-semibold">
                {leg.Streak_Status}
              </Badge>
            )}
            {leg.Super_Signal === true && (
              <Badge className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 text-[11px] px-2 py-0.5 rounded-md font-mono font-bold">
                SUPER_SIGNAL
              </Badge>
            )}
            {evMeta.available && (
              <Badge className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 text-[11px] px-2 py-0.5 rounded-md font-mono font-bold">
                Score_EV: {evMeta.display}
              </Badge>
            )}
          </div>

          {leg.Streak_Reason && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
              {leg.Streak_Reason}
            </p>
          )}

          {leg.Live_Betting_Recommendation?.[0] && (
            <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-2.5 flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Zap size={12} className="fill-rose-500" /> Live Signal
                </span>
                {isValidNumericMetric(leg.Live_Betting_Recommendation[0].Force) && (
                  <span className="text-[11px] font-bold font-mono text-rose-600 dark:text-rose-400">
                    {(leg.Live_Betting_Recommendation[0].Force * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {leg.Live_Betting_Recommendation[0].Signal}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {leg.Live_Betting_Recommendation[0].Argument}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
            {leg.Match_ID && <span>Match_ID: {leg.Match_ID}</span>}
            {leg.Bet_ID && <span>Bet_ID: {leg.Bet_ID}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Carte ticket native partagée entre Master Hub (TicketsView) et Prediction Intelligence Light.
 */
export function NativeTicketCard({
  ticket,
  auditMode = false,
  onNavigateToMatch = null,
  nowMs = Date.now(),
  isFavorite = false,
  onToggleFavorite = null,
  referenceOdds = undefined,
  headerExtra = null,
  probabilityDecimals = 1,
  rawOddsOverride = undefined,
  jointProbabilityOverride = undefined,
  hideHumanId = false,
  showLiveBadge = true,
  traceabilityExtra = null,
  highlighted = false,
  onClearHighlight = null,
  renderBookmark = null,
  renderSelectionEvidence = null,
  density = 'default'
}) {
  const [showAllLegs, setShowAllLegs] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const compact = density === 'compact';

  const familyMeta = ticket.family_meta || getTicketFamilyMeta(ticket.product_code);
  const legs = Array.isArray(ticket.legs) ? ticket.legs : [];
  const legCount = isValidNumericMetric(ticket.metrics?.leg_count)
    ? ticket.metrics.leg_count
    : legs.length;

  const rawOdds =
    rawOddsOverride !== undefined ? rawOddsOverride : ticketReferenceOdds(ticket, referenceOdds);
  const oddsMeta = formatOddsMetric(rawOdds, 2);

  const rawMeanProb =
    ticket.metrics?.mean_leg_model_probability != null
      ? ticket.metrics.mean_leg_model_probability
      : isValidNumericMetric(ticket.metrics?.fiabilite_moyenne)
        ? ticket.metrics.fiabilite_moyenne / 100
        : null;
  const meanProbMeta = formatProbabilityMetric(rawMeanProb, probabilityDecimals);

  const rawMinProb =
    ticket.metrics?.min_leg_model_probability != null
      ? ticket.metrics.min_leg_model_probability
      : legCount === 1 && isValidNumericMetric(rawMeanProb)
        ? rawMeanProb
        : null;
  const minProbMeta = formatProbabilityMetric(rawMinProb, probabilityDecimals);

  const jointProbMeta = formatProbabilityMetric(ticket.metrics?.joint_ticket_probability, probabilityDecimals);

  const hasExtraLegs = legs.length > INITIAL_VISIBLE_LEGS;
  const displayedLegs = showAllLegs ? legs : legs.slice(0, INITIAL_VISIBLE_LEGS);
  const hiddenLegsCount = Math.max(0, legs.length - INITIAL_VISIBLE_LEGS);

  const scopeType = ticket.scope_type || 'FULL_POOL';

  return (
    <div
      data-ticket-id={ticket.ticket_id}
      data-human-id={ticket.human_id}
      className={`flex flex-col bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border ${familyMeta.cardBorderClass} ${familyMeta.cardGlowClass} ${
        highlighted ? 'ring-2 ring-sky-500' : ''
      } shadow-sm hover:shadow-md transition-all relative`}
    >
      {auditMode && (
        <div className="absolute inset-0 z-50 bg-slate-900/95 backdrop-blur-md p-4 overflow-y-auto">
          <pre className="text-[11px] font-mono text-emerald-400 whitespace-pre-wrap break-all">
            {JSON.stringify(ticket, null, 2)}
          </pre>
        </div>
      )}

      {/* 1. Primary Card Header */}
      <div
        className={`bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/90 dark:border-slate-800/90 ${
          compact ? 'px-3 py-2 flex flex-col gap-1.5' : 'p-3 sm:p-3.5 flex flex-col gap-2.5'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            {!hideHumanId && ticket.human_id && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg font-mono text-xs sm:text-sm font-black tracking-tight border shadow-xs ${
                  ticket.human_id?.startsWith('SPECIAL~') ? 'min-w-0 max-w-full' : 'shrink-0'
                } ${familyMeta.humanIdBadgeClass}`}
              >
                <Hash size={12} className="sm:w-[13px] sm:h-[13px] shrink-0" />
                <span className={ticket.human_id?.startsWith('SPECIAL~') ? 'break-all' : undefined}>
                  {ticket.human_id?.startsWith('SPECIAL~') ? 'Ticket' : ticket.human_id}
                </span>
              </span>
            )}
            <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg text-[11px] sm:text-xs font-bold border shadow-xs shrink-0 ${familyMeta.badgeClass}`}>
              {familyMeta.label}
            </span>
            {headerExtra}
            <ConfidenceBadge category={ticket.confidence_category} level="ticket" />
            {legCount === 1 && !ticket.confidence_category && (
              <ConfidenceBadge category={legs[0]?.confidence_category} level="sélection" />
            )}
            {ticket.nom && (
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[220px]" title={ticket.nom}>
                {ticket.nom}
              </span>
            )}
            {showLiveBadge && isTicketLiveLocal(ticket, nowMs) && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-mono shadow-2xs shrink-0"
                title="Au moins une jambe de ce ticket est estimée en direct (fenêtre conventionnelle 0 à 115 min)"
              >
                <Radio size={11} className="text-emerald-500 animate-pulse" />
                <span>LIVE estimé</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
              <Globe size={11} className="text-purple-500 shrink-0" />
              <span>{getScopeTypeLabel(scopeType)}</span>
            </span>
          </div>

          {/* Reference Floor Odds Product Compact & Bookmark / Focus close */}
          <div className="flex items-center gap-2 shrink-0">
            {compact && legCount === 1 && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400"
                title={typeof (legs[0]?.Prob ?? rawMeanProb) === 'number' ? `Exact : ${legs[0]?.Prob ?? rawMeanProb}` : undefined}
              >
                <span className="text-[10px] font-semibold">Prob.</span>
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {formatProbabilityMetric(legs[0]?.Prob ?? rawMeanProb, probabilityDecimals).display}
                </strong>
              </span>
            )}
            <div
              className="flex items-center gap-1.5 shrink-0 bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-lg"
              title="Cote de référence publiée"
            >
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight hidden sm:inline">
                Cote Réf.
              </span>
              <span className="text-xs sm:text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight">
                {oddsMeta.display}
              </span>
            </div>
            {renderBookmark
              ? renderBookmark(ticket, isFavorite, onToggleFavorite)
              : null}
            {highlighted && typeof onClearHighlight === 'function' && (
              <button
                type="button"
                onClick={onClearHighlight}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700"
              >
                <X size={12} />
                <span className="hidden sm:inline">Fermer le focus</span>
              </button>
            )}
          </div>
        </div>

        {!(compact && legCount === 1) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          {legCount === 1 ? (
            <span title={typeof (legs[0]?.Prob ?? rawMeanProb) === 'number' ? `Exact : ${legs[0]?.Prob ?? rawMeanProb}` : undefined}>
              Prob.{' '}
              <strong className="font-mono text-slate-900 dark:text-slate-100">
                {formatProbabilityMetric(legs[0]?.Prob ?? rawMeanProb, probabilityDecimals).display}
              </strong>
            </span>
          ) : (
            <>
              <span title={typeof rawMeanProb === 'number' ? `Exact : ${rawMeanProb}` : undefined}>
                Prob. moy. <strong className="font-mono text-slate-900 dark:text-slate-100">{meanProbMeta.display}</strong>
              </span>
              <span title={typeof rawMinProb === 'number' ? `Exact : ${rawMinProb}` : undefined}>
                Prob. min. <strong className="font-mono text-slate-900 dark:text-slate-100">{minProbMeta.display}</strong>
              </span>
              <span
                title={
                  ticket.metrics?.joint_ticket_probability === 'NOT_AVAILABLE'
                    ? 'Probabilité conjointe absente du dataset (NOT_AVAILABLE)'
                    : 'Probabilité jointe publiée par TITANIUM'
                }
              >
                Prob. jointe :{' '}
                <strong className="font-mono text-slate-800 dark:text-slate-200">
                  {jointProbabilityOverride !== undefined
                    ? jointProbabilityOverride
                    : jointProbMeta.available
                      ? jointProbMeta.display
                      : 'N/D'}
                </strong>
              </span>
            </>
          )}
        </div>
        )}
      </div>

      {/* 3. Ticket Legs List */}
      <div
        className={`${
          compact ? 'p-2 sm:px-2.5 sm:py-2 gap-1.5' : 'p-3 sm:p-4 gap-2.5'
        } bg-slate-100/70 dark:bg-slate-950/80 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col flex-1`}
      >
        {!(compact && legCount === 1) && (
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {legCount === 1 ? 'Sélection' : `Composition · ${legs.length} jambes`}
          </span>
          {hasExtraLegs && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {showAllLegs ? `Toutes affichées (${legs.length})` : `Aperçu 3 sur ${legs.length}`}
            </span>
          )}
        </div>
        )}

        {displayedLegs.map((leg, lidx) => (
          <NativeTicketLeg
            key={leg.Bet_ID || `${ticket.ticket_id}-leg-${lidx}`}
            leg={leg}
            legIndex={lidx}
            onNavigate={onNavigateToMatch}
            nowMs={nowMs}
            single={legCount === 1}
            probabilityDecimals={probabilityDecimals}
            showLiveBadge={showLiveBadge}
            density={density}
          />
        ))}

        {hasExtraLegs && (
          <button
            type="button"
            onClick={() => setShowAllLegs(!showAllLegs)}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/40 text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1.5 transition-colors shadow-sm"
          >
            {showAllLegs ? (
              <>
                <span>Replier l&apos;aperçu (afficher 3 jambes)</span>
                <ChevronUp size={14} />
              </>
            ) : (
              <>
                <span>
                  Afficher les {legs.length} jambes (+{hiddenLegsCount} {hiddenLegsCount > 1 ? 'autres' : 'autre'})
                </span>
                <ChevronDown size={14} />
              </>
            )}
          </button>
        )}
      </div>

      {/* 4. Collapsible Secondary Technical Metadata */}
      <div
        className={`border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 ${
          compact ? 'px-3 py-1.5' : 'px-4 py-2.5'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowTechDetails(!showTechDetails)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          aria-expanded={showTechDetails}
        >
          <span>↗ Traçabilité</span>
          {showTechDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showTechDetails && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
            {renderSelectionEvidence && (
              <div className="col-span-full">{renderSelectionEvidence(ticket, legs)}</div>
            )}
            <div className="flex flex-col bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
              <span className="text-[11px] font-semibold text-slate-400">
                {ticket.human_id ? 'ID Humain / Canonique' : 'Identifiant canonique'}
              </span>
              {ticket.human_id && (
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{ticket.human_id}</span>
              )}
              <span className="font-mono text-[11px] text-slate-500 break-all">
                {ticket.ticket_id || 'Non spécifié'}
              </span>
            </div>
            <div className="flex flex-col bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
              <span className="text-[11px] font-semibold text-slate-400">Produit &amp; Stratégie</span>
              <span className="font-mono font-semibold">
                {ticket.product_code || 'N/D'} • {ticket.strategy_code || 'N/D'}
              </span>
              <span className="text-[11px] text-slate-500">{familyMeta.description}</span>
            </div>
            <div className="flex flex-col bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
              <span className="text-[11px] font-semibold text-slate-400">Fenêtre d&apos;exécution</span>
              <span className="font-mono">{ticket.metrics?.execution_window_code || 'Non spécifiée'}</span>
              {isValidNumericMetric(ticket.metrics?.kickoff_span_minutes) && (
                <span className="text-[11px] text-slate-500">
                  Amplitude : {ticket.metrics.kickoff_span_minutes} min
                </span>
              )}
            </div>
            <div className="flex flex-col bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
              <span className="text-[11px] font-semibold text-slate-400">Plage des coups d&apos;envoi (UTC)</span>
              <span className="font-mono text-[11px]">
                Début : {formatIsoTimestampUtc(ticket.metrics?.earliest_kickoff_utc)}
              </span>
              <span className="font-mono text-[11px]">
                Fin : {formatIsoTimestampUtc(ticket.metrics?.latest_kickoff_utc)}
              </span>
            </div>
            {traceabilityExtra && <div className="col-span-full">{traceabilityExtra}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
