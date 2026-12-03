import React, { useEffect, useState } from 'react';
import { Backpack, Coins, Gift, Volume2, VolumeX } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../audio/soundEngine';

interface WorkspaceBarProps {
  onOpenInventory: () => void;
  onOpenAccount: () => void;
}

export const WorkspaceBar: React.FC<WorkspaceBarProps> = ({
  onOpenInventory,
  onOpenAccount,
}) => {
  const { profile, inventory, isGuest, claimBonus } = useGame();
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

  const handleClaimBonus = async () => {
    soundEngine.playClick();
    const res = await claimBonus();
    if (res.ok) {
      soundEngine.playWin();
      setBonusMessage('+500 монет начислено');
    } else if (res.waitSeconds) {
      setBonusMessage(`Бонус через ${res.waitSeconds} с`);
    }
  };

  return (
    <div className="bg-[#131924] border-b border-white/[0.06]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <div className="flex items-center gap-2 text-sm">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-slate-400">Баланс:</span>
            <span className="font-mono-num font-bold text-white text-base">
              {profile.coins.toLocaleString('ru-RU')}
            </span>
          </div>

          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenInventory();
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1C2434] hover:bg-[#242f42] text-sm font-medium text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Backpack className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Инвентарь</span>
            <span className="font-mono-num text-amber-300 font-semibold">
              {inventory.length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleClaimBonus}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>Бонус +500</span>
          </button>

          {bonusMessage && (
            <span className="text-xs font-medium text-emerald-300">
              {bonusMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {isGuest ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="text-xs text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Гостевой режим · Войдите для сохранения и лидерборда
            </button>
          ) : (
            <span className="text-xs text-slate-400 whitespace-nowrap">
              Открыто кейсов:{' '}
              <strong className="font-mono-num text-slate-200">
                {profile.casesOpened}
              </strong>
            </span>
          )}

          <div className="flex items-center gap-2 pl-3 border-l border-white/[0.08]">
            <button
              type="button"
              onClick={handleToggleMusic}
              title={musicOn ? 'Выключить музыку' : 'Включить спокойную музыку'}
              aria-label={musicOn ? 'Выключить музыку' : 'Включить музыку'}
              className="p-1.5 rounded-md bg-[#1C2434] hover:bg-[#242f42] text-slate-300 transition-colors cursor-pointer"
            >
              {musicOn ? (
                <Volume2 className="w-4 h-4 text-amber-400" />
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
              className="w-16 sm:w-20 accent-amber-400 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
