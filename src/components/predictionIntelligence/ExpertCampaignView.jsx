import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Lock,
  MinusCircle,
  Search,
  ShieldAlert
} from 'lucide-react';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  filterCoverageMatches,
  resolveCanonicalMatchIdentity,
  sortCoverageMatchesExpertFirst
} from '../../utils/predictionIntelligenceExpertModels';
import { formatUtcShortDateTime } from '../../utils/predictionIntelligencePresentation';
import {
  PiDisclosureButton,
  PiFilterChip,
  PiInspectButton,
  PiOperationalBadge,
  PiSecondaryButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

export const COVERAGE_STATUS_META = {
  COMPOSED: {
    label: 'COMPOSED',
    shortLabel: 'Composé',
    tone: 'strong',
    description: 'Revue scellée et intégrée dans une génération A/B/C vérifiée.'
  },
  SEALED_NOT_COMPOSED: {
    label: 'SEALED_NOT_COMPOSED',
    shortLabel: 'Scellé non comp.',
    tone: 'warning',
    description: 'Revue experte scellée, en attente de composition A/B/C.'
  },
  PENDING_IN_SCOPE: {
    label: 'PENDING_IN_SCOPE',
    shortLabel: 'En attente (scope)',
    tone: 'conditional',
    description: 'Dans le périmètre de campagne, non encore examiné (jamais assimilé à un rejet).'
  },
  OUTSIDE_SCOPE: {
    label: 'OUTSIDE_SCOPE',
    shortLabel: 'Hors périmètre',
    tone: 'neutral',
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

function CoverageStatusPill({ status }) {
  const meta = COVERAGE_STATUS_META[status] || {
    label: status || 'UNAVAILABLE',
    shortLabel: status || 'Indisponible',
    tone: 'neutral'
  };

  if (meta.tone === 'strong') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold border whitespace-nowrap"
        style={{
          color: 'var(--pi-st-strong-text)',
          backgroundColor: 'var(--pi-st-strong-bg)',
          borderColor: 'var(--pi-st-strong-bd)'
        }}
        title={meta.description}
      >
        <CheckCircle2 size={11} className="shrink-0" aria-hidden="true" />
        <span>{meta.shortLabel}</span>
      </span>
    );
  }
  if (meta.tone === 'warning') {
    return (
      <PiWarningBadge title={meta.description}>
        {meta.shortLabel}
      </PiWarningBadge>
    );
  }
  if (meta.tone === 'conditional') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold border whitespace-nowrap"
        style={{
          color: 'var(--pi-st-cond-text)',
          backgroundColor: 'var(--pi-st-cond-bg)',
          borderColor: 'var(--pi-st-cond-bd)'
        }}
        title={meta.description}
      >
        <Clock size={11} className="shrink-0" aria-hidden="true" />
        <span>{meta.shortLabel}</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-semibold border whitespace-nowrap"
      style={{
        color: 'var(--pi-text-muted)',
        backgroundColor: 'var(--pi-bg-well)',
        borderColor: 'var(--pi-border-subtle)'
      }}
      title={meta.description}
    >
      <MinusCircle size={11} className="shrink-0" aria-hidden="true" />
      <span>{meta.shortLabel}</span>
    </span>
  );
}

function MatchIdentityCell({ identity, rawMatchId }) {
  if (identity.status === 'RESOLVED' && identity.matchup) {
    const kickoffLabel = formatUtcShortDateTime(identity.kickoffUtc);
    return (
      <div className="flex items-center gap-2 min-w-0">
        {identity.homeTeam && (
          <div className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
            <TeamLogo teamName={identity.homeTeam} league={identity.league} size="xs" />
            {identity.awayTeam && <TeamLogo teamName={identity.awayTeam} league={identity.league} size="xs" />}
          </div>
        )}
        <div className="min-w-0">
          <div className="font-semibold text-[var(--pi-text-primary)] truncate" title={identity.matchup}>
            {identity.matchup}
          </div>
          {kickoffLabel && (
            <div className="text-[10.5px] text-[var(--pi-text-muted)] font-mono tabular-nums">
              {kickoffLabel}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (identity.status === 'AMBIGUOUS_COLLISION') {
    return (
      <div className="min-w-0">
        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
          <AlertTriangle size={12} className="shrink-0" />
          <span>Collision d&apos;identité canonique</span>
        </div>
        <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] break-all" title={identity.conflictingMatchups.join(' / ')}>
          {rawMatchId}
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <div className="text-[11px] font-semibold text-[var(--pi-text-secondary)]">
        Identité non résolue
      </div>
      <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] break-all">
        {rawMatchId || '—'}
      </div>
    </div>
  );
}

export function ExpertCampaignView({
  coverageState,
  campaignWarnings = [],
  matchRegistry = null,
  onRetryCoverage,
  onOpenMatchReview,
  onOpenMatchInExplorer
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [leagueFilter, setLeagueFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [showWaves, setShowWaves] = useState(false);
  const [showScopeTech, setShowScopeTech] = useState(false);

  const coverageDoc = coverageState?.data || null;
  const integrity = coverageState?.integrity || null;

  const leagues = useMemo(() => {
    const matches = coverageDoc?.matches || [];
    const slugs = Array.from(new Set(matches.map((m) => m.league_slug).filter(Boolean)));
    return slugs
      .map((slug) => {
        const canonicalName = matchRegistry?.leagueNameBySlug?.get(slug) || slug;
        return {
          slug,
          canonicalName,
          displayName: getLeagueDisplayName(canonicalName)
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'fr', { sensitivity: 'base' }));
  }, [coverageDoc, matchRegistry]);

  const filteredAndSortedMatches = useMemo(() => {
    const filtered = filterCoverageMatches(coverageDoc?.matches || [], {
      status: statusFilter,
      leagueSlug: leagueFilter,
      query,
      matchRegistry
    });
    return sortCoverageMatchesExpertFirst(filtered, matchRegistry);
  }, [coverageDoc, statusFilter, leagueFilter, query, matchRegistry]);

  if (coverageState?.loading) {
    return (
      <div className="pi-panel flex flex-col items-center justify-center py-14 gap-3 text-[var(--pi-text-muted)]">
        <div className="w-5 h-5 border-2 border-[var(--pi-tab-active)] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest">Chargement de la couverture experte...</span>
      </div>
    );
  }

  if (coverageState?.error) {
    return (
      <div className="pi-panel p-4 border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-bold uppercase tracking-wider">Erreur de chargement coverage.json</div>
          <div className="mt-0.5">{coverageState.error}</div>
        </div>
        {onRetryCoverage && (
          <PiSecondaryButton onClick={onRetryCoverage} className="shrink-0 self-start sm:self-auto">
            Réessayer
          </PiSecondaryButton>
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
  const expertSealed = counts.expert_sealed ?? composed + sealedNotComposed;

  const scopeDenom = inScope > 0 ? inScope : 0;
  const composedScopePct = scopeDenom > 0 ? (composed / scopeDenom) * 100 : 0;
  const sealedNotComposedScopePct = scopeDenom > 0 ? (sealedNotComposed / scopeDenom) * 100 : 0;
  const scopePct = scopeDenom > 0 ? ((expertSealed / scopeDenom) * 100).toFixed(1) : '0.0';
  const profile = coverageDoc.campaign_profile || null;
  const waves = Array.isArray(coverageDoc.waves) ? coverageDoc.waves : [];
  const subScopes = Array.isArray(coverageDoc.sub_scopes) ? coverageDoc.sub_scopes : [];

  const allWarnings = Array.from(
    new Set([
      ...campaignWarnings,
      ...(profile?.environment === 'CODEX' ? ['ISOLATION_UNVERIFIED'] : [])
    ])
  );

  const statusTiles = [
    {
      key: 'COMPOSED',
      title: 'Composés',
      count: composed,
      denomLabel: `/ ${inScope} scope`,
      sub: 'Revue scellée + génération A/B/C',
      icon: <CheckCircle2 size={14} style={{ color: 'var(--pi-st-strong-text)' }} />
    },
    {
      key: 'SEALED_NOT_COMPOSED',
      title: 'Scellés non comp.',
      count: sealedNotComposed,
      denomLabel: `/ ${inScope} scope`,
      sub: 'En attente de composition',
      icon: <Lock size={14} style={{ color: 'var(--pi-warn-text)' }} />
    },
    {
      key: 'PENDING_IN_SCOPE',
      title: 'En attente (scope)',
      count: pendingInScope,
      denomLabel: '≠ rejet',
      sub: 'Non encore expertisés',
      icon: <Clock size={14} style={{ color: 'var(--pi-st-cond-text)' }} />
    },
    {
      key: 'OUTSIDE_SCOPE',
      title: 'Hors périmètre',
      count: outsideScope,
      denomLabel: `/ ${runMatches} RUN`,
      sub: 'Analyse déterministe seule',
      icon: <MinusCircle size={14} style={{ color: 'var(--pi-text-muted)' }} />
    }
  ];

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* En-tête de couverture & gouvernance */}
      <section className="pi-panel p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--pi-dom-expert)' }}
              aria-hidden="true"
            />
            <h2 className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--pi-text-primary)]">
              Campagne Experte — Couverture du RUN
            </h2>
            {integrity && (
              <PiOperationalBadge tone={integrity.status === 'VERIFIED' ? 'retain' : 'none'}>
                SHA-256 : {integrity.status}
              </PiOperationalBadge>
            )}
            {allWarnings.length > 0 && (
              <PiWarningBadge title={allWarnings.join(' · ')}>
                {allWarnings.length} restriction(s) épistémique(s)
              </PiWarningBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <PiDisclosureButton expanded={showWaves} onClick={() => setShowWaves((prev) => !prev)}>
              Vagues ({waves.length}) &amp; Sous-scopes ({subScopes.length})
            </PiDisclosureButton>
            <PiTechnicalButton expanded={showScopeTech} onClick={() => setShowScopeTech((prev) => !prev)}>
              Scope &amp; Profil (N4)
            </PiTechnicalButton>
          </div>
        </div>

        {/* 4 états disjoints + progression campagne */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
          {statusTiles.map((tile) => {
            const active = statusFilter === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                data-active={active ? 'true' : 'false'}
                aria-pressed={active}
                onClick={() => setStatusFilter((prev) => (prev === tile.key ? 'ALL' : tile.key))}
                className="pi-kpi-tile text-left px-3 py-2.5 flex flex-col gap-1 min-w-0"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] truncate">
                    {tile.title}
                  </span>
                  {tile.icon}
                </div>
                <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                  <span className="text-lg font-extrabold text-[var(--pi-text-primary)]">{tile.count}</span>
                  <span className="text-[10.5px] text-[var(--pi-text-muted)] truncate">{tile.denomLabel}</span>
                </div>
                <div className="text-[10.5px] text-[var(--pi-text-muted)] truncate">{tile.sub}</div>
              </button>
            );
          })}

          {/* Avancement campagne & rappel non-rejet */}
          <div className="col-span-2 lg:col-span-1 pi-well px-3 py-2.5 flex flex-col justify-between gap-2 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Avancement scellé
              </span>
              <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--pi-text-primary)]">
                {expertSealed} / {inScope} ({scopePct}%)
              </span>
            </div>
            <div
              className="pi-coverage-bar w-full h-2 flex"
              role="progressbar"
              aria-label="Avancement scellé sur le périmètre de campagne"
              aria-valuemin={0}
              aria-valuemax={inScope}
              aria-valuenow={expertSealed}
              title={`Avancement scellé : ${expertSealed}/${inScope} (${scopePct}%) — Composés : ${composed}, Scellés non comp. : ${sealedNotComposed}, En attente : ${pendingInScope}`}
            >
              {composedScopePct > 0 && (
                <div
                  style={{ width: `${composedScopePct}%`, backgroundColor: 'var(--pi-st-strong-text)' }}
                  title={`COMPOSED : ${composed} / ${inScope} (${composedScopePct.toFixed(1)}%)`}
                />
              )}
              {sealedNotComposedScopePct > 0 && (
                <div
                  style={{ width: `${sealedNotComposedScopePct}%`, backgroundColor: 'var(--pi-warn-bd)' }}
                  title={`SEALED_NOT_COMPOSED : ${sealedNotComposed} / ${inScope} (${sealedNotComposedScopePct.toFixed(1)}%)`}
                />
              )}
            </div>
            <div className="text-[10.5px] text-[var(--pi-text-muted)] leading-snug">
              En attente ou hors périmètre ≠ rejet expert.
            </div>
          </div>
        </div>

        {expertSealed === 0 && (
          <PiWell className="p-2.5 text-xs text-[var(--pi-text-secondary)] flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--pi-tab-active)' }} />
            <div>
              <strong>Campagne experte vide ou non démarrée :</strong> aucune revue experte scellée n&apos;est présente dans ce snapshot ({inScope} match(s) en scope sur {runMatches} matchs du RUN). L&apos;analyse déterministe reste consultable dans l&apos;Explorateur.
            </div>
          </PiWell>
        )}

        {/* Détail N4 : Scope, profil & restrictions */}
        {showScopeTech && (
          <PiWell className="p-3 flex flex-col gap-2 font-mono text-[11px] text-[var(--pi-text-secondary)]">
            <div className="pi-level-tag">N4 · Gouvernance, Scope &amp; Profil</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-[var(--pi-text-muted)]">campaign_scope_id</div>
                <div className="font-semibold text-[var(--pi-text-primary)] break-all">
                  {coverageDoc.campaign_scope_id || 'Aucun'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-[var(--pi-text-muted)]">scope_resolution_method</div>
                <div className="font-semibold text-[var(--pi-text-primary)]">
                  {coverageDoc.scope_resolution_method || 'NONE'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-[var(--pi-text-muted)]">consultation_utc</div>
                <div className="font-semibold text-[var(--pi-text-primary)] break-all">
                  {coverageDoc.consultation_utc || '—'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-[var(--pi-text-muted)]">campaign_profile · authority</div>
                <div className="font-semibold text-[var(--pi-text-primary)] break-words">
                  {profile
                    ? `${profile.environment || '?'} · ${profile.provider || '?'}/${profile.model || '?'} (${profile.effort || '?'})`
                    : 'Aucun profil'}{' '}
                  · decision_authority: NONE
                </div>
              </div>
            </div>
            {allWarnings.length > 0 && (
              <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[var(--pi-text-muted)]">Restrictions actives :</span>
                {allWarnings.map((w) => (
                  <PiWarningBadge key={w}>{w}</PiWarningBadge>
                ))}
              </div>
            )}
          </PiWell>
        )}

        {/* Vagues & Sous-scopes (repliable) */}
        {showWaves && (
          <div className="pt-2.5 border-t border-[var(--pi-border-subtle)] grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Vagues de campagne ({waves.length})
              </div>
              {waves.length === 0 ? (
                <div className="text-[11px] text-[var(--pi-text-muted)] italic">Aucune vague enregistrée.</div>
              ) : (
                <div className="pi-well pi-divider-list">
                  {waves.map((w) => (
                    <div key={w.wave_id} className="px-2.5 py-2 flex flex-col gap-1 font-mono text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-[var(--pi-text-primary)]" title={w.wave_id}>
                          wave : {shortHash(w.wave_id, 14)}
                        </span>
                        <PiOperationalBadge tone={w.status === 'COMPOSED' ? 'retain' : 'none'}>
                          {w.status || 'UNKNOWN'}
                        </PiOperationalBadge>
                      </div>
                      <div className="text-[10.5px] text-[var(--pi-text-muted)] flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>controller_lock : {formatTrivalentBool(w.has_controller_lock)}</span>
                        <span>
                          générations : {(w.composed_generations || []).length > 0
                            ? w.composed_generations.map((g) => shortHash(g, 10)).join(', ')
                            : 'Aucune'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Sous-scopes vérifiés ({subScopes.length})
              </div>
              {subScopes.length === 0 ? (
                <div className="text-[11px] text-[var(--pi-text-muted)] italic">Aucun sous-scope enregistré.</div>
              ) : (
                <div className="pi-well pi-divider-list">
                  {subScopes.map((s) => (
                    <div key={s.scope_id} className="px-2.5 py-2 flex flex-col gap-1 font-mono text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-[var(--pi-text-primary)]" title={s.scope_id}>
                          sub_scope : {shortHash(s.scope_id, 14)}
                        </span>
                        <PiOperationalBadge tone={s.subset_verified === true ? 'retain' : 'none'}>
                          subset_verified : {String(s.subset_verified)}
                        </PiOperationalBadge>
                      </div>
                      <div className="text-[10.5px] text-[var(--pi-text-muted)] flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>matchs : {s.match_count ?? '—'}</span>
                        <span>jours : {(s.days || []).length > 0 ? s.days.join(', ') : 'Tous'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Table / Cartes filtrables des matchs (Tri par défaut : Expertisés en premier) */}
      <section className="pi-panel overflow-hidden">
        <div className="p-3 border-b border-[var(--pi-border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'ALL', label: `Tous (${runMatches})` },
              { id: 'EXPERT_REVIEWED', label: `Expertisés (${expertSealed})` },
              { id: 'COMPOSED', label: `Composés (${composed})` },
              { id: 'SEALED_NOT_COMPOSED', label: `Scellés (${sealedNotComposed})` },
              { id: 'PENDING_IN_SCOPE', label: `En attente (${pendingInScope})` },
              { id: 'OUTSIDE_SCOPE', label: `Hors scope (${outsideScope})` }
            ].map((opt) => (
              <PiFilterChip
                key={opt.id}
                selected={statusFilter === opt.id}
                onClick={() => setStatusFilter(opt.id)}
              >
                {opt.label}
              </PiFilterChip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              aria-label="Filtrer par ligue"
              className="pi-control-field h-8 px-2.5 text-xs"
            >
              <option value="ALL">Toutes les ligues ({leagues.length})</option>
              {leagues.map((l) => (
                <option key={l.slug} value={l.slug}>
                  {l.displayName}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-60 min-w-[160px]">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Équipe, match, ligue, ID..."
                aria-label="Rechercher un match dans la couverture"
                className="pi-control-field w-full h-8 pl-8 pr-2.5 text-xs placeholder:text-[var(--pi-text-dim)]"
              />
            </div>
          </div>
        </div>

        <div className="px-3 py-1.5 bg-[var(--pi-bg-well)] border-b border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--pi-text-muted)]">
          <span>
            {filteredAndSortedMatches.length} match(s) affiché(s) sur {runMatches}
          </span>
          <span>Tri par défaut : Expertisés en premier (Composés → Scellés → En attente → Hors périmètre)</span>
        </div>

        {filteredAndSortedMatches.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--pi-text-muted)]">
            Aucun match ne correspond aux filtres sélectionnés.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="pi-table-head text-[10px] font-bold uppercase tracking-wider">
                    <th className="py-2 px-2.5">Match</th>
                    <th className="py-2 px-2.5">Ligue</th>
                    <th className="py-2 px-2.5">Statut</th>
                    <th className="py-2 px-2.5">Jugés</th>
                    <th className="hidden 2xl:table-cell py-2 px-2.5">Audit</th>
                    <th className="py-2 px-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                  {filteredAndSortedMatches.map((m) => {
                    const identity = resolveCanonicalMatchIdentity(matchRegistry, m.match_id, m.league_slug);
                    const canInspectReview = m.status === 'COMPOSED' || m.status === 'SEALED_NOT_COMPOSED';
                    const leagueName = identity.league || m.league_slug;
                    const judgedRatio =
                      typeof m.reviewed === 'number' && typeof m.events === 'number' && m.events > 0
                        ? `${Math.round((m.reviewed / m.events) * 100)}%`
                        : null;
                    return (
                      <tr key={m.match_id} className="pi-table-row">
                        <td className="py-2 px-2.5 max-w-[300px]">
                          <MatchIdentityCell identity={identity} rawMatchId={m.match_id} />
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 text-[var(--pi-text-secondary)]">
                            <LeagueLogo league={leagueName} size="xs" />
                            <span>{getLeagueDisplayName(leagueName)}</span>
                          </div>
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          <CoverageStatusPill status={m.status} />
                        </td>
                        <td className="py-2 px-2.5 font-mono tabular-nums text-[var(--pi-text-primary)] whitespace-nowrap">
                          {m.reviewed !== null && m.events !== null ? (
                            <span>
                              <strong>{m.reviewed}</strong>
                              <span className="text-[var(--pi-text-muted)]">/{m.events}</span>
                              {judgedRatio && (
                                <span className="ml-1 text-[10px] text-[var(--pi-text-muted)]">({judgedRatio})</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[var(--pi-text-dim)]">—</span>
                          )}
                        </td>
                        <td className="hidden 2xl:table-cell py-2 px-2.5 font-mono text-[10.5px] text-[var(--pi-text-muted)] whitespace-nowrap">
                          {m.generation_id ? (
                            <span title={`wave: ${m.wave_id || '—'} · gen: ${m.generation_id}`}>
                              gen {shortHash(m.generation_id, 8)}
                            </span>
                          ) : m.wave_id ? (
                            <span title={`wave: ${m.wave_id}`}>wave {shortHash(m.wave_id, 8)}</span>
                          ) : m.status === 'SEALED_NOT_COMPOSED' ? (
                            <span>Scellé</span>
                          ) : (
                            <span className="text-[var(--pi-text-dim)]">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canInspectReview && (
                              <PiInspectButton
                                onClick={() => onOpenMatchReview?.(m)}
                                className="px-2 py-1 text-[11px]"
                              >
                                Revue experte
                              </PiInspectButton>
                            )}
                            <PiSecondaryButton
                              onClick={() => onOpenMatchInExplorer?.(m.league_slug, m.match_id)}
                              className="px-2 py-1 text-[11px]"
                            >
                              <span>Explorateur</span>
                              <ArrowUpRight size={12} aria-hidden="true" />
                            </PiSecondaryButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden pi-divider-list">
              {filteredAndSortedMatches.map((m) => {
                const identity = resolveCanonicalMatchIdentity(matchRegistry, m.match_id, m.league_slug);
                const canInspectReview = m.status === 'COMPOSED' || m.status === 'SEALED_NOT_COMPOSED';
                const leagueName = identity.league || m.league_slug;
                return (
                  <div key={m.match_id} className="p-3 flex flex-col gap-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <MatchIdentityCell identity={identity} rawMatchId={m.match_id} />
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[var(--pi-text-muted)]">
                          <LeagueLogo league={leagueName} size="xs" />
                          <span>{getLeagueDisplayName(leagueName)}</span>
                        </div>
                      </div>
                      <CoverageStatusPill status={m.status} />
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono tabular-nums text-[10.5px] text-[var(--pi-text-muted)]">
                      <span>Jugés : {m.reviewed !== null && m.events !== null ? `${m.reviewed} / ${m.events}` : '—'}</span>
                      {m.generation_id && <span>gen : {shortHash(m.generation_id, 8)}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {canInspectReview && (
                        <PiInspectButton onClick={() => onOpenMatchReview?.(m)}>
                          Revue experte
                        </PiInspectButton>
                      )}
                      <PiSecondaryButton
                        onClick={() => onOpenMatchInExplorer?.(m.league_slug, m.match_id)}
                        className="py-1 text-[11.5px]"
                      >
                        <span>Explorateur</span>
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </PiSecondaryButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default ExpertCampaignView;
