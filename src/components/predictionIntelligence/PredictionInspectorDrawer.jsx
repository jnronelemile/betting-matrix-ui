import React, { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { detectAnalyticalSource } from '../../utils/predictionIntelligenceLoader';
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
  onRequestExpertOverlay = null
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Inspecteur de prédiction"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panneau latéral desktop / Bottom-sheet mobile */}
      <aside className="relative z-10 w-full sm:w-[460px] max-w-full max-h-[90vh] sm:max-h-full sm:h-full bg-white dark:bg-slate-900 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col overflow-hidden">
        {/* Poignée mobile */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Barre d'outils */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Inspecteur
            </span>
            {totalCount > 0 && currentIndex >= 0 && (
              <span className="text-[11px] font-mono text-slate-500">
                {currentIndex + 1}/{totalCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(hasPrev || hasNext) && (
              <>
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!hasPrev}
                  aria-label="Prédiction précédente"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  disabled={!hasNext}
                  aria-label="Prédiction suivante"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <ChevronRight size={15} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l'inspecteur"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ml-1"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Contenu scrollable harmonisé */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 flex flex-col gap-3 custom-scrollbar text-xs">
          {targetOutOfScopeNote && (
            <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-[11px] text-sky-900 dark:text-sky-200">
              {targetOutOfScopeNote}
            </div>
          )}

          <InspectorMatchHeader norm={norm} nowMs={nowMs} />

          <InspectorPrimaryBlock
            norm={norm}
            summaryPayload={summaryPayload}
            onInspectInExplorer={onInspectInExplorer}
          />

          <InspectorTeamVolumeSection norm={norm} onJumpToPrediction={onJumpToPrediction} />

          <InspectorMechanismsSection norm={norm} />

          <InspectorSeriesAndRelaySection norm={norm} />

          <InspectorPostInferenceAndOpsSection norm={norm} />

          <InspectorExpertJudgmentSection
            expertContext={expertContext}
            isConsolidated={isConsolidated}
            expertOverlayLoaded={expertOverlayLoaded}
            expertOverlayLoading={expertOverlayLoading}
            onRequestExpertOverlay={onRequestExpertOverlay}
          />

          <InspectorPersistedAiSection analyticalSource={analyticalSource} />

          <InspectorTechnicalAccordion
            norm={norm}
            showTechnical={showTechnical}
            onToggle={() => setShowTechnical((prev) => !prev)}
          />
        </div>
      </aside>
    </div>
  );
}
