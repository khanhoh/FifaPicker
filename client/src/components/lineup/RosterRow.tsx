import type React from 'react';
import type { Player } from '../../../../shared/types';
import EnhancementBadge from '../EnhancementBadge';
import { getPositionCategory, getPositionTextColor, POSITION_BAR_COLORS } from './lineupUtils';

interface RosterRowProps {
  player: Player;
  selected?: boolean;
  clickDisabled?: boolean;
  draggable?: boolean;
  readOnly?: boolean;
  isDragging?: boolean;
  onClick?: () => void;
  onDragStart?: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: () => void;
}

export function RosterRow({
  player,
  selected = false,
  clickDisabled = false,
  draggable = false,
  readOnly = false,
  isDragging = false,
  onClick,
  onDragStart,
  onDragEnd
}: RosterRowProps) {
  const positionCategory = getPositionCategory(player.pos);
  return (
    <button
      type="button"
      disabled={readOnly || (!draggable && clickDisabled)}
      draggable={draggable}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      title={draggable ? 'Kéo cầu thủ vào vị trí trên sân' : undefined}
      className={`relative grid min-h-11 w-full grid-cols-[32px_20px_minmax(0,1fr)_32px_36px_30px] items-center gap-1 overflow-hidden rounded-lg border py-1 pl-2 pr-1.5 text-left text-[10px] transition ${
        selected
          ? 'border-neon-green bg-emerald-950/55 shadow-[0_0_12px_rgba(0,255,102,0.12)]'
          : readOnly
            ? 'border-slate-800 bg-[#101828]'
            : clickDisabled && !draggable
              ? 'border-slate-800 bg-slate-950/50 opacity-40 cursor-not-allowed'
              : 'border-slate-800 bg-[#101828] hover:border-neon-green hover:bg-[#142238]'
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'opacity-35 border-neon-green' : ''}`}
    >
      <span aria-hidden="true" className={`absolute bottom-2 left-0 top-2 w-1 ${POSITION_BAR_COLORS[positionCategory]}`} />
      <span className={`w-8 text-center font-digital text-xs font-black ${getPositionTextColor(player.pos)}`}>{player.pos}</span>
      <span className="flex h-5 w-5 items-center justify-center" title={player.seasonName || player.season}>
        {player.seasonLogoUrl && <img src={player.seasonLogoUrl} alt="" className="max-h-5 max-w-5 object-contain drop-shadow" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-black text-slate-200" title={player.name}>{player.name}</span>
        {selected && <span className="block text-[6px] font-black uppercase tracking-wide text-neon-green">Đã xếp</span>}
      </span>
      <span
        className="flex h-7 min-w-8 items-center justify-center bg-[#263140] px-1 text-[9px] font-black text-slate-300 shadow-inner"
        style={{ clipPath: 'polygon(50% 0, 92% 22%, 84% 78%, 50% 100%, 16% 78%, 8% 22%)' }}
        title="Lương"
      >
        {player.salary}
      </span>
      <span className="text-center font-digital text-sm font-black text-fuchsia-400">{player.ovr}</span>
      <span className="flex h-5 w-[30px] items-center justify-center"><EnhancementBadge level={player.maxPlus} size="xs" /></span>
    </button>
  );
}

export function RosterColumnHeader() {
  return (
    <div className="grid grid-cols-[32px_20px_minmax(0,1fr)_32px_36px_30px] items-center gap-1 border-b border-amber-500/70 px-2 pb-1.5 text-[7px] font-black uppercase tracking-wide text-slate-500">
      <span className="text-center">POS</span>
      <span />
      <span>Tên</span>
      <span className="text-center">Lương</span>
      <span className="text-center">OVR</span>
      <span className="text-center">Mức</span>
    </div>
  );
}
