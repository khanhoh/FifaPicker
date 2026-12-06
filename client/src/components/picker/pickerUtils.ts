export type PositionGroupKey = 'ALL' | 'FW' | 'MF' | 'DF' | 'GK';

export const POSITION_GROUPS: Record<PositionGroupKey, string[]> = {
  ALL: [],
  FW: ['ST', 'CF', 'LW', 'RW'],
  MF: ['CAM', 'CM', 'CDM', 'LM', 'RM'],
  DF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  GK: ['GK']
};

export const DETAILED_POSITIONS = [
  'ALL',
  'ST', 'CF', 'LW', 'RW',
  'CAM', 'CM', 'CDM', 'LM', 'RM',
  'CB', 'LB', 'RB', 'LWB', 'RWB',
  'GK'
];

export const POSITION_TABS: Array<{ id: PositionGroupKey; label: string; color: string }> = [
  { id: 'ALL', label: 'ALL', color: 'text-white' },
  { id: 'FW', label: 'FW', color: 'text-[#ef4444]' },
  { id: 'MF', label: 'MF', color: 'text-[#10b981]' },
  { id: 'DF', label: 'DF', color: 'text-[#3b82f6]' },
  { id: 'GK', label: 'GK', color: 'text-[#f59e0b]' }
];

export function normalizePlayerIdentity(name: string): string {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function getPositionAccent(position: string): string {
  if (POSITION_GROUPS.FW.includes(position)) return 'border-red-500 text-red-400';
  if (POSITION_GROUPS.MF.includes(position)) return 'border-emerald-500 text-emerald-400';
  if (POSITION_GROUPS.DF.includes(position)) return 'border-blue-500 text-blue-400';
  return 'border-amber-500 text-amber-400';
}

export function getPositionBadge(position: string): string {
  if (POSITION_GROUPS.FW.includes(position)) return 'bg-red-600 text-white';
  if (POSITION_GROUPS.MF.includes(position)) return 'bg-emerald-600 text-white';
  if (POSITION_GROUPS.DF.includes(position)) return 'bg-blue-600 text-white';
  return 'bg-amber-500 text-slate-950';
}

export function getPositionTextColor(position: string): string {
  if (POSITION_GROUPS.FW.includes(position)) return 'text-[#f87171]';
  if (POSITION_GROUPS.MF.includes(position)) return 'text-[#34d399]';
  if (POSITION_GROUPS.DF.includes(position)) return 'text-[#60a5fa]';
  return 'text-[#fbbf24]';
}
