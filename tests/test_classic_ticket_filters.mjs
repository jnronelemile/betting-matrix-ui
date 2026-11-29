/**
 * tests/test_classic_ticket_filters.mjs
 *
 * Suite de tests ciblés pour les filtres Tickets Classique :
 * 1. Détermination dynamique des familles de produits (Legacy A/B/C/D/E vs V2)
 * 2. Déplafonnement de maxLegs et affichage 18/18 tickets (dont B4_PROFOND à 13 jambes)
 * 3. Cohérence des filtres de catégories, ligues, marchés et dates
 * 4. Validation des combinaisons et du What-If toggle
 * 5. Gestion de l'absence de tickets Singles (0 singles, 18 combos)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  INITIAL_TICKET_FILTERS,
  PRODUCT_FAMILIES,
  resolveCatalogProductFamilies,
  filterTickets,
  ticketPassesFilters,
  computeTicketWhatIfCounts,
  hasActiveLegCriteria
} from '../src/utils/ticketFilters.js';

import { assignHumanTicketIds } from '../src/utils/ticketIdentifier.js';
import { validateAssembledTickets, loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Chargement du catalogue réel TICKETS_ASSEMBLES.json
const assembledRaw = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json'), 'utf8')
);

// Transformation en ticketsList comme dans TicketsView.jsx
function loadTicketsFromAssembled(assembled) {
  const list = [];
  Object.entries(assembled).forEach(([key, t]) => {
    if (key === 'metadata') return;
    if (t.variantes && Array.isArray(t.variantes)) {
      t.variantes.forEach((variant, vIdx) => {
        list.push({
          ticket_id: `${key}_v${vIdx}`,
          product_code: t.categorie || 'A',
          categorie: t.categorie || 'A',
          strategy_code: key,
          scope_type: 'FULL_POOL',
          scope_value: 'ALL',
          nom: `${t.nom} #${vIdx + 1}`,
          legs: variant.legs || [],
          metrics: {
            leg_count: variant.legs?.length || 0,
            ...variant.metrics
          }
        });
      });
    } else {
      list.push({
        ticket_id: key,
        product_code: t.categorie || 'A',
        categorie: t.categorie || 'A',
        strategy_code: key,
        scope_type: 'FULL_POOL',
        scope_value: 'ALL',
        nom: t.nom || key,
        legs: t.legs || [],
        metrics: {
          leg_count: t.legs?.length || 0,
          ...t.metrics
        }
      });
    }
  });
  return assignHumanTicketIds(list).tickets;
}

const operationalTickets = loadTicketsFromAssembled(assembledRaw);

test('[TICKETS-1] Le catalogue opérationnel contient exactement 18 tickets', () => {
  assert.equal(operationalTickets.length, 18);
});

test('[TICKETS-2] resolveCatalogProductFamilies résout dynamiquement A, B, C, D, E sur le catalogue legacy', () => {
  const families = resolveCatalogProductFamilies(operationalTickets);
  assert.equal(families.length, 5);
  assert.deepEqual(families.map(f => f.code), ['A', 'B', 'C', 'D', 'E']);
  assert.equal(families[0].label, 'Catégorie A');
  assert.equal(families[0].shortLabel, 'Cat. A');
  assert.equal(families[1].label, 'Catégorie B');
  assert.equal(families[4].shortLabel, 'Cat. E');
});

test('[TICKETS-3] resolveCatalogProductFamilies préserve les familles V2 si le catalogue est V2', () => {
  const v2Tickets = [
    { ticket_id: 't1', product_code: 'MICRO_2', legs: [{}, {}] },
    { ticket_id: 't2', product_code: 'CORE_4', legs: [{}, {}, {}, {}] }
  ];
  const families = resolveCatalogProductFamilies(v2Tickets);
  assert.equal(families.length, 2);
  assert.deepEqual(families.map(f => f.code), ['MICRO_2', 'CORE_4']);
  assert.equal(families[0].label, 'Micro');
});

test('[TICKETS-4] INITIAL_TICKET_FILTERS.maxLegs est null et affiche 18/18 tickets', () => {
  assert.equal(INITIAL_TICKET_FILTERS.maxLegs, null);
  const filtered = filterTickets(operationalTickets, INITIAL_TICKET_FILTERS);
  assert.equal(filtered.length, 18);

  // Vérification explicite de B4_PROFOND (13 jambes)
  const b4 = filtered.find(t => t.ticket_id === 'B4_PROFOND');
  assert.ok(b4, 'B4_PROFOND doit être inclus dans la liste filtrée');
  assert.equal(b4.legs.length, 13);
});

test('[TICKETS-5] Filtres de catégories individuelles et totalisation', () => {
  const catA = filterTickets(operationalTickets, { ...INITIAL_TICKET_FILTERS, productCode: 'A' });
  const catB = filterTickets(operationalTickets, { ...INITIAL_TICKET_FILTERS, productCode: 'B' });
  const catC = filterTickets(operationalTickets, { ...INITIAL_TICKET_FILTERS, productCode: 'C' });
  const catD = filterTickets(operationalTickets, { ...INITIAL_TICKET_FILTERS, productCode: 'D' });
  const catE = filterTickets(operationalTickets, { ...INITIAL_TICKET_FILTERS, productCode: 'E' });

  assert.equal(catA.length, 3, 'Catégorie A doit avoir 3 tickets');
  assert.equal(catB.length, 10, 'Catégorie B doit avoir 10 tickets');
  assert.equal(catC.length, 2, 'Catégorie C doit avoir 2 tickets');
  assert.equal(catD.length, 1, 'Catégorie D doit avoir 1 ticket');
  assert.equal(catE.length, 2, 'Catégorie E doit avoir 2 tickets');
  assert.equal(catA.length + catB.length + catC.length + catD.length + catE.length, 18);
});

test('[TICKETS-6] Filtres combinés : Catégorie + Date', () => {
  // Cat B + date 2026-11-05
  const res = filterTickets(operationalTickets, {
    ...INITIAL_TICKET_FILTERS,
    productCode: 'B',
    selectedDate: '2026-11-05'
  });
  assert.equal(res.length, 4, 'Cat B + 2026-11-05 doit donner 4 tickets');
  assert.ok(res.every(t => t.product_code === 'B'));
});

test('[TICKETS-7] Filtres combinés : Catégorie + Ligue', () => {
  // Cat C + BrazilianSerieA
  const res = filterTickets(operationalTickets, {
    ...INITIAL_TICKET_FILTERS,
    productCode: 'C',
    selectedLeagues: ['BrazilianSerieA']
  });
  assert.equal(res.length, 1, 'Cat C + BrazilianSerieA doit donner 1 ticket');
  assert.equal(res[0].ticket_id, 'C_BRAZILIANSERIEA');
});

test('[TICKETS-8] Filtres combinés : Marché + Date', () => {
  // Marché Team Goals + 2026-11-04
  const res = filterTickets(operationalTickets, {
    ...INITIAL_TICKET_FILTERS,
    selectedMarketFamilies: ['Team Goals'],
    selectedDate: '2026-11-04'
  });
  assert.equal(res.length, 12, 'Team Goals + 2026-11-04 doit donner 12 tickets');
});

test('[TICKETS-9] Filtres combinés : Ligue + Marché + Date', () => {
  // BrazilianSerieA + Team Goals + 2026-11-04
  const res = filterTickets(operationalTickets, {
    ...INITIAL_TICKET_FILTERS,
    selectedLeagues: ['BrazilianSerieA'],
    selectedMarketFamilies: ['Team Goals'],
    selectedDate: '2026-11-04'
  });
  assert.equal(res.length, 8, 'BrazilianSerieA + Team Goals + 2026-11-04 doit donner 8 tickets');
});

test('[TICKETS-10] What-If counts correspondent exactement aux cartes affichées après sélection', () => {
  const families = resolveCatalogProductFamilies(operationalTickets);
  const whatIf = computeTicketWhatIfCounts(
    operationalTickets,
    INITIAL_TICKET_FILTERS,
    'productCode',
    ['ALL', ...families.map(f => f.code)]
  );

  assert.equal(whatIf['ALL'], 18);
  assert.equal(whatIf['A'], 3);
  assert.equal(whatIf['B'], 10);
  assert.equal(whatIf['C'], 2);
  assert.equal(whatIf['D'], 1);
  assert.equal(whatIf['E'], 2);

  // Vérifier qu'en activant B, What-If correspond au clic
  const activeB = filterTickets(operationalTickets, { ...INITIAL_TICKET_FILTERS, productCode: 'B' });
  assert.equal(activeB.length, whatIf['B']);
});

test('[TICKETS-11] Détection Singles vs Combinés sur catalogue opérationnel', () => {
  const singles = operationalTickets.filter(t => t.product_code === 'SINGLE_1' || t.is_single_ticket || t.metrics?.leg_count === 1);
  assert.equal(singles.length, 0, 'Le catalogue opérationnel ne doit comporter aucun ticket simple');
  const combos = operationalTickets.length - singles.length;
  assert.equal(combos, 18, 'Tous les 18 tickets doivent être des combinés');
});

// ============================================================================
// TESTS CONTRACTUELS DU LOADER AUTORITAIRE (validateAssembledTickets)
// ============================================================================

const ACTIVE_SESSION_ID = 'Run_matches-to-predict_Week-02_A_Novembre-2026___2026-11-04_10h04m16s';
const ACTIVE_RUN_ID = 'Run_matches-to-predict_Week-02_A_Novembre-2026___2026-11-04_10h04m16s';
const ACTIVE_MATRIX = 'Run_matches-to-predict_Week-02_A_Novembre-2026___2026-11-04_10h04m16s_VALUE_BETTING_MATRIX_2026-11-04_10h07m50s.json';

test('[LOADER-1] Le catalogue opérationnel réel TICKETS_ASSEMBLES.json est validé avec la session active', () => {
  const res = validateAssembledTickets(assembledRaw, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(res.valid, true, `Validation échouée: ${res.reason}`);
  assert.equal(res.format, 'legacy_categories');
  assert.equal(res.categoriesCount, 13);
  assert.equal(res.legsCount, 99);
  assert.equal(res.runId, ACTIVE_SESSION_ID);
  assert.equal(res.sourceMatrix, ACTIVE_MATRIX);
});

test('[LOADER-2] Rejet strict en cas de session active incompatible', () => {
  const res = validateAssembledTickets(assembledRaw, 'Run_INCOMPATIBLE_2026-10-01', 'Run_INCOMPATIBLE_2026-10-01', ACTIVE_MATRIX);
  assert.equal(res.valid, false);
  assert.match(res.reason, /incompatible/i);
});

test('[LOADER-3] Rejet strict en cas de source_matrix contradictoire', () => {
  // Matrice active divergente
  const resMatrixDiff = validateAssembledTickets(assembledRaw, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, 'OTHER_MATRIX.json');
  assert.equal(resMatrixDiff.valid, false);
  assert.match(resMatrixDiff.reason, /source_matrix incompatible/i);

  // Jambe interne avec une matrice altérée
  const cloned = JSON.parse(JSON.stringify(assembledRaw));
  cloned.B4_PROFOND.legs[5].source_matrix = 'DIVERGENT_MATRIX.json';
  const resLegDiff = validateAssembledTickets(cloned, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(resLegDiff.valid, false);
  assert.match(resLegDiff.reason, /source_matrix/i);
});

test('[LOADER-4] Rejet strict des anomalies de provenance sur les jambes', () => {
  // Jambe sans session ni run
  const noSession = JSON.parse(JSON.stringify(assembledRaw));
  delete noSession.A1_ROULEAU_COMPRESSEUR.legs[0].session_id;
  delete noSession.A1_ROULEAU_COMPRESSEUR.legs[0].run_id;
  const resNoSession = validateAssembledTickets(noSession, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(resNoSession.valid, false);
  assert.match(resNoSession.reason, /Provenance de session absente/i);

  // Jambe sans source_matrix
  const noMatrix = JSON.parse(JSON.stringify(assembledRaw));
  delete noMatrix.A1_ROULEAU_COMPRESSEUR.legs[0].source_matrix;
  const resNoMatrix = validateAssembledTickets(noMatrix, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(resNoMatrix.valid, false);
  assert.match(resNoMatrix.reason, /source_matrix absente/i);

  // Provenance interne contradictoire (run_id !== session_id)
  const contradictLeg = JSON.parse(JSON.stringify(assembledRaw));
  contradictLeg.A1_ROULEAU_COMPRESSEUR.legs[0].session_id = 'Run_ANOTHER_SESSION_2026';
  const resContradict = validateAssembledTickets(contradictLeg, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(resContradict.valid, false);
  assert.match(resContradict.reason, /Provenance contradictoire sur une même jambe/i);

  // Catalogue pluri-session (jambes provenant de runs distincts)
  const multiSession = JSON.parse(JSON.stringify(assembledRaw));
  multiSession.B2_STANDARD.legs[0].run_id = 'Run_SECOND_SESSION_2026';
  multiSession.B2_STANDARD.legs[0].session_id = 'Run_SECOND_SESSION_2026';
  const resMulti = validateAssembledTickets(multiSession, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(resMulti.valid, false);
});

test('[LOADER-5] Préservation du contrat V2 structuré', () => {
  const validV2 = {
    metadata: {
      run_id: ACTIVE_SESSION_ID,
      source_matrix: ACTIVE_MATRIX
    },
    tickets: [{ ticket_id: 'V2_01', product_code: 'MICRO_2', legs: [] }]
  };
  const resV2 = validateAssembledTickets(validV2, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX);
  assert.equal(resV2.valid, true);
  assert.equal(resV2.format, 'v2_structured');

  // V2 avec metadata incompatible
  const invalidV2 = {
    metadata: {
      run_id: 'Run_OTHER_2026',
      source_matrix: ACTIVE_MATRIX
    },
    tickets: []
  };
  assert.equal(validateAssembledTickets(invalidV2, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX).valid, false);

  // V2 corrompu : tickets présent mais pas de metadata
  const corruptedV2 = {
    tickets: [{ ticket_id: 'V2_01' }]
  };
  assert.equal(validateAssembledTickets(corruptedV2, ACTIVE_SESSION_ID, ACTIVE_RUN_ID, ACTIVE_MATRIX).valid, false);
});

test('[LOADER-6] loadTitaniumV2Session charge autoritairement les 18 tickets et indexe ticketMatchIds', async () => {
  const fetchMock = async (url) => {
    const fsPath = path.join(ROOT_DIR, 'public', url);
    if (fs.existsSync(fsPath)) {
      const content = fs.readFileSync(fsPath, 'utf8');
      return {
        ok: true,
        status: 200,
        json: async () => JSON.parse(content)
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  const session = await loadTitaniumV2Session({
    fetchFn: fetchMock,
    manifestOverride: {
      predictions: [ACTIVE_MATRIX],
      matches: ['matches_to_predict_Week-02_A_Novembre-2026.json'],
      seriesRuns: [ACTIVE_SESSION_ID],
      seriesFlatLeagues: [],
      tickets: {
        assembled: '/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json',
        finals: '/data/titanium_v2/tickets/auxiliary/CHOIX_FINAUX.json'
      }
    }
  });

  assert.ok(session.ticketsData.assembled !== null, 'ticketsData.assembled ne doit pas être null');
  assert.equal(Object.keys(session.ticketsData.assembled).length, 13, 'Doit contenir les 13 catégories');

  // Vérifier qu'au moins un match a inTickets === true grâce à ticketMatchIds
  const inTicketsCount = session.matches.filter(m => m.inTickets).length;
  assert.ok(inTicketsCount > 0, `ticketMatchIds doit enrichir des matchs (trouvé: ${inTicketsCount})`);
});
