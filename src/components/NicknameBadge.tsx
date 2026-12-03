import React from 'react';
import { Award } from 'lucide-react';
import { getFrameDef } from '../data/frames';
import { NicknameFrameId } from '../types/game';

interface NicknameBadgeProps {
  nickname: string;
  frameId?: NicknameFrameId | string | null;
  isMe?: boolean;
  size?: 'sm' | 'md';
}

export const NicknameBadge: React.FC<NicknameBadgeProps> = ({
  nickname,
  frameId,
  isMe = false,
  size = 'md',
}) => {
  const frame = getFrameDef(frameId);

  if (!frame) {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
        <span>{nickname}</span>
        {isMe && <span className="text-xs font-normal text-blue-300">(Вы)</span>}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg ${
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1 text-xs sm:text-sm'
      } font-bold ${frame.boxClass}`}
      title={`Рамка: ${frame.name}`}
    >
      <Award className={`w-3.5 h-3.5 shrink-0 ${frame.textClass}`} />
      <span className={frame.textClass}>{nickname}</span>
      {isMe && (
        <span className="text-[11px] font-normal text-blue-200/90">(Вы)</span>
      )}
    </span>
  );
};
