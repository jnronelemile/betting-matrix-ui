import React, { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { detectAnalyticalSource } from '../../utils/predictionIntelligenceLoader';
import { getInspectorLevelMeta } from '../../utils/predictionIntelligencePresentation';
import { PiSecondaryButton } from './piPrimitives';
import {
  buildNormalizedPrediction,
  InspectorMatchHeader,
  InspectorPrimaryBlock,
  InspectorTeamVolumeSection,
  InspectorMechanismsSection,
  InspectorSeriesAndRelaySection,
  InspectorPostInferenceAndOpsSection,
  InspectorExpertJudgmentSection,
  InspectorPersistedAiSection,
  InspectorTechnicalAccordion
} from './PredictionInspectorSections';

export function PredictionInspectorDrawer({
  item,
  summaryPayload = null,
  nowMs,
  onClose,
  onPrev = null,
  onNext = null,
  hasPrev = false,
  hasNext = false,
  currentIndex = -1,
  totalCount = 0,
  onInspectInExplorer = null,
  onJumpToPrediction = null,
  targetOutOfScopeNote = null,
  isConsolidated = false,
  expertContext = null,
  expertOverlayLoaded = false,
  expertOverlayLoading = false,
  onRequestExpertOverlay = null,
  mode = 'overlay', // 'overlay' | 'inline'
  stickyStyle = undefined
}) {
  const [showTechnical, setShowTechnical] = useState(false);

  useEffect(() => {
    setShowTechnical(false);
  }, [item?.prediction_key]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e) => {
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
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [item, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!item) return null;

  const norm = buildNormalizedPrediction(item);
  const analyticalSource = detectAnalyticalSource(norm.raw, summaryPayload);
  const levels = getInspectorLevelMeta();

  const inspectorBody = (
    <>
      {/* Barre d'outils */}
      <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--pi-text-primary)]">
            Inspecteur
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
              <PiSecondaryButton
                onClick={onPrev}
                disabled={!hasPrev}
                aria-label="Prédiction précédente"
                className="p-1.5"
              >
                <ChevronLeft size={14} />
              </PiSecondaryButton>
              <PiSecondaryButton
                onClick={onNext}
                disabled={!hasNext}
                aria-label="Prédiction suivante"
                className="p-1.5"
              >
                <ChevronRight size={14} />
              </PiSecondaryButton>
            </>
          )}
          <PiSecondaryButton
            onClick={onClose}
            aria-label="Fermer l'inspecteur"
            className="p-1.5 ml-1"
          >
            <X size={14} />
          </PiSecondaryButton>
        </div>
      </div>

      {/* Contenu scrollable continu structuré en 4 niveaux (sans empilement de cartes) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 flex flex-col gap-4 custom-scrollbar text-xs">
        {targetOutOfScopeNote && (
          <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-[11px] text-sky-900 dark:text-sky-200">
            {targetOutOfScopeNote}
          </div>
        )}

        {/* Niveau 1 — Lecture immédiate */}
        <div className="flex flex-col gap-2" data-inspector-level="N1">
          <span className="pi-level-tag self-start">
            {levels[0].code} · {levels[0].label}
          </span>
          <InspectorMatchHeader norm={norm} nowMs={nowMs} />
          <InspectorPrimaryBlock
            norm={norm}
            summaryPayload={summaryPayload}
            onInspectInExplorer={onInspectInExplorer}
          />
        </div>

        {/* Niveau 2 — Explication analytique */}
        <div className="flex flex-col gap-2 pt-3 border-t border-[var(--pi-border-strong)]" data-inspector-level="N2">
          <span className="pi-level-tag self-start">
            {levels[1].code} · {levels[1].label}
          </span>
          <InspectorMechanismsSection norm={norm} />
          <InspectorTeamVolumeSection norm={norm} onJumpToPrediction={onJumpToPrediction} />
          <InspectorSeriesAndRelaySection norm={norm} />
        </div>

        {/* Niveau 3 — Diagnostic approfondi */}
        <div className="flex flex-col gap-2 pt-3 border-t border-[var(--pi-border-strong)]" data-inspector-level="N3">
          <span className="pi-level-tag self-start">
            {levels[2].code} · {levels[2].label}
          </span>
          <InspectorPostInferenceAndOpsSection norm={norm} />
          <InspectorExpertJudgmentSection
            expertContext={expertContext}
            isConsolidated={isConsolidated}
            expertOverlayLoaded={expertOverlayLoaded}
            expertOverlayLoading={expertOverlayLoading}
            onRequestExpertOverlay={onRequestExpertOverlay}
          />
          <InspectorPersistedAiSection analyticalSource={analyticalSource} />
        </div>

        {/* Niveau 4 — Technique & Audit */}
        <div className="flex flex-col gap-1.5 pt-2" data-inspector-level="N4">
          <InspectorTechnicalAccordion
            norm={norm}
            showTechnical={showTechnical}
            onToggle={() => setShowTechnical((prev) => !prev)}
          />
        </div>
      </div>
    </>
  );

  if (mode === 'inline') {
    return (
      <aside
        aria-label="Inspecteur de prédiction Split View"
        style={stickyStyle}
        className="pi-inspector-surface pi-split-inspector flex flex-col overflow-hidden"
      >
        {inspectorBody}
      </aside>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur de prédiction"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panneau latéral desktop / Bottom-sheet mobile */}
      <aside className="pi-inspector-surface relative z-10 w-full sm:w-[460px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        {/* Poignée mobile */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-[var(--pi-border-strong)]" />
        </div>
        {inspectorBody}
      </aside>
    </div>
  );
}