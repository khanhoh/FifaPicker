import type { FormationSlot, PositionCategory } from '../../../../shared/types';

export interface DraggedPlayerPayload {
  playerId: string | number;
  sourceSlotId: string | null;
}

export type PositionedSlot = FormationSlot & { x: number; y: number };

export const POSITION_TEXT_COLORS: Record<string, string> = {
  ST: 'text-[#f87171]', CF: 'text-[#f87171]', LW: 'text-[#f87171]', RW: 'text-[#f87171]', LF: 'text-[#f87171]', RF: 'text-[#f87171]',
  CAM: 'text-[#34d399]', CM: 'text-[#34d399]', CDM: 'text-[#34d399]', LM: 'text-[#34d399]', RM: 'text-[#34d399]',
  LAM: 'text-[#34d399]', RAM: 'text-[#34d399]', LCM: 'text-[#34d399]', RCM: 'text-[#34d399]', LDM: 'text-[#34d399]', RDM: 'text-[#34d399]',
  CB: 'text-[#60a5fa]', LB: 'text-[#60a5fa]', RB: 'text-[#60a5fa]', LWB: 'text-[#60a5fa]', RWB: 'text-[#60a5fa]', LCB: 'text-[#60a5fa]', RCB: 'text-[#60a5fa]',
  GK: 'text-[#fbbf24]'
};

export const POSITION_BAR_COLORS: Record<Exclude<PositionCategory, 'OTHER'>, string> = {
  FW: 'bg-[#ef4444]', MF: 'bg-[#10b981]', DF: 'bg-[#3b82f6]', GK: 'bg-[#f59e0b]'
};

export const PITCH_PLAYER_CARD_SCALE = {
  compact: 'scale-[0.39] sm:scale-[0.44]',
  standard: 'scale-[0.45] sm:scale-[0.52]'
};

export function samePlayerId(a: string | number | undefined | null, b: string | number | undefined | null): boolean {
  return String(a) === String(b);
}

export function getPositionTextColor(position?: string): string {
  return POSITION_TEXT_COLORS[String(position || '').toUpperCase()] || 'text-slate-300';
}

export function getPositionCategory(position?: string): Exclude<PositionCategory, 'OTHER'> {
  const pos = String(position || '').toUpperCase();
  if (['ST', 'CF', 'LW', 'RW', 'LF', 'RF'].includes(pos)) return 'FW';
  if (['CAM', 'CM', 'CDM', 'LM', 'RM', 'LAM', 'RAM', 'LCM', 'RCM', 'LDM', 'RDM'].includes(pos)) return 'MF';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB', 'LCB', 'RCB', 'SW'].includes(pos)) return 'DF';
  if (pos === 'GK') return 'GK';
  return 'MF';
}

export function formatFormation(formation?: string): string {
  return String(formation || '4231').split('').join('-');
}
