import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  ShieldCheck,
  Ticket
} from 'lucide-react';
import {
  formatLightUtcTimestamp,
  formatScalar,
  formatShortHash,
  getLightLaneMeta,
  getLightProductMeta,
  getPopulationMeta,
  parseLightRunTitle
} from '../../utils/piLightPresentation';
import { getLeagueDisplayName, LeagueLogo } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiLocalProposalBadge,
  PiOperationalBadge,
  PiPrimaryButton,
  PiSecondaryButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';
import {
  LightLazyDisclosure,
  LightMetricTile,
  LightStackedBar,
  LightStructuredFields
} from './PiLightShared';

export function PiLightSummaryView({
  index,
  summary,
  coverage,
  p0Fallback,
  leagueCoverageRows = [],
  stickyDockTop = '42px',
  onReference,
  onNavigateTab,
  onOpenLeague
}) {
  const [showProvenanceN4, setShowProvenanceN4] = useState(false);

  const runMeta = useMemo(() => parseLightRunTitle(index?.run_id), [index?.run_id]);
  const p1Counts = coverage?.p1_coverage?.counts || {};
  const confCounts = coverage?.confrontation_coverage?.counts || {};
  const popCounts = coverage?.counts || {};
  const ticketMemberships = summary?.counts?.ticket_memberships || index?.counts?.ticket_memberships || {};
  const manifest = summary?.p3_manifest || {};
  const binding = summary?.post_inference_binding || {};

  const reviewedCount = Number(p1Counts.REVIEWED || 0);
  const abstainedCount = Number(p1Counts.ABSTAINED || 0);
  const notReviewedCount = Number(p1Counts.NOT_REVIEWED || 0);
  const totalP1 = reviewedCount + abstainedCount + notReviewedCount;

  const { nativePops, analyticalPops } = useMemo(() => {
    const native = [];
    const analytical = [];
    for (const [code, count] of Object.entries(popCounts)) {
      const meta = getPopulationMeta(code);
      const entry = { code, count: Number(count || 0), ...meta };
      if (meta.group === 'native') native.push(entry);
      else analytical.push(entry);
    }
    return { nativePops: native, analyticalPops: analytical };
  }, [popCounts]);

  const receiptEntries = useMemo(
    () => Object.entries(manifest.receipt_times || {}),
    [manifest.receipt_times]
  );

  const scrollToSection = id => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* Barre d'accès rapide sticky (harmonisée avec les 5 autres onglets PI Light) */}
      <nav
        aria-label="Sections du résumé"
        style={{ top: stickyDockTop }}
        className="md:sticky z-[25] pi-dock-surface px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'pi-light-summary-scope', label: 'Périmètre' },
            { id: 'pi-light-summary-populations', label: 'Populations' },
            ...(leagueCoverageRows.length > 0 ? [{ id: 'pi-light-summary-leagues', label: 'Ligues' }] : []),
            { id: 'pi-light-summary-provenance', label: 'Provenance' }
          ].map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="pi-filter-chip px-2 py-1 text-[11px]"
            >
              {item.label}
            </button>
          ))}
        </div>
        <PiPrimaryButton onClick={() => onNavigateTab('Ligues')} className="px-2.5 py-1 text-[11px] shrink-0">
          <span>Explorer les ligues</span>
          <ArrowRight size={12} />
        </PiPrimaryButton>
      </nav>

      {p0Fallback && (
        <div
          role="status"
          className="rounded-lg border px-3.5 py-2.5 flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--pi-warn-bg)',
            borderColor: 'var(--pi-warn-bd)',
            color: 'var(--pi-warn-text)'
          }}
        >
          <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <div className="font-bold">Repli P0 scellé actif (P1 absent)</div>
            <p className="text-[11px] leading-relaxed">
              <code>source_publications.p1_publication_id</code> vaut <code>null</code>. Les préqualifications
              déterministes Python P0 sont restituées sans disposition IA P1.
            </p>
          </div>
        </div>
      )}

      {/* Hero analytique 2 colonnes (modèle PredictionSummaryView) */}
      <div id="pi-light-summary-scope" className="scroll-mt-28 grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* Colonne gauche : RUN, périmètre & couverture */}
        <div className="xl:col-span-7 flex">
          <PiDomainCard
            domain="pi"
            title="Périmètre du RUN & Couverture analytique"
            headerRight={
              <PiPrimaryButton onClick={() => onNavigateTab('Ligues')} className="px-2.5 py-1 text-[11px]">
                <span>Explorer les ligues</span>
                <ArrowRight size={12} />
              </PiPrimaryButton>
            }
            className="w-full flex flex-col"
          >
            <div className="p-3.5 flex-1 flex flex-col gap-3.5">
              {/* Identification lisible du RUN */}
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--pi-border-subtle)]">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[var(--pi-text-primary)]">{runMeta.title}</div>
                  {runMeta.subtitle && (
                    <div className="font-mono text-[10.5px] text-[var(--pi-text-muted)] mt-0.5">
                      Horodatage RUN : {runMeta.subtitle} · Scope :{' '}
                      <strong className="text-[var(--pi-text-secondary)]">
                        {summary?.scope?.scope_type || manifest?.scope?.scope_type || '—'}
                      </strong>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <PiAnalyticalBadge
                    tone="insufficient"
                    title={summary?.classification || 'ANALYTICAL_DECISION_SUPPORT_ONLY'}
                  >
                    Support analytique (non décisionnel)
                  </PiAnalyticalBadge>
                  <PiOperationalBadge
                    tone="none"
                    title={`decision_authority: ${summary?.decision_authority || 'NONE'}`}
                  >
                    Autorité : {summary?.decision_authority || 'NONE'}
                  </PiOperationalBadge>
                </div>
              </div>

              {/* 4 KPI clés du RUN */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <LightMetricTile
                  label="Matchs du RUN"
                  value={summary?.counts?.run_matches}
                  note={`${formatScalar(summary?.counts?.in_campaign_scope)} en périmètre P3`}
                />
                <LightMetricTile
                  label="Événements P3"
                  value={summary?.counts?.event_count}
                  note={`${leagueCoverageRows.length} ligues publiées`}
                />
                <LightMetricTile
                  label="Jugements P1"
                  value={reviewedCount}
                  note={`${abstainedCount.toLocaleString('fr-FR')} abstention(s)`}
                  accentClass="text-[var(--pi-st-strong-text)]"
                  onClick={() => onNavigateTab('Jugements')}
                />
                <LightMetricTile
                  label="Non examinés"
                  value={notReviewedCount}
                  note="Omission ≠ rejet"
                  accentClass="text-[var(--pi-text-secondary)]"
                />
              </div>

              {/* Barre de répartition P1 + Confrontation */}
              <div className="flex flex-col gap-3 pt-1">
                <LightStackedBar
                  label="Couverture revue indépendante IA (P1)"
                  total={totalP1}
                  segments={[
                    { key: 'REVIEWED', label: 'Examinés (REVIEWED)', value: reviewedCount, color: 'var(--pi-st-strong-text)' },
                    { key: 'ABSTAINED', label: 'Abstentions (ABSTAINED)', value: abstainedCount, color: 'var(--pi-st-frag-text)' },
                    { key: 'NOT_REVIEWED', label: 'Non examinés (NOT_REVIEWED)', value: notReviewedCount, color: 'var(--pi-border-strong)' }
                  ]}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--pi-border-subtle)] text-[11px]">
                  <div className="flex flex-wrap items-center gap-3 text-[var(--pi-text-secondary)]">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Confrontation P1 ↔ P0 :
                    </span>
                    <span className="font-mono tabular-nums">
                      <strong className="text-[var(--pi-dom-expert)]">{Number(confCounts.REVIEWED || 0).toLocaleString('fr-FR')}</strong> revues
                    </span>
                    <span className="font-mono tabular-nums">
                      <strong>{Number(confCounts.ABSTAINED || 0).toLocaleString('fr-FR')}</strong> abst.
                    </span>
                    <span className="font-mono tabular-nums">
                      <strong>{Number(confCounts.NOT_REVIEWED || 0).toLocaleString('fr-FR')}</strong> non revues
                    </span>
                  </div>
                  <PiSecondaryButton onClick={() => onNavigateTab('Jugements')} className="px-2 py-1 text-[11px]">
                    Ouvrir Jugements <ArrowRight size={11} />
                  </PiSecondaryButton>
                </div>

                <p className="text-[10.5px] text-[var(--pi-text-muted)] italic">
                  La couverture analytique mesure l&apos;étendue d&apos;examen du moteur et ne constitue en aucun cas un indicateur de performance prédictive.
                </p>
              </div>
            </div>
          </PiDomainCard>
        </div>

        {/* Colonne droite : Tickets, voies A/B/C & profil analytique */}
        <div className="xl:col-span-5 flex">
          <PiDomainCard
            domain="tickets"
            title="Tickets uniques, Voies A/B/C & Profil P3"
            headerRight={
              <PiSecondaryButton onClick={() => onNavigateTab('Tickets')} className="px-2 py-1 text-[11px]">
                <Ticket size={11} /> Voir Tickets
              </PiSecondaryButton>
            }
            className="w-full flex flex-col"
          >
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
              <div className="grid grid-cols-2 gap-2">
                <LightMetricTile
                  label="Tickets uniques"
                  value={summary?.counts?.unique_tickets}
                  note="Identité unique multi-voies"
                  onClick={() => onNavigateTab('Tickets')}
                />
                <LightMetricTile
                  label="Voie C (Découverte)"
                  value={manifest.c_enabled ? 'Activée' : 'Désactivée'}
                  note={`${Number(ticketMemberships.c || 0).toLocaleString('fr-FR')} appartenances C`}
                  accentClass={manifest.c_enabled ? 'text-[var(--pi-prop-text)]' : 'text-[var(--pi-text-muted)]'}
                  onClick={() => onNavigateTab('Découvertes')}
                />
              </div>

              {/* Appartenances par voie (explicitement non sommées) */}
              <PiWell className="p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Appartenances par voie (non additives)
                  </span>
                  <span className="text-[10px] text-[var(--pi-text-dim)]">Un ticket peut appartenir à A+B+C</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['a', 'b', 'c'].map(code => {
                    const laneMeta = getLightLaneMeta(code);
                    const count = Number(ticketMemberships[code] || 0);
                    return (
                      <div
                        key={code}
                        className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] px-2.5 py-1.5"
                      >
                        <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)]">
                          {laneMeta.shortLabel}
                        </div>
                        <div className="font-mono tabular-nums text-base font-extrabold text-[var(--pi-text-primary)]">
                          {count.toLocaleString('fr-FR')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </PiWell>

              {/* Profil analytique, produits & policy */}
              <div className="flex flex-col gap-2 pt-2 border-t border-[var(--pi-border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Profil analytique
                  </span>
                  <span className="font-mono text-[10.5px] font-semibold text-[var(--pi-text-primary)] break-all">
                    {manifest.analytical_profile || '—'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Statut de politique
                  </span>
                  <PiWarningBadge title={manifest.analytical_policy_status || ''}>
                    {manifest.analytical_policy_status === 'EXPERIMENTAL_NOT_QUALIFIED'
                      ? 'Politique expérimentale non qualifiée'
                      : manifest.analytical_policy_status || '—'}
                  </PiWarningBadge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Produits P3
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(manifest.products || []).map(prod => {
                      const pm = getLightProductMeta(prod);
                      return (
                        <PiLocalProposalBadge key={prod} title={pm.label}>
                          {pm.shortLabel}
                        </PiLocalProposalBadge>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  <PiSecondaryButton onClick={() => onNavigateTab('Portefeuille')} className="px-2 py-1 text-[11px]">
                    Portefeuille <ArrowRight size={11} />
                  </PiSecondaryButton>
                  <PiSecondaryButton onClick={() => onNavigateTab('Découvertes')} className="px-2 py-1 text-[11px]">
                    Découvertes <ArrowRight size={11} />
                  </PiSecondaryButton>
                </div>
              </div>
            </div>
          </PiDomainCard>
        </div>
      </div>

      {/* Populations publiées */}
      <div id="pi-light-summary-populations" className="scroll-mt-28">
      <PiDomainCard
        domain="det"
        title="Populations publiées"
        headerRight={
          <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)]">
            Descriptif non exclusif · {Object.keys(popCounts).length} catégories
          </span>
        }
      >
        <div className="p-3.5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Flux Natif / HUB */}
          <div className="flex flex-col gap-2">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)] flex items-center gap-1.5">
              <ShieldCheck size={12} className="text-[var(--pi-dom-det)]" />
              <span>Alignement flux natif (HUB)</span>
            </div>
            <div className="divide-y divide-[var(--pi-border-subtle)] rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]">
              {nativePops.map(item => (
                <div key={item.code} className="px-3 py-2 flex items-center justify-between gap-2" title={item.code}>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--pi-text-primary)]">{item.label}</div>
                    {item.note && (
                      <div className="text-[10.5px] text-[var(--pi-text-muted)] truncate">{item.note}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PiAnalyticalBadge tone={item.tone}>
                      {item.count.toLocaleString('fr-FR')}
                    </PiAnalyticalBadge>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Populations Analytiques & Découverte */}
          <div className="flex flex-col gap-2">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)] flex items-center gap-1.5">
              <Layers size={12} className="text-[var(--pi-dom-pi)]" />
              <span>Populations analytiques &amp; découverte</span>
            </div>
            <div className="divide-y divide-[var(--pi-border-subtle)] rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)]">
              {analyticalPops.map(item => (
                <div key={item.code} className="px-3 py-2 flex items-center justify-between gap-2" title={item.code}>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--pi-text-primary)]">{item.label}</div>
                    {item.note && (
                      <div className="text-[10.5px] text-[var(--pi-text-muted)] truncate">{item.note}</div>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-sm font-extrabold text-[var(--pi-text-primary)] shrink-0">
                    {item.count.toLocaleString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </PiDomainCard>
      </div>

      {/* Couverture par ligue */}
      {leagueCoverageRows.length > 0 && (
        <div id="pi-light-summary-leagues" className="scroll-mt-28">
        <PiDomainCard
          domain="fi"
          title={`Couverture analytique par ligue (${leagueCoverageRows.length} ligues)`}
          headerRight={
            <span className="text-[10.5px] text-[var(--pi-text-muted)]">
              Synthèse par ligue · ouverture sélective à la demande
            </span>
          }
        >
          <div className="p-3 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="pi-table-head">
                <tr>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider">Ligue</th>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-right">Événements</th>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-right">Examinés P1</th>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-right">Abst.</th>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-right">Non exam.</th>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider w-44">Répartition P1</th>
                  <th className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pi-border-subtle)]">
                {leagueCoverageRows.map(row => {
                  const denom = Math.max(1, row.total);
                  const revPct = (row.reviewed / denom) * 100;
                  const absPct = (row.abstained / denom) * 100;
                  return (
                    <tr key={row.path} className="pi-table-row">
                      <td className="px-2.5 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <LeagueLogo league={row.league} size="xs" className="shrink-0" />
                          <span className="font-semibold text-[var(--pi-text-primary)] truncate">
                            {getLeagueDisplayName(row.league)}
                          </span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)]">
                        {row.total.toLocaleString('fr-FR')}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[var(--pi-st-strong-text)] font-bold">
                        {row.reviewed.toLocaleString('fr-FR')}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[var(--pi-st-frag-text)]">
                        {row.abstained.toLocaleString('fr-FR')}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[var(--pi-text-muted)]">
                        {row.notReviewed.toLocaleString('fr-FR')}
                      </td>
                      <td className="px-2.5 py-2">
                        <div
                          className="pi-coverage-bar h-2 w-full flex"
                          title={`Examinés ${revPct.toFixed(1)}% · Abstentions ${absPct.toFixed(1)}%`}
                        >
                          <div style={{ width: `${revPct}%`, backgroundColor: 'var(--pi-st-strong-text)' }} />
                          <div style={{ width: `${absPct}%`, backgroundColor: 'var(--pi-st-frag-text)' }} />
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <PiSecondaryButton
                          onClick={() => onOpenLeague(row.path)}
                          className="px-2 py-0.5 text-[11px]"
                        >
                          Ouvrir
                        </PiSecondaryButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </PiDomainCard>
        </div>
      )}

      {/* Provenance, Cutoffs scellés & Liaison Post-Inférence */}
      <div id="pi-light-summary-provenance" className="scroll-mt-28">
      <PiDomainCard
        domain="audit"
        title="Provenance, Liaison Post-Inférence & Temps scellés"
        headerRight={
          <PiTechnicalButton
            expanded={showProvenanceN4}
            onClick={() => setShowProvenanceN4(prev => !prev)}
          >
            Détails techniques &amp; SHA-256 (N4)
          </PiTechnicalButton>
        }
      >
        <div className="p-3.5 flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
            <PiWell className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] flex items-center gap-1">
                <Clock size={11} /> Cutoff qualification
              </div>
              <div className="font-mono text-xs font-bold text-[var(--pi-text-primary)] mt-0.5">
                {formatLightUtcTimestamp(manifest.qualification_cutoff_utc)}
              </div>
              <div className="text-[10px] text-[var(--pi-text-dim)] mt-0.5">
                Fuseau : {manifest.timezone || 'UTC'}
              </div>
            </PiWell>

            <PiWell className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] flex items-center gap-1">
                <Clock size={11} /> Cutoff composition P3
              </div>
              <div className="font-mono text-xs font-bold text-[var(--pi-text-primary)] mt-0.5">
                {formatLightUtcTimestamp(manifest.composition_cutoff_utc)}
              </div>
              <div className="text-[10px] text-[var(--pi-text-dim)] mt-0.5">
                Publication : {manifest.publication || '—'}
              </div>
            </PiWell>

            <PiWell className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Liaison Post-Inférence
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <PiOperationalBadge tone={binding.status === 'VERIFIED' ? 'retain' : 'none'}>
                  {binding.status || '—'}
                </PiOperationalBadge>
                <span className="font-mono text-[11px] text-[var(--pi-text-secondary)]">
                  Pool {binding.validated_pool_count ?? '—'} → {binding.choix_finaux_count ?? '—'} finaux
                </span>
              </div>
              <div className="text-[10px] font-mono text-[var(--pi-text-dim)] mt-0.5">
                Risk : {formatLightUtcTimestamp(binding.risk_generated_at_utc)}
              </div>
            </PiWell>

            <PiWell className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                Réceptions P1 scellées
              </div>
              <div className="font-mono text-xs font-bold text-[var(--pi-text-primary)] mt-0.5">
                {receiptEntries.length} lot(s) reçu(s)
              </div>
              <div className="text-[10px] font-mono text-[var(--pi-text-dim)] mt-0.5 truncate" title={index?.source_publications?.p1_publication_id || 'null'}>
                P1 : {index?.source_publications?.p1_publication_id ? formatShortHash(index.source_publications.p1_publication_id, 14) : 'null (repli P0)'}
              </div>
            </PiWell>
          </div>

          {showProvenanceN4 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-[var(--pi-border-subtle)]">
              <PiWell className="p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)] mb-2">
                  Identifiants &amp; empreintes scellées
                </div>
                <LightStructuredFields
                  value={{
                    run_id: index?.run_id,
                    consolidation_id: index?.consolidation_id,
                    attempt_id: index?.attempt_id,
                    matrix_sha256: index?.matrix_sha256,
                    p0_analysis_id: index?.p0_analysis_id,
                    p1_publication_id: index?.source_publications?.p1_publication_id ?? null,
                    p2_catalogue_id: index?.source_publications?.p2_catalogue_id ?? null,
                    p3_generation_id: index?.p3_generation_id,
                    receipt_times: manifest.receipt_times
                  }}
                  onReference={onReference}
                />
              </PiWell>
              <PiWell className="p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)] mb-2">
                  Post-Inférence &amp; Coverage brut
                </div>
                <LightLazyDisclosure title="post_inference_binding">
                  <LightStructuredFields value={binding} onReference={onReference} />
                </LightLazyDisclosure>
                <div className="mt-2">
                  <LightLazyDisclosure title="coverage.json complet">
                    <LightStructuredFields value={coverage} onReference={onReference} />
                  </LightLazyDisclosure>
                </div>
              </PiWell>
            </div>
          )}
        </div>
      </PiDomainCard>
      </div>
    </div>
  );
}
