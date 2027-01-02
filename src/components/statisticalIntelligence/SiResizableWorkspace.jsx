import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import {
  clampRailLeaguesRatio,
  clampRailWidth,
  getRailWidthBounds,
  SI_KEYBOARD_SHORTCUTS,
  SI_RAIL_LEAGUES_RATIO_MAX,
  SI_RAIL_LEAGUES_RATIO_MIN
} from '../../utils/statisticalIntelligencePreferences';

/**
 * Accessible Horizontal Resize Handle for the Statistical Intelligence left rail.
 * Supports pointer drag, keyboard ArrowLeft/ArrowRight (+Shift), Home/End, Enter and double-click reset.
 * Displays discrete live dimension feedback while dragging.
 */
export function SiHorizontalResizeHandle({
  railWidth,
  viewportWidth = 1440,
  onChangeWidth,
  onResetWidth
}) {
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(railWidth);
  const bounds = getRailWidthBounds(viewportWidth);

  useEffect(() => {
    if (!dragging || typeof window === 'undefined') return undefined;
    const handleMove = e => {
      const clientX = typeof e.clientX === 'number' ? e.clientX : startXRef.current;
      const delta = clientX - startXRef.current;
      onChangeWidth?.(clampRailWidth(startWidthRef.current + delta, window.innerWidth || viewportWidth));
    };
    const handleUp = () => setDragging(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragging, onChangeWidth, viewportWidth]);

  const handlePointerDown = useCallback(
    e => {
      if (e.button !== 0) return;
      e.preventDefault();
      startXRef.current = e.clientX;
      startWidthRef.current = railWidth;
      setDragging(true);
    },
    [railWidth]
  );

  const handleKeyDown = useCallback(
    e => {
      const step = e.shiftKey ? 40 : 16;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangeWidth?.(clampRailWidth(railWidth + step, viewportWidth));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangeWidth?.(clampRailWidth(railWidth - step, viewportWidth));
      } else if (e.key === 'Home') {
        e.preventDefault();
        onChangeWidth?.(bounds.min);
      } else if (e.key === 'End') {
        e.preventDefault();
        onChangeWidth?.(bounds.max);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onResetWidth?.();
      }
    },
    [railWidth, viewportWidth, bounds.min, bounds.max, onChangeWidth, onResetWidth]
  );

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Redimensionner la largeur du rail Statistical Intelligence"
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      aria-valuenow={Math.round(railWidth)}
      aria-valuetext={`${Math.round(railWidth)} pixels`}
      data-testid="si-rail-horizontal-resizer"
      data-dragging={dragging ? 'true' : 'false'}
      onPointerDown={handlePointerDown}
      onDoubleClick={() => onResetWidth?.()}
      onKeyDown={handleKeyDown}
      title="Glisser ou utiliser ← / → pour redimensionner le rail · Double-clic ou Entrée pour réinitialiser"
      className="si-resize-handle-v"
    >
      <span className="si-resize-grip-v" aria-hidden="true" />
      {dragging && (
        <span className="si-resize-feedback" data-testid="si-resize-feedback-h">
          {Math.round(railWidth)} px
        </span>
      )}
    </div>
  );
}

/**
 * Accessible Vertical Resize Handle separating Leagues and Matches inside the rail.
 * Supports pointer drag, keyboard ArrowUp/ArrowDown (+Shift), Home/End, Enter and double-click reset.
 */
export function SiVerticalRailResizer({
  ratio,
  railRef,
  onChangeRatio,
  onResetRatio
}) {
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startRatioRef = useRef(ratio);

  useEffect(() => {
    if (!dragging || typeof window === 'undefined') return undefined;
    const handleMove = e => {
      const containerH = railRef?.current?.getBoundingClientRect?.().height || 680;
      const deltaY = (typeof e.clientY === 'number' ? e.clientY : startYRef.current) - startYRef.current;
      const nextRatio = clampRailLeaguesRatio(startRatioRef.current + deltaY / Math.max(280, containerH));
      onChangeRatio?.(nextRatio);
    };
    const handleUp = () => setDragging(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragging, railRef, onChangeRatio]);

  const handlePointerDown = useCallback(
    e => {
      if (e.button !== 0) return;
      e.preventDefault();
      startYRef.current = e.clientY;
      startRatioRef.current = ratio;
      setDragging(true);
    },
    [ratio]
  );

  const handleKeyDown = useCallback(
    e => {
      const step = e.shiftKey ? 0.08 : 0.03;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        onChangeRatio?.(clampRailLeaguesRatio(ratio + step));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onChangeRatio?.(clampRailLeaguesRatio(ratio - step));
      } else if (e.key === 'Home') {
        e.preventDefault();
        onChangeRatio?.(SI_RAIL_LEAGUES_RATIO_MIN);
      } else if (e.key === 'End') {
        e.preventDefault();
        onChangeRatio?.(SI_RAIL_LEAGUES_RATIO_MAX);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onResetRatio?.();
      }
    },
    [ratio, onChangeRatio, onResetRatio]
  );

  const pct = Math.round(ratio * 100);

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-label="Redimensionner la séparation Ligues / Rencontres"
      aria-valuemin={Math.round(SI_RAIL_LEAGUES_RATIO_MIN * 100)}
      aria-valuemax={Math.round(SI_RAIL_LEAGUES_RATIO_MAX * 100)}
      aria-valuenow={pct}
      aria-valuetext={`${pct}% Ligues / ${100 - pct}% Rencontres`}
      data-testid="si-rail-vertical-resizer"
      data-dragging={dragging ? 'true' : 'false'}
      onPointerDown={handlePointerDown}
      onDoubleClick={() => onResetRatio?.()}
      onKeyDown={handleKeyDown}
      title="Glisser ou utiliser ↑ / ↓ pour ajuster Ligues / Rencontres · Double-clic ou Entrée pour réinitialiser"
      className="si-resize-handle-h"
    >
      <span className="si-resize-grip-h" aria-hidden="true" />
      {dragging && (
        <span className="si-resize-feedback-inline" data-testid="si-resize-feedback-v">
          {pct}% / {100 - pct}%
        </span>
      )}
    </div>
  );
}

/**
 * Accessible Keyboard Shortcuts & Ergonomic Layout Reset Popover/Dialog.
 * Lists strictly the shortcuts actually implemented in Statistical Intelligence.
 */
export function SiKeyboardShortcutsDialog({
  open = false,
  onClose,
  onResetLayout
}) {
  if (!open) return null;

  const grouped = SI_KEYBOARD_SHORTCUTS.reduce((acc, sc) => {
    if (!acc[sc.category]) acc[sc.category] = [];
    acc[sc.category].push(sc);
    return acc;
  }, {});

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Raccourcis clavier Statistical Intelligence"
      data-testid="si-keyboard-shortcuts-dialog"
      className="si-modal-backdrop"
      onClick={e => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="si-modal-card max-w-[540px] w-full">
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-shell)]">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--pi-text-primary)]">
            <Keyboard size={14} className="text-[var(--pi-tab-active)]" aria-hidden="true" />
            <span>Raccourcis clavier — Statistical Intelligence</span>
          </div>
          <div className="flex items-center gap-1.5">
            {onResetLayout && (
              <button
                type="button"
                onClick={onResetLayout}
                className="si-icon-action px-2 text-[10px]"
                title="Restaurer les dimensions, colonnes et préférences d’affichage par défaut"
                data-testid="si-reset-workspace-prefs-btn"
              >
                <RotateCcw size={11} aria-hidden="true" />
                <span>Réinitialiser l’espace</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="si-icon-action"
              aria-label="Fermer l’aide des raccourcis clavier"
              data-testid="si-close-shortcuts-btn"
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-3 flex flex-col gap-2.5 max-h-[68vh] overflow-y-auto custom-scrollbar text-[11px]">
          <p className="text-[10.5px] text-[var(--pi-text-muted)]">
            Les raccourcis ne sont jamais interceptés dans les champs de recherche, listes déroulantes ou menus actifs.
            Les séparateurs de panneaux sont également accessibles au clavier (<kbd className="si-kbd">Tab</kbd> puis flèches directionnelles, <kbd className="si-kbd">Entrée</kbd> pour restaurer).
          </p>

          {Object.entries(grouped).map(([cat, items]) => (
            <div key={cat} className="flex flex-col gap-1">
              <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--pi-text-dim)] px-1">
                {cat}
              </div>
              <div className="rounded border border-[var(--pi-border-subtle)] divide-y divide-[var(--pi-border-subtle)] bg-[var(--pi-bg-card)]">
                {items.map(item => (
                  <div key={item.id} className="px-2.5 py-1.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--pi-text-primary)]">{item.label}</div>
                      <div className="text-[10px] text-[var(--pi-text-muted)]">{item.description}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map(k => (
                        <kbd key={k} className="si-kbd">
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
