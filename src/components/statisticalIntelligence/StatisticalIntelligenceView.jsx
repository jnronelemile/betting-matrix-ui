import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSearch,
  Layers,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';
import {
  buildSourceAvailabilityMatrix,
  createStatisticalIntelligenceClient,
  indexSs3gLeagueMatches,
  joinDetailedSs3gMatchWithCore,
  joinLedgerWithCoreMatches,
  validateSs3gIndex
} from '../../utils/statisticalIntelligenceLoader';
import {
  formatBytesCompact,
  formatShortSha,
  formatUtcCompact,
  getCaptureCategoryMeta,
  getSourceStatusMeta,
  groupSs3gLeaguesCanonically,
  parseSs3gRunLabel,
  SI_PLANNED_DIMENSIONS,
  SI_WORKSPACE_TABS
} from '../../utils/statisticalIntelligencePresentation';
import { LeagueLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import {
  PiAnalyticalBadge,
  PiDomainCard,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTabButton,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from '../predictionIntelligence/piPrimitives';
import { LightMatchIdentity, LightMetricTile } from '../predictionIntelligence/PiLightShared';
import '../predictionIntelligence/piTheme.css';
import './siTheme.css';

export function StatisticalIntelligenceView({
  index,
  coreSession,
  coreMatches = [],
  piLightIndex = null,
  piAdvancedIndex = null,
  tpiStatus = null,
  initialTab = 'scanner',
  initialBootstrap = null
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [showProvenance, setShowProvenance] = useState(false);
  const [showSourcesTable, setShowSourcesTable] = useState(false);

  const [bootstrap, setBootstrap] = useState(initialBootstrap);
  const [bootstrapLoading, setBootstrapLoading] = useState(false);
  const [bootstrapError, setBootstrapError] = useState(null);

  const [selectedLeaguePath, setSelectedLeaguePath] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [matchSearch, setMatchSearch] = useState('');

  const [loadedLeagues, setLoadedLeagues] = useState({});
  const [loadingLeaguePath, setLoadingLeaguePath] = useState('');
  const [leagueErrors, setLeagueErrors] = useState({});

  const [provenanceDoc, setProvenanceDoc] = useState(null);
  const [provenanceLoading, setProvenanceLoading] = useState(false);
  const [provenanceError, setProvenanceError] = useState(null);
  const [statsSnapshot, setStatsSnapshot] = useState(null);

  const epochRef = useRef(0);

  const clientResult = useMemo(() => {
    if (!index) return { error: 'Index SS-3G absent.' };
    if (coreSession?.loading) return { loadingCore: true };
    try {
      validateSs3gIndex(index, coreSession);
      return { value: createStatisticalIntelligenceClient(index, { maxConcurrency: 2 }) };
    } catch (e) {
      return { error: e.message };
    }
  }, [
    index,
    coreSession?.loading,
    coreSession?.runId,
    coreSession?.sessionId,
    coreSession?.sourceMatrixSha256
  ]);

  // Reset state cleanly if bundle/session changes
  useEffect(() => {
    epochRef.current += 1;
    if (!initialBootstrap) {
      setBootstrap(null);
    }
    setBootstrapError(null);
    setSelectedLeaguePath('');
    setSelectedMatchId('');
    setLoadedLeagues({});
    setLeagueErrors({});
    setProvenanceDoc(null);
    setProvenanceError(null);
    setStatsSnapshot(clientResult.value ? clientResult.value.getStats() : null);
  }, [clientResult.value]);

  // Bootstrap lightweight metadata only (0 league requests at startup!)
  useEffect(() => {
    if (!clientResult.value || bootstrap) return;
    const epoch = epochRef.current;
    setBootstrapLoading(true);
    setBootstrapError(null);

    clientResult.value
      .loadBootstrap()
      .then(data => {
        if (epoch !== epochRef.current) return;
        setBootstrap(data);
        setStatsSnapshot(clientResult.value.getStats());
      })
      .catch(e => {
        if (epoch !== epochRef.current) return;
        setBootstrapError(e?.message || String(e));
      })
      .finally(() => {
        if (epoch === epochRef.current) setBootstrapLoading(false);
      });
  }, [clientResult.value, bootstrap]);

  // On-demand single-league loader (verified SHA-256 + cached)
  const handleLoadLeague = useCallback(
    async leaguePath => {
      if (!clientResult.value || !leaguePath) return null;
      setSelectedLeaguePath(leaguePath);
      if (loadedLeagues[leaguePath]) {
        setStatsSnapshot(clientResult.value.getStats());
        return loadedLeagues[leaguePath];
      }
      const epoch = epochRef.current;
      setLoadingLeaguePath(leaguePath);
      setLeagueErrors(prev => {
        const next = { ...prev };
        delete next[leaguePath];
        return next;
      });
      try {
        const doc = await clientResult.value.loadLeague(leaguePath);
        if (epoch !== epochRef.current) return null;
        setLoadedLeagues(prev => ({
          ...prev,
          [leaguePath]: { doc, byMatchId: indexSs3gLeagueMatches(doc) }
        }));
        setStatsSnapshot(clientResult.value.getStats());
        return doc;
      } catch (e) {
        if (epoch !== epochRef.current) return null;
        setLeagueErrors(prev => ({ ...prev, [leaguePath]: e?.message || String(e) }));
        setStatsSnapshot(clientResult.value.getStats());
        return null;
      } finally {
        if (epoch === epochRef.current) {
          setLoadingLeaguePath(cur => (cur === leaguePath ? '' : cur));
        }
      }
    },
    [clientResult.value, loadedLeagues]
  );

  // On-demand provenance.json loader
  const handleToggleProvenance = useCallback(async () => {
    const nextOpen = !showProvenance;
    setShowProvenance(nextOpen);
    if (nextOpen && !provenanceDoc && clientResult.value && !provenanceLoading) {
      const epoch = epochRef.current;
      setProvenanceLoading(true);
      setProvenanceError(null);
      try {
        const doc = await clientResult.value.loadProvenance();
        if (epoch !== epochRef.current) return;
        setProvenanceDoc(doc);
        setStatsSnapshot(clientResult.value.getStats());
      } catch (e) {
        if (epoch !== epochRef.current) return;
        setProvenanceError(e?.message || String(e));
      } finally {
        if (epoch === epochRef.current) setProvenanceLoading(false);
      }
    }
  }, [showProvenance, provenanceDoc, clientResult.value, provenanceLoading]);

  const joinSummary = useMemo(() => {
    if (!bootstrap?.captureLedger) return null;
    return joinLedgerWithCoreMatches(bootstrap.captureLedger, coreMatches, index);
  }, [bootstrap?.captureLedger, coreMatches, index]);

  const coreByMatchId = useMemo(() => {
    const map = new Map();
    for (const m of Array.isArray(coreMatches) ? coreMatches : []) {
      if (m?.Match_ID) map.set(m.Match_ID, m);
    }
    return map;
  }, [coreMatches]);

  const groupedLeagues = useMemo(
    () => groupSs3gLeaguesCanonically(index?.leagues || []),
    [index?.leagues]
  );

  const visibleLedgerRows = useMemo(() => {
    const rows = joinSummary?.rows || [];
    const q = matchSearch.trim().toLowerCase();
    return rows.filter(r => {
      if (selectedLeaguePath && r.leaguePath !== selectedLeaguePath) return false;
      if (q && !r.fixture.toLowerCase().includes(q) && !r.league.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [joinSummary, selectedLeaguePath, matchSearch]);

  const selectedLedgerRow = useMemo(() => {
    if (!selectedMatchId || !joinSummary?.byMatchId) return null;
    return joinSummary.byMatchId.get(selectedMatchId) || null;
  }, [selectedMatchId, joinSummary]);

  const selectedDetailedJoin = useMemo(() => {
    if (!selectedLedgerRow?.leaguePath) return null;
    const bundle = loadedLeagues[selectedLedgerRow.leaguePath];
    if (!bundle) return null;
    const ss3gMatch = bundle.byMatchId.get(selectedLedgerRow.matchId) || null;
    if (!ss3gMatch) return null;
    return joinDetailedSs3gMatchWithCore(ss3gMatch, coreByMatchId);
  }, [selectedLedgerRow, loadedLeagues, coreByMatchId]);

  const handleSelectMatch = useCallback(
    async row => {
      if (!row) return;
      setSelectedMatchId(row.matchId);
      if (row.leaguePath) {
        setSelectedLeaguePath(row.leaguePath);
        await handleLoadLeague(row.leaguePath);
      }
    },
    [handleLoadLeague]
  );

  const sourceMatrix = useMemo(
    () =>
      buildSourceAvailabilityMatrix({
        coreMatches,
        ss3gIndex: index,
        runReport: bootstrap?.runReport || null,
        ledgerDoc: bootstrap?.captureLedger || null,
        joinSummary,
        piLightIndex,
        piAdvancedIndex,
        tpiStatus
      }),
    [
      coreMatches,
      index,
      bootstrap?.runReport,
      bootstrap?.captureLedger,
      joinSummary,
      piLightIndex,
      piAdvancedIndex,
      tpiStatus
    ]
  );

  // Capture category summary (Mitigation MAJOR-2)
  const captureCounts =
    bootstrap?.captureLedger?.capture_category_counts ||
    index?.execution_metadata?.capture_category_counts ||
    {};
  const dominantCaptureCategory = Object.entries(captureCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const captureMeta = getCaptureCategoryMeta(dominantCaptureCategory);
  const prospectiveAdmissibleCount =
    bootstrap?.captureLedger?.prospective_admissible_fixture_count ?? 0;

  if (clientResult.loadingCore) {
    return (
      <div className="pi-terminal si-lab">
        <PiSurfacePanel className="p-6 flex items-center gap-3 text-xs text-[var(--pi-text-secondary)]">
          <Loader2 size={16} className="animate-spin text-[var(--pi-tab-active)]" />
          <span>Synchronisation de la session Core V9 avant validation SS-3G…</span>
        </PiSurfacePanel>
      </div>
    );
  }

  if (clientResult.error) {
    return (
      <div className="pi-terminal si-lab">
        <PiSurfacePanel domain="risk" className="p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-rose-500 font-bold text-xs uppercase tracking-wider">
            <ShieldAlert size={16} />
            <span>Validation fail-closed Statistical Intelligence échouée</span>
          </div>
          <p className="text-xs text-[var(--pi-text-secondary)] font-mono">{clientResult.error}</p>
        </PiSurfacePanel>
      </div>
    );
  }

  const runReport = bootstrap?.runReport || null;
  const analyticalDocs = bootstrap?.analyticalIndex?.documents || {};
  const gradCounts = runReport?.graduation_summary?.counts_by_graduation_level || {};
  const l3Count = runReport?.graduation_summary?.qualified_l3_signals_count ?? 0;
  const discovery = runReport?.discovery_outside_legacy_super_signals || {};
  const continuity = runReport?.graduation_summary?.slice_1_baseline_continuity_totals || {};
  const nativeFlagsCounts = runReport?.native_super_signals_counts || {};
  const loadedLeaguesCount = Object.keys(loadedLeagues).length;
  const totalLeaguesCount = index?.leagues?.length || 0;

  return (
    <div className="pi-terminal si-lab" data-testid="statistical-intelligence-workspace">
      {/* 1. Compact Desktop-First Epistemic & Telemetry Header */}
      <div className="si-epistemic-bar flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold tracking-tight text-[var(--pi-text-primary)]">
              Statistical Intelligence
            </span>
            <span className="si-milestone-tag">WEB-019 · J1</span>
            <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)]">
              {parseSs3gRunLabel(index.run_id)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <PiWarningBadge title="Mode Shadow strictement analytique sans effet décisionnel">
              ANALYTICAL_SHADOW · NOT_CONFIRMATORY
            </PiWarningBadge>
            <PiAnalyticalBadge tone="insufficient" title="Production NO_CHANGE · decision_effect=NONE">
              decision_effect=NONE · NO_CHANGE
            </PiAnalyticalBadge>
            <PiAnalyticalBadge
              tone={captureMeta.tone}
              title={captureMeta.description}
            >
              {captureMeta.shortLabel} ({prospectiveAdmissibleCount} prospectif)
            </PiAnalyticalBadge>
            <PiAnalyticalBadge tone="insufficient" title="Aucun signal L3 qualifié au checkpoint de référence">
              L3 qualifiés : {l3Count}
            </PiAnalyticalBadge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="hidden xl:flex items-center gap-2 px-2 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[10.5px] font-mono tabular-nums text-[var(--pi-text-muted)]"
            title="Télémétrie d'accès sélectif (0 ligue chargée au démarrage)"
          >
            <span>Ligues: <strong className="text-[var(--pi-text-primary)]">{loadedLeaguesCount}/{totalLeaguesCount}</strong></span>
            <span>·</span>
            <span>Req: {statsSnapshot?.networkRequests ?? 0}</span>
            <span>·</span>
            <span>Cache: {statsSnapshot?.cacheHits ?? 0}</span>
            <span>·</span>
            <span>{formatBytesCompact(statsSnapshot?.bytesTransferred ?? 0)}</span>
          </div>

          <PiTechnicalButton expanded={showProvenance} onClick={handleToggleProvenance}>
            Provenance &amp; Audit
          </PiTechnicalButton>
        </div>
      </div>

      {/* Expandable Provenance & Audit Panel (provenance.json loaded strictly on demand) */}
      {showProvenance && (
        <PiSurfacePanel domain="audit" className="p-3 text-xs flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pi-border-subtle)] pb-2">
            <div className="flex items-center gap-2 font-bold text-[var(--pi-text-primary)]">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span>Provenance cryptographique &amp; Intégrité session</span>
            </div>
            <div className="text-[10.5px] font-mono text-[var(--pi-text-muted)]">
              schema={index.schema_version} · engine={index.signal_engine_version} · diagnostic_id={formatShortSha(index.diagnostic_id, 16)}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 text-[11px] font-mono">
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">RUN ID</div>
              <div className="truncate text-[var(--pi-text-primary)]" title={index.run_id}>{index.run_id}</div>
            </PiWell>
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">Matrix SHA-256 (Vérifié Core)</div>
              <div className="text-emerald-500" title={index.matrix_sha256}>{formatShortSha(index.matrix_sha256, 20)}…</div>
            </PiWell>
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">Scellement SS-3G (UTC)</div>
              <div className="text-[var(--pi-text-primary)]">{formatUtcCompact(index.execution_metadata?.ss3g_wall_clock_sealed_at_utc)}</div>
            </PiWell>
            <PiWell className="p-2">
              <div className="text-[10px] uppercase text-[var(--pi-text-muted)]">Sources immuables scellées</div>
              <div className="text-[var(--pi-text-primary)]">
                {provenanceLoading
                  ? 'Chargement provenance.json…'
                  : provenanceError
                    ? `Erreur : ${provenanceError}`
                    : provenanceDoc
                      ? `${provenanceDoc.immutable_sources_count} fichiers (unchanged=${String(provenanceDoc.before_after_immutable_sources_identical)})`
                      : 'Prêt'}
              </div>
            </PiWell>
          </div>
        </PiSurfacePanel>
      )}

      {bootstrapError && (
        <PiSurfacePanel domain="risk" className="p-3 text-xs text-rose-500 flex items-center gap-2">
          <AlertTriangle size={14} />
          <span>Erreur de chargement du socle SS-3G : {bootstrapError}</span>
        </PiSurfacePanel>
      )}

      {/* 2. Desktop-First Two-Pane Quantitative Workspace */}
      <div className="si-workspace-grid">
        {/* Left Navigation & Quick Match Rail */}
        <aside className="si-rail" aria-label="Sélecteur ligues et rencontres Statistical Intelligence">
          <div className="px-2.5 py-2 border-b border-[var(--pi-border-subtle)] flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-muted)]">
              Périmètre RUN ({totalLeaguesCount} ligues)
            </span>
            {selectedLeaguePath && (
              <button
                type="button"
                onClick={() => setSelectedLeaguePath('')}
                className="text-[10px] font-semibold text-[var(--pi-tab-active)] hover:underline"
              >
                Toutes
              </button>
            )}
          </div>

          {/* Compact League Selector (loads single league strictly on click) */}
          <div className="p-2 border-b border-[var(--pi-border-subtle)] max-h-[240px] overflow-y-auto custom-scrollbar flex flex-col gap-1.5">
            {groupedLeagues.map(group => (
              <div key={group.id} className="flex flex-col gap-0.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] px-1">
                  {group.label}
                </div>
                {group.leagues.map(lg => {
                  const isSelected = selectedLeaguePath === lg.path;
                  const isLoaded = Boolean(loadedLeagues[lg.path]);
                  const isLoading = loadingLeaguePath === lg.path;
                  const rawBytes = analyticalDocs[lg.path]?.bytes;
                  return (
                    <button
                      key={lg.path}
                      type="button"
                      onClick={() => handleLoadLeague(lg.path)}
                      className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] transition-colors text-left border ${
                        isSelected
                          ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)] text-[var(--pi-text-primary)] font-semibold'
                          : 'border-transparent text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)]'
                      }`}
                      title={`${getLeagueDisplayName(lg.league)} · ${lg.match_count} matchs${rawBytes ? ` · ${formatBytesCompact(rawBytes)} brut` : ''}`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <LeagueLogo league={lg.league} size="xs" className="shrink-0" />
                        <span className="truncate">{getLeagueDisplayName(lg.league)}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                        {isLoading ? (
                          <Loader2 size={11} className="animate-spin text-[var(--pi-tab-active)]" />
                        ) : isLoaded ? (
                          <CheckCircle2 size={11} className="text-emerald-500" title="Ligue chargée et vérifiée SHA-256" />
                        ) : null}
                        <span className="text-[var(--pi-text-muted)]">{lg.match_count}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Quick Match List from Ledger joined 1:1 with Core V9 */}
          <div className="px-2.5 py-2 border-b border-[var(--pi-border-subtle)] flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
              <span>Rencontres ({visibleLedgerRows.length})</span>
              {joinSummary && (
                <span className="font-mono text-emerald-500">
                  Core 1:1 ({joinSummary.matchedCount}/{joinSummary.totalLedgerFixtures})
                </span>
              )}
            </div>
            <div className="relative">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-dim)]" />
              <input
                type="text"
                value={matchSearch}
                onChange={e => setMatchSearch(e.target.value)}
                placeholder="Filtrer une rencontre…"
                className="w-full pl-7 pr-2 py-1 rounded text-[11px] bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)] placeholder:text-[var(--pi-text-dim)] focus:outline-none focus:border-[var(--pi-tab-active)]"
              />
            </div>
          </div>

          <div className="si-rail-scroll custom-scrollbar p-1.5 flex flex-col gap-0.5">
            {bootstrapLoading ? (
              <div className="p-3 text-[11px] text-[var(--pi-text-muted)] flex items-center gap-2">
                <Loader2 size={13} className="animate-spin" />
                <span>Chargement du registre des rencontres…</span>
              </div>
            ) : (
              visibleLedgerRows.map(row => {
                const isSelected = selectedMatchId === row.matchId;
                const isLeagueCached = Boolean(row.leaguePath && loadedLeagues[row.leaguePath]);
                return (
                  <button
                    key={row.matchId}
                    type="button"
                    onClick={() => handleSelectMatch(row)}
                    className={`w-full px-2 py-1.5 rounded text-left border transition-colors flex flex-col gap-0.5 ${
                      isSelected
                        ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)]'
                        : 'border-transparent hover:bg-[var(--pi-bg-row-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="font-semibold text-[var(--pi-text-primary)] truncate">
                        {row.fixture}
                      </span>
                      {isLeagueCached && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Données SS-3G en cache" />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[var(--pi-text-muted)]">
                      <span className="truncate">{getLeagueDisplayName(row.league)}</span>
                      <span>{row.joinStatus === 'MATCHED' ? 'Core ✓' : row.joinStatus}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Desktop Workspace Column */}
        <section className="si-main-col min-w-0 flex flex-col gap-2">
          {/* Sub-navigation 3 Spaces + Compact Source Availability Strip */}
          <PiSurfacePanel className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Espaces Statistical Intelligence" className="flex flex-wrap items-center gap-1">
              {SI_WORKSPACE_TABS.map(tab => (
                <PiTabButton
                  key={tab.id}
                  active={activeTab === tab.id}
                  shortLabel={tab.shortLabel}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </PiTabButton>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <PiSecondaryButton
                onClick={() => setShowSourcesTable(prev => !prev)}
                aria-expanded={showSourcesTable}
                className="px-2 py-1 text-[11px]"
              >
                <Database size={12} />
                <span>Disponibilité des sources ({sourceMatrix.filter(s => s.status === 'AVAILABLE').length}/{sourceMatrix.length})</span>
              </PiSecondaryButton>
            </div>
          </PiSurfacePanel>

          {/* Explicit Cross-Source Availability Matrix (Mitigation MAJOR-3) */}
          {showSourcesTable && (
            <PiDomainCard domain="audit" title="Matrice de disponibilité & autorité des sources (RUN courant)">
              <div className="overflow-x-auto">
                <table className="si-compact-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Statut</th>
                      <th>Couverture réelle</th>
                      <th>Autorité / Périmètre</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sourceMatrix.map(src => {
                      const sm =
                        src.status === 'INTEGRITY_ERROR'
                          ? { label: 'Erreur intégrité', tone: 'contradicted' }
                          : src.status === 'LOADING'
                            ? { label: 'Chargement…', tone: 'conditional' }
                            : src.status === 'IDLE'
                              ? { label: 'Non chargé', tone: 'insufficient' }
                              : getSourceStatusMeta(src.status);
                      return (
                        <tr key={src.id}>
                          <td className="font-semibold text-[var(--pi-text-primary)] whitespace-nowrap">{src.label}</td>
                          <td>
                            <PiAnalyticalBadge tone={sm.tone}>{sm.label}</PiAnalyticalBadge>
                          </td>
                          <td className="font-mono">{src.coverageText}</td>
                          <td className="font-mono text-[10.5px] text-[var(--pi-text-muted)]">{src.authority}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </PiDomainCard>
          )}

          {/* Error banner if a league load failed */}
          {Object.keys(leagueErrors).length > 0 && (
            <PiSurfacePanel domain="risk" className="p-2.5 text-xs text-rose-500 flex items-center gap-2">
              <AlertTriangle size={14} />
              <span>
                Échec chargement ligue : {Object.entries(leagueErrors).map(([k, v]) => `${k} (${v})`).join(' · ')}
              </span>
            </PiSurfacePanel>
          )}

          {/* SPACE 1: STATISTICAL SCANNER (J1 Shell + Live Run Report KPIs + J2 Placeholders) */}
          {activeTab === 'scanner' && (
            <div className="flex flex-col gap-2" data-testid="si-space-scanner">
              <div className="si-kpi-grid">
                <LightMetricTile
                  label="Matchs RUN"
                  value={runReport?.matches_total ?? index.leagues.reduce((a, l) => a + l.match_count, 0)}
                  note={`${runReport?.leagues_total ?? totalLeaguesCount} ligues · 0 ligue préchargée`}
                />
                <LightMetricTile
                  label="Candidats L2"
                  value={gradCounts.L2_CANDIDATE_SUPER_SIGNAL ?? '—'}
                  note="UNCALIBRATED_SHADOW"
                />
                <LightMetricTile
                  label="Structures L1"
                  value={gradCounts.L1_REMARKABLE_STRUCTURE ?? '—'}
                  note="Remarquables (non L2)"
                />
                <LightMetricTile
                  label="L3 Qualifiés"
                  value={l3Count}
                  note="Invariant checkpoint = 0"
                />
                <LightMetricTile
                  label="Hors 6 Flags Natifs"
                  value={discovery.matches_with_zero_legacy_flags_and_l2_candidates ?? '—'}
                  note={`sur ${discovery.matches_with_zero_legacy_flags ?? '—'} matchs à 0 flag`}
                />
                <LightMetricTile
                  label="Continuité S1 → S2A"
                  value={continuity.retained_in_slice_2a_md3 ?? '—'}
                  note={`+${continuity.new_in_slice_2a_md3 ?? 0} nouv. · -${continuity.retired_from_slice_1 ?? 0} ret.`}
                />
              </div>

              {/* Compact Native 6-Flags Parity Strip + League On-Demand Access Table */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-2">
                <PiDomainCard domain="pi" title="Accès sélectif par ligue (SHA-256 · 0 préchargement)" className="xl:col-span-7">
                  <div className="overflow-x-auto max-h-[340px] custom-scrollbar">
                    <table className="si-compact-table">
                      <thead>
                        <tr>
                          <th>Ligue</th>
                          <th>Matchs</th>
                          <th>Brut</th>
                          <th>État cache</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {index.leagues.map(lg => {
                          const isLoaded = Boolean(loadedLeagues[lg.path]);
                          const isLoading = loadingLeaguePath === lg.path;
                          const bytes = analyticalDocs[lg.path]?.bytes;
                          return (
                            <tr key={lg.path} data-selected={selectedLeaguePath === lg.path ? 'true' : 'false'}>
                              <td className="font-semibold text-[var(--pi-text-primary)] whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5">
                                  <LeagueLogo league={lg.league} size="xs" />
                                  {getLeagueDisplayName(lg.league)}
                                </span>
                              </td>
                              <td className="font-mono tabular-nums">{lg.match_count}</td>
                              <td className="font-mono tabular-nums">{formatBytesCompact(bytes)}</td>
                              <td>
                                {isLoaded ? (
                                  <PiAnalyticalBadge tone="strong">En cache (SHA-256 ✓)</PiAnalyticalBadge>
                                ) : (
                                  <PiAnalyticalBadge tone="insufficient">Non chargée</PiAnalyticalBadge>
                                )}
                              </td>
                              <td>
                                <PiSecondaryButton
                                  onClick={() => handleLoadLeague(lg.path)}
                                  disabled={isLoading}
                                  className="px-2 py-0.5 text-[10.5px]"
                                >
                                  {isLoading ? 'Chargement…' : isLoaded ? 'Sélectionner' : 'Charger'}
                                </PiSecondaryButton>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </PiDomainCard>

                <div className="xl:col-span-5 flex flex-col gap-2">
                  <PiDomainCard domain="det" title="Parité 6 Super Signals natifs V9">
                    <div className="p-2.5 grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                      {Object.entries(nativeFlagsCounts).map(([flag, count]) => (
                        <PiWell key={flag} className="px-2 py-1.5 flex items-center justify-between gap-2">
                          <span className="truncate text-[10.5px]" title={flag}>{flag}</span>
                          <strong className="text-[var(--pi-text-primary)] tabular-nums">{count}</strong>
                        </PiWell>
                      ))}
                    </div>
                  </PiDomainCard>

                  <PiDomainCard domain="diag" title="Dimensions prévues — Jalon J2 (Statistical Scanner)">
                    <div className="p-2.5 flex flex-col gap-2">
                      {SI_PLANNED_DIMENSIONS.scanner.map(dim => (
                        <PiWell key={dim.id} className="p-2 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-bold text-[var(--pi-text-primary)]">{dim.title}</span>
                            <span className="si-milestone-tag">{dim.milestone}</span>
                          </div>
                          <p className="text-[11px] text-[var(--pi-text-muted)] leading-snug">{dim.detail}</p>
                        </PiWell>
                      ))}
                    </div>
                  </PiDomainCard>
                </div>
              </div>
            </div>
          )}

          {/* SPACE 2: MATCH INVESTIGATION (J1 Shell + Live 1:1 Join Verification + 6 Dimensions Roadmap) */}
          {activeTab === 'investigation' && (
            <div className="flex flex-col gap-2" data-testid="si-space-investigation">
              <PiSurfacePanel className="p-3 flex flex-wrap items-center justify-between gap-3">
                {selectedLedgerRow ? (
                  <>
                    <LightMatchIdentity
                      matchup={selectedLedgerRow.fixture}
                      matchId={selectedLedgerRow.matchId}
                      league={selectedLedgerRow.league}
                      kickoffUtc={selectedLedgerRow.kickoffUtc}
                      size="sm"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PiAnalyticalBadge tone={selectedDetailedJoin?.status === 'MATCHED' ? 'strong' : 'conditional'}>
                        Jointure Core V9 : {selectedDetailedJoin?.status || selectedLedgerRow.joinStatus}
                      </PiAnalyticalBadge>
                      <PiAnalyticalBadge tone={getCaptureCategoryMeta(selectedLedgerRow.captureCategory).tone}>
                        {selectedLedgerRow.captureCategory}
                      </PiAnalyticalBadge>
                      {selectedDetailedJoin?.ss3gMatch && (
                        <PiAnalyticalBadge tone="insufficient">
                          Signaux SS-3G : {selectedDetailedJoin.ss3gMatch.super_signals_enriched?.length ?? 0}
                        </PiAnalyticalBadge>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-[var(--pi-text-muted)]">
                    <FileSearch size={15} />
                    <span>Sélectionnez une rencontre dans le panneau de gauche pour charger sa ligue à la demande et vérifier la jointure exacte Core V9 ↔ SS-3G.</span>
                  </div>
                )}
              </PiSurfacePanel>

              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                {SI_PLANNED_DIMENSIONS.investigation.map(dim => (
                  <PiDomainCard
                    key={dim.id}
                    domain={dim.milestone === 'J5' ? 'expert' : 'pi'}
                    title={dim.title}
                    headerRight={<span className="si-milestone-tag">{dim.milestone}</span>}
                  >
                    <div className="p-3 flex flex-col gap-1.5 text-[11.5px]">
                      <p className="text-[var(--pi-text-muted)] leading-snug">{dim.detail}</p>
                      <div className="text-[10.5px] font-mono text-[var(--pi-text-dim)] pt-1 border-t border-[var(--pi-border-subtle)]">
                        {selectedDetailedJoin?.ss3gMatch
                          ? `Données sources prêtes en mémoire (${selectedLedgerRow.matchId}) — restitution complète en ${dim.milestone}.`
                          : `Non implémenté en J1 — livré au jalon ${dim.milestone}.`}
                      </div>
                    </div>
                  </PiDomainCard>
                ))}
              </div>
            </div>
          )}

          {/* SPACE 3: UNIFIED MODEL DIAGNOSTICS (J1 Shell + Epistemic Isolation + J4 Roadmap) */}
          {activeTab === 'diagnostics' && (
            <div className="flex flex-col gap-2" data-testid="si-space-diagnostics">
              <PiSurfacePanel domain="diag" className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={14} className="text-[var(--pi-dom-diag)] shrink-0" />
                  <span className="font-bold text-[var(--pi-text-primary)]">
                    Isolation épistémique Goals vs Marchés Statistiques :
                  </span>
                  <span className="font-mono text-[11px] text-[var(--pi-text-secondary)]">
                    goals_l3_auc_regulator_applicable=false
                  </span>
                </div>
                <span className="text-[11px] text-[var(--pi-text-muted)]">
                  Les multiplicateurs Goals L4 et le régulateur L3 AUC n’agissent jamais sur Prop_Bets / Team_Stat_Markets.
                </span>
              </PiSurfacePanel>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                {SI_PLANNED_DIMENSIONS.diagnostics.map(dim => (
                  <PiDomainCard
                    key={dim.id}
                    domain="diag"
                    title={dim.title}
                    headerRight={<span className="si-milestone-tag">{dim.milestone}</span>}
                  >
                    <div className="p-3 flex flex-col gap-1.5 text-[11.5px]">
                      <p className="text-[var(--pi-text-muted)] leading-snug">{dim.detail}</p>
                      <div className="text-[10.5px] font-mono text-[var(--pi-text-dim)] pt-1 border-t border-[var(--pi-border-subtle)]">
                        {selectedDetailedJoin?.ss3gMatch
                          ? `MD-1..MD-7 disponibles en mémoire (${selectedLedgerRow.matchId}) — vue complète en ${dim.milestone}.`
                          : `Non implémenté en J1 — livré au jalon ${dim.milestone}.`}
                      </div>
                    </div>
                  </PiDomainCard>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
