import React, { useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import {
  classifyMatchTemporalStatus,
  detectAnalyticalSource,
  formatNativeProbability
} from '../../utils/predictionIntelligenceLoader';
import {
  normalizeInspectorItem,
  parseMatchupTeams,
  getTierBadgeMeta,
  getSeriesBadgeMeta,
  getAlignmentSummaryMeta,
  formatNullableField,
  formatMetricNum,
  formatRecentValues,
  buildSeriesDiagnosticTableModel,
  buildFeRelayComparisonModel,
  getAnalyticalEvidenceSummary,
  mapTierToAnalyticalTone,
  mapAlignmentToOperationalTone,
  deduplicateExactStrings,
  formatPlainProbabilityPercent
} from '../../utils/predictionIntelligencePresentation';
import {
  buildTeamVolumeContextModel,
  buildPostInferenceTraceabilityModel,
  formatReplayProvenance
} from '../../utils/predictionIntelligencePostInference';
import {
  PiAnalyticalBadge,
  PiDisclosureButton,
  PiInspectButton,
  PiLocalProposalBadge,
  PiOperationalBadge,
  PiPrimaryButton,
  PiTechnicalButton,
  PiWarningBadge
} from './piPrimitives';

/**
 * Surface analytique continue minimaliste pour l'inspecteur (sans empilement de cartes encadrées).
 */
function PiDomainCard({ title, headerRight = null, className = '', children }) {
  return (
    <section className={`flex flex-col gap-2 pt-2.5 border-t border-[var(--pi-border-subtle)] ${className}`}>
      {(title || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h4 className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--pi-text-secondary)]">
              {title}
            </h4>
          )}
          {headerRight}
        </div>
      )}
      {children}
    </section>
  );
}

function PiWell({ className = '', children }) {
  return <div className={`py-1 ${className}`}>{children}</div>;
}

function PiNativeProbability({ valueText, rawTitle, className = '' }) {
  const formatted = typeof valueText === 'string' && valueText.endsWith('%') && !valueText.endsWith(' %')
    ? valueText.replace(/%$/, ' %')
    : valueText;
  return (
    <span
      className={`font-mono tabular-nums font-bold text-[var(--pi-text-primary)] ${className}`}
      title={rawTitle || undefined}
    >
      {formatted}
    </span>
  );
}

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

/**
 * Niveau 1 : En-tête unifié de l'inspecteur (ligue, horaire, statut temporel, équipes & logos).
 */
export function InspectorMatchHeader({ norm, nowMs }) {
  const { homeTeam, awayTeam } = parseMatchupTeams(norm.matchup);
  const temporal = classifyMatchTemporalStatus(
    { kickoff_utc: norm.kickoffUtc, match_date: norm.matchDate },
    nowMs
  );
  const scheduleDate = getMatchDisplayDate(
    { kickoff_utc: norm.kickoffUtc, date: norm.matchDate },
    { format: 'short' }
  );
  const scheduleTime = getMatchDisplayTime({ kickoff_utc: norm.kickoffUtc });

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[var(--pi-text-muted)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <LeagueLogo league={norm.league} size="xs" className="shrink-0" />
          <span className="font-semibold text-[var(--pi-text-secondary)] truncate">
            {getLeagueDisplayName(norm.league)}
          </span>
        </div>

        {!norm.isSummaryExtract && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(scheduleDate || scheduleTime) && (
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px]">
                <Clock size={10} />
                {[scheduleDate, scheduleTime].filter(Boolean).join(' · ')}
              </span>
            )}
            <Badge variant={TEMPORAL_VARIANT[temporal.code] || 'default'}>{temporal.label}</Badge>
            {norm.liveEligibilityReason === 'PAST_KICKOFF' && (
              <Badge variant="default">RUN: PAST_KICKOFF</Badge>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-xs">
        {homeTeam && <TeamLogo teamName={homeTeam} league={norm.league} size="sm" className="shrink-0" />}
        <span className="font-bold text-[var(--pi-text-primary)] truncate">{homeTeam || norm.matchup}</span>
        {awayTeam && (
          <>
            <span className="text-[10px] text-[var(--pi-text-muted)] shrink-0">vs</span>
            <TeamLogo teamName={awayTeam} league={norm.league} size="sm" className="shrink-0" />
            <span className="font-bold text-[var(--pi-text-primary)] truncate">{awayTeam}</span>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Niveau 1 — Lecture immédiate :
 * marché lisible, cible, direction/ligne, probabilité native neutre, soutien analytique
 * et statut opérationnel Post-Inférence strictement distincts.
 */
export function InspectorPrimaryBlock({ norm, summaryPayload = null, onInspectInExplorer = null }) {
  const prob = formatNativeProbability(norm.probability);
  const analyticalSource = detectAnalyticalSource(norm.raw, summaryPayload);
  const tierMeta = getTierBadgeMeta(norm.tier);
  const alignMeta = getAlignmentSummaryMeta(
    norm.postInf?.alignment_category,
    norm.postInf?.in_validated_pool,
    norm.postInf?.in_choix_finaux
  );
  const lineText = norm.line !== null && norm.line !== undefined ? ` ${norm.line}` : '';

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold text-[var(--pi-text-primary)] leading-snug">
            {norm.readableMarket}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs">
            <span className="font-mono text-[11px] font-bold text-[var(--pi-text-primary)]">
              {norm.direction || 'N/A'}
              {lineText}
            </span>
            <span className="text-[var(--pi-text-dim)]">·</span>
            <span className="font-mono text-[11px] text-[var(--pi-text-secondary)]">
              {norm.entityOrSide || 'N/A'}
            </span>
            {norm.teamName && (
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--pi-text-primary)]">
                {(norm.entityOrSide === 'HOME' || norm.entityOrSide === 'AWAY') && (
                  <TeamLogo teamName={norm.teamName} league={norm.league} size="xs" className="shrink-0" />
                )}
                <span>{norm.teamName}</span>
              </span>
            )}
          </div>
        </div>

        {/* Probabilité native sobre : valeur numérique uniquement, couleur neutre, zéro ornement */}
        <div className="text-right shrink-0">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
            Prob. native
          </div>
          <div
            className="font-mono tabular-nums text-xl font-extrabold leading-tight text-[var(--pi-text-primary)]"
            title={`Probabilité native exacte exportée : ${prob.rawText}`}
          >
            {formatPlainProbabilityPercent(norm.probability)}
          </div>
        </div>
      </div>

      {/* Statut analytique & statut opérationnel strictement séparés */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--pi-border-subtle)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <PiAnalyticalBadge tone={mapTierToAnalyticalTone(norm.tier)} title="Soutien qualitatif non calibré">
            {tierMeta.label}
          </PiAnalyticalBadge>
          <PiOperationalBadge
            tone={mapAlignmentToOperationalTone(norm.postInf?.alignment_category, norm.postInf?.in_choix_finaux)}
            title="Statut Post-Inférence / Décision opérationnelle"
          >
            {alignMeta.label}
          </PiOperationalBadge>
        </div>
        <span className="text-[10.5px] text-[var(--pi-text-muted)]">
          Non calibré · {analyticalSource.label}
        </span>
      </div>

      {onInspectInExplorer && (
        <PiPrimaryButton onClick={() => onInspectInExplorer(norm.raw)} className="w-full py-1.5 px-3 text-xs">
          <span>Ouvrir dans l&apos;explorateur complet</span>
          <ArrowRight size={13} />
        </PiPrimaryButton>
      )}
    </div>
  );
}

/**
 * Synthèse partagée PI Advanced / PI Light des champs de `analytical_support_profile` / `analyst_python`.
 * Préserve strictement la distinction entre absent (null/undefined), vide ([]), false et true.
 * Ne fusionne jamais `documented_fragility: false` avec une absence de limitations.
 */
export function AnalyticalSupportProfileSummary({
  supportProfile = null,
  seriesStateFallback = null,
  compact = false
}) {
  if (!supportProfile || typeof supportProfile !== 'object') return null;

  const summary = getAnalyticalEvidenceSummary({
    supportProfile,
    seriesEvidence: seriesStateFallback ? { signal_state: seriesStateFallback } : null
  });
  const seriesMeta = summary.seriesState ? getSeriesBadgeMeta(summary.seriesState) : null;
  const counterSignals = deduplicateExactStrings(
    Array.isArray(supportProfile.counter_signals) ? supportProfile.counter_signals : []
  );
  const limitations = deduplicateExactStrings(
    Array.isArray(supportProfile.limitations) ? supportProfile.limitations : []
  );

  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <PiAnalyticalBadge
          tone={
            summary.modelSupport === true
              ? 'strong'
              : summary.modelSupport === false
                ? 'contradicted'
                : 'insufficient'
          }
          title={`model_support = ${summary.modelSupport === null ? 'absent' : String(summary.modelSupport)}`}
          className={compact ? 'text-[10px]' : ''}
        >
          Modèle : {summary.modelSupport === true ? 'Oui' : summary.modelSupport === false ? 'Non' : 'Absent'}
        </PiAnalyticalBadge>

        {seriesMeta ? (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${seriesMeta.className}`}
            title={`series_state = ${summary.seriesState}`}
          >
            Series : {seriesMeta.label}
          </span>
        ) : (
          <PiAnalyticalBadge tone="insufficient" className={compact ? 'text-[10px]' : ''}>
            Series : Absent
          </PiAnalyticalBadge>
        )}

        {summary.documentedFragility !== null && (
          <PiAnalyticalBadge
            tone={summary.documentedFragility ? 'fragile' : 'insufficient'}
            title={
              summary.documentedFragility
                ? 'documented_fragility = true'
                : 'documented_fragility = false (ne signifie pas absence absolue de limitations ou de contre-signaux)'
            }
            className={compact ? 'text-[10px]' : ''}
          >
            Fragilité doc. : {summary.documentedFragility ? 'Oui' : 'Non'}
          </PiAnalyticalBadge>
        )}

        {summary.seriesDirectionalConflict === true && (
          <PiWarningBadge title="series_directional_conflict = true">
            Conflit directionnel Series
          </PiWarningBadge>
        )}

        {summary.parameterAvailability && (
          <span
            className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10px] text-[var(--pi-text-secondary)]"
            title={`parameter_availability = ${summary.parameterAvailability}`}
          >
            {summary.parameterAvailability}
          </span>
        )}
      </div>

      {summary.rationale && (
        <p className="text-[11.5px] leading-relaxed text-[var(--pi-text-primary)]">
          {summary.rationale}
        </p>
      )}

      {counterSignals.length > 0 && (
        <div className="rounded border border-rose-500/30 bg-rose-500/5 p-2 space-y-1">
          <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">
            Contre-signaux ({counterSignals.length})
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
            {counterSignals.map((sig, i) => (
              <li key={i}>{sig}</li>
            ))}
          </ul>
        </div>
      )}

      {limitations.length > 0 && (
        <div className="rounded border border-amber-500/30 bg-amber-500/5 p-2 space-y-1">
          <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
            Limitations documentées ({limitations.length})
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
            {limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {summary.dependencyNote && (
        <p className="text-[10.5px] text-[var(--pi-text-muted)] italic leading-snug">
          {summary.dependencyNote}
        </p>
      )}
    </div>
  );
}

/**
 * Tableau partagé PI Advanced / PI Light des preuves Series exactes (`series_proof`).
 */
export function SeriesProofTable({ seriesProof }) {
  if (!seriesProof || typeof seriesProof !== 'object') return null;

  const home = seriesProof.sides?.home || null;
  const away = seriesProof.sides?.away || null;
  const pOverText =
    typeof seriesProof.p_over === 'number' && Number.isFinite(seriesProof.p_over)
      ? formatPlainProbabilityPercent(seriesProof.p_over)
      : '—';

  const sideRows = [
    { id: 'home', label: 'Domicile', data: home },
    { id: 'away', label: 'Extérieur', data: away }
  ].filter((r) => r.data);

  return (
    <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] text-[10.5px]">
      <div className="px-2.5 py-1.5 bg-[var(--pi-bg-table-head)] border-b border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-bold uppercase tracking-wider text-[9.5px] text-[var(--pi-text-secondary)]">
          Preuve Series ({seriesProof.scope || '—'} · {seriesProof.family || '—'})
        </span>
        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
          {seriesProof.status || '—'}
          {seriesProof.evidence_mode ? ` · ${seriesProof.evidence_mode}` : ''}
        </span>
      </div>

      <div className="px-2.5 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-[var(--pi-text-secondary)] border-b border-[var(--pi-border-subtle)]">
        <span>Réf. : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(seriesProof.reference)}</strong></span>
        <span>Ligne : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(seriesProof.line)}</strong></span>
        <span>P(Over) : <strong className="text-[var(--pi-text-primary)]">{pOverText}</strong></span>
      </div>

      {sideRows.length > 0 && (
        <table className="w-full text-left border-collapse font-mono">
          <thead>
            <tr className="pi-table-head text-[9.5px] font-bold uppercase tracking-wider">
              <th className="py-1 px-2">Côté</th>
              <th className="py-1 px-2 text-right">Over / Under</th>
              <th className="py-1 px-2 text-right">Obs.</th>
              <th className="py-1 px-2">Tendance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--pi-border-subtle)]">
            {sideRows.map(({ id, label, data }) => (
              <tr key={id}>
                <td className="py-1 px-2 font-sans font-semibold text-[var(--pi-text-primary)]">{label}</td>
                <td className="py-1 px-2 text-right text-[var(--pi-text-primary)]">
                  {formatNullableField(data.counts?.over)} / {formatNullableField(data.counts?.under)}
                </td>
                <td className="py-1 px-2 text-right text-[var(--pi-text-muted)]">
                  {formatNullableField(data.observations)}
                </td>
                <td className="py-1 px-2 font-sans text-[var(--pi-text-secondary)]">
                  {data.trend?.direction
                    ? `${data.trend.direction} (${formatNullableField(data.trend.successes)}/${formatNullableField(data.trend.window)})`
                    : data.reason || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/**
 * Tableau partagé du contexte de ligne L5 (`l5_line_context`).
 */
export function L5LineContextTable({ l5LineContext }) {
  if (!l5LineContext || typeof l5LineContext !== 'object') return null;

  const rows = [
    { id: 'for', label: 'Équipe (Pour L5)', data: l5LineContext.team_l5_for },
    { id: 'conceded', label: 'Adversaire (Concédé L5)', data: l5LineContext.opponent_l5_conceded }
  ].filter((r) => r.data && typeof r.data === 'object');

  if (rows.length === 0) return null;

  return (
    <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] text-[10.5px]">
      <div className="px-2.5 py-1.5 bg-[var(--pi-bg-table-head)] border-b border-[var(--pi-border-subtle)] flex items-center justify-between gap-2">
        <span className="font-bold uppercase tracking-wider text-[9.5px] text-[var(--pi-text-secondary)]">
          Contexte L5 ligne
        </span>
        {rows[0].data.source && (
          <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">{rows[0].data.source}</span>
        )}
      </div>
      <table className="w-full text-left border-collapse font-mono">
        <thead>
          <tr className="pi-table-head text-[9.5px] font-bold uppercase tracking-wider">
            <th className="py-1 px-2">Série</th>
            <th className="py-1 px-2 text-right">WMA</th>
            <th className="py-1 px-2 text-right">Succès / Obs.</th>
            <th className="py-1 px-2">Valeurs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--pi-border-subtle)]">
          {rows.map(({ id, label, data }) => (
            <tr key={id}>
              <td className="py-1 px-2 font-sans font-semibold text-[var(--pi-text-primary)]">{label}</td>
              <td className="py-1 px-2 text-right text-[var(--pi-text-primary)]">{formatMetricNum(data.wma)}</td>
              <td className="py-1 px-2 text-right text-[var(--pi-text-secondary)]">
                {formatNullableField(data.successes)} / {formatNullableField(data.observations)}
              </td>
              <td className="py-1 px-2 text-[var(--pi-text-muted)]">
                {formatRecentValues(data.values)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Carte partagée du contexte H2H (`h2h_context`).
 */
export function H2hContextCard({ h2hContext }) {
  if (!h2hContext || typeof h2hContext !== 'object') return null;

  const ev = h2hContext.evidence || {};
  const contrasts = ev.contrasts || null;
  const probText =
    typeof h2hContext.home_probability === 'number' && Number.isFinite(h2hContext.home_probability)
      ? formatPlainProbabilityPercent(h2hContext.home_probability)
      : '—';

  return (
    <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2.5 flex flex-col gap-1.5 text-[10.5px]">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-bold uppercase tracking-wider text-[9.5px] text-[var(--pi-text-secondary)]">
          Contexte H2H
        </span>
        <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">
          {h2hContext.status || '—'}
          {h2hContext.pit_status ? ` · ${h2hContext.pit_status}` : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-[var(--pi-text-secondary)]">
        <span>P(Dom.) : <strong className="text-[var(--pi-text-primary)]">{probText}</strong></span>
        {h2hContext.probabilistic_stage && <span>Étape : {h2hContext.probabilistic_stage}</span>}
        {ev.unique_observations !== undefined && (
          <span>Obs. uniques : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(ev.unique_observations)}</strong></span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1 font-mono text-[9.5px]">
        {['v0', 'v1', 'v2', 'v3'].map((k) => {
          const item = ev[k];
          if (!item || typeof item !== 'object') return null;
          return (
            <span
              key={k}
              className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]"
            >
              {k.toUpperCase()} : {item.state || '—'}
            </span>
          );
        })}
      </div>

      {contrasts && (
        <div className="font-mono text-[10px] text-[var(--pi-text-muted)]">
          Contrastes : prod. {formatNullableField(contrasts.production)} · conc. {formatNullableField(contrasts.concession)} · dom. {formatNullableField(contrasts.dominance)}
        </div>
      )}
    </div>
  );
}

/**
 * Niveau 2 — Explication analytique : Profil de soutien, Mécanismes de soutien & Fragilités (déduplication exacte uniquement).
 */
export function InspectorMechanismsSection({ norm, twoColumns = false }) {
  const supporting = deduplicateExactStrings(norm.supportingMechanisms);
  const fragilities = deduplicateExactStrings(norm.fragilities);

  return (
    <div className="flex flex-col gap-2.5">
      {norm.supportProfile && Object.keys(norm.supportProfile).length > 0 && (
        <PiDomainCard domain="det" title="Profil de soutien analytique (non calibré)">
          <div className="p-3">
            <AnalyticalSupportProfileSummary
              supportProfile={norm.supportProfile}
              seriesStateFallback={norm.seriesEvidence?.signal_state || null}
            />
          </div>
        </PiDomainCard>
      )}

      <div className={twoColumns ? 'grid grid-cols-1 lg:grid-cols-2 gap-3' : 'flex flex-col gap-2.5'}>
      <PiDomainCard
        domain="det"
        title="Mécanismes de soutien"
        headerRight={
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border"
            style={{
              color: 'var(--pi-st-strong-text)',
              backgroundColor: 'var(--pi-st-strong-bg)',
              borderColor: 'var(--pi-st-strong-bd)'
            }}
          >
            {supporting.length} constat(s)
          </span>
        }
      >
        <div className="p-3 text-xs">
          {supporting.length > 0 ? (
            <ul className="space-y-1.5 text-[var(--pi-text-secondary)] leading-relaxed">
              {supporting.map((m, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 size={12} className="shrink-0 mt-0.5" style={{ color: 'var(--pi-st-strong-text)' }} />
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[var(--pi-text-muted)] italic">Aucun mécanisme de soutien listé.</p>
          )}
        </div>
      </PiDomainCard>

      <PiDomainCard
        domain="det"
        title="Fragilités & contradictions"
        headerRight={
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border"
            style={{
              color: 'var(--pi-st-frag-text)',
              backgroundColor: 'var(--pi-st-frag-bg)',
              borderColor: 'var(--pi-st-frag-bd)'
            }}
          >
            {fragilities.length} constat(s)
          </span>
        }
      >
        <div className="p-3 text-xs">
          {fragilities.length > 0 ? (
            <ul className="space-y-1.5 text-[var(--pi-text-secondary)] leading-relaxed">
              {fragilities.map((f, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle size={12} className="shrink-0 mt-0.5" style={{ color: 'var(--pi-st-frag-text)' }} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[var(--pi-text-muted)] italic">
              Aucune fragilité structurelle signalée dans les données disponibles (ne vaut pas garantie de fiabilité).
            </p>
          )}
        </div>
      </PiDomainCard>
      </div>
    </div>
  );
}

/**
 * Niveau 2 — Diagnostic Series & Relais L5 (formats Team Stats et Match Total / H2H).
 */
export function InspectorSeriesAndRelaySection({ norm }) {
  const [showSecondaryMetrics, setShowSecondaryMetrics] = useState(false);

  if (!norm.seriesEvidence) return null;

  const seriesModel = buildSeriesDiagnosticTableModel(norm.seriesEvidence);
  const seriesMeta = getSeriesBadgeMeta(seriesModel.signalState);
  const relayModel = buildFeRelayComparisonModel(norm.seriesEvidence.fe_relay, norm.market);
  const { homeTeam, awayTeam } = parseMatchupTeams(norm.matchup);
  const unavailableReasons = deduplicateExactStrings(seriesModel.unavailableReasons);

  return (
    <PiDomainCard
      domain="diag"
      title="Diagnostic Series & Relais L5"
      headerRight={
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${seriesMeta.className}`}>
          {seriesMeta.label}
        </span>
      }
    >
      <div className="p-3 flex flex-col gap-2.5 text-xs">
        <div className="flex flex-col gap-1 text-[11px]">
          <div className="font-mono text-[var(--pi-text-muted)] break-words">
            <span>{seriesModel.source || 'N/A'}</span>
            {seriesModel.reason ? <span> · {seriesModel.reason}</span> : null}
            {seriesModel.detail ? <span> · {seriesModel.detail}</span> : null}
            {seriesModel.tag ? <span> · tag: {seriesModel.tag}</span> : null}
          </div>

          {seriesModel.counts && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono text-[10px]">
              <span
                className="px-1.5 py-0.2 rounded border"
                style={{
                  color: 'var(--pi-st-strong-text)',
                  backgroundColor: 'var(--pi-st-strong-bg)',
                  borderColor: 'var(--pi-st-strong-bd)'
                }}
              >
                Fav : {formatNullableField(seriesModel.counts.favorable)}
              </span>
              <span className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]">
                Neu : {formatNullableField(seriesModel.counts.neutral)}
              </span>
              <span
                className="px-1.5 py-0.2 rounded border"
                style={{
                  color: 'var(--pi-st-contra-text)',
                  backgroundColor: 'var(--pi-st-contra-bg)',
                  borderColor: 'var(--pi-st-contra-bd)'
                }}
              >
                Déf : {formatNullableField(seriesModel.counts.unfavorable)}
              </span>
              <span className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] text-[var(--pi-text-muted)]">
                Abs : {formatNullableField(seriesModel.counts.missing)}
              </span>
            </div>
          )}

          {unavailableReasons.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {unavailableReasons.map((r) => (
                <span
                  key={r}
                  className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[10px] text-[var(--pi-text-muted)]"
                >
                  {r}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Tableau comparatif Diagnostic Series contexts */}
        {seriesModel.contextRows.length > 0 && (
          <PiWell className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="pi-table-head text-[9.5px] font-bold uppercase tracking-wider">
                  <th className="py-1.5 px-2">Rôle · Périmètre</th>
                  <th className="py-1.5 px-2 text-right">Moy.</th>
                  <th className="py-1.5 px-2 text-right">Disp.</th>
                  <th className="py-1.5 px-2 text-right">Q20 / Q50 / Q80</th>
                  <th className="py-1.5 px-2">Tendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pi-border-subtle)] font-mono">
                {seriesModel.contextRows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-1.5 px-2 font-sans">
                      <div className="font-semibold text-[var(--pi-text-primary)]">{row.roleLabel}</div>
                      <div className="text-[10px] text-[var(--pi-text-muted)]">{row.scopeLabel}</div>
                    </td>
                    <td className="py-1.5 px-2 text-right text-[var(--pi-text-primary)]">{row.profileMean}</td>
                    <td className="py-1.5 px-2 text-right text-[var(--pi-text-muted)]">{row.profileDispersion}</td>
                    <td className="py-1.5 px-2 text-right text-[var(--pi-text-secondary)] whitespace-nowrap">
                      {row.q20} / {row.q50} / {row.q80}
                    </td>
                    <td className="py-1.5 px-2 font-sans">
                      {row.trendLabel ? (
                        <span
                          className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold"
                          style={{
                            color: 'var(--pi-st-strong-text)',
                            backgroundColor: 'var(--pi-st-strong-bg)'
                          }}
                        >
                          {row.trendLabel}
                        </span>
                      ) : (
                        <span className="text-[10px] text-[var(--pi-text-muted)] font-mono">
                          {row.trendStatus || 'Aucun'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PiWell>
        )}

        {norm.supportProfile?.series_proof && (
          <SeriesProofTable seriesProof={norm.supportProfile.series_proof} />
        )}

        {/* Tableau comparatif Relais L5 — Format 1 : Team Stats */}
        {relayModel?.mode === 'TEAM_VS_OPPONENT' && (
          <PiWell className="overflow-x-auto">
            <div className="pi-table-head px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider">
              Relais {relayModel.source}
            </div>
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="pi-table-head text-[9.5px] font-bold uppercase tracking-wider">
                  <th className="py-1.5 px-2">Indicateur</th>
                  <th className="py-1.5 px-2 text-right">Équipe (Pour L5)</th>
                  <th className="py-1.5 px-2 text-right">Adversaire (Concédé L5)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pi-border-subtle)] font-mono">
                {relayModel.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1 px-2 font-sans text-[var(--pi-text-muted)]">{r.label}</td>
                    <td className="py-1 px-2 text-right font-semibold text-[var(--pi-text-primary)]">{r.left}</td>
                    <td className="py-1 px-2 text-right font-semibold text-[var(--pi-text-primary)]">{r.right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PiWell>
        )}

        {/* Tableau comparatif Relais L5 — Format 2 : Match Total / H2H */}
        {relayModel?.mode === 'HOME_VS_AWAY' && (
          <PiWell className="overflow-hidden">
            <div className="pi-table-head px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span>Relais L5 Domicile vs Extérieur ({relayModel.status})</span>
              <span className="font-mono font-normal">
                n={formatNullableField(relayModel.homeMatchesAnalyzed)} / n={formatNullableField(relayModel.awayMatchesAnalyzed)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="pi-table-head text-[9.5px] font-bold uppercase tracking-wider">
                    <th className="py-1.5 px-2">Métrique L5</th>
                    <th className="py-1.5 px-2 text-right">{homeTeam || 'Domicile'} (WMA / Moy)</th>
                    <th className="py-1.5 px-2 text-right">{awayTeam || 'Extérieur'} (WMA / Moy)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pi-border-subtle)] font-mono">
                  {(showSecondaryMetrics ? relayModel.allRows : relayModel.primaryRows).map((r) => (
                    <tr key={r.id}>
                      <td className="py-1.5 px-2 font-sans">
                        <div className="font-semibold text-[var(--pi-text-primary)]">{r.label}</div>
                        <div className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">
                          std {r.homeStd}/{r.awayStd} · slope {r.homeSlope}/{r.awaySlope}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        <div className="font-semibold text-[var(--pi-text-primary)]">
                          {r.homeWma} <span className="text-[var(--pi-text-muted)] font-normal">/ {r.homeAvg}</span>
                        </div>
                        <div className="text-[9.5px] text-[var(--pi-text-muted)]">{r.homeRecent}</div>
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        <div className="font-semibold text-[var(--pi-text-primary)]">
                          {r.awayWma} <span className="text-[var(--pi-text-muted)] font-normal">/ {r.awayAvg}</span>
                        </div>
                        <div className="text-[9.5px] text-[var(--pi-text-muted)]">{r.awayRecent}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(relayModel.secondaryRows.length > 0 || relayModel.homeDnaTags.length > 0 || relayModel.awayDnaTags.length > 0) && (
              <div className="px-2.5 py-1.5 border-t border-[var(--pi-border-subtle)]">
                <PiDisclosureButton
                  expanded={showSecondaryMetrics}
                  onClick={() => setShowSecondaryMetrics((prev) => !prev)}
                  className="text-[10.5px]"
                >
                  {showSecondaryMetrics
                    ? 'Masquer les autres métriques L5 & DNA'
                    : `Afficher les ${relayModel.secondaryRows.length} autres métriques L5 & DNA`}
                </PiDisclosureButton>

                {showSecondaryMetrics && (relayModel.homeDnaTags.length > 0 || relayModel.awayDnaTags.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5 pt-1.5 border-t border-[var(--pi-border-subtle)] text-[10.5px]">
                    <div>
                      <span className="font-bold text-[var(--pi-text-muted)]">DNA {homeTeam || 'Domicile'} : </span>
                      <span className="text-[var(--pi-text-secondary)]">
                        {relayModel.homeDnaTags.length > 0 ? relayModel.homeDnaTags.join(', ') : 'Aucun'}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-[var(--pi-text-muted)]">DNA {awayTeam || 'Extérieur'} : </span>
                      <span className="text-[var(--pi-text-secondary)]">
                        {relayModel.awayDnaTags.length > 0 ? relayModel.awayDnaTags.join(', ') : 'Aucun'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </PiWell>
        )}
      </div>
    </PiDomainCard>
  );
}

/**
 * Niveau 2 — Team Volume Context (marchés Team Stats uniquement).
 */
export function InspectorTeamVolumeSection({ norm, onJumpToPrediction = null }) {
  const model = buildTeamVolumeContextModel(norm?.raw);
  if (!model.available) return null;

  const nmt = model.nativeMatchTotal;
  const nmtProb = nmt ? formatNativeProbability(nmt.pOver) : null;
  const canJump = Boolean(nmt?.predictionKey && onJumpToPrediction);

  return (
    <PiDomainCard
      domain="diag"
      title={`Team Volume Context (${formatNullableField(model.fixtureSide)})`}
      headerRight={
        model.l5?.source ? (
          <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">{model.l5.source}</span>
        ) : null
      }
    >
      <div className="p-3 flex flex-col gap-2 text-xs">
        {nmt && (
          <PiWell className="p-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="font-mono text-[var(--pi-text-secondary)]">
              <span className="text-[var(--pi-text-muted)]">Match Total natif : </span>
              <strong className="text-[var(--pi-text-primary)]">{formatNullableField(nmt.line)}</strong>
              {' · P(Over) '}
              <PiNativeProbability valueText={nmtProb?.percentText} className="text-[11px]" />
              {nmt.stage ? <span className="text-[10px] text-[var(--pi-text-muted)]"> · {nmt.stage}</span> : null}
            </div>
            {canJump && (
              <PiInspectButton
                onClick={() => onJumpToPrediction(norm.matchId, nmt.predictionKey)}
                className="px-2 py-0.5 text-[10.5px]"
              >
                Match Total
              </PiInspectButton>
            )}
          </PiWell>
        )}

        {model.l5 && (model.l5.teamFor || model.l5.opponentConceded) && (
          <PiWell className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[10.5px]">
              <thead>
                <tr className="pi-table-head text-[9.5px] font-bold uppercase tracking-wider">
                  <th className="py-1 px-2">Indicateur L5</th>
                  <th className="py-1 px-2 text-right">Production Équipe</th>
                  <th className="py-1 px-2 text-right">Concessions Adv.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pi-border-subtle)] font-mono">
                <tr>
                  <td className="py-1 px-2 font-sans text-[var(--pi-text-muted)]">WMA / Moyenne</td>
                  <td className="py-1 px-2 text-right text-[var(--pi-text-primary)]">
                    {formatMetricNum(model.l5.teamFor?.wma)} /{' '}
                    {formatMetricNum(
                      model.l5.teamFor?.avg !== undefined ? model.l5.teamFor.avg : model.l5.teamFor?.avgLeague
                    )}
                  </td>
                  <td className="py-1 px-2 text-right text-[var(--pi-text-primary)]">
                    {formatMetricNum(model.l5.opponentConceded?.wma)} /{' '}
                    {formatMetricNum(
                      model.l5.opponentConceded?.avg !== undefined
                        ? model.l5.opponentConceded.avg
                        : model.l5.opponentConceded?.avgLeague
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-2 font-sans text-[var(--pi-text-muted)]">Dispersion (std) · Pente</td>
                  <td className="py-1 px-2 text-right text-[var(--pi-text-secondary)]">
                    {formatMetricNum(model.l5.teamFor?.std)} · {formatMetricNum(model.l5.teamFor?.slope, 3)}
                  </td>
                  <td className="py-1 px-2 text-right text-[var(--pi-text-secondary)]">
                    {formatMetricNum(model.l5.opponentConceded?.std)} · {formatMetricNum(model.l5.opponentConceded?.slope, 3)}
                  </td>
                </tr>
                {(model.l5.teamFor?.recent !== undefined || model.l5.opponentConceded?.recent !== undefined) && (
                  <tr>
                    <td className="py-1 px-2 font-sans text-[var(--pi-text-muted)]">Séquence récente</td>
                    <td className="py-1 px-2 text-right text-[var(--pi-text-secondary)]">
                      {formatRecentValues(model.l5.teamFor?.recent)}
                    </td>
                    <td className="py-1 px-2 text-right text-[var(--pi-text-secondary)]">
                      {formatRecentValues(model.l5.opponentConceded?.recent)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </PiWell>
        )}

        {model.mayOverlapWithModelInputs === true && (
          <PiWarningBadge className="text-[10px] whitespace-normal">
            Contexte descriptif : L5 et Series peuvent recouper les entrées du modèle (<code>l5_and_series_may_overlap_with_model_inputs: true</code>).
          </PiWarningBadge>
        )}
      </div>
    </PiDomainCard>
  );
}

/**
 * Niveau 3 — Diagnostic approfondi : Confrontation Post-Inférence, Admissions Risk/KS,
 * Traçabilité trivalente 4 états, Éligibilité et Restrictions dédupliquées sur égalité exacte.
 */
export function InspectorPostInferenceAndOpsSection({ norm }) {
  const [showTraceGrid, setShowTraceGrid] = useState(false);

  const alignMeta = getAlignmentSummaryMeta(
    norm.postInf.alignment_category,
    norm.postInf.in_validated_pool,
    norm.postInf.in_choix_finaux
  );
  const trace = buildPostInferenceTraceabilityModel(norm.raw);
  const formattedReplay = formatReplayProvenance(trace.replayProvenance);
  const restrictionReasons = deduplicateExactStrings(
    Array.isArray(norm.ops.restriction_reasons) ? norm.ops.restriction_reasons : []
  );
  const actionableState = norm.ops.actionable_in_standard_production;
  const actionableTone =
    actionableState === true ? 'retain' : actionableState === false ? 'refuse' : 'none';
  const actionableBadgeLabel =
    actionableState === true
      ? 'Actionable Production'
      : actionableState === false
        ? 'Restreint'
        : formatNullableField(actionableState, { nullLabel: 'Non établi (null)', absentLabel: 'Non établi (absent)' });

  return (
    <div className="flex flex-col gap-2.5">
      {/* Sous-bloc A : Confrontation Post-Inférence & Admissions Risk / KS */}
      <PiDomainCard
        domain="postinf"
        title="Confrontation Post-Inférence"
        headerRight={
          <div className="flex flex-wrap items-center gap-1">
            {trace.available && trace.eventLinkStatus === 'AMBIGUOUS' && (
              <PiWarningBadge className="font-mono text-[9.5px]">LIEN AMBIGU</PiWarningBadge>
            )}
            <PiOperationalBadge
              tone={mapAlignmentToOperationalTone(norm.postInf.alignment_category, norm.postInf.in_choix_finaux)}
            >
              {alignMeta.label}
            </PiOperationalBadge>
          </div>
        }
      >
        <div className="p-3 flex flex-col gap-2 text-xs">
          <p className="text-[var(--pi-text-secondary)] leading-relaxed">
            {norm.postInf.explanation || 'Aucune explication disponible.'}
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono text-[var(--pi-text-muted)]">
            <span>Pool validé : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(norm.postInf.in_validated_pool)}</strong></span>
            <span>CHOIX_FINAUX : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(norm.postInf.in_choix_finaux)}</strong></span>
            {norm.postInf.post_inference_type && <span>Type : {norm.postInf.post_inference_type}</span>}
            {norm.postInf.streak_status && <span>Streak : {norm.postInf.streak_status}</span>}
          </div>

          {trace.available && (trace.riskAdmission || trace.selectionReason || trace.ksAdmission) && (
            <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1.5 text-[10.5px] font-mono">
              {trace.riskAdmission && (
                <div className="flex flex-wrap items-center gap-1.5 text-[var(--pi-text-secondary)]">
                  <span className="font-sans text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">Risk Admission :</span>
                  <PiOperationalBadge
                    tone={
                      trace.riskAdmission.verdict === 'ADMITTED_BY_RISK'
                        ? 'retain'
                        : trace.riskAdmission.verdict === 'REFUSED_BY_RISK'
                          ? 'refuse'
                          : 'none'
                    }
                  >
                    {formatNullableField(trace.riskAdmission.verdict)}
                  </PiOperationalBadge>
                  {trace.riskAdmission.source && <span className="text-[var(--pi-text-muted)]">via {trace.riskAdmission.source}</span>}
                  {trace.riskAdmission.reason && <span className="text-[var(--pi-text-muted)]">· {trace.riskAdmission.reason}</span>}
                </div>
              )}

              {trace.selectionReason && (
                <div className="flex flex-wrap items-center gap-1.5 text-[var(--pi-text-muted)]">
                  <span className="font-sans text-[10px] font-bold uppercase">Motif sélection :</span>
                  <span className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] font-semibold">
                    {formatNullableField(trace.selectionReason.status)}
                  </span>
                  {trace.selectionReason.source && <span>{trace.selectionReason.source}</span>}
                  {trace.selectionReason.detail && <span className="break-words">· {trace.selectionReason.detail}</span>}
                </div>
              )}

              {trace.ksAdmission && (
                <PiWell className="p-2 flex flex-wrap items-center gap-1.5">
                  <span className="font-sans text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">KS Statistique :</span>
                  <span
                    className="px-1.5 py-0.2 rounded border text-[10px] font-bold"
                    style={
                      trace.ksAdmission.isConfinedValidationOnly
                        ? {
                            color: 'var(--pi-warn-text)',
                            backgroundColor: 'var(--pi-warn-bg)',
                            borderColor: 'var(--pi-warn-bd)'
                          }
                        : {
                            color: 'var(--pi-text-primary)',
                            backgroundColor: 'var(--pi-bg-card)',
                            borderColor: 'var(--pi-border-subtle)'
                          }
                    }
                    title="Mode d'exécution KS (distinct du verdict d'admission)"
                  >
                    mode: {trace.ksAdmission.isConfinedValidationOnly ? 'VALIDATION_ONLY (confiné)' : formatNullableField(trace.ksAdmission.mode)}
                  </span>
                  <PiOperationalBadge
                    tone={
                      trace.ksAdmission.verdict === 'ADMITTED_BY_RISK'
                        ? 'retain'
                        : trace.ksAdmission.verdict === 'REFUSED_BY_RISK'
                          ? 'refuse'
                          : 'none'
                    }
                    title="Verdict KS (distinct du mode d'exécution)"
                  >
                    verdict: {formatNullableField(trace.ksAdmission.verdict)}
                  </PiOperationalBadge>
                  {trace.ksAdmission.reason && <span className="text-[var(--pi-text-muted)]">{trace.ksAdmission.reason}</span>}
                </PiWell>
              )}
            </div>
          )}

          {trace.available && trace.hasTraceability && (
            <div className="pt-1 border-t border-[var(--pi-border-subtle)]">
              <PiDisclosureButton
                expanded={showTraceGrid}
                onClick={() => setShowTraceGrid((prev) => !prev)}
                className="text-[10.5px]"
              >
                Traçabilité Risk / Series / Elite / Catalogue (lien: {formatNullableField(trace.eventLinkStatus)})
              </PiDisclosureButton>
              {showTraceGrid && (
                <PiWell className="mt-1.5 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1 font-mono text-[10px] text-[var(--pi-text-muted)]">
                  <div>in_verified_risk_pool : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.traceability.inVerifiedRiskPool)}</strong></div>
                  <div>in_validated_pool_observed : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.traceability.inValidatedPoolObserved)}</strong></div>
                  <div>in_choix_finaux_observed : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.traceability.inChoixFinauxObserved)}</strong></div>
                  <div>in_verified_catalogue : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.traceability.inVerifiedCatalogue)}</strong></div>
                  <div>catalogue_linked_pool_elite : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.traceability.catalogueLinkedToPoolAndElite)}</strong></div>
                  <div>in_linked_profile_tickets : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.traceability.inLinkedProfileTickets)}</strong></div>
                </PiWell>
              )}
            </div>
          )}
        </div>
      </PiDomainCard>

      {/* Sous-bloc B : Restrictions, Droits Produits & Temporalité */}
      <PiDomainCard
        domain="risk"
        title="Éligibilité, Droits & Temporalité"
        headerRight={
          <PiOperationalBadge tone={actionableTone}>
            {actionableBadgeLabel}
          </PiOperationalBadge>
        }
      >
        <div className="p-3 flex flex-col gap-2 text-xs">
          <div className="text-[10.5px] text-[var(--pi-text-muted)]">
            Le soutien analytique et l&apos;admission Risk restent distincts de l&apos;autorisation opérationnelle globale.
          </div>

          {trace.available && trace.productRights && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]">
                route : <strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.productRights.marketRoute)}</strong>
              </span>
              {Array.isArray(trace.productRights.allowedProductsAtAttempt) && trace.productRights.allowedProductsAtAttempt.length > 0 && (
                <span className="text-[var(--pi-text-muted)]">
                  produits : {trace.productRights.allowedProductsAtAttempt.join(', ')}
                </span>
              )}
            </div>
          )}

          {trace.available && (trace.predictionTemporality || trace.attemptTemporality || formattedReplay) && (
            <PiWell className="p-2 font-mono text-[10px] text-[var(--pi-text-muted)] flex flex-col gap-0.5">
              {trace.predictionTemporality && (
                <div>
                  V9 : live_eligible=<strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.predictionTemporality.liveEligible)}</strong>
                  {trace.predictionTemporality.reason ? ` (${trace.predictionTemporality.reason})` : ''}
                </div>
              )}
              {trace.attemptTemporality && (
                <div>
                  Tentative : cutoff={formatNullableField(trace.attemptTemporality.cutoffUtc)} · live_eligible=<strong className="text-[var(--pi-text-primary)]">{formatNullableField(trace.attemptTemporality.liveEligible)}</strong>
                </div>
              )}
              {formattedReplay && (
                <PiWarningBadge className="mt-1 whitespace-normal">
                  Replay détecté : {formattedReplay} (non actionnable en production standard)
                </PiWarningBadge>
              )}
            </PiWell>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {restrictionReasons.length > 0 ? (
              restrictionReasons.map((reason) => (
                <span
                  key={reason}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10px] font-mono text-[var(--pi-text-secondary)]"
                >
                  <ShieldAlert size={10} />
                  {reason}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-[var(--pi-text-muted)] italic">
                Aucune restriction opérationnelle listée.
              </span>
            )}
          </div>
        </div>
      </PiDomainCard>
    </div>
  );
}

/**
 * Niveau 3 — Jugement Expert consolidé (Lot 3), strictement séparé de l'analyse déterministe.
 */
export function InspectorExpertJudgmentSection({
  expertContext = null,
  isConsolidated = false,
  expertOverlayLoaded = false,
  expertOverlayLoading = false,
  onRequestExpertOverlay = null
}) {
  if (!isConsolidated || !expertContext) return null;

  const cov = expertContext.coverage || {};
  const det = expertContext.deterministic || {};
  const exp = expertContext.expert || {};
  const hub = expertContext.hubConfrontation || {};
  const disc = expertContext.discovery || {};

  const isSealedMatch = cov.status === 'COMPOSED' || cov.status === 'SEALED_NOT_COMPOSED';

  return (
    <PiDomainCard
      domain="expert"
      title="Jugement Expert & Comparaison (Autorité: NONE)"
      headerRight={
        cov.status ? (
          <span className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[9.5px] font-bold text-[var(--pi-text-secondary)]">
            {cov.status}
          </span>
        ) : null
      }
    >
      <div className="p-3 flex flex-col gap-2 text-xs">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <PiWell className="p-2">
            <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)]">Analyse Déterministe</div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {det.qualitativeTier ? (
                <PiAnalyticalBadge tone={mapTierToAnalyticalTone(det.qualitativeTier)}>
                  {det.qualitativeTier}
                </PiAnalyticalBadge>
              ) : (
                <span className="font-mono text-[var(--pi-text-muted)]">—</span>
              )}
            </div>
            {det.alignmentCategory && (
              <div className="font-mono text-[9.5px] text-[var(--pi-text-muted)] mt-1 break-all">{det.alignmentCategory}</div>
            )}
          </PiWell>

          <PiWell className="p-2">
            <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--pi-dom-expert)' }}>
              Jugement Expert
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {exp.status === 'MATCHED' && exp.judgment?.support ? (
                <PiAnalyticalBadge tone={mapTierToAnalyticalTone(exp.judgment.support)}>
                  {exp.judgment.support}
                </PiAnalyticalBadge>
              ) : (
                <span className="font-mono text-[10px] text-[var(--pi-text-muted)]">
                  {exp.status === 'UNLOADED'
                    ? 'Non chargé'
                    : exp.status === 'AMBIGUOUS_COLLISION'
                      ? 'COLLISION AMBIGUË'
                      : exp.status || 'Indisponible'}
                </span>
              )}
            </div>
            {exp.judgment?.model_comparison && (
              <div className="font-mono text-[9.5px] text-[var(--pi-text-muted)] mt-1">
                Modèle: <strong className="text-[var(--pi-text-primary)]">{exp.judgment.model_comparison}</strong>
              </div>
            )}
          </PiWell>
        </div>

        {!expertOverlayLoaded && isSealedMatch && onRequestExpertOverlay && (
          <PiInspectButton
            disabled={expertOverlayLoading}
            onClick={() => onRequestExpertOverlay()}
            className="self-start px-3 py-1.5 text-[11px]"
          >
            {expertOverlayLoading ? 'Chargement des revues scellées...' : 'Charger le jugement expert'}
          </PiInspectButton>
        )}

        {!isSealedMatch && cov.status && (
          <div className="text-[11px] text-[var(--pi-text-muted)]">
            {cov.status === 'PENDING_IN_SCOPE'
              ? 'Match en attente dans le périmètre de campagne (non encore examiné par l’expert ; ne constitue pas un rejet).'
              : 'Match hors périmètre de la campagne experte.'}
          </div>
        )}

        {exp.status === 'AMBIGUOUS_COLLISION' && (
          <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-700 dark:text-rose-300 font-mono">
            Collision détectée ({exp.collisionEntries.length} jugements pour la même clé canonique) — aucun écrasement silencieux.
          </div>
        )}

        {exp.status === 'NOT_REVIEWED_IN_SEALED_MATCH' && (
          <div className="text-[11px] text-[var(--pi-text-muted)] italic">
            Revue scellée présente pour ce match, mais cet événement spécifique n&apos;a pas été jugé (NOT_REVIEWED).
          </div>
        )}

        {exp.status === 'MATCHED' && exp.judgment && (
          <div className="flex flex-col gap-1.5">
            {cov.awaitingComposition && (
              <PiWarningBadge className="whitespace-normal">
                Revue scellée non encore composée en tickets A/B/C (SEALED_NOT_COMPOSED).
              </PiWarningBadge>
            )}

            {exp.judgment.major_contradiction_unresolved === true && (
              <PiWarningBadge className="whitespace-normal">
                Contradiction majeure non résolue (major_contradiction_unresolved = true)
              </PiWarningBadge>
            )}

            {exp.judgment.verdict && (
              <p className="text-[var(--pi-text-primary)] leading-relaxed">{exp.judgment.verdict}</p>
            )}

            {exp.judgment.supporting?.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--pi-st-strong-text)' }}>
                  Appuis experts ({exp.judgment.supporting.length})
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
                  {exp.judgment.supporting.map((s, idx) => (
                    <li key={idx}>{s.claim}</li>
                  ))}
                </ul>
              </div>
            )}

            {exp.judgment.counter_signals?.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--pi-st-contra-text)' }}>
                  Contre-signaux experts ({exp.judgment.counter_signals.length})
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-secondary)]">
                  {exp.judgment.counter_signals.map((c, idx) => (
                    <li key={idx}>{c.claim}</li>
                  ))}
                </ul>
              </div>
            )}

            {exp.judgment.limitations?.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--pi-st-frag-text)' }}>
                  Limites expertes ({exp.judgment.limitations.length})
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--pi-text-muted)]">
                  {exp.judgment.limitations.map((l, idx) => (
                    <li key={idx}>{l.claim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {hub.status === 'MATCHED' && hub.entry && (
          <div className="pt-1.5 border-t border-[var(--pi-border-subtle)] font-mono text-[10.5px] text-[var(--pi-text-muted)] flex flex-wrap items-center gap-2">
            <PiLocalProposalBadge>Catalogue B: {hub.entry.expert_confrontation}</PiLocalProposalBadge>
            <span>Admission: <strong className="text-[var(--pi-text-primary)]">{hub.entry.admission}</strong></span>
          </div>
        )}

        {disc.status === 'MATCHED' && disc.entry && (
          <div className="pt-1.5 border-t border-[var(--pi-border-subtle)] font-mono text-[10.5px] text-[var(--pi-text-secondary)] flex flex-wrap items-center gap-2">
            <PiLocalProposalBadge>
              Découverte C: {disc.decision}
              {disc.decision === 'QUALIFIED' ? ' (Abstention — non sélectionnée)' : ''}
            </PiLocalProposalBadge>
          </div>
        )}
      </div>
    </PiDomainCard>
  );
}

/**
 * Niveau 3 — Jugement Agent IA persisté.
 */
export function InspectorPersistedAiSection({ analyticalSource }) {
  if (!analyticalSource?.hasPersistedAiJudgment) return null;
  return (
    <PiDomainCard domain="pi" title="Jugement Agent IA persisté">
      <div className="p-3 text-xs">
        <pre className="whitespace-pre-wrap font-sans text-[var(--pi-text-secondary)]">
          {typeof analyticalSource.aiJudgment === 'string'
            ? analyticalSource.aiJudgment
            : JSON.stringify(analyticalSource.aiJudgment, null, 2)}
        </pre>
      </div>
    </PiDomainCard>
  );
}

/**
 * Niveau 4 — Technique & Audit (identifiants machine, trajectoire, probabilités brutes et traçabilité complète).
 */
export function InspectorTechnicalAccordion({ norm, showTechnical, onToggle }) {
  const prob = formatNativeProbability(norm.probability);

  return (
    <div className="border-t border-[var(--pi-border-subtle)] pt-2">
      <PiTechnicalButton expanded={showTechnical} onClick={onToggle}>
        {showTechnical
          ? 'Masquer les détails techniques & traçabilité épistémique (Niveau 4)'
          : 'Détails techniques, identifiants & traçabilité épistémique (Niveau 4)'}
      </PiTechnicalButton>

      {showTechnical && (
        <PiWell className="mt-2.5 p-3 flex flex-col gap-2.5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[11px] text-[var(--pi-text-muted)] break-all">
            <div><strong className="text-[var(--pi-text-primary)]">prediction_key:</strong> {formatNullableField(norm.predictionKey)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">market:</strong> {formatNullableField(norm.market)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">probability_raw:</strong> {prob.rawText}</div>
            <div><strong className="text-[var(--pi-text-primary)]">probabilistic_stage:</strong> {formatNullableField(norm.probabilisticStage)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">line_origin:</strong> {formatNullableField(norm.lineOrigin)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">parameter_provenance:</strong> {formatNullableField(norm.parameterProvenance)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">attempt_id:</strong> {formatNullableField(norm.postInf.attempt_id)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">bet_id:</strong> {formatNullableField(norm.postInf.bet_id)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">alignment_category:</strong> {formatNullableField(norm.postInf.alignment_category)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">exclusion_rule_source:</strong> {formatNullableField(norm.postInf.exclusion_rule_source)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">market_coverage_status:</strong> {formatNullableField(norm.ops.market_coverage_status)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">league_profile_rule_status:</strong> {formatNullableField(norm.ops.league_profile_rule_status)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">kill_switch_active:</strong> {formatNullableField(norm.ops.kill_switch_active)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">geo_blacklisted:</strong> {formatNullableField(norm.ops.geo_blacklisted)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">live_eligible (RUN):</strong> {formatNullableField(norm.ops.live_eligible ?? norm.liveEligible)}</div>
            <div><strong className="text-[var(--pi-text-primary)]">blocked_by_league_profile:</strong> {formatNullableField(norm.ops.blocked_by_league_profile)}</div>
          </div>

          {norm.stageTrajectory && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1">
                Trajectoire probabiliste (stage_trajectory)
              </div>
              <pre className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] text-[11px] font-mono overflow-x-auto text-[var(--pi-text-secondary)]">
                {JSON.stringify(norm.stageTrajectory, null, 2)}
              </pre>
            </div>
          )}

          {norm.probabilitiesByDirection && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1">
                Probabilités par direction (probabilities_by_direction)
              </div>
              <pre className="p-2 rounded bg-[var(--pi-bg-card)] border border-[var(--pi-border-subtle)] text-[11px] font-mono overflow-x-auto text-[var(--pi-text-secondary)]">
                {JSON.stringify(norm.probabilitiesByDirection, null, 2)}
              </pre>
            </div>
          )}

          {norm.epistemic.observed_facts?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1">
                Faits observés (observed_facts)
              </div>
              <ul className="list-disc pl-4 text-[var(--pi-text-secondary)] space-y-0.5">
                {norm.epistemic.observed_facts.map((fact, idx) => <li key={idx}>{fact}</li>)}
              </ul>
            </div>
          )}

          {norm.epistemic.historical_evidence?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1">
                Preuves historiques (historical_evidence)
              </div>
              <ul className="list-disc pl-4 text-[var(--pi-text-secondary)] space-y-0.5">
                {norm.epistemic.historical_evidence.map((ev, idx) => <li key={idx}>{ev}</li>)}
              </ul>
            </div>
          )}

          {norm.epistemic.mechanistic_inferences?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1">
                Inférences mécanistes (mechanistic_inferences)
              </div>
              <ul className="list-disc pl-4 text-[var(--pi-text-secondary)] space-y-0.5">
                {norm.epistemic.mechanistic_inferences.map((inf, idx) => <li key={idx}>{inf}</li>)}
              </ul>
            </div>
          )}

          {norm.supportProfile?.disclaimer && (
            <div className="text-[11px] text-[var(--pi-text-muted)] pt-1 border-t border-[var(--pi-border-subtle)]">
              <strong className="text-[var(--pi-text-secondary)]">Avertissement :</strong> {norm.supportProfile.disclaimer}
            </div>
          )}
        </PiWell>
      )}
    </div>
  );
}

export function buildNormalizedPrediction(item) {
  return normalizeInspectorItem(item);
}