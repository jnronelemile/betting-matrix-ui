import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { availabilityKind } from '../src/utils/squadAvailability.js';
import {
  INITIAL_FILTERS_STATE,
  filterMatches,
  getNextFiltersState,
  computeWhatIfCount,
  countActiveFilters,
  getActiveFilterChips
} from '../src/utils/filterPredicates.js';
import { getTpiMatchKey } from '../src/utils/teamPlayerIntelligenceLoader.js';
import {
  buildMatchAlertsSnapshot,
  deriveFilterAvailability
} from '../src/hooks/useTeamPlayerIntelligenceSession.js';

// 1. Existing synthetic disciplinary checks (Teams)
const suspension = {
  availability: 'suspended',
  reason: 'red card',
  confirmation: 'provider_reported',
  suspension_applicability: 'unverified',
  evidence: []
};
assert.equal(availabilityKind(suspension), 'suspended');
const official = {
  ...suspension,
  confirmation: 'official_confirmed',
  suspension_applicability: 'confirmed',
  evidence: [{ source: 'official' }]
};
assert.equal(availabilityKind(official), 'red_card');
assert.equal(availabilityKind({ ...official, reason: 'yellow card accumulation' }), 'yellow_card');
assert.equal(availabilityKind({ ...official, reason: 'unknown' }), 'suspended');
assert.equal(availabilityKind({ availability: 'injured' }), 'injured');
assert.equal(availabilityKind({ availability: 'doubtful' }), 'doubtful');

const tpiComponent = fs.readFileSync('src/components/dashboard/TeamPlayerIntelligence.jsx', 'utf8');
assert.ok(tpiComponent.includes('PlayerAvailabilityIcon'));
assert.ok(tpiComponent.includes('coverageLabels'));
assert.ok(tpiComponent.includes('sharedStatus'));

// 2. Shared alert snapshot & expiration logic (moderate, high, double alert, fail-closed, deadlines)
function makeStructuredEntry({
  matchId,
  kickoffUtc,
  validUntil,
  generatedAt = '2026-12-10T10:00:00Z',
  homeAlert = null,
  awayAlert = null,
  verified = true
}) {
  const mkAnalysis = (teamId, obsId, alertSpec) => {
    if (!alertSpec) return null;
    return {
      match_id: matchId,
      team_id: teamId,
      status: 'current',
      temporal_scope: 'prematch',
      generated_at: generatedAt,
      valid_until: validUntil,
      text: '',
      observation_ids: [obsId],
      supplements: [],
      structured: {
        task_id: 'DATA-005',
        rules_version: 'data_005_v1',
        synthesis: {
          main_information: { text: 'Synthèse.', observation_ids: [obsId], claim_ids: ['c1'], classification: 'fact' },
          findings: [],
          sectors: alertSpec.sectors,
          interpretation: null,
          uncertainties: []
        },
        player_significance: [
          {
            observation_id: obsId,
            level: alertSpec.playerLevel || 'important',
            sector: alertSpec.sectors[0] || 'midfield',
            disruption_state: 'new'
          }
        ],
        availability_assessment: {
          result: 'alert',
          disruption_state: 'new',
          reasons: [],
          alert: {
            alert_id: `${matchId}_${teamId}`,
            level: alertSpec.level,
            rule_ids: [alertSpec.level === 'high' ? 'new_major' : 'new_important'],
            justification: [alertSpec.justification],
            observation_ids: [obsId],
            claim_ids: ['c1'],
            sectors: alertSpec.sectors
          }
        }
      }
    };
  };

  return {
    status: 'matched',
    attestation: verified
      ? { verified: true, status: 'verified' }
      : { verified: false, status: 'integrity_error', reason: 'ATTESTATION_FILE_HASH_MISMATCH' },
    fixture: {
      match_id: matchId,
      kickoff_utc: kickoffUtc,
      teams: [
        {
          team_id: '10',
          name: 'Home Club',
          coverage: 'reported',
          players: [{ observation_id: '10:1', name: 'Player Home', position: 'Midfielder', availability: 'injured' }]
        },
        {
          team_id: '20',
          name: 'Away Club',
          coverage: 'reported',
          players: [{ observation_id: '20:1', name: 'Player Away', position: 'Defender', availability: 'injured' }]
        }
      ]
    },
    analyses: [
      mkAnalysis('10', '10:1', homeAlert),
      mkAnalysis('20', '20:1', awayAlert)
    ]
  };
}

const mDual = {
  League: 'Bundesliga',
  fotmob_match_id: '1001',
  Matchup: 'Home Club vs Away Club',
  isFinalPick: true,
  Serie_Intelligence: { LIVE_SIGNALS: ['HOME_LATE_SURGE_EXPECTED'] }
};
const mHigh = {
  League: 'SerieA',
  fotmob_match_id: '1002',
  Matchup: 'Alpha vs Beta',
  isFinalPick: false
};
const mCorrupt = {
  League: 'Ligue1',
  fotmob_match_id: '1003',
  Matchup: 'Gamma vs Delta',
  isFinalPick: true
};
const mUnavail = {
  League: 'LaLiga',
  fotmob_match_id: '1004',
  Matchup: 'Epsilon vs Zeta',
  isFinalPick: false
};

const tpiMap = new Map([
  [
    getTpiMatchKey(mDual),
    makeStructuredEntry({
      matchId: '1001',
      kickoffUtc: '2026-12-10T18:00:00Z',
      validUntil: '2026-12-10T16:00:00Z',
      homeAlert: {
        level: 'moderate',
        playerLevel: 'important',
        sectors: ['midfield'],
        justification: "Nouvelle indisponibilité d'un joueur important documenté."
      },
      awayAlert: {
        level: 'moderate',
        playerLevel: 'important',
        sectors: ['defence'],
        justification: "Nouvelle indisponibilité d'un joueur important documenté."
      }
    })
  ],
  [
    getTpiMatchKey(mHigh),
    makeStructuredEntry({
      matchId: '1002',
      kickoffUtc: '2026-12-10T17:00:00Z',
      validUntil: '2026-12-10T19:00:00Z',
      homeAlert: {
        level: 'high',
        playerLevel: 'major',
        sectors: ['attack'],
        justification: "Nouvelle indisponibilité d'un joueur majeur documenté."
      }
    })
  ],
  [
    getTpiMatchKey(mCorrupt),
    makeStructuredEntry({
      matchId: '1003',
      kickoffUtc: '2026-12-10T20:00:00Z',
      validUntil: '2026-12-10T20:00:00Z',
      homeAlert: {
        level: 'high',
        playerLevel: 'major',
        sectors: ['attack'],
        justification: 'Must be blocked by integrity error.'
      },
      verified: false
    })
  ],
  [getTpiMatchKey(mUnavail), { status: 'unavailable' }]
]);

const allMatches = [mDual, mHigh, mCorrupt, mUnavail];
const tActive = Date.parse('2026-12-10T12:00:00Z');
const snap1 = buildMatchAlertsSnapshot(allMatches, tpiMap, tActive);

// Double alert counts ONCE in squadAlertMatchKeys / activeMatchesCount, while keeping 2 team alerts
assert.equal(snap1.activeMatchesCount, 2);
assert.equal(snap1.squadAlertMatchKeys.size, 2);
assert.equal(snap1.activeAlertsCount, 3);
assert.equal(snap1.integrityErrorCount, 2);
assert.equal(snap1.unavailableCount, 1);
assert.equal(snap1.byMatchKey.get(getTpiMatchKey(mDual)).teams[0].alert.level, 'moderate');
assert.equal(snap1.byMatchKey.get(getTpiMatchKey(mDual)).teams[1].alert.level, 'moderate');
assert.equal(snap1.byMatchKey.get(getTpiMatchKey(mHigh)).highestLevel, 'high');
assert.equal(snap1.byMatchKey.get(getTpiMatchKey(mCorrupt)).hasActiveAlert, false);
assert.equal(snap1.nextDeadlineMs, Date.parse('2026-12-10T16:00:00Z'));

// At valid_until of mDual (16:00), mDual disappears automatically, leaving only mHigh
const snap2 = buildMatchAlertsSnapshot(allMatches, tpiMap, Date.parse('2026-12-10T16:00:00Z'));
assert.equal(snap2.activeMatchesCount, 1);
assert.equal(snap2.squadAlertMatchKeys.has(getTpiMatchKey(mDual)), false);
assert.equal(snap2.squadAlertMatchKeys.has(getTpiMatchKey(mHigh)), true);
assert.equal(snap2.nextDeadlineMs, Date.parse('2026-12-10T17:00:00Z'));

// At kickoff of mHigh (17:00, even though valid_until is 19:00), mHigh disappears automatically
const snap3 = buildMatchAlertsSnapshot(allMatches, tpiMap, Date.parse('2026-12-10T17:00:00Z'));
assert.equal(snap3.activeMatchesCount, 0);
assert.equal(snap3.activeAlertsCount, 0);

// 3. Filter availability states (no provisional 0 presented as definitive)
assert.equal(deriveFilterAvailability({ status: 'loading' }).countToken, '…');
assert.equal(deriveFilterAvailability({ status: 'loading' }).ready, false);
assert.equal(deriveFilterAvailability({ status: 'unavailable' }).countToken, '—');
assert.equal(deriveFilterAvailability({ status: 'unavailable' }).ready, false);
assert.equal(deriveFilterAvailability({ status: 'integrity_error', matchedCount: 0, integrityErrorCount: 2 }).countToken, '!');
assert.equal(deriveFilterAvailability({ status: 'integrity_error', matchedCount: 0, integrityErrorCount: 2 }).ready, false);
assert.equal(deriveFilterAvailability({ status: 'ready', matchedCount: 0, invalidCount: 2 }).state, 'integrity_error');
assert.equal(deriveFilterAvailability({ status: 'ready', matchedCount: 0, invalidCount: 2 }).ready, false);
const partialAvail = deriveFilterAvailability({ status: 'ready', matchedCount: 2, integrityErrorCount: 1, activeMatchesCount: 2 });
assert.equal(partialAvail.ready, true);
assert.equal(partialAvail.hasIntegrityWarning, true);
const partialInvalidAvail = deriveFilterAvailability({ status: 'ready', matchedCount: 2, invalidCount: 1, activeMatchesCount: 2 });
assert.equal(partialInvalidAvail.state, 'partial_integrity_error');
assert.equal(partialInvalidAvail.ready, true);
assert.equal(partialInvalidAvail.hasIntegrityWarning, true);
assert.equal(deriveFilterAvailability({ status: 'ready', matchedCount: 2, integrityErrorCount: 0, activeMatchesCount: 2 }).state, 'ready');

// Valid data without attestation must still expose native alerts (no ATTESTATION_MISSING block)
const mNoAtt = {
  League: 'Premier League',
  fotmob_match_id: '1005',
  Matchup: 'NoAtt Home vs NoAtt Away',
  isFinalPick: false
};
const noAttEntry = makeStructuredEntry({
  matchId: '1005',
  kickoffUtc: '2026-12-10T18:00:00Z',
  validUntil: '2026-12-10T16:00:00Z',
  homeAlert: {
    level: 'high',
    playerLevel: 'major',
    sectors: ['attack'],
    justification: "Nouvelle indisponibilité d'un joueur majeur documenté."
  }
});
noAttEntry.attestation = { verified: false, status: 'not_provided', applicable: false, reason: null };
const snapNoAtt = buildMatchAlertsSnapshot([mNoAtt], new Map([[getTpiMatchKey(mNoAtt), noAttEntry]]), tActive);
assert.equal(snapNoAtt.activeMatchesCount, 1);
assert.equal(snapNoAtt.activeAlertsCount, 1);
assert.equal(snapNoAtt.integrityErrorCount, 0);

// Obsolete attestation from another batch must not block valid current data
const obsoleteEntry = {
  ...noAttEntry,
  attestation: { verified: false, status: 'obsolete', applicable: false, reason: 'ATTESTATION_BATCH_MISMATCH' }
};
const snapObsolete = buildMatchAlertsSnapshot([mNoAtt], new Map([[getTpiMatchKey(mNoAtt), obsoleteEntry]]), tActive);
assert.equal(snapObsolete.activeMatchesCount, 1);
assert.equal(snapObsolete.integrityErrorCount, 0);

// 4. Filter predicates (squadAlertsOnly), composition, what-if counts, chips and reset
const ctx = { squadAlertMatchKeys: snap1.squadAlertMatchKeys };
const s1 = getNextFiltersState(INITIAL_FILTERS_STATE, 'squadAlertsOnly');
assert.equal(s1.squadAlertsOnly, true);
assert.equal(filterMatches(allMatches, s1, ctx).length, 2);
assert.equal(computeWhatIfCount(allMatches, INITIAL_FILTERS_STATE, 'squadAlertsOnly', null, ctx), 2);
assert.equal(computeWhatIfCount(allMatches, { ...INITIAL_FILTERS_STATE, masterPicksOnly: true }, 'squadAlertsOnly', null, ctx), 1);
assert.equal(countActiveFilters(s1), 1);
assert.deepEqual(getActiveFilterChips(s1), [{ key: 'squadAlertsOnly', label: 'Alertes effectif' }]);
assert.deepEqual(getNextFiltersState(s1, 'squadAlertsOnly'), INITIAL_FILTERS_STATE);

// 5. SSR checks for SquadAlertBadge (moderate orange, high red, popover details, no injury counters)
const require = createRequire(import.meta.url);
const { buildSync } = require('esbuild');
const { renderToStaticMarkup } = require('react-dom/server');
const React = require('react');
const compiled = buildSync({
  entryPoints: ['src/components/SquadAlertBadge.jsx'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  external: ['react', 'react-dom']
}).outputFiles[0].text;
const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled)(require, mod, mod.exports);
const { SquadAlertBadge, computePopoverPosition } = mod.exports;

const dualInfo = snap1.byMatchKey.get(getTpiMatchKey(mDual)).teams[0];
const highInfo = snap1.byMatchKey.get(getTpiMatchKey(mHigh)).teams[0];
assert.equal(renderToStaticMarkup(React.createElement(SquadAlertBadge, { teamName: 'None', alertInfo: null })), '');

const modHtml = renderToStaticMarkup(
  React.createElement(SquadAlertBadge, {
    teamName: 'Home Club',
    alertInfo: dualInfo,
    onOpenTeams: () => {},
    defaultOpen: true
  })
);
assert.ok(modHtml.includes('data-alert-level="moderate"'));
assert.ok(modHtml.includes('text-amber-500'));
assert.ok(modHtml.includes('role="dialog"'));
assert.ok(!modHtml.includes('aria-modal'));
assert.ok(modHtml.includes('Player Home'));
assert.ok(modHtml.includes('Milieu'));
assert.ok(modHtml.includes('Ouvrir Teams'));
assert.ok(modHtml.includes('16:00 UTC'));

const highHtml = renderToStaticMarkup(
  React.createElement(SquadAlertBadge, {
    teamName: 'Alpha',
    alertInfo: highInfo,
    onOpenTeams: () => {},
    defaultOpen: true
  })
);
assert.ok(highHtml.includes('data-alert-level="high"'));
assert.ok(highHtml.includes('text-rose-600'));
assert.ok(highHtml.includes('Majeur'));
assert.ok(highHtml.includes('Attaque'));

// Compact icon without square box & Portal positioning checks
const badgeSrc = fs.readFileSync('src/components/SquadAlertBadge.jsx', 'utf8');
assert.ok(badgeSrc.includes("createPortal(popoverNode, document.body)"));
assert.ok(badgeSrc.includes('fixed z-[80]'));
assert.ok(badgeSrc.includes('size={compact ? 11 : 12}'));
assert.ok(badgeSrc.includes("before:w-9 before:h-9"));
assert.ok(!badgeSrc.includes('border-amber-500/35'));
assert.ok(!badgeSrc.includes('border-rose-500/35'));
assert.ok(!badgeSrc.includes('w-5 h-5'));
assert.ok(badgeSrc.includes('popoverRef.current?.contains(target)'));

// Viewport clamping & flipping (desktop & mobile)
{
  const deskBelow = computePopoverPosition({ left: 100, right: 112, top: 100, bottom: 114 }, { width: 1440, height: 900 }, { width: 288, height: 220 }, 'left');
  assert.equal(deskBelow.top, 120);
  assert.equal(deskBelow.left, 100);

  const deskFlipUp = computePopoverPosition({ left: 100, right: 112, top: 820, bottom: 834 }, { width: 1440, height: 900 }, { width: 288, height: 220 }, 'left');
  assert.equal(deskFlipUp.top, 594);

  const deskRightEdge = computePopoverPosition({ left: 1400, right: 1412, top: 100, bottom: 114 }, { width: 1440, height: 900 }, { width: 288, height: 220 }, 'right');
  assert.ok(deskRightEdge.left + deskRightEdge.width <= 1432);

  const mobileClamp = computePopoverPosition({ left: 260, right: 272, top: 760, bottom: 774 }, { width: 390, height: 844 }, { width: 288, height: 220 }, 'left');
  assert.ok(mobileClamp.left >= 8 && mobileClamp.left + mobileClamp.width <= 382);
  assert.ok(mobileClamp.top >= 8 && mobileClamp.top + 220 <= 836);
}

// 6. Structural wiring parity across App, MatchList, MatchDashboard, AdvancedFilterDrawer
const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
const listSrc = fs.readFileSync('src/components/MatchList.jsx', 'utf8');
const dashSrc = fs.readFileSync('src/components/MatchDashboard.jsx', 'utf8');
const drawerSrc = fs.readFileSync('src/components/filters/AdvancedFilterDrawer.jsx', 'utf8');

assert.ok(appSrc.includes('useTeamPlayerIntelligenceSession'));
assert.ok(appSrc.includes('squadAlertsOnly'));
assert.ok(appSrc.includes('Alertes effectif'));
assert.ok(listSrc.includes('SquadAlertBadge'));
assert.ok(!listSrc.includes('aria-modal'));
assert.ok(!listSrc.includes('scrollIntoView'));
assert.ok(dashSrc.includes('SquadAlertBadge'));
assert.ok(dashSrc.includes('requestedTab'));
assert.ok(dashSrc.includes('sharedEntry={tpiMatchData?.entry || null}'));
assert.ok(drawerSrc.includes('squadAlertsOnly'));
assert.ok(drawerSrc.includes('tpiFilterAvailability'));

// 7. Lot 3 structured Teams wiring & no frontend rule recalculation
assert.ok(tpiComponent.includes('evaluateTeamAlertState'));
assert.ok(tpiComponent.includes('selectStructuredPlayers'));
assert.ok(tpiComponent.includes('attestation={value.attestation || null}'));
assert.ok(!tpiComponent.includes('computeAlert'));
assert.ok(!tpiComponent.includes('importantCount'));

// 8. Behavioral regression test: Ouvrir Teams -> Core -> Risque -> Ouvrir Teams -> autre onglet
assert.ok(appSrc.includes('onConsumeRequestedTab={handleConsumeRequestedTab}'));
assert.ok(dashSrc.includes('useRequestedTabNavigation'));
{
  const dashCompiled = buildSync({
    entryPoints: ['src/components/MatchDashboard.jsx'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    external: ['react', 'react-dom', 'virtual:titanium-manifest']
  }).outputFiles[0].text;
  const dashMod = { exports: {} };
  new Function('require', 'module', 'exports', dashCompiled)(require, dashMod, dashMod.exports);
  const { useRequestedTabNavigation } = dashMod.exports;
  assert.equal(typeof useRequestedTabNavigation, 'function');

  // Minimal DOM environment for React 18 createRoot + act
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;
  const fakeWin = {
    HTMLIFrameElement: function HTMLIFrameElement() {},
    addEventListener() {},
    removeEventListener() {}
  };
  const fakeDoc = {
    defaultView: fakeWin,
    createTextNode: text => ({ nodeType: 3, nodeValue: String(text) }),
    createComment: text => ({ nodeType: 8, nodeValue: String(text) }),
    activeElement: null,
    addEventListener() {},
    removeEventListener() {}
  };
  const makeNode = tag => ({
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    ownerDocument: fakeDoc,
    children: [],
    style: {},
    setAttribute() {},
    removeAttribute() {},
    addEventListener() {},
    removeEventListener() {},
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      this.children = this.children.filter(c => c !== child);
      return child;
    }
  });
  fakeDoc.createElement = makeNode;
  const container = makeNode('div');
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.document = fakeDoc;
  globalThis.window = fakeWin;

  try {
    const { createRoot } = require('react-dom/client');
    const act = React.act || require('react-dom/test-utils').act;

    let latestApi = null;
    function DashboardConsumer({ matchId, requestedTab, onConsumeRequestedTab, onExpose }) {
      const [activeTab, setActiveTab] = React.useState('tactical');
      // Deliberately depends on activeTab (exact MatchDashboard pattern that caused the bug)
      const navigateToTab = React.useCallback((targetTabId) => {
        if (!targetTabId || targetTabId === activeTab) return;
        setActiveTab(targetTabId);
      }, [activeTab]);

      useRequestedTabNavigation({ requestedTab, navigateToTab, onConsumeRequestedTab });
      onExpose?.({ activeTab, navigateToTab, matchId });
      return null;
    }

    function HarnessApp() {
      const [matchId, setMatchId] = React.useState('match-1');
      const [requestedTab, setRequestedTab] = React.useState(null);
      const nonceRef = React.useRef(0);
      const mobileStateRef = React.useRef(null);
      const desktopStateRef = React.useRef(null);

      const handleConsumeRequestedTab = React.useCallback((consumed) => {
        setRequestedTab(prev => (prev === consumed ? null : prev));
      }, []);

      const openTeams = React.useCallback((targetMatchId = matchId) => {
        if (targetMatchId !== matchId) setMatchId(targetMatchId);
        setRequestedTab({ tabId: 'team_player_intelligence', nonce: ++nonceRef.current });
      }, [matchId]);

      const selectMatch = React.useCallback((nextMatchId) => {
        setMatchId(nextMatchId);
        setRequestedTab(null);
      }, []);

      latestApi = {
        openTeams,
        selectMatch,
        getRequestedTab: () => requestedTab,
        getMobile: () => mobileStateRef.current,
        getDesktop: () => desktopStateRef.current
      };

      return React.createElement(
        React.Fragment,
        null,
        React.createElement(DashboardConsumer, {
          key: `m-${matchId}`,
          matchId,
          requestedTab,
          onConsumeRequestedTab: handleConsumeRequestedTab,
          onExpose: s => { mobileStateRef.current = s; }
        }),
        React.createElement(DashboardConsumer, {
          key: `d-${matchId}`,
          matchId,
          requestedTab,
          onConsumeRequestedTab: handleConsumeRequestedTab,
          onExpose: s => { desktopStateRef.current = s; }
        })
      );
    }

    const root = createRoot(container);
    act(() => {
      root.render(React.createElement(HarnessApp));
    });
    assert.equal(latestApi.getDesktop().activeTab, 'tactical');
    assert.equal(latestApi.getMobile().activeTab, 'tactical');

    // 1. Ouvrir Teams
    act(() => {
      latestApi.openTeams();
    });
    assert.equal(latestApi.getDesktop().activeTab, 'team_player_intelligence');
    assert.equal(latestApi.getMobile().activeTab, 'team_player_intelligence');
    assert.equal(latestApi.getRequestedTab(), null);

    // 2. Core
    act(() => {
      latestApi.getDesktop().navigateToTab('core_market');
    });
    assert.equal(latestApi.getDesktop().activeTab, 'core_market');

    // 3. Risque
    act(() => {
      latestApi.getDesktop().navigateToTab('risk');
    });
    assert.equal(latestApi.getDesktop().activeTab, 'risk');

    // 4. Ouvrir Teams (same match, second click)
    act(() => {
      latestApi.openTeams();
    });
    assert.equal(latestApi.getDesktop().activeTab, 'team_player_intelligence');
    assert.equal(latestApi.getRequestedTab(), null);

    // 5. Autre onglet
    act(() => {
      latestApi.getDesktop().navigateToTab('intelligence');
    });
    assert.equal(latestApi.getDesktop().activeTab, 'intelligence');

    // 6. Changement de rencontre (avec puis sans Ouvrir Teams)
    act(() => {
      latestApi.openTeams('match-2');
    });
    assert.equal(latestApi.getDesktop().matchId, 'match-2');
    assert.equal(latestApi.getDesktop().activeTab, 'team_player_intelligence');
    act(() => {
      latestApi.getDesktop().navigateToTab('core_market');
    });
    assert.equal(latestApi.getDesktop().activeTab, 'core_market');
    act(() => {
      latestApi.selectMatch('match-3');
    });
    assert.equal(latestApi.getDesktop().matchId, 'match-3');
    assert.equal(latestApi.getDesktop().activeTab, 'tactical');

    act(() => {
      root.unmount();
    });
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.IS_REACT_ACT_ENVIRONMENT = prevActEnv;
  }
}

console.log('Lot 2 + Lot 3 + Inter-tab regression checks PASS');
