import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  PanelTopClose,
  PanelTopOpen,
  Pin,
  PinOff,
  Zap
} from 'lucide-react';

export const SI_DOCK_MODES = [
  {
    id: 'pinned',
    label: 'Épinglé',
    icon: Pin,
    title: 'Mode Épinglé : les contrôles essentiels restent toujours figés pendant le défilement'
  },
  {
    id: 'auto',
    label: 'Auto',
    icon: Zap,
    title: 'Mode Auto : les contrôles se compactent au défilement descendant et se déploient au retour vers le haut'
  },
  {
    id: 'free',
    label: 'Libre',
    icon: PinOff,
    title: 'Mode Libre : les contrôles ne sont pas figés et suivent le défilement normal'
  }
];

function resolveScrollContainer(el) {
  if (typeof window === 'undefined') return null;
  let curr = el?.parentElement || null;
  while (curr && curr !== document.body && curr !== document.documentElement) {
    const style = window.getComputedStyle(curr);
    if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
      return curr;
    }
    curr = curr.parentElement;
  }
  return window;
}

function getScrollTopForTarget(target) {
  if (!target) return 0;
  if (target === window) {
    return window.scrollY || document.documentElement.scrollTop || 0;
  }
  return target.scrollTop || 0;
}

/**
 * Shared Adaptive Sticky Toolbar for Statistical Intelligence.
 * Reuses Prediction Intelligence's exact dock classes (.pi-dock-surface, .pi-segmented-group,
 * .pi-segmented-btn, .pi-dock-animate-in) and scroll hysteresis pattern.
 * Supports three modes: 'pinned' (sticky, fixed state), 'auto' (sticky, auto-compact on scroll),
 * and 'free' (non-sticky normal flow). Zero data re-fetching on mode/collapse changes.
 */
export function SiAdaptiveToolbar({
  stickyDockTop = '44px',
  dockMode = 'auto',
  onChangeDockMode,
  compactSummary = null,
  activeFilterCount = 0,
  popoverOpen = false,
  popoverContent = null,
  defaultCompact = false,
  compactControlled = undefined,
  onChangeCompact = undefined,
  testId = 'si-adaptive-toolbar',
  ariaLabel = 'Barre de contrôle adaptative',
  className = '',
  children
}) {
  const [internalCompact, setInternalCompact] = useState(Boolean(defaultCompact));
  const isCompact = compactControlled !== undefined ? Boolean(compactControlled) : internalCompact;
  const setCompact = useCallback(
    nextVal => {
      if (onChangeCompact) {
        onChangeCompact(prev => (typeof nextVal === 'function' ? nextVal(prev) : nextVal));
      } else {
        setInternalCompact(prev => (typeof nextVal === 'function' ? nextVal(prev) : nextVal));
      }
    },
    [onChangeCompact]
  );

  const toolbarRef = useRef(null);
  const lastScrollTopRef = useRef(0);
  const scrollDeltaAccumRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const compactRef = useRef(isCompact);
  compactRef.current = isCompact;

  // Hysteresis-protected auto-compact on downward scroll (strictly only in 'auto' mode)
  useEffect(() => {
    if (dockMode !== 'auto') return undefined;
    const scrollTarget = resolveScrollContainer(toolbarRef.current);
    if (!scrollTarget) return undefined;

    lastScrollTopRef.current = getScrollTopForTarget(scrollTarget);
    scrollDeltaAccumRef.current = 0;

    const handleScroll = () => {
      const currentTop = getScrollTopForTarget(scrollTarget);
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      const formFieldFocused = Boolean(
        activeEl &&
          toolbarRef.current?.contains(activeEl) &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')
      );

      if (popoverOpen || formFieldFocused) {
        lastScrollTopRef.current = currentTop;
        scrollDeltaAccumRef.current = 0;
        return;
      }

      if (Date.now() < cooldownUntilRef.current) {
        lastScrollTopRef.current = currentTop;
        scrollDeltaAccumRef.current = 0;
        return;
      }

      const delta = currentTop - lastScrollTopRef.current;
      if (Math.abs(delta) < 1) return;
      lastScrollTopRef.current = currentTop;

      if (
        (delta > 0 && scrollDeltaAccumRef.current < 0) ||
        (delta < 0 && scrollDeltaAccumRef.current > 0)
      ) {
        scrollDeltaAccumRef.current = delta;
      } else {
        scrollDeltaAccumRef.current += delta;
      }

      if (!compactRef.current) {
        if (currentTop > 110 && scrollDeltaAccumRef.current >= 36) {
          cooldownUntilRef.current = Date.now() + 300;
          scrollDeltaAccumRef.current = 0;
          setCompact(true);
        }
      } else if (currentTop <= 20 || scrollDeltaAccumRef.current <= -28) {
        cooldownUntilRef.current = Date.now() + 300;
        scrollDeltaAccumRef.current = 0;
        setCompact(false);
      }
    };

    scrollTarget.addEventListener('scroll', handleScroll, { passive: true });
    return () => scrollTarget.removeEventListener('scroll', handleScroll);
  }, [dockMode, popoverOpen, setCompact]);

  const handleSelectMode = nextMode => {
    cooldownUntilRef.current = Date.now() + 260;
    scrollDeltaAccumRef.current = 0;
    onChangeDockMode?.(nextMode);
    if (nextMode === 'free' && compactRef.current) {
      setCompact(false);
    }
  };

  const handleToggleCompact = () => {
    cooldownUntilRef.current = Date.now() + 300;
    scrollDeltaAccumRef.current = 0;
    // Explicit manual toggle while in 'auto' promotes to 'pinned' so scroll doesn't override user intent
    if (dockMode === 'auto') {
      onChangeDockMode?.('pinned');
    }
    setCompact(prev => !prev);
  };

  const isSticky = dockMode !== 'free';

  const modeControls = (
    <div className="flex items-center gap-1 shrink-0 ml-auto" data-testid={`${testId}-mode-controls`}>
      <div
        role="radiogroup"
        aria-label="Mode de persistance de la barre de contrôle"
        className="pi-segmented-group"
      >
        {SI_DOCK_MODES.map(m => {
          const Icon = m.icon;
          const active = dockMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              title={m.title}
              aria-label={`Mode ${m.label}`}
              aria-checked={active}
              data-selected={active ? 'true' : 'false'}
              data-active={active ? 'true' : 'false'}
              data-testid={`${testId}-mode-${m.id}`}
              onClick={() => handleSelectMode(m.id)}
              className="pi-segmented-btn px-1.5"
            >
              <Icon size={11} className="shrink-0" aria-hidden="true" />
              <span className="hidden 2xl:inline">{m.label}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleToggleCompact}
        aria-expanded={!isCompact}
        aria-label={isCompact ? 'Déployer la barre de contrôle' : 'Compacter la barre de contrôle'}
        title={
          isCompact
            ? 'Déployer tous les contrôles'
            : `Compacter la barre de contrôle${activeFilterCount > 0 ? ` (${activeFilterCount} filtre(s) actif(s) resteront visibles)` : ''}`
        }
        data-testid={`${testId}-compact-toggle`}
        className="si-icon-action"
      >
        {isCompact ? <PanelTopOpen size={13} aria-hidden="true" /> : <PanelTopClose size={13} aria-hidden="true" />}
      </button>
    </div>
  );

  return (
    <div
      ref={toolbarRef}
      role="region"
      aria-label={ariaLabel}
      data-testid={testId}
      data-dock-mode={dockMode}
      data-compact={isCompact ? 'true' : 'false'}
      data-popover-open={popoverOpen ? 'true' : 'false'}
      style={isSticky ? { top: stickyDockTop } : undefined}
      className={`${
        isSticky ? `sticky ${popoverOpen ? 'z-[40]' : 'z-[25]'} focus-within:z-[40]` : 'relative z-[10]'
      } pi-dock-surface si-adaptive-dock ${isCompact ? 'si-adaptive-dock-compact' : ''} ${className}`.trim()}
    >
      {isCompact ? (
        <div className="pi-dock-animate-in flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
            {compactSummary}
          </div>
          {modeControls}
        </div>
      ) : (
        <div className="pi-dock-animate-in flex flex-col gap-1">
          {children}
          {/* Mode controls can be positioned cleanly on bottom-right row only if not embedded, so we always provide a compact handle row */}
          <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-[var(--pi-border-subtle)]/60">
            <div className="flex items-center gap-1.5 text-[9.5px] font-mono text-[var(--pi-text-dim)]">
              <span>{dockMode === 'pinned' ? 'Figé au scroll' : dockMode === 'auto' ? 'Adaptatif (auto-compact)' : 'Défilement libre'}</span>
              {activeFilterCount > 0 && (
                <span className="text-[var(--pi-filter-active-text)] font-semibold">
                  · {activeFilterCount} filtre{activeFilterCount > 1 ? 's' : ''} actif{activeFilterCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {modeControls}
          </div>
        </div>
      )}

      {/* Anchored Popover / Drawer Panel (works identically in normal and compact states without scrolling to top) */}
      {popoverOpen && popoverContent && (
        <div
          className="si-toolbar-popover pi-popover-surface pi-dock-animate-in"
          data-testid={`${testId}-popover`}
        >
          {popoverContent}
        </div>
      )}
    </div>
  );
}
