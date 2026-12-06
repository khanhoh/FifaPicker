import type React from 'react';
import { UserPlus } from 'lucide-react';
import type { Player } from '../../../../shared/types';
import PlayerCard from '../PlayerCard';
import { PITCH_PLAYER_CARD_SCALE, type PositionedSlot } from './lineupUtils';

interface PitchCardProps {
  slot: PositionedSlot;
  player: Player | null | undefined;
  compact?: boolean;
  active: boolean;
  editable: boolean;
  isDragging: boolean;
  dropState: 'valid' | 'invalid' | null;
  onSelect?: () => void;
  onDragStart?: (event: React.DragEvent<HTMLElement>) => void;
  onDragEnd?: () => void;
  onDragEnter?: (event: React.DragEvent<HTMLElement>) => void;
  onDragOver?: (event: React.DragEvent<HTMLElement>) => void;
  onDragLeave?: (event: React.DragEvent<HTMLElement>) => void;
  onDrop?: (event: React.DragEvent<HTMLElement>) => void;
}

export default function PitchCard({
  slot,
  player,
  compact = false,
  active,
  editable,
  isDragging,
  dropState,
  onSelect,
  onDragStart,
  onDragEnd,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop
}: PitchCardProps) {
  return (
    <div
      role="button"
      tabIndex={editable ? 0 : -1}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (editable && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect?.();
        }
      }}
      draggable={Boolean(editable && player)}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      title={editable && player ? 'Kéo để đổi vị trí cầu thủ' : undefined}
      className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-xl transition hover:z-30 focus:z-30 ${
        compact
          ? 'h-[112px] w-[88px] sm:h-[124px] sm:w-[96px]'
          : 'h-[128px] w-[100px] sm:h-[150px] sm:w-[116px]'
      } ${player ? 'z-20 drop-shadow-[0_12px_10px_rgba(0,0,0,0.75)]' : 'z-10'} ${
        dropState === 'valid'
          ? 'ring-4 ring-neon-green shadow-[0_0_28px_rgba(0,255,102,0.95)] scale-110'
          : dropState === 'invalid'
            ? 'ring-4 ring-red-500 shadow-[0_0_24px_rgba(239,68,68,0.9)]'
            : active
              ? 'ring-2 ring-neon-green shadow-[0_0_22px_rgba(0,255,102,0.85)] scale-105'
              : 'hover:scale-[1.03]'
      } ${isDragging ? 'opacity-35 scale-95' : ''} ${!editable ? 'cursor-default' : player ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{
        left: `${10 + (slot.x * 0.8)}%`,
        top: `${10 + (slot.y * 0.88)}%`
      }}
    >
      {player ? (
        <div className="pointer-events-none relative h-full w-full overflow-visible">
          <div className={`pointer-events-none absolute left-1/2 top-1/2 h-80 w-[272px] origin-center -translate-x-1/2 -translate-y-1/2 ${compact ? PITCH_PLAYER_CARD_SCALE.compact : PITCH_PLAYER_CARD_SCALE.standard}`}>
            <PlayerCard player={player} variant="lineup" />
          </div>
        </div>
      ) : (
        <div className={`pointer-events-none h-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center shadow-lg ${
          dropState === 'valid' || active ? 'border-neon-green bg-emerald-950/80' : dropState === 'invalid' ? 'border-red-500 bg-red-950/80' : 'border-white/25 bg-black/65'
        }`}>
          <span className="mb-1.5 text-[11px] font-black text-slate-300">{slot.position}</span>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-200/90 text-slate-950 shadow-inner">
            <UserPlus className="h-6 w-6" />
          </span>
        </div>
      )}
    </div>
  );
}
