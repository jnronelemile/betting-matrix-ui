import React, { useState } from 'react';
import { detectAnalyticalSource } from '../../utils/predictionIntelligenceLoader';
import {
  buildNormalizedPrediction,
  InspectorMatchHeader,
  InspectorPrimaryBlock,
  InspectorTeamVolumeSection,
  InspectorMechanismsSection,
  InspectorSeriesAndRelaySection,
  InspectorPostInferenceAndOpsSection,
  InspectorPersistedAiSection,
  InspectorTechnicalAccordion
} from './PredictionInspectorSections';

export function PredictionDetailCard({ prediction, summaryPayload = null, nowMs, onJumpToPrediction = null }) {
  const [expanded, setExpanded] = useState(false);

  if (!prediction) return null;

  const norm = buildNormalizedPrediction(prediction);
  const analyticalSource = detectAnalyticalSource(norm.raw, summaryPayload);

  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm flex flex-col gap-3 text-xs">
      <InspectorMatchHeader norm={norm} nowMs={nowMs} />

      <InspectorPrimaryBlock norm={norm} summaryPayload={summaryPayload} />

      <InspectorTeamVolumeSection norm={norm} onJumpToPrediction={onJumpToPrediction} />

      <InspectorMechanismsSection norm={norm} twoColumns />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <InspectorSeriesAndRelaySection norm={norm} />
        <div className={norm.seriesEvidence ? '' : 'lg:col-span-2'}>
          <InspectorPostInferenceAndOpsSection norm={norm} />
        </div>
      </div>

      <InspectorPersistedAiSection analyticalSource={analyticalSource} />

      <InspectorTechnicalAccordion
        norm={norm}
        showTechnical={expanded}
        onToggle={() => setExpanded((prev) => !prev)}
      />
    </article>
  );
}
