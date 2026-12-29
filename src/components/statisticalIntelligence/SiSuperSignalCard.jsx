import React from 'react';
import { AlertTriangle, ChevronRight, ShieldAlert, Sparkles } from 'lucide-react';
import {
  EXPRESSION_TYPE_LABELS,
  formatContextualHypothesisLabel,
  formatEmpiricalRank,
  formatExpressionRationale,
  formatMetricNum,
  formatPctFromUnit,
  formatPpFromUnit,
  formatRatioX,
  formatSignalGateMechanismLabel,
  formatSignalGateReason,
  formatSignedDelta,
  formatSterileRegimeLabel,
  formatSuppressionDriverLabel,
  formatZScore,
  getFamilyUnitLabel,
  getSignalActivationStateMeta,
  getSignalGateGraduationMeta,
  SIGNAL_ORIGIN_DISPLAY_META
} from '../../utils/statisticalIntelligencePresentation';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

const KNOWN_SM_KEYS_BY_ARCHETYPE = Object.freeze({
  M1_TEAM_VOLUME: new Set([
    'own_production',
    'opponent_concessions',
    'venue_reference',
    'contextual_estimator',
    'adverse_increment',
    'suppression_driver',
    'b1_saturation_cap_hit',
    'variance_to_mean',
    'throws_mad',
    'territorial_share',
    'support'
  ]),
  M2_SOT_COUPLED: new Set([
    'C0_precision',
    'C1_precision',
    'C2_precision',
    'contextual_precision_gap',
    'contextual_gap_sensitivity',
    'volume_b1_team_shots',
    'C2_expected_sot_at_b1_shots',
    'coupled_expected_sot_md3',
    'common_reference_sot_md3',
    'expected_non_sot_attrition_shots',
    'md3_decomposition',
    'suppression_driver',
    'sot_caution'
  ]),
  M3_GLOBAL_STAT: new Set([
    'total_contextual_estimator',
    'total_over_reference',
    'native_total_lambda',
    'native_total_producer',
    'paired_reference_rank',
    'home_expected_share',
    'away_expected_share',
    'both_above_reference',
    'both_below_reference',
    'asymmetric_concentration_side',
    'asymmetric_cancellation_md2'
  ]),
  M4_CROSS_TEAM_EXP_SUPP: new Set([
    'expanding_families',
    'deep_tail_families_p85',
    'simultaneous_suppressed_families',
    'suppressed_families',
    'adverse_driven_suppressed_families',
    'suppression_driver',
    'legacy_annihilation_active',
    'candidate_scope_note'
  ]),
  M5_CROSS_DIVERGENCE: new Set(['shots', 'sot', 'corners', 'throws']),
  M6_CROSS_GLOBAL: new Set(['dominant_sides', 'families', 'openness_z_score', 'expanding_side_families']),
  M7_LEGACY_ENRICHED: new Set([
    'branch',
    'shield_fav',
    'passing_out',
    'shot_volume_fav',
    'kill_switch_active',
    'non_automatic_handicap_guard',
    'defensive_solidity_regime',
    'openness_regime',
    'openness_z_score',
    'home_wastefulness',
    'away_wastefulness',
    'home_xga_l5',
    'away_xga_l5',
    'flag',
    'trigger_side',
    'non_automatic_under_guard',
    'prob_o15_native',
    'match_openness_index',
    'slice_2_note',
    'both_above_reference',
    'total_over_reference',
    'territorial_dominant_side',
    'dominant_contextual_side'
  ])
});

function formatSideColor(side) {
  if (side === 'HOME') return 'var(--si-team-home)';
  if (side === 'AWAY') return 'var(--si-team-away)';
  return 'var(--pi-text-secondary)';
}

function formatScopeAttribution(sig, homeTeamName, awayTeamName) {
  const ori = sig.orientation || {};
  const scope = ori.scope || '—';
  const trigger = ori.triggerSide || '';
  const affected = ori.affectedSides || '';
  const dom = ori.dominantTeam || '';
  const tgt = ori.targetTeam || '';

  const teamForSide = s => (s === 'HOME' ? homeTeamName : s === 'AWAY' ? awayTeamName : s);

  if (scope === 'GLOBAL') {
    if (trigger === 'BILATERAL') return { primary: 'Portée globale · Bilatéral', secondary: null };
    if (trigger === 'HOME' || trigger === 'AWAY') {
      return {
        primary: `Portée globale · Déclencheur : ${trigger} (${dom || teamForSide(trigger)})`,
        secondary: tgt ? `Cible : ${tgt}` : null
      };
    }
    return { primary: `Portée globale${affected ? ` · ${affected.replace(/_/g, ' ').toLowerCase()}` : ''}`, secondary: null };
  }

  // Team-scoped card: explicitly distinguish trigger/dominant vs target whenever different!
  if (trigger && (trigger === 'HOME' || trigger === 'AWAY') && trigger !== scope) {
    return {
      primary: `Déclencheur : ${trigger} (${dom || teamForSide(trigger)}) → Cible : ${scope} (${tgt || teamForSide(scope)})`,
      secondary: affected ? `Effet : ${formatAffectedSides(affected)}` : null
    };
  }
  if (dom && tgt && dom !== tgt) {
    return {
      primary: `Portée : ${scope} (${dom}) → Cible : ${tgt}`,
      secondary: affected && affected !== 'TRIGGER_ONLY' ? `Effet : ${formatAffectedSides(affected)}` : null
    };
  }
  return {
    primary: `Portée : ${scope} (${dom || tgt || teamForSide(scope)})`,
    secondary:
      trigger && trigger !== scope
        ? `Déclencheur : ${trigger}`
        : affected && affected !== 'TRIGGER_ONLY'
          ? `Effet : ${formatAffectedSides(affected)}`
          : null
  };
}

function formatAffectedSides(code) {
  const map = {
    TRIGGER_ONLY: 'camp déclencheur uniquement',
    OPPONENT_ONLY: 'adversaire uniquement',
    ASYMMETRIC_BOTH: 'les deux camps (asymétrique)',
    BILATERAL_SHARED: 'les deux camps (partagé)'
  };
  return map[code] || String(code).replace(/_/g, ' ').toLowerCase();
}

function RelativeRatioBar({ ratio }) {
  if (!isFiniteNum(ratio)) return null;
  // Purely proportional visual track around 1.00× (capped visually to [0, 2.0×], exact ratio printed alongside)
  const clamped = Math.max(0, Math.min(2, ratio));
  const pct = (clamped / 2) * 100;
  const isAbove = ratio >= 1;
  return (
    <span className="si-sig-ratio-track" aria-hidden="true" title={`Ratio exact : ${ratio.toFixed(3)}× (repère 1.00× au centre)`}>
      <span className="si-sig-ratio-ref" />
      <span
        className={`si-sig-ratio-fill ${isAbove ? 'is-above' : 'is-below'}`}
        style={isAbove ? { left: '50%', width: `${pct - 50}%` } : { left: `${pct}%`, width: `${50 - pct}%` }}
      />
    </span>
  );
}

/* ========================================================================= */
/* M1 — Volume Monofamille Team (SHOTS / CORNERS / THROWS HOME|AWAY)         */
/* ========================================================================= */
function BodyM1TeamVolume({ sig }) {
  const sm = sig.structuralMechanisms || {};
  const unit = getFamilyUnitLabel(sig.primaryFamily);
  const ratio = sig.operands?.relativeLevelVsReference ?? null;
  const rank = sig.operands?.empiricalRarityRank;
  const dis = sig.operands?.estimatorDisagreementVsB1;
  const driver = formatSuppressionDriverLabel(sm.suppression_driver);

  return (
    <div className="si-sig-body" data-testid="si-sig-body-m1">
      <table className="si-sig-kv-table">
        <thead>
          <tr>
            <th>Indicateur</th>
            <th className="text-right">Valeur</th>
            <th>Référence / Repère</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Production propre</td>
            <td className="text-right font-mono tabular-nums font-semibold whitespace-nowrap">
              {isFiniteNum(sm.own_production) ? `${sm.own_production.toFixed(2)} ${unit}` : '—'}
            </td>
            <td className="text-[var(--pi-text-muted)]">
              Réf. venue : <span className="font-mono tabular-nums">{isFiniteNum(sm.venue_reference) ? `${sm.venue_reference.toFixed(2)} ${unit}` : '—'}</span>
            </td>
          </tr>
          <tr>
            <td>Concessions adverses</td>
            <td className="text-right font-mono tabular-nums font-semibold whitespace-nowrap">
              {isFiniteNum(sm.opponent_concessions) ? `${sm.opponent_concessions.toFixed(2)} ${unit}` : '—'}
            </td>
            <td className="text-[var(--pi-text-muted)]">
              Incrément adv. : <span className="font-mono tabular-nums">{isFiniteNum(sm.adverse_increment) ? `${formatSignedDelta(sm.adverse_increment, 2)} ${unit}` : '—'}</span>
            </td>
          </tr>
          <tr>
            <td>Estimation contextuelle</td>
            <td className="text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
              {isFiniteNum(sm.contextual_estimator) ? `${sm.contextual_estimator.toFixed(2)} ${unit}` : '—'}
            </td>
            <td>
              <span className="inline-flex items-center gap-1.5">
                <RelativeRatioBar ratio={ratio} />
                <span className="font-mono tabular-nums font-semibold">{formatRatioX(ratio, 2)}</span>
                {isFiniteNum(rank) && (
                  <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]" title="Rang empirique mid-rank CDF dans [0, 1]">
                    (rang {formatEmpiricalRank(rank, 2)})
                  </span>
                )}
              </span>
            </td>
          </tr>
          {isFiniteNum(dis) && (
            <tr>
              <td>Écart vs λ natif B1</td>
              <td className="text-right font-mono tabular-nums">{formatSignedDelta(dis, 2)} {unit}</td>
              <td className="text-[var(--pi-text-muted)]">Désaccord d’estimateurs (non causal)</td>
            </tr>
          )}
        </tbody>
      </table>

      {(driver || sm.b1_saturation_cap_hit || isFiniteNum(sm.territorial_share) || isFiniteNum(sm.throws_mad)) && (
        <div className="si-sig-meta-strip">
          {driver && (
            <span>
              <strong>Moteur suppression :</strong> {driver}
            </span>
          )}
          {sm.b1_saturation_cap_hit && (
            <span className="si-badge si-badge-contradiction">Cap saturation B1 atteint</span>
          )}
          {isFiniteNum(sm.territorial_share) && (
            <span>
              <strong>Part territoriale :</strong> <span className="font-mono tabular-nums">{formatPctFromUnit(sm.territorial_share, 1)}</span>
            </span>
          )}
          {isFiniteNum(sm.throws_mad) && (
            <span>
              <strong>Dispersion MAD :</strong> <span className="font-mono tabular-nums">{sm.throws_mad.toFixed(2)} touches</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/* ========================================================================= */
/* M2 — Précision & Volume Couplés (SOT MD-3 HOME|AWAY)                      */
/* ========================================================================= */
function BodyM2SotCoupled({ sig }) {
  const sm = sig.structuralMechanisms || {};
  const dec = sm.md3_decomposition || {};
  const sens = Array.isArray(sm.contextual_gap_sensitivity) && sm.contextual_gap_sensitivity.length === 2 ? sm.contextual_gap_sensitivity : null;
  const driver = formatSuppressionDriverLabel(sm.suppression_driver);
  const rank = sig.operands?.empiricalRarityRank;
  const ratio = sig.operands?.relativeLevelVsReference;

  return (
    <div className="si-sig-body" data-testid="si-sig-body-m2">
      <div className="si-sig-dual-grid">
        <div className="si-sig-subbox">
          <div className="si-sig-subbox-title">Précision SOT / Tirs</div>
          <div className="si-sig-pair">
            <span>Réf. venue (C0)</span>
            <strong className="font-mono tabular-nums">{formatPctFromUnit(sm.C0_precision, 1)}</strong>
          </div>
          <div className="si-sig-pair">
            <span>Précision propre (C1)</span>
            <strong className="font-mono tabular-nums">{formatPctFromUnit(sm.C1_precision, 1)}</strong>
          </div>
          <div className="si-sig-pair">
            <span>Contextuelle (C2)</span>
            <strong className="font-mono tabular-nums">{formatPctFromUnit(sm.C2_precision, 1)}</strong>
          </div>
          <div className="si-sig-pair">
            <span>Écart précision</span>
            <strong className="font-mono tabular-nums">{formatPpFromUnit(sm.contextual_precision_gap, 1)}</strong>
          </div>
          {sens && (
            <div className="si-sig-pair">
              <span>Sensibilité</span>
              <span className="font-mono tabular-nums text-[9.5px] text-[var(--pi-text-muted)]">
                [{formatPpFromUnit(sens[0], 1)} ; {formatPpFromUnit(sens[1], 1)}]
              </span>
            </div>
          )}
        </div>

        <div className="si-sig-subbox">
          <div className="si-sig-subbox-title">Volume couplé (MD-3)</div>
          <div className="si-sig-pair">
            <span>SOT couplés attendus</span>
            <strong className="font-mono tabular-nums">{isFiniteNum(sm.coupled_expected_sot_md3) ? `${sm.coupled_expected_sot_md3.toFixed(2)} sot/m` : '—'}</strong>
          </div>
          <div className="si-sig-pair">
            <span>Réf. commune SOT</span>
            <span className="font-mono tabular-nums">{isFiniteNum(sm.common_reference_sot_md3) ? `${sm.common_reference_sot_md3.toFixed(2)} sot/m` : '—'}</span>
          </div>
          <div className="si-sig-pair">
            <span>Ratio / Rang</span>
            <span className="font-mono tabular-nums">
              {formatRatioX(ratio, 2)}
              {isFiniteNum(rank) ? ` (rang ${formatEmpiricalRank(rank, 2)})` : ''}
            </span>
          </div>
          <div className="si-sig-pair">
            <span>Volume tirs B1</span>
            <span className="font-mono tabular-nums">{isFiniteNum(sm.volume_b1_team_shots) ? `${sm.volume_b1_team_shots.toFixed(2)} tirs/m` : '—'}</span>
          </div>
          <div className="si-sig-pair">
            <span>SOT à C2 | tirs B1</span>
            <span className="font-mono tabular-nums">{isFiniteNum(sm.C2_expected_sot_at_b1_shots) ? `${sm.C2_expected_sot_at_b1_shots.toFixed(2)} sot/m` : '—'}</span>
          </div>
          {isFiniteNum(sm.expected_non_sot_attrition_shots) && (
            <div className="si-sig-pair">
              <span>Tirs non cadrés att.</span>
              <span className="font-mono tabular-nums">{sm.expected_non_sot_attrition_shots.toFixed(2)} tirs/m</span>
            </div>
          )}
        </div>
      </div>

      {Object.keys(dec).length > 0 && (
        <div className="si-sig-decomp-bar" data-testid="si-sig-md3-decomposition">
          <span className="si-sig-decomp-label">
            Décomposition MD-3 ({isFiniteNum(dec.delta_total_coupled) ? `${formatSignedDelta(dec.delta_total_coupled, 2)} sot/m` : '—'})
          </span>
          <span className="font-mono tabular-nums">Δ Vol. : <strong>{formatSignedDelta(dec.delta_volume, 2)}</strong></span>
          <span className="font-mono tabular-nums">Δ Préc. : <strong>{formatSignedDelta(dec.delta_precision, 2)}</strong></span>
          <span className="font-mono tabular-nums">Δ Inter. : <strong>{formatSignedDelta(dec.delta_interaction, 2)}</strong></span>
        </div>
      )}

      {driver && (
        <div className="si-sig-meta-strip">
          <span>
            <strong>Moteur suppression :</strong> {driver}
          </span>
        </div>
      )}
    </div>
  );
}

/* ========================================================================= */
/* M3 — Structures Globales Monofamilles & Annulation MD-2                   */
/* ========================================================================= */
function BodyM3GlobalStat({ sig, homeTeamName, awayTeamName }) {
  const sm = sig.structuralMechanisms || {};
  const unit = getFamilyUnitLabel(sig.primaryFamily);
  const hShare = isFiniteNum(sm.home_expected_share) ? sm.home_expected_share : null;
  const aShare = isFiniteNum(sm.away_expected_share) ? sm.away_expected_share : null;
  const md2 = sm.asymmetric_cancellation_md2 && typeof sm.asymmetric_cancellation_md2 === 'object' ? sm.asymmetric_cancellation_md2 : null;

  return (
    <div className="si-sig-body" data-testid="si-sig-body-m3">
      <table className="si-sig-kv-table">
        <thead>
          <tr>
            <th>Indicateur global</th>
            <th className="text-right">Valeur</th>
            <th>Repère</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Total contextuel</td>
            <td className="text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
              {isFiniteNum(sm.total_contextual_estimator) ? `${sm.total_contextual_estimator.toFixed(2)} ${unit}` : '—'}
            </td>
            <td>
              <span className="inline-flex items-center gap-1.5">
                <RelativeRatioBar ratio={sm.total_over_reference} />
                <span className="font-mono tabular-nums font-semibold">{formatRatioX(sm.total_over_reference, 2)}</span>
                {isFiniteNum(sm.paired_reference_rank) && (
                  <span className="font-mono text-[9.5px] text-[var(--pi-text-muted)]">(rang apparié {formatEmpiricalRank(sm.paired_reference_rank, 2)})</span>
                )}
              </span>
            </td>
          </tr>
          <tr>
            <td>Total natif (λ)</td>
            <td className="text-right font-mono tabular-nums font-semibold whitespace-nowrap">
              {isFiniteNum(sm.native_total_lambda) ? `${sm.native_total_lambda.toFixed(2)} ${unit}` : '—'}
            </td>
            <td className="text-[var(--pi-text-muted)]">{sm.native_total_producer || '—'}</td>
          </tr>
        </tbody>
      </table>

      {hShare !== null && aShare !== null && (
        <div className="si-sig-share-block">
          <div className="flex items-center justify-between text-[9.5px] font-mono tabular-nums">
            <span style={{ color: 'var(--si-team-home)' }}>
              <strong>HOME</strong> ({homeTeamName}) : {formatPctFromUnit(hShare, 1)}
            </span>
            <span style={{ color: 'var(--si-team-away)' }}>
              <strong>AWAY</strong> ({awayTeamName}) : {formatPctFromUnit(aShare, 1)}
            </span>
          </div>
          <div className="si-sig-share-track" aria-hidden="true">
            <div className="si-sig-share-home" style={{ width: `${Math.max(0, Math.min(100, hShare * 100))}%` }} />
            <div className="si-sig-share-away" style={{ width: `${Math.max(0, Math.min(100, aShare * 100))}%` }} />
          </div>
        </div>
      )}

      {(sm.both_above_reference || sm.both_below_reference || (sm.asymmetric_concentration_side && sm.asymmetric_concentration_side !== 'NONE')) && (
        <div className="si-sig-meta-strip">
          {sm.both_above_reference && <span className="si-badge si-badge-contextual">Les deux équipes &gt; réf.</span>}
          {sm.both_below_reference && <span className="si-badge si-badge-contradiction">Les deux équipes &lt; réf.</span>}
          {sm.asymmetric_concentration_side && sm.asymmetric_concentration_side !== 'NONE' && (
            <span className="si-badge si-badge-native">Concentration : {sm.asymmetric_concentration_side}</span>
          )}
        </div>
      )}

      {md2 && md2.availability === 'AVAILABLE' && (
        <div className="si-sig-md2-box" data-testid="si-sig-md2-cancellation">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-bold text-[10px] text-[var(--pi-text-primary)]">
              Annulation asymétrique Team / Total (MD-2)
            </span>
            <span className={`si-badge ${md2.is_substantive_asymmetric_cancellation ? 'si-badge-contradiction' : 'si-badge-historical'}`}>
              {md2.is_substantive_asymmetric_cancellation ? 'Substantielle' : 'Non substantielle'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono tabular-nums text-[9.5px] text-[var(--pi-text-secondary)]">
            <span>Taux : <strong>{formatPctFromUnit(md2.cancellation_rate, 1)}</strong></span>
            <span>Δ HOME : <strong>{formatSignedDelta(md2.signed_delta_home, 2)}</strong></span>
            <span>Δ AWAY : <strong>{formatSignedDelta(md2.signed_delta_away, 2)}</strong></span>
            <span>Solde net : <strong>{formatSignedDelta(md2.net_global_delta, 2)} {unit}</strong></span>
            {isFiniteNum(md2.producer_gap_fe001_minus_v9_b1) && (
              <span>FE001 − B1 : <strong>{formatSignedDelta(md2.producer_gap_fe001_minus_v9_b1, 2)}</strong></span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================= */
/* M4 — Expansion & Suppression Interfamilles d'équipe                       */
/* ========================================================================= */
function BodyM4CrossTeamExpSupp({ sig }) {
  const sm = sig.structuralMechanisms || {};
  const famMetrics = sig.enrichedContext?.familyMetrics || {};
  const expFams = Array.isArray(sm.expanding_families) ? sm.expanding_families : [];
  const p85Fams = new Set(Array.isArray(sm.deep_tail_families_p85) ? sm.deep_tail_families_p85 : []);
  const supFams = Array.isArray(sm.suppressed_families) ? sm.suppressed_families : [];
  const advSupFams = new Set(Array.isArray(sm.adverse_driven_suppressed_families) ? sm.adverse_driven_suppressed_families : []);
  const simSupFams = Array.isArray(sm.simultaneous_suppressed_families) ? sm.simultaneous_suppressed_families : [];

  const rows = [];
  const seen = new Set();
  for (const f of expFams) {
    seen.add(f);
    rows.push({
      family: f,
      role: p85Fams.has(f) ? 'Expansion (queue P85)' : 'Expansion',
      badgeClass: 'si-badge-contextual',
      ctx: famMetrics[f] || null
    });
  }
  for (const f of supFams) {
    seen.add(f);
    rows.push({
      family: f,
      role: advSupFams.has(f) ? 'Suppression (adverse)' : 'Suppression',
      badgeClass: 'si-badge-contradiction',
      ctx: famMetrics[f] || null
    });
  }
  for (const f of simSupFams) {
    if (seen.has(f)) continue;
    seen.add(f);
    rows.push({
      family: f,
      role: 'Suppression simultanée',
      badgeClass: 'si-badge-historical',
      ctx: famMetrics[f] || null
    });
  }

  const driver = formatSuppressionDriverLabel(sm.suppression_driver);

  return (
    <div className="si-sig-body" data-testid="si-sig-body-m4">
      {rows.length > 0 && (
        <table className="si-sig-kv-table">
          <thead>
            <tr>
              <th>Famille</th>
              <th>Rôle dans le signal</th>
              <th className="text-right">Ctx / Réf</th>
              <th className="text-right">Rang</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.family}>
                <td className="font-bold text-[var(--pi-text-primary)]">{r.family}</td>
                <td>
                  <span className={`si-badge ${r.badgeClass}`}>{r.role}</span>
                </td>
                <td className="text-right font-mono tabular-nums">
                  {formatRatioX(r.ctx?.contextual_over_reference, 2)}
                </td>
                <td className="text-right font-mono tabular-nums">
                  {formatEmpiricalRank(r.ctx?.empirical_rank, 2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {(driver || sm.legacy_annihilation_active !== undefined) && (
        <div className="si-sig-meta-strip">
          {driver && (
            <span>
              <strong>Moteur suppression :</strong> {driver}
            </span>
          )}
          {sm.legacy_annihilation_active === true && (
            <span className="si-badge si-badge-published">Annihilation V9 active</span>
          )}
          {sm.legacy_annihilation_active === false && (
            <span className="si-badge si-badge-historical">Indépendant d’Annihilation V9</span>
          )}
        </div>
      )}
    </div>
  );
}

/* ========================================================================= */
/* M5 — Divergences Bifamilles                                               */
/* ========================================================================= */
function BodyM5CrossDivergence({ sig }) {
  const sm = sig.structuralMechanisms || {};
  const entries = ['shots', 'sot', 'corners', 'throws']
    .filter(k => sm[k] && typeof sm[k] === 'object')
    .map(k => ({ family: k.toUpperCase(), data: sm[k] }));

  return (
    <div className="si-sig-body" data-testid="si-sig-body-m5">
      <table className="si-sig-kv-table">
        <thead>
          <tr>
            <th>Famille</th>
            <th>Mécanisme</th>
            <th className="text-right">Ctx / Réf</th>
            <th className="text-right">Δ Adv.</th>
            <th className="text-right">Rang</th>
            <th className="text-right">Δ vs B1</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(({ family, data }) => (
            <tr key={family}>
              <td className="font-bold text-[var(--pi-text-primary)]">{family}</td>
              <td className="text-[10px]">{formatSignalGateMechanismLabel(data.mechanism_tag)}</td>
              <td className="text-right font-mono tabular-nums">{formatRatioX(data.contextual_over_reference, 2)}</td>
              <td className="text-right font-mono tabular-nums">
                {family === 'SOT'
                  ? formatPpFromUnit(data.adverse_increment, 1)
                  : isFiniteNum(data.adverse_increment)
                    ? `${formatSignedDelta(data.adverse_increment, 2)} ${getFamilyUnitLabel(family)}`
                    : '—'}
              </td>
              <td className="text-right font-mono tabular-nums">{formatEmpiricalRank(data.empirical_rank, 2)}</td>
              <td className="text-right font-mono tabular-nums">{formatSignedDelta(data.estimator_disagreement_vs_b1, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ========================================================================= */
/* M6 — Structures Globales Interfamilles                                    */
/* ========================================================================= */
function BodyM6CrossGlobal({ sig, homeTeamName, awayTeamName }) {
  const sm = sig.structuralMechanisms || {};

  // Sub-variant A: Homogeneous / Crossed Dominance
  if (sm.dominant_sides && typeof sm.dominant_sides === 'object') {
    const order = ['SHOTS', 'CORNERS', 'TERRITORY', 'THROWS'];
    const keys = order.filter(k => k in sm.dominant_sides).concat(Object.keys(sm.dominant_sides).filter(k => !order.includes(k)));
    const labels = { SHOTS: 'SHOTS', CORNERS: 'CORNERS', TERRITORY: 'TERRITOIRE', THROWS: 'THROWS' };
    return (
      <div className="si-sig-body" data-testid="si-sig-body-m6-dominance">
        <div className="si-sig-dom-grid">
          {keys.map(k => {
            const side = sm.dominant_sides[k];
            const teamName = side === 'HOME' ? homeTeamName : side === 'AWAY' ? awayTeamName : 'Égalité';
            return (
              <div key={k} className="si-sig-dom-cell" data-side={side || 'NONE'}>
                <span className="text-[8.5px] font-bold uppercase text-[var(--pi-text-muted)]">{labels[k] || k}</span>
                <span className="font-mono font-bold text-[10.5px]" style={{ color: formatSideColor(side) }}>
                  {side === 'TIE' ? 'Égalité' : side || '—'}
                </span>
                <span className="text-[9px] text-[var(--pi-text-muted)] truncate max-w-full" title={teamName}>
                  {side === 'TIE' ? '—' : teamName}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Sub-variant B: Closed Game Expansion (z-score, NEVER ×!)
  if (isFiniteNum(sm.openness_z_score) || Array.isArray(sm.expanding_side_families)) {
    const pairs = Array.isArray(sm.expanding_side_families) ? sm.expanding_side_families : [];
    return (
      <div className="si-sig-body" data-testid="si-sig-body-m6-closed">
        <div className="si-sig-dual-grid">
          <div className="si-sig-subbox">
            <div className="si-sig-subbox-title">Ouverture du match</div>
            <div className="font-mono tabular-nums font-bold text-[13px] text-[var(--pi-text-primary)]">
              {formatZScore(sm.openness_z_score, 2)}
            </div>
            <div className="text-[9.5px] text-[var(--pi-text-muted)]">Écart-type d’ouverture (jamais un ratio ×)</div>
          </div>
          <div className="si-sig-subbox">
            <div className="si-sig-subbox-title">Couples en expansion</div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {pairs.map(p => {
                const [s, f] = String(p).split(':');
                return (
                  <span key={p} className="si-badge si-badge-contextual font-mono">
                    <span style={{ color: formatSideColor(s) }}>{s}</span> · {f || p}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Sub-variant C: Bilateral Expansion / Low General Activity
  const fams = Array.isArray(sm.families) ? sm.families : [];
  const gm = sig.enrichedContext?.globalMetrics || {};
  return (
    <div className="si-sig-body" data-testid="si-sig-body-m6-bilateral">
      <table className="si-sig-kv-table">
        <thead>
          <tr>
            <th>Famille</th>
            <th className="text-right">Total contextuel</th>
            <th className="text-right">Total / Réf</th>
            <th className="text-right">Rang apparié</th>
          </tr>
        </thead>
        <tbody>
          {fams.map(f => {
            const m = gm[f] || {};
            const unit = getFamilyUnitLabel(f);
            return (
              <tr key={f}>
                <td className="font-bold text-[var(--pi-text-primary)]">{f}</td>
                <td className="text-right font-mono tabular-nums">
                  {isFiniteNum(m.totalContextual) ? `${m.totalContextual.toFixed(2)} ${unit}` : '—'}
                </td>
                <td className="text-right font-mono tabular-nums font-semibold">
                  {formatRatioX(m.totalOverReference, 2)}
                </td>
                <td className="text-right font-mono tabular-nums">
                  {formatEmpiricalRank(m.pairedReferenceRank, 2)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ========================================================================= */
/* M7 — Signaux Historiques V9 Enrichis                                      */
/* ========================================================================= */
function BodyM7LegacyEnriched({ sig, homeTeamName, awayTeamName }) {
  const sm = sig.structuralMechanisms || {};
  const id = sig.signalId;

  // Sterile Domination — z-score openness (NEVER ×!) + HOME/AWAY Wastefulness & xGA L5
  if (id === 'SS3G_HIST_STERILE_DOMINATION') {
    return (
      <div className="si-sig-body" data-testid="si-sig-body-m7-sterile">
        <div className="si-sig-meta-strip">
          <span>
            <strong>Solidité défensive :</strong> {formatSterileRegimeLabel(sm.defensive_solidity_regime)}
          </span>
          <span>
            <strong>Ouverture :</strong> {formatSterileRegimeLabel(sm.openness_regime)}{' '}
            <strong className="font-mono tabular-nums">({formatZScore(sm.openness_z_score, 2)})</strong>
          </span>
        </div>
        <table className="si-sig-kv-table">
          <thead>
            <tr>
              <th>Indicateur</th>
              <th className="text-right" style={{ color: 'var(--si-team-home)' }}>HOME ({homeTeamName})</th>
              <th className="text-right" style={{ color: 'var(--si-team-away)' }}>AWAY ({awayTeamName})</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Gaspillage offensif</td>
              <td className="text-right font-mono tabular-nums">{formatMetricNum(sm.home_wastefulness, 3)}</td>
              <td className="text-right font-mono tabular-nums">{formatMetricNum(sm.away_wastefulness, 3)}</td>
            </tr>
            <tr>
              <td>xGA récents (L5)</td>
              <td className="text-right font-mono tabular-nums">{isFiniteNum(sm.home_xga_l5) ? `${sm.home_xga_l5.toFixed(2)} xGA/m` : '—'}</td>
              <td className="text-right font-mono tabular-nums">{isFiniteNum(sm.away_xga_l5) ? `${sm.away_xga_l5.toFixed(2)} xGA/m` : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  // Annihilation — strictly separates 3 V9 structural criteria from SHOTS context of favored side!
  if (id === 'SS3G_HIST_ANNIHILATION') {
    const ops = sig.operands || {};
    return (
      <div className="si-sig-body" data-testid="si-sig-body-m7-annihilation">
        <div className="si-sig-meta-strip">
          <span>
            <strong>Branche :</strong> {formatSignalGateMechanismLabel(sm.branch)}
          </span>
          <span className={`si-badge ${sm.kill_switch_active ? 'si-badge-contradiction' : 'si-badge-contextual'}`}>
            Kill-Switch : {sm.kill_switch_active ? 'ACTIF' : 'Inactif'}
          </span>
        </div>
        <div className="si-sig-dual-grid">
          <div className="si-sig-subbox">
            <div className="si-sig-subbox-title">Critères d’entrée V9 (favori)</div>
            <div className="si-sig-pair">
              <span>Bouclier déf. (shield)</span>
              <strong className="font-mono tabular-nums">{formatMetricNum(sm.shield_fav, 3)}</strong>
            </div>
            <div className="si-sig-pair">
              <span>Écart passes (passing)</span>
              <strong className="font-mono tabular-nums">{formatSignedDelta(sm.passing_out, 3)}</strong>
            </div>
            <div className="si-sig-pair">
              <span>Volume tirs (shot_vol)</span>
              <strong className="font-mono tabular-nums">{formatSignedDelta(sm.shot_volume_fav, 3)}</strong>
            </div>
          </div>
          <div className="si-sig-subbox">
            <div className="si-sig-subbox-title">Contexte SHOTS du favori</div>
            <div className="si-sig-pair">
              <span>Ratio vs référence</span>
              <strong className="font-mono tabular-nums">{formatRatioX(ops.relativeLevelVsReference, 2)}</strong>
            </div>
            <div className="si-sig-pair">
              <span>Rang empirique</span>
              <strong className="font-mono tabular-nums">{formatEmpiricalRank(ops.empiricalRarityRank, 3)}</strong>
            </div>
            <div className="si-sig-pair">
              <span>Écart vs λ B1</span>
              <strong className="font-mono tabular-nums">{isFiniteNum(ops.estimatorDisagreementVsB1) ? `${formatSignedDelta(ops.estimatorDisagreementVsB1, 2)} tirs/m` : '—'}</strong>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // O15 Elite — native probability formatted as %!
  if (id === 'SS3G_HIST_O15_ELITE_CARD') {
    const probO15 = isFiniteNum(sm.prob_o15_native) ? sm.prob_o15_native : sig.operands?.absoluteLevel;
    return (
      <div className="si-sig-body" data-testid="si-sig-body-m7-o15">
        <div className="si-sig-dual-grid">
          <div className="si-sig-subbox">
            <div className="si-sig-subbox-title">Probabilité native Over 1.5</div>
            <div className="font-mono tabular-nums font-bold text-[14px] text-[var(--pi-text-primary)]">
              {formatPctFromUnit(probO15, 1)}
            </div>
          </div>
          <div className="si-sig-subbox">
            <div className="si-sig-subbox-title">Indice d’ouverture</div>
            <div className="font-mono tabular-nums font-bold text-[14px] text-[var(--pi-text-primary)]">
              {formatMetricNum(sm.match_openness_index, 2)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Shots Elite / Corners Elite
  const fam = id === 'SS3G_HIST_CORNERS_ELITE' ? 'CORNERS' : id === 'SS3G_HIST_SHOTS_ELITE' ? 'SHOTS' : sig.primaryFamily;
  const unit = getFamilyUnitLabel(fam);
  const domSide = sm.territorial_dominant_side || sm.dominant_contextual_side;
  return (
    <div className="si-sig-body" data-testid="si-sig-body-m7-elite">
      <table className="si-sig-kv-table">
        <thead>
          <tr>
            <th>Indicateur</th>
            <th className="text-right">Valeur</th>
            <th>Repère</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Total contextuel ({fam})</td>
            <td className="text-right font-mono tabular-nums font-bold text-[var(--pi-text-primary)] whitespace-nowrap">
              {isFiniteNum(sig.operands?.absoluteLevel) ? `${sig.operands.absoluteLevel.toFixed(2)} ${unit}` : '—'}
            </td>
            <td>
              <span className="inline-flex items-center gap-1.5">
                <RelativeRatioBar ratio={sm.total_over_reference ?? sig.operands?.relativeLevelVsReference} />
                <span className="font-mono tabular-nums font-semibold">
                  {formatRatioX(sm.total_over_reference ?? sig.operands?.relativeLevelVsReference, 2)}
                </span>
              </span>
            </td>
          </tr>
          {isFiniteNum(sig.operands?.empiricalRarityRank) && (
            <tr>
              <td>Rang empirique apparié</td>
              <td className="text-right font-mono tabular-nums">{formatEmpiricalRank(sig.operands.empiricalRarityRank, 3)}</td>
              <td className="text-[var(--pi-text-muted)]">CDF mid-rank [0, 1]</td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="si-sig-meta-strip">
        <span className={`si-badge ${sm.both_above_reference ? 'si-badge-contextual' : 'si-badge-historical'}`}>
          {sm.both_above_reference ? 'Bilatéral (les 2 équipes > réf.)' : 'Unilatéral ou divergent'}
        </span>
        {domSide && (
          <span>
            <strong>Côté dominant :</strong>{' '}
            <strong style={{ color: formatSideColor(domSide) }}>{domSide}</strong>
          </span>
        )}
      </div>
    </div>
  );
}

/* ========================================================================= */
/* Fallback for any future unknown signal_id                                 */
/* ========================================================================= */
function BodyFallbackUnknown({ sig }) {
  const sm = sig.structuralMechanisms || {};
  const entries = Object.entries(sm).filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object');
  return (
    <div className="si-sig-body" data-testid="si-sig-body-fallback">
      <div className="text-[10px] text-[var(--pi-text-muted)]">
        Type de signal non spécialisé — valeurs principales conservées ci-dessous et détail complet accessible dans les détails techniques.
      </div>
      {entries.length > 0 && (
        <div className="si-sig-meta-strip font-mono">
          {entries.map(([k, v]) => (
            <span key={k}>
              {k.replace(/_/g, ' ')}: <strong>{typeof v === 'number' ? v.toFixed(3) : String(v)}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function renderCardBody(sig, homeTeamName, awayTeamName) {
  switch (sig.archetype) {
    case 'M1_TEAM_VOLUME':
      return <BodyM1TeamVolume sig={sig} />;
    case 'M2_SOT_COUPLED':
      return <BodyM2SotCoupled sig={sig} />;
    case 'M3_GLOBAL_STAT':
      return <BodyM3GlobalStat sig={sig} homeTeamName={homeTeamName} awayTeamName={awayTeamName} />;
    case 'M4_CROSS_TEAM_EXP_SUPP':
      return <BodyM4CrossTeamExpSupp sig={sig} />;
    case 'M5_CROSS_DIVERGENCE':
      return <BodyM5CrossDivergence sig={sig} />;
    case 'M6_CROSS_GLOBAL':
      return <BodyM6CrossGlobal sig={sig} homeTeamName={homeTeamName} awayTeamName={awayTeamName} />;
    case 'M7_LEGACY_ENRICHED':
      return <BodyM7LegacyEnriched sig={sig} homeTeamName={homeTeamName} awayTeamName={awayTeamName} />;
    default:
      return <BodyFallbackUnknown sig={sig} />;
  }
}

export function SiSuperSignalCard({ sig, homeTeamName = 'HOME', awayTeamName = 'AWAY', dimmed = false }) {
  const actMeta = getSignalActivationStateMeta(sig.activationState, sig.graduationLevel, sig.active);
  const gradMeta = getSignalGateGraduationMeta(sig.graduationLevel);
  const origMeta = SIGNAL_ORIGIN_DISPLAY_META[sig.origin] || {
    label: sig.origin,
    shortLabel: sig.origin,
    badgeClass: 'si-badge-historical'
  };
  const attribution = formatScopeAttribution(sig, homeTeamName, awayTeamName);
  const sm = sig.structuralMechanisms || {};
  const support = sm.support && typeof sm.support === 'object' ? sm.support : null;
  const knownKeys = KNOWN_SM_KEYS_BY_ARCHETYPE[sig.archetype] || new Set();
  const extraSmEntries = Object.entries(sm).filter(([k]) => !knownKeys.has(k));
  const scopeClass = sig.orientation?.scope === 'HOME' ? 'is-home' : sig.orientation?.scope === 'AWAY' ? 'is-away' : 'is-global';

  return (
    <article
      data-signal-card={sig.signalId}
      data-archetype={sig.archetype}
      data-active={sig.active ? 'true' : 'false'}
      className={`si-sig-card ${scopeClass} ${dimmed ? 'is-non-active' : ''}`}
    >
      {/* NIVEAU 1 — Lecture immédiate */}
      <header className="si-sig-header">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Sparkles size={12} className={dimmed ? 'text-[var(--pi-text-muted)] shrink-0' : 'text-[var(--pi-tab-active)] shrink-0'} />
            <h4 className="si-sig-title">{sig.displayLabel || sig.signalId}</h4>
            <span className="si-sig-scope-tag" style={{ color: formatSideColor(sig.orientation?.scope) }}>
              {sig.orientation?.scope || '—'}
            </span>
          </div>
          <div className="si-sig-mechanism">{formatSignalGateMechanismLabel(sig.mechanismTag)}</div>
          <div className="si-sig-attribution">
            <span>{attribution.primary}</span>
            {attribution.secondary && <span className="text-[var(--pi-text-muted)]"> · {attribution.secondary}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
          <span className={`si-badge ${actMeta.badgeClass}`} title={gradMeta.description}>
            {actMeta.label}
          </span>
          <span className={`si-badge ${origMeta.badgeClass}`}>{origMeta.shortLabel}</span>
        </div>
      </header>

      {/* NIVEAU 2A — Corps analytique adapté à l'archétype */}
      {renderCardBody(sig, homeTeamName, awayTeamName)}

      {/* NIVEAU 2B — Expressions, Contradictions 4/5A/5B, Hypothèses & Limites matérielles */}
      <div className="si-sig-evidence-block">
        {sig.statisticalExpressions.length > 0 && (
          <div className="si-sig-expr-list">
            <div className="si-sig-section-label">Expressions statistiques observées</div>
            {sig.statisticalExpressions.map((expr, i) => (
              <div key={i} className="si-sig-expr-item">
                <span className={`si-badge si-sig-dir-badge ${expr.direction === 'OVER' ? 'si-badge-contextual' : expr.direction === 'UNDER' ? 'si-badge-contradiction' : 'si-badge-historical'}`}>
                  {expr.family} · {expr.side || sig.orientation?.scope} · {expr.direction}
                </span>
                <span className="text-[var(--pi-text-secondary)]">
                  {EXPRESSION_TYPE_LABELS[expr.expression_type] ? `${EXPRESSION_TYPE_LABELS[expr.expression_type]} — ` : ''}
                  {formatExpressionRationale(expr)}
                </span>
              </div>
            ))}
          </div>
        )}

        {sig.linkedContradictions.length > 0 && (
          <div className="si-sig-contra-box" data-testid="si-sig-contradictions">
            <div className="flex items-center gap-1 font-bold text-[9.5px] uppercase tracking-wide">
              <AlertTriangle size={11} />
              <span>Contradictions &amp; alertes 4/5A/5B</span>
            </div>
            <ul className="space-y-0.5 pl-4 list-disc">
              {sig.linkedContradictions.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        {sig.contextualInteractionHypotheses.length > 0 && (
          <div className="si-sig-hyp-strip" data-testid="si-sig-hypotheses">
            <span className="si-sig-section-label">Hypothèses contextuelles :</span>
            {sig.contextualInteractionHypotheses.map(h => (
              <span key={h} className="si-badge si-badge-derivation" title={h}>
                {formatContextualHypothesisLabel(h)}
              </span>
            ))}
          </div>
        )}

        {sig.materialLimits.length > 0 && (
          <div className="si-sig-limits-box" data-testid="si-sig-limits">
            <div className="flex items-center gap-1 font-semibold text-[var(--pi-text-muted)] text-[9.5px]">
              <ShieldAlert size={11} className="shrink-0" />
              <span>Limites propres au phénomène :</span>
            </div>
            <ul className="space-y-0.5 pl-4 list-disc text-[var(--pi-text-muted)]">
              {sig.materialLimits.map((lim, idx) => (
                <li key={idx}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* NIVEAU 3 — Détails techniques repliables */}
      <details className="si-details-disclosure">
        <summary className="si-details-summary">
          <ChevronRight size={11} className="si-details-chevron" />
          <span>Détails techniques</span>
          <span className="font-mono text-[9px] text-[var(--pi-text-dim)] truncate">{sig.signalId}</span>
        </summary>
        <div className="si-details-content font-mono text-[9.5px] space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5">
            <div><span className="text-[var(--pi-text-dim)]">signal_id :</span> {sig.signalId}</div>
            <div><span className="text-[var(--pi-text-dim)]">signal_origin :</span> {sig.origin}</div>
            <div><span className="text-[var(--pi-text-dim)]">activation_state :</span> {sig.activationState}</div>
            <div><span className="text-[var(--pi-text-dim)]">graduation_level :</span> {sig.graduationLevel}</div>
            {sig.phenomenonClass && <div><span className="text-[var(--pi-text-dim)]">phenomenon_class :</span> {sig.phenomenonClass}</div>}
            <div><span className="text-[var(--pi-text-dim)]">mechanism_tag :</span> {sig.mechanismTag || '—'}</div>
            {sig.legacyFlagBinding && <div><span className="text-[var(--pi-text-dim)]">legacy_flag_binding :</span> {sig.legacyFlagBinding}</div>}
            {sig.constructibilityTier && <div><span className="text-[var(--pi-text-dim)]">constructibility_tier :</span> {sig.constructibilityTier}</div>}
            <div><span className="text-[var(--pi-text-dim)]">slice_1_baseline_active :</span> {String(sig.slice1BaselineActive)}</div>
            <div><span className="text-[var(--pi-text-dim)]">affected_sides :</span> {sig.orientation?.affectedSides || '—'}</div>
          </div>

          {sig.graduationRationale && (
            <div>
              <span className="text-[var(--pi-text-dim)]">Motif de graduation :</span>{' '}
              <span className="text-[var(--pi-text-secondary)]">{formatSignalGateReason(sig.graduationRationale)}</span>
              <div className="text-[8.5px] text-[var(--pi-text-dim)]">Source : {sig.graduationRationale}</div>
            </div>
          )}

          {support && (
            <div>
              <span className="text-[var(--pi-text-dim)]">Support échantillon :</span>{' '}
              propre={support.own_matches ?? '—'} · adverse={support.adverse_matches ?? '—'} · réf.={support.reference_matches ?? '—'} · chevauchement exclu={support.overlap_excluded ?? 0}
            </div>
          )}

          {(isFiniteNum(sm.variance_to_mean) || isFiniteNum(sm.throws_mad)) && (
            <div>
              <span className="text-[var(--pi-text-dim)]">Dispersion :</span>{' '}
              {isFiniteNum(sm.variance_to_mean) ? `V/μ=${sm.variance_to_mean.toFixed(3)}` : ''}
              {isFiniteNum(sm.variance_to_mean) && isFiniteNum(sm.throws_mad) ? ' · ' : ''}
              {isFiniteNum(sm.throws_mad) ? `MAD=${sm.throws_mad.toFixed(2)}` : ''}
            </div>
          )}

          {sig.distinctFamilyDomains.length > 0 && (
            <div><span className="text-[var(--pi-text-dim)]">distinct_family_domains :</span> {sig.distinctFamilyDomains.join(', ')}</div>
          )}
          {sig.dependencyGuards.length > 0 && (
            <div><span className="text-[var(--pi-text-dim)]">dependency_guards :</span> {sig.dependencyGuards.join(', ')}</div>
          )}

          {sig.statisticalExpressions.length > 0 && (
            <div>
              <div className="text-[var(--pi-text-dim)]">Rationales sources :</div>
              {sig.statisticalExpressions.map((ex, i) => (
                <div key={i} className="text-[8.5px] text-[var(--pi-text-dim)] pl-2">
                  [{ex.family}/{ex.side}/{ex.direction}/{ex.expression_type}] {ex.rationale}
                </div>
              ))}
            </div>
          )}

          {extraSmEntries.length > 0 && (
            <div>
              <div className="text-[var(--pi-text-dim)]">Champs complémentaires :</div>
              <pre className="whitespace-pre-wrap break-all text-[8.5px] text-[var(--pi-text-secondary)] pl-2">
                {JSON.stringify(Object.fromEntries(extraSmEntries), null, 1)}
              </pre>
            </div>
          )}
        </div>
      </details>
    </article>
  );
}
