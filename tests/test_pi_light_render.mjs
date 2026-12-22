import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

console.log('=== PI Light React Render Regression Tests ===');

const vite = await createServer({
  configFile: false,
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error'
});

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`  ✓ ${name}`);
  passed += 1;
}

try {
  const { PiDockModeControls } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightShared.jsx');
  const { PiLightLeaguesView } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightLeaguesView.jsx');
  const { PiLightJudgmentsView } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightJudgmentsView.jsx');
  const { PiLightTicketsView } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightTicketsView.jsx');
  const { PiLightDiscoveriesView } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightDiscoveriesView.jsx');
  const { PiLightPortfolioView } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightPortfolioView.jsx');
  const { PiLightSummaryView } = await vite.ssrLoadModule('/src/components/predictionIntelligence/PiLightSummaryView.jsx');
  const {
    INITIAL_LIGHT_LEAGUE_FILTERS,
    INITIAL_LIGHT_JUDGMENT_FILTERS,
    INITIAL_PI_LIGHT_TICKET_FILTERS,
    INITIAL_LIGHT_DISCOVERY_FILTERS
  } = await vite.ssrLoadModule('/src/utils/piLightFilters.js');
  const { buildTicketIndexes } = await vite.ssrLoadModule('/src/utils/piLightLoader.js');

  const noop = () => {};
  const leaguePath = 'leagues/premier_league.json';
  const leagueOptions = [
    {
      path: leaguePath,
      slug: 'premier_league',
      league: 'Premier League',
      bytes: 1024,
      total: 1,
      reviewed: 1,
      abstained: 0,
      notReviewed: 0
    }
  ];

  const matchObj = {
    match_id: 'match_1',
    matchup: 'Arsenal vs Chelsea',
    league: 'Premier League',
    league_slug: 'premier_league',
    kickoff_utc: '2026-12-21T15:00:00Z',
    match_date: '2026-12-21'
  };

  const sampleEvent = {
    identity: {
      event_id: 'evt_1',
      match_id: 'match_1',
      league: 'Premier League',
      market: 'MATCH_TOTAL_SHOTS',
      side: 'TOTAL',
      direction: 'OVER',
      line: 24.5,
      team: null
    },
    matchName: 'Arsenal vs Chelsea',
    leaguePath,
    prediction: { probability: 0.7234, probabilistic_stage: 'CALIBRATED' },
    analyst_python: { qualitative_tier: 'STRONG_SUPPORT', counter_signals: [], limitations: [] },
    analyst_ai: { coverage: 'REVIEWED', independent_verdict: 'SUPPORTED', effective_verdict: 'SUPPORTED' },
    native_admission: 'ADMITTED',
    rule_qualification: 'QUALIFIED',
    operational_admission: 'ADMITTED',
    admitted: true,
    selected_ticket_ids: ['tkt_1'],
    temporal_status: { kickoff_utc: '2026-12-21T15:00:00Z', live_eligible: false },
    evidence: {},
    alternatives: { line_group_id: 'lg_1', comparisons: [] },
    hub: { bet_id: 'bet_1', link_status: 'MATCHED' }
  };

  const mockEventIndex = {
    matchesByLeaguePath: new Map([[leaguePath, [matchObj]]]),
    eventIdsByLeaguePath: new Map([[leaguePath, ['evt_1']]]),
    eventsById: new Map([['evt_1', sampleEvent]])
  };

  const mockTicket = {
    ticket_id: 'tkt_1',
    product_code: 'SINGLE_1',
    match_ids: ['match_1'],
    bet_ids: ['bet_1'],
    metrics: {
      leg_count: 1,
      mean_leg_model_probability: 0.7234,
      reference_odds_floor_product: 1.55,
      joint_ticket_probability: 'NOT_AVAILABLE'
    },
    legs: [
      {
        Bet_ID: 'bet_1',
        Match_ID: 'match_1',
        Match: 'Arsenal vs Chelsea',
        League: 'Premier League',
        Marche: 'Over 24.5 Total Shots',
        Prob: 0.7234,
        Cote_Ref: 1.55,
        kickoff_utc: '2026-12-21T15:00:00Z'
      }
    ]
  };

  const emptyTicketIndexes = buildTicketIndexes({
    items: [mockTicket],
    memberships: { tkt_1: ['a'] },
    builds: {}
  });

  await test('PiDockModeControls: rendu icônes seules, modes actifs, aria & toggle déployé/réduit', () => {
    const expandedHtml = renderToStaticMarkup(
      React.createElement(PiDockModeControls, {
        dockMode: 'auto',
        dockCollapsed: false,
        onSelectMode: noop,
        onToggleCollapsed: noop,
        contextLabel: 'panneau de contrôle Ligues'
      })
    );
    assert.ok(expandedHtml.includes('role="radiogroup"'));
    assert.ok(expandedHtml.includes('aria-label="Mode Épinglé"'));
    assert.ok(expandedHtml.includes('aria-label="Mode Auto"'));
    assert.ok(expandedHtml.includes('aria-label="Mode Manuel"'));
    assert.ok(expandedHtml.includes('aria-label="Mode Auto" aria-checked="true"'));
    assert.ok(expandedHtml.includes('data-dock-toggle="true"'));
    assert.ok(expandedHtml.includes('aria-expanded="true"'));
    assert.ok(expandedHtml.includes('Réduire le panneau de contrôle Ligues'));
    assert.ok(!expandedHtml.includes('>Épinglé<'));
    assert.ok(!expandedHtml.includes('>Auto<'));
    assert.ok(!expandedHtml.includes('>Manuel<'));

    const collapsedHtml = renderToStaticMarkup(
      React.createElement(PiDockModeControls, {
        dockMode: 'manual',
        dockCollapsed: true,
        onSelectMode: noop,
        onToggleCollapsed: noop,
        contextLabel: 'panneau de contrôle Ligues'
      })
    );
    assert.ok(collapsedHtml.includes('aria-label="Mode Manuel" aria-checked="true"'));
    assert.ok(collapsedHtml.includes('aria-expanded="false"'));
    assert.ok(collapsedHtml.includes('Développer le panneau de contrôle Ligues'));
  });

  await test('PiLightLeaguesView: rendu vide (sans TDZ sur drawerOpen) avec commandes dock', () => {
    const html = renderToStaticMarkup(
      React.createElement(PiLightLeaguesView, {
        indexProfile: '1.1',
        eventIndex: mockEventIndex,
        leagueOptions,
        loadedDocs: {},
        resolvedEvents: {},
        leaguePath: '',
        league: null,
        loading: false,
        loadingPath: '',
        filters: INITIAL_LIGHT_LEAGUE_FILTERS,
        onChangeFilters: noop,
        onResetFilters: noop,
        onSelectLeague: noop,
        eventId: '',
        onSelectEvent: noop,
        judgments: null,
        ticketData: null,
        lanesData: null,
        hasLanesDocument: false,
        ticketIndexes: emptyTicketIndexes,
        onLoadTicketsAndLanes: noop,
        onOpenTicket: noop,
        onReference: noop,
        ticketLabel: id => id,
        stickyDockTop: '46px'
      })
    );
    assert.ok(html.includes('Sélectionnez une ligue'));
    assert.ok(html.includes('aria-label="Mode Épinglé"'));
    assert.ok(html.includes('data-dock-toggle="true"'));
  });

  await test('PiLightLeaguesView: rendu ligue compacte peuplée + inspecteur événement', () => {
    const html = renderToStaticMarkup(
      React.createElement(PiLightLeaguesView, {
        indexProfile: '1.1',
        eventIndex: mockEventIndex,
        leagueOptions,
        loadedDocs: {},
        resolvedEvents: {},
        leaguePath,
        league: null,
        loading: false,
        loadingPath: '',
        filters: INITIAL_LIGHT_LEAGUE_FILTERS,
        onChangeFilters: noop,
        onResetFilters: noop,
        onSelectLeague: noop,
        eventId: 'evt_1',
        onSelectEvent: noop,
        judgments: { p1_comparison: { events: {} }, comparisons: {} },
        ticketData: { items: [mockTicket], memberships: { tkt_1: ['a'] }, builds: {} },
        lanesData: null,
        hasLanesDocument: true,
        ticketIndexes: emptyTicketIndexes,
        onLoadTicketsAndLanes: noop,
        onOpenTicket: noop,
        onReference: noop,
        ticketLabel: id => id,
        stickyDockTop: '46px'
      })
    );
    assert.ok(html.includes('Arsenal'));
    assert.ok(html.includes('Chelsea'));
    assert.ok(html.includes('Inspecteur événement'));
    assert.ok(html.includes('aria-label="Mode Auto"'));
    assert.ok(html.includes('data-dock-toggle="true"'));
  });

  await test('PiLightJudgmentsView: rendu initial avec commandes dock', () => {
    const html = renderToStaticMarkup(
      React.createElement(PiLightJudgmentsView, {
        indexProfile: '1.1',
        eventIndex: mockEventIndex,
        judgments: {
          p1_comparison: {
            hub_binding: { status: 'BOUND' },
            events: {
              evt_1: {
                python_tier: 'STRONG_SUPPORT',
                independent_verdict: 'SUPPORTED',
                hub_event_link_status: 'MATCHED'
              }
            }
          },
          comparisons: {}
        },
        leagueOptions,
        loadedDocs: {},
        resolvedEvents: {},
        filters: INITIAL_LIGHT_JUDGMENT_FILTERS,
        onChangeFilters: noop,
        onResetFilters: noop,
        onLoadLeagueOnDemand: noop,
        onOpenInLeagues: noop,
        onReference: noop,
        stickyDockTop: '46px'
      })
    );
    assert.ok(html.includes('Jugements P1'));
    assert.ok(html.includes('aria-label="Mode Épinglé"'));
  });

  await test('PiLightTicketsView: rendu initial avec commandes dock', () => {
    const html = renderToStaticMarkup(
      React.createElement(PiLightTicketsView, {
        ticketData: { items: [mockTicket], memberships: { tkt_1: ['a'] }, builds: {} },
        lanesData: null,
        hasLanesDocument: true,
        loadingPath: '',
        ticketIndexes: emptyTicketIndexes,
        filters: INITIAL_PI_LIGHT_TICKET_FILTERS,
        onChangeFilters: noop,
        onResetFilters: noop,
        focusedTicketId: '',
        onFocusTicket: noop,
        onLoadLanes: noop,
        onReference: noop,
        betLabel: id => id,
        stickyDockTop: '46px'
      })
    );
    assert.ok(html.includes('Tickets uniques'));
    assert.ok(html.includes('aria-label="Mode Épinglé"'));
  });

  await test('PiLightDiscoveriesView: rendu initial avec commandes dock', () => {
    const html = renderToStaticMarkup(
      React.createElement(PiLightDiscoveriesView, {
        indexProfile: '1.1',
        eventIndex: mockEventIndex,
        discoveries: {
          c_enabled: true,
          events: {
            evt_1: { decision: 'SELECTED', policy: 'DEFAULT', reasons: [] }
          }
        },
        judgments: null,
        leagueOptions,
        loadedDocs: {},
        resolvedEvents: {},
        filters: INITIAL_LIGHT_DISCOVERY_FILTERS,
        onChangeFilters: noop,
        onResetFilters: noop,
        onLoadLeagueOnDemand: noop,
        onLoadJudgments: noop,
        onOpenInLeagues: noop,
        onReference: noop,
        stickyDockTop: '46px'
      })
    );
    assert.ok(html.includes('Découvertes analytiques'));
    assert.ok(html.includes('aria-label="Mode Épinglé"'));
  });

  await test('PiLightPortfolioView & PiLightSummaryView: rendu nominal sans régression', () => {
    const portfolioHtml = renderToStaticMarkup(
      React.createElement(PiLightPortfolioView, {
        portfolio: {
          decision_authority: 'NONE',
          selected_ticket_ids: [],
          assessment: { policy_verdict: 'NOT_EVALUABLE', reason: 'NO_SELECTION' },
          shared_matches: {},
          shared_bets: {},
          nested_exposures: [],
          builder_conflicts: []
        },
        ticketData: { items: [mockTicket], memberships: { tkt_1: ['a'] }, builds: {} },
        ticketIndexes: emptyTicketIndexes,
        onOpenTicket: noop,
        onReference: noop,
        ticketLabel: id => id,
        betLabel: id => id,
        stickyDockTop: '46px'
      })
    );
    assert.ok(portfolioHtml.includes('Portefeuille sélectionné'));

    const summaryHtml = renderToStaticMarkup(
      React.createElement(PiLightSummaryView, {
        index: {
          run_id: 'RUN_2026_12_21',
          schema_version: 'pi_light_web_index/1.1',
          counts: { ticket_memberships: { a: 1 } }
        },
        summary: {
          classification: 'ANALYTICAL_DECISION_SUPPORT_ONLY',
          decision_authority: 'NONE',
          counts: { ticket_memberships: { a: 1 } },
          p3_manifest: {}
        },
        coverage: {
          p1_coverage: { counts: { REVIEWED: 1, ABSTAINED: 0, NOT_REVIEWED: 0 } },
          confrontation_coverage: { counts: {} },
          counts: {}
        },
        p0Fallback: false,
        leagueCoverageRows: leagueOptions,
        stickyDockTop: '46px',
        onReference: noop,
        onNavigateTab: noop,
        onOpenLeague: noop
      })
    );
    assert.ok(summaryHtml.includes('Périmètre du RUN'));
  });

  console.log(`\nTotal: ${passed} passed`);
} finally {
  await vite.close();
}
