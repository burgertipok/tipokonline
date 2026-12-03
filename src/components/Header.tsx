import React from 'react';
import { ActiveTab } from '../types/game';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../audio/soundEngine';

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
  { id: 'leaderboard', label: 'Лидерборд' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenAccount,
}) => {
  const { profile, isGuest } = useGame();

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#040711]/95 via-[#081229]/95 to-[#060B18]/95 backdrop-blur-md border-b border-blue-500/20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onSelectTab('cases');
          }}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-blue-100 to-blue-400 bg-clip-text text-transparent whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          ТИПЫ
        </button>

        <nav
          aria-label="Основная навигация"
          className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar"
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
                    : 'text-slate-400 hover:text-blue-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full" />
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
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white shadow-[0_0_18px_-4px_rgba(59,130,246,0.6)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            {isGuest ? 'Войти в аккаунт' : profile.nickname}
          </button>
        </div>
      </div>
    </header>
  );
};
