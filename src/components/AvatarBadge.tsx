import React from 'react';
import { getAvatarFrameDef } from '../data/achievements';
import { AvatarFrameId } from '../types/game';

interface AvatarBadgeProps {
  nickname: string;
  avatarDataUrl?: string | null;
  avatarFrameId?: AvatarFrameId | string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-24 h-24 text-3xl',
};

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  nickname,
  avatarDataUrl,
  avatarFrameId,
  size = 'sm',
}) => {
  const frameDef = getAvatarFrameDef(avatarFrameId);
  const initial = (nickname.trim().charAt(0) || 'Т').toUpperCase();

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${
        frameDef
          ? frameDef.ringClass
          : 'p-[2px] bg-gradient-to-br from-blue-500/50 to-cyan-400/30'
      }`}
      title={frameDef ? `Рамка аватара: ${frameDef.name}` : 'Аватар игрока'}
    >
      <div
        className={`${SIZE_CLASSES[size]} rounded-full overflow-hidden bg-gradient-to-br from-[#0d1c3d] via-[#0a1530] to-[#050914] flex items-center justify-center font-display font-extrabold text-cyan-200 select-none`}
      >
        {avatarDataUrl ? (
          <img
            src={avatarDataUrl}
            alt={`Аватар ${nickname}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initial}</span>
        )}
      </div>
    </div>
  );
};
