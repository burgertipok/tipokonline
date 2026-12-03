import React, { useMemo, useState } from 'react';
import { ArrowUpRight, RotateCw } from 'lucide-react';
import { ALL_ITEMS, RARITY_STYLES } from '../data/cases';
import { CaseItem, OwnedItem } from '../types/game';
import { useGame } from '../context/GameContext';
import { ItemCard } from './ItemCard';
import { soundEngine } from '../audio/soundEngine';

export const UpgradeView: React.FC = () => {
  const { inventory, runUpgrade } = useGame();
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [multFilter, setMultFilter] = useState<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [needleAngle, setNeedleAngle] = useState(0);
  const [resultBanner, setResultBanner] = useState<{
    won: boolean;
    message: string;
    item?: OwnedItem;
  } | null>(null);

  const selectedSource = useMemo(
    () => inventory.find((i) => i.id === selectedSourceId) || null,
    [inventory, selectedSourceId]
  );

  const targetCandidates = useMemo(() => {
    if (!selectedSource) return ALL_ITEMS.slice(1);
    return ALL_ITEMS.filter((item) => {
      if (item.price <= selectedSource.price) return false;
      if (multFilter !== null) {
        const ratio = item.price / selectedSource.price;
        return ratio >= multFilter * 0.75 && ratio <= multFilter * 1.45;
      }
      return true;
    });
  }, [selectedSource, multFilter]);

  const selectedTarget = useMemo(
    () => targetCandidates.find((i) => i.id === selectedTargetId) || null,
    [targetCandidates, selectedTargetId]
  );

  const chance = useMemo(() => {
    if (!selectedSource || !selectedTarget) return 0;
    return Math.min(
      80,
      Math.max(4, Number(((selectedSource.price / selectedTarget.price) * 90).toFixed(2)))
    );
  }, [selectedSource, selectedTarget]);

  const handleUpgrade = async () => {
    if (!selectedSource || !selectedTarget || isSpinning) return;
    setResultBanner(null);
    setIsSpinning(true);
    soundEngine.playClick();

    const res = await runUpgrade(selectedSource, selectedTarget);
    if (!res.ok) {
      setIsSpinning(false);
      setResultBanner({ won: false, message: res.error || 'Ошибка апгрейда' });
      return;
    }

    const winArcDeg = (res.chance / 100) * 360;
    // Land strictly inside [4, winArcDeg - 4] if won, else inside [winArcDeg + 4, 356]
    const targetDeg = res.won
      ? 4 + Math.random() * Math.max(4, winArcDeg - 8)
      : winArcDeg + 4 + Math.random() * Math.max(4, 356 - winArcDeg - 8);

    const spins = 4 * 360;
    const baseRound = Math.ceil(needleAngle / 360) * 360;
    const finalAngle = baseRound + spins + targetDeg;
    setNeedleAngle(finalAngle);

    window.setTimeout(() => {
      setIsSpinning(false);
      setSelectedSourceId(res.newItem ? res.newItem.id : null);
      if (res.won && res.newItem) {
        soundEngine.playWin();
        setResultBanner({
          won: true,
          message: `Апгрейд успешен! Получен «${res.newItem.title}»`,
          item: res.newItem,
        });
      } else {
        soundEngine.playLose();
        setResultBanner({
          won: false,
          message: 'Не повезло в этот раз — исходный персонаж сгорел.',
        });
      }
    }, 2900);
  };

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const winStroke = (chance / 100) * circumference;

  return (
    <section className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">
          Upgraded
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Выберите персонажа из инвентаря и более дорогую цель. Чем ближе цена, тем выше шанс успешной прокачки (до 80%).
        </p>
      </div>

      {/* Center Roulette Wheel + Controls */}
      <div className="bg-[#131924] border border-white/[0.08] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
        {/* Source Preview */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-400">Ваш предмет</div>
          {selectedSource ? (
            <div className="max-w-[240px]">
              <ItemCard
                title={selectedSource.title}
                image={selectedSource.image}
                rarity={selectedSource.rarity}
                price={selectedSource.price}
                compact
              />
            </div>
          ) : (
            <div className="h-44 rounded-xl border border-dashed border-white/15 bg-[#0B0F17] flex items-center justify-center p-4 text-center text-xs text-slate-500">
              Выберите предмет из вашего инвентаря ниже
            </div>
          )}
        </div>

        {/* Wheel */}
        <div className="flex flex-col items-center justify-center space-y-5">
          <div className="relative w-52 h-52 flex items-center justify-center">
            <svg
              viewBox="0 0 200 200"
              className="w-full h-full -rotate-90"
            >
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#1E293B"
                strokeWidth="16"
              />
              {chance > 0 && (
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="16"
                  strokeDasharray={`${winStroke} ${circumference}`}
                  strokeLinecap="butt"
                />
              )}
            </svg>

            {/* Rotating Needle */}
            <div
              className="absolute inset-0 flex items-start justify-center pointer-events-none"
              style={{
                transform: `rotate(${needleAngle}deg)`,
                transition: isSpinning
                  ? 'transform 2.8s cubic-bezier(0.1, 0.88, 0.14, 1)'
                  : 'none',
              }}
            >
              <div className="w-1 h-9 bg-amber-400 rounded-full mt-1 shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
            </div>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-mono-num text-3xl font-bold text-white">
                {chance.toFixed(1)}%
              </span>
              <span className="text-[11px] text-slate-400">шанс успеха</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!selectedSource || !selectedTarget || isSpinning}
            onClick={handleUpgrade}
            className="w-full max-w-xs inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
            <span>{isSpinning ? 'Прокачка...' : 'Прокачать предмет'}</span>
          </button>

          {resultBanner && (
            <div
              className={`w-full text-center px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium border ${
                resultBanner.won
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-red-500/15 border-red-500/40 text-red-300'
              }`}
            >
              {resultBanner.message}
            </div>
          )}
        </div>

        {/* Target Preview */}
        <div className="space-y-2 lg:flex lg:flex-col lg:items-end">
          <div className="w-full max-w-[240px] space-y-2">
            <div className="text-xs font-medium text-slate-400">
              Целевой персонаж
            </div>
            {selectedTarget ? (
              <ItemCard
                title={selectedTarget.title}
                image={selectedTarget.image}
                rarity={selectedTarget.rarity}
                price={selectedTarget.price}
                compact
              />
            ) : (
              <div className="h-44 rounded-xl border border-dashed border-white/15 bg-[#0B0F17] flex items-center justify-center p-4 text-center text-xs text-slate-500">
                Выберите желаемую цель справа внизу
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dual Selection Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inventory Source Picker */}
        <div className="bg-[#131924] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white">
              1. Ваш инвентарь ({inventory.length})
            </h2>
            {selectedSource && (
              <span
                className={`text-xs font-semibold ${
                  RARITY_STYLES[selectedSource.rarity].textClass
                }`}
              >
                Выбрано: {selectedSource.price.toLocaleString('ru-RU')} 🪙
              </span>
            )}
          </div>

          {inventory.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Инвентарь пуст. Откройте кейсы, чтобы получить персонажей для апгрейда.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {inventory.map((item) => (
                <ItemCard
                  key={item.id}
                  title={item.title}
                  image={item.image}
                  rarity={item.rarity}
                  price={item.price}
                  selected={item.id === selectedSourceId}
                  onClick={() => {
                    if (isSpinning) return;
                    soundEngine.playClick();
                    setSelectedSourceId(item.id);
                    setSelectedTargetId(null);
                  }}
                  compact
                />
              ))}
            </div>
          )}
        </div>

        {/* Target Picker */}
        <div className="bg-[#131924] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
              <span>2. Выберите цель</span>
              <ArrowUpRight className="w-4 h-4 text-amber-400" />
            </h2>
            <div className="flex items-center gap-1.5">
              {[null, 1.5, 2, 3, 5, 10].map((m) => (
                <button
                  key={String(m)}
                  type="button"
                  onClick={() => setMultFilter(m)}
                  className={`px-2.5 py-1 rounded text-xs font-mono-num font-semibold cursor-pointer ${
                    multFilter === m
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#1C2434] text-slate-300 hover:text-white'
                  }`}
                >
                  {m === null ? 'Все' : `${m}x`}
                </button>
              ))}
            </div>
          </div>

          {targetCandidates.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Нет целей по выбранному множителю. Выберите «Все» или другой предмет.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {targetCandidates.map((item: CaseItem) => (
                <ItemCard
                  key={item.id}
                  title={item.title}
                  image={item.image}
                  rarity={item.rarity}
                  price={item.price}
                  selected={item.id === selectedTargetId}
                  onClick={() => {
                    if (isSpinning) return;
                    soundEngine.playClick();
                    setSelectedTargetId(item.id);
                  }}
                  compact
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
