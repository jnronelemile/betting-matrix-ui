import React from 'react';
import { Cross, HelpCircle, Ban, RectangleVertical, Trophy, Circle } from 'lucide-react';
import { availabilityKind, availabilityLabels } from '../utils/squadAvailability';

export function AvailabilityIcon({ kind, size=12 }) {
  const Icon = { injured:Cross, doubtful:HelpCircle, suspended:Ban, red_card:RectangleVertical, yellow_card:RectangleVertical, trophy:Trophy }[kind] || Circle;
  const color = { injured:'text-rose-600 dark:text-rose-400', doubtful:'text-amber-600 dark:text-amber-400', red_card:'text-rose-600 dark:text-rose-400', yellow_card:'text-yellow-600 dark:text-yellow-400', trophy:'text-amber-600 dark:text-amber-400' }[kind] || 'text-slate-500';
  return <Icon size={size} className={color} aria-hidden="true" fill={['red_card','yellow_card'].includes(kind) ? 'currentColor' : 'none'} />;
}
export function PlayerAvailabilityIcon({ player }) { return <span className="inline-flex" title={availabilityLabels[availabilityKind(player)]}><AvailabilityIcon kind={availabilityKind(player)} /></span>; }

