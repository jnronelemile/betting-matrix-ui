import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Check,
  Cpu,
  Filter,
  GitCompare,
  Layers,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Ticket,
  X
} from 'lucide-react';
import {
  getAiVerdictMeta,
  getHubLinkMeta,
  getLightDiscoveryDecisionMeta,
  getLightDiscoveryPolicyLabel,
  getLightDiscoveryReasonLabel,
  getLightLaneMeta,
  getNativeAdmissionMeta,
  getPythonTierMeta
} from '../../utils/piLightPresentation';
import {
  ESTIMATED_LIVE_WINDOW_MINUTES
} from '../../utils/piLightFilters';
import { getLeagueDisplayName } from '../../utils/teamLogos';
import { PiSecondaryButton } from './piPrimitives';
import { MatchSelectorPopover } from './PredictionSelectorsBar';
import { LightMarketFamilyIcon } from './PiLightShared';

const FAMILY_LABELS = {
  SHOTS: 'Tirs',
  SOT: 'Tirs cadrés',
  CORNERS: 'Corners',
  THROWS: 'Touches',
  CLASSIC: 'Classiques'
};

const SCOPE_LABELS = {
  MATCH_TOTAL: 'Match Total',
  H2H_STATS: 'H2H Stats',
  TEAM_HOME: 'Team Domicile',
  TEAM_AWAY: 'Team Extérieur',
  CLASSIC: 'Classiques'
};

const TRI_OPTIONS = [
  { id: 'ALL', label: 'Tous' },
  { id: 'YES', label: 'Oui' },
  { id: 'NO', label: 'Non' },
  { id: 'ABSENT', label: 'Absent / N.A.' }
];

const BI_OPTIONS = [
  { id: 'ALL', label: 'Tous' },
  { id: 'YES', label: 'Présent' },
  { id: 'NO', label: 'Absent' }
];

function MultiToggleGroup({ label, options, selected = [], onToggle, formatLabel = v => v, renderIcon = null, counts = null, emptyNote = null }) {
  if (!options || options.length === 0) {
    return emptyNote ? <p className="text-[11px] text-[var(--pi-text-muted)]">{emptyNote}</p> : null;
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(opt => {
          const id = typeof opt === 'object' ? opt.id : opt;
          const lbl = typeof opt === 'object' ? opt.label : formatLabel(opt);
          const active = selected.includes(id);
          const c = counts && Object.hasOwn(counts, id) ? counts[id] : null;
          return (
            <button
              key={String(id)}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                active
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-900 dark:text-emerald-100'
                  : 'bg-[var(--pi-bg-well)] border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] hover:text-[var(--pi-text-primary)] hover:border-slate-400/50'
              }`}
            >
              {active && <Check size={11} className="shrink-0" />}
              {renderIcon && renderIcon(id)}
              <span>{lbl}</span>
              {c !== null && <span className="font-mono text-[10px] opacity-75">({c})</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SegmentedChoice({ label, options, value, onChange }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">{label}</div>
      <div className="flex flex-wrap gap-1">
        {options.map(opt => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                active
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-900 dark:text-sky-100'
                  : 'bg-[var(--pi-bg-well)] border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)] hover:text-[var(--pi-text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Panneau de filtres analytiques avancés PI Light — inspiré directement de
 * `PredictionAdvancedFiltersDrawer.jsx` (navigation multi-domaines à barre latérale,
 * slide-over desktop / bottom-sheet mobile, Escape, pastilles actives, zéro duplication métier).
 *
 * S'adapte automatiquement à `mode`:
 * - 'leagues' : 7 domaines complets (Cible & Prob., Python P0, IA P1, Qualification & HUB, Sélection P3, Découvertes & Alt., Modèle & Temporalité)
 * - 'judgments' : domaines pertinents pour Jugements + signalement explicite des filtres dépendant des ligues chargées
 * - 'discoveries' : domaines pertinents pour Découvertes Voie C + signalement explicite des filtres dépendant des ligues chargées
 */
export function PiLightAnalyticalFiltersDrawer({
  open,
  onClose,
  mode = 'leagues', // 'leagues' | 'judgments' | 'discoveries'
  filters,
  onChangeFilters,
  onReset,
  options = {},
  activeChips = [],
  totalCount = 0,
  filteredCount = 0,
  loadedLeaguesCount = 0,
  totalLeaguesCount = 0,
  liveCount = 0,
  hasTemporalData = true,
  nowMs = Date.now()
}) {
  const domains = useMemo(() => {
    if (mode === 'judgments') {
      return [
        { id: 'ai', label: 'IA P1 & Confrontation', icon: Brain },
        { id: 'python', label: 'Python P0 & HUB', icon: Cpu },
        { id: 'target', label: 'Marché & Probabilité', icon: Layers, leagueDependent: true },
        { id: 'p3', label: 'Admission & P3 / LIVE', icon: ShieldCheck, leagueDependent: true }
      ];
    }
    if (mode === 'discoveries') {
      return [
        { id: 'discovery', label: 'Voie C & Motifs', icon: Sparkles },
        { id: 'target', label: 'Marché & Probabilité', icon: Layers, leagueDependent: true },
        { id: 'python', label: 'Python P0 & LIVE', icon: Cpu, leagueDependent: true }
      ];
    }
    // mode === 'leagues'
    return [
      { id: 'target', label: 'Marché & Probabilité', icon: Layers },
      { id: 'python', label: 'Analyse Python P0', icon: Cpu },
      { id: 'ai', label: 'Analyse IA P1', icon: Brain },
      { id: 'admission', label: 'Qualification & HUB', icon: ShieldCheck },
      { id: 'p3', label: 'Sélection P3 & Voies', icon: Ticket },
      { id: 'discovery', label: 'Découvertes & Alt.', icon: GitCompare },
      { id: 'model', label: 'Modèle & Temporalité', icon: Activity }
    ];
  }, [mode]);

  const [activeDomain, setActiveDomain] = useState(domains[0]?.id || 'target');

  useEffect(() => {
    if (!domains.some(d => d.id === activeDomain)) {
      setActiveDomain(domains[0]?.id || 'target');
    }
  }, [domains, activeDomain]);

  useEffect(() => {
    if (!open) return;
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleArrayValue = (key, val) => {
    onChangeFilters(prev => {
      const cur = Array.isArray(prev[key]) ? prev[key] : [];
      return {
        ...prev,
        [key]: cur.includes(val) ? cur.filter(x => x !== val) : [...cur, val]
      };
    });
  };

  const setField = (key, val) => {
    onChangeFilters(prev => ({ ...prev, [key]: val }));
  };

  const showLeagueScopeBanner = (mode === 'judgments' || mode === 'discoveries') && domains.find(d => d.id === activeDomain)?.leagueDependent;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filtres analytiques avancés PI Light"
        className="w-full sm:w-[92vw] md:w-[760px] max-h-[88vh] sm:max-h-none sm:h-full bg-[var(--pi-bg-card)] border-t sm:border-t-0 sm:border-l border-[var(--pi-border-subtle)] shadow-2xl flex flex-col text-xs text-[var(--pi-text-primary)] rounded-t-2xl sm:rounded-none overflow-hidden"
      >
        {/* Header */}
        <header className="px-4 py-3 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Filter size={15} className="text-[var(--pi-dom-det)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">
                Filtres analytiques —{' '}
                {mode === 'leagues' ? 'Ligues' : mode === 'judgments' ? 'Jugements P1' : 'Découvertes C'}
              </h2>
              <p className="text-[10.5px] text-[var(--pi-text-muted)]">
                Dimensions indépendantes · Zéro recalcul ni fusion de statuts
              </p>
            </div>
          </div>
          <PiSecondaryButton onClick={onClose} aria-label="Fermer les filtres avancés" className="p-1.5">
            <X size={15} />
          </PiSecondaryButton>
        </header>

        {/* Pastilles actives */}
        {activeChips.length > 0 && (
          <div className="px-4 py-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] flex flex-wrap items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Actifs ({activeChips.length}) :
            </span>
            {activeChips.map(chip => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onChangeFilters(prev => chip.remove(prev))}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10.5px] font-semibold text-[var(--pi-text-primary)] hover:bg-emerald-500/25"
              >
                <span>{chip.label}</span>
                <X size={10} />
              </button>
            ))}
          </div>
        )}

        {/* Body : sidebar domaines + contenu */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          <nav
            aria-label="Domaines de filtrage"
            className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] p-2 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto"
          >
            {domains.map(dom => {
              const Icon = dom.icon;
              const isActive = activeDomain === dom.id;
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => setActiveDomain(dom.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-[11.5px] font-semibold whitespace-nowrap sm:whitespace-normal transition-colors ${
                    isActive
                      ? 'bg-[var(--pi-bg-card)] text-[var(--pi-text-primary)] border border-[var(--pi-border-subtle)] shadow-sm'
                      : 'text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)] hover:bg-[var(--pi-bg-well)]'
                  }`}
                >
                  <Icon size={13} className="shrink-0" />
                  <span className="flex-1">{dom.label}</span>
                  {dom.leagueDependent && (
                    <span
                      className="text-[9px] font-mono px-1 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      title="Dépend des ligues chargées"
                    >
                      Ligue
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-4 custom-scrollbar">
            {showLeagueScopeBanner && (
              <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200">
                Ces filtres s&apos;appliquent sur les événements résolus des{' '}
                <strong className="font-mono">
                  {loadedLeaguesCount}/{totalLeaguesCount}
                </strong>{' '}
                ligue(s) actuellement chargée(s). Le chargement sélectif est préservé : aucune ligue n&apos;est téléchargée
                automatiquement.
              </div>
            )}

            {/* DOMAINE : MARCHÉ & PROBABILITÉ */}
            {activeDomain === 'target' && (
              <>
                {(mode === 'judgments' || mode === 'discoveries') && (options.leagues?.length || 0) > 0 && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Ligue (chargée)
                    </label>
                    <select
                      className="pi-control-field h-8 px-2 text-xs"
                      value={filters.league || ''}
                      onChange={e => setField('league', e.target.value)}
                    >
                      <option value="">Toutes ligues chargées</option>
                      {options.leagues.map(l => (
                        <option key={l} value={l}>
                          {getLeagueDisplayName(l)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(options.matches?.length || 0) > 0 && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Match
                    </label>
                    <MatchSelectorPopover
                      visibleMatches={options.matches.map(m => ({
                        match_id: m.match_id || m.id,
                        matchup: m.matchup || m.label || m.id,
                        league: m.league || '',
                        kickoff_utc: m.kickoff_utc || null,
                        match_date: m.match_date || null
                      }))}
                      selectedMatchId={filters.match || ''}
                      allValue=""
                      onSelectMatch={id => setField('match', id)}
                      density="compact"
                      showLeagueInOption={mode !== 'leagues'}
                      nowMs={nowMs}
                      ariaLabel="Filtrer par match"
                    />
                  </div>
                )}

                <MultiToggleGroup
                  label="Familles / Disciplines"
                  options={options.families || []}
                  selected={filters.families || []}
                  onToggle={v => toggleArrayValue('families', v)}
                  formatLabel={v => FAMILY_LABELS[v] || v}
                  renderIcon={id => <LightMarketFamilyIcon family={id} size={12} className="shrink-0" />}
                  counts={options.familyCounts}
                />

                <MultiToggleGroup
                  label="Scopes"
                  options={options.scopes || []}
                  selected={filters.scopes || []}
                  onToggle={v => toggleArrayValue('scopes', v)}
                  formatLabel={v => SCOPE_LABELS[v] || v}
                  counts={options.scopeCounts}
                />

                {mode === 'leagues' && (options.markets?.length || 0) > 0 && (
                  <MultiToggleGroup
                    label="Marchés exacts"
                    options={options.markets}
                    selected={filters.markets || []}
                    onToggle={v => toggleArrayValue('markets', v)}
                  />
                )}

                <MultiToggleGroup
                  label="Directions"
                  options={options.directions || []}
                  selected={filters.directions || []}
                  onToggle={v => toggleArrayValue('directions', v)}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {mode === 'leagues' && (options.teams?.length || 0) > 0 && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                        Équipe
                      </label>
                      <select
                        className="pi-control-field h-8 px-2 text-xs"
                        value={filters.team || ''}
                        onChange={e => setField('team', e.target.value)}
                      >
                        <option value="">Toutes équipes</option>
                        {options.teams.map(t => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {(options.lines?.length || 0) > 0 && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                        Ligne exacte
                      </label>
                      <select
                        className="pi-control-field h-8 px-2 text-xs font-mono"
                        value={filters.line ?? ''}
                        onChange={e => setField('line', e.target.value)}
                      >
                        <option value="">Toutes lignes</option>
                        {options.lines.map(l => (
                          <option key={String(l)} value={String(l)}>
                            {String(l)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Bornes de probabilité source exacte */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--pi-border-subtle)]">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Probabilité min (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      placeholder="Ex: 60"
                      className="pi-control-field h-8 px-2 text-xs font-mono"
                      value={typeof filters.probMin === 'number' ? Math.round(filters.probMin * 100) : ''}
                      onChange={e => {
                        const v = e.target.value;
                        setField('probMin', v === '' ? null : Math.min(1, Math.max(0, Number(v) / 100)));
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Probabilité max (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      placeholder="Ex: 90"
                      className="pi-control-field h-8 px-2 text-xs font-mono"
                      value={typeof filters.probMax === 'number' ? Math.round(filters.probMax * 100) : ''}
                      onChange={e => {
                        const v = e.target.value;
                        setField('probMax', v === '' ? null : Math.min(1, Math.max(0, Number(v) / 100)));
                      }}
                    />
                  </div>
                </div>
              </>
            )}

            {/* DOMAINE : PYTHON P0 */}
            {activeDomain === 'python' && (
              <>
                <MultiToggleGroup
                  label="Niveau qualitatif Python P0"
                  options={options.pyTiers || []}
                  selected={filters.pyTiers || []}
                  onToggle={v => toggleArrayValue('pyTiers', v)}
                  formatLabel={v => getPythonTierMeta(v).shortLabel}
                  counts={options.pyTierCounts}
                />

                {mode === 'leagues' && (
                  <>
                    <SegmentedChoice
                      label="Soutien analytique modèle (model_support)"
                      options={TRI_OPTIONS}
                      value={filters.pyModelSupport || 'ALL'}
                      onChange={v => setField('pyModelSupport', v)}
                    />
                    <SegmentedChoice
                      label="Fragilité documentée (documented_fragility)"
                      options={TRI_OPTIONS}
                      value={filters.pyFragility || 'ALL'}
                      onChange={v => setField('pyFragility', v)}
                    />
                    <SegmentedChoice
                      label="Conflit directionnel séries (series_directional_conflict)"
                      options={TRI_OPTIONS}
                      value={filters.pySeriesConflict || 'ALL'}
                      onChange={v => setField('pySeriesConflict', v)}
                    />
                    <SegmentedChoice
                      label="Contre-signaux P0"
                      options={BI_OPTIONS}
                      value={filters.pyHasCounterSignals || 'ALL'}
                      onChange={v => setField('pyHasCounterSignals', v)}
                    />
                    <SegmentedChoice
                      label="Limitations P0"
                      options={BI_OPTIONS}
                      value={filters.pyHasLimitations || 'ALL'}
                      onChange={v => setField('pyHasLimitations', v)}
                    />
                  </>
                )}

                {mode === 'judgments' && (
                  <MultiToggleGroup
                    label="Liaison HUB"
                    options={options.hubLinkStatuses || []}
                    selected={filters.hubLinkStatuses || []}
                    onToggle={v => toggleArrayValue('hubLinkStatuses', v)}
                    formatLabel={v => getHubLinkMeta(v).label}
                  />
                )}

                {mode === 'discoveries' && hasTemporalData && (
                  <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1.5">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Consultation temporelle LIVE estimé
                    </div>
                    <button
                      type="button"
                      aria-pressed={Boolean(filters.liveEstimatedOnly)}
                      onClick={() => setField('liveEstimatedOnly', !filters.liveEstimatedOnly)}
                      className={`inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        filters.liveEstimatedOnly
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)]'
                      }`}
                    >
                      <Radio size={12} />
                      <span>LIVE estimé (0–{ESTIMATED_LIVE_WINDOW_MINUTES} min)</span>
                      <span className="font-mono text-[10.5px]">({liveCount})</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {/* DOMAINE : IA P1 & CONFRONTATION */}
            {activeDomain === 'ai' && (
              <>
                {mode === 'leagues' && (
                  <>
                    <MultiToggleGroup
                      label="État de couverture IA P1"
                      options={options.aiCoverages || []}
                      selected={filters.aiCoverages || []}
                      onToggle={v => toggleArrayValue('aiCoverages', v)}
                      counts={options.aiCoverageCounts}
                    />
                    <MultiToggleGroup
                      label="Verdict indépendant P1"
                      options={options.aiIndependentVerdicts || []}
                      selected={filters.aiIndependentVerdicts || []}
                      onToggle={v => toggleArrayValue('aiIndependentVerdicts', v)}
                      formatLabel={v => (v === 'NONE' ? 'Non examiné' : getAiVerdictMeta(v).shortLabel)}
                    />
                    <MultiToggleGroup
                      label="Verdict effectif P1"
                      options={options.aiEffectiveVerdicts || []}
                      selected={filters.aiEffectiveVerdicts || []}
                      onToggle={v => toggleArrayValue('aiEffectiveVerdicts', v)}
                      formatLabel={v => (v === 'NONE' ? 'Non examiné' : getAiVerdictMeta(v).shortLabel)}
                      counts={options.aiEffectiveVerdictCounts}
                    />
                  </>
                )}

                {mode === 'judgments' && (
                  <>
                    <MultiToggleGroup
                      label="Verdict indépendant P1"
                      options={options.independentVerdicts || []}
                      selected={filters.independentVerdicts || []}
                      onToggle={v => toggleArrayValue('independentVerdicts', v)}
                      formatLabel={v => getAiVerdictMeta(v).shortLabel}
                      counts={options.verdictCounts}
                    />
                    {(options.aiCoverages?.length || 0) > 0 && (
                      <MultiToggleGroup
                        label="Couverture P1 (ligues chargées)"
                        options={options.aiCoverages}
                        selected={filters.aiCoverages || []}
                        onToggle={v => toggleArrayValue('aiCoverages', v)}
                      />
                    )}
                    {(options.aiEffectiveVerdicts?.length || 0) > 0 && (
                      <MultiToggleGroup
                        label="Verdict effectif (ligues chargées)"
                        options={options.aiEffectiveVerdicts}
                        selected={filters.aiEffectiveVerdicts || []}
                        onToggle={v => toggleArrayValue('aiEffectiveVerdicts', v)}
                        formatLabel={v => getAiVerdictMeta(v).shortLabel}
                      />
                    )}
                  </>
                )}

                <SegmentedChoice
                  label="Confrontation P0 / P1"
                  options={[
                    { id: 'ALL', label: 'Toutes' },
                    { id: 'ANY', label: 'Avec confrontation' },
                    { id: 'NUANCE', label: 'Nuance' },
                    { id: 'CONTEST', label: 'Contestation' },
                    { id: 'REVISED', label: 'Verdict révisé' },
                    { id: 'NONE', label: 'Sans confrontation' }
                  ]}
                  value={filters.confrontationMode || 'ALL'}
                  onChange={v => setField('confrontationMode', v)}
                />
              </>
            )}

            {/* DOMAINE : QUALIFICATION & HUB (Ligues) */}
            {activeDomain === 'admission' && mode === 'leagues' && (
              <>
                <MultiToggleGroup
                  label="Liaison HUB (native_path.link_status)"
                  options={options.hubLinkStatuses || []}
                  selected={filters.hubLinkStatuses || []}
                  onToggle={v => toggleArrayValue('hubLinkStatuses', v)}
                  formatLabel={v => getHubLinkMeta(v).label}
                />
                <MultiToggleGroup
                  label="Admission native"
                  options={options.nativeAdmissions || []}
                  selected={filters.nativeAdmissions || []}
                  onToggle={v => toggleArrayValue('nativeAdmissions', v)}
                  formatLabel={v => getNativeAdmissionMeta(v).shortLabel}
                />
                <MultiToggleGroup
                  label="Qualification par les règles (rule_qualification)"
                  options={options.ruleQualifications || []}
                  selected={filters.ruleQualifications || []}
                  onToggle={v => toggleArrayValue('ruleQualifications', v)}
                />
                <MultiToggleGroup
                  label="Admission opérationnelle P2"
                  options={options.operationalAdmissions || []}
                  selected={filters.operationalAdmissions || []}
                  onToggle={v => toggleArrayValue('operationalAdmissions', v)}
                />
              </>
            )}

            {/* DOMAINE : SÉLECTION P3 & VOIES (Ligues + Jugements) */}
            {activeDomain === 'p3' && (
              <>
                {mode === 'judgments' && (options.nativeAdmissions?.length || 0) > 0 && (
                  <MultiToggleGroup
                    label="Admission native"
                    options={options.nativeAdmissions}
                    selected={filters.nativeAdmissions || []}
                    onToggle={v => toggleArrayValue('nativeAdmissions', v)}
                    formatLabel={v => getNativeAdmissionMeta(v).shortLabel}
                  />
                )}

                <SegmentedChoice
                  label="Sélection P3 (admitted)"
                  options={[
                    { id: 'ALL', label: 'Tous' },
                    { id: 'ADMITTED', label: 'Retenu P3' },
                    { id: 'NOT_ADMITTED', label: 'Non retenu P3' }
                  ]}
                  value={filters.p3Selection || 'ALL'}
                  onChange={v => setField('p3Selection', v)}
                />

                {mode === 'leagues' && (
                  <>
                    <MultiToggleGroup
                      label="Appartenances Voies A / B / C"
                      options={['a', 'b', 'c']}
                      selected={filters.lanes || []}
                      onToggle={v => toggleArrayValue('lanes', v)}
                      formatLabel={v => getLightLaneMeta(v).shortLabel}
                    />
                    <SegmentedChoice
                      label="Présence dans un ticket proposé"
                      options={[
                        { id: 'ALL', label: 'Tous' },
                        { id: 'YES', label: 'Dans un ticket' },
                        { id: 'NO', label: 'Hors ticket' }
                      ]}
                      value={filters.inTicket || 'ALL'}
                      onChange={v => setField('inTicket', v)}
                    />
                  </>
                )}

                {mode === 'judgments' && hasTemporalData && (
                  <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1.5">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                      Consultation temporelle LIVE estimé
                    </div>
                    <button
                      type="button"
                      aria-pressed={Boolean(filters.liveEstimatedOnly)}
                      onClick={() => setField('liveEstimatedOnly', !filters.liveEstimatedOnly)}
                      className={`inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        filters.liveEstimatedOnly
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)]'
                      }`}
                    >
                      <Radio size={12} />
                      <span>LIVE estimé (0–{ESTIMATED_LIVE_WINDOW_MINUTES} min)</span>
                      <span className="font-mono text-[10.5px]">({liveCount})</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {/* DOMAINE : DÉCOUVERTES C & ALTERNATIVES */}
            {activeDomain === 'discovery' && (
              <>
                {mode === 'leagues' && (
                  <>
                    <MultiToggleGroup
                      label="Décision Voie C (discovery.decision)"
                      options={options.discoveryDecisions || []}
                      selected={filters.discoveryDecisions || []}
                      onToggle={v => toggleArrayValue('discoveryDecisions', v)}
                      formatLabel={v => (v === 'NONE' ? 'Non évalué' : getLightDiscoveryDecisionMeta(v).shortLabel)}
                    />
                    <SegmentedChoice
                      label="Groupe de lignes alternatives (alternatives.line_group)"
                      options={BI_OPTIONS}
                      value={filters.hasLineGroup || 'ALL'}
                      onChange={v => setField('hasLineGroup', v)}
                    />
                    <SegmentedChoice
                      label="Comparaisons analytiques publiées"
                      options={BI_OPTIONS}
                      value={filters.hasComparisons || 'ALL'}
                      onChange={v => setField('hasComparisons', v)}
                    />
                  </>
                )}

                {mode === 'discoveries' && (
                  <>
                    <MultiToggleGroup
                      label="Décision Voie C"
                      options={options.decisions || []}
                      selected={filters.decisions || []}
                      onToggle={v => toggleArrayValue('decisions', v)}
                      formatLabel={v => getLightDiscoveryDecisionMeta(v).shortLabel}
                      counts={options.decisionCounts}
                    />
                    <MultiToggleGroup
                      label="Politique applicable"
                      options={options.policies || []}
                      selected={filters.policies || []}
                      onToggle={v => toggleArrayValue('policies', v)}
                      formatLabel={getLightDiscoveryPolicyLabel}
                    />
                    <MultiToggleGroup
                      label="Verdict IA de support"
                      options={options.supportVerdicts || []}
                      selected={filters.supportVerdicts || []}
                      onToggle={v => toggleArrayValue('supportVerdicts', v)}
                      formatLabel={v => getAiVerdictMeta(v).shortLabel}
                    />
                    <MultiToggleGroup
                      label="Motifs de sélection ou de refus"
                      options={options.reasons || []}
                      selected={filters.reasons || []}
                      onToggle={v => toggleArrayValue('reasons', v)}
                      formatLabel={getLightDiscoveryReasonLabel}
                    />
                  </>
                )}
              </>
            )}

            {/* DOMAINE : MODÈLE & TEMPORALITÉ (Ligues) */}
            {activeDomain === 'model' && mode === 'leagues' && (
              <>
                <MultiToggleGroup
                  label="Stade probabiliste (probabilistic_stage)"
                  options={options.probabilisticStages || []}
                  selected={filters.probabilisticStages || []}
                  onToggle={v => toggleArrayValue('probabilisticStages', v)}
                />
                <MultiToggleGroup
                  label="Provenance des paramètres (parameter_provenance)"
                  options={options.parameterProvenances || []}
                  selected={filters.parameterProvenances || []}
                  onToggle={v => toggleArrayValue('parameterProvenances', v)}
                />
                <MultiToggleGroup
                  label="Origine de la ligne (line_origin)"
                  options={options.lineOrigins || []}
                  selected={filters.lineOrigins || []}
                  onToggle={v => toggleArrayValue('lineOrigins', v)}
                />
                <SegmentedChoice
                  label="Éligibilité temporelle moteur (temporal_status.live_eligible)"
                  options={TRI_OPTIONS}
                  value={filters.liveEligible || 'ALL'}
                  onChange={v => setField('liveEligible', v)}
                />
                <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-col gap-1.5">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
                    Consultation temporelle LIVE estimé (indépendant de live_eligible)
                  </div>
                  <button
                    type="button"
                    aria-pressed={Boolean(filters.liveEstimatedOnly)}
                    onClick={() => setField('liveEstimatedOnly', !filters.liveEstimatedOnly)}
                    className={`inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      filters.liveEstimatedOnly
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'bg-[var(--pi-bg-well)] text-[var(--pi-text-primary)] border-[var(--pi-border-subtle)]'
                    }`}
                  >
                    <Radio size={12} />
                    <span>LIVE estimé (0–{ESTIMATED_LIVE_WINDOW_MINUTES} min)</span>
                    <span className="font-mono text-[10.5px]">({liveCount})</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="px-4 py-3 border-t border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
          <PiSecondaryButton onClick={onReset} className="px-3 py-1.5 text-xs">
            <RotateCcw size={12} /> Réinitialiser
          </PiSecondaryButton>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-colors"
          >
            Voir {filteredCount} / {totalCount} résultats
          </button>
        </footer>
      </div>
    </div>
  );
}
