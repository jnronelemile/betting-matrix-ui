import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ArrowUpRight, X } from 'lucide-react';

const SECTOR_LABELS = {
  goalkeeper: 'Gardien',
  defence: 'Défense',
  midfield: 'Milieu',
  attack: 'Attaque',
  unknown: 'Secteur inconnu'
};

const LEVEL_LABELS = {
  major: 'Majeur',
  important: 'Important',
  not_established: 'Non établi'
};

const AVAILABILITY_LABELS = {
  injured: 'Blessé',
  doubtful: 'Incertain',
  suspended: 'Suspendu',
  absent: 'Absent',
  return_expected: 'Retour attendu',
  returned: 'De retour',
  available: 'Disponible',
  unknown: 'Inconnu'
};

function formatDeadlineUtc(isoString) {
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return 'Inconnue';
  return `${new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(ms)} UTC`;
}

/**
 * Compute viewport-clamped fixed coordinates for the alert popover so it never clips
 * inside parent overflow containers or overflows desktop/mobile viewports.
 */
export function computePopoverPosition(rect, viewport, popoverSize = {}, align = 'left') {
  const MARGIN = 8;
  const GAP = 6;
  const vw = Math.max(240, viewport?.width || 1024);
  const vh = Math.max(200, viewport?.height || 768);
  const width = Math.min(popoverSize.width || 260, Math.max(200, vw - MARGIN * 2));
  const height = Math.min(popoverSize.height || 210, Math.max(120, vh - MARGIN * 2));

  const rawLeft = align === 'right' ? rect.right - width : rect.left;
  const maxLeft = Math.max(MARGIN, vw - width - MARGIN);
  const left = Math.min(Math.max(MARGIN, rawLeft), maxLeft);

  const spaceBelow = vh - MARGIN - (rect.bottom + GAP);
  const spaceAbove = rect.top - GAP - MARGIN;
  const maxTop = Math.max(MARGIN, vh - height - MARGIN);

  let top;
  if (spaceBelow >= height || spaceBelow >= spaceAbove) {
    top = Math.min(Math.max(MARGIN, rect.bottom + GAP), maxTop);
  } else {
    top = Math.min(Math.max(MARGIN, rect.top - GAP - height), maxTop);
  }

  return { top, left, width };
}

/**
 * Compact team-level availability alert triangle with portaled non-modal popover
 * and direct jump to the Teams tab. Renders exclusively DATA-005 producer outputs.
 */
export function SquadAlertBadge({
  teamName,
  alertInfo,
  onOpenTeams,
  compact = false,
  align = 'left',
  defaultOpen = false
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const alert = alertInfo?.alert || null;

  useEffect(() => {
    if (!alert) setOpen(false);
  }, [alert]);

  const updatePosition = useCallback(() => {
    if (typeof window === 'undefined' || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    if (
      rect.bottom < 0 ||
      rect.top > window.innerHeight ||
      rect.right < 0 ||
      rect.left > window.innerWidth
    ) {
      setOpen(false);
      return;
    }
    const measuredWidth = popoverRef.current?.offsetWidth || 260;
    const measuredHeight = popoverRef.current?.offsetHeight || 210;
    setPos(
      computePopoverPosition(
        rect,
        { width: window.innerWidth, height: window.innerHeight },
        { width: measuredWidth, height: measuredHeight },
        align
      )
    );
  }, [align]);

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') {
      setPos(null);
      return undefined;
    }
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleClickOutside = e => {
      const target = e.target;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [open]);

  if (!alert) return null;

  const isHigh = alert.level === 'high';
  const levelLabel = isHigh ? 'Alerte élevée' : 'Alerte modérée';
  const players = Array.isArray(alertInfo.players) ? alertInfo.players : [];
  const sectors = Array.isArray(alert.sectors) ? alert.sectors.filter(s => s && s !== 'unknown') : [];

  const popoverNode = open ? (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Détail ${levelLabel} — ${teamName || alertInfo.team?.name || ''}`}
      data-testid="squad-alert-popover"
      data-no-swipe="true"
      onClick={e => e.stopPropagation()}
      style={
        pos
          ? { top: `${pos.top}px`, left: `${pos.left}px`, width: `${pos.width}px` }
          : { top: '-9999px', left: '-9999px', width: '260px' }
      }
      className={`fixed z-[80] max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl border bg-white dark:bg-slate-800 shadow-2xl shadow-black/25 dark:shadow-[0_20px_50px_rgba(0,0,0,0.75)] ring-1 ring-slate-900/10 dark:ring-white/10 text-left ${
        isHigh
          ? 'border-rose-400/90 dark:border-rose-500/70'
          : 'border-amber-400/90 dark:border-amber-500/70'
      }`}
    >
      <div
        className={`flex items-start justify-between gap-2 border-b px-2.5 py-2 ${
          isHigh
            ? 'bg-rose-50 dark:bg-rose-950/75 border-rose-200 dark:border-rose-500/40'
            : 'bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-500/40'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <AlertTriangle
              size={12}
              className={
                isHigh ? 'text-rose-600 dark:text-rose-400 shrink-0' : 'text-amber-500 dark:text-amber-400 shrink-0'
              }
              aria-hidden="true"
            />
            <span
              className={`text-[10px] font-black uppercase tracking-wider ${
                isHigh ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {levelLabel}
            </span>
          </div>
          <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
            {teamName || alertInfo.team?.name}
          </div>
        </div>
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
          }}
          aria-label="Fermer le détail de l'alerte"
          className="p-1 rounded-md text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
        >
          <X size={13} />
        </button>
      </div>

      <div className="p-2.5 space-y-2">
        {Array.isArray(alert.justification) && alert.justification.length > 0 && (
          <div className="space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
              Motif
            </div>
            <ul className="space-y-0.5 text-[11px] text-slate-800 dark:text-slate-100">
              {alert.justification.map((reason, idx) => (
                <li key={idx} className="leading-snug">
                  {reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {players.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
              Joueurs concernés
            </div>
            <ul className="space-y-1">
              {players.map(player => (
                <li
                  key={player.observation_id}
                  className="flex items-center justify-between gap-2 text-[11px] bg-slate-50 dark:bg-slate-900/80 rounded-lg px-2 py-1 border border-slate-200 dark:border-slate-700/80"
                >
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {player.name}
                  </span>
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 shrink-0">
                    {[
                      player.level ? LEVEL_LABELS[player.level] || player.level : null,
                      player.availability ? AVAILABILITY_LABELS[player.availability] || player.availability : null
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {sectors.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mr-0.5">
              Secteurs :
            </span>
            {sectors.map(sec => (
              <span
                key={sec}
                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-100 border border-slate-200 dark:border-slate-600"
              >
                {SECTOR_LABELS[sec] || sec}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-700/80">
          <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
            Échéance : {formatDeadlineUtc(alertInfo.effectiveDeadlineIso)}
          </span>
          {onOpenTeams && (
            <button
              type="button"
              data-testid="squad-alert-open-teams"
              onClick={e => {
                e.stopPropagation();
                setOpen(false);
                onOpenTeams();
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors shrink-0"
            >
              <span>Ouvrir Teams</span>
              <ArrowUpRight size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <span className="relative inline-flex items-center shrink-0" data-no-swipe="true">
      <button
        ref={triggerRef}
        type="button"
        data-no-swipe="true"
        data-testid="squad-alert-trigger"
        data-alert-level={alert.level}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Alerte effectif ${isHigh ? 'élevée' : 'modérée'} — ${teamName || alertInfo.team?.name || ''}`}
        title={`${levelLabel} (${teamName || alertInfo.team?.name || ''}) — Cliquer pour le détail`}
        onClick={e => {
          e.stopPropagation();
          setOpen(prev => !prev);
        }}
        className={`relative inline-flex items-center justify-center p-0.5 rounded-sm bg-transparent transition-colors focus:outline-none focus:ring-1 before:absolute before:inset-1/2 before:-translate-x-1/2 before:-translate-y-1/2 before:w-9 before:h-9 before:content-[''] ${
          isHigh
            ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 focus:ring-rose-500'
            : 'text-amber-500 dark:text-amber-400 hover:bg-amber-500/15 focus:ring-amber-400'
        }`}
      >
        <AlertTriangle size={compact ? 11 : 12} aria-hidden="true" />
      </button>

      {popoverNode && (typeof document !== 'undefined' ? createPortal(popoverNode, document.body) : popoverNode)}
    </span>
  );
}
