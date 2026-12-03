import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, RotateCw } from 'lucide-react';
import { ALL_ITEMS, RARITY_STYLES } from '../data/cases';
import { CaseItem, OwnedItem } from '../types/game';
import { useGame } from '../context/GameContext';
import { ItemCard } from './ItemCard';
import { soundEngine } from '../audio/soundEngine';
import { triggerEffect, triggerRarityEffect } from './CelebrationEffects';

export const UpgradeView: React.FC = () => {
  const { inventory, runUpgrade } = useGame();
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [multFilter, setMultFilter] = useState<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [needleAngle, setNeedleAngle] = useState(0);
  // Lock source, target & chance during spin so real-time inventory deletion doesn't zero out the wheel
  const [lockedSpin, setLockedSpin] = useState<{
    source: OwnedItem;
    target: CaseItem;
    chance: number;
  } | null>(null);
  const [resultBanner, setResultBanner] = useState<{
    won: boolean;
    message: string;
    item?: OwnedItem;
  } | null>(null);

  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    };
  }, []);

  const selectedSource = useMemo(
    () => inventory.find((i) => i.id === selectedSourceId) || null,
    [inventory, selectedSourceId]
  );

  const displaySource = lockedSpin ? lockedSpin.source : selectedSource;

  const targetCandidates = useMemo(() => {
    const baseSource = displaySource;
    if (!baseSource) return ALL_ITEMS.slice(1);
    return ALL_ITEMS.filter((item) => {
      if (item.price <= baseSource.price) return false;
      if (multFilter !== null) {
        const ratio = item.price / baseSource.price;
        return ratio >= multFilter * 0.75 && ratio <= multFilter * 1.45;
      }
      return true;
    });
  }, [displaySource, multFilter]);

  const selectedTarget = useMemo(() => {
    if (lockedSpin) return lockedSpin.target;
    return targetCandidates.find((i) => i.id === selectedTargetId) || null;
  }, [lockedSpin, targetCandidates, selectedTargetId]);

  const liveChance = useMemo(() => {
    if (lockedSpin) return lockedSpin.chance;
    if (!selectedSource || !selectedTarget) return 0;
    return Math.min(
      80,
      Math.max(4, Number(((selectedSource.price / selectedTarget.price) * 90).toFixed(2)))
    );
  }, [lockedSpin, selectedSource, selectedTarget]);

  const handleUpgrade = async () => {
    if (!selectedSource || !selectedTarget || isSpinning) return;

    const currentChance = Math.min(
      80,
      Math.max(4, Number(((selectedSource.price / selectedTarget.price) * 90).toFixed(2)))
    );

    setResultBanner(null);
    setLockedSpin({
      source: selectedSource,
      target: selectedTarget,
      chance: currentChance,
    });
    setIsSpinning(true);
    soundEngine.playClick();

    const res = await runUpgrade(selectedSource, selectedTarget);
    if (!res.ok) {
      setIsSpinning(false);
      setLockedSpin(null);
      setResultBanner({ won: false, message: res.error || 'Ошибка апгрейда' });
      return;
    }

    const winArcDeg = (res.chance / 100) * 360;
    const targetDeg = res.won
      ? 4 + Math.random() * Math.max(4, winArcDeg - 8)
      : winArcDeg + 4 + Math.random() * Math.max(4, 356 - winArcDeg - 8);

    const spins = 5 * 360;
    const baseRound = Math.ceil(needleAngle / 360) * 360;
    const finalAngle = baseRound + spins + targetDeg;

    requestAnimationFrame(() => {
      setNeedleAngle(finalAngle);
    });

    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    let tickCount = 0;
    tickTimerRef.current = window.setInterval(() => {
      tickCount += 1;
      if (tickCount <= 22) {
        soundEngine.playTick();
      }
    }, 120);

    window.setTimeout(() => {
      if (tickTimerRef.current) {
        clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      setIsSpinning(false);
      setLockedSpin(null);
      setSelectedSourceId(res.newItem ? res.newItem.id : null);
      if (!res.newItem) {
        setSelectedTargetId(null);
      }

      if (res.won && res.newItem) {
        soundEngine.playWin();
        triggerRarityEffect(res.newItem.rarity);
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
    }, 2950);
  };

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const winStroke = (liveChance / 100) * circumference;

  return (
    <section className="space-y-6">
      <div className="border-b border-blue-500/20 pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">
          Апгрейд
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Выберите персонажа из инвентаря и более дорогую цель. Зелёная зона на колесе и полоске показывает ваш шанс успеха.
        </p>
      </div>

      {/* Center Roulette Wheel + Controls */}
      <div className="neon-panel-strong rounded-xl p-6 grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
        {/* Source Preview */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-400">Ваш предмет</div>
          {displaySource ? (
            <div className="max-w-[240px]">
              <ItemCard
                title={displaySource.title}
                image={displaySource.image}
                rarity={displaySource.rarity}
                price={displaySource.price}
                compact
              />
            </div>
          ) : (
            <div className="h-44 rounded-xl border border-dashed border-blue-400/25 bg-[#050812] flex items-center justify-center p-4 text-center text-xs text-slate-500">
              Выберите предмет из вашего инвентаря ниже
            </div>
          )}
        </div>

        {/* Wheel + Chance Strip */}
        <div className="flex flex-col items-center justify-center space-y-5">
          <div
            className={`relative w-52 h-52 flex items-center justify-center rounded-full transition-shadow duration-300 ${
              isSpinning
                ? 'shadow-[0_0_38px_-6px_rgba(34,197,94,0.45)]'
                : resultBanner?.won
                ? 'shadow-[0_0_40px_-4px_rgba(34,197,94,0.7)]'
                : ''
            }`}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#0F1C36"
                strokeWidth="18"
              />
              {liveChance > 0 && (
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="18"
                  strokeDasharray={`${winStroke} ${circumference}`}
                  strokeLinecap="butt"
                />
              )}
            </svg>

            <div
              className="absolute inset-0 flex items-start justify-center pointer-events-none"
              style={{
                transform: `rotate(${needleAngle}deg)`,
                transition: isSpinning
                  ? 'transform 2.85s cubic-bezier(0.08, 0.88, 0.14, 1)'
                  : 'none',
              }}
            >
              <div className="flex flex-col items-center mt-0.5">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,1)]" />
                <div className="w-1 h-8 bg-amber-400 rounded-b-full shadow-[0_0_10px_rgba(251,191,36,0.95)]" />
              </div>
            </div>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-mono-num text-3xl font-extrabold text-white">
                {liveChance.toFixed(1)}%
              </span>
              <span className="text-[11px] text-slate-400">шанс успеха</span>
            </div>
          </div>

          {/* Linear Chance Strip */}
          <div className="w-full max-w-xs space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Полоса шанса</span>
              <span className="font-mono-num font-bold text-emerald-400">
                {liveChance.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#050812] border border-blue-500/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${liveChance}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!selectedSource || !selectedTarget || isSpinning}
            onClick={handleUpgrade}
            className="w-full max-w-xs inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-all cursor-pointer whitespace-nowrap shadow-[0_0_20px_-6px_rgba(59,130,246,0.6)]"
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
              <div className="h-44 rounded-xl border border-dashed border-blue-400/25 bg-[#050812] flex items-center justify-center p-4 text-center text-xs text-slate-500">
                Выберите желаемую цель справа внизу
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dual Selection Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="neon-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white">
              1. Ваш инвентарь ({inventory.length})
            </h2>
            {displaySource && (
              <span
                className={`text-xs font-semibold ${
                  RARITY_STYLES[displaySource.rarity].textClass
                }`}
              >
                Выбрано: {displaySource.price.toLocaleString('ru-RU')} 🪙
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
                  selected={item.id === (lockedSpin?.source.id ?? selectedSourceId)}
                  onClick={() => {
                    if (isSpinning) return;
                    soundEngine.playClick();
                    triggerEffect('sparks', 0.6);
                    setResultBanner(null);
                    setSelectedSourceId(item.id);
                    setSelectedTargetId(null);
                  }}
                  compact
                />
              ))}
            </div>
          )}
        </div>

        <div className="neon-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
              <span>2. Выберите цель</span>
              <ArrowUpRight className="w-4 h-4 text-blue-400" />
            </h2>
            <div className="flex items-center gap-1.5">
              {[null, 1.5, 2, 3, 5, 10].map((m) => (
                <button
                  key={String(m)}
                  type="button"
                  disabled={isSpinning}
                  onClick={() => setMultFilter(m)}
                  className={`px-2.5 py-1 rounded text-xs font-mono-num font-semibold cursor-pointer ${
                    multFilter === m
                      ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white'
                      : 'bg-[#0E1A33] text-slate-300 hover:text-white'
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
                  selected={item.id === (lockedSpin?.target.id ?? selectedTargetId)}
                  onClick={() => {
                    if (isSpinning) return;
                    soundEngine.playClick();
                    setResultBanner(null);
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
