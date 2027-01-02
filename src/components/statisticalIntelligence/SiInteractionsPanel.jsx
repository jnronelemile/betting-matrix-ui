import React from 'react';
import { ChevronRight } from 'lucide-react';
import { getNativeMechanismMeta } from '../../utils/statisticalIntelligencePresentation';

function InteractionCard({ row, homeTeamName, awayTeamName }) {
  const meta = getNativeMechanismMeta(row.mechanismId, row.mechanicalRole);
  const structured = row.structured || {};
  const mechRows = Array.isArray(structured.mechanismIndicators) ? structured.mechanismIndicators : [];
  const ctxRows = Array.isArray(structured.statContextIndicators) ? structured.statContextIndicators : [];
  const role = structured.roleSummary || {};
  const perFeature = role.perFeatureRoles || null;

  const renderMetricRow = (ind, idx) => {
    const isGlobal = ind.globalText !== null && ind.globalText !== undefined;
    return (
      <tr key={`${ind.label}_${idx}`}>
        <td className="si-inter-metric-label">
          <span>{ind.label}</span>
          {ind.note && <span className="si-inter-metric-note">{ind.note}</span>}
        </td>
        {isGlobal ? (
          <td colSpan={2} className="text-center font-mono tabular-nums font-semibold text-[var(--pi-text-primary)]">
            {ind.globalText}
            {ind.unit ? <span className="text-[9px] font-normal text-[var(--pi-text-muted)] ml-1">{ind.unit}</span> : null}
          </td>
        ) : (
          <>
            <td className="text-right font-mono tabular-nums text-[var(--pi-text-primary)]">
              {ind.homeText}
            </td>
            <td className="text-right font-mono tabular-nums text-[var(--pi-text-primary)]">
              {ind.awayText}
            </td>
          </>
        )}
      </tr>
    );
  };

  return (
    <article className="si-inter-card" data-interaction-card={row.mechanismId}>
      {/* NIVEAU 1 — Titre fonctionnel, marchés confrontés & rôle moteur réel */}
      <header className="si-inter-card-header">
        <div className="min-w-0 flex-1">
          <h4 className="si-inter-card-title">{meta.label}</h4>
          <div className="flex flex-wrap items-center gap-1 mt-0.5">
            {(row.targets || []).map(t => (
              <span key={t} className="si-badge si-badge-historical">{t}</span>
            ))}
          </div>
        </div>
        <span className={`si-badge ${role.badgeClass || 'si-badge-derivation'} shrink-0`} title={role.contributionDetail}>
          {role.contributionShort || 'Descriptif'}
        </span>
      </header>

      {/* NIVEAU 2 — Tableau comparatif HOME / AWAY structuré */}
      <div className="si-inter-table-wrap">
        <table className="si-inter-table">
          <thead>
            <tr>
              <th>Indicateur</th>
              <th className="text-right" style={{ color: 'var(--si-team-home)' }}>
                HOME ({homeTeamName})
              </th>
              <th className="text-right" style={{ color: 'var(--si-team-away)' }}>
                AWAY ({awayTeamName})
              </th>
            </tr>
          </thead>
          <tbody>
            {mechRows.length > 0 && (
              <tr className="si-inter-subhead">
                <td colSpan={3}>Indicateurs du mécanisme</td>
              </tr>
            )}
            {mechRows.map(renderMetricRow)}

            {ctxRows.length > 0 && (
              <tr className="si-inter-subhead">
                <td colSpan={3}>Structures statistiques confrontées</td>
              </tr>
            )}
            {ctxRows.map(renderMetricRow)}
          </tbody>
        </table>
      </div>

      {/* Ventilation explicite par feature pour les mécanismes mixtes */}
      {perFeature && (
        <div className="si-inter-per-feature" data-testid="si-inter-per-feature">
          {perFeature.h2hActive.length > 0 && (
            <div>
              <span className="font-bold text-[var(--pi-text-primary)]">H2H actifs :</span>{' '}
              <span className="font-mono">{perFeature.h2hActive.join(', ')}</span>
            </div>
          )}
          {perFeature.teamGoalsAlphaActive.length > 0 && (
            <div>
              <span className="font-bold text-[var(--pi-text-primary)]">Team Goals Alpha actifs :</span>{' '}
              <span className="font-mono">{perFeature.teamGoalsAlphaActive.join(', ')}</span>
            </div>
          )}
          {perFeature.unusedLatent.length > 0 && (
            <div className="text-[var(--pi-text-muted)]">
              <span className="font-bold">Latentes inutilisées V9 :</span>{' '}
              <span className="font-mono">{perFeature.unusedLatent.join(', ')}</span>
            </div>
          )}
        </div>
      )}

      {/* Rôle réel dans le moteur (langage clair, sans code technique brut) */}
      <div className="si-inter-role-line">
        <strong>Rôle moteur :</strong>{' '}
        {role.presenceLabel} · {role.applicabilityLabel} · {role.usageLabel} —{' '}
        <span>{role.contributionDetail}</span>
      </div>

      {/* NIVEAU 3 — Détails techniques repliables */}
      <details className="si-details-disclosure">
        <summary className="si-details-summary">
          <ChevronRight size={11} className="si-details-chevron" />
          <span>Détails techniques</span>
          <span className="font-mono text-[9px] text-[var(--pi-text-dim)] truncate">{row.mechanismId}</span>
        </summary>
        <div className="si-details-content font-mono text-[9.5px] space-y-1">
          <div><span className="text-[var(--pi-text-dim)]">mechanism_id :</span> {row.mechanismId}</div>
          <div><span className="text-[var(--pi-text-dim)]">mechanical_role_in_v9 :</span> {row.mechanicalRole}</div>
          <div><span className="text-[var(--pi-text-dim)]">contribution_status :</span> {row.epistemic?.numericContributionStatus}</div>
          {row.neutralizations?.length > 0 && (
            <div><span className="text-[var(--pi-text-dim)]">neutralizations :</span> {row.neutralizations.join(', ')}</div>
          )}
          {row.dependencies?.length > 0 && (
            <div><span className="text-[var(--pi-text-dim)]">dependencies :</span> {row.dependencies.join(', ')}</div>
          )}
          {row.statisticalUtilityHypothesis && (
            <div className="font-sans text-[9.5px] text-[var(--pi-text-secondary)]">
              <span className="font-mono text-[var(--pi-text-dim)]">Hypothèse source :</span> {row.statisticalUtilityHypothesis}
            </div>
          )}
        </div>
      </details>
    </article>
  );
}

export function SiInteractionsPanel({
  interactions,
  homeTeamName = 'HOME',
  awayTeamName = 'AWAY'
}) {
  const blocks = Array.isArray(interactions?.thematicBlocks) ? interactions.thematicBlocks : [];
  const clusters = Array.isArray(interactions?.dependencyClusters) ? interactions.dependencyClusters : [];

  return (
    <div className="si-interactions-root flex flex-col gap-3" data-testid="si-ev-panel-interactions">
      {/* 4 blocs thématiques (14 confrontations au total) — présentation unique compacte */}
      {blocks.map(block => (
        <section
          key={block.id}
          className="si-inter-block"
          data-testid={`si-inter-block-${block.id}`}
        >
          <header className="si-inter-block-header">
            <span className="si-inter-block-code">{block.code}</span>
            <h3 className="si-inter-block-title">{block.title}</h3>
            <span className="ml-auto font-mono text-[9.5px] text-[var(--pi-text-muted)]">
              {block.rows.length} mécanisme{block.rows.length > 1 ? 's' : ''}
            </span>
          </header>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
            {block.rows.map(row => (
              <InteractionCard
                key={row.mechanismId}
                row={row}
                homeTeamName={homeTeamName}
                awayTeamName={awayTeamName}
              />
            ))}
          </div>
        </section>
      ))}

      {/* Section basse repliée par défaut — Dépendances Informationnelles & Primitives Partagées */}
      <details className="si-section-disclosure" data-testid="si-inter-dependencies-disclosure">
        <summary className="si-section-disclosure-summary">
          <ChevronRight size={13} className="si-details-chevron shrink-0" />
          <span className="font-bold text-[11px] text-[var(--pi-text-primary)]">
            Dépendances informationnelles &amp; primitives partagées
          </span>
          <span className="ml-auto font-mono text-[9.5px] text-[var(--pi-text-muted)]">
            {clusters.length} clusters · anti double-comptage
          </span>
        </summary>
        <div className="si-section-disclosure-body space-y-2">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {clusters.map(cluster => (
              <div
                key={cluster.id}
                className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2 flex flex-col gap-1 si-coupled-domain-band"
              >
                <div className="font-bold text-[11px] text-[var(--pi-text-primary)]">{cluster.label}</div>
                <div className="flex flex-wrap gap-1">
                  {cluster.sharedPrimitives.map(sp => (
                    <span key={sp} className="si-badge si-badge-native">{sp}</span>
                  ))}
                </div>
                <p className="text-[10px] text-[var(--pi-text-secondary)] leading-snug">{cluster.epistemicRule}</p>
              </div>
            ))}
          </div>
          {interactions?.dependencyClustersGuard && (
            <div className="text-[10px] font-mono text-[var(--pi-text-muted)]">
              {interactions.dependencyClustersGuard}
            </div>
          )}
        </div>
      </details>

      {interactions?.epistemicGuard && (
        <div className="text-[10px] font-mono text-[var(--pi-text-muted)] px-1">
          {interactions.epistemicGuard}
        </div>
      )}
    </div>
  );
}
