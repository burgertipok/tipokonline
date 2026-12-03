import React, { useEffect, useRef, useState } from 'react';
import { Flame, TrendingUp } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../audio/soundEngine';
import { triggerEffect } from './CelebrationEffects';

interface RushRoundRecord {
  id: number;
  crashPoint: number;
  target: number;
  won: boolean;
  payout: number;
}

export const RushView: React.FC = () => {
  const { profile, runRushSettle } = useGame();
  const [bet, setBet] = useState(100);
  const [targetMult, setTargetMult] = useState(2.0);
  const [isRunning, setIsRunning] = useState(false);
  const [liveMult, setLiveMult] = useState(1.0);
  const [rushState, setRushState] = useState<'idle' | 'running' | 'won' | 'crashed'>('idle');
  const [lastOutcomeMsg, setLastOutcomeMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<RushRoundRecord[]>([]);

  const animRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const winChance = Math.min(82, Math.max(3.5, Number(((0.95 / targetMult) * 100).toFixed(1))));
  const potentialPayout = Math.round(bet * targetMult);

  const handleLaunchRush = async () => {
    if (isRunning) return;
    setLastOutcomeMsg(null);

    const res = await runRushSettle(bet, targetMult);
    if (!res.ok) {
      soundEngine.playLose();
      setLastOutcomeMsg(res.error || 'Ошибка ставки');
      return;
    }

    soundEngine.playClick();
    triggerEffect('sparks', 0.8);
    setIsRunning(true);
    setRushState('running');
    setLiveMult(1.0);

    const stopAt = res.won ? targetMult : res.crashPoint;
    const durationMs = Math.min(3400, Math.max(900, Math.round(stopAt * 750)));
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const current = 1 + (stopAt - 1) * eased;
      setLiveMult(Number(current.toFixed(2)));

      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        setLiveMult(stopAt);
        setIsRunning(false);
        if (res.won) {
          setRushState('won');
          soundEngine.playWin();
          triggerEffect(targetMult >= 3 ? 'fireworks' : 'confetti', targetMult >= 5 ? 1.3 : 1);
          setLastOutcomeMsg(
            `Успех! Достигнут ${targetMult.toFixed(2)}x — выигрыш ${res.payout.toLocaleString('ru-RU')} 🪙`
          );
        } else {
          setRushState('crashed');
          soundEngine.playLose();
          setLastOutcomeMsg(
            `Краш на ${res.crashPoint.toFixed(2)}x до вашей цели ${targetMult.toFixed(2)}x`
          );
        }
        setHistory((prev) => [
          {
            id: Date.now(),
            crashPoint: res.crashPoint,
            target: targetMult,
            won: res.won,
            payout: res.payout,
          },
          ...prev.slice(0, 11),
        ]);
      }
    };

    animRef.current = requestAnimationFrame(step);
  };

  const progressRatio = Math.min(100, Math.max(0, ((liveMult - 1) / Math.max(0.2, targetMult - 1)) * 100));

  return (
    <section className="space-y-6">
      <div className="border-b border-blue-500/20 pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">
          Раш
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Быстрый режим на множитель. Выберите ставку и целевой коэффициент — если график дойдёт до цели, ставка умножается.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 neon-panel rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Ставка (монеты)</span>
                <span>
                  Доступно:{' '}
                  <strong className="font-mono-num text-white">
                    {profile.coins.toLocaleString('ru-RU')}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={10}
                  max={Math.max(10, profile.coins)}
                  step={10}
                  disabled={isRunning}
                  value={bet}
                  onChange={(e) => setBet(Math.max(0, Math.round(Number(e.target.value))))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050812] border border-blue-500/25 text-white font-mono-num font-bold text-base focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Min', fn: () => setBet(10) },
                  { label: '1/2', fn: () => setBet(Math.max(10, Math.floor(bet / 2))) },
                  { label: '2x', fn: () => setBet(Math.min(profile.coins || 10, bet * 2)) },
                  { label: 'Max', fn: () => setBet(Math.max(10, profile.coins)) },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    disabled={isRunning}
                    onClick={btn.fn}
                    className="py-1.5 rounded-md bg-[#0E1A33] hover:bg-[#16284D] text-xs font-mono-num font-semibold text-slate-300 cursor-pointer"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Целевой множитель</span>
                <span className="font-mono-num font-bold text-blue-300 text-sm">
                  {targetMult.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={1.2}
                max={20}
                step={0.1}
                disabled={isRunning}
                value={targetMult}
                onChange={(e) => setTargetMult(Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />
              <div className="grid grid-cols-5 gap-2">
                {[1.5, 2.0, 3.0, 5.0, 10.0].map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setTargetMult(m)}
                    className={`py-1.5 rounded-md text-xs font-mono-num font-semibold cursor-pointer ${
                      Math.abs(targetMult - m) < 0.05
                        ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white'
                        : 'bg-[#0E1A33] text-slate-300 hover:text-white'
                    }`}
                  >
                    {m}x
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-blue-500/15 grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-400">Шанс прохода</div>
                <div className="font-mono-num font-bold text-cyan-300 text-lg">
                  {winChance}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Выигрыш</div>
                <div className="font-mono-num font-bold text-amber-400 text-lg">
                  {potentialPayout.toLocaleString('ru-RU')} 🪙
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isRunning || bet < 10 || bet > profile.coins}
            onClick={handleLaunchRush}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-base transition-all cursor-pointer shadow-[0_0_24px_-6px_rgba(59,130,246,0.6)]"
          >
            <Flame className="w-5 h-5" />
            <span>{isRunning ? 'В полёте...' : 'Запустить Раш'}</span>
          </button>
        </div>

        <div className="lg:col-span-7 neon-panel-strong rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span>График коэффициента</span>
            </span>
            <span className="font-mono-num">
              Цель: {targetMult.toFixed(2)}x
            </span>
          </div>

          <div className="neon-subpanel rounded-xl py-12 px-6 flex flex-col items-center justify-center space-y-6">
            <div
              className={`font-mono-num text-6xl sm:text-7xl font-extrabold tracking-tight transition-colors ${
                rushState === 'won'
                  ? 'text-emerald-400'
                  : rushState === 'crashed'
                  ? 'text-red-500'
                  : 'text-white'
              }`}
            >
              {liveMult.toFixed(2)}x
            </div>

            <div className="w-full max-w-md space-y-2">
              <div className="w-full h-3.5 bg-[#0E1A33] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-colors ${
                    rushState === 'won'
                      ? 'bg-emerald-500'
                      : rushState === 'crashed'
                      ? 'bg-red-500'
                      : 'bg-gradient-to-r from-blue-500 to-cyan-400'
                  }`}
                  style={{ width: `${progressRatio}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono-num text-slate-500">
                <span>1.00x</span>
                <span>{targetMult.toFixed(2)}x</span>
              </div>
            </div>

            {lastOutcomeMsg && (
              <p
                className={`text-sm font-semibold text-center ${
                  rushState === 'won' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {lastOutcomeMsg}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs text-slate-400">Последние раунды</div>
            {history.length === 0 ? (
              <div className="text-xs text-slate-500">
                Сделайте первый запуск, чтобы увидеть историю коэффициентов.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {history.map((r) => (
                  <span
                    key={r.id}
                    className={`px-2.5 py-1 rounded text-xs font-mono-num font-bold border ${
                      r.won
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-red-500/15 border-red-500/30 text-red-300'
                    }`}
                  >
                    {r.crashPoint.toFixed(2)}x
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
