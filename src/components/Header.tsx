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
  { id: 'upgrade', label: 'Upgraded' },
  { id: 'rush', label: 'Rush' },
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
    <header className="sticky top-0 z-30 bg-[#0B0F17]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onSelectTab('cases');
          }}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          CASEVAULT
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
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-amber-400 rounded-full" />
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
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            {isGuest ? 'Войти в аккаунт' : profile.nickname}
          </button>
        </div>
      </div>
    </header>
  );
};
