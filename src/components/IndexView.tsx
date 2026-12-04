import React, { useMemo, useState } from 'react';
import { Award, Check, Lock, Sparkles } from 'lucide-react';
import { CASES, RARITY_STYLES, TOTAL_UNIQUE_ITEMS } from '../data/cases';
import { NICKNAME_FRAMES } from '../data/frames';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../audio/soundEngine';
import { ItemCard } from './ItemCard';
import { NicknameBadge } from './NicknameBadge';
import { AvatarBadge } from './AvatarBadge';
import { CaseDefinition, NicknameFrameId } from '../types/game';

export const IndexView: React.FC = () => {
  const { profile, unlockedFrames, equipFrame } = useGame();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  const collectedSet = useMemo(
    () => new Set(profile.collectedItemIds),
    [profile.collectedItemIds]
  );

  const totalCollected = collectedSet.size;
  const totalPct = Math.round((totalCollected / TOTAL_UNIQUE_ITEMS) * 100);

  const categoryStats = useMemo(() => {
    return CASES.map((cat) => {
      const unlockedCount = cat.items.filter((i) => collectedSet.has(i.id)).length;
      const totalCount = cat.items.length;
      const pct = Math.round((unlockedCount / totalCount) * 100);
      const completed = unlockedCount === totalCount;
      const frame = NICKNAME_FRAMES.find((f) => f.requiredCaseId === cat.id) || null;
      return {
        category: cat,
        unlockedCount,
        totalCount,
        pct,
        completed,
        frame,
      };
    });
  }, [collectedSet]);

  const visibleCategories = useMemo(() => {
    if (selectedCategoryId === 'all') return categoryStats;
    return categoryStats.filter((s) => s.category.id === selectedCategoryId);
  }, [categoryStats, selectedCategoryId]);

  const handleEquip = (frameId: NicknameFrameId) => {
    soundEngine.playClick();
    equipFrame(frameId);
  };

  return (
    <section className="space-y-8">
      <div className="border-b border-blue-500/20 pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">
            Индекс коллекции
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Отслеживайте открытых персонажей по всем кейсам. За полную сборку любой категории выдаётся неоновая рамка для никнейма в профиле.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-300">
          <span>Ваш профиль:</span>
          <AvatarBadge
            nickname={profile.nickname}
            avatarDataUrl={profile.avatarDataUrl}
            avatarFrameId={profile.activeAvatarFrame}
            size="xs"
          />
          <NicknameBadge
            nickname={profile.nickname}
            frameId={profile.activeFrame}
            size="sm"
          />
        </div>
      </div>

      {/* Overall Progress & Frames Neon Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 neon-panel-strong rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-300">
                Общий прогресс индекса
              </span>
              <span className="font-mono-num text-sm font-bold text-white">
                {totalCollected} / {TOTAL_UNIQUE_ITEMS} ({totalPct}%)
              </span>
            </div>

            <div className="w-full h-3 bg-[#040712] border border-cyan-400/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${totalPct}%` }}
              />
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Засчитываются все уникальные персонажи из кейсов, апгрейдов и контрактов — даже если вы продали их позже.
            </p>
          </div>

          <div className="neon-subpanel rounded-lg p-4 grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] text-slate-400">Открыто предметов</div>
              <div className="font-mono-num text-xl font-extrabold text-cyan-300 mt-0.5">
                {totalCollected} из {TOTAL_UNIQUE_ITEMS}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Собрано категорий</div>
              <div className="font-mono-num text-xl font-extrabold text-amber-400 mt-0.5">
                {categoryStats.filter((c) => c.completed).length} / {CASES.length}
              </div>
            </div>
          </div>
        </div>

        {/* Nickname Frames Locker */}
        <div className="lg:col-span-7 neon-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-cyan-300" />
              <h2 className="font-display text-lg font-bold text-white">
                Рамки никнейма ({unlockedFrames.length} / {NICKNAME_FRAMES.length})
              </h2>
            </div>

            {profile.activeFrame !== 'none' && (
              <button
                type="button"
                onClick={() => handleEquip('none')}
                className="px-3 py-1 rounded-md bg-[#0E1A33] hover:bg-[#16284D] text-xs text-slate-300 cursor-pointer whitespace-nowrap"
              >
                Снять рамку
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {NICKNAME_FRAMES.map((frame) => {
              const isUnlocked = unlockedFrames.includes(frame.id);
              const isEquipped = profile.activeFrame === frame.id;

              return (
                <div
                  key={frame.id}
                  className={`neon-subpanel rounded-lg p-3.5 flex flex-col justify-between gap-3 transition-all ${
                    isEquipped ? 'ring-1 ring-cyan-400' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${
                        isUnlocked
                          ? frame.boxClass
                          : 'border border-slate-700 bg-slate-900/70 opacity-60'
                      }`}
                    >
                      {!isUnlocked && <Lock className="w-3 h-3 text-slate-400" />}
                      <span className={isUnlocked ? frame.textClass : 'text-slate-400'}>
                        {frame.name}
                      </span>
                    </span>

                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => handleEquip(isEquipped ? 'none' : frame.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          isEquipped
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        {isEquipped ? (
                          <span className="inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            Надета
                          </span>
                        ) : (
                          'Надеть'
                        )}
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">Закрыта</span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400">{frame.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="neon-panel rounded-xl p-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSelectedCategoryId('all');
          }}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
            selectedCategoryId === 'all'
              ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_16px_-4px_rgba(34,211,238,0.65)]'
              : 'bg-[#081022] text-slate-300 hover:text-white border border-blue-500/20'
          }`}
        >
          Все категории ({totalCollected}/{TOTAL_UNIQUE_ITEMS})
        </button>

        {categoryStats.map(({ category, unlockedCount, totalCount, completed }) => {
          const isActive = selectedCategoryId === category.id;
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedCategoryId(category.id);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-2 ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_16px_-4px_rgba(34,211,238,0.65)]'
                  : 'bg-[#081022] text-slate-300 hover:text-white border border-blue-500/20'
              }`}
            >
              <span>{category.name}</span>
              <span
                className={`font-mono-num text-xs ${
                  completed
                    ? 'text-emerald-300'
                    : isActive
                    ? 'text-blue-100'
                    : 'text-slate-400'
                }`}
              >
                {unlockedCount}/{totalCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category Sections */}
      <div className="space-y-6">
        {visibleCategories.map(
          ({ category, unlockedCount, totalCount, pct, completed, frame }) => (
            <CategoryIndexBlock
              key={category.id}
              category={category}
              unlockedCount={unlockedCount}
              totalCount={totalCount}
              pct={pct}
              completed={completed}
              frameName={frame?.name || null}
              frameBoxClass={frame?.boxClass || ''}
              frameTextClass={frame?.textClass || ''}
              collectedSet={collectedSet}
            />
          )
        )}
      </div>
    </section>
  );
};

interface CategoryIndexBlockProps {
  category: CaseDefinition;
  unlockedCount: number;
  totalCount: number;
  pct: number;
  completed: boolean;
  frameName: string | null;
  frameBoxClass: string;
  frameTextClass: string;
  collectedSet: Set<string>;
}

const CategoryIndexBlock: React.FC<CategoryIndexBlockProps> = ({
  category,
  unlockedCount,
  totalCount,
  pct,
  completed,
  frameName,
  frameBoxClass,
  frameTextClass,
  collectedSet,
}) => {
  return (
    <div className="neon-panel rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-blue-500/20 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-xl font-bold text-white">
              {category.name}
            </h3>
            <span className="text-xs text-slate-400">· {category.theme}</span>
          </div>
          {frameName && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Награда за 100%:</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                  completed
                    ? frameBoxClass
                    : 'border border-blue-500/20 bg-[#050812]'
                }`}
              >
                {completed ? (
                  <Sparkles className={`w-3 h-3 ${frameTextClass}`} />
                ) : (
                  <Lock className="w-3 h-3 text-slate-500" />
                )}
                <span className={completed ? frameTextClass : 'text-slate-300'}>
                  {frameName}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="w-full sm:w-56 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className={completed ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
              {completed ? 'Категория собрана!' : 'Прогресс'}
            </span>
            <span className="font-mono-num font-bold text-white">
              {unlockedCount} / {totalCount} ({pct}%)
            </span>
          </div>
          <div className="w-full h-2 bg-[#040712] border border-blue-500/25 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                completed
                  ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-400'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {category.items.map((item) => {
          const isUnlocked = collectedSet.has(item.id);
          const style = RARITY_STYLES[item.rarity];

          if (isUnlocked) {
            return (
              <ItemCard
                key={item.id}
                title={item.title}
                image={item.image}
                rarity={item.rarity}
                price={item.price}
                chance={item.chance}
                footer={
                  <div className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Открыт</span>
                  </div>
                }
              />
            );
          }

          return (
            <div
              key={item.id}
              className="rounded-xl border border-blue-500/20 bg-[#050812] overflow-hidden flex flex-col justify-between opacity-75"
            >
              <div className="relative aspect-[4/3] w-full bg-[#03050c] overflow-hidden">
                <img
                  src={item.image}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover grayscale brightness-[0.28] contrast-125"
                  loading="lazy"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35">
                  <div className="p-2 rounded-full bg-[#0A1328]/90 border border-blue-500/30 text-slate-300">
                    <Lock className="w-4 h-4" />
                  </div>
                </div>
              </div>

              <div className="p-3.5 flex flex-col gap-1.5 flex-1 justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium mb-1">
                    <span className={style.textClass}>{style.label}</span>
                    <span className="font-mono-num text-slate-500">{item.chance}%</span>
                  </div>
                  <h4 className="font-semibold text-sm text-slate-400 line-clamp-2">
                    {item.title}
                  </h4>
                </div>
                <div className="pt-1.5 border-t border-blue-500/10 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Не открыт</span>
                  <span className="font-mono-num">{item.price.toLocaleString('ru-RU')} 🪙</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
