import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  getTpiMatchKey,
  loadTeamPlayerIntelligenceBatch,
  evaluateTeamAlertState,
  getActiveTeamAlert,
  createRequestGate
} from '../utils/teamPlayerIntelligenceLoader.js';

function resolveAlertPlayers(alert, team, analysis) {
  if (!alert || !Array.isArray(alert.observation_ids)) return [];
  const playersById = new Map((team?.players || []).map(p => [p.observation_id, p]));
  const sigById = new Map(
    (analysis?.structured?.player_significance || []).map(item => [item.observation_id, item])
  );
  return alert.observation_ids.map(oid => {
    const player = playersById.get(oid) || null;
    const sig = sigById.get(oid) || null;
    return {
      observation_id: oid,
      name: player?.name || oid,
      position: player?.position || null,
      availability: player?.availability || null,
      level: sig?.level || null,
      sector: sig?.sector || null,
      disruption_state: sig?.disruption_state || null
    };
  });
}

function computeEffectiveDeadlineMs(analysis, fixture) {
  const validMs = Date.parse(analysis?.valid_until);
  const kickoffMs = Date.parse(fixture?.kickoff_utc);
  if (Number.isFinite(validMs) && Number.isFinite(kickoffMs)) return Math.min(validMs, kickoffMs);
  if (Number.isFinite(validMs)) return validMs;
  if (Number.isFinite(kickoffMs)) return kickoffMs;
  return null;
}

/**
 * Pure snapshot builder deriving active alerts, per-team metadata, unique alert match keys,
 * and next expiration deadline from a validated TPI batch Map at timestamp `now`.
 */
export function buildMatchAlertsSnapshot(matches, tpiMatchesMap, now) {
  const byMatchKey = new Map();
  const squadAlertMatchKeys = new Set();
  let activeAlertsCount = 0;
  let nextDeadlineMs = null;
  let integrityErrorCount = 0;
  let matchedCount = 0;
  let unavailableCount = 0;
  let invalidCount = 0;

  for (const match of matches || []) {
    const key = getTpiMatchKey(match);
    if (!key) continue;
    const entry = tpiMatchesMap instanceof Map ? tpiMatchesMap.get(key) : null;
    if (!entry) continue;

    if (entry.status === 'unavailable') {
      unavailableCount++;
      byMatchKey.set(key, { entry, teams: [null, null], hasActiveAlert: false, highestLevel: null });
      continue;
    }
    if (entry.status !== 'matched') {
      invalidCount++;
      byMatchKey.set(key, { entry, teams: [null, null], hasActiveAlert: false, highestLevel: null });
      continue;
    }

    matchedCount++;
    const fixture = entry.fixture;
    const teams = fixture.teams.map((team, idx) => {
      const analysis = entry.analyses?.[idx] || null;
      const alertState = evaluateTeamAlertState(analysis, fixture, now, { attestation: entry.attestation });
      const alert = getActiveTeamAlert(analysis, fixture, now, { attestation: entry.attestation });

      if (alertState.state === 'integrity_error') {
        integrityErrorCount++;
      }

      if (analysis?.status === 'current' && analysis?.temporal_scope === 'prematch') {
        const deadline = computeEffectiveDeadlineMs(analysis, fixture);
        if (Number.isFinite(deadline) && deadline > now) {
          nextDeadlineMs = nextDeadlineMs == null ? deadline : Math.min(nextDeadlineMs, deadline);
        }
      }

      const effectiveDeadlineMs = alert ? computeEffectiveDeadlineMs(analysis, fixture) : null;
      const effectiveDeadlineIso =
        effectiveDeadlineMs != null && Number.isFinite(effectiveDeadlineMs)
          ? new Date(effectiveDeadlineMs).toISOString()
          : null;

      return {
        side: idx,
        team,
        analysis,
        alertState,
        alert,
        players: alert ? resolveAlertPlayers(alert, team, analysis) : [],
        effectiveDeadlineMs,
        effectiveDeadlineIso
      };
    });

    const teamAlerts = teams.map(t => t.alert).filter(Boolean);
    const hasActiveAlert = teamAlerts.length > 0;
    if (hasActiveAlert) {
      squadAlertMatchKeys.add(key);
      activeAlertsCount += teamAlerts.length;
    }
    const highestLevel = teamAlerts.some(a => a.level === 'high')
      ? 'high'
      : teamAlerts.length > 0
        ? 'moderate'
        : null;

    byMatchKey.set(key, { entry, teams, hasActiveAlert, highestLevel });
  }

  return {
    byMatchKey,
    squadAlertMatchKeys,
    activeAlertsCount,
    activeMatchesCount: squadAlertMatchKeys.size,
    nextDeadlineMs,
    integrityErrorCount,
    matchedCount,
    unavailableCount,
    invalidCount
  };
}

/**
 * Explicitly separate loading, unavailability, integrity failure, and active readiness
 * so a provisional 0 is never presented as a definitive absence of alerts.
 */
export function deriveFilterAvailability({
  status,
  matchedCount = 0,
  invalidCount = 0,
  integrityErrorCount = 0,
  activeMatchesCount = 0
} = {}) {
  if (status === 'loading') {
    return {
      state: 'loading',
      ready: false,
      hasIntegrityWarning: false,
      countToken: '…',
      title: 'Chargement des alertes effectif en cours…'
    };
  }
  if (
    status === 'integrity_error' ||
    (matchedCount === 0 && (integrityErrorCount > 0 || invalidCount > 0))
  ) {
    return {
      state: 'integrity_error',
      ready: false,
      hasIntegrityWarning: true,
      countToken: '!',
      title: 'Erreur d’intégrité des alertes effectif (mode sécurisé fail-closed)'
    };
  }
  if (status === 'unavailable' || status === 'idle' || !status) {
    return {
      state: 'unavailable',
      ready: false,
      hasIntegrityWarning: false,
      countToken: '—',
      title: 'Alertes effectif indisponibles pour cette session'
    };
  }
  if (status === 'ready' && (integrityErrorCount > 0 || invalidCount > 0)) {
    return {
      state: 'partial_integrity_error',
      ready: true,
      hasIntegrityWarning: true,
      countToken: null,
      title: 'Certaines ligues présentent une erreur d’intégrité et sont exclues par sécurité'
    };
  }
  return {
    state: 'ready',
    ready: true,
    hasIntegrityWarning: false,
    countToken: null,
    title:
      activeMatchesCount > 0
        ? `${activeMatchesCount} rencontre(s) avec alerte effectif active`
        : 'Aucune alerte effectif active'
  };
}

/**
 * Shared session store for Team & Player Intelligence across MatchList, filters, and Teams.
 */
export function useTeamPlayerIntelligenceSession(sessionData, sessionMetadata, options = {}) {
  const matches = Array.isArray(sessionData?.matches) ? sessionData.matches : [];
  const firstBatchFile = matches.find(m => m?.team_player_batch_file)?.team_player_batch_file || '';
  const sessionKey = `${sessionMetadata?.sessionId || ''}:${sessionMetadata?.sourceMatrix || ''}:${firstBatchFile}:${matches.length}`;

  const gateRef = useRef(createRequestGate());
  const inFlightRef = useRef(false);
  const matchesRef = useRef(matches);
  const optionsRef = useRef(options);
  matchesRef.current = matches;
  optionsRef.current = options;

  const [now, setNow] = useState(() => Date.now());
  const [state, setState] = useState(() => ({
    sessionKey,
    status: matches.length > 0 ? 'loading' : 'idle',
    matchesMap: new Map(),
    leagueStates: new Map()
  }));

  const runFetchWave = useCallback(async (targetKey, targetMatches) => {
    if (!targetMatches.length) {
      inFlightRef.current = false;
      setState({
        sessionKey: targetKey,
        status: 'idle',
        matchesMap: new Map(),
        leagueStates: new Map()
      });
      return;
    }

    const isActive = gateRef.current.begin();
    inFlightRef.current = true;
    try {
      const result = await loadTeamPlayerIntelligenceBatch(targetMatches, optionsRef.current);
      if (!isActive()) return;

      const matchEntries = Array.from(result.matches.values());
      const matchedEntries = matchEntries.filter(entry => entry?.status === 'matched');
      const invalidEntries = matchEntries.filter(entry => entry?.status === 'invalid');
      const loadedLeagues = Array.from(result.leagueStates.values()).filter(l => l.status === 'loaded');
      const hasApplicableAttestationFailure =
        loadedLeagues.length > 0 &&
        loadedLeagues.every(l => l.attestation?.status === 'integrity_error');

      let nextStatus = 'ready';
      if (loadedLeagues.length === 0) {
        nextStatus = 'unavailable';
      } else if (
        hasApplicableAttestationFailure ||
        (matchedEntries.length === 0 && invalidEntries.length > 0)
      ) {
        nextStatus = 'integrity_error';
      }

      setNow(Date.now());
      setState({
        sessionKey: targetKey,
        status: nextStatus,
        matchesMap: result.matches,
        leagueStates: result.leagueStates
      });
    } catch {
      if (!isActive()) return;
      setState({
        sessionKey: targetKey,
        status: 'unavailable',
        matchesMap: new Map(),
        leagueStates: new Map()
      });
    } finally {
      if (isActive()) {
        inFlightRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    gateRef.current.cancel();
    inFlightRef.current = false;
    setState({
      sessionKey,
      status: matches.length > 0 ? 'loading' : 'idle',
      matchesMap: new Map(),
      leagueStates: new Map()
    });
    runFetchWave(sessionKey, matches);
    return () => {
      gateRef.current.cancel();
      inFlightRef.current = false;
    };
  }, [sessionKey, runFetchWave]);

  const refresh = useCallback(() => {
    setNow(Date.now());
    if (inFlightRef.current || !matchesRef.current.length) return;
    runFetchWave(sessionKey, matchesRef.current);
  }, [sessionKey, runFetchWave]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const handleFocus = () => refresh();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refresh]);

  const effectiveMatchesMap = state.sessionKey === sessionKey ? state.matchesMap : new Map();
  const effectiveStatus =
    state.sessionKey === sessionKey ? state.status : matches.length > 0 ? 'loading' : 'idle';

  const snapshot = useMemo(
    () => buildMatchAlertsSnapshot(matches, effectiveMatchesMap, now),
    [matches, effectiveMatchesMap, now]
  );

  useEffect(() => {
    if (snapshot.nextDeadlineMs == null) return undefined;
    const delay = Math.max(0, Math.min(2147483647, snapshot.nextDeadlineMs - Date.now()));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [snapshot.nextDeadlineMs, now]);

  const filterAvailability = useMemo(
    () =>
      deriveFilterAvailability({
        status: effectiveStatus,
        matchedCount: snapshot.matchedCount,
        invalidCount: snapshot.invalidCount,
        integrityErrorCount: snapshot.integrityErrorCount,
        activeMatchesCount: snapshot.activeMatchesCount
      }),
    [effectiveStatus, snapshot.matchedCount, snapshot.invalidCount, snapshot.integrityErrorCount, snapshot.activeMatchesCount]
  );

  return {
    status: effectiveStatus,
    now,
    matchesMap: effectiveMatchesMap,
    snapshot,
    filterAvailability,
    refresh
  };
}
