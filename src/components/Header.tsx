import React from 'react';
import { ActiveTab } from '../types/game';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../audio/soundEngine';
import { getFrameDef } from '../data/frames';
import { AvatarBadge } from './AvatarBadge';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAccount: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'cases', label: 'Кейсы' },
  { id: 'upgrade', label: 'Апгрейд' },
  { id: 'rush', label: 'Раш' },
  { id: 'contract', label: 'Контракт' },
  { id: 'index', label: 'Индекс' },
  { id: 'profile', label: 'Профиль' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenAccount,
}) => {
  const { profile } = useGame();
  const activeFrame = getFrameDef(profile.activeFrame);

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#040711]/95 via-[#08132c]/95 to-[#050a18]/95 backdrop-blur-md border-b border-cyan-400/25 neon-header-glow">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onSelectTab('cases');
          }}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-200 to-blue-400 bg-clip-text text-transparent whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          ТИПЫ
        </button>

        <nav
          aria-label="Основная навигация"
          className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectTab(item.id);
                }}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-cyan-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full shadow-[0_0_10px_rgba(34,211,238,0.85)]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenAccount();
            }}
            className={`inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
              activeFrame
                ? `${activeFrame.boxClass}`
                : 'bg-[#0b1630] hover:bg-[#112247] border border-cyan-400/35 text-white shadow-[0_0_18px_-6px_rgba(59,130,246,0.6)]'
            }`}
          >
            <AvatarBadge
              nickname={profile.nickname}
              avatarDataUrl={profile.avatarDataUrl}
              avatarFrameId={profile.activeAvatarFrame}
              size="xs"
            />
            <span
              className={`max-w-[110px] truncate ${
                activeFrame ? activeFrame.textClass : ''
              }`}
            >
              {profile.nickname}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
