import type { CSSProperties } from 'react';
import type { Player } from '../../../shared/types';
import EnhancementBadge from './EnhancementBadge';

type CardVariant = 'default' | 'lineup' | 'ban';
type CardSize = 'default' | 'preview' | 'compact';

const CARD_TEXT_STYLE: CSSProperties = {
  color: '#F3E2B3',
  WebkitTextStroke: '0.85px rgba(10, 12, 16, 0.85)',
  paintOrder: 'stroke fill',
  textShadow: '0 2px 4px rgba(0, 0, 0, 0.88), 0 0 6px rgba(0, 0, 0, 0.55)'
};

const AVATAR_FADE_MASK: CSSProperties = {
  WebkitMaskImage: 'linear-gradient(to bottom, #000 72%, transparent 100%)',
  maskImage: 'linear-gradient(to bottom, #000 72%, transparent 100%)'
};

// Keep only the outer ornamental frame (outside safe_zone x: 0.14..0.86, y: 0.14..0.88) above the portrait.
const SAFE_ZONE_BORDER_CLIP: CSSProperties = {
  clipPath: 'polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, 14% 14%, 14% 88%, 86% 88%, 86% 14%, 14% 14%)'
};

const PLAYER_RENDER_BOUNDS: CSSProperties = {
  left: '16%',
  top: '18%',
  width: '68%',
  height: '60%'
};

const OVR_POSITION_BOUNDS: CSSProperties = {
  left: '22%',
  top: '19%',
  maxWidth: '24%'
};

const NAME_SEASON_BOUNDS: CSSProperties = {
  left: '18%',
  bottom: '14%',
  width: '64%',
  height: '8%'
};

const HEXAGON_CLIP_STYLE: CSSProperties = {
  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)'
};

const SIZE_STYLES: Record<CardSize, {
  root: string;
  ovr: string;
  pos: string;
  fpOuter: string;
  fpInner: string;
  badge: 'card' | 'sm' | 'xs';
  seasonLogo: string;
  nameBasePx: number;
  nameMinPx: number;
}> = {
  default: {
    root: 'h-80 w-64',
    ovr: 'text-[22px]',
    pos: 'text-[11px]',
    fpOuter: 'mt-1 h-[26px] w-[26px] p-[1.5px]',
    fpInner: 'text-[11px]',
    badge: 'card',
    seasonLogo: 'h-5 w-5',
    nameBasePx: 14,
    nameMinPx: 9.5
  },
  preview: {
    root: 'h-[225px] w-[180px]',
    ovr: 'text-[16px]',
    pos: 'text-[8.5px]',
    fpOuter: 'mt-0.5 h-[19px] w-[19px] p-[1.5px]',
    fpInner: 'text-[8.5px]',
    badge: 'sm',
    seasonLogo: 'h-4 w-4',
    nameBasePx: 11,
    nameMinPx: 7.5
  },
  compact: {
    root: 'h-[125px] w-[100px]',
    ovr: 'text-[9.5px]',
    pos: 'text-[5.5px]',
    fpOuter: 'mt-0.5 h-[11px] w-[11px] p-[1px]',
    fpInner: 'text-[5.5px]',
    badge: 'xs',
    seasonLogo: 'h-3 w-3',
    nameBasePx: 6.5,
    nameMinPx: 5
  }
};

function getAutoScaledNameFontSize(name: string, basePx: number, minPx: number): string {
  const length = Math.max(name.trim().length, 1);
  if (length <= 11) return `${basePx}px`;
  const scaled = Math.max(minPx, Number((basePx * (11 / length)).toFixed(2)));
  return `${scaled}px`;
}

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
  const nameFontSize = getAutoScaledNameFontSize(player.name, sizeStyle.nameBasePx, sizeStyle.nameMinPx);

  return (
    <div className={`${sizeStyle.root} ${className} relative select-none overflow-hidden bg-transparent drop-shadow-2xl`}>
      {/* Layer 1: Card background (4:5 cover) */}
      {player.cardBackgroundUrl && (
        <img
          src={player.cardBackgroundUrl}
          alt={`Nền thẻ ${player.seasonName || player.season}`}
          className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover object-center"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}

      {/* Layer 2: Player portrait clipped inside safe frame bounds with bottom fade */}
      <div
        style={{ ...PLAYER_RENDER_BOUNDS, ...AVATAR_FADE_MASK }}
        className="pointer-events-none absolute z-[2] flex items-end justify-center overflow-hidden"
      >
        <img
          src={player.avatarUrl}
          alt={player.name}
          className="h-full w-full object-contain object-bottom drop-shadow-[0_8px_8px_rgba(0,0,0,0.45)]"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      </div>

      {/* Layer 3: Outer border overlay outside inner safe_zone for depth */}
      {player.cardBackgroundUrl && (
        <img
          src={player.cardBackgroundUrl}
          alt=""
          aria-hidden="true"
          style={SAFE_ZONE_BORDER_CLIP}
          className="pointer-events-none absolute inset-0 z-[3] h-full w-full object-cover object-center"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}

      {/* Layer 4a: OVR, Position, and hexagonal FP badge */}
      <div
        style={OVR_POSITION_BOUNDS}
        className="absolute z-[4] flex w-fit flex-col items-center text-center"
      >
        <div style={readableTextStyle} className={`${sizeStyle.ovr} font-digital font-black leading-none tracking-[-0.09em]`}>
          {player.ovr}
        </div>
        <div style={readableTextStyle} className={`${sizeStyle.pos} mt-0.5 font-extrabold leading-none tracking-wider`}>
          {player.pos}
        </div>
        <div
          title={`FP ${player.salary}`}
          style={HEXAGON_CLIP_STYLE}
          className={`${sizeStyle.fpOuter} inline-flex items-center justify-center bg-[#F3E2B3]/80 shadow`}
        >
          <div
            style={HEXAGON_CLIP_STYLE}
            className={`${sizeStyle.fpInner} flex h-full w-full items-center justify-center bg-[#151e2e] font-digital font-black leading-none text-[#F3E2B3]`}
          >
            {player.salary}
          </div>
        </div>
      </div>

      {/* Enhancement badge tucked directly above the blue ribbon curve at left: 22% */}
      {player.maxPlus && (
        <div className="absolute bottom-[26%] left-[22%] z-[4]">
          <EnhancementBadge level={player.maxPlus} size={sizeStyle.badge} />
        </div>
      )}

      {/* Layer 4b: Season logo + auto-scaled player name */}
      <div
        style={NAME_SEASON_BOUNDS}
        className="absolute z-[4] flex items-center justify-center text-center"
      >
        <div className="flex min-w-0 max-w-full items-center justify-center gap-1">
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
            style={{ ...readableTextStyle, fontSize: nameFontSize }}
            className="truncate whitespace-nowrap font-black leading-tight tracking-tight"
          >
            {player.name}
          </div>
        </div>
      </div>
    </div>
  );
}
