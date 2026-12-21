import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

console.log('=== Master HUB TicketsView Render Regression Tests ===');

globalThis.localStorage = {
  _store: new Map(),
  getItem(k) {
    return this._store.has(k) ? this._store.get(k) : null;
  },
  setItem(k, v) {
    this._store.set(k, String(v));
  },
  removeItem(k) {
    this._store.delete(k);
  }
};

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
  const { FavoritesProvider } = await vite.ssrLoadModule('/src/context/FavoritesContext.jsx');
  const { default: TicketsView } = await vite.ssrLoadModule('/src/components/dashboard/TicketsView.jsx');
  const { NativeTicketCard } = await vite.ssrLoadModule('/src/components/tickets/NativeTicketCard.jsx');

  const assembled = JSON.parse(
    fs.readFileSync('public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json', 'utf8')
  );
  const finals = JSON.parse(
    fs.readFileSync('public/data/titanium_v2/tickets/auxiliary/CHOIX_FINAUX.json', 'utf8')
  );

  const renderHub = (initialView) =>
    renderToStaticMarkup(
      React.createElement(
        FavoritesProvider,
        null,
        React.createElement(TicketsView, {
          assembled,
          finals,
          loading: false,
          onNavigateToMatch: () => {},
          initialView
        })
      )
    );

  await test('Master HUB summary view renders without ReferenceError (formatKickoffExplicit / formatScoreEvMetric)', () => {
    const html = renderHub('summary');
    assert.ok(html.length > 1000, 'Summary HTML should be non-empty');
    assert.ok(html.includes('Synthèse') || html.includes('Tickets'), 'Should render HUB navigation');
  });

  await test('Master HUB strategies (tickets) view renders published tickets via NativeTicketCard', () => {
    const html = renderHub('strategies');
    assert.ok(html.length > 1000, 'Strategies HTML should be non-empty');
    assert.ok(html.includes('data-ticket-id='), 'Should render NativeTicketCard with data-ticket-id');
  });

  await test('Master HUB picks view renders CHOIX_FINAUX without ReferenceError (formatScoreEvMetric / formatKickoffExplicit)', () => {
    const html = renderHub('picks');
    assert.ok(html.length > 1000, 'Picks HTML should be non-empty');
    assert.ok(html.includes('Score_EV') || html.includes('Tier'), 'Should render CHOIX_FINAUX rows');
  });

  await test('Master HUB personal tickets view renders cleanly', () => {
    const html = renderHub('personal');
    assert.ok(html.length > 500, 'Personal tickets HTML should be non-empty');
  });

  await test('NativeTicketCard renders in both default (HUB) and compact (PI Light) densities', () => {
    const sampleTicket = (assembled.tickets || [])[0];
    assert.ok(sampleTicket, 'Dataset should contain at least one assembled ticket');
    const hubHtml = renderToStaticMarkup(
      React.createElement(NativeTicketCard, {
        ticket: sampleTicket,
        onNavigateToMatch: () => {},
        density: 'default'
      })
    );
    const lightHtml = renderToStaticMarkup(
      React.createElement(NativeTicketCard, {
        ticket: sampleTicket,
        density: 'compact'
      })
    );
    assert.ok(hubHtml.includes(sampleTicket.ticket_id), 'HUB card should include ticket_id');
    assert.ok(lightHtml.includes(sampleTicket.ticket_id), 'PI Light compact card should include ticket_id');
  });

  console.log(`\nALL ${passed} MASTER HUB RENDER TESTS PASSED.`);
} finally {
  await vite.close();
}
