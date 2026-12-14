import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Shield,
  X
} from 'lucide-react';
import { PI_DOMAIN_META } from '../../utils/predictionIntelligencePresentation';
import { TeamLogo } from '../../utils/teamLogos';

/**
 * WEB-017 Phase A — Primitives visuelles internes Prediction Intelligence (PI)
 *
 * Strictement confinées à l'espace `.pi-terminal`.
 * Aucun calcul métier, aucune altération de statut natif.
 */

export function PiSurfacePanel({ children, domain = null, className = '' }) {
  const domainClass = domain ? `pi-domain-${domain}` : '';
  return (
    <div className={`pi-panel ${domainClass} ${className}`.trim()}>
      {children}
    </div>
  );
}

export function PiDomainCard({
  domain = 'pi',
  title = null,
  headerRight = null,
  children,
  className = ''
}) {
  const meta = PI_DOMAIN_META[domain] || PI_DOMAIN_META.pi;
  return (
    <section className={`pi-card pi-domain-${domain} ${className}`.trim()}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--pi-border-subtle)]">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span
              className="inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-extrabold shrink-0 border"
              style={{
                color: `var(--pi-dom-${domain})`,
                backgroundColor: `var(--pi-dom-${domain}-wash)`,
                borderColor: `var(--pi-dom-${domain})`
              }}
              aria-hidden="true"
            >
              {meta.code}
            </span>
            <h3
              className="text-[11px] font-extrabold uppercase tracking-wider truncate"
              style={{ color: `var(--pi-dom-${domain})` }}
            >
              {title}
            </h3>
          </div>
          {headerRight && <div className="flex items-center gap-1.5 shrink-0">{headerRight}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PiWell({ children, className = '' }) {
  return <div className={`pi-well ${className}`.trim()}>{children}</div>;
}

export function PiTabButton({
  active = false,
  count = null,
  shortLabel = null,
  alwaysShowCount = false,
  children,
  className = '',
  ...props
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      data-active={active ? 'true' : 'false'}
      className={`pi-tab-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap shrink-0 ${className}`.trim()}
      {...props}
    >
      {shortLabel ? (
        <>
          <span className="hidden sm:inline">{children}</span>
          <span className="sm:hidden">{shortLabel}</span>
        </>
      ) : (
        <span>{children}</span>
      )}
      {count !== null && count !== undefined && (
        <span
          className={`pi-tab-count ${alwaysShowCount ? 'inline-flex' : 'hidden md:inline-flex'} items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold leading-none`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export function PiFilterChip({
  selected = false,
  removable = false,
  children,
  className = '',
  ...props
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-selected={selected ? 'true' : 'false'}
      className={`pi-filter-chip inline-flex items-center gap-1 px-2 py-0.5 text-[11px] leading-tight whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      {selected && <Check size={11} strokeWidth={2.75} className="shrink-0" aria-hidden="true" />}
      <span>{children}</span>
      {selected && removable && <X size={11} strokeWidth={2.5} className="shrink-0 opacity-80" aria-hidden="true" />}
    </button>
  );
}

export function PiPrimaryButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`pi-btn-primary inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}

export function PiSecondaryButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`pi-btn-secondary inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}

export function PiInspectButton({ children, icon = true, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`pi-btn-inspect inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-[11.5px] whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      {icon && <Eye size={13} className="shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

export function PiExternalButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`pi-btn-external inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11.5px] whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      <span>{children}</span>
      <ArrowUpRight size={13} className="shrink-0" aria-hidden="true" />
    </button>
  );
}

export function PiDisclosureButton({
  expanded = false,
  disabled = false,
  onClick,
  children,
  className = '',
  ...props
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={expanded}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      className={`pi-btn-disclosure inline-flex items-center gap-1 px-2 py-1 text-[11.5px] whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      {expanded ? (
        <ChevronDown size={13} className="shrink-0" aria-hidden="true" />
      ) : (
        <ChevronRight size={13} className="shrink-0" aria-hidden="true" />
      )}
      <span>{children}</span>
    </button>
  );
}

export function PiTechnicalButton({
  expanded = false,
  disabled = false,
  onClick,
  children,
  className = '',
  ...props
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={expanded}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      className={`pi-btn-tech inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] whitespace-nowrap ${className}`.trim()}
      {...props}
    >
      <Shield size={12} className="shrink-0" aria-hidden="true" />
      <span>{children}</span>
      {expanded ? (
        <ChevronDown size={12} className="shrink-0" aria-hidden="true" />
      ) : (
        <ChevronRight size={12} className="shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * Badge de statut analytique (pilule + point ●) — explicitement non opérationnel.
 */
export function PiAnalyticalBadge({ tone = 'insufficient', children, className = '', title }) {
  return (
    <span
      data-tone={tone}
      title={title}
      className={`pi-badge-analytical inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] leading-tight whitespace-nowrap ${className}`.trim()}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/**
 * Badge de décision opérationnelle native (rectangulaire serré) — distinct du soutien analytique.
 */
export function PiOperationalBadge({ tone = 'none', children, className = '', title }) {
  return (
    <span
      data-tone={tone}
      title={title}
      className={`pi-badge-op inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] leading-tight whitespace-nowrap ${className}`.trim()}
    >
      <span>{children}</span>
    </span>
  );
}

/**
 * Badge de proposition locale B/C — distinct des décisions opérationnelles natives (bordure pointillée + iris).
 */
export function PiLocalProposalBadge({ children, className = '', title }) {
  return (
    <span
      title={title || 'Proposition locale non exécutable automatiquement (distincte de Baseline A)'}
      className={`pi-badge-proposal inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] leading-tight whitespace-nowrap ${className}`.trim()}
    >
      <span aria-hidden="true">◇</span>
      <span>{children}</span>
    </span>
  );
}

/**
 * Badge d'avertissement scientifique / restriction d'autorité (ambre dédié).
 */
export function PiWarningBadge({ children, className = '', title }) {
  return (
    <span
      title={title}
      className={`pi-badge-warning inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] leading-tight whitespace-nowrap ${className}`.trim()}
    >
      <AlertTriangle size={11} className="shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/**
 * Probabilité native pré-match : toujours rendue en encre neutre (jamais colorée en vert).
 */
export function PiNativeProbability({ valueText, rawTitle = undefined, className = '' }) {
  return (
    <span className={`pi-prob-value ${className}`.trim()} title={rawTitle}>
      {valueText}
    </span>
  );
}

/**
 * Paire de logos d'équipes harmonisée (WEB-017 Phase D) :
 * espacement suffisant sans chevauchement, alignement et taille cohérents,
 * réutilisation stricte de TeamLogo (fallback déterministe intégré si logo indisponible).
 */
export function PiMatchupLogos({ homeTeam, awayTeam, league = null, size = 'xs', className = '' }) {
  if (!homeTeam && !awayTeam) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 shrink-0 ${className}`.trim()}
      aria-hidden="true"
    >
      {homeTeam && <TeamLogo teamName={homeTeam} league={league} size={size} className="shrink-0" />}
      {awayTeam && <TeamLogo teamName={awayTeam} league={league} size={size} className="shrink-0" />}
    </span>
  );
}

/**
 * Affichage canonique unifié d'une identité de match (WEB-017 Phase D) :
 * - RESOLVED : logos espacés + nom de match lisible (+ ligue / horaire optionnels)
 * - AMBIGUOUS_COLLISION : avertissement explicite + match_id brut (sans reconstruction)
 * - UNRESOLVED : libellé explicite + match_id brut (sans reconstruction)
 */
export function PiResolvedMatchIdentity({
  identity,
  rawMatchId = '',
  leagueLabel = null,
  kickoffLabel = null,
  size = 'xs',
  compact = false,
  titleClassName = '',
  className = ''
}) {
  if (identity?.status === 'RESOLVED' && identity.matchup) {
    return (
      <div className={`flex items-center gap-2 min-w-0 ${className}`.trim()}>
        <PiMatchupLogos
          homeTeam={identity.homeTeam}
          awayTeam={identity.awayTeam}
          league={identity.league}
          size={size}
        />
        <div className="min-w-0 flex-1">
          <div className={compact ? 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0' : 'min-w-0'}>
            <span
              className={`font-semibold text-[var(--pi-text-primary)] ${compact ? 'truncate' : 'block truncate'} ${titleClassName}`.trim()}
              title={identity.matchup}
            >
              {identity.matchup}
            </span>
            {compact && leagueLabel && (
              <span className="text-[11px] text-[var(--pi-text-muted)] shrink-0">{leagueLabel}</span>
            )}
          </div>
          {!compact && (leagueLabel || kickoffLabel) && (
            <div className="text-[10.5px] text-[var(--pi-text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              {leagueLabel && <span>{leagueLabel}</span>}
              {leagueLabel && kickoffLabel && <span aria-hidden="true">·</span>}
              {kickoffLabel && <span className="font-mono tabular-nums">{kickoffLabel}</span>}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (identity?.status === 'AMBIGUOUS_COLLISION') {
    const conflicts = Array.isArray(identity.conflictingMatchups)
      ? identity.conflictingMatchups.join(' / ')
      : '';
    return (
      <div className={`min-w-0 ${className}`.trim()}>
        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
          <AlertTriangle size={12} className="shrink-0" aria-hidden="true" />
          <span>Collision d&apos;identité canonique</span>
        </div>
        <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] break-all" title={conflicts || rawMatchId}>
          {rawMatchId || identity.matchId || '—'}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-w-0 ${className}`.trim()}>
      <div className="text-[11px] font-semibold text-[var(--pi-text-secondary)]">
        Identité non résolue
      </div>
      <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] break-all">
        {rawMatchId || identity?.matchId || 'Match non renseigné'}
      </div>
    </div>
  );
}
