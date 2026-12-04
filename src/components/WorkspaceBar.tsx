import React, { useEffect, useState } from 'react';
import { Backpack, Coins, Gift, Volume2, VolumeX } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../audio/soundEngine';
import { TOTAL_UNIQUE_ITEMS } from '../data/cases';
import { ACHIEVEMENTS } from '../data/achievements';

interface WorkspaceBarProps {
  onOpenInventory: () => void;
  onOpenProfile: () => void;
}

export const WorkspaceBar: React.FC<WorkspaceBarProps> = ({
  onOpenInventory,
  onOpenProfile,
}) => {
  const { profile, inventory, unlockedAchievementIds, claimBonus } = useGame();
  const [musicOn, setMusicOn] = useState(() => soundEngine.getMusicEnabled());
  const [volume, setVolume] = useState(() => soundEngine.getVolume());
  const [bonusMessage, setBonusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!bonusMessage) return;
    const t = setTimeout(() => setBonusMessage(null), 2600);
    return () => clearTimeout(t);
  }, [bonusMessage]);

  const handleToggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    soundEngine.setMusicEnabled(next);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setVolume(v);
    soundEngine.setVolume(v);
  };

  const handleClaimBonus = () => {
    soundEngine.playClick();
    const res = claimBonus();
    if (res.ok) {
      soundEngine.playWin();
      setBonusMessage('+200 монет начислено');
    } else if (res.waitSeconds) {
      setBonusMessage(`Бонус через ${res.waitSeconds} с`);
    }
  };

  return (
    <div className="bg-gradient-to-r from-[#060C1B]/95 via-[#0B1733]/95 to-[#060C1B]/95 border-b border-blue-400/20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="neon-subpanel flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-slate-400">Баланс:</span>
            <span className="font-mono-num font-bold text-white text-base">
              {profile.coins.toLocaleString('ru-RU')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenInventory();
            }}
            className="neon-subpanel flex items-center gap-2 px-3 py-1.5 rounded-lg hover:border-cyan-400/50 text-sm font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Backpack className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Инвентарь</span>
            <span className="font-mono-num text-cyan-300 font-semibold">
              {inventory.length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleClaimBonus}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-cyan-200 border border-cyan-400/40 shadow-[0_0_16px_-6px_rgba(34,211,238,0.55)] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gift className="w-4 h-4 shrink-0 text-cyan-300" />
            <span>Бонус +200</span>
          </button>

          {bonusMessage && (
            <span className="text-xs font-medium text-cyan-300">
              {bonusMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenProfile();
            }}
            className="hidden sm:flex items-center gap-3 text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>
              Кейсов:{' '}
              <strong className="font-mono-num text-slate-200">
                {profile.casesOpened}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Индекс:{' '}
              <strong className="font-mono-num text-cyan-300">
                {profile.collectedItemIds.length}/{TOTAL_UNIQUE_ITEMS}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Достижения:{' '}
              <strong className="font-mono-num text-amber-300">
                {unlockedAchievementIds.length}/{ACHIEVEMENTS.length}
              </strong>
            </span>
          </button>

          <div className="flex items-center gap-2 pl-3 border-l border-blue-500/20">
            <button
              type="button"
              onClick={handleToggleMusic}
              title={musicOn ? 'Выключить музыку' : 'Включить спокойную музыку'}
              aria-label={musicOn ? 'Выключить музыку' : 'Включить музыку'}
              className="p-1.5 rounded-md bg-[#0E1A33] hover:bg-[#142547] border border-blue-500/25 text-slate-300 transition-colors cursor-pointer"
            >
              {musicOn ? (
                <Volume2 className="w-4 h-4 text-cyan-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={handleVolumeChange}
              aria-label="Громкость музыки"
              className="w-16 sm:w-20 accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
