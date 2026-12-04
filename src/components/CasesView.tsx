import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Coins, Play, Sparkles, Zap } from 'lucide-react';
import { CASES, RARITY_STYLES, pickWeightedFillerItem } from '../data/cases';
import { CaseDefinition, CaseItem, OwnedItem } from '../types/game';
import { useGame } from '../context/GameContext';
import { ItemCard } from './ItemCard';
import { soundEngine } from '../audio/soundEngine';
import { triggerEffect, triggerRarityEffect } from './CelebrationEffects';

const CARD_GAP = 12;
const REEL_LENGTH = 48;
const WINNER_INDEX = 38;

interface ReelState {
  id: number;
  items: CaseItem[];
  translateX: number;
  transitionDurationMs: number;
}

interface DropEntry {
  item: CaseItem;
  owned: OwnedItem;
}

function buildPreviewReels(caseDef: CaseDefinition, count: 1 | 3 | 5): ReelState[] {
  return Array.from({ length: count }, (_, reelIdx) => {
    const preview: CaseItem[] = [];
    for (let i = 0; i < 16; i++) {
      preview.push(caseDef.items[(i + reelIdx) % caseDef.items.length]);
    }
    return {
      id: reelIdx,
      items: preview,
      translateX: 0,
      transitionDurationMs: 0,
    };
  });
}

export const CasesView: React.FC = () => {
  const {
    profile,
    spendCoinsForCases,
    keepMultipleCaseDrops,
    sellInventoryItems,
  } = useGame();
  const [selectedCase, setSelectedCase] = useState<CaseDefinition | null>(null);
  const [openCount, setOpenCount] = useState<1 | 3 | 5>(1);
  const [fastMode, setFastMode] = useState(false);

  const [isSpinning, setIsSpinning] = useState(false);
  const [reels, setReels] = useState<ReelState[]>([]);
  const [pendingDrops, setPendingDrops] = useState<DropEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const cardWidth = openCount === 1 ? 176 : openCount === 3 ? 148 : 132;
  const cardStep = cardWidth + CARD_GAP;

  useEffect(() => {
    if (!selectedCase) return;
    setReels(buildPreviewReels(selectedCase, openCount));
    setPendingDrops([]);
    setErrorMsg(null);
    setStatusNotice(null);
  }, [selectedCase, openCount]);

  useEffect(() => {
    return () => {
      if (tickTimerRef.current) clearInterval(tickTimerRef.current);
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    };
  }, []);

  const sortedCaseItems = useMemo(() => {
    if (!selectedCase) return [];
    return [...selectedCase.items].sort((a, b) => b.chance - a.chance);
  }, [selectedCase]);

  const totalSpinCost = selectedCase ? selectedCase.price * openCount : 0;

  const pendingTotalPrice = useMemo(
    () => pendingDrops.reduce((sum, entry) => sum + entry.item.price, 0),
    [pendingDrops]
  );

  const handleOpenCases = () => {
    if (!selectedCase || isSpinning) return;
    setErrorMsg(null);
    setStatusNotice(null);
    setPendingDrops([]);

    const res = spendCoinsForCases(selectedCase, openCount);
    if (!res.ok || !res.winners || res.winners.length === 0) {
      setErrorMsg(res.error || 'Не удалось открыть кейс');
      soundEngine.playLose();
      return;
    }

    const winners = res.winners;
    const preparedReels: ReelState[] = winners.map((winner, reelIdx) => {
      const strip: CaseItem[] = [];
      for (let i = 0; i < REEL_LENGTH; i++) {
        if (i === WINNER_INDEX) {
          strip.push(winner);
        } else {
          strip.push(pickWeightedFillerItem(selectedCase));
        }
      }
      return {
        id: reelIdx,
        items: strip,
        translateX: 0,
        transitionDurationMs: 0,
      };
    });

    setReels(preparedReels);
    setIsSpinning(true);
    triggerEffect('sparks', openCount > 1 ? 1.3 : 1);

    const baseDuration = fastMode ? 1200 : 4100;
    const staggerMs = fastMode ? 60 : 160;
    const maxDuration = baseDuration + (winners.length - 1) * staggerMs;

    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    let tickCount = 0;
    const maxTicks = fastMode ? 14 : 36;
    tickTimerRef.current = window.setInterval(() => {
      tickCount += 1;
      if (tickCount <= maxTicks) {
        soundEngine.playTick();
        if (tickCount % 6 === 0) {
          triggerEffect('sparks', 0.55);
        }
      }
    }, fastMode ? 85 : 115);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const containerWidth = viewportRef.current?.clientWidth || 720;
        const centerOffset = containerWidth / 2 - cardWidth / 2;
        setReels((prev) =>
          prev.map((reel, idx) => {
            const randomJitter = Math.round((Math.random() - 0.5) * (cardWidth * 0.44));
            const finalX = -(WINNER_INDEX * cardStep - centerOffset + randomJitter);
            return {
              ...reel,
              translateX: finalX,
              transitionDurationMs: baseDuration + idx * staggerMs,
            };
          })
        );
      });
    });

    if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    finishTimerRef.current = window.setTimeout(() => {
      if (tickTimerRef.current) {
        clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }

      const bestWinner = winners.reduce((best, cur) =>
        RARITY_STYLES[cur.rarity].rank > RARITY_STYLES[best.rarity].rank ? cur : best
      );

      soundEngine.playDropSound(bestWinner.rarity);
      triggerRarityEffect(bestWinner.rarity);

      const savedOwned = keepMultipleCaseDrops(winners, 'case');
      setIsSpinning(false);
      setPendingDrops(
        winners.map((item, idx) => ({
          item,
          owned: savedOwned[idx],
        }))
      );
    }, maxDuration + 90);
  };

  const handleKeepAllDrops = () => {
    if (pendingDrops.length === 0) return;
    soundEngine.playClick();
    const count = pendingDrops.length;
    const singleTitle = pendingDrops[0].item.title;
    setPendingDrops([]);
    setStatusNotice(
      count === 1
        ? `«${singleTitle}» сохранён в инвентаре`
        : `Все ${count} предмета сохранены в инвентаре`
    );
  };

  const handleSellAllDrops = () => {
    if (pendingDrops.length === 0) return;
    soundEngine.playWin();
    const ids = pendingDrops.map((entry) => entry.owned.id);
    const totalPrice = pendingTotalPrice;
    setPendingDrops([]);
    sellInventoryItems(ids);
    setStatusNotice(`Продано за ${totalPrice.toLocaleString('ru-RU')} 🪙`);
  };

  const handleSellSingleDrop = (ownedId: string, price: number, title: string) => {
    soundEngine.playWin();
    sellInventoryItems([ownedId]);
    setPendingDrops((prev) => {
      const remaining = prev.filter((e) => e.owned.id !== ownedId);
      if (remaining.length === 0) {
        setStatusNotice(`«${title}» продан за ${price.toLocaleString('ru-RU')} 🪙`);
      }
      return remaining;
    });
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
              Нажмите на любой кейс, чтобы посмотреть содержимое, точные шансы выпадения и запустить рулетку на 1, 3 или 5 прокрутов за раз.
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
                className="group text-left neon-panel hover:border-cyan-400/70 hover:shadow-[0_0_30px_-6px_rgba(34,211,238,0.65)] rounded-xl overflow-hidden transition-all duration-200 cursor-pointer flex flex-col justify-between"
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

  const openCtaLabel =
    openCount === 1
      ? `Открыть кейс за ${totalSpinCost.toLocaleString('ru-RU')}`
      : `Открыть ${openCount} кейсов за ${totalSpinCost.toLocaleString('ru-RU')}`;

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
            Цена за 1 шт:{' '}
            <strong className="font-mono-num text-amber-400">
              {selectedCase.price.toLocaleString('ru-RU')} 🪙
            </strong>
          </span>
        </div>
      </div>

      {/* Roulette Stage */}
      <div className="neon-panel-strong rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {selectedCase.name}
            </h1>
            <p className="text-sm text-slate-400 mt-1">{selectedCase.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Multi-spin count selector: 1x / 3x / 5x */}
            <div className="neon-subpanel inline-flex items-center gap-1 p-1 rounded-lg">
              {([1, 3, 5] as const).map((cnt) => {
                const active = openCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    disabled={isSpinning}
                    onClick={() => {
                      soundEngine.playClick();
                      setOpenCount(cnt);
                    }}
                    className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-mono-num font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_14px_-4px_rgba(34,211,238,0.75)]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cnt}x
                  </button>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-300 cursor-pointer select-none whitespace-nowrap">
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
        </div>

        {/* Roulette Reel(s) Viewport */}
        <div
          ref={viewportRef}
          className={`relative w-full overflow-hidden rounded-xl neon-subpanel ${
            openCount === 1 ? 'py-5' : 'py-3 space-y-2.5'
          }`}
        >
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-cyan-400 z-20 pointer-events-none shadow-[0_0_14px_rgba(34,211,238,0.95)]" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-2 bg-cyan-400 z-20 rounded-b-sm pointer-events-none" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3.5 h-2 bg-cyan-400 z-20 rounded-t-sm pointer-events-none" />

          <div className="absolute inset-y-0 left-0 w-14 sm:w-20 bg-gradient-to-r from-[#050812] to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-14 sm:w-20 bg-gradient-to-l from-[#050812] to-transparent z-10 pointer-events-none" />

          {reels.map((reel) => (
            <div key={reel.id} className="overflow-hidden">
              <div
                className="flex items-stretch px-4"
                style={{
                  gap: `${CARD_GAP}px`,
                  transform: `translate3d(${reel.translateX}px, 0, 0)`,
                  transitionProperty:
                    reel.transitionDurationMs > 0 ? 'transform' : 'none',
                  transitionDuration: `${reel.transitionDurationMs}ms`,
                  transitionTimingFunction: 'cubic-bezier(0.08, 0.85, 0.14, 1)',
                }}
              >
                {reel.items.map((item, idx) => {
                  const st = RARITY_STYLES[item.rarity];
                  return (
                    <div
                      key={`${reel.id}-${item.id}-${idx}`}
                      style={{ width: `${cardWidth}px` }}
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
                          <div
                            className={`${
                              openCount === 1
                                ? 'aspect-[4/3]'
                                : openCount === 3
                                ? 'h-24'
                                : 'h-20'
                            } w-full bg-[#050812]`}
                          >
                            <img
                              src={item.image}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className={openCount === 5 ? 'px-2 py-1.5 space-y-0.5' : 'p-2.5 space-y-1'}>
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
          ))}
        </div>

        {/* Action & Drop Reveal */}
        {pendingDrops.length === 1 ? (
          <div className="neon-panel rounded-xl p-5 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-24 shrink-0">
                <ItemCard
                  title={pendingDrops[0].item.title}
                  image={pendingDrops[0].item.image}
                  rarity={pendingDrops[0].item.rarity}
                  price={pendingDrops[0].item.price}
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
                    RARITY_STYLES[pendingDrops[0].item.rarity].textClass
                  }`}
                >
                  {pendingDrops[0].item.title}
                </h3>
                <p className="text-sm text-slate-400">
                  Редкость:{' '}
                  <span className={RARITY_STYLES[pendingDrops[0].item.rarity].textClass}>
                    {pendingDrops[0].item.rarity}
                  </span>{' '}
                  · Стоимость:{' '}
                  <span className="font-mono-num text-amber-400 font-semibold">
                    {pendingDrops[0].item.price.toLocaleString('ru-RU')} 🪙
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
              <button
                type="button"
                onClick={handleSellAllDrops}
                className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Продать за {pendingDrops[0].item.price.toLocaleString('ru-RU')} 🪙
              </button>
              <button
                type="button"
                onClick={handleKeepAllDrops}
                className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-sm transition-all cursor-pointer whitespace-nowrap"
              >
                Оставить в инвентаре
              </button>
            </div>
          </div>
        ) : pendingDrops.length > 1 ? (
          <div className="neon-panel rounded-xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-blue-500/20 pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Выпало предметов: {pendingDrops.length} (уже в инвентаре)</span>
                </div>
                <div className="text-sm text-slate-300">
                  Общая стоимость дропа:{' '}
                  <strong className="font-mono-num text-amber-400 text-base">
                    {pendingTotalPrice.toLocaleString('ru-RU')} 🪙
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSellAllDrops}
                  className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Продать все ({pendingTotalPrice.toLocaleString('ru-RU')} 🪙)
                </button>
                <button
                  type="button"
                  onClick={handleKeepAllDrops}
                  className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  Оставить все
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {pendingDrops.map(({ item, owned }) => (
                <ItemCard
                  key={owned.id}
                  title={item.title}
                  image={item.image}
                  rarity={item.rarity}
                  price={item.price}
                  compact
                  footer={
                    <button
                      type="button"
                      onClick={() =>
                        handleSellSingleDrop(owned.id, item.price, item.title)
                      }
                      className="w-full py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Продать ({item.price.toLocaleString('ru-RU')} 🪙)
                    </button>
                  }
                />
              ))}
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
              disabled={isSpinning || profile.coins < totalSpinCost}
              onClick={handleOpenCases}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-sm sm:text-base transition-all cursor-pointer whitespace-nowrap shadow-[0_0_24px_-6px_rgba(59,130,246,0.6)]"
            >
              {isSpinning ? (
                <span>
                  {openCount === 1
                    ? 'Открываем кейс...'
                    : `Открываем ${openCount} кейсов...`}
                </span>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{openCtaLabel}</span>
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
