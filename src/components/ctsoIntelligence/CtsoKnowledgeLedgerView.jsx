import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  List,
  MessageSquareQuote,
} from 'lucide-react';
import {
  CTSO_FAMILY_LABELS,
  CTSO_INITIAL_FILTERS,
  CTSO_PHENOMENA_META,
  CTSO_QUALIFICATIONS_META,
  CTSO_SERIES_CHANGE_META,
  CTSO_STANCE_LABELS,
  formatExpressionLabel,
} from '../../utils/ctsoIntelligenceSelectors';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';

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

function stanceChipClass(stance) {
  if (stance === 'retained') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (stance === 'abstention') {
    return 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600';
  }
  return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30';
}

function friendlyLevelLabel(unit) {
  if (unit === 'l1') return 'Rapport global';
  if (unit === 'l2') return 'Mécanismes famille';
  if (unit === 'l3') return 'Jugement initial';
  if (unit === 'l4') return 'Conclusion finale';
  return unit;
}

const FEATURED_QUALIFICATIONS = [
  'dominance_corroboree',
  'dominance_fragilisee',
  'dominance_contredite',
  'equilibre',
  'contradiction',
  'resistance',
  'convergence',
  'interaction',
];

const FEATURED_PHENOMENA = [
  'expansion',
  'compression',
  'suppression',
  'resistance',
  'dilution',
  'compensation',
  'interaction',
  'atteinte_lambda',
  'depassement_lambda',
];

const DISCOVERY_THEMES = [
  {
    id: 'ALL',
    label: 'Tout explorer',
    predicate: () => true,
  },
  {
    id: 'DOMINANCE',
    label: 'Dominances',
    predicate: r =>
      r.qualifications?.has('dominance_corroboree') ||
      r.qualifications?.has('dominance_fragilisee') ||
      r.qualifications?.has('dominance_contredite'),
  },
  {
    id: 'DYNAMICS',
    label: 'Dynamiques & Volume',
    predicate: r =>
      r.phenomena?.has('expansion') ||
      r.phenomena?.has('compression') ||
      r.phenomena?.has('suppression') ||
      r.phenomena?.has('resistance') ||
      r.phenomena?.has('dilution') ||
      r.phenomena?.has('compensation'),
  },
  {
    id: 'LAMBDA',
    label: 'Profondeur & Lambda',
    predicate: r =>
      r.phenomena?.has('atteinte_lambda') ||
      r.phenomena?.has('depassement_lambda') ||
      r.depthBuckets?.has('LAMBDA_ATTAINMENT') ||
      r.depthBuckets?.has('LAMBDA_EXCESS'),
  },
  {
    id: 'SERIES',
    label: 'Confrontation Series',
    predicate: r => r.unit === 'l4' && Boolean(r.series?.change),
  },
  {
    id: 'CONTRADICTIONS',
    label: 'Contradictions',
    predicate: r => Boolean(r.hasContradictions) || r.qualifications?.has('contradiction'),
  },
  {
    id: 'NON_RETAINED',
    label: 'Hors retenues',
    predicate: r => r.expressionId && r.stance !== 'retained',
  },
];

function KnowledgeExpressionBlock({ entry, l3Sibling, onOpenRow }) {
  const [showInitial, setShowInitial] = useState(false);
  const [showTech, setShowTech] = useState(false);
  const isFinal = entry.unit === 'l4';
  const quals = [...(entry.qualifications || [])];
  const phens = [...(entry.phenomena || [])];
  const changeMeta = entry.series?.change ? CTSO_SERIES_CHANGE_META[entry.series.change] : null;
  const exprLabel = entry.selectionLabel || (entry.expression ? formatExpressionLabel(entry.expression) : '—');
  const contradictions = Array.isArray(entry.text?.contradictions) ? entry.text.contradictions : [];
  const conditionQuotes = (entry.annotations || [])
    .filter(a => a.qualification === 'condition' && a.quote)
    .slice(0, 2);

  const leftBorder =
    entry.stance === 'retained'
      ? 'border-l-emerald-500 border-emerald-500/25 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.06]'
      : entry.stance === 'abstention'
        ? 'border-l-slate-400 border-slate-300/70 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50'
        : 'border-l-indigo-500 border-indigo-500/25 bg-indigo-500/[0.03] dark:bg-indigo-500/[0.06]';

  return (
    <div className={`rounded-lg border border-l-[3px] px-3 py-2 space-y-1.5 ${leftBorder}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => onOpenRow(entry)}
            className="text-left text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
          >
            {exprLabel}
          </button>
          {entry.stance && (
            <span className={`px-1.5 py-px rounded text-[9.5px] font-bold border ${stanceChipClass(entry.stance)}`}>
              {CTSO_STANCE_LABELS[entry.stance] || entry.stance}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-1.5 py-px rounded text-[8.5px] font-mono font-semibold border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
            <MessageSquareQuote size={9} />
            {isFinal ? 'Conclusion finale · LLM' : 'Jugement initial · LLM'}
          </span>
          {isFinal && entry.series && (
            <span
              className="px-1.5 py-px rounded text-[9.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300"
              title="QUALIFIED qualifie la preuve événementielle, jamais une confirmation directionnelle."
            >
              Series : {changeMeta?.label || entry.series.change}
              {entry.series.status ? ` · preuve ${entry.series.status}` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isFinal && l3Sibling && (
            <button
              type="button"
              onClick={() => setShowInitial(prev => !prev)}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-medium border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:border-indigo-500/40"
            >
              {showInitial ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
              <span>{showInitial ? 'Masquer initial' : 'Jugement initial'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTech(prev => !prev)}
            className="text-[9.5px] font-mono text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            title="Afficher les repères techniques"
          >
            {showTech ? '− Tech' : '+ Tech'}
          </button>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
        {entry.text?.conclusion}
      </p>

      {showInitial && l3Sibling && (
        <div className="rounded-md bg-white/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 space-y-0.5">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Jugement initial (avant confrontation Series)
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            {l3Sibling.text?.conclusion}
          </p>
        </div>
      )}

      {contradictions.length > 0 && (
        <div className="rounded-md border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1 space-y-0.5">
          {contradictions.map((c, idx) => (
            <div key={idx} className="text-[10.5px] text-slate-700 dark:text-slate-300 flex gap-1.5 leading-snug">
              <AlertCircle size={11} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{c.text}</span>
            </div>
          ))}
        </div>
      )}

      {conditionQuotes.map(cond => (
        <div
          key={`cond-${cond.annotationId}`}
          className="text-[10.5px] text-amber-800/90 dark:text-amber-300/90 leading-snug"
        >
          <span className="font-bold uppercase text-[9px] mr-1">Condition :</span>
          <span>{cond.quote}</span>
        </div>
      ))}

      {entry.text?.uncertainty && (
        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
          <span className="font-semibold uppercase text-[8.5px] text-slate-400 mr-1">Limite :</span>
          <span>{entry.text.uncertainty}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 pt-0.5">
        {quals.map(q => {
          const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
          return (
            <span key={q} className={`px-1.5 py-px rounded text-[9.5px] font-medium border ${qualToneClass(meta.tone)}`}>
              {meta.label}
            </span>
          );
        })}
        {phens.map(p => (
          <span key={p} className="px-1.5 py-px rounded text-[9.5px] border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
            {CTSO_PHENOMENA_META[p]?.label || p}
          </span>
        ))}
        {!entry.isAnnotated && (
          <span className="px-1.5 py-px rounded text-[9.5px] font-mono border border-slate-200 dark:border-slate-700 text-slate-400">
            Non annoté
          </span>
        )}
      </div>

      {showTech && (
        <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800 font-mono text-[9.5px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
          <span>Niveau : {entry.unit.toUpperCase()}</span>
          <span>Scope : {entry.scope}</span>
          {entry.expressionId && <span className="break-all">Expr : {entry.expressionId}</span>}
          {entry.findingId && <span>Finding : {entry.findingId.slice(0, 12)}…</span>}
        </div>
      )}
    </div>
  );
}

function MatchKnowledgeCard({ group, l3LookupByExpr, onSelectRow }) {
  const [expanded, setExpanded] = useState(true);
  const first = group.sample;
  const homeFull = first.fixture?.split(' vs ')?.[0] || first.displayTeams?.HOME || '';
  const awayFull = first.fixture?.split(' vs ')?.[1] || first.displayTeams?.AWAY || '';

  // Deduplicate L3 under its L4 final conclusion for cleaner display without losing L3 access
  const familyBuckets = useMemo(() => {
    const map = new Map();
    for (const r of group.expressions) {
      const fam = r.family || 'OTHER';
      if (!map.has(fam)) map.set(fam, { l4s: [], l3s: [] });
      if (r.unit === 'l4') map.get(fam).l4s.push(r);
      else map.get(fam).l3s.push(r);
    }
    const result = [];
    for (const [fam, bucket] of map.entries()) {
      const l4ExprIds = new Set(bucket.l4s.map(e => e.expressionId).filter(Boolean));
      const standaloneL3 = bucket.l3s.filter(e => !e.expressionId || !l4ExprIds.has(e.expressionId));
      const famL2 = group.l2ByFamily.get(fam) || [];
      result.push({
        family: fam,
        l2s: famL2,
        entries: [...bucket.l4s, ...standaloneL3],
      });
    }
    // Include families that only have L2 mechanistic conclusions
    for (const [fam, l2List] of group.l2ByFamily.entries()) {
      if (!map.has(fam)) {
        result.push({ family: fam, l2s: l2List, entries: [] });
      }
    }
    return result;
  }, [group]);

  const totalUniqueSignals = group.l1s.length + familyBuckets.reduce((acc, b) => acc + b.l2s.length + b.entries.length, 0);

  return (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* En-tête rencontre */}
      <div className="px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setExpanded(prev => !prev)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-expanded={expanded}
            aria-label={expanded ? 'Replier la rencontre' : 'Déplier la rencontre'}
          >
            {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <TeamLogo teamName={homeFull} league={first.league} size="w-5 h-5" className="shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {first.displayFixture || first.fixture}
            </span>
            <TeamLogo teamName={awayFull} league={first.league} size="w-5 h-5" className="shrink-0" />
          </div>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400">
            <LeagueLogo league={first.league} size="xs" />
            <span>{getLeagueDisplayName(first.league)}</span>
          </span>
          {first.selectionStatus === 'RESERVE' && (
            <span className="px-1.5 py-px rounded text-[9.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              RESERVE
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
            {group.allRows.length} constat{group.allRows.length > 1 ? 's' : ''}
            {totalUniqueSignals < group.allRows.length
              ? ` (${totalUniqueSignals} synthèse${totalUniqueSignals > 1 ? 's' : ''})`
              : ''}
          </span>
          <button
            type="button"
            onClick={() => onSelectRow(first)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 hover:border-sky-500/50 transition-colors"
          >
            <span>Ouvrir</span>
            <ArrowUpRight size={12} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-3.5 space-y-3">
          {/* Synthèse globale du rapport de force (L1) */}
          {group.l1s.map(l1 => (
            <div
              key={l1.findingId}
              className="rounded-lg border border-l-[3px] border-indigo-500/25 border-l-indigo-500 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.08] px-3 py-2 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                  <MessageSquareQuote size={12} />
                  <span>Rapport de force global</span>
                  <span className="px-1 py-px rounded text-[8px] font-mono font-semibold border border-indigo-500/30 bg-indigo-500/10">
                    Jugement LLM
                  </span>
                </span>
                <div className="flex flex-wrap gap-1">
                  {[...(l1.qualifications || [])].map(q => {
                    const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
                    return (
                      <span key={q} className={`px-1.5 py-px rounded text-[9.5px] font-medium border ${qualToneClass(meta.tone)}`}>
                        {meta.label}
                      </span>
                    );
                  })}
                  {!l1.isAnnotated && (
                    <span className="px-1.5 py-px rounded text-[9.5px] font-mono border border-slate-200 dark:border-slate-700 text-slate-400">
                      Non annoté
                    </span>
                  )}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
                {l1.text?.conclusion}
              </p>
              {l1.text?.contradictions?.length > 0 && (
                <div className="text-[10.5px] text-amber-800 dark:text-amber-300 flex gap-1.5 pt-0.5">
                  <AlertCircle size={11} className="shrink-0 mt-0.5" />
                  <span>{l1.text.contradictions[0].text}</span>
                </div>
              )}
            </div>
          ))}

          {/* Familles & Expressions regroupées */}
          {familyBuckets.map(bucket => (
            <div key={bucket.family} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {CTSO_FAMILY_LABELS[bucket.family] || bucket.family}
                </span>
                <span className="flex-1 h-px bg-slate-200/70 dark:bg-slate-800" />
              </div>

              {bucket.l2s.map(l2 => (
                <div
                  key={l2.findingId}
                  className="rounded-lg border border-l-[3px] border-indigo-500/20 border-l-sky-500 bg-sky-500/[0.04] dark:bg-sky-500/[0.07] px-3 py-2 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                      <MessageSquareQuote size={11} />
                      <span>Mécanismes statistiques</span>
                      <span className="px-1 py-px rounded text-[8px] font-mono font-semibold border border-sky-500/30 bg-sky-500/10">
                        Jugement LLM
                      </span>
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {[...(l2.qualifications || [])].map(q => {
                        const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
                        return (
                          <span key={q} className={`px-1.5 py-px rounded text-[9.5px] font-medium border ${qualToneClass(meta.tone)}`}>
                            {meta.label}
                          </span>
                        );
                      })}
                      {[...(l2.phenomena || [])].slice(0, 3).map(p => (
                        <span key={p} className="px-1.5 py-px rounded text-[9.5px] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                          {CTSO_PHENOMENA_META[p]?.label || p}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    {l2.text?.conclusion}
                  </p>
                </div>
              ))}

              {bucket.entries.length > 0 && (
                <div className="space-y-1.5">
                  {bucket.entries.map(entry => (
                    <KnowledgeExpressionBlock
                      key={entry.findingId}
                      entry={entry}
                      l3Sibling={entry.expressionId ? l3LookupByExpr.get(entry.expressionId) || null : null}
                      onOpenRow={onSelectRow}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

/**
 * Lentille — Par Connaissances (V9) :
 * Espace de découverte analytique transversale orienté phénomènes, qualifications et conclusions LLM.
 * Regroupe par rencontre par défaut (sans perte ni duplication), tout en conservant une vue liste linéaire.
 */
export function CtsoKnowledgeLedgerView({
  rows,
  allLoadedRows = null,
  filters = null,
  onUpdateFilters = null,
  loadedLeagueNames,
  unloadedLeagueEntries,
  hasAnnotationFilter,
  onSelectRow,
  onLoadLeague,
}) {
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' | 'list'
  const [themeId, setThemeId] = useState('ALL');
  const sourceRows = allLoadedRows || rows;

  const l3LookupByExpr = useMemo(() => {
    const map = new Map();
    for (const r of sourceRows) {
      if (r.unit === 'l3' && r.expressionId) map.set(r.expressionId, r);
    }
    return map;
  }, [sourceRows]);

  const themeCounts = useMemo(() => {
    const out = {};
    for (const t of DISCOVERY_THEMES) {
      out[t.id] = rows.filter(t.predicate).length;
    }
    return out;
  }, [rows]);

  const activeTheme = DISCOVERY_THEMES.find(t => t.id === themeId) || DISCOVERY_THEMES[0];
  const visibleRows = useMemo(
    () => (themeId === 'ALL' ? rows : rows.filter(activeTheme.predicate)),
    [rows, themeId, activeTheme]
  );

  const groupedMatches = useMemo(() => {
    const byMatch = new Map();
    for (const r of visibleRows) {
      if (!byMatch.has(r.matchId)) {
        byMatch.set(r.matchId, {
          matchId: r.matchId,
          sample: r,
          allRows: [],
          l1s: [],
          l2ByFamily: new Map(),
          expressions: [],
        });
      }
      const g = byMatch.get(r.matchId);
      g.allRows.push(r);
      if (r.unit === 'l1') g.l1s.push(r);
      else if (r.unit === 'l2') {
        const fam = r.family || 'OTHER';
        if (!g.l2ByFamily.has(fam)) g.l2ByFamily.set(fam, []);
        g.l2ByFamily.get(fam).push(r);
      } else {
        g.expressions.push(r);
      }
    }
    return [...byMatch.values()];
  }, [visibleRows]);

  const discovery = useMemo(() => {
    const qualCounts = new Map();
    const phenCounts = new Map();
    let unannotated = 0;
    for (const r of sourceRows) {
      if (!r.isAnnotated) unannotated += 1;
      for (const q of r.qualifications || []) qualCounts.set(q, (qualCounts.get(q) || 0) + 1);
      for (const p of r.phenomena || []) phenCounts.set(p, (phenCounts.get(p) || 0) + 1);
    }
    return {
      uniqueMatches: new Set(visibleRows.map(r => r.matchId)).size,
      unannotated,
      qualChips: FEATURED_QUALIFICATIONS
        .filter(code => (qualCounts.get(code) || 0) > 0)
        .map(code => ({
          code,
          count: qualCounts.get(code),
          meta: CTSO_QUALIFICATIONS_META[code] || { label: code, tone: 'neutral' },
        })),
      phenChips: FEATURED_PHENOMENA
        .filter(code => (phenCounts.get(code) || 0) > 0)
        .map(code => ({
          code,
          count: phenCounts.get(code),
          label: CTSO_PHENOMENA_META[code]?.label || code,
        })),
    };
  }, [sourceRows, visibleRows]);

  const toggleQualification = (code) => {
    if (!onUpdateFilters) return;
    onUpdateFilters(prev => ({
      ...prev,
      qualification: prev.qualification === code ? 'ALL' : code,
    }));
  };

  const togglePhenomenon = (code) => {
    if (!onUpdateFilters) return;
    onUpdateFilters(prev => ({
      ...prev,
      phenomenon: prev.phenomenon === code ? 'ALL' : code,
    }));
  };

  return (
    <div className="space-y-3">
      {/* Hub de découverte analytique */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {visibleRows.length}
              {sourceRows.length !== visibleRows.length ? ` / ${sourceRows.length}` : ''} constat{visibleRows.length > 1 ? 's' : ''}
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-mono text-[11px]">
              {discovery.uniqueMatches} rencontre{discovery.uniqueMatches > 1 ? 's' : ''}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-[11px]">
              {(loadedLeagueNames || []).map(getLeagueDisplayName).join(', ') || 'aucune ligue'}
            </span>
            {hasAnnotationFilter && (
              <span className="px-1.5 py-0.5 rounded text-[10px] border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                Filtre d’annotation actif (constats non annotés exclus)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bascule Vue regroupée par rencontre / Liste linéaire */}
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                aria-pressed={viewMode === 'grouped'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                  viewMode === 'grouped'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid size={11} />
                <span>Par rencontre</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <List size={11} />
                <span>Liste</span>
              </button>
            </div>

            {unloadedLeagueEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {unloadedLeagueEntries.map(entry => (
                  <button
                    key={entry.path}
                    type="button"
                    onClick={() => onLoadLeague(entry.path)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                  >
                    <LeagueLogo league={entry.slug} size="xs" />
                    <span>+ {getLeagueDisplayName(entry.slug)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Onglets thématiques de découverte transversale */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
          {DISCOVERY_THEMES.map(theme => {
            const active = themeId === theme.id;
            const count = themeCounts[theme.id] || 0;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={active}
                onClick={() => setThemeId(theme.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                  active
                    ? 'border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 hover:border-sky-500/40'
                }`}
              >
                <span>{theme.label}</span>
                <span className="font-mono text-[10px] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Chips interactifs de découverte : Qualifications & Phénomènes */}
        {(discovery.qualChips.length > 0 || discovery.phenChips.length > 0) && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
            {discovery.qualChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                  Qualifications
                </span>
                {discovery.qualChips.map(chip => {
                  const active = filters?.qualification === chip.code;
                  return (
                    <button
                      key={chip.code}
                      type="button"
                      onClick={() => toggleQualification(chip.code)}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 text-sky-900 dark:text-sky-100 ring-1 ring-sky-500/40'
                          : `${qualToneClass(chip.meta.tone)} hover:opacity-85`
                      }`}
                    >
                      {chip.meta.label}{' '}
                      <span className="font-mono text-[10px] opacity-80">({chip.count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {discovery.phenChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                  Phénomènes
                </span>
                {discovery.phenChips.map(chip => {
                  const active = filters?.phenomenon === chip.code;
                  return (
                    <button
                      key={chip.code}
                      type="button"
                      onClick={() => togglePhenomenon(chip.code)}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 text-sky-900 dark:text-sky-100 ring-1 ring-sky-500/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 hover:border-sky-500/40'
                      }`}
                    >
                      {chip.label}{' '}
                      <span className="font-mono text-[10px] opacity-75">({chip.count})</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Corps : État vide · Cartes regroupées par rencontre · Liste linéaire */}
      {visibleRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
          <div>Aucun constat ne correspond à cette sélection sur les ligues chargées.</div>
          <div className="flex items-center justify-center gap-3">
            {themeId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setThemeId('ALL')}
                className="text-sky-700 dark:text-sky-400 font-semibold hover:underline"
              >
                Tout explorer
              </button>
            )}
            {onUpdateFilters && (
              <button
                type="button"
                onClick={() => {
                  setThemeId('ALL');
                  onUpdateFilters(CTSO_INITIAL_FILTERS);
                }}
                className="text-sky-700 dark:text-sky-400 font-semibold hover:underline"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-3">
          {groupedMatches.map(group => (
            <MatchKnowledgeCard
              key={group.matchId}
              group={group}
              l3LookupByExpr={l3LookupByExpr}
              onSelectRow={onSelectRow}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 px-3 font-semibold">Rencontre</th>
                  <th className="py-2 px-2 font-semibold">Angle · Famille</th>
                  <th className="py-2 px-2 font-semibold">Expression / Périmètre</th>
                  <th className="py-2 px-3 font-semibold">Conclusion LLM scellée</th>
                  <th className="py-2 px-2 font-semibold">Series</th>
                  <th className="py-2 px-2 w-8" />
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(row => {
                  const quals = [...row.qualifications];
                  const phens = [...row.phenomena];
                  const extraTagsCount = Math.max(0, quals.length - 1) + Math.max(0, phens.length - 2);
                  const changeMeta = row.series?.change
                    ? CTSO_SERIES_CHANGE_META[row.series.change]
                    : null;
                  const exprText = row.selectionLabel
                    || (row.expression
                      ? formatExpressionLabel(row.expression)
                      : row.unit === 'l2'
                        ? 'Synthèse famille'
                        : 'Rapport global');
                  return (
                    <tr
                      key={row.findingId}
                      onClick={() => onSelectRow(row)}
                      className="cursor-pointer border-b border-slate-200/60 dark:border-slate-800/70 last:border-b-0 hover:bg-sky-500/[0.05] dark:hover:bg-sky-500/[0.08] transition-colors align-top"
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-slate-100" title={row.fixture}>
                          {row.displayFixture || row.fixture}
                        </div>
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                          <LeagueLogo league={row.league} size="xs" />
                          <span>{getLeagueDisplayName(row.league)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                          {friendlyLevelLabel(row.unit)}
                        </span>
                        <div className="mt-0.5 text-[10.5px] text-slate-600 dark:text-slate-400">
                          {row.family ? CTSO_FAMILY_LABELS[row.family] || row.family : 'Match'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                          {exprText}
                        </div>
                        {row.isAbstention && (
                          <span className="inline-flex mt-0.5 px-1.5 py-px rounded text-[9.5px] border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            Abstention
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 min-w-[260px] max-w-[480px] border-l-2 border-l-indigo-500/60">
                        <p className="text-slate-800 dark:text-slate-200 leading-snug line-clamp-2">
                          {row.text?.conclusion}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {quals.slice(0, 1).map(q => {
                            const meta = CTSO_QUALIFICATIONS_META[q] || { label: q, tone: 'neutral' };
                            return (
                              <span key={q} className={`px-1.5 py-px rounded text-[9.5px] font-medium border ${qualToneClass(meta.tone)}`}>
                                {meta.label}
                              </span>
                            );
                          })}
                          {phens.slice(0, 2).map(p => (
                            <span key={p} className="px-1.5 py-px rounded text-[9.5px] border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                              {CTSO_PHENOMENA_META[p]?.label || p}
                            </span>
                          ))}
                          {extraTagsCount > 0 && (
                            <span className="text-[9.5px] font-mono text-slate-400">+{extraTagsCount}</span>
                          )}
                          {!row.isAnnotated && (
                            <span className="px-1.5 py-px rounded text-[9.5px] font-mono border border-slate-200 dark:border-slate-700 text-slate-400">
                              Non annoté
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {row.unit === 'l4' && row.series ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300">
                              {changeMeta?.label || row.series.change}
                            </span>
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              preuve {row.series.status}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-slate-400">
                        <ArrowUpRight size={14} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
