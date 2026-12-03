export function availabilityKind(player) {
  if (player.availability !== 'suspended') return ['injured','doubtful'].includes(player.availability) ? player.availability : 'other';
  // Only explicit, officially supported disciplinary reasons get a coloured card.
  const confirmed = player.confirmation === 'official_confirmed' && player.suspension_applicability === 'confirmed' && player.evidence?.some(e => e.source === 'official');
  if (confirmed && ['expulsion','red card'].includes(player.reason?.trim().toLowerCase())) return 'red_card';
  if (confirmed && ['yellow card accumulation','accumulation de cartons jaunes'].includes(player.reason?.trim().toLowerCase())) return 'yellow_card';
  return 'suspended';
}
export const availabilityLabels = { injured: 'Blessure signalée', doubtful: 'Disponibilité incertaine', red_card: 'Suspension pour expulsion documentée', yellow_card: 'Suspension pour accumulation documentée', suspended: 'Suspension signalée', other: 'Autre statut signalé', trophy: 'Distinction Top 5' };

