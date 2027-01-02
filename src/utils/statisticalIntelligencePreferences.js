/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J6-A)
 * Versioned Ergonomic Workspace Preferences & Keyboard Shortcut Registry
 *
 * Strictly stores ergonomic UI layout preferences ONLY.
 * NEVER persists scientific objects, league bundles, probabilities, historical data,
 * or active match selections across sessions.
 * Preserves backward compatibility with `si_dock_mode_v1`.
 */

export const SI_WORKSPACE_PREFS_STORAGE_KEY = 'si_workspace_prefs_v1';
export const SI_DOCK_MODE_LEGACY_KEY = 'si_dock_mode_v1';
export const SI_WORKSPACE_PREFS_VERSION = 1;

export const SI_RAIL_WIDTH_MIN = 216;
export const SI_RAIL_WIDTH_MAX = 440;
export const SI_RAIL_WIDTH_DEFAULT = 276;
export const SI_RAIL_WIDTH_WIDE_DEFAULT = 296;
export const SI_MAIN_MIN_WIDTH = 720;

export const SI_RAIL_LEAGUES_RATIO_MIN = 0.18;
export const SI_RAIL_LEAGUES_RATIO_MAX = 0.58;
export const SI_RAIL_LEAGUES_RATIO_DEFAULT = 0.32;

export const SI_SCANNER_SECONDARY_COLUMNS = Object.freeze([
  {
    id: 'asymmetry',
    label: 'Asymétrie H/A',
    description: 'Mini-barre divergente et écart relatif sans dimension |H − A| / (|H| + |A|).'
  },
  {
    id: 'signals',
    label: 'Signaux & Grad.',
    description: 'Candidats L2, structures L1, Near Miss et 6 Super Signals natifs V9.'
  },
  {
    id: 'diagnostics',
    label: 'Diagnostics',
    description: 'Alertes MD-1 (saturation B1), MD-2 (annulation Total), lignes mixtes O/U et Kill-Switch.'
  },
  {
    id: 'context',
    label: 'Contexte (J × M)',
    description: 'Régimes Justice × Momentum HOME/AWAY et marqueurs de repli FB-0.'
  }
]);

export const SI_SCANNER_LOCKED_COLUMNS = Object.freeze([
  { id: 'match', label: 'Rencontre', reason: 'Identité et provenance obligatoires (colonne fixe gauche).' },
  { id: 'heatmap', label: 'Comparative Heatmap (4 familles)', reason: 'Surface comparative scientifique principale.' },
  { id: 'actions', label: 'Actions', reason: 'Accès Investigation, Diagnostics et Comparaison (colonne fixe droite).' }
]);

export const DEFAULT_SCANNER_COLUMNS = Object.freeze({
  asymmetry: true,
  signals: true,
  diagnostics: true,
  context: true
});

export const SI_KEYBOARD_SHORTCUTS = Object.freeze([
  {
    id: 'next_match',
    keys: ['j', 'Alt + ↓'],
    category: 'Navigation',
    label: 'Rencontre suivante',
    description: 'Sélectionne la rencontre suivante dans la liste active du rail.'
  },
  {
    id: 'prev_match',
    keys: ['k', 'Alt + ↑'],
    category: 'Navigation',
    label: 'Rencontre précédente',
    description: 'Sélectionne la rencontre précédente dans la liste active du rail.'
  },
  {
    id: 'tab_scanner',
    keys: ['1'],
    category: 'Espaces',
    label: 'Statistical Scanner',
    description: 'Bascule vers l’espace Statistical Scanner.'
  },
  {
    id: 'tab_investigation',
    keys: ['2'],
    category: 'Espaces',
    label: 'Match Investigation',
    description: 'Bascule vers l’espace Match Investigation (et la comparaison A/B).'
  },
  {
    id: 'tab_diagnostics',
    keys: ['3'],
    category: 'Espaces',
    label: 'Unified Model Diagnostics',
    description: 'Bascule vers l’espace Unified Model Diagnostics.'
  },
  {
    id: 'focus_search',
    keys: ['/'],
    category: 'Workspace',
    label: 'Rechercher une rencontre / équipe',
    description: 'Place le curseur dans le champ de recherche actif (Scanner ou Rail).'
  },
  {
    id: 'toggle_focus',
    keys: ['f'],
    category: 'Workspace',
    label: 'Mode Focus Workspace',
    description: 'Active ou quitte le mode Focus maximisé sans perdre la sélection ni les filtres.'
  },
  {
    id: 'toggle_rail',
    keys: ['b'],
    category: 'Workspace',
    label: 'Afficher / Replier le rail',
    description: 'Ouvre ou replie le rail latéral Ligues / Rencontres.'
  },
  {
    id: 'toggle_compare',
    keys: ['c'],
    category: 'Recherche',
    label: 'Comparaison inter-rencontres (A vs B)',
    description: 'Ouvre ou bascule vers le Comparative Research Workspace dans Match Investigation.'
  },
  {
    id: 'open_docs',
    keys: ['?'],
    category: 'Documentation',
    label: 'Documentation & Raccourcis',
    description: 'Ouvre le panneau Statistical Intelligence Knowledge Guide (et l’aide raccourcis).'
  },
  {
    id: 'escape_close',
    keys: ['Esc'],
    category: 'Général',
    label: 'Fermer / Quitter',
    description: 'Ferme le panneau documentaire, l’aide raccourcis, un popover actif ou quitte le mode Focus.'
  }
]);

export function getRailWidthBounds(viewportWidth = 1440) {
  const vw = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1440;
  const maxByViewport = Math.max(SI_RAIL_WIDTH_MIN, Math.floor(vw - SI_MAIN_MIN_WIDTH));
  const max = Math.min(SI_RAIL_WIDTH_MAX, maxByViewport);
  return {
    min: SI_RAIL_WIDTH_MIN,
    max: Math.max(SI_RAIL_WIDTH_MIN, max)
  };
}

export function clampRailWidth(width, viewportWidth = 1440) {
  const { min, max } = getRailWidthBounds(viewportWidth);
  if (typeof width !== 'number' || !Number.isFinite(width)) {
    const def = viewportWidth >= 1600 ? SI_RAIL_WIDTH_WIDE_DEFAULT : SI_RAIL_WIDTH_DEFAULT;
    return Math.min(max, Math.max(min, def));
  }
  return Math.round(Math.min(max, Math.max(min, width)));
}

export function clampRailLeaguesRatio(ratio) {
  if (typeof ratio !== 'number' || !Number.isFinite(ratio)) {
    return SI_RAIL_LEAGUES_RATIO_DEFAULT;
  }
  return Number(Math.min(SI_RAIL_LEAGUES_RATIO_MAX, Math.max(SI_RAIL_LEAGUES_RATIO_MIN, ratio)).toFixed(3));
}

export function getDefaultWorkspacePreferences(viewportWidth = 1440) {
  return {
    version: SI_WORKSPACE_PREFS_VERSION,
    railWidth: clampRailWidth(
      viewportWidth >= 1600 ? SI_RAIL_WIDTH_WIDE_DEFAULT : SI_RAIL_WIDTH_DEFAULT,
      viewportWidth
    ),
    railLeaguesRatio: SI_RAIL_LEAGUES_RATIO_DEFAULT,
    railOpen: true,
    railDensity: 'analytical',
    dockMode: 'auto',
    scannerDensity: 'standard',
    scannerColumns: { ...DEFAULT_SCANNER_COLUMNS },
    chartPrefs: {
      radarScaleMode: 'standard',
      showRefAnchors: true
    }
  };
}

/**
 * Validates and sanitizes raw persisted preferences.
 * Discards corrupted values, incompatible versions, and any non-ergonomic/scientific fields.
 */
export function sanitizeWorkspacePreferences(raw, viewportWidth = 1440, legacyDockMode = null) {
  const defaults = getDefaultWorkspacePreferences(viewportWidth);
  const validDock = v => (v === 'auto' || v === 'pinned' || v === 'free' ? v : null);

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const fallbackDock = validDock(legacyDockMode) || defaults.dockMode;
    return { ...defaults, dockMode: fallbackDock };
  }

  // Incompatible future/corrupt schema version -> safe reset while keeping valid legacy dock mode
  if (raw.version !== undefined && raw.version !== SI_WORKSPACE_PREFS_VERSION) {
    const fallbackDock = validDock(raw.dockMode) || validDock(legacyDockMode) || defaults.dockMode;
    return { ...defaults, dockMode: fallbackDock };
  }

  const rawCols = raw.scannerColumns && typeof raw.scannerColumns === 'object' ? raw.scannerColumns : {};
  const scannerColumns = {
    asymmetry: typeof rawCols.asymmetry === 'boolean' ? rawCols.asymmetry : defaults.scannerColumns.asymmetry,
    signals: typeof rawCols.signals === 'boolean' ? rawCols.signals : defaults.scannerColumns.signals,
    diagnostics: typeof rawCols.diagnostics === 'boolean' ? rawCols.diagnostics : defaults.scannerColumns.diagnostics,
    context: typeof rawCols.context === 'boolean' ? rawCols.context : defaults.scannerColumns.context
  };

  const rawCharts = raw.chartPrefs && typeof raw.chartPrefs === 'object' ? raw.chartPrefs : {};
  const chartPrefs = {
    radarScaleMode: rawCharts.radarScaleMode === 'expanded' ? 'expanded' : 'standard',
    showRefAnchors: typeof rawCharts.showRefAnchors === 'boolean' ? rawCharts.showRefAnchors : true
  };

  return {
    version: SI_WORKSPACE_PREFS_VERSION,
    railWidth: clampRailWidth(raw.railWidth, viewportWidth),
    railLeaguesRatio: clampRailLeaguesRatio(raw.railLeaguesRatio),
    railOpen: typeof raw.railOpen === 'boolean' ? raw.railOpen : defaults.railOpen,
    railDensity: raw.railDensity === 'compact' ? 'compact' : 'analytical',
    dockMode: validDock(raw.dockMode) || validDock(legacyDockMode) || defaults.dockMode,
    scannerDensity: raw.scannerDensity === 'compact' ? 'compact' : 'standard',
    scannerColumns,
    chartPrefs
  };
}

export function loadWorkspacePreferences(
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440
) {
  if (!storage || typeof storage.getItem !== 'function') {
    return getDefaultWorkspacePreferences(viewportWidth);
  }
  let legacyDock = null;
  try {
    legacyDock = storage.getItem(SI_DOCK_MODE_LEGACY_KEY);
  } catch {
    legacyDock = null;
  }

  let parsed = null;
  try {
    const rawStr = storage.getItem(SI_WORKSPACE_PREFS_STORAGE_KEY);
    if (rawStr) {
      parsed = JSON.parse(rawStr);
    }
  } catch {
    parsed = null;
  }

  return sanitizeWorkspacePreferences(parsed, viewportWidth, legacyDock);
}

export function saveWorkspacePreferences(
  prefs,
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440
) {
  const sanitized = sanitizeWorkspacePreferences(prefs, viewportWidth);
  if (!storage || typeof storage.setItem !== 'function') return sanitized;
  try {
    storage.setItem(SI_WORKSPACE_PREFS_STORAGE_KEY, JSON.stringify(sanitized));
    storage.setItem(SI_DOCK_MODE_LEGACY_KEY, sanitized.dockMode);
  } catch {
    // Ignore storage quota or private mode restrictions gracefully
  }
  return sanitized;
}

export function resetWorkspacePreferences(
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440
) {
  const defaults = getDefaultWorkspacePreferences(viewportWidth);
  if (storage && typeof storage.removeItem === 'function') {
    try {
      storage.removeItem(SI_WORKSPACE_PREFS_STORAGE_KEY);
      storage.setItem(SI_DOCK_MODE_LEGACY_KEY, defaults.dockMode);
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

/**
 * Returns true if keyboard event originates from an editable control, menu or listbox
 * so workspace shortcuts never hijack user typing or native dropdown navigation.
 */
export function isEditableOrMenuTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') {
    return true;
  }
  if (target.isContentEditable) return true;
  if (typeof target.getAttribute === 'function') {
    const role = target.getAttribute('role');
    if (role === 'textbox' || role === 'combobox' || role === 'listbox' || role === 'menu' || role === 'menuitem') {
      return true;
    }
  }
  if (typeof target.closest === 'function') {
    if (target.closest('[contenteditable="true"], [role="listbox"], [role="menu"], [data-testid="si-league-selector-popover"]')) {
      return true;
    }
  }
  return false;
}
