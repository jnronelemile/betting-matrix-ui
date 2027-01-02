import React, { useMemo, useState } from 'react';
import {
  EVIDENCE_CELL_STATE_META
} from '../../../utils/statisticalIntelligencePresentation';
import { EVIDENCE_CELL_STATES } from '../../../utils/statisticalIntelligenceEvidence';

/**
 * Evidence Convergence Heatmap (WEB-019 J5 — P0).
 *
 * Confronts 12 observation dimensions across all 4 families × (HOME / AWAY / GLOBAL).
 * - Strictly preserves the 7 epistemic cell classifications without computing any composite
 *   confidence score or counting green cells.
 * - Visually separates SHOTS and SOT while explicitly marking their SHOTS_SOT_COUPLED domain.
 * - Every cell is clickable to inspect exact values, reference hypothesis, producer, horizon,
 *   and scientific limits.
 */
export function EvidenceConvergenceHeatmap({
  matrix,
  homeLabel = 'HOME',
  awayLabel = 'AWAY',
  focusedFamily = 'ALL',
  scopeFilter = 'ALL',
  testId = 'si-evidence-convergence-heatmap'
}) {
  const [selectedCellKey, setSelectedCellKey] = useState('');

  const visibleRows = useMemo(() => {
    const rows = Array.isArray(matrix?.rows) ? matrix.rows : [];
    return rows.filter(r => {
      if (focusedFamily !== 'ALL' && r.family !== focusedFamily) return false;
      if (scopeFilter !== 'ALL' && r.scope !== scopeFilter) return false;
      return true;
    });
  }, [matrix?.rows, focusedFamily, scopeFilter]);

  const columns = useMemo(
    () => (Array.isArray(matrix?.columns) ? matrix.columns : []),
    [matrix?.columns]
  );

  const selectedDetail = useMemo(() => {
    if (!selectedCellKey) return null;
    const [rowId, colId] = selectedCellKey.split('::');
    const row = visibleRows.find(r => r.id === rowId);
    const col = columns.find(c => c.id === colId);
    if (!row || !col || !row.cells?.[colId]) return null;
    return { row, col, cell: row.cells[colId] };
  }, [selectedCellKey, visibleRows, columns]);

  if (!matrix?.available || visibleRows.length === 0) {
    return (
      <div className="p-3 text-[11px] font-mono text-[var(--si-sup-muted)]" data-testid={testId}>
        Matrice de convergence indisponible pour cette sélection.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2" data-testid={testId} data-row-count={visibleRows.length}>
      {/* Explicit 7-state epistemic legend (no composite confidence score) */}
      <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-mono px-1">
        {Object.values(EVIDENCE_CELL_STATES).map(st => {
          const meta = EVIDENCE_CELL_STATE_META[st];
          return (
            <span
              key={st}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--pi-border-subtle)]"
              style={{
                backgroundColor: meta.bgVar,
                color: meta.colorVar
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: meta.colorVar }} />
              {meta.label}
            </span>
          );
        })}
      </div>

      {/* Scrollable Matrix with sticky family/scope column */}
      <div className="overflow-x-auto rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
        <table className="si-compact-table">
          <thead>
            <tr>
              <th className="si-sticky-col min-w-[136px]">Famille · Scope</th>
              {columns.map(col => (
                <th key={col.id} className="text-center" title={col.fullLabel}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map(row => {
              const isCoupled = row.coupledDomain === 'SHOTS_SOT_COUPLED';
              const scopeColor =
                row.scope === 'HOME'
                  ? 'var(--si-team-home)'
                  : row.scope === 'AWAY'
                    ? 'var(--si-team-away)'
                    : 'var(--pi-text-primary)';
              const scopeShort =
                row.scope === 'HOME' ? `H · ${homeLabel}` : row.scope === 'AWAY' ? `A · ${awayLabel}` : 'GLOBAL';

              return (
                <tr key={row.id} data-row-id={row.id} data-domain={row.coupledDomain}>
                  <td
                    className={`si-sticky-col ${isCoupled ? 'si-coupled-domain-band' : ''}`}
                    title={
                      isCoupled
                        ? `${row.family} (${row.scope}) — Domaine couplé SHOTS_SOT_COUPLED (ne pas compter SHOTS et SOT comme 2 confirmations indépendantes).`
                        : `${row.family} (${row.scope})`
                    }
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-[10.5px] text-[var(--pi-text-primary)]">{row.family}</span>
                      <span
                        className="font-mono text-[9.5px] font-bold truncate max-w-[82px]"
                        style={{ color: scopeColor }}
                        title={scopeShort}
                      >
                        {row.scope}
                      </span>
                    </div>
                    {isCoupled && (
                      <div className="text-[8px] font-mono" style={{ color: 'var(--si-ev-dep)' }}>
                        SHOTS_SOT_COUPLED
                      </div>
                    )}
                  </td>

                  {columns.map(col => {
                    const cell = row.cells?.[col.id];
                    if (!cell) {
                      return (
                        <td key={col.id} className="text-center font-mono text-[9.5px] text-[var(--si-sup-muted)]">
                          —
                        </td>
                      );
                    }
                    const meta = EVIDENCE_CELL_STATE_META[cell.state] || EVIDENCE_CELL_STATE_META.INSUFFICIENT_DATA;
                    const cellKey = `${row.id}::${col.id}`;
                    const isSelected = selectedCellKey === cellKey;
                    const tooltip = [
                      `${row.family} · ${row.scope} — ${col.fullLabel}`,
                      `Classification : ${meta.label} (${cell.state})`,
                      `Valeur : ${cell.valueText}`,
                      `Référence : ${cell.referenceText}`,
                      `Hypothèse réf. : ${cell.hypothesisRef}`,
                      `Producteur : ${cell.producer} · Horizon : ${cell.horizon}`,
                      `Limites : ${cell.limits}`,
                      cell.dependencyNote ? `Dépendance : ${cell.dependencyNote}` : null
                    ]
                      .filter(Boolean)
                      .join('\n');

                    return (
                      <td key={col.id} className="p-0.5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedCellKey(isSelected ? '' : cellKey)}
                          data-testid={`si-ev-cell-${row.id}-${col.id}`}
                          data-cell-state={cell.state}
                          data-active={isSelected ? 'true' : 'false'}
                          title={tooltip}
                          className="si-evidence-cell-btn"
                          style={{
                            backgroundColor: meta.bgVar,
                            color: meta.colorVar,
                            borderColor: isSelected
                              ? 'var(--pi-tab-active)'
                              : cell.state === EVIDENCE_CELL_STATES.INSUFFICIENT_DATA
                                ? 'var(--pi-border-subtle)'
                                : `color-mix(in srgb, ${meta.colorVar} 35%, transparent)`
                          }}
                        >
                          {cell.shortText}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inline Cell Inspector Panel (on demand, zero ambiguity) */}
      {selectedDetail ? (
        <div
          className="rounded-md border border-[var(--pi-tab-active)] bg-[var(--pi-bg-well)] p-2.5 text-[11px] flex flex-col gap-1.5"
          data-testid="si-ev-cell-inspector"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pi-border-subtle)] pb-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[var(--pi-text-primary)]">
                {selectedDetail.row.family} · {selectedDetail.row.scope} — {selectedDetail.col.fullLabel}
              </span>
              <span
                className="si-badge"
                style={{
                  backgroundColor: (EVIDENCE_CELL_STATE_META[selectedDetail.cell.state] || {}).bgVar,
                  color: (EVIDENCE_CELL_STATE_META[selectedDetail.cell.state] || {}).colorVar
                }}
              >
                {(EVIDENCE_CELL_STATE_META[selectedDetail.cell.state] || {}).label || selectedDetail.cell.state}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCellKey('')}
              className="text-[10px] font-mono text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
            >
              Fermer
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-[10.5px]">
            <div>
              <div className="text-[9px] uppercase font-bold text-[var(--pi-text-muted)]">Valeur observée</div>
              <div className="font-mono text-[var(--pi-text-primary)]">{selectedDetail.cell.valueText}</div>
            </div>
            <div>
              <div className="text-[9px] uppercase font-bold text-[var(--pi-text-muted)]">Référence</div>
              <div className="font-mono text-[var(--pi-text-primary)]">{selectedDetail.cell.referenceText}</div>
            </div>
            <div>
              <div className="text-[9px] uppercase font-bold text-[var(--pi-text-muted)]">Producteur &amp; Horizon</div>
              <div className="font-mono text-[var(--pi-text-secondary)]">
                {selectedDetail.cell.producer} · {selectedDetail.cell.horizon}
              </div>
            </div>
            <div>
              <div className="text-[9px] uppercase font-bold text-[var(--pi-text-muted)]">Dépendance</div>
              <div className="font-mono text-[var(--pi-text-secondary)]">
                {selectedDetail.cell.dependencyNote || 'Aucune dépendance directe déclarée'}
              </div>
            </div>
          </div>
          <div className="text-[10px] text-[var(--pi-text-secondary)]">
            <strong>Hypothèse de référence :</strong> {selectedDetail.cell.hypothesisRef} ·{' '}
            <strong>Limites :</strong> {selectedDetail.cell.limits}
          </div>
        </div>
      ) : (
        <div className="text-[10px] font-mono text-[var(--pi-text-muted)] px-1">
          Cliquer sur une cellule pour inspecter sa valeur, son hypothèse de référence, son producteur, son horizon et ses limites. {matrix.guard}
        </div>
      )}
    </div>
  );
}
