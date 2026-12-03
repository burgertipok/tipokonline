import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Coins, Play, Sparkles, Zap } from 'lucide-react';
import { CASES, RARITY_STYLES, pickWeightedFillerItem } from '../data/cases';
import { CaseDefinition, CaseItem, OwnedItem } from '../types/game';
import { useGame } from '../context/GameContext';
import { ItemCard } from './ItemCard';
import { soundEngine } from '../audio/soundEngine';

const CARD_WIDTH = 176;
const CARD_GAP = 12;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const REEL_LENGTH = 48;
const WINNER_INDEX = 38;

export const CasesView: React.FC = () => {
  const { profile, spendCoinsForCase, keepCaseDrop, sellInventoryItem } = useGame();
  const [selectedCase, setSelectedCase] = useState<CaseDefinition | null>(null);
  const [fastMode, setFastMode] = useState(false);

  const [isSpinning, setIsSpinning] = useState(false);
  const [reelItems, setReelItems] = useState<CaseItem[]>([]);
  const [translateX, setTranslateX] = useState(0);
  const [transitionDurationMs, setTransitionDurationMs] = useState(0);
  const [pendingDrop, setPendingDrop] = useState<{
    item: CaseItem;
    owned: OwnedItem | null;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedCase) return;
    const preview: CaseItem[] = [];
    for (let i = 0; i < 16; i++) {
      preview.push(selectedCase.items[i % selectedCase.items.length]);
    }
    setReelItems(preview);
    setTranslateX(0);
    setTransitionDurationMs(0);
    setPendingDrop(null);
    setErrorMsg(null);
    setStatusNotice(null);
  }, [selectedCase]);

  useEffect(() => {
    return () => {
      if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    };
  }, []);

  const sortedCaseItems = useMemo(() => {
    if (!selectedCase) return [];
    return [...selectedCase.items].sort((a, b) => b.chance - a.chance);
  }, [selectedCase]);

  const handleOpenCase = async () => {
    if (!selectedCase || isSpinning) return;
    setErrorMsg(null);
    setStatusNotice(null);
    setPendingDrop(null);

    const res = await spendCoinsForCase(selectedCase);
    if (!res.ok || !res.winner) {
      setErrorMsg(res.error || 'Не удалось открыть кейс');
      soundEngine.playLose();
      return;
    }

    const winner = res.winner;
    const strip: CaseItem[] = [];
    for (let i = 0; i < REEL_LENGTH; i++) {
      if (i === WINNER_INDEX) {
        strip.push(winner);
      } else {
        strip.push(pickWeightedFillerItem(selectedCase));
      }
    }

    setTransitionDurationMs(0);
    setTranslateX(0);
    setReelItems(strip);
    setIsSpinning(true);

    const duration = fastMode ? 1200 : 4200;

    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    let tickCount = 0;
    const maxTicks = fastMode ? 12 : 34;
    tickTimerRef.current = window.setInterval(() => {
      tickCount += 1;
      if (tickCount <= maxTicks) {
        soundEngine.playTick();
      }
    }, fastMode ? 85 : 115);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const containerWidth = viewportRef.current?.clientWidth || 720;
        const centerOffset = containerWidth / 2 - CARD_WIDTH / 2;
        const randomJitter = Math.round((Math.random() - 0.5) * (CARD_WIDTH * 0.48));
        const finalX = -(WINNER_INDEX * CARD_STEP - centerOffset + randomJitter);
        setTransitionDurationMs(duration);
        setTranslateX(finalX);
      });
    });

    window.setTimeout(async () => {
      if (tickTimerRef.current) {
        clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      soundEngine.playDropSound(winner.rarity);
      // Save drop into inventory immediately so nothing is ever lost
      const savedOwned = await keepCaseDrop(winner, 'case');
      setIsSpinning(false);
      setPendingDrop({ item: winner, owned: savedOwned });
    }, duration + 80);
  };

  const handleKeepDrop = () => {
    if (!pendingDrop) return;
    soundEngine.playClick();
    const title = pendingDrop.item.title;
    setPendingDrop(null);
    setStatusNotice(`«${title}» сохранён в инвентаре`);
  };

  const handleSellDrop = async () => {
    if (!pendingDrop) return;
    soundEngine.playWin();
    const { item, owned } = pendingDrop;
    setPendingDrop(null);
    if (owned) {
      await sellInventoryItem(owned.id);
    }
    setStatusNotice(`Продано за ${item.price.toLocaleString('ru-RU')} монет`);
  };

  if (!selectedCase) {
    return (
      <section className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-blue-500/20 pb-6">
          <div className="space-y-2 max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight text-balance">
              Тематические кейсы
            </h1>
            <p className="text-slate-400 text-sm sm:text-base">
              Нажмите на любой кейс, чтобы посмотреть содержимое, точные шансы выпадения и запустить рулетку. Чем дороже кейс — тем выше стоимость персонажей внутри.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
            <span className="text-white">обычный</span>
            <span className="text-slate-600">/</span>
            <span className="text-green-400">необычный</span>
            <span className="text-slate-600">/</span>
            <span className="text-blue-400">крутой</span>
            <span className="text-slate-600">/</span>
            <span className="text-purple-400">лтн</span>
            <span className="text-slate-600">/</span>
            <span className="text-red-500">хайлайт из яиц</span>
            <span className="text-slate-600">/</span>
            <span className="rainbow-text font-bold">TRUE TIP</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {CASES.map((c) => {
            const topDrop = c.items[c.items.length - 1];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedCase(c);
                }}
                className="group text-left bg-gradient-to-br from-[#0D172E] to-[#070C17] hover:from-[#12203F] hover:to-[#0A1224] border border-blue-500/20 hover:border-blue-400/60 rounded-xl overflow-hidden transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-[0_12px_30px_-15px_rgba(30,64,175,0.45)]"
              >
                <div className="relative aspect-[16/10] w-full bg-[#050811] overflow-hidden">
                  <img
                    src={c.coverImage}
                    alt={c.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1429] via-black/30 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-xs text-blue-200/80">{c.theme}</p>
                      <h2 className="font-display text-xl font-bold text-white">
                        {c.name}
                      </h2>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
                  <p className="text-xs sm:text-sm text-slate-400">
                    {c.subtitle}
                  </p>

                  <div className="pt-3 border-t border-blue-500/15 flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-400">
                      Макс. дроп:{' '}
                      <span className="font-mono-num text-slate-200 font-semibold">
                        {topDrop.price.toLocaleString('ru-RU')} 🪙
                      </span>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 group-hover:from-blue-500 group-hover:to-cyan-500 text-white font-mono-num font-bold text-sm transition-all whitespace-nowrap">
                      {c.price.toLocaleString('ru-RU')} 🪙
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          disabled={isSpinning}
          onClick={() => {
            soundEngine.playClick();
            setSelectedCase(null);
          }}
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-200 hover:text-white disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Назад ко всем кейсам</span>
        </button>

        <div className="flex items-center gap-4 text-sm text-slate-400">
          <span>Тематика: {selectedCase.theme}</span>
          <span aria-hidden="true">·</span>
          <span>
            Цена:{' '}
            <strong className="font-mono-num text-amber-400">
              {selectedCase.price.toLocaleString('ru-RU')} 🪙
            </strong>
          </span>
        </div>
      </div>

      {/* Roulette Stage */}
      <div className="bg-gradient-to-br from-[#0D172E] to-[#070C17] border border-blue-500/20 rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {selectedCase.name}
            </h1>
            <p className="text-sm text-slate-400 mt-1">{selectedCase.subtitle}</p>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={fastMode}
              onChange={(e) => setFastMode(e.target.checked)}
              disabled={isSpinning}
              className="accent-blue-500 w-4 h-4 cursor-pointer"
            />
            <Zap className="w-4 h-4 text-blue-400" />
            <span>Быстрое открытие</span>
          </label>
        </div>

        {/* Roulette Reel Viewport */}
        <div
          ref={viewportRef}
          className="relative w-full overflow-hidden rounded-xl bg-[#050812] border border-blue-500/20 py-5"
        >
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-blue-400 z-20 pointer-events-none shadow-[0_0_12px_rgba(96,165,250,0.95)]" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-2 bg-blue-400 z-20 rounded-b-sm pointer-events-none" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-2 bg-blue-400 z-20 rounded-t-sm pointer-events-none" />

          <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#050812] to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#050812] to-transparent z-10 pointer-events-none" />

          <div
            className="flex items-stretch px-4"
            style={{
              gap: `${CARD_GAP}px`,
              transform: `translate3d(${translateX}px, 0, 0)`,
              transitionProperty: transitionDurationMs > 0 ? 'transform' : 'none',
              transitionDuration: `${transitionDurationMs}ms`,
              transitionTimingFunction: 'cubic-bezier(0.08, 0.85, 0.14, 1)',
            }}
          >
            {reelItems.map((item, idx) => {
              const st = RARITY_STYLES[item.rarity];
              return (
                <div
                  key={`${item.id}-${idx}`}
                  style={{ width: `${CARD_WIDTH}px` }}
                  className="shrink-0"
                >
                  <div
                    className={`h-full rounded-xl overflow-hidden ${
                      st.isRainbow
                        ? 'rainbow-border-wrap'
                        : `border-2 ${st.borderClass}`
                    } bg-[#0B1325]`}
                  >
                    <div className="bg-[#0B1325] rounded-[10px] overflow-hidden h-full flex flex-col">
                      <div className="aspect-[4/3] w-full bg-[#050812]">
                        <img
                          src={item.image}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5 space-y-1">
                        <div className={`text-[10px] font-semibold ${st.textClass}`}>
                          {st.label}
                        </div>
                        <div
                          className={`text-xs font-semibold truncate ${st.textClass}`}
                        >
                          {item.title}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action & Drop Reveal */}
        {pendingDrop ? (
          <div className="bg-gradient-to-r from-[#0F1B38] to-[#0A1328] border border-blue-400/35 rounded-xl p-5 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-24 shrink-0">
                <ItemCard
                  title={pendingDrop.item.title}
                  image={pendingDrop.item.image}
                  rarity={pendingDrop.item.rarity}
                  price={pendingDrop.item.price}
                  compact
                />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Ваш дроп добавлен в инвентарь</span>
                </div>
                <h3
                  className={`font-display text-xl font-bold ${
                    RARITY_STYLES[pendingDrop.item.rarity].textClass
                  }`}
                >
                  {pendingDrop.item.title}
                </h3>
                <p className="text-sm text-slate-400">
                  Редкость:{' '}
                  <span className={RARITY_STYLES[pendingDrop.item.rarity].textClass}>
                    {pendingDrop.item.rarity}
                  </span>{' '}
                  · Стоимость:{' '}
                  <span className="font-mono-num text-amber-400 font-semibold">
                    {pendingDrop.item.price.toLocaleString('ru-RU')} 🪙
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
              <button
                type="button"
                onClick={handleSellDrop}
                className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Продать за {pendingDrop.item.price.toLocaleString('ru-RU')} 🪙
              </button>
              <button
                type="button"
                onClick={handleKeepDrop}
                className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-sm transition-all cursor-pointer whitespace-nowrap"
              >
                Оставить в инвентаре
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm">
              {errorMsg && <span className="text-red-400 font-medium">{errorMsg}</span>}
              {!errorMsg && statusNotice && (
                <span className="text-cyan-300 font-medium">{statusNotice}</span>
              )}
              {!errorMsg && !statusNotice && (
                <span className="text-slate-400">
                  Доступный баланс:{' '}
                  <strong className="font-mono-num text-white">
                    {profile.coins.toLocaleString('ru-RU')} 🪙
                  </strong>
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={isSpinning || profile.coins < selectedCase.price}
              onClick={handleOpenCase}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-sm sm:text-base transition-all cursor-pointer whitespace-nowrap shadow-[0_0_24px_-6px_rgba(59,130,246,0.6)]"
            >
              {isSpinning ? (
                <span>Открываем кейс...</span>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    Открыть кейс за {selectedCase.price.toLocaleString('ru-RU')}
                  </span>
                  <Coins className="w-4 h-4 text-amber-300" />
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Case Contents & Drop Chances */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-white">
            Содержимое кейса и шансы выпадения
          </h2>
          <span className="text-xs text-slate-400">
            Всего предметов: {selectedCase.items.length} · Сумма шансов: 100%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {sortedCaseItems.map((item) => (
            <ItemCard
              key={item.id}
              title={item.title}
              image={item.image}
              rarity={item.rarity}
              price={item.price}
              chance={item.chance}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
