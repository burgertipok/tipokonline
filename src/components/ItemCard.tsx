import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { RARITY_STYLES } from '../data/cases';
import { Rarity } from '../types/game';

interface ItemCardProps {
  title: string;
  image: string;
  rarity: Rarity;
  price: number;
  chance?: number;
  selected?: boolean;
  onClick?: () => void;
  footer?: React.ReactNode;
  compact?: boolean;
}

export const ItemCard: React.FC<ItemCardProps> = ({
  title,
  image,
  rarity,
  price,
  chance,
  selected = false,
  onClick,
  footer,
  compact = false,
}) => {
  const [imgError, setImgError] = useState(false);
  const style = RARITY_STYLES[rarity];

  const innerContent = (
    <div
      className={`h-full flex flex-col justify-between bg-gradient-to-b from-[#0D172D] to-[#070C18] rounded-[10px] overflow-hidden transition-transform duration-150 ${
        selected ? 'ring-2 ring-blue-400 from-[#132344] to-[#0A1224]' : ''
      } ${onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
    >
      <div
        className={`relative w-full ${
          compact ? 'aspect-square' : 'aspect-[4/3]'
        } bg-[#050811] overflow-hidden`}
      >
        {!imgError ? (
          <img
            src={image}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-slate-800 to-slate-950">
            <ImageOff className="w-6 h-6 text-slate-500 mb-1" />
            <span className="text-xs text-slate-400 line-clamp-2">{title}</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0B1325] via-[#0B1325]/50 to-transparent pointer-events-none" />
      </div>

      <div className={`${compact ? 'p-2.5' : 'p-3.5'} flex flex-col gap-1.5 flex-1 justify-between`}>
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium mb-1">
            <span className={style.textClass}>{style.label}</span>
            {chance !== undefined && (
              <span className="font-mono-num text-slate-400">{chance}%</span>
            )}
          </div>
          <h4
            className={`font-semibold leading-snug line-clamp-2 ${
              compact ? 'text-xs' : 'text-sm'
            } ${style.textClass}`}
          >
            {title}
          </h4>
        </div>

        <div className="pt-1.5 flex items-center justify-between gap-2 border-t border-blue-500/15">
          <span className="font-mono-num text-xs font-bold text-amber-400">
            {price.toLocaleString('ru-RU')} 🪙
          </span>
        </div>

        {footer && <div className="pt-1">{footer}</div>}
      </div>
    </div>
  );

  if (style.isRainbow) {
    return (
      <div
        onClick={onClick}
        className={`rounded-xl rainbow-border-wrap ${style.glowClass} h-full`}
      >
        {innerContent}
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border-2 ${style.borderClass} ${style.glowClass} bg-[#0A1326] h-full overflow-hidden`}
    >
      {innerContent}
    </div>
  );
};
