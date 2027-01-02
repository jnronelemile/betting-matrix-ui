import React, { useMemo, useState } from 'react';
import { ChevronRight, RotateCcw, ShieldCheck } from 'lucide-react';
import { NATIVE_V9_SUPER_SIGNAL_META } from '../../utils/sieSignals';
import {
  formatEmpiricalRank,
  formatSignalGateMechanismLabel,
  formatSignalGateReason,
  getSignalGateGraduationMeta
} from '../../utils/statisticalIntelligencePresentation';
import { PiDomainCard } from '../predictionIntelligence/piPrimitives';
import { SiSuperSignalCard } from './SiSuperSignalCard';

const STATUS_OPTIONS = [
  { id: 'ALL', label: 'Tous' },
  { id: 'ACTIVE', label: 'Actifs' },
  { id: 'L1', label: 'Structures L1' },
  { id: 'NEAR_MISS', label: 'Near Miss' }
];

const ORIGIN_OPTIONS = [
  { id: 'ALL', label: 'Toutes origines' },
  { id: 'LEGACY_ENRICHED', label: 'Historiques V9' },
  { id: 'STATISTICAL_CANDIDATE', label: 'Monofamilles SIE' },
  { id: 'CROSS_FAMILY_CANDIDATE', label: 'Interfamilles SIE' }
];

const FAMILY_OPTIONS = [
  { id: 'ALL', label: 'Toutes familles' },
  { id: 'GOALS', label: 'Goals' },
  { id: 'SHOTS', label: 'Shots' },
  { id: 'SOT', label: 'SOT' },
  { id: 'CORNERS', label: 'Corners' },
  { id: 'THROWS', label: 'Throws' }
];

const SCOPE_OPTIONS = [
  { id: 'ALL', label: 'Toutes portées' },
  { id: 'HOME', label: 'HOME' },
  { id: 'AWAY', label: 'AWAY' },
  { id: 'GLOBAL', label: 'GLOBAL' }
];

function signalSortWeight(sig) {
  if (sig.graduationLevel === 'L3_QUALIFIED_SUPER_SIGNAL') return 0;
  if (sig.active && sig.origin === 'LEGACY_ENRICHED') return 1;
  if (sig.active && sig.origin === 'CROSS_FAMILY_CANDIDATE') return 2;
  if (sig.active) return 3;
  if (sig.isNearMiss) return 4;
  return 5;
}

export function SiSuperSignalsPanel({
  signalInspector,
  homeTeamName = 'HOME',
  awayTeamName = 'AWAY'
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [familyFilter, setFamilyFilter] = useState('ALL');
  const [scopeFilter, setScopeFilter] = useState('ALL');

  const signals = Array.isArray(signalInspector?.signals) ? signalInspector.signals : [];
  const breakdown = signalInspector?.summaryBreakdown || {
    activeTotal: 0,
    activeLegacy: 0,
    activeSingleL2: 0,
    activeCrossL2: 0,
    activeL3: 0,
    nonActiveL1: 0,
    nearMiss: 0,
    nonActiveOther: 0,
    evaluatedScopesTotal: 0,
    l0Scopes: 0,
    insufficientScopes: 0,
    unavailableScopes: 0
  };
  const scopeMatrix = Array.isArray(signalInspector?.scopeCoverageMatrix) ? signalInspector.scopeCoverageMatrix : [];
  const nativeParity = signalInspector?.nativeParity || {};
  const continuity = signalInspector?.continuity || null;

  const activeParityCount = Object.values(nativeParity).filter(Boolean).length;
  const totalParityCount = Object.keys(nativeParity).length;

  const hasActiveFilter =
    statusFilter !== 'ALL' ||
    originFilter !== 'ALL' ||
    familyFilter !== 'ALL' ||
    scopeFilter !== 'ALL';

  const resetFilters = () => {
    setStatusFilter('ALL');
    setOriginFilter('ALL');
    setFamilyFilter('ALL');
    setScopeFilter('ALL');
  };

  const filteredSignals = useMemo(() => {
    return signals
      .filter(s => {
        if (statusFilter === 'ACTIVE' && !s.active) return false;
        if (statusFilter === 'L3' && s.graduationLevel !== 'L3_QUALIFIED_SUPER_SIGNAL') return false;
        if (statusFilter === 'L1' && (s.active || s.isNearMiss || s.graduationLevel !== 'L1_REMARKABLE_STRUCTURE')) return false;
        if (statusFilter === 'NEAR_MISS' && !s.isNearMiss) return false;
        if (originFilter !== 'ALL' && s.origin !== originFilter) return false;
        if (familyFilter !== 'ALL' && !(Array.isArray(s.families) && s.families.includes(familyFilter))) return false;
        if (scopeFilter !== 'ALL' && s.orientation?.scope !== scopeFilter) return false;
        return true;
      })
      .sort((a, b) => signalSortWeight(a) - signalSortWeight(b));
  }, [signals, statusFilter, originFilter, familyFilter, scopeFilter]);

  const activeSignals = useMemo(() => filteredSignals.filter(s => s.active), [filteredSignals]);
  const nonActiveSignals = useMemo(() => filteredSignals.filter(s => !s.active), [filteredSignals]);

  const statusOptions = useMemo(() => {
    if (breakdown.activeL3 > 0) {
      return [...STATUS_OPTIONS.slice(0, 2), { id: 'L3', label: 'Qualifiés L3' }, ...STATUS_OPTIONS.slice(2)];
    }
    return STATUS_OPTIONS;
  }, [breakdown.activeL3]);

  return (
    <div className="si-signals-root flex flex-col gap-2.5" data-testid="si-ev-panel-signal-inspector">
      {/* 1. Synthèse en lecture seule — séparation stricte Actifs / Non déclenchés / 12 Scopes évalués */}
      <div className="si-sig-summary-grid" data-testid="si-signals-summary">
        <div className="si-sig-summary-group is-active">
          <div className="si-sig-summary-heading">Signaux actifs (cartes émises)</div>
          <div className="si-sig-summary-items">
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.activeTotal}</span>
              <span className="si-sig-stat-lbl">Actifs</span>
            </div>
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.activeLegacy}</span>
              <span className="si-sig-stat-lbl">V9 enrichis</span>
            </div>
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.activeSingleL2}</span>
              <span className="si-sig-stat-lbl">Mono L2</span>
            </div>
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.activeCrossL2}</span>
              <span className="si-sig-stat-lbl">Inter L2</span>
            </div>
            <div className="si-sig-stat" data-testid="si-dynamic-l3-count">
              <span className="si-sig-stat-val">{breakdown.activeL3}</span>
              <span className="si-sig-stat-lbl">Qualifiés L3</span>
            </div>
          </div>
        </div>

        <div className="si-sig-summary-group is-non-active">
          <div className="si-sig-summary-heading">Non déclenchés (cartes émises)</div>
          <div className="si-sig-summary-items">
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.nonActiveL1}</span>
              <span className="si-sig-stat-lbl">Structures L1</span>
            </div>
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.nearMiss}</span>
              <span className="si-sig-stat-lbl">Near Miss</span>
            </div>
            {breakdown.nonActiveOther > 0 && (
              <div className="si-sig-stat">
                <span className="si-sig-stat-val">{breakdown.nonActiveOther}</span>
                <span className="si-sig-stat-lbl">Autres</span>
              </div>
            )}
          </div>
        </div>

        <div className="si-sig-summary-group is-scopes">
          <div className="si-sig-summary-heading">Couverture 12 scopes (distincte)</div>
          <div className="si-sig-summary-items">
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.l0Scopes}</span>
              <span className="si-sig-stat-lbl">Ordinaires L0</span>
            </div>
            <div className="si-sig-stat">
              <span className="si-sig-stat-val">{breakdown.insufficientScopes}</span>
              <span className="si-sig-stat-lbl">Insuffisants</span>
            </div>
            {breakdown.unavailableScopes > 0 && (
              <div className="si-sig-stat">
                <span className="si-sig-stat-val">{breakdown.unavailableScopes}</span>
                <span className="si-sig-stat-lbl">Non évalués</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Filtres internes compacts (surface unique de filtrage, sans redondance) */}
      <div className="si-sig-filters-bar" data-testid="si-signals-filters">
        <div className="si-sig-filter-group">
          <label className="si-sig-filter-label" htmlFor="si-sig-f-status">Statut</label>
          <select
            id="si-sig-f-status"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="si-filter-select"
            data-active={statusFilter !== 'ALL' ? 'true' : 'false'}
          >
            {statusOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>

        <div className="si-sig-filter-group">
          <label className="si-sig-filter-label" htmlFor="si-sig-f-origin">Origine</label>
          <select
            id="si-sig-f-origin"
            value={originFilter}
            onChange={e => setOriginFilter(e.target.value)}
            className="si-filter-select"
            data-active={originFilter !== 'ALL' ? 'true' : 'false'}
          >
            {ORIGIN_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>

        <div className="si-sig-filter-group">
          <label className="si-sig-filter-label" htmlFor="si-sig-f-family">Famille</label>
          <select
            id="si-sig-f-family"
            value={familyFilter}
            onChange={e => setFamilyFilter(e.target.value)}
            className="si-filter-select"
            data-active={familyFilter !== 'ALL' ? 'true' : 'false'}
          >
            {FAMILY_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>

        <div className="si-sig-filter-group">
          <label className="si-sig-filter-label" htmlFor="si-sig-f-scope">Portée</label>
          <select
            id="si-sig-f-scope"
            value={scopeFilter}
            onChange={e => setScopeFilter(e.target.value)}
            className="si-filter-select"
            data-active={scopeFilter !== 'ALL' ? 'true' : 'false'}
          >
            {SCOPE_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>

        <div className="ml-auto flex items-center gap-2 text-[10px] font-mono text-[var(--pi-text-muted)]">
          <span>
            <strong className="text-[var(--pi-text-primary)]">{filteredSignals.length}</strong> / {signals.length} carte{signals.length > 1 ? 's' : ''}
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="si-sig-reset-btn"
              data-testid="si-signals-reset-filters"
            >
              <RotateCcw size={10} />
              <span>Réinitialiser</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Cartes des signaux actifs */}
      <PiDomainCard
        domain="pi"
        title={`Signaux actifs (${activeSignals.length})`}
        headerRight={
          <span className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">
            L3 · Historiques V9 · Candidats L2 actifs
          </span>
        }
      >
        <div className="p-2.5" data-testid="si-signals-active-section">
          {activeSignals.length === 0 ? (
            <div className="p-2 text-[10.5px] text-[var(--pi-text-muted)]">
              Aucun signal actif ne correspond aux filtres courants pour cette rencontre.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
              {activeSignals.map(sig => (
                <SiSuperSignalCard
                  key={sig.key}
                  sig={sig}
                  homeTeamName={homeTeamName}
                  awayTeamName={awayTeamName}
                />
              ))}
            </div>
          )}
        </div>
      </PiDomainCard>

      {/* 4. Cartes des structures L1 et Near Miss (non déclenchées) */}
      {(nonActiveSignals.length > 0 || statusFilter === 'L1' || statusFilter === 'NEAR_MISS') && (
        <PiDomainCard
          domain="audit"
          title={`Structures remarquables (L1) & Near Miss (${nonActiveSignals.length})`}
          headerRight={
            <span className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">
              Non déclenchées comme Super Signals
            </span>
          }
        >
          <div className="p-2.5" data-testid="si-signals-nonactive-section">
            {nonActiveSignals.length === 0 ? (
              <div className="p-2 text-[10.5px] text-[var(--pi-text-muted)]">
                Aucune structure L1 ou témoin Near Miss ne correspond aux filtres courants.
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                {nonActiveSignals.map(sig => (
                  <SiSuperSignalCard
                    key={sig.key}
                    sig={sig}
                    homeTeamName={homeTeamName}
                    awayTeamName={awayTeamName}
                    dimmed
                  />
                ))}
              </div>
            )}
          </div>
        </PiDomainCard>
      )}

      {/* 5. Couverture des 12 scopes statistiques (matrice 4 × 3) */}
      <PiDomainCard
        domain="pi"
        title="Couverture des 12 scopes statistiques"
        headerRight={
          <span className="text-[9.5px] font-mono text-[var(--pi-text-muted)]">
            {breakdown.evaluatedScopesTotal} / 12 évalués
          </span>
        }
      >
        <div className="p-2.5 si-table-scroll" data-testid="si-signals-scope-matrix">
          <table className="si-compact-table si-sig-scope-table">
            <thead>
              <tr>
                <th className="w-[100px]">Famille</th>
                <th style={{ color: 'var(--si-team-home)' }}>HOME ({homeTeamName})</th>
                <th style={{ color: 'var(--si-team-away)' }}>AWAY ({awayTeamName})</th>
                <th>GLOBAL</th>
              </tr>
            </thead>
            <tbody>
              {scopeMatrix.map(row => (
                <tr key={row.family}>
                  <td className="font-bold text-[var(--pi-text-primary)]">{row.family}</td>
                  {['HOME', 'AWAY', 'GLOBAL'].map(sc => {
                    const cell = row.scopes[sc];
                    if (!cell || !cell.available || cell.graduationLevel === 'UNAVAILABLE') {
                      return (
                        <td key={sc} className="si-sig-scope-cell is-unavailable">
                          <span className="si-badge si-badge-derivation">Indisponible</span>
                          <div className="text-[9px] text-[var(--pi-text-dim)] mt-0.5">Non évalué</div>
                        </td>
                      );
                    }
                    const gMeta = getSignalGateGraduationMeta(cell.graduationLevel);
                    return (
                      <td key={sc} className="si-sig-scope-cell" data-graduation={cell.graduationLevel}>
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className={`si-badge ${gMeta.badgeClass}`}>{gMeta.shortLabel}</span>
                          {cell.rank !== null && (
                            <span className="font-mono text-[9px] text-[var(--pi-text-muted)] tabular-nums" title="Rang empirique mid-rank CDF [0, 1]">
                              rang {formatEmpiricalRank(cell.rank, 2)}
                            </span>
                          )}
                        </div>
                        {cell.mechanismTag && (
                          <div className="text-[9.5px] font-medium text-[var(--pi-text-primary)] mt-0.5">
                            {formatSignalGateMechanismLabel(cell.mechanismTag)}
                          </div>
                        )}
                        {cell.rationale && (
                          <div className="text-[9px] text-[var(--pi-text-muted)] leading-snug mt-0.5">
                            {formatSignalGateReason(cell.rationale)}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PiDomainCard>

      {/* 6. Parité V9 & Continuité Slice 1 / Slice 2A — repliée par défaut */}
      <details className="si-section-disclosure" data-testid="si-signals-parity-disclosure">
        <summary className="si-section-disclosure-summary">
          <ChevronRight size={13} className="si-details-chevron shrink-0" />
          <span className="font-bold text-[11px] text-[var(--pi-text-primary)]">
            Parité V9 &amp; Continuité Slice 1 / Slice 2A
          </span>
          <span className="ml-auto font-mono text-[9.5px] text-[var(--pi-text-muted)]">
            {totalParityCount > 0 ? `${activeParityCount}/${totalParityCount} flags V9 actifs` : 'Parité indisponible'}
            {continuity?.continuity_status ? ` · Continuité : ${continuity.continuity_status}` : ''}
          </span>
        </summary>
        <div className="si-section-disclosure-body space-y-2">
          <div>
            <div className="text-[9.5px] font-bold uppercase text-[var(--pi-text-muted)] mb-1">
              6 flags historiques natifs V9
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(nativeParity).map(([flag, active]) => {
                const meta = NATIVE_V9_SUPER_SIGNAL_META[flag];
                return (
                  <span
                    key={flag}
                    className={`si-badge ${active ? 'si-badge-published' : 'si-badge-historical'}`}
                    title={flag}
                  >
                    {meta ? meta.label : flag} : {active ? 'Actif' : 'off'}
                  </span>
                );
              })}
            </div>
          </div>

          {continuity && (
            <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2 font-mono text-[9.5px] text-[var(--pi-text-secondary)] space-y-0.5">
              <div>
                Statut continuité : <strong>{continuity.continuity_status}</strong> · Référence :{' '}
                <strong>{continuity.baseline_checkpoint_reference || '—'}</strong>
              </div>
              <div>
                Retenus L2 : <strong>{(continuity.retained_in_slice_2a_l2 || []).length}</strong> · Nouveaux L2 :{' '}
                <strong>{(continuity.new_in_slice_2a_l2 || []).length}</strong> · Retirés Slice 1 :{' '}
                <strong>{(continuity.retired_from_slice_1 || []).length}</strong>
              </div>
            </div>
          )}
        </div>
      </details>

      {signalInspector?.guard && (
        <div className="text-[10px] font-mono text-[var(--pi-text-muted)] flex items-center gap-1.5 px-1">
          <ShieldCheck size={11} className="text-emerald-500 shrink-0" />
          <span>{signalInspector.guard}</span>
        </div>
      )}
    </div>
  );
}
