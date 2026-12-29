import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Zap, ChevronDown, SlidersHorizontal, RotateCcw, X } from 'lucide-react';
import {
  applySuperSignalQuickPreset,
  filterMatches,
  hasActiveSuperSignalsFilter,
} from '../../utils/filterPredicates';
import { countUniqueMatchIds } from '../../utils/sieSignals';

const QUICK_PRESETS = Object.freeze([
  { id: 'ALL', label: 'Tous', short: 'ALL', group: 'scope' },
  { id: 'LEGACY', label: 'Historiques', short: 'V9', group: 'scope' },
  { id: 'INTER', label: 'Interfamilles', short: 'INTER', group: 'scope' },
  { id: 'GOALS', label: 'Goals', short: 'GOALS', group: 'family', legacyOnly: true },
  { id: 'SHOTS', label: 'Shots', short: 'SHOTS', group: 'family' },
  { id: 'SOT', label: 'SOT', short: 'SOT', group: 'family' },
  { id: 'CORNERS', label: 'Corners', short: 'CORNERS', group: 'family' },
  { id: 'THROWS', label: 'Throws', short: 'THROWS', group: 'family' },
]);

function getActivePresetInfo(filtersState) {
  const f = filtersState || {};
  const hasSpecific = Array.isArray(f.superSignalsSpecific) && f.superSignalsSpecific.length > 0;
  const hasScopes = Array.isArray(f.sieScopes) && f.sieScopes.length > 0;
  const hasMechs = Array.isArray(f.sieMechanisms) && f.sieMechanisms.length > 0;
  const cats = Array.isArray(f.sieCategories) ? f.sieCategories : [];
  const fams = Array.isArray(f.sieFamilies) ? f.sieFamilies : [];

  if (!hasSpecific && !hasScopes && !hasMechs) {
    if (f.superSignalsAny && cats.length === 0 && fams.length === 0) return { id: 'ALL', label: 'Tous' };
    if (cats.length === 1 && fams.length === 0) {
      if (cats[0] === 'LEGACY_V9') return { id: 'LEGACY', label: 'V9' };
      if (cats[0] === 'SIE_CROSS_FAMILY') return { id: 'INTER', label: 'INTER' };
    }
    if (fams.length === 1 && cats.length === 0) {
      return { id: fams[0], label: fams[0] };
    }
  }
  if (hasActiveSuperSignalsFilter(f)) return { id: 'CUSTOM', label: 'Filtre' };
  return null;
}

export function SuperSignalsQuickPopover({
  filtersState,
  onApplyPreset,
  onOpenRefine,
  baseMatches = [],
  filteredUniqueCount = 0,
  filterContext = null,
  variant = 'desktop', // 'desktop' | 'mobile'
  isMobileExpanded = false,
  onToggleMobileExpanded = null,
  forceClose = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (forceClose && isOpen) setIsOpen(false);
  }, [forceClose, isOpen]);

  const isActive = hasActiveSuperSignalsFilter(filtersState);
  const activePreset = getActivePresetInfo(filtersState);
  const sieAvailable = filterContext?.sieStatus === 'AVAILABLE';

  const presetCounts = useMemo(() => {
    const out = {};
    for (const p of QUICK_PRESETS) {
      const next = applySuperSignalQuickPreset(filtersState, p.id);
      out[p.id] = countUniqueMatchIds(filterMatches(baseMatches, next, filterContext));
    }
    return out;
  }, [baseMatches, filtersState, filterContext]);

  // Outside click & Escape handling for desktop popover
  useEffect(() => {
    if (variant !== 'desktop' || !isOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [variant, isOpen]);

  const handleSelect = (presetId) => {
    const nextId = activePreset?.id === presetId ? 'RESET' : presetId;
    onApplyPreset(nextId);
  };

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={onToggleMobileExpanded}
        aria-expanded={Boolean(isMobileExpanded)}
        className={`flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold border shrink-0 snap-start transition-colors ${
          isActive
            ? 'bg-amber-600 border-amber-500 text-white shadow-sm'
            : isMobileExpanded
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
        }`}
        title="Accès rapide Super Signals"
      >
        <Zap size={12} />
        <span>{isActive && activePreset ? `SS · ${activePreset.label}` : 'SUPER SIGNALS'}</span>
        <span className="font-mono opacity-85">({isActive ? filteredUniqueCount : presetCounts.ALL})</span>
        <ChevronDown size={10} className={`transition-transform ${isMobileExpanded ? 'rotate-180' : ''}`} />
      </button>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        title="Accès rapide aux familles Super Signals (V9 + SIE)"
        className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
          isActive
            ? 'bg-amber-600 border-amber-500 text-white shadow-xs'
            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-amber-400 dark:hover:border-amber-500/60'
        }`}
      >
        <Zap size={13} className={isActive ? 'text-white shrink-0' : 'text-amber-500 shrink-0'} />
        <span className="hidden 2xl:inline">{isActive && activePreset ? `SS : ${activePreset.label}` : 'SUPER SIGNALS'}</span>
        <span className="2xl:hidden">{isActive && activePreset ? `SS : ${activePreset.label}` : 'SS'}</span>
        <span
          className={`text-[10px] font-mono font-bold px-1 rounded leading-tight ${
            isActive
              ? 'bg-white/25 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {isActive ? filteredUniqueCount : presetCounts.ALL}
        </span>
        <ChevronDown size={12} className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Accès rapide Super Signals"
          className="absolute left-0 top-full mt-1.5 w-[420px] max-w-[calc(100vw-24px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 z-50 space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <Zap size={13} className="text-amber-500" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                Super Signals
              </span>
              {!sieAvailable && (
                <span className="text-[9px] font-mono px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                  V9 seul
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              aria-label="Fermer le menu Super Signals"
            >
              <X size={13} />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.filter(p => p.group === 'scope').map(p => {
              const selected = activePreset?.id === p.id;
              const unavailable = !sieAvailable && p.id === 'INTER';
              const disabled = !selected && (unavailable || presetCounts[p.id] === 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelect(p.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-mono border transition-colors ${
                    selected
                      ? 'bg-amber-600 text-white border-amber-500 font-bold'
                      : disabled
                        ? 'opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                  }`}
                >
                  <span>{p.label}</span>
                  <span className="opacity-80">({unavailable ? 'N/D' : presetCounts[p.id]})</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Familles (inclut mono + inter + V9 concernés)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PRESETS.filter(p => p.group === 'family').map(p => {
                const selected = activePreset?.id === p.id;
                const disabled = !selected && presetCounts[p.id] === 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelect(p.id)}
                    title={p.legacyOnly ? 'Famille Goals issue des signaux historiques V9' : `Tous les signaux ${p.label} actifs (mono + inter)`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-mono border transition-colors ${
                      selected
                        ? 'bg-sky-600 text-white border-sky-500 font-bold'
                        : disabled
                          ? 'opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    <span>{p.label}</span>
                    <span className="opacity-80">({presetCounts[p.id]})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenRefine();
              }}
              className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
            >
              <SlidersHorizontal size={12} />
              <span>Affiner les critères</span>
            </button>

            {isActive && (
              <button
                type="button"
                onClick={() => onApplyPreset('RESET')}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
              >
                <RotateCcw size={10} />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Temporary collapsible sub-row rendered on mobile ONLY when the user taps the SS chip.
 * Avoids adding a second permanent filter bar.
 */
export function SuperSignalsMobileQuickRow({
  isOpen,
  filtersState,
  onApplyPreset,
  onOpenRefine,
  onClose,
  baseMatches = [],
  filterContext = null,
}) {
  const activePreset = getActivePresetInfo(filtersState);
  const isActive = hasActiveSuperSignalsFilter(filtersState);
  const sieAvailable = filterContext?.sieStatus === 'AVAILABLE';

  const presetCounts = useMemo(() => {
    const out = {};
    for (const p of QUICK_PRESETS) {
      const next = applySuperSignalQuickPreset(filtersState, p.id);
      out[p.id] = countUniqueMatchIds(filterMatches(baseMatches, next, filterContext));
    }
    return out;
  }, [baseMatches, filtersState, filterContext]);

  if (!isOpen) return null;

  return (
    <div className="px-4 pt-1.5 pb-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-200/70 dark:border-slate-800/70 bg-amber-500/[0.04]">
      {QUICK_PRESETS.map(p => {
        const selected = activePreset?.id === p.id;
        const unavailable = !sieAvailable && p.id === 'INTER';
        const disabled = !selected && (unavailable || presetCounts[p.id] === 0);
        return (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            onClick={() => onApplyPreset(selected ? 'RESET' : p.id)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-mono border shrink-0 transition-colors ${
              selected
                ? 'bg-amber-600 text-white border-amber-500 font-bold'
                : disabled
                  ? 'opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <span>{p.label}</span>
            <span className="opacity-80">({unavailable ? 'N/D' : presetCounts[p.id]})</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenRefine();
        }}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shrink-0"
      >
        <SlidersHorizontal size={10} />
        <span>Affiner</span>
      </button>
      {isActive && (
        <button
          type="button"
          onClick={() => onApplyPreset('RESET')}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold text-rose-600 dark:text-rose-400 shrink-0"
        >
          <RotateCcw size={10} />
          <span>Réinit.</span>
        </button>
      )}
    </div>
  );
}

export default SuperSignalsQuickPopover;
