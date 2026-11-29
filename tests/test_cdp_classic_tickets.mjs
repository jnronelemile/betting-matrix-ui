/**
 * tests/test_cdp_classic_tickets.mjs
 *
 * Validation de bout en bout dans Chrome headless (CDP) :
 * - Navigation sur Tickets classique
 * - Vérification de l'affichage initial 18/18 tickets (dont B4_PROFOND)
 * - Absence de boutons de produits incompatibles (MICRO_2..) et absence de Singles (0)
 * - Présence des boutons dynamiques Cat. A (3), Cat. B (10), Cat. C (2), Cat. D (1), Cat. E (2)
 * - Clics et transitions de filtres (Cat A -> 3, Cat B -> 10, Reset -> 18)
 * - Tiroir de filtres : Singles désactivé, catégories legacy visibles
 * - Filtres combinés Catégorie B + Date 2026-11-05 (4 tickets)
 * - Réinitialisation propre
 */

import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4600 + Math.floor(Math.random() * 300);
const CDP_PORT = 9500 + Math.floor(Math.random() * 300);
const TMP_DIR = `/tmp/cdp-test-${Date.now()}`;
fs.mkdirSync(TMP_DIR, { recursive: true });

let previewProc = null;
let chromeProc = null;

function cleanup() {
  if (chromeProc) {
    try { chromeProc.kill('SIGKILL'); } catch {}
  }
  if (previewProc) {
    try { previewProc.kill('SIGKILL'); } catch {}
  }
  try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
}

process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(1); });
process.on('SIGTERM', () => { cleanup(); process.exit(1); });

async function waitHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await new Promise((resolve, reject) => {
        const req = http.get(url, (response) => {
          response.resume();
          resolve(response);
        });
        req.on('error', reject);
      });
      if (res.statusCode >= 200 && res.statusCode < 400) return true;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function run() {
  console.log(`Starting Vite preview on port ${PORT}...`);
  previewProc = spawn('./node_modules/.bin/vite', ['preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    stdio: 'pipe'
  });
  previewProc.stdout.on('data', d => {
    // console.log('[Vite Preview]', d.toString().trim());
  });
  previewProc.stderr.on('data', d => {
    console.error('[Vite Preview Error]', d.toString().trim());
  });

  await waitHttp(`http://127.0.0.1:${PORT}`);
  console.log(`Vite preview ready at http://127.0.0.1:${PORT}`);

  console.log(`Starting Chrome headless on CDP port ${CDP_PORT}...`);
  chromeProc = spawn('/usr/bin/google-chrome', [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${TMP_DIR}`,
    'about:blank'
  ], { stdio: 'ignore' });

  await waitHttp(`http://127.0.0.1:${CDP_PORT}/json/version`);
  console.log('Chrome CDP ready.');

  const targets = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${CDP_PORT}/json`, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });

  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const wsUrl = pageTarget.webSocketDebuggerUrl;
  console.log('Connecting to page WebSocket:', wsUrl);

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let msgId = 1;
  const pending = new Map();
  const consoleErrors = [];

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      if (msg.params.type === 'error') {
        const text = msg.params.args.map(a => a.value || a.description || '').join(' ');
        consoleErrors.push(text);
      }
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };

  function cdp(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await cdp('Page.enable');
  await cdp('Runtime.enable');

  console.log('Navigating to app...');
  await cdp('Page.navigate', { url: `http://127.0.0.1:${PORT}` });
  await new Promise(r => setTimeout(r, 2500));

  async function evalJs(expr) {
    const res = await cdp('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(`JS Exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  // 1. Navigation vers l'onglet HUB puis Tickets (strategies)
  console.log('Navigating to Master Hub (HUB)...');
  await evalJs(`(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const hubBtn = buttons.find(b => b.textContent.trim() === 'HUB' || b.getAttribute('aria-label') === 'Master Hub' || b.textContent.includes('Master Hub'));
    if (hubBtn) hubBtn.click();
    else throw new Error("Bouton HUB introuvable");
  })()`);

  console.log('Waiting for session data to load...');
  for (let i = 0; i < 40; i++) {
    const loaded = await evalJs(`(() => {
      const buttons = Array.from(document.querySelectorAll('button')).map(b => b.textContent.trim());
      return buttons.some(b => b.includes('Tickets (18)'));
    })()`);
    if (loaded) {
      console.log('Session data loaded with Tickets (18)!');
      break;
    }
    await new Promise(r => setTimeout(r, 250));
  }

  console.log('Switching to Tickets tab (strategies)...');
  await evalJs(`(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const stratBtn = buttons.find(b => b.textContent.includes('Tickets ('));
    if (stratBtn) stratBtn.click();
    else throw new Error("Onglet Tickets (strategies) introuvable");
  })()`);

  console.log('Waiting for ticket pills to render...');
  for (let i = 0; i < 40; i++) {
    const rendered = await evalJs(`(() => {
      const buttons = Array.from(document.querySelectorAll('button')).map(b => b.textContent.trim());
      return buttons.some(b => b.startsWith('Tous (18)'));
    })()`);
    if (rendered) {
      console.log('Pills rendered successfully!');
      break;
    }
    await new Promise(r => setTimeout(r, 250));
  }

  // 2. Vérification des quick pills
  console.log('Checking quick filter pills...');
  const pillLabels = await evalJs(`(() => {
    const pills = Array.from(document.querySelectorAll('button')).map(b => b.textContent.trim());
    return pills.filter(p => p.startsWith('Tous (') || p.startsWith('Cat.') || p.startsWith('Micro') || p.startsWith('Core') || p.startsWith('Singles'));
  })()`);
  console.log('Discovered filter pills:', pillLabels);

  assert.ok(pillLabels.some(p => p.startsWith('Tous (18)')), 'Doit afficher Tous (18)');
  assert.ok(pillLabels.some(p => p.startsWith('Cat. A (3)')), 'Doit afficher Cat. A (3)');
  assert.ok(pillLabels.some(p => p.startsWith('Cat. B (10)')), 'Doit afficher Cat. B (10)');
  assert.ok(pillLabels.some(p => p.startsWith('Cat. C (2)')), 'Doit afficher Cat. C (2)');
  assert.ok(pillLabels.some(p => p.startsWith('Cat. D (1)')), 'Doit afficher Cat. D (1)');
  assert.ok(pillLabels.some(p => p.startsWith('Cat. E (2)')), 'Doit afficher Cat. E (2)');

  // Vérifier qu'aucun ancien bouton MICRO/CORE/SINGLES n'est présent
  assert.equal(pillLabels.some(p => p.startsWith('Micro')), false, 'Micro (incompatible) ne doit pas être affiché');
  assert.equal(pillLabels.some(p => p.startsWith('Core')), false, 'Core (incompatible) ne doit pas être affiché');
  assert.equal(pillLabels.some(p => p.startsWith('Singles')), false, 'Singles (0 tickets) ne doit pas être affiché dans les pills');

  // 3. Vérification du nombre initial de cartes
  const initialTicketCount = await evalJs(`document.querySelectorAll('[data-ticket-id]').length`);
  const initialStatusText = await evalJs(`(() => {
    return document.body.innerText.includes('sur 18 tickets correspondants');
  })()`);
  console.log('Initial ticket cards rendered:', initialTicketCount, 'Text matches 18/18:', initialStatusText);
  assert.ok(initialStatusText, 'Le texte de progression doit indiquer "sur 18 tickets correspondants"');

  // Vérifier la présence de B4_PROFOND dans le DOM (13 jambes)
  const hasB4 = await evalJs(`document.body.innerText.includes('Combiné Profond (13-15 legs)') || document.body.innerText.includes('CATB-009') || document.body.innerText.includes('13 jambes')`);
  console.log('B4_PROFOND (13 legs) rendered in DOM:', hasB4);
  assert.ok(hasB4, 'B4_PROFOND (CATB-009) doit être présent dans le DOM (déplafonnement maxLegs réussi)');

  // 4. Test clic sur Cat. A
  console.log('Testing click on "Cat. A (3)"...');
  await evalJs(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Cat. A (3)'));
    btn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const countCatA = await evalJs(`(() => {
    return document.body.innerText.includes('3 sur 3 tickets correspondants');
  })()`);
  console.log('Filter Cat A result text matches 3/3:', countCatA);
  assert.ok(countCatA, 'Cat. A doit afficher "3 sur 3 tickets correspondants"');

  // 5. Test clic sur Cat. B
  console.log('Testing click on "Cat. B (10)"...');
  await evalJs(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Cat. B (10)'));
    btn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const countCatB = await evalJs(`(() => {
    return document.body.innerText.includes('10 sur 10 tickets correspondants');
  })()`);
  console.log('Filter Cat B result text matches 10/10:', countCatB);
  assert.ok(countCatB, 'Cat. B doit afficher "10 sur 10 tickets correspondants"');

  // 6. Test Réinitialisation via "Tous (18)"
  console.log('Testing click on "Tous (18)"...');
  await evalJs(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.startsWith('Tous (18)'));
    btn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const countReset = await evalJs(`document.body.innerText.includes('sur 18 tickets correspondants')`);
  console.log('Reset result text matches 18/18:', countReset);
  assert.ok(countReset, 'Le clic sur "Tous" doit rétablir les 18 tickets');

  // 7. Test Tiroir de filtres
  console.log('Opening advanced filter drawer...');
  const filterBtns = await evalJs(`(() => {
    return Array.from(document.querySelectorAll('button'))
      .filter(b => b.textContent.includes('Filtres'))
      .map(b => ({ text: b.textContent.trim(), tag: b.tagName, className: b.className }));
  })()`);
  console.log('Found Filtres buttons:', filterBtns);

  await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('Filtres'));
    // Click the visible one
    const visibleBtn = btns.find(b => b.offsetParent !== null) || btns[0];
    if (visibleBtn) visibleBtn.click();
    else throw new Error("No Filtres button found");
  })()`);
  await new Promise(r => setTimeout(r, 1000));

  const headers = await evalJs(`(() => {
    return Array.from(document.querySelectorAll('h3, h2, h4')).map(h => h.textContent.trim());
  })()`);
  console.log('DOM headers after drawer click:', headers);

  const drawerOpen = headers.some(h => h.includes('Filtres Tickets Assemblés') || h.includes('Filtres Choix Finaux'));
  assert.ok(drawerOpen, 'Le tiroir de filtres doit être ouvert');

  // Vérification que Singles est désactivé dans le tiroir
  const singlesDisabled = await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const singlesBtn = btns.find(b => b.textContent.includes('Singles') && b.textContent.includes('(0)'));
    return singlesBtn ? singlesBtn.disabled : false;
  })()`);
  console.log('Singles (0) disabled in drawer:', singlesDisabled);
  assert.ok(singlesDisabled, 'Le bouton Singles (0) doit être désactivé dans le tiroir');

  // Déplier les options avancées
  await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const advBtn = btns.find(b => b.textContent.includes('Options avancées'));
    if (advBtn) advBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 500));

  // Vérifier la présence des catégories dans les options avancées
  const drawerCategories = await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button')).map(b => b.textContent.trim());
    return btns.filter(t => t.startsWith('Catégorie '));
  })()`);
  console.log('Categories present in drawer:', drawerCategories);
  assert.equal(drawerCategories.length, 5, 'Le tiroir doit proposer les 5 catégories A, B, C, D, E');

  // Fermer le tiroir
  await evalJs(`(() => {
    const closeBtn = document.querySelector('button[title="Fermer"]');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 500));

  // 8. Test d'intersection de filtres : Catégorie B + Date 2026-11-05
  console.log('Testing filter intersection: Category B + Date 2026-11-05...');
  // Clic sur Cat. B
  await evalJs(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Cat. B (10)'));
    btn.click();
  })()`);
  await new Promise(r => setTimeout(r, 500));

  // Ouvrir le tiroir
  await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('Filtres'));
    const visibleBtn = btns.find(b => b.offsetParent !== null) || btns[0];
    if (visibleBtn) visibleBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // Cliquer sur le bouton de date 5 nov. (2026-11-05)
  const dateClicked = await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const dateBtn = btns.find(b => b.textContent.includes('5 nov') || b.textContent.includes('2026-11-05'));
    if (dateBtn) {
      dateBtn.click();
      return true;
    }
    return false;
  })()`);
  console.log('Date button found and clicked in drawer:', dateClicked);
  assert.ok(dateClicked, 'Le bouton de date doit être présent dans le tiroir');

  // Fermer le tiroir
  await evalJs(`(() => {
    const closeBtn = document.querySelector('button[title="Fermer"]');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 500));

  // Vérifier le résultat de l'intersection (4 tickets)
  const countIntersection = await evalJs(`document.body.innerText.includes('4 sur 4 tickets correspondants')`);
  console.log('Intersection Category B + Date 2026-11-05 result matches 4/4:', countIntersection);
  assert.ok(countIntersection, 'L\'intersection Cat. B + Date 05/11 doit afficher "4 sur 4 tickets correspondants"');

  // Réinitialisation via "Tous (18)" ou bouton réinitialiser
  await evalJs(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.startsWith('Tous (18)'));
    if (btn) btn.click();
  })()`);
  await new Promise(r => setTimeout(r, 500));

  const countFinalReset = await evalJs(`document.body.innerText.includes('sur 18 tickets correspondants')`);
  console.log('Final reset matches 18/18:', countFinalReset);
  assert.ok(countFinalReset, 'La réinitialisation finale doit rétablir les 18 tickets');

  console.log('Console errors encountered:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.warn('Errors:', consoleErrors);
  }

  console.log('All Chrome CDP end-to-end tests passed successfully!');
  cleanup();
  process.exit(0);
}

run().catch(err => {
  console.error('Test failed:', err);
  cleanup();
  process.exit(1);
});
