import type { CSSProperties } from 'react';
import type { Player } from '../../../shared/types';
import EnhancementBadge from './EnhancementBadge';

type CardVariant = 'default' | 'lineup' | 'ban';
type CardSize = 'default' | 'preview' | 'compact';

const CARD_TEXT_STYLE: CSSProperties = {
  color: '#f8fafc',
  WebkitTextStroke: '1.3px rgba(2, 6, 23, 0.95)',
  paintOrder: 'stroke fill',
  textShadow: '0 2px 3px rgba(0, 0, 0, 0.95), 0 0 6px rgba(0, 0, 0, 0.8)'
};

const AVATAR_FADE_MASK: CSSProperties = {
  WebkitMaskImage: 'linear-gradient(to bottom, #000 72%, transparent 100%)',
  maskImage: 'linear-gradient(to bottom, #000 72%, transparent 100%)'
};

const HEXAGON_CLIP_STYLE: CSSProperties = {
  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)'
};

const SIZE_STYLES: Record<CardSize, {
  root: string;
  leftCol: string;
  ovr: string;
  pos: string;
  fpOuter: string;
  fpInner: string;
  badge: 'card' | 'sm' | 'xs';
  seasonLogo: string;
  name: string;
}> = {
  default: {
    root: 'h-80 w-[272px]',
    leftCol: 'left-[17%] top-[17.5%] w-[56px]',
    ovr: 'text-[28px]',
    pos: 'text-xs',
    fpOuter: 'mt-1 h-7 w-7 p-[1.5px]',
    fpInner: 'text-[11px]',
    badge: 'card',
    seasonLogo: 'h-5 w-5',
    name: 'text-sm'
  },
  preview: {
    root: 'h-56 w-[190px]',
    leftCol: 'left-[17%] top-[17.5%] w-[40px]',
    ovr: 'text-xl',
    pos: 'text-[10px]',
    fpOuter: 'mt-0.5 h-5 w-5 p-[1.5px]',
    fpInner: 'text-[9px]',
    badge: 'sm',
    seasonLogo: 'h-4 w-4',
    name: 'text-xs'
  },
  compact: {
    root: 'h-[122px] w-[104px]',
    leftCol: 'left-[16%] top-[17%] w-[24px]',
    ovr: 'text-xs',
    pos: 'text-[6px]',
    fpOuter: 'mt-0.5 h-3 w-3 p-[1px]',
    fpInner: 'text-[6px]',
    badge: 'xs',
    seasonLogo: 'h-3 w-3',
    name: 'text-[6px]'
  }
};

export interface PlayerCardProps {
  player: Player | null | undefined;
  variant?: CardVariant;
  size?: CardSize;
  className?: string;
}

export default function PlayerCard({ player, size = 'default', className = '' }: PlayerCardProps) {
  if (!player) return null;
  const sizeStyle = SIZE_STYLES[size] || SIZE_STYLES.default;
  const readableTextStyle: CSSProperties = size === 'compact'
    ? {
        ...CARD_TEXT_STYLE,
        WebkitTextStroke: '0.65px rgba(2, 6, 23, 0.95)',
        textShadow: '0 1px 1px rgba(0, 0, 0, 0.95), 0 0 3px rgba(0, 0, 0, 0.8)'
      }
    : CARD_TEXT_STYLE;

  return (
    <div className={`${sizeStyle.root} ${className} relative select-none overflow-hidden bg-transparent drop-shadow-2xl`}>
      {player.cardBackgroundUrl && (
        <img
          src={player.cardBackgroundUrl}
          alt={`Nền thẻ ${player.seasonName || player.season}`}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}

      {/* Top-left stack: OVR, Position, and hexagonal FP badge */}
      <div className={`${sizeStyle.leftCol} absolute z-20 flex flex-col items-center text-center`}>
        <div style={readableTextStyle} className={`${sizeStyle.ovr} font-digital font-black leading-none tracking-tighter`}>
          {player.ovr}
        </div>
        <div style={readableTextStyle} className={`${sizeStyle.pos} mt-0.5 font-extrabold leading-none tracking-wider`}>
          {player.pos}
        </div>
        <div
          title={`FP ${player.salary}`}
          style={HEXAGON_CLIP_STYLE}
          className={`${sizeStyle.fpOuter} inline-flex items-center justify-center bg-slate-200/90 shadow`}
        >
          <div
            style={HEXAGON_CLIP_STYLE}
            className={`${sizeStyle.fpInner} flex h-full w-full items-center justify-center bg-[#151e2e] font-digital font-black leading-none text-white`}
          >
            {player.salary}
          </div>
        </div>
      </div>

      {/* Portrait offset slightly right to clear the top-left badge stack */}
      <div
        style={AVATAR_FADE_MASK}
        className="pointer-events-none absolute bottom-[25%] left-[24%] right-[13%] top-[20%] z-10 flex items-end justify-center overflow-hidden"
      >
        <img
          src={player.avatarUrl}
          alt={player.name}
          className="h-full w-full object-contain object-bottom drop-shadow-[0_8px_8px_rgba(0,0,0,0.45)]"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      </div>

      {/* Enhancement badge tucked on the left edge directly above the nameplate */}
      {player.maxPlus && (
        <div className="absolute bottom-[29%] left-[17%] z-30">
          <EnhancementBadge level={player.maxPlus} size={sizeStyle.badge} />
        </div>
      )}

      {/* Season + player name bar (no nationality, league, or club badges) */}
      <div className="absolute inset-x-[15%] top-[73.5%] z-30 text-center">
        <div className="flex min-w-0 items-center justify-center gap-1.5">
          {player.seasonLogoUrl && (
            <img
              src={player.seasonLogoUrl}
              alt={player.seasonName || player.season}
              title={player.seasonName}
              className={`${sizeStyle.seasonLogo} shrink-0 object-contain drop-shadow`}
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
          <div
            style={readableTextStyle}
            className={`${sizeStyle.name} truncate font-black tracking-tight`}
          >
            {player.name}
          </div>
        </div>
      </div>
    </div>
  );
}
