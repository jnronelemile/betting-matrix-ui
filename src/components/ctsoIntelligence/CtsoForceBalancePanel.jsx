import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  MessageSquareQuote,
  ShieldAlert,
  Sigma,
} from 'lucide-react';
import {
  classifyConclusionStance,
  CTSO_COMPARISON_SPECS,
  CTSO_FAMILY_LABELS,
  CTSO_FAMILIES,
  CTSO_PHENOMENA_META,
  CTSO_QUALIFICATIONS_META,
  extractCoreSupplementalContext,
  extractCtsoMatchTacticalProfile,
  extractPiMatchRankingContext,
  formatComparisonOperand,
  formatJusticePositionDiffTag,
  formatNativeDelta,
  formatNativeNumber,
  formatNativeProb,
  resolveMatchEloContext,
} from '../../utils/ctsoIntelligenceSelectors';
import {
  formatContextStatusLabel,
  getJusticeColorClass,
  getMomentumColorClass,
} from '../../utils/statisticalIntelligencePresentation';

function qualToneClass(tone) {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'amber':
      return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'indigo':
      return 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    case 'sky':
      return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30';
    default:
      return 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  }
}

function sharePct(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
    return 50;
  }
  const sum = Math.max(0, a) + Math.max(0, b);
  if (sum <= 0) return 50;
  return Math.max(6, Math.min(94, (Math.max(0, a) / sum) * 100));
}

function signedBarPct(val, maxAbs) {
  if (typeof val !== 'number' || !Number.isFinite(val) || maxAbs <= 0) return 0;
  return Math.min(100, (Math.abs(val) / maxAbs) * 100);
}

function fmtSigned(val, decimals = 2) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals).replace('.', ',')}`;
}

function formatObjectiveLabel(obj) {
  if (!obj) return '—';
  return String(obj).replace(/_/g, ' ');
}

function formatAnchorShort(famCode, val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  if (famCode === 'THROWS') return `moy. ${formatNativeNumber(val, 1)}`;
  return `méd. ${formatNativeNumber(val, 2)}`;
}

const POSITION_DIFF_TOOLTIP =
  'Écart de position natif = rang attendu (xPts) − rang réel (négatif : classée plus bas qu’attendu ; positif : classée plus haut qu’attendu).';
const POINTS_DIFF_TOOLTIP =
  'Écart comptable natif points_diff = xPoints − Points réels saison (positif : déficit vs attendu ; négatif : surplus).';

/**
 * Comparaison directionnelle stricte sans seuil arbitraire :
 * - 'lower' : plus faible = comparativement favorable (rang général, rang Elo, PPDA, xGA)
 * - 'higher' : plus élevé = comparativement favorable (Elo, Pts L5, PPG, Field Tilt, Possession, Passes, Pénétration)
 * - 'neutral' : aucune polarité de supériorité intrinsèque (ex. motivation, Elo adversaires, classement dom vs ext)
 */
function compareSidePolarity(homeVal, awayVal, polarity = 'neutral') {
  if (polarity === 'neutral') return null;
  if (typeof homeVal !== 'number' || typeof awayVal !== 'number') return null;
  if (!Number.isFinite(homeVal) || !Number.isFinite(awayVal)) return null;
  if (homeVal === awayVal) return 'equal';
  if (polarity === 'lower') return homeVal < awayVal ? 'home' : 'away';
  return homeVal > awayVal ? 'home' : 'away';
}

/**
 * Couleur canonique SI / TabCalibration pour un multiplicateur centré sur 1.0000.
 * Amplification (> 1.00) : sky/cobalt (`--si-mult-amp`) ; Atténuation (< 1.00) : orange/amber (`--si-mult-att`).
 * Neutre strictement autour de 1.00 (|v - 1| < 0.0005, aucune amplification/atténuation effective).
 */
function multiplierToneClass(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'text-slate-400';
  if (Math.abs(val - 1.0) < 0.0005) return 'text-slate-500 dark:text-slate-400';
  return val > 1.0
    ? 'text-sky-700 dark:text-sky-400 font-bold'
    : 'text-orange-700 dark:text-orange-400 font-bold';
}

function fmtMultDeltaPct(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '';
  const d = (val - 1.0) * 100;
  if (Math.abs(d) < 0.05) return '0,0%';
  return `${d > 0 ? '+' : ''}${d.toFixed(1).replace('.', ',')}%`;
}

function multOffsetPct(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.min(48, Math.abs(val - 1.0) * 320);
}

function MiniSideBar({ homeVal, awayVal, title }) {
  if (typeof homeVal !== 'number' || typeof awayVal !== 'number') return null;
  if (!Number.isFinite(homeVal) || !Number.isFinite(awayVal)) return null;
  const pct = sharePct(homeVal, awayVal);
  return (
    <span
      className="inline-flex w-10 h-1 rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 gap-[1px] shrink-0"
      title={title}
      aria-hidden="true"
    >
      <span className="h-full bg-blue-600/80 dark:bg-blue-400/80" style={{ width: `${pct}%` }} />
      <span className="h-full bg-violet-600/80 dark:bg-violet-400/80 flex-1" />
    </span>
  );
}

function BilateralSectionRow({ title, badge = null, right = null }) {
  return (
    <tr className="bg-slate-100/80 dark:bg-slate-900/90 border-t border-b border-slate-200/80 dark:border-slate-800">
      <td colSpan={3} className="px-2.5 py-1">
        <div className="flex items-center justify-between gap-2 text-[9.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="truncate">{title}</span>
            {badge}
          </span>
          {right}
        </div>
      </td>
    </tr>
  );
}

function BilateralMetricRow({
  label,
  home,
  away,
  note = null,
  bar = null,
  winner = null, // 'home' | 'away' | 'equal' | null
  title = undefined,
  mono = true,
}) {
  const winClass = 'text-emerald-700 dark:text-emerald-400 font-semibold';
  const baseClass = 'text-slate-900 dark:text-slate-100';
  return (
    <tr className="border-b border-slate-200/50 dark:border-slate-800/60 last:border-b-0" title={title}>
      <td className="py-1 pl-2.5 pr-1.5 text-[10.5px] leading-tight text-slate-600 dark:text-slate-300 align-middle">
        <span className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0">
          <span>{label}</span>
          {note}
          {bar}
        </span>
      </td>
      <td
        className={`py-1 px-2 text-right text-[10.5px] align-middle whitespace-nowrap ${mono ? 'font-mono tabular-nums' : ''} ${
          winner === 'home' ? winClass : baseClass
        }`}
      >
        <span className="inline-flex items-center justify-end gap-1">
          {winner === 'home' && <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />}
          {home}
        </span>
      </td>
      <td
        className={`py-1 pl-2.5 pr-2.5 text-right text-[10.5px] align-middle whitespace-nowrap border-l border-slate-200/50 dark:border-slate-800/60 ${mono ? 'font-mono tabular-nums' : ''} ${
          winner === 'away' ? winClass : baseClass
        }`}
      >
        <span className="inline-flex items-center justify-end gap-1">
          {winner === 'away' && <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />}
          {away}
        </span>
      </td>
    </tr>
  );
}

/**
 * Niveau 1 — Rapports de force visuels & comparatifs bilatéraux homogènes :
 * - Bandeau 1X2 segmenté (V1 / Nul / V2)
 * - 2 panneaux bilatéraux symétriques strictement alignés en 3 colonnes : Indicateur | HOME | AWAY
 *   · Gauche : Classements & Elo, Opposition & Forme L5, Contexte & Motivation
 *   · Droite : Justice, Momentum & Combos 15 (palette canonique SI/TITANIUM), Territoire & Tactique (avec mini-barre Field Tilt)
 * - Bandeau cliquable des 4 familles + Ancres championnat Core V9 + Classement PI Total (ANALYTICAL_PRIORITY_ONLY)
 * - Synthèse CTSO L1 clairement séparée des faits natifs et des compléments Web
 * - Accordéon progressif : 17 comparaisons bilatérales natives & Match DNA
 */
export function CtsoForceBalancePanel({
  matchEntry,
  fiMatchResult = null,
  coreMatch = null,
  piMatchContext = null,
  piIndex = null,
  expectedRunId = null,
  piStatus = null,
  activeFamily = null,
  onSelectFamily = null,
  highlightedFindingId = null,
  defaultDetailsOpen = false,
}) {
  const [detailsOpen, setDetailsOpen] = useState(defaultDetailsOpen);

  const tactical = useMemo(() => (matchEntry ? extractCtsoMatchTacticalProfile(matchEntry) : null), [matchEntry]);
  const elo = useMemo(() => (matchEntry ? resolveMatchEloContext(matchEntry, fiMatchResult) : null), [matchEntry, fiMatchResult]);
  const coreCtx = useMemo(() => (matchEntry ? extractCoreSupplementalContext(coreMatch, matchEntry) : null), [coreMatch, matchEntry]);
  const piCtx = useMemo(() => {
    if (!matchEntry) return null;
    if (piMatchContext && typeof piMatchContext.available === 'boolean') return piMatchContext;
    return extractPiMatchRankingContext(piMatchContext, piIndex, expectedRunId, matchEntry);
  }, [piMatchContext, piIndex, expectedRunId, matchEntry]);

  if (!matchEntry) return null;

  const raw = matchEntry.raw || {};
  const comparisons = raw.comparisons || {};
  const probs = raw.sporting_1x2?.value?.probabilities || {};
  const tcRaw = raw.territorial_control?.value?.raw_operands || {};
  const matchDna = raw.match_dna?.value?.structure || {};
  const l1 = matchEntry.l1Findings?.[0] || null;
  const l1Highlighted = l1 && highlightedFindingId === l1.findingId;

  const homeShort = matchEntry.displayTeams?.HOME || matchEntry.identity?.teams?.HOME || 'V1';
  const awayShort = matchEntry.displayTeams?.AWAY || matchEntry.identity?.teams?.AWAY || 'V2';

  const groupedSpecs = ['Sportif & Classements', 'Opposition & Rendement', 'Justice, Momentum & Combos'].map(
    groupName => ({
      groupName,
      items: CTSO_COMPARISON_SPECS.filter(s => s.group === groupName),
    })
  );

  const l1QualBadges = [];
  const seenQual = new Set();
  for (const ann of l1?.annotations || []) {
    if (ann.qualification && !seenQual.has(ann.qualification)) {
      seenQual.add(ann.qualification);
      l1QualBadges.push(ann.qualification);
    }
  }

  const p1 = typeof probs.PROB_1 === 'number' ? probs.PROB_1 : 0;
  const px = typeof probs.PROB_X === 'number' ? probs.PROB_X : 0;
  const p2 = typeof probs.PROB_2 === 'number' ? probs.PROB_2 : 0;
  const pSum = p1 + px + p2;
  const p1w = pSum > 0 ? (p1 / pSum) * 100 : 33.3;
  const pxw = pSum > 0 ? (px / pSum) * 100 : 33.4;
  const p2w = pSum > 0 ? (p2 / pSum) * 100 : 33.3;

  const justiceComp = comparisons.justice_z_score || {};
  const momentumComp = comparisons.momentum_score || {};
  const justiceFallbacks = Array.isArray(justiceComp.fallback_sides) ? justiceComp.fallback_sides : [];
  const momFallbacks = Array.isArray(momentumComp.fallback_sides) ? momentumComp.fallback_sides : [];
  const rawJusticeStatus = comparisons.raw_justice_status || {};
  const rawMomStatus = comparisons.raw_momentum_status || {};
  const xPtsH = coreCtx?.xPointsSeason?.HOME || null;
  const xPtsA = coreCtx?.xPointsSeason?.AWAY || null;
  const jHomeRaw = rawJusticeStatus.home || null;
  const jAwayRaw = rawJusticeStatus.away || null;
  const mHomeRaw = rawMomStatus.home || null;
  const mAwayRaw = rawMomStatus.away || null;
  const jFbH = justiceFallbacks.includes('HOME');
  const jFbA = justiceFallbacks.includes('AWAY');
  const mFbH = momFallbacks.includes('HOME');
  const mFbA = momFallbacks.includes('AWAY');
  const posTagH = formatJusticePositionDiffTag(jHomeRaw, xPtsH?.positionDiff ?? null);
  const posTagA = formatJusticePositionDiffTag(jAwayRaw, xPtsA?.positionDiff ?? null);
  const comboH = comparisons.canonical_15_combo?.home || null;
  const comboA = comparisons.canonical_15_combo?.away || null;

  const eloSourceBadge = elo?.source === 'FI_NATIVE_WEB' ? 'FI natif' : elo?.source === 'CTSO_ARCHIVED' ? 'CTSO' : null;
  const eloSourceTitle =
    elo?.source === 'FI_NATIVE_WEB'
      ? `Non lié au reçu L1 archivé CTSO (${elo.ctsoReason || 'FI_NOT_BOUND_IN_ARCHIVE'}) — issu de la publication Football Intelligence du run.`
      : elo?.source === 'CTSO_ARCHIVED'
        ? elo.supplementSource
          ? 'Elo lié au reçu L1 CTSO ; moyenne active et écarts complétés depuis FI natif.'
          : 'Elo lié au reçu L1 archivé CTSO.'
        : undefined;

  const sourceTag = (label, title) => (
    <span
      className="px-1 py-px rounded text-[8.5px] font-mono font-semibold normal-case tracking-normal bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30 shrink-0"
      title={title}
    >
      {label}
    </span>
  );

  const renderCombo15Cell = (comboStr, jSt, mSt, jFb, mFb) => {
    const isFb = jFb || mFb;
    if (!jSt && !mSt && !comboStr) return <span className="text-slate-400">—</span>;
    const jText = jSt || String(comboStr || '').split('+')[0]?.trim() || '—';
    const mText = mSt || String(comboStr || '').split('+')[1]?.trim() || '—';
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-x-0.5 gap-y-0 font-sans text-[9px] leading-tight tracking-tight">
        <span className={getJusticeColorClass(jText, jFb)}>{jText}</span>
        <span className="text-slate-400">+</span>
        <span className={getMomentumColorClass(mText, mFb)}>{mText}</span>
        {isFb && (
          <span
            className="px-1 rounded text-[8px] font-mono bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
            title="Zéro de repli FE détecté"
          >
            FB-0
          </span>
        )}
      </span>
    );
  };

  const renderJusticeStatusCell = (jSt, jFb, posTag) => {
    if (!jSt) return <span className="text-slate-400">—</span>;
    return (
      <span
        className={`inline-flex flex-wrap items-center justify-end gap-x-1 font-sans text-[9.5px] leading-tight ${getJusticeColorClass(jSt, jFb)}`}
        title={posTag ? `Statut Justice natif · ${POSITION_DIFF_TOOLTIP}` : 'Statut Justice natif'}
      >
        <span>{formatContextStatusLabel(jSt)}</span>
        {posTag && <span className="font-mono font-semibold text-[9px]">({posTag})</span>}
      </span>
    );
  };

  const renderMomentumCell = (mSt, mFb, score) => {
    if (!mSt && score == null) return <span className="text-slate-400">—</span>;
    return (
      <span className="inline-flex items-center justify-end gap-1 text-[10px]">
        <span className={`font-sans ${getMomentumColorClass(mSt, mFb)}`}>
          {mSt ? formatContextStatusLabel(mSt) : '—'}
        </span>
        {typeof score === 'number' && (
          <>
            <span className="text-slate-400">·</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              {fmtSigned(score, 2)}{mFb ? '*' : ''}
            </span>
          </>
        )}
      </span>
    );
  };

  const ks = coreCtx?.killSwitch || null;
  const anchors = coreCtx?.leagueAnchors || null;
  const hasPiRanking = piCtx?.available && Array.isArray(piCtx.entries) && piCtx.entries.length > 0;
  const piUnavailableLabel =
    piStatus?.status === 'INCOMPATIBLE'
      ? `PI incompatible (${piStatus.reason || 'session'})`
      : piStatus?.status === 'ERROR'
        ? 'PI indisponible (erreur)'
        : piStatus?.status === 'LOADING'
          ? 'Chargement classement PI…'
          : !piCtx?.available && piCtx?.reason && piCtx.reason !== 'ABSENT'
            ? `PI indisponible (${piCtx.reason})`
            : null;

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* En-tête compact */}
      <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Rapports de force
          </h3>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
              V1 {homeShort}
            </span>
            <span className="text-slate-400">vs</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-600 dark:bg-violet-400" />
              V2 {awayShort}
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDetailsOpen(prev => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline shrink-0"
        >
          {detailsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>{detailsOpen ? 'Masquer tableau complet' : 'Tableau bilatéral (17 indicateurs)'}</span>
        </button>
      </div>

      {/* Zone comparative bilatérale homogène (Indicateur | HOME | AWAY) */}
      <div className="px-3.5 py-3 space-y-2.5">
        {/* Bandeau compact 1X2 · V9 avec barre segmentée */}
        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80 px-3 py-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1X2 · V9
            </span>
            <div className="flex items-center gap-3 font-mono tabular-nums font-bold">
              <span className="text-blue-700 dark:text-blue-400">
                <span className="font-sans font-semibold text-[10px] mr-1">V1 {homeShort}</span>
                {formatNativeProb(probs.PROB_1, 1)}
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                <span className="font-sans text-[10px] mr-1">Nul</span>
                {formatNativeProb(probs.PROB_X, 1)}
              </span>
              <span className="text-violet-700 dark:text-violet-400">
                <span className="font-sans font-semibold text-[10px] mr-1">V2 {awayShort}</span>
                {formatNativeProb(probs.PROB_2, 1)}
              </span>
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 flex gap-[2px]">
            <div className="bg-blue-600/85 dark:bg-blue-500/85 h-full rounded-l-full" style={{ width: `${p1w}%` }} />
            <div className="bg-slate-400/70 h-full" style={{ width: `${pxw}%` }} />
            <div className="bg-violet-600/85 dark:bg-violet-500/85 h-full rounded-r-full" style={{ width: `${p2w}%` }} />
          </div>
        </div>

        {/* 2 tableaux bilatéraux équilibrés à 3 colonnes strictement alignées */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
          {/* Panneau gauche : Classements & Elo · Opposition & Forme L5 · Contexte & Motivation */}
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-[38%]" />
                <col className="w-[31%]" />
                <col className="w-[31%]" />
              </colgroup>
              <thead>
                <tr className="bg-white/70 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 text-[9.5px] uppercase tracking-wider">
                  <th className="py-1.5 pl-2.5 pr-2 text-left font-bold text-slate-500 dark:text-slate-400">
                    Indicateur
                  </th>
                  <th className="py-1.5 px-2 text-right font-bold text-blue-700 dark:text-blue-400 truncate" title={homeShort}>
                    V1 · {homeShort}
                  </th>
                  <th className="py-1.5 pl-2.5 pr-2.5 text-right font-bold text-violet-700 dark:text-violet-400 truncate border-l border-slate-200/50 dark:border-slate-800/60" title={awayShort}>
                    V2 · {awayShort}
                  </th>
                </tr>
              </thead>
              <tbody>
                <BilateralSectionRow
                  title="Classements & Elo"
                  badge={eloSourceBadge ? sourceTag(eloSourceBadge, eloSourceTitle) : null}
                />
                <BilateralMetricRow
                  label="Classement général"
                  winner={compareSidePolarity(comparisons.rank_global?.home, comparisons.rank_global?.away, 'lower')}
                  title="Rang le plus bas (ex. #2 vs #20) = meilleur classement général"
                  home={comparisons.rank_global?.home != null ? `#${comparisons.rank_global.home}` : '—'}
                  away={comparisons.rank_global?.away != null ? `#${comparisons.rank_global.away}` : '—'}
                />
                <BilateralMetricRow
                  label="Classement dom. / ext."
                  title="Classements domicile (V1) et extérieur (V2) sur des périmètres distincts — non comparés directement"
                  home={comparisons.rank_home?.home != null ? <span>#{comparisons.rank_home.home}<span className="text-[9px] text-slate-400 font-sans ml-0.5">dom</span></span> : '—'}
                  away={comparisons.rank_away?.away != null ? <span>#{comparisons.rank_away.away}<span className="text-[9px] text-slate-400 font-sans ml-0.5">ext</span></span> : '—'}
                />
                <BilateralMetricRow
                  label="Rang Elo"
                  winner={elo?.available ? compareSidePolarity(elo.rankHome, elo.rankAway, 'lower') : null}
                  title="Rang Elo le plus bas = mieux classé au rating Elo actif"
                  home={elo?.available && elo.rankHome != null ? `#${elo.rankHome}` : '—'}
                  away={elo?.available && elo.rankAway != null ? `#${elo.rankAway}` : '—'}
                />
                <BilateralMetricRow
                  label="Elo pré-match"
                  winner={elo?.available ? compareSidePolarity(elo.ratingHome, elo.ratingAway, 'higher') : null}
                  bar={elo?.available ? <MiniSideBar homeVal={elo.ratingHome} awayVal={elo.ratingAway} title="Part visuelle Elo pré-match V1 vs V2" /> : null}
                  home={<strong>{elo?.available ? formatNativeNumber(elo.ratingHome, 2) : 'Indisponible'}</strong>}
                  away={<strong>{elo?.available ? formatNativeNumber(elo.ratingAway, 2) : 'Indisponible'}</strong>}
                />
                {elo?.available && (typeof elo.activeLeagueMean === 'number' || typeof elo.diffHomeMinusAway === 'number') ? (
                  <tr className="border-b border-slate-200/50 dark:border-slate-800/60 bg-white/40 dark:bg-slate-900/40">
                    <td colSpan={3} className="px-2.5 py-1 text-[9.5px] font-mono text-slate-500 dark:text-slate-400">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <span className="font-sans">Réf. active championnat :</span>{' '}
                          <strong className="text-slate-700 dark:text-slate-300">{typeof elo.activeLeagueMean === 'number' ? formatNativeNumber(elo.activeLeagueMean, 2) : '—'}</strong>
                        </span>
                        {typeof elo.diffHomeMinusAway === 'number' && (
                          <span>
                            <span className="font-sans">Δ (H − A) :</span>{' '}
                            <strong className="text-slate-700 dark:text-slate-300">{fmtSigned(elo.diffHomeMinusAway, 2)}</strong>
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : !elo?.available ? (
                  <tr className="border-b border-slate-200/50 dark:border-slate-800/60 bg-white/40 dark:bg-slate-900/40">
                    <td colSpan={3} className="px-2.5 py-1 text-[9.5px] font-mono text-slate-400 truncate" title={elo?.reason || undefined}>
                      {elo?.reason || 'Elo non publié'}
                    </td>
                  </tr>
                ) : null}

                <BilateralSectionRow
                  title="Opposition & Forme L5"
                  badge={eloSourceBadge && elo?.oppL5Home != null ? sourceTag(eloSourceBadge, eloSourceTitle) : null}
                  right={<span className="font-mono font-normal text-slate-400">n=5</span>}
                />
                <BilateralMetricRow
                  label="Points L5"
                  winner={compareSidePolarity(tactical?.formLast5Pts?.HOME, tactical?.formLast5Pts?.AWAY, 'higher')}
                  bar={<MiniSideBar homeVal={tactical?.formLast5Pts?.HOME} awayVal={tactical?.formLast5Pts?.AWAY} title="Comparaison visuelle Points L5" />}
                  home={tactical?.formLast5Pts?.HOME != null ? <strong>{tactical.formLast5Pts.HOME} pts</strong> : '—'}
                  away={tactical?.formLast5Pts?.AWAY != null ? <strong>{tactical.formLast5Pts.AWAY} pts</strong> : '—'}
                />
                <BilateralMetricRow
                  label="PPG global"
                  winner={compareSidePolarity(comparisons.ppg_global?.home, comparisons.ppg_global?.away, 'higher')}
                  home={formatNativeNumber(comparisons.ppg_global?.home, 2)}
                  away={formatNativeNumber(comparisons.ppg_global?.away, 2)}
                />
                <BilateralMetricRow
                  label="PPG lieu (dom. / ext.)"
                  winner={compareSidePolarity(comparisons.ppg_at_venue?.home, comparisons.ppg_at_venue?.away, 'higher')}
                  home={formatNativeNumber(comparisons.ppg_at_venue?.home, 2)}
                  away={formatNativeNumber(comparisons.ppg_at_venue?.away, 2)}
                />
                <BilateralMetricRow
                  label="Elo adversaires L5"
                  title="Niveau moyen des 5 derniers adversaires (indicateur descriptif de difficulté du calendrier)"
                  home={typeof elo?.oppL5Home === 'number' ? formatNativeNumber(elo.oppL5Home, 2) : '—'}
                  away={typeof elo?.oppL5Away === 'number' ? formatNativeNumber(elo.oppL5Away, 2) : '—'}
                />
                <BilateralMetricRow
                  label="Calendrier vs moy."
                  title="Écart entre Elo moyen des adversaires L5 et la moyenne active du championnat"
                  home={typeof elo?.scheduleDiffHome === 'number' ? fmtSigned(elo.scheduleDiffHome, 2) : '—'}
                  away={typeof elo?.scheduleDiffAway === 'number' ? fmtSigned(elo.scheduleDiffAway, 2) : '—'}
                />

                <BilateralSectionRow
                  title="Contexte & Motivation"
                  right={ks?.active ? (
                    <span className="inline-flex items-center gap-0.5 px-1 py-px rounded text-[8.5px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                      <ShieldAlert size={9} />
                      KS
                    </span>
                  ) : null}
                />
                <BilateralMetricRow
                  label="Objectif sportif"
                  mono={false}
                  home={<span className="text-[9px] font-mono font-semibold text-slate-700 dark:text-slate-200 tracking-tight">{formatObjectiveLabel(tactical?.objective?.HOME)}</span>}
                  away={<span className="text-[9px] font-mono font-semibold text-slate-700 dark:text-slate-200 tracking-tight">{formatObjectiveLabel(tactical?.objective?.AWAY)}</span>}
                />
                <BilateralMetricRow
                  label="Indice motivation"
                  home={formatNativeNumber(tactical?.motivation?.HOME, 3)}
                  away={formatNativeNumber(tactical?.motivation?.AWAY, 3)}
                />
                <tr className="bg-white/40 dark:bg-slate-900/40">
                  <td colSpan={3} className="px-2.5 py-1 text-[9.5px] font-mono text-slate-500 dark:text-slate-400 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <span className="font-sans">Ouverture (CTSO) :</span>{' '}
                        <strong className="text-slate-700 dark:text-slate-300">
                          {tactical?.openness ? `${formatNativeNumber(tactical.openness.index, 2)} (z=${fmtSigned(tactical.openness.zScore, 2)})` : '—'}
                        </strong>
                      </span>
                      {ks && (
                        <span>
                          <span className="font-sans">Seuil KS :</span>{' '}
                          <strong className="text-slate-700 dark:text-slate-300">
                            {formatNativeNumber(ks.threshold, 2)} (marge {fmtSigned(ks.margin, 2)})
                          </strong>
                        </span>
                      )}
                    </div>
                    {elo?.rivalry?.rivalry_name && (
                      <div className="text-amber-700 dark:text-amber-300 font-sans truncate">
                        Rivalité : {elo.rivalry.rivalry_name}
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Panneau droit : Justice, Momentum & Combos 15 · Territoire & Tactique (CTSO) */}
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-[34%]" />
                <col className="w-[33%]" />
                <col className="w-[33%]" />
              </colgroup>
              <thead>
                <tr className="bg-white/70 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 text-[9.5px] uppercase tracking-wider">
                  <th className="py-1.5 pl-2.5 pr-2 text-left font-bold text-slate-500 dark:text-slate-400">
                    Indicateur
                  </th>
                  <th className="py-1.5 px-2 text-right font-bold text-blue-700 dark:text-blue-400 truncate" title={homeShort}>
                    V1 · {homeShort}
                  </th>
                  <th className="py-1.5 pl-2.5 pr-2.5 text-right font-bold text-violet-700 dark:text-violet-400 truncate border-l border-slate-200/50 dark:border-slate-800/60" title={awayShort}>
                    V2 · {awayShort}
                  </th>
                </tr>
              </thead>
              <tbody>
                <BilateralSectionRow
                  title="Justice, Momentum & Combos 15"
                  right={<span className="font-mono font-normal text-slate-400">ancré 0</span>}
                />
                <BilateralMetricRow
                  label="Combo 15"
                  mono={false}
                  home={renderCombo15Cell(comboH, jHomeRaw, mHomeRaw, jFbH, mFbH)}
                  away={renderCombo15Cell(comboA, jAwayRaw, mAwayRaw, jFbA, mFbA)}
                />
                <BilateralMetricRow
                  label="Statut Justice"
                  mono={false}
                  home={renderJusticeStatusCell(jHomeRaw, jFbH, posTagH)}
                  away={renderJusticeStatusCell(jAwayRaw, jFbA, posTagA)}
                />
                <BilateralMetricRow
                  label="Score Justice (z)"
                  home={<span>{fmtSigned(justiceComp.home, 2)}{jFbH ? '*' : ''}</span>}
                  away={<span>{fmtSigned(justiceComp.away, 2)}{jFbA ? '*' : ''}</span>}
                />
                <BilateralMetricRow
                  label="Écart de position"
                  note={sourceTag('Core V9', POSITION_DIFF_TOOLTIP)}
                  title={POSITION_DIFF_TOOLTIP}
                  home={typeof xPtsH?.positionDiff === 'number' ? `${xPtsH.positionDiff > 0 ? '+' : ''}${xPtsH.positionDiff} pl.` : '—'}
                  away={typeof xPtsA?.positionDiff === 'number' ? `${xPtsA.positionDiff > 0 ? '+' : ''}${xPtsA.positionDiff} pl.` : '—'}
                />
                <BilateralMetricRow
                  label="Écart xPts − Pts"
                  note={sourceTag('Core V9', POINTS_DIFF_TOOLTIP)}
                  title={POINTS_DIFF_TOOLTIP}
                  home={typeof xPtsH?.pointsDiff === 'number' ? fmtSigned(xPtsH.pointsDiff, 2) : '—'}
                  away={typeof xPtsA?.pointsDiff === 'number' ? fmtSigned(xPtsA.pointsDiff, 2) : '—'}
                />
                <BilateralMetricRow
                  label="Momentum"
                  mono={false}
                  home={renderMomentumCell(mHomeRaw, mFbH, momentumComp.home)}
                  away={renderMomentumCell(mAwayRaw, mFbA, momentumComp.away)}
                />
                {tactical?.trgXgL5 && (
                  <BilateralMetricRow
                    label="xG L5 Δ (CTSO)"
                    home={fmtSigned(tactical.trgXgL5.HOME?.xgDiff, 2)}
                    away={fmtSigned(tactical.trgXgL5.AWAY?.xgDiff, 2)}
                  />
                )}
                {piCtx?.xptsL5 && (
                  <BilateralMetricRow
                    label="xPts L5 WMA (PI)"
                    home={formatNativeNumber(piCtx.xptsL5.HOME?.wma, 2)}
                    away={formatNativeNumber(piCtx.xptsL5.AWAY?.wma, 2)}
                  />
                )}

                <BilateralSectionRow
                  title="Territoire & Tactique (CTSO)"
                  right={
                    <div className="w-20 h-1.5 rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 flex gap-[2px] shrink-0" title="Répartition visuelle Field Tilt L5">
                      <div className="bg-blue-600/85 dark:bg-blue-500/85 h-full rounded-l-full" style={{ width: `${sharePct(tcRaw.home_field_tilt_l5, tcRaw.away_field_tilt_l5)}%` }} />
                      <div className="bg-violet-600/85 dark:bg-violet-500/85 h-full rounded-r-full flex-1" />
                    </div>
                  }
                />
                <BilateralMetricRow
                  label="Field Tilt L5"
                  winner={compareSidePolarity(tcRaw.home_field_tilt_l5, tcRaw.away_field_tilt_l5, 'higher')}
                  home={formatNativeNumber(tcRaw.home_field_tilt_l5, 1)}
                  away={formatNativeNumber(tcRaw.away_field_tilt_l5, 1)}
                />
                <BilateralMetricRow
                  label="Possession"
                  winner={tactical?.possession ? compareSidePolarity(tactical.possession.HOME, tactical.possession.AWAY, 'higher') : null}
                  bar={tactical?.possession ? <MiniSideBar homeVal={tactical.possession.HOME} awayVal={tactical.possession.AWAY} title="Répartition visuelle possession" /> : null}
                  home={tactical?.possession ? `${formatNativeNumber(tactical.possession.HOME, 1)}%` : '—'}
                  away={tactical?.possession ? `${formatNativeNumber(tactical.possession.AWAY, 1)}%` : '—'}
                />
                <BilateralMetricRow
                  label="Passes réussies"
                  winner={tactical?.possession ? compareSidePolarity(tactical.possession.passAccHome, tactical.possession.passAccAway, 'higher') : null}
                  home={tactical?.possession ? `${formatNativeNumber(tactical.possession.passAccHome, 1)}%` : '—'}
                  away={tactical?.possession ? `${formatNativeNumber(tactical.possession.passAccAway, 1)}%` : '—'}
                />
                <BilateralMetricRow
                  label="PPDA L5 (pressing)"
                  winner={tactical?.pressing ? compareSidePolarity(tactical.pressing.ppdaHome, tactical.pressing.ppdaAway, 'lower') : null}
                  title="PPDA plus bas = pressing plus intense (moins de passes adverses par action défensive)"
                  home={tactical?.pressing ? formatNativeNumber(tactical.pressing.ppdaHome, 2) : '—'}
                  away={tactical?.pressing ? formatNativeNumber(tactical.pressing.ppdaAway, 2) : '—'}
                />
                <BilateralMetricRow
                  label="Pénétration surface"
                  winner={tactical?.penetration ? compareSidePolarity(tactical.penetration.HOME?.boxShareL5, tactical.penetration.AWAY?.boxShareL5, 'higher') : null}
                  home={tactical?.penetration ? formatNativeProb(tactical.penetration.HOME?.boxShareL5, 0) : '—'}
                  away={tactical?.penetration ? formatNativeProb(tactical.penetration.AWAY?.boxShareL5, 0) : '—'}
                />
                <BilateralMetricRow
                  label="Defensive Shield xGA"
                  winner={tactical?.defensiveShield ? compareSidePolarity(tactical.defensiveShield.xgaHome, tactical.defensiveShield.xgaAway, 'lower') : null}
                  title="xGA concédé plus bas = solidité défensive supérieure"
                  home={tactical?.defensiveShield ? formatNativeNumber(tactical.defensiveShield.xgaHome, 2) : '—'}
                  away={tactical?.defensiveShield ? formatNativeNumber(tactical.defensiveShield.xgaAway, 2) : '—'}
                />
              </tbody>
            </table>
          </div>
        </div>

        {/* Axe 2 — Multipliers Matrix (H2H · Goals L4) & Tactical Context (Core V9) */}
        {(coreCtx?.multipliers || coreCtx?.tacticalFlags || ks) && (() => {
          const mult = coreCtx?.multipliers || null;
          const flags = coreCtx?.tacticalFlags || null;
          const opennessVal = flags?.matchOpennessIndex ?? tactical?.openness?.index ?? null;
          const opennessMedian = ks?.medianOpenness ?? null;
          const pairedRows = mult
            ? [
                { id: 'trg', label: 'TRG (Quality)', note: 'intègre justice_z + xG L5', home: mult.trg.home, away: mult.trg.away },
                { id: 'pressing', label: 'Pressing', note: 'opérande : PPDA L5', home: mult.pressing.home, away: mult.pressing.away },
                { id: 'conversion', label: 'Conversion', note: null, home: mult.conversion.home, away: mult.conversion.away },
                { id: 'free_kicks', label: 'Free Kicks', note: '≡ Set Piece Mismatch L4', home: mult.freeKicks.home, away: mult.freeKicks.away },
                { id: 'trajectory', label: 'Trajectory', note: 'dynamique xPts', home: mult.trajectory.home, away: mult.trajectory.away },
              ]
            : [];

          return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
              {/* Multipliers Matrix (H2H) — Référence fonctionnelle TabCalibration.jsx */}
              <div className="xl:col-span-7 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
                <div className="px-2.5 py-1.5 bg-white/70 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 min-w-0">
                    <Sigma size={12} className="text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                      Multipliers Matrix (H2H)
                    </span>
                    <span className="px-1 py-px rounded text-[8.5px] font-mono font-semibold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 shrink-0">
                      Moteur V9 · Goals L4
                    </span>
                  </div>
                  <span className="text-[9.5px] font-mono text-slate-400">
                    Neutre = 1.0000
                  </span>
                </div>

                {mult ? (
                  <>
                    <table className="w-full border-collapse table-fixed">
                      <colgroup>
                        <col className="w-[34%]" />
                        <col className="w-[33%]" />
                        <col className="w-[33%]" />
                      </colgroup>
                      <thead>
                        <tr className="bg-slate-100/70 dark:bg-slate-900/50 border-b border-slate-200/70 dark:border-slate-800 text-[9px] uppercase tracking-wider">
                          <th className="py-1 pl-2.5 pr-2 text-left font-bold text-slate-500 dark:text-slate-400">
                            Multiplicateur consommé
                          </th>
                          <th className="py-1 px-2 text-right font-bold text-blue-700 dark:text-blue-400 truncate">
                            V1 · {homeShort}
                          </th>
                          <th className="py-1 pl-2.5 pr-2.5 text-right font-bold text-violet-700 dark:text-violet-400 truncate border-l border-slate-200/50 dark:border-slate-800/60">
                            V2 · {awayShort}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {pairedRows.map(row => (
                          <tr
                            key={row.id}
                            className="border-b border-slate-200/50 dark:border-slate-800/60 last:border-b-0"
                            title={row.note ? `${row.label} — ${row.note}` : row.label}
                          >
                            <td className="py-1.5 pl-2.5 pr-2 align-middle">
                              <div className="text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 leading-tight">
                                {row.label}
                              </div>
                              {row.note && (
                                <div className="text-[9px] font-mono text-slate-400 leading-tight">
                                  {row.note}
                                </div>
                              )}
                            </td>
                            {[
                              { val: row.home, side: 'HOME' },
                              { val: row.away, side: 'AWAY' },
                            ].map(({ val, side }) => {
                              const offset = multOffsetPct(val);
                              const isAmp = typeof val === 'number' && val > 1.0005;
                              const isAtt = typeof val === 'number' && val < 0.9995;
                              return (
                                <td
                                  key={side}
                                  className={`py-1.5 px-2.5 text-right align-middle font-mono tabular-nums ${
                                    side === 'AWAY' ? 'border-l border-slate-200/50 dark:border-slate-800/60' : ''
                                  }`}
                                >
                                  <div className="flex items-center justify-end gap-1.5">
                                    <span className={`text-[10.5px] ${multiplierToneClass(val)}`}>
                                      {typeof val === 'number' ? val.toFixed(4) : '—'}
                                    </span>
                                    {typeof val === 'number' && (
                                      <span className="text-[9px] text-slate-400 w-[34px] text-right">
                                        {fmtMultDeltaPct(val)}
                                      </span>
                                    )}
                                  </div>
                                  {typeof val === 'number' && (
                                    <div className="mt-0.5 h-1 w-full rounded-full bg-slate-200/70 dark:bg-slate-800 relative overflow-hidden">
                                      <span className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-400/70" />
                                      {(isAmp || isAtt) && (
                                        <span
                                          className={`absolute top-0 bottom-0 rounded-full ${isAmp ? 'bg-sky-500/80' : 'bg-orange-500/80'}`}
                                          style={
                                            isAmp
                                              ? { left: '50%', width: `${offset}%` }
                                              : { right: '50%', width: `${offset}%` }
                                          }
                                        />
                                      )}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {/* Facteurs structurels uniques */}
                    <div className="px-2.5 py-1.5 bg-white/50 dark:bg-slate-900/50 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[9.5px] font-mono text-slate-500 dark:text-slate-400">
                      <span className="font-sans text-[9px] uppercase tracking-wider font-semibold text-slate-400">
                        Structurels :
                      </span>
                      <span>
                        Fortress <strong className={multiplierToneClass(mult.homeFortress)}>{mult.homeFortress != null ? mult.homeFortress.toFixed(4) : '—'}</strong>
                      </span>
                      <span>
                        Def. Shield <strong className={multiplierToneClass(mult.defensiveShield)}>{mult.defensiveShield != null ? mult.defensiveShield.toFixed(4) : '—'}</strong>
                      </span>
                      <span>
                        Eff. Bias <strong className={multiplierToneClass(mult.efficiencyBiasCorrection)}>{mult.efficiencyBiasCorrection != null ? mult.efficiencyBiasCorrection.toFixed(4) : '—'}</strong>
                      </span>
                      {(mult.lambdaHome != null || mult.lambdaAway != null) && (
                        <span>
                          λ Goals <strong className="text-slate-700 dark:text-slate-200">{mult.lambdaHome != null ? mult.lambdaHome.toFixed(2) : '—'} / {mult.lambdaAway != null ? mult.lambdaAway.toFixed(2) : '—'}</strong>
                        </span>
                      )}
                      {mult.rhoDynamic != null && (
                        <span>
                          ρ dyn <strong className="text-slate-700 dark:text-slate-200">{mult.rhoDynamic.toFixed(4)}</strong>
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="px-3 py-2.5 text-[10.5px] font-mono text-slate-400">
                    Calibration_Diagnostics indisponible pour cette rencontre.
                  </div>
                )}
              </div>

              {/* Tactical Context & Signals — Référence fonctionnelle TabTactical.jsx */}
              <div className="xl:col-span-5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
                <div className="px-2.5 py-1.5 bg-white/70 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 min-w-0">
                    <Activity size={12} className="text-teal-600 dark:text-teal-400 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                      Tactical Context
                    </span>
                  </div>
                  <span className="px-1 py-px rounded text-[8.5px] font-mono font-semibold bg-teal-500/12 text-teal-700 dark:text-teal-300 border border-teal-500/30 shrink-0">
                    Descriptif ≠ ×
                  </span>
                </div>

                <div className="p-2.5 space-y-2">
                  {/* Match Openness Index & Référence championnat */}
                  <div className="rounded-md bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-2.5 py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        Match Openness Index
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span>
                          Réf. Ligue (médiane) : <strong className="text-slate-700 dark:text-slate-200">{opennessMedian != null ? opennessMedian.toFixed(2) : '—'}</strong>
                        </span>
                        {tactical?.openness?.zScore != null && (
                          <span>z = {fmtSigned(tactical.openness.zScore, 2)}</span>
                        )}
                      </div>
                      {ks && (
                        <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                          Seuil KS : {formatNativeNumber(ks.threshold, 2)} · marge {fmtSigned(ks.margin, 2)}
                          {ks.active && (
                            <span className="ml-1.5 px-1 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-bold">
                              KS ACTIF
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xl font-black text-slate-900 dark:text-slate-100 leading-none">
                        {opennessVal != null ? opennessVal.toFixed(2) : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Wastefulness Scores HOME / AWAY */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[9.5px]">
                      <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Wastefulness Scores
                      </span>
                      <span className="text-slate-400 italic">Inefficacité relative</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: `V1 · ${homeShort}`, val: flags?.wastefulnessHome, tone: 'text-blue-700 dark:text-blue-400' },
                        { label: `V2 · ${awayShort}`, val: flags?.wastefulnessAway, tone: 'text-violet-700 dark:text-violet-400' },
                      ].map(w => (
                        <div
                          key={w.label}
                          className="rounded-md bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 text-center"
                        >
                          <div className={`text-[9.5px] font-bold truncate ${w.tone}`}>{w.label}</div>
                          <div className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
                            typeof w.val === 'number' && w.val > 0
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}>
                            {typeof w.val === 'number' ? w.val.toFixed(3) : '—'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* False Favorite (descriptif) */}
                  {flags?.isFalseFavorite ? (
                    <div className="rounded-md border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] text-rose-700 dark:text-rose-300">
                      <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider">
                        <ShieldAlert size={12} />
                        False Favorite Alert
                      </span>
                      <span className="font-mono font-bold">
                        {flags.falseFavoriteScore != null ? flags.falseFavoriteScore.toFixed(2) : '—'}
                      </span>
                    </div>
                  ) : flags?.falseFavoriteScore != null ? (
                    <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400 px-0.5">
                      <span className="font-sans">False Favorite Score</span>
                      <span>{flags.falseFavoriteScore.toFixed(2)} (inactif)</span>
                    </div>
                  ) : null}

                  <p className="text-[9px] text-slate-400 leading-snug pt-0.5 border-t border-slate-200/60 dark:border-slate-800">
                    Indicateurs descriptifs contextuels issus de Core V9 (non consommés comme multiplicateurs multiplicatifs directs dans Goals L4).
                  </p>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Bandeau comparatif des 4 familles + Références championnat Core V9 + Rang PI Total */}
      <div className="px-3.5 pb-2.5 space-y-2">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
          {CTSO_FAMILIES.map(famCode => {
            const fObj = matchEntry.familiesByCode?.[famCode];
            const homeLam = fObj?.lambda?.HOME?.native;
            const awayLam = fObj?.lambda?.AWAY?.native;
            const totalLam = fObj?.mechanisms?.total_and_duel?.value?.published_lambda ?? null;
            const lamLeft = sharePct(homeLam, awayLam);
            const nd = fObj?.native_dominance;
            const isNotProduced = nd?.status === 'NOT_PRODUCED';
            const pHome = nd?.observation?.p_home;
            const pComp = nd?.observation?.p_home_complement;
            const h2hLeft = sharePct(pHome, pComp);
            const expList = matchEntry.expertisedByFamily?.[famCode] || [];
            const retainedCount = expList.filter(e =>
              classifyConclusionStance((e.l4Finding || e.l3Finding)?.text?.conclusion) === 'retained'
            ).length;
            const isActive = activeFamily === famCode;
            const anchorText = formatAnchorShort(famCode, anchors?.[famCode]);
            const piEntry = piCtx?.entriesByFamily?.[famCode] || null;

            const Wrapper = onSelectFamily ? 'button' : 'div';
            return (
              <Wrapper
                key={famCode}
                {...(onSelectFamily ? { type: 'button', onClick: () => onSelectFamily(famCode) } : {})}
                className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  isActive
                    ? 'border-sky-500 bg-sky-500/[0.08] dark:bg-sky-500/[0.12]'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`text-[11px] font-bold ${isActive ? 'text-sky-700 dark:text-sky-300' : 'text-slate-800 dark:text-slate-200'}`}>
                    {CTSO_FAMILY_LABELS[famCode]}
                  </span>
                  {retainedCount > 0 ? (
                    <span className="px-1.5 py-0.2 rounded-full text-[9.5px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      {retainedCount} ret.
                    </span>
                  ) : (
                    <span className="text-[9.5px] font-mono text-slate-400">
                      {expList.length} expr.
                    </span>
                  )}
                </div>

                {/* Lambda H vs A + Total */}
                <div className="space-y-0.5 mb-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 dark:text-slate-300">
                    <span>{formatNativeNumber(homeLam, 1)}</span>
                    <span className="text-[9px] text-slate-400">
                      λ{totalLam != null ? ` (${formatNativeNumber(totalLam, 1)})` : ''}
                    </span>
                    <span>{formatNativeNumber(awayLam, 1)}</span>
                  </div>
                  <div className="h-1 w-full rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 flex gap-[2px]">
                    <div className="bg-emerald-500/80 h-full rounded-l-full" style={{ width: `${lamLeft}%` }} />
                    <div className="bg-sky-500/75 h-full rounded-r-full flex-1" />
                  </div>
                </div>

                {/* Label binaire H2H (ou NOT_PRODUCED) */}
                {isNotProduced ? (
                  <div className="text-[9.5px] font-mono text-slate-400 dark:text-slate-500">
                    H2H : NOT_PRODUCED
                  </div>
                ) : (
                  <div className="space-y-0.5" title="Label binaire natif H2H (victoire stricte et égalité distinctes)">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      <span>{formatNativeProb(pHome, 0)}</span>
                      <span className="text-[9px] text-slate-400 uppercase">Label H2H</span>
                      <span>{formatNativeProb(pComp, 0)}</span>
                    </div>
                    <div className="h-1 w-full rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 flex gap-[2px]">
                      <div className="bg-emerald-500/60 h-full rounded-l-full" style={{ width: `${h2hLeft}%` }} />
                      <div className="bg-sky-500/60 h-full rounded-r-full flex-1" />
                    </div>
                  </div>
                )}

                {/* Ancre ligue Core V9 & Rang PI Total */}
                {(anchorText || piEntry) && (
                  <div className="mt-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-1 text-[9.5px] font-mono">
                    {anchorText && (
                      <span className="text-slate-500 dark:text-slate-400" title="Référence championnat Core V9">
                        {anchorText}
                      </span>
                    )}
                    {piEntry && (
                      <span
                        className="px-1 rounded bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 font-semibold"
                        title="Classement analytique Prediction Engine Total uniquement (ANALYTICAL_PRIORITY_ONLY)"
                      >
                        #{piEntry.rank} {piEntry.direction} {formatNativeProb(piEntry.probability, 1)}
                      </span>
                    )}
                  </div>
                )}
              </Wrapper>
            );
          })}
        </div>

        {/* Synthèse compacte Prediction Engine — Classement analytique Total */}
        {hasPiRanking ? (
          <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.07] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mr-1">
                Prediction Engine · Total
              </span>
              <span className="px-1.5 py-0.2 rounded font-mono text-[9px] border border-indigo-500/30 text-indigo-600 dark:text-indigo-300">
                ANALYTICAL_PRIORITY_ONLY
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono">
              {piCtx.entries.map(e => (
                <span
                  key={e.family}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                  title={`Référence ${e.referenceConvention || '—'} : ${e.leagueAnchor ?? '—'} (seuil ${e.direction === 'UNDER' ? `≤ ${e.underMaxCount}` : `≥ ${e.overMinCount}`})`}
                >
                  <strong className="text-indigo-700 dark:text-indigo-300">#{e.rank}</strong>
                  <span>{CTSO_FAMILY_LABELS[e.family] || e.family}</span>
                  <span className="text-slate-500">{e.direction}</span>
                  <span className="font-bold">{formatNativeProb(e.probability, 1)}</span>
                  {typeof e.leagueAnchor === 'number' && (
                    <span className="text-[9.5px] text-slate-400">
                      (réf. {formatNativeNumber(e.leagueAnchor, 2)})
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        ) : piUnavailableLabel ? (
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-3 py-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
            Classement Prediction Engine : {piUnavailableLabel}
          </div>
        ) : null}
      </div>

      {/* Axe 3 — Conclusion globale LLM (CTSO · L1) visuellement distincte des données natives */}
      <div
        className={`mx-3.5 mb-3 rounded-lg border border-l-[3px] px-3.5 py-2.5 transition-colors ${
          l1Highlighted
            ? 'border-sky-500 border-l-sky-500 bg-sky-500/10 ring-1 ring-sky-500/40'
            : 'border-indigo-500/25 border-l-indigo-500 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.08]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <MessageSquareQuote size={13} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
              Conclusion CTSO · L1
            </span>
            <span className="px-1.5 py-px rounded text-[8.5px] font-mono font-semibold border border-indigo-500/30 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">
              Jugement LLM · Scellé
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {l1QualBadges.map(q => {
              const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
              return (
                <span
                  key={q}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${qualToneClass(meta.tone)}`}
                >
                  {meta.label}
                </span>
              );
            })}
            {(l1?.annotations || [])
              .filter(a => a.phenomenon === 'alternance' || a.phenomenon === 'amplitude')
              .map(a => (
                <span
                  key={a.annotationId}
                  className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                >
                  {CTSO_PHENOMENA_META[a.phenomenon]?.label || a.phenomenon}
                </span>
              ))}
          </div>
        </div>

        {l1 ? (
          <div className="space-y-1.5">
            <p className="text-xs leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
              {l1.text?.conclusion}
            </p>
            {l1.text?.contradictions?.length > 0 && (
              <div className="rounded-md border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1.5 space-y-0.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Contradictions signalées (L1)
                </div>
                {l1.text.contradictions.map((c, idx) => (
                  <div key={idx} className="text-[11px] text-slate-700 dark:text-slate-300 flex gap-1.5 leading-snug">
                    <AlertCircle size={11} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>{c.text}</span>
                  </div>
                ))}
              </div>
            )}
            {l1.text?.uncertainty && (
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 leading-snug">
                <span className="font-semibold uppercase tracking-wide text-[9px] text-slate-400 shrink-0 mt-0.5">
                  Limite :
                </span>
                <span>{l1.text.uncertainty}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rencontre en statut <span className="font-mono font-semibold">{matchEntry.selectionStatus}</span> — aucun constat L1–L4 scellé dans cette génération ; les repères natifs et le catalogue L0 restent intégralement consultables.
          </p>
        )}
      </div>

      {/* Approfondissement progressif : tableau bilatéral natif (17 indicateurs) + DNA */}
      {detailsOpen && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-1.5 pr-3 text-left font-semibold">Indicateur natif</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{homeShort}</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{awayShort}</th>
                  <th className="py-1.5 pl-2 text-right font-semibold">Δ (H − A)</th>
                </tr>
              </thead>
              <tbody>
                {groupedSpecs.map(group => (
                  <React.Fragment key={group.groupName}>
                    <tr className="bg-slate-50/80 dark:bg-slate-950/50">
                      <td
                        colSpan={4}
                        className="py-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                      >
                        {group.groupName}
                      </td>
                    </tr>
                    {group.items.map(spec => {
                      const entry = comparisons[spec.key];
                      if (!entry) return null;
                      const fallbacks = Array.isArray(entry.fallback_sides) ? entry.fallback_sides : [];
                      let homeVal = entry.home;
                      let awayVal = entry.away;
                      let deltaVal = entry.home_minus_away;
                      let fromFiNative = false;

                      // Complète explicitement les champs Elo/FI si CTSO n'est pas lié dans l'archive
                      if ((homeVal === null || awayVal === null) && elo?.source === 'FI_NATIVE_WEB') {
                        if (spec.key === 'rating_pre_match') {
                          homeVal = elo.ratingHome; awayVal = elo.ratingAway; deltaVal = elo.diffHomeMinusAway; fromFiNative = true;
                        } else if (spec.key === 'rank_in_league') {
                          homeVal = elo.rankHome; awayVal = elo.rankAway; deltaVal = homeVal != null && awayVal != null ? homeVal - awayVal : null; fromFiNative = true;
                        } else if (spec.key === 'opp_strength_l5_avg') {
                          homeVal = elo.oppL5Home; awayVal = elo.oppL5Away; deltaVal = homeVal != null && awayVal != null ? homeVal - awayVal : null; fromFiNative = true;
                        } else if (spec.key === 'n_opponents_observed') {
                          homeVal = elo.nOppHome; awayVal = elo.nOppAway; deltaVal = homeVal != null && awayVal != null ? homeVal - awayVal : null; fromFiNative = true;
                        }
                      }

                      return (
                        <tr
                          key={spec.key}
                          className="border-b border-slate-200/50 dark:border-slate-800/60 last:border-b-0"
                        >
                          <td className="py-1.5 pr-3 text-slate-700 dark:text-slate-300">
                            <span>{spec.label}</span>
                            {fromFiNative && (
                              <span
                                className="ml-1.5 px-1 py-0.2 rounded text-[9px] font-mono bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30"
                                title={eloSourceTitle}
                              >
                                FI natif
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {formatComparisonOperand(homeVal, spec.format)}
                            {fallbacks.includes('HOME') && (
                              <span className="ml-1 px-1 py-0.2 rounded text-[9px] bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                fallback 0
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {formatComparisonOperand(awayVal, spec.format)}
                            {fallbacks.includes('AWAY') && (
                              <span className="ml-1 px-1 py-0.2 rounded text-[9px] bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                fallback 0
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 pl-2 text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {fallbacks.length > 0
                              ? '—'
                              : formatNativeDelta(deltaVal, entry.unit)}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-[11px]">
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Contrôle territorial (natif)
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-slate-800 dark:text-slate-200">
                <span className="text-slate-500 font-sans">Field Tilt L5</span>
                <span className="text-right">
                  {formatNativeNumber(tcRaw.home_field_tilt_l5, 1)} vs {formatNativeNumber(tcRaw.away_field_tilt_l5, 1)}
                </span>
                <span className="text-slate-500 font-sans">Touches surface L5</span>
                <span className="text-right">
                  {formatNativeNumber(tcRaw.home_touches_opp_box_l5_wma_league, 2)} vs {formatNativeNumber(tcRaw.away_touches_opp_box_l5_wma_league, 2)}
                </span>
                <span className="text-slate-500 font-sans">Touches surface saison</span>
                <span className="text-right">
                  {formatNativeNumber(tcRaw.home_touches_opp_box_season, 2)} vs {formatNativeNumber(tcRaw.away_touches_opp_box_season, 2)}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Match DNA &amp; Régimes coexistants
              </div>
              <div className="flex flex-wrap gap-1">
                {matchDna.domination_pattern && (
                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] border border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300">
                    {matchDna.domination_pattern}
                  </span>
                )}
                {(matchDna.coexisting_global_regimes || []).map(reg => (
                  <span
                    key={reg}
                    className="px-1.5 py-0.5 rounded font-mono text-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                  >
                    {reg}
                  </span>
                ))}
                {!matchDna.domination_pattern && !(matchDna.coexisting_global_regimes || []).length && (
                  <span className="text-slate-400">Non renseigné</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
