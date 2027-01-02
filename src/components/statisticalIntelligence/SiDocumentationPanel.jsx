import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Info,
  Keyboard,
  Search,
  Sparkles,
  X
} from 'lucide-react';
import {
  getAllDocEntries,
  getDocEntry,
  searchDocumentation,
  SI_DOC_CATEGORIES,
  SI_PEDAGOGICAL_WORKFLOWS
} from '../../utils/statisticalIntelligenceDocumentation';
import { SI_KEYBOARD_SHORTCUTS } from '../../utils/statisticalIntelligencePreferences';

/**
 * Level 1 (Tooltip) + Level 2 (Contextual Help Info Popover) trigger component.
 * Reusable across Scanner, Match Investigation, Comparison, Diagnostics, and Evidence.
 */
export function SiDocInfoButton({
  docId,
  onOpenGuide,
  label = null,
  align = 'right',
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const entry = getDocEntry(docId);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const onOutside = e => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (!entry) return null;

  // Level 1 Tooltip: quick definition + unit + reference + color semantics
  const tooltipText = `${entry.title} — ${entry.shortDefinition} | Unité : ${entry.unit} | Réf. : ${entry.statisticalReference}`;

  return (
    <span ref={rootRef} className={`relative inline-flex items-center ${className}`}>
      <button
        type="button"
        onClick={e => {
          e.stopPropagation();
          setOpen(prev => !prev);
        }}
        aria-expanded={open}
        aria-label={`Aide contextuelle : ${entry.title}`}
        title={tooltipText}
        data-testid={`si-doc-info-${docId}`}
        className="si-doc-info-btn"
      >
        <Info size={10} aria-hidden="true" />
      </button>
      {label && (
        <span className="ml-1 text-[10px] text-[var(--pi-text-muted)]">{label}</span>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={`Explication : ${entry.title}`}
          data-testid={`si-doc-popover-${docId}`}
          className={`pi-popover-surface absolute top-[calc(100%+6px)] ${
            align === 'left' ? 'left-0' : 'right-0'
          } z-50 w-[340px] max-w-[88vw] rounded-lg border border-[var(--pi-border-strong)] bg-[var(--pi-bg-card)] shadow-2xl p-2.5 text-left text-[11px] flex flex-col gap-1.5`}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2 border-b border-[var(--pi-border-subtle)] pb-1.5">
            <div className="font-bold text-[var(--pi-text-primary)] leading-snug">{entry.title}</div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)] shrink-0"
              aria-label="Fermer l'aide contextuelle"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>

          <p className="text-[var(--pi-text-secondary)] leading-relaxed">{entry.definition}</p>

          <div className="grid grid-cols-2 gap-1 text-[9.5px] font-mono bg-[var(--pi-bg-well)] p-1.5 rounded border border-[var(--pi-border-subtle)]">
            <div>
              <span className="text-[var(--pi-text-dim)] block">Unité</span>
              <span className="text-[var(--pi-text-primary)]">{entry.unit}</span>
            </div>
            <div>
              <span className="text-[var(--pi-text-dim)] block">Horizon</span>
              <span className="text-[var(--pi-text-primary)]">{entry.horizon}</span>
            </div>
            <div className="col-span-2">
              <span className="text-[var(--pi-text-dim)] block">Référence statistique</span>
              <span className="text-[var(--pi-text-primary)]">{entry.statisticalReference}</span>
            </div>
          </div>

          {entry.formula && (
            <div className="text-[10px] font-mono px-1.5 py-1 rounded bg-[var(--pi-bg-shell)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-primary)]">
              {entry.formula}
            </div>
          )}

          <div className="text-[10px] text-[var(--pi-text-secondary)]">
            <strong className="text-[var(--pi-text-primary)]">Couleurs : </strong>
            {entry.colorSemantics}
          </div>

          <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded px-1.5 py-1">
            <strong>Erreur fréquente : </strong>
            {entry.commonMisinterpretations}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--pi-border-subtle)] text-[9.5px] font-mono">
            <span className="text-[var(--pi-text-dim)] truncate" title={entry.contractRef}>
              {entry.contractRef}
            </span>
            {onOpenGuide && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenGuide(docId);
                }}
                className="text-[var(--pi-tab-active)] font-semibold hover:underline shrink-0"
              >
                Ouvrir le Guide →
              </button>
            )}
          </div>
        </div>
      )}
    </span>
  );
}

/**
 * Lightweight inline SVG pedagogical diagrams for the 7 guided workflows.
 */
function PedagogicalWorkflowDiagram({ type }) {
  if (type === 'md1_waterfall') {
    return (
      <svg viewBox="0 0 420 68" className="w-full max-w-[420px] h-auto block" role="img" aria-label="Schéma chaîne MD-1">
        {[
          { x: 6, w: 68, label: 'Moy. brute', sub: '17.4' },
          { x: 86, w: 68, label: 'Z + σ floor', sub: '+2.65σ' },
          { x: 166, w: 68, label: 'Clip ±2.0', sub: '+2.00σ' },
          { x: 246, w: 72, label: 'Shrink 0.75', sub: '+1.50σ' },
          { x: 330, w: 82, label: 'λ B1 publié', sub: '15.6' }
        ].map((b, i) => (
          <g key={b.label}>
            <rect
              x={b.x}
              y={10}
              width={b.w}
              height={46}
              rx={5}
              fill={i === 4 ? 'var(--pi-filter-active-bg)' : 'var(--pi-bg-well)'}
              stroke={i === 4 ? 'var(--pi-tab-active)' : 'var(--pi-border-strong)'}
              strokeWidth={1.1}
            />
            <text x={b.x + b.w / 2} y={29} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--pi-text-primary)">
              {b.label}
            </text>
            <text x={b.x + b.w / 2} y={44} textAnchor="middle" fontSize="8" fontFamily="ui-monospace, monospace" fill="var(--pi-text-muted)">
              {b.sub}
            </text>
            {i < 4 && (
              <line x1={b.x + b.w + 2} y1={33} x2={b.x + b.w + 10} y2={33} stroke="var(--pi-tab-active)" strokeWidth={1.4} />
            )}
          </g>
        ))}
      </svg>
    );
  }

  if (type === 'compare_ab') {
    return (
      <svg viewBox="0 0 420 68" className="w-full max-w-[420px] h-auto block" role="img" aria-label="Schéma comparaison Match A vs Match B">
        <rect x={8} y={10} width={118} height={48} rx={5} fill="rgba(14,165,233,0.12)" stroke="#0ea5e9" strokeWidth={1.2} />
        <text x={67} y={29} textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--pi-text-primary)">Match A (H / A)</text>
        <text x={67} y={44} textAnchor="middle" fontSize="7.5" fontFamily="ui-monospace, monospace" fill="var(--pi-text-muted)">Réf. Ligue A · Isolé</text>

        <rect x={144} y={10} width={132} height={48} rx={5} fill="var(--pi-bg-well)" stroke="var(--pi-border-strong)" strokeDasharray="3 2" />
        <text x={210} y={28} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--pi-text-primary)">Contrôle Compatibilité</text>
        <text x={210} y={43} textAnchor="middle" fontSize="7.5" fontFamily="ui-monospace, monospace" fill="var(--si-sup-warning)">0 score composite</text>

        <rect x={294} y={10} width={118} height={48} rx={5} fill="rgba(217,119,6,0.12)" stroke="#d97706" strokeWidth={1.2} />
        <text x={353} y={29} textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--pi-text-primary)">Match B (H / A)</text>
        <text x={353} y={44} textAnchor="middle" fontSize="7.5" fontFamily="ui-monospace, monospace" fill="var(--pi-text-muted)">Réf. Ligue B · Différé</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 420 56" className="w-full max-w-[420px] h-auto block" role="img" aria-label="Schéma parcours analytique">
      {[
        { x: 8, w: 92, t: '1. Observer', s: 'Brut + Réf.' },
        { x: 114, w: 92, t: '2. Croiser', s: 'H/A & Contexte' },
        { x: 220, w: 92, t: '3. Auditer', s: 'MD-1..7 & Conflits' },
        { x: 326, w: 86, t: '4. Conclure', s: 'Descriptif seul' }
      ].map((step, i) => (
        <g key={step.t}>
          <rect x={step.x} y={8} width={step.w} height={40} rx={5} fill="var(--pi-bg-well)" stroke="var(--pi-border-strong)" />
          <text x={step.x + step.w / 2} y={25} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--pi-text-primary)">{step.t}</text>
          <text x={step.x + step.w / 2} y={39} textAnchor="middle" fontSize="7.5" fontFamily="ui-monospace, monospace" fill="var(--pi-text-muted)">{step.s}</text>
          {i < 3 && (
            <line x1={step.x + step.w + 2} y1={28} x2={step.x + step.w + 12} y2={28} stroke="var(--pi-tab-active)" strokeWidth={1.4} />
          )}
        </g>
      ))}
    </svg>
  );
}

/**
 * Level 3 — Statistical Intelligence Knowledge Guide (Integrated Searchable Documentation Panel).
 * Opens as a dedicated slide-over panel within Statistical Intelligence (NO 4th main tab).
 */
export function SiDocumentationPanel({
  open = false,
  initialDocId = null,
  initialSection = 'catalog', // 'catalog' | 'workflows' | 'shortcuts'
  onClose
}) {
  const [section, setSection] = useState(initialSection);
  const [category, setCategory] = useState('ALL');
  const [query, setQuery] = useState('');
  const [selectedDocId, setSelectedDocId] = useState(initialDocId || 'lambda_intensity');
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (open && initialDocId) {
      setSelectedDocId(initialDocId);
      setSection('catalog');
      const found = getDocEntry(initialDocId);
      if (found) setCategory('ALL');
    } else if (open && initialSection) {
      setSection(initialSection);
    }
  }, [open, initialDocId, initialSection]);

  useEffect(() => {
    if (open && section === 'catalog') {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open, section]);

  const filteredEntries = useMemo(
    () => searchDocumentation(query, category),
    [query, category]
  );

  const selectedEntry = useMemo(() => {
    const direct = getDocEntry(selectedDocId);
    if (direct && filteredEntries.some(e => e.id === direct.id)) return direct;
    return filteredEntries[0] || direct || getAllDocEntries()[0];
  }, [selectedDocId, filteredEntries]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Statistical Intelligence Knowledge Guide"
      data-testid="si-documentation-panel"
      className="si-doc-drawer-backdrop"
      onClick={e => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="si-doc-drawer">
        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen size={15} className="text-[var(--pi-tab-active)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--pi-text-primary)] truncate">
                Statistical Intelligence — Knowledge Guide
              </div>
              <div className="text-[10px] text-[var(--pi-text-muted)]">
                Registre canonique ({getAllDocEntries().length} notions · {SI_PEDAGOGICAL_WORKFLOWS.length} parcours guidés) · Contrat ss_3g_shadow/2.0
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="si-icon-action"
            aria-label="Fermer la documentation"
            data-testid="si-close-doc-panel"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        {/* Sub-navigation */}
        <div className="px-3.5 py-2 border-b border-[var(--pi-border-subtle)] flex flex-wrap items-center gap-1.5 bg-[var(--pi-bg-panel)] shrink-0">
          <button
            type="button"
            onClick={() => setSection('catalog')}
            data-active={section === 'catalog' ? 'true' : 'false'}
            data-testid="si-doc-tab-catalog"
            className="si-icon-action px-2.5"
          >
            <BookOpen size={12} aria-hidden="true" />
            <span>Catalogue analytique ({getAllDocEntries().length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('workflows')}
            data-active={section === 'workflows' ? 'true' : 'false'}
            data-testid="si-doc-tab-workflows"
            className="si-icon-action px-2.5"
          >
            <Compass size={12} aria-hidden="true" />
            <span>Parcours pédagogiques ({SI_PEDAGOGICAL_WORKFLOWS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('shortcuts')}
            data-active={section === 'shortcuts' ? 'true' : 'false'}
            data-testid="si-doc-tab-shortcuts"
            className="si-icon-action px-2.5"
          >
            <Keyboard size={12} aria-hidden="true" />
            <span>Raccourcis clavier ({SI_KEYBOARD_SHORTCUTS.length})</span>
          </button>
        </div>

        {/* Body */}
        {section === 'catalog' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Search & Category filters */}
            <div className="px-3.5 py-2 border-b border-[var(--pi-border-subtle)] flex flex-col gap-1.5 bg-[var(--pi-bg-well)] shrink-0">
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)]" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Rechercher une notion, formule, diagnostic MD-1..MD-7, mécanisme, PIT…"
                  aria-label="Rechercher dans le Knowledge Guide"
                  data-testid="si-doc-search-input"
                  style={{ paddingLeft: '28px', paddingRight: '26px' }}
                  className="si-filter-select w-full"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Effacer la recherche documentaire"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--pi-text-muted)] hover:text-[var(--pi-text-primary)]"
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCategory('ALL')}
                  data-active={category === 'ALL' ? 'true' : 'false'}
                  className="si-icon-action px-2 h-[22px] text-[10px]"
                >
                  Tout ({getAllDocEntries().length})
                </button>
                {SI_DOC_CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    data-active={category === cat.id ? 'true' : 'false'}
                    className="si-icon-action px-2 h-[22px] text-[10px]"
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Split Index + Detail */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)] overflow-hidden">
              <div className="border-r border-[var(--pi-border-subtle)] overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1 bg-[var(--pi-bg-panel)]">
                {filteredEntries.length === 0 ? (
                  <div className="p-3 text-[11px] text-[var(--pi-text-muted)] text-center">
                    Aucune entrée documentaire ne correspond à « {query} ».
                  </div>
                ) : (
                  filteredEntries.map(item => {
                    const active = selectedEntry?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedDocId(item.id)}
                        data-doc-id={item.id}
                        data-selected={active ? 'true' : 'false'}
                        className={`px-2 py-1.5 rounded text-left text-[11px] border transition-colors ${
                          active
                            ? 'bg-[var(--pi-bg-row-selected)] border-[var(--pi-tab-active)] text-[var(--pi-text-primary)] font-semibold'
                            : 'border-transparent text-[var(--pi-text-secondary)] hover:bg-[var(--pi-bg-row-hover)]'
                        }`}
                      >
                        <div className="leading-snug">{item.title}</div>
                        <div className="text-[9.5px] text-[var(--pi-text-dim)] truncate mt-0.5">
                          {item.shortDefinition}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="overflow-y-auto custom-scrollbar p-3.5 flex flex-col gap-2.5 text-[11.5px]" data-testid="si-doc-detail-pane">
                {selectedEntry && (
                  <>
                    <div className="border-b border-[var(--pi-border-subtle)] pb-2">
                      <div className="text-[10px] font-mono uppercase text-[var(--pi-tab-active)] font-bold">
                        {SI_DOC_CATEGORIES.find(c => c.id === selectedEntry.category)?.label || selectedEntry.category} · {selectedEntry.id}
                      </div>
                      <h3 className="text-sm font-bold text-[var(--pi-text-primary)] mt-0.5">
                        {selectedEntry.title}
                      </h3>
                      <p className="text-[11px] text-[var(--pi-text-muted)] mt-0.5">
                        {selectedEntry.shortDefinition}
                      </p>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] mb-0.5">Définition</div>
                      <p className="text-[var(--pi-text-secondary)] leading-relaxed">{selectedEntry.definition}</p>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] mb-0.5">Intérêt analytique</div>
                      <p className="text-[var(--pi-text-secondary)] leading-relaxed">{selectedEntry.analyticalUtility}</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px] font-mono bg-[var(--pi-bg-well)] p-2 rounded border border-[var(--pi-border-subtle)]">
                      <div>
                        <span className="text-[var(--pi-text-dim)] block text-[9.5px]">Unité</span>
                        <span className="text-[var(--pi-text-primary)]">{selectedEntry.unit}</span>
                      </div>
                      <div>
                        <span className="text-[var(--pi-text-dim)] block text-[9.5px]">Horizon</span>
                        <span className="text-[var(--pi-text-primary)]">{selectedEntry.horizon}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[var(--pi-text-dim)] block text-[9.5px]">Référence statistique</span>
                        <span className="text-[var(--pi-text-primary)]">{selectedEntry.statisticalReference}</span>
                      </div>
                      {selectedEntry.formula && (
                        <div className="sm:col-span-2 pt-1 border-t border-[var(--pi-border-subtle)]">
                          <span className="text-[var(--pi-text-dim)] block text-[9.5px]">Formule / Règle</span>
                          <span className="text-[var(--pi-tab-active)]">{selectedEntry.formula}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] mb-0.5">Signification des couleurs</div>
                      <p className="text-[var(--pi-text-secondary)] leading-relaxed">{selectedEntry.colorSemantics}</p>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-dim)] mb-0.5">Interprétation pratique</div>
                      <p className="text-[var(--pi-text-secondary)] leading-relaxed">{selectedEntry.interpretation}</p>
                    </div>

                    <div className="rounded border border-sky-500/30 bg-sky-500/10 p-2 text-[11px]">
                      <div className="flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300 text-[10px] uppercase mb-0.5">
                        <Sparkles size={11} aria-hidden="true" />
                        <span>Exemple pédagogique (illustratif, non prédictif)</span>
                      </div>
                      <p className="text-[var(--pi-text-primary)]">{selectedEntry.pedagogicalExample}</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="rounded border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-2">
                        <div className="text-[10px] font-bold uppercase text-[var(--pi-text-muted)] mb-0.5">Limites</div>
                        <p className="text-[10.5px] text-[var(--pi-text-secondary)]">{selectedEntry.limits}</p>
                      </div>
                      <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2">
                        <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 mb-0.5">
                          <AlertTriangle size={10} aria-hidden="true" />
                          <span>Erreurs fréquentes</span>
                        </div>
                        <p className="text-[10.5px] text-[var(--pi-text-primary)]">{selectedEntry.commonMisinterpretations}</p>
                      </div>
                    </div>

                    <div className="text-[10px] font-mono text-[var(--pi-text-dim)] pt-1 border-t border-[var(--pi-border-subtle)]">
                      Contrat scientifique : {selectedEntry.contractRef}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'workflows' && (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 flex flex-col gap-3" data-testid="si-doc-workflows-pane">
            <div className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
              <strong>Avertissement épistémique :</strong> Les 7 parcours ci-dessous utilisent des exemples numériques explicitement illustratifs. Ils expliquent la méthode de lecture analytique sans jamais présenter une configuration comme un résultat prédictif validé (<code>ANALYTICAL_SHADOW · NOT_CONFIRMATORY · decision_effect=NONE</code>).
            </div>

            {SI_PEDAGOGICAL_WORKFLOWS.map(wf => (
              <article
                key={wf.id}
                data-workflow-id={wf.id}
                className="rounded-lg border border-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)] p-3 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[var(--pi-text-primary)]">
                    <span className="font-mono text-[var(--pi-tab-active)] mr-1.5">#{wf.number}</span>
                    {wf.title}
                  </div>
                  <span className="si-badge si-badge-derivation">{wf.provenanceMarker}</span>
                </div>
                <p className="text-[11px] text-[var(--pi-text-muted)]">{wf.objective}</p>
                <PedagogicalWorkflowDiagram type={wf.diagramType} />
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-[var(--pi-text-secondary)]">
                  {wf.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                <div className="rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] px-2.5 py-1.5 text-[10.5px] text-[var(--pi-text-primary)]">
                  {wf.illustrativeCase}
                </div>
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  <span className="text-[9.5px] font-mono text-[var(--pi-text-dim)]">Notions liées :</span>
                  {wf.relatedDocIds.map(relId => {
                    const target = getDocEntry(relId);
                    if (!target) return null;
                    return (
                      <button
                        key={relId}
                        type="button"
                        onClick={() => {
                          setSelectedDocId(relId);
                          setCategory('ALL');
                          setSection('catalog');
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-tab-active)] hover:border-[var(--pi-tab-active)]"
                      >
                        {target.title}
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}

        {section === 'shortcuts' && (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 flex flex-col gap-2.5" data-testid="si-doc-shortcuts-pane">
            <p className="text-[11px] text-[var(--pi-text-muted)]">
              Raccourcis clavier réellement implémentés dans Statistical Intelligence. Aucune touche n’est interceptée lorsque le focus est dans un champ texte, une liste déroulante ou un menu ouvert.
            </p>
            <div className="rounded-lg border border-[var(--pi-border-subtle)] divide-y divide-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
              {SI_KEYBOARD_SHORTCUTS.map(sc => (
                <div key={sc.id} className="px-3 py-2 flex items-center justify-between gap-3 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--pi-text-primary)]">{sc.label}</div>
                    <div className="text-[10px] text-[var(--pi-text-muted)]">{sc.description}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {sc.keys.map(k => (
                      <kbd key={k} className="si-kbd">{k}</kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
