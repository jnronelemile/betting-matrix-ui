/**
 * TITANIUM WEB — Décodeur contractuel pur du catalogue compact PI Light (profil 1.1)
 *
 * Source de vérité : `pi_light_web_dataset_contract.md` & `light_web_projection.py`
 * Schéma : `pi_light_web_event_index/1.0`
 *
 * Règles absolues :
 * - Exactement 44 colonnes dans l'ordre contractuel publié.
 * - Distinction stricte entre `{}` (absent), `null`, `false`, `0`, `""`, `[]`.
 * - Dictionnaires présents uniquement pour les colonnes de type `code`, triés par points de code Unicode.
 * - Zéro fabrication de tableaux d'arguments ou d'objets de confrontation factices.
 * - Zéro arrondi ou recalcul probabiliste/décisionnel.
 */

export const EVENT_INDEX_PATH = 'catalogues/event_index.json';
export const EVENT_INDEX_SCHEMA_VERSION = 'pi_light_web_event_index/1.0';
export const EVENT_INDEX_ABSENT = Symbol('PI_LIGHT_EVENT_INDEX_ABSENT');

const COMMON_IDENTITY_FIELDS = Object.freeze([
  'run_id',
  'p0_analysis_id',
  'p3_generation_id',
  'attempt_id',
  'matrix_sha256'
]);

const EXPECTED_DOC_KEYS = new Set([
  'schema_version',
  ...COMMON_IDENTITY_FIELDS,
  'matches',
  'events',
  'event_fields',
  'dictionaries'
]);

const MATCH_OPTIONAL_FIELDS = new Set(['league', 'matchup', 'match_date', 'kickoff_utc']);
const MATCH_ALLOWED_KEYS = new Set(['league_slug', ...MATCH_OPTIONAL_FIELDS]);

/**
 * Les 44 colonnes exactes du schéma `pi_light_web_event_index/1.0` (position base 0).
 */
export const EVENT_INDEX_COLUMNS = Object.freeze([
  ['identity.match_id', 'code'],
  ['identity.definition', 'code'],
  ['identity.period', 'code'],
  ['identity.market', 'code'],
  ['identity.side', 'code'],
  ['identity.team', 'code'],
  ['identity.direction', 'code'],
  ['identity.line', 'number'],
  ['prediction.probability', 'number'],
  ['prediction.origin', 'code'],
  ['prediction.probabilistic_stage', 'code'],
  ['prediction.parameter_provenance', 'code'],
  ['prediction.line_origin', 'code'],
  ['prediction.prediction_key', 'code'],
  ['prediction.assessment_stage', 'code'],
  ['candidate_id', 'text'],
  ['candidate_probability', 'number'],
  ['analyst_python.qualitative_tier', 'code'],
  ['analyst_python.model_support', 'boolean'],
  ['analyst_python.documented_fragility', 'boolean'],
  ['analyst_python.series_directional_conflict', 'boolean'],
  ['has_counter_signals', 'boolean'],
  ['has_limitations', 'boolean'],
  ['analyst_ai.coverage', 'code'],
  ['analyst_ai.independent.verdict', 'code'],
  ['analyst_ai.effective_verdict', 'code'],
  ['analyst_ai.confrontation_coverage', 'code'],
  ['has_confrontation', 'boolean'],
  ['analyst_ai.confrontation.position', 'code'],
  ['analyst_ai.confrontation.revision', 'code'],
  ['analyst_ai.confrontation.revised_verdict', 'code'],
  ['analyst_ai.confrontation.verdict_revision', 'code'],
  ['native_path.link_status', 'code'],
  ['native_admission', 'code'],
  ['rule_qualification.status', 'code'],
  ['operational_admission.status', 'code'],
  ['admitted', 'boolean'],
  ['selected_ticket_ids', 'references'],
  ['temporal_status.kickoff_utc', 'code'],
  ['temporal_status.live_eligible', 'boolean'],
  ['composition_status', 'code'],
  ['discovery.decision', 'code'],
  ['alternatives.line_group', 'code'],
  ['alternatives.comparisons', 'references']
]);

export const EVENT_INDEX_FIELDS = Object.freeze(EVENT_INDEX_COLUMNS.map(([field]) => field));

const CODE_FIELD_SET = new Set(
  EVENT_INDEX_COLUMNS.filter(([, kind]) => kind === 'code').map(([field]) => field)
);

const COLUMN_PATHS = EVENT_INDEX_FIELDS.map(f => f.split('.'));

function err(message) {
  return new Error(`Prediction Intelligence Light (catalogue compact) : ${message}`);
}

function isPlainObject(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Détecte strictement le marqueur contractuel d'absence `{}`.
 * Ne confond jamais `{}` avec `null`, `false`, `0`, `""` ou `[]`.
 */
export function isAbsentMarker(value) {
  return isPlainObject(value) && Object.keys(value).length === 0;
}

/**
 * Comparaison lexicographique stricte par points de code Unicode
 * (identique à `sorted()` de Python, indépendante de la locale et de l'ordre UTF-16).
 */
export function compareUnicodeCodePoints(a, b) {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const ca = a.codePointAt(i);
    const cb = b.codePointAt(j);
    if (ca !== cb) return ca - cb;
    i += ca > 0xffff ? 2 : 1;
    j += cb > 0xffff ? 2 : 1;
  }
  return a.length - b.length;
}

function validateAndDecodeCell(raw, kind, dictionary, field, eventId) {
  if (raw === null) return null;
  if (isAbsentMarker(raw)) return EVENT_INDEX_ABSENT;

  if (kind === 'code') {
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw >= dictionary.length) {
      throw err(`indice dictionnaire invalide pour ${field} sur ${eventId}`);
    }
    return dictionary[raw];
  }
  if (kind === 'text') {
    if (typeof raw !== 'string') {
      throw err(`type chaîne attendu pour ${field} sur ${eventId}`);
    }
    return raw;
  }
  if (kind === 'number') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      throw err(`type nombre fini attendu pour ${field} sur ${eventId}`);
    }
    return raw;
  }
  if (kind === 'boolean') {
    if (typeof raw !== 'boolean') {
      throw err(`type booléen attendu pour ${field} sur ${eventId}`);
    }
    return raw;
  }
  if (kind === 'references') {
    if (!Array.isArray(raw)) {
      throw err(`type tableau de références attendu pour ${field} sur ${eventId}`);
    }
    for (let k = 0; k < raw.length; k += 1) {
      if (typeof raw[k] !== 'string' || raw[k].length === 0) {
        throw err(`référence invalide dans ${field} sur ${eventId}`);
      }
    }
    return raw;
  }
  throw err(`type de colonne inconnu : ${kind}`);
}

function assignIfPresent(target, key, val) {
  if (val !== EVENT_INDEX_ABSENT) {
    target[key] = val;
  }
}

/**
 * Construit un adaptateur d'événement compact clairement distinct d'un événement détaillé
 * (`isCompactIndex: true`), sans fabriquer de faux tableaux d'arguments ni d'objets factices.
 */
function buildCompactEventRecord(eventId, decodedCells, matchObj, leaguePath) {
  const identity = { event_id: eventId };
  if (matchObj.league !== undefined) identity.league = matchObj.league;
  assignIfPresent(identity, 'match_id', decodedCells[0]);
  assignIfPresent(identity, 'definition', decodedCells[1]);
  assignIfPresent(identity, 'period', decodedCells[2]);
  assignIfPresent(identity, 'market', decodedCells[3]);
  assignIfPresent(identity, 'side', decodedCells[4]);
  assignIfPresent(identity, 'team', decodedCells[5]);
  assignIfPresent(identity, 'direction', decodedCells[6]);
  assignIfPresent(identity, 'line', decodedCells[7]);

  const prediction = {};
  assignIfPresent(prediction, 'probability', decodedCells[8]);
  assignIfPresent(prediction, 'origin', decodedCells[9]);
  assignIfPresent(prediction, 'probabilistic_stage', decodedCells[10]);
  assignIfPresent(prediction, 'parameter_provenance', decodedCells[11]);
  assignIfPresent(prediction, 'line_origin', decodedCells[12]);
  assignIfPresent(prediction, 'prediction_key', decodedCells[13]);
  assignIfPresent(prediction, 'assessment_stage', decodedCells[14]);

  const analystPython = {};
  assignIfPresent(analystPython, 'qualitative_tier', decodedCells[17]);
  assignIfPresent(analystPython, 'model_support', decodedCells[18]);
  assignIfPresent(analystPython, 'documented_fragility', decodedCells[19]);
  assignIfPresent(analystPython, 'series_directional_conflict', decodedCells[20]);

  const analystAi = {};
  assignIfPresent(analystAi, 'coverage', decodedCells[23]);
  if (decodedCells[24] !== EVENT_INDEX_ABSENT) {
    analystAi.independent = { verdict: decodedCells[24] };
  }
  assignIfPresent(analystAi, 'effective_verdict', decodedCells[25]);
  assignIfPresent(analystAi, 'confrontation_coverage', decodedCells[26]);

  const hasConfrontation = decodedCells[27];
  if (hasConfrontation === true) {
    const conf = {};
    assignIfPresent(conf, 'position', decodedCells[28]);
    assignIfPresent(conf, 'revision', decodedCells[29]);
    assignIfPresent(conf, 'revised_verdict', decodedCells[30]);
    assignIfPresent(conf, 'verdict_revision', decodedCells[31]);
    analystAi.confrontation = conf;
  } else if (hasConfrontation === null) {
    analystAi.confrontation = null;
  }

  const nativePath = {};
  assignIfPresent(nativePath, 'link_status', decodedCells[32]);

  const ruleQualification = {};
  assignIfPresent(ruleQualification, 'status', decodedCells[34]);

  const operationalAdmission = {};
  assignIfPresent(operationalAdmission, 'status', decodedCells[35]);

  const temporalStatus = {};
  assignIfPresent(temporalStatus, 'kickoff_utc', decodedCells[38]);
  assignIfPresent(temporalStatus, 'live_eligible', decodedCells[39]);

  const discovery = {};
  assignIfPresent(discovery, 'decision', decodedCells[41]);

  const alternatives = {};
  assignIfPresent(alternatives, 'line_group', decodedCells[42]);
  assignIfPresent(alternatives, 'comparisons', decodedCells[43]);

  const record = {
    isCompactIndex: true,
    eventId,
    matchId: decodedCells[0],
    leagueSlug: matchObj.league_slug,
    leaguePath,
    path: leaguePath,
    matchName: matchObj.matchup ?? null,
    matchDate: matchObj.match_date ?? null,
    matchKickoffUtc: matchObj.kickoff_utc ?? null,
    identity,
    prediction,
    analyst_python: Object.keys(analystPython).length > 0 ? analystPython : null,
    analyst_ai: Object.keys(analystAi).length > 0 ? analystAi : null,
    native_path: Object.keys(nativePath).length > 0 ? nativePath : null,
    rule_qualification: Object.keys(ruleQualification).length > 0 ? ruleQualification : null,
    operational_admission: Object.keys(operationalAdmission).length > 0 ? operationalAdmission : null,
    temporal_status: Object.keys(temporalStatus).length > 0 ? temporalStatus : null,
    discovery: Object.keys(discovery).length > 0 ? discovery : null,
    alternatives: Object.keys(alternatives).length > 0 ? alternatives : null,
    _compactIndicators: {
      has_counter_signals: decodedCells[21],
      has_limitations: decodedCells[22],
      has_confrontation: hasConfrontation
    },
    _rawCells: decodedCells
  };

  assignIfPresent(record, 'candidate_id', decodedCells[15]);
  assignIfPresent(record, 'candidate_probability', decodedCells[16]);
  assignIfPresent(record, 'native_admission', decodedCells[33]);
  assignIfPresent(record, 'admitted', decodedCells[36]);
  assignIfPresent(record, 'selected_ticket_ids', decodedCells[37]);
  assignIfPresent(record, 'composition_status', decodedCells[40]);

  return record;
}

/**
 * Valide et décode intégralement un document `catalogues/event_index.json`
 * une seule fois par consolidation.
 *
 * @param {Object} doc JSON parsé de `catalogues/event_index.json`
 * @param {Object|null} [index] Index validé (pour vérifier identités communes et ligues déclarées)
 */
export function decodeEventIndexDocument(doc, index = null) {
  const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();

  if (!isPlainObject(doc)) {
    throw err('document racine invalide');
  }

  // 1. Clés exactes du document
  const docKeys = Object.keys(doc);
  if (docKeys.length !== EXPECTED_DOC_KEYS.size || docKeys.some(k => !EXPECTED_DOC_KEYS.has(k))) {
    throw err('clés racine non conformes au schéma');
  }

  // 2. Schéma & 5 identités communes
  if (doc.schema_version !== EVENT_INDEX_SCHEMA_VERSION) {
    throw err(`schema_version invalide (${doc.schema_version ?? 'absent'})`);
  }
  for (const field of COMMON_IDENTITY_FIELDS) {
    if (typeof doc[field] !== 'string' || doc[field].trim().length === 0) {
      throw err(`identité commune absente : ${field}`);
    }
    if (index && doc[field] !== index[field]) {
      throw err(`identité commune incompatible : ${field}`);
    }
  }

  // 3. event_fields : exactement les 44 champs dans l'ordre contractuel
  if (
    !Array.isArray(doc.event_fields) ||
    doc.event_fields.length !== EVENT_INDEX_FIELDS.length ||
    doc.event_fields.some((f, i) => f !== EVENT_INDEX_FIELDS[i])
  ) {
    throw err('event_fields non conforme aux 44 positions contractuelles');
  }

  // 4. Dictionnaires : exactement les colonnes Code, chaînes uniques triées par points de code Unicode
  if (!isPlainObject(doc.dictionaries)) {
    throw err('dictionaries invalide');
  }
  const dictKeys = Object.keys(doc.dictionaries);
  if (dictKeys.length !== CODE_FIELD_SET.size || dictKeys.some(k => !CODE_FIELD_SET.has(k))) {
    throw err('dictionaries doit contenir exactement les colonnes de type Code');
  }
  for (const key of dictKeys) {
    const arr = doc.dictionaries[key];
    if (!Array.isArray(arr)) {
      throw err(`dictionnaire invalide pour ${key}`);
    }
    for (let i = 0; i < arr.length; i += 1) {
      if (typeof arr[i] !== 'string') {
        throw err(`entrée non chaîne dans le dictionnaire ${key}`);
      }
      if (i > 0 && compareUnicodeCodePoints(arr[i - 1], arr[i]) >= 0) {
        throw err(`dictionnaire non trié ou doublon dans ${key}`);
      }
    }
  }

  // 5. Matchs & références de ligues déclarées
  if (!isPlainObject(doc.matches)) {
    throw err('matches invalide');
  }
  const declaredDocs = index?.documents || null;
  const matchesById = new Map();
  const matchesByLeaguePath = new Map();

  for (const [matchId, matchVal] of Object.entries(doc.matches)) {
    if (typeof matchId !== 'string' || matchId.length === 0) {
      throw err('identifiant de match invalide');
    }
    if (!isPlainObject(matchVal)) {
      throw err(`descripteur de match invalide : ${matchId}`);
    }
    for (const k of Object.keys(matchVal)) {
      if (!MATCH_ALLOWED_KEYS.has(k)) {
        throw err(`clé de match inattendue (${k}) sur ${matchId}`);
      }
    }
    const slug = matchVal.league_slug;
    if (typeof slug !== 'string' || !/^[a-z0-9_-]+$/.test(slug)) {
      throw err(`league_slug invalide sur ${matchId}`);
    }
    const leaguePath = `leagues/${slug}.json`;
    if (declaredDocs && !Object.hasOwn(declaredDocs, leaguePath)) {
      throw err(`ligue non déclarée dans l'index : ${leaguePath}`);
    }
    for (const optKey of MATCH_OPTIONAL_FIELDS) {
      if (Object.hasOwn(matchVal, optKey)) {
        const v = matchVal[optKey];
        if (v !== null && typeof v !== 'string') {
          throw err(`type invalide pour match.${optKey} sur ${matchId}`);
        }
      }
    }
    const matchRecord = {
      match_id: matchId,
      league_slug: slug,
      leaguePath,
      league: matchVal.league ?? null,
      matchup: matchVal.matchup ?? null,
      match_date: matchVal.match_date ?? null,
      kickoff_utc: matchVal.kickoff_utc ?? null
    };
    matchesById.set(matchId, matchRecord);
    if (!matchesByLeaguePath.has(leaguePath)) matchesByLeaguePath.set(leaguePath, []);
    matchesByLeaguePath.get(leaguePath).push(matchRecord);
  }

  // 6. Événements : 44 cellules typées + résolution stricte match -> league_slug
  if (!isPlainObject(doc.events)) {
    throw err('events invalide');
  }
  const eventsById = new Map();
  const eventsObj = {};
  const eventIdsByLeaguePath = new Map();
  const eventIdsByLineGroup = new Map();
  const leagueSlugs = new Set();

  for (const [eventId, row] of Object.entries(doc.events)) {
    if (typeof eventId !== 'string' || eventId.length === 0) {
      throw err('identifiant d’événement invalide');
    }
    if (!Array.isArray(row) || row.length !== EVENT_INDEX_COLUMNS.length) {
      throw err(`longueur de ligne invalide pour ${eventId} (${Array.isArray(row) ? row.length : typeof row})`);
    }
    const decoded = new Array(EVENT_INDEX_COLUMNS.length);
    for (let c = 0; c < EVENT_INDEX_COLUMNS.length; c += 1) {
      const [field, kind] = EVENT_INDEX_COLUMNS[c];
      decoded[c] = validateAndDecodeCell(row[c], kind, doc.dictionaries[field], field, eventId);
    }

    const matchId = decoded[0];
    if (typeof matchId !== 'string' || !matchesById.has(matchId)) {
      throw err(`match_id introuvable pour l’événement ${eventId}`);
    }
    const matchRecord = matchesById.get(matchId);
    const leaguePath = matchRecord.leaguePath;
    leagueSlugs.add(matchRecord.league_slug);

    const record = buildCompactEventRecord(eventId, decoded, matchRecord, leaguePath);
    eventsById.set(eventId, record);
    eventsObj[eventId] = record;

    if (!eventIdsByLeaguePath.has(leaguePath)) eventIdsByLeaguePath.set(leaguePath, []);
    eventIdsByLeaguePath.get(leaguePath).push(eventId);

    const lineGroup = decoded[42];
    if (typeof lineGroup === 'string' && lineGroup.length > 0) {
      if (!eventIdsByLineGroup.has(lineGroup)) eventIdsByLineGroup.set(lineGroup, []);
      eventIdsByLineGroup.get(lineGroup).push(eventId);
    }
  }

  const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();

  return {
    schemaVersion: doc.schema_version,
    matchesById,
    matchesByLeaguePath,
    eventsById,
    eventsObj,
    eventIdsByLeaguePath,
    eventIdsByLineGroup,
    stats: {
      eventCount: eventsById.size,
      matchCount: matchesById.size,
      leagueCount: leagueSlugs.size,
      decodeMs: Number((t1 - t0).toFixed(2))
    }
  };
}

/**
 * Projette un événement détaillé (issu de `leagues/<slug>.json`) exactement selon
 * les règles du producteur afin de vérifier la cohérence avec l'entrée compacte.
 */
function readDetailedField(obj, pathParts) {
  let cur = obj;
  for (const key of pathParts) {
    if (!isPlainObject(cur) || !Object.hasOwn(cur, key)) {
      return EVENT_INDEX_ABSENT;
    }
    cur = cur[key];
  }
  return cur;
}

function readListPresence(source, key) {
  const val = readDetailedField(source, [key]);
  if (Array.isArray(val)) return val.length > 0;
  if (val === null || val === EVENT_INDEX_ABSENT) return val;
  return EVENT_INDEX_ABSENT;
}

function cellsEqual(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return false;
}

/**
 * Vérifie que les 44 champs projetés d'un événement détaillé chargé depuis `leagues/<slug>.json`
 * correspondent exactement aux valeurs du catalogue compact.
 * En cas de divergence, retourne `{ ok: false, mismatches }` sans jamais écraser silencieusement.
 */
export function verifyDetailedEventConsistency(compactRecord, detailedEvent, leagueDoc = null) {
  if (!compactRecord || !detailedEvent) {
    return { ok: false, mismatches: ['missing_event_or_compact_record'] };
  }
  const mismatches = [];

  if (detailedEvent.identity?.event_id !== compactRecord.eventId) {
    mismatches.push('identity.event_id');
  }
  if (leagueDoc && leagueDoc.league_slug !== compactRecord.leagueSlug) {
    mismatches.push('league_slug');
  }

  const py = detailedEvent.analyst_python || {};
  const ai = detailedEvent.analyst_ai || {};
  const hasConf = Object.hasOwn(ai, 'confrontation')
    ? ai.confrontation !== null
      ? true
      : null
    : EVENT_INDEX_ABSENT;

  const indicators = {
    has_counter_signals: readListPresence(py, 'counter_signals'),
    has_limitations: readListPresence(py, 'limitations'),
    has_confrontation: hasConf
  };

  for (let i = 0; i < EVENT_INDEX_FIELDS.length; i += 1) {
    const field = EVENT_INDEX_FIELDS[i];
    const detailedVal = Object.hasOwn(indicators, field)
      ? indicators[field]
      : readDetailedField(detailedEvent, COLUMN_PATHS[i]);
    if (!cellsEqual(compactRecord._rawCells[i], detailedVal)) {
      mismatches.push(field);
    }
  }

  return { ok: mismatches.length === 0, mismatches };
}
