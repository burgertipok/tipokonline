import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  Coins,
  Lock,
  PackageOpen,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORY_LABELS,
  AVATAR_FRAMES,
  getAvatarFrameDef,
} from '../data/achievements';
import { RARITY_STYLES, TOTAL_UNIQUE_ITEMS } from '../data/cases';
import { AchievementCategory, AvatarFrameId } from '../types/game';
import { AvatarBadge } from './AvatarBadge';
import { NicknameBadge } from './NicknameBadge';
import { compressAvatarFile } from '../utils/avatarImage';
import { soundEngine } from '../audio/soundEngine';

export const ProfileView: React.FC = () => {
  const {
    profile,
    inventory,
    unlockedAchievementIds,
    achievementProgress,
    unlockedAvatarFrames,
    updateNickname,
    updateAvatar,
    equipAvatarFrame,
  } = useGame();

  const [nicknameInput, setNicknameInput] = useState(profile.nickname);
  const [nickSaved, setNickSaved] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'done' | 'todo'>('all');
  const [catFilter, setCatFilter] = useState<'all' | AchievementCategory>('all');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const unlockedSet = useMemo(
    () => new Set(unlockedAchievementIds),
    [unlockedAchievementIds]
  );

  const totalInventoryVal = useMemo(
    () => inventory.reduce((sum, item) => sum + item.price, 0),
    [inventory]
  );

  const activeAvatarFrame = getAvatarFrameDef(profile.activeAvatarFrame);

  const filteredAchievements = useMemo(() => {
    return ACHIEVEMENTS.filter((ach) => {
      const done = unlockedSet.has(ach.id);
      if (statusFilter === 'done' && !done) return false;
      if (statusFilter === 'todo' && done) return false;
      if (catFilter !== 'all' && ach.category !== catFilter) return false;
      return true;
    });
  }, [unlockedSet, statusFilter, catFilter]);

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    if (nicknameInput.trim().length < 2) return;
    soundEngine.playClick();
    updateNickname(nicknameInput);
    setNickSaved(true);
    setTimeout(() => setNickSaved(false), 1800);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    try {
      const dataUrl = await compressAvatarFile(file);
      soundEngine.playWin();
      updateAvatar(dataUrl);
    } catch (err) {
      soundEngine.playLose();
      setAvatarError(err instanceof Error ? err.message : 'Не удалось загрузить фото');
    }
  };

  const handleEquipAvatarFrame = (frameId: AvatarFrameId) => {
    soundEngine.playClick();
    equipAvatarFrame(frameId);
  };

  const bestStyle = profile.bestItemRarity ? RARITY_STYLES[profile.bestItemRarity] : null;
  const achCount = unlockedAchievementIds.length;
  const nextMilestone = [10, 20, 30, 40, 50].find((m) => achCount < m) ?? 50;

  return (
    <section className="space-y-8">
      <div className="border-b border-blue-500/20 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">
            Профиль игрока
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Оффлайн-профиль с постоянным локальным сохранением: статистика, аватар из галереи, 50 достижений и 5 уровней рамок аватара.
          </p>
        </div>
        <div className="text-xs text-slate-400">
          Выполнено достижений:{' '}
          <strong className="font-mono-num text-cyan-300">
            {achCount} / {ACHIEVEMENTS.length}
          </strong>
        </div>
      </div>

      {/* Hero Profile Card + Avatar Upload + Nickname */}
      <div className="neon-panel-strong rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="flex flex-col items-center gap-3 shrink-0">
            <AvatarBadge
              nickname={profile.nickname}
              avatarDataUrl={profile.avatarDataUrl}
              avatarFrameId={profile.activeAvatarFrame}
              size="xl"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Фото из галереи</span>
              </button>
              {profile.avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    updateAvatar(null);
                  }}
                  title="Удалить фото"
                  aria-label="Удалить фото аватара"
                  className="p-1.5 rounded-lg bg-[#0E1A33] hover:bg-red-500/20 text-slate-300 hover:text-red-300 border border-blue-500/25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {avatarError && (
              <p className="text-[11px] text-red-400 text-center max-w-[180px]">
                {avatarError}
              </p>
            )}
          </div>

          <div className="flex-1 w-full space-y-4 text-center sm:text-left">
            <div className="space-y-1.5">
              <div className="text-xs text-slate-400">
                Никнейм и рамки профиля
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <NicknameBadge
                  nickname={profile.nickname}
                  frameId={profile.activeFrame}
                  size="md"
                />
                {activeAvatarFrame && (
                  <span className={`text-xs font-semibold ${activeAvatarFrame.badgeTextClass}`}>
                    · Уровень рамки {activeAvatarFrame.tier}: {activeAvatarFrame.name}
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveNickname} className="space-y-1.5 max-w-md mx-auto sm:mx-0">
              <label
                htmlFor="profile-nickname-input"
                className="block text-xs text-slate-400"
              >
                Изменить никнейм (2–24 символа)
              </label>
              <div className="flex gap-2">
                <input
                  id="profile-nickname-input"
                  type="text"
                  minLength={2}
                  maxLength={24}
                  required
                  value={nicknameInput}
                  onChange={(e) => setNicknameInput(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#050812] border border-blue-500/30 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  {nickSaved ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      Сохранено
                    </span>
                  ) : (
                    'Сохранить'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Secondary Snapshot */}
        <div className="lg:col-span-5 neon-subpanel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Лучший дроп за всё время</span>
            <span>Индекс: {profile.collectedItemIds.length}/{TOTAL_UNIQUE_ITEMS}</span>
          </div>
          {profile.bestItemTitle && bestStyle ? (
            <div className="flex items-baseline justify-between gap-3">
              <span className={`font-semibold text-sm truncate ${bestStyle.textClass}`}>
                {profile.bestItemTitle}
              </span>
              <span className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                {(profile.bestItemPrice ?? 0).toLocaleString('ru-RU')} 🪙
              </span>
            </div>
          ) : (
            <div className="text-xs text-slate-500">
              Откройте первый кейс, чтобы зафиксировать лучший дроп
            </div>
          )}
          <div className="pt-2 border-t border-blue-500/15 flex items-center justify-between text-xs text-slate-400">
            <span>Предметов в инвентаре: {inventory.length}</span>
            <span className="font-mono-num text-cyan-300 font-semibold">
              {totalInventoryVal.toLocaleString('ru-RU')} 🪙
            </span>
          </div>
        </div>
      </div>

      {/* 3 Primary Profile KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="neon-panel rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Открыто кейсов</span>
            <PackageOpen className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-white">
            {profile.casesOpened.toLocaleString('ru-RU')}
          </div>
          <p className="text-xs text-slate-400">
            Суммарно за всё время игры
          </p>
        </div>

        <div className="neon-panel rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Текущий баланс</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-amber-400">
            {profile.coins.toLocaleString('ru-RU')} 🪙
          </div>
          <p className="text-xs text-slate-400">
            Доступно прямо сейчас
          </p>
        </div>

        <div className="neon-panel rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Макс. сумма на балансе</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono-num text-3xl font-extrabold text-emerald-400">
            {profile.maxCoins.toLocaleString('ru-RU')} 🪙
          </div>
          <p className="text-xs text-slate-400">
            Исторический рекорд профиля
          </p>
        </div>
      </div>

      {/* Progressive Avatar Frames (every 10 achievements) */}
      <div className="neon-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-500/20 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-cyan-300" />
              <h2 className="font-display text-xl font-bold text-white">
                Рамки аватара за достижения ({unlockedAvatarFrames.length} / {AVATAR_FRAMES.length})
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              За каждые 10 выполненных достижений открывается более крутая неоновая рамка для вашего аватара. Следующая цель:{' '}
              <strong className="font-mono-num text-cyan-300">
                {Math.min(achCount, nextMilestone)} / {nextMilestone}
              </strong>
            </p>
          </div>

          {profile.activeAvatarFrame !== 'none' && (
            <button
              type="button"
              onClick={() => handleEquipAvatarFrame('none')}
              className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-[#0E1A33] hover:bg-[#16284D] text-xs font-medium text-slate-300 cursor-pointer whitespace-nowrap"
            >
              Снять рамку
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {AVATAR_FRAMES.map((frame) => {
            const isUnlocked = unlockedAvatarFrames.includes(frame.id);
            const isEquipped = profile.activeAvatarFrame === frame.id;
            const progress = Math.min(frame.requiredAchievements, achCount);

            return (
              <div
                key={frame.id}
                className={`neon-subpanel rounded-xl p-4 flex flex-col items-center text-center justify-between gap-3 transition-all ${
                  isEquipped ? 'ring-1 ring-cyan-400' : ''
                } ${!isUnlocked ? 'opacity-75' : ''}`}
              >
                <div className="text-[11px] font-semibold text-slate-400">
                  Уровень {frame.tier} · {frame.requiredAchievements} достижений
                </div>

                <AvatarBadge
                  nickname={profile.nickname}
                  avatarDataUrl={profile.avatarDataUrl}
                  avatarFrameId={frame.id}
                  size="lg"
                />

                <div className="space-y-1">
                  <div className={`text-sm font-bold ${frame.badgeTextClass}`}>
                    {frame.name}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {frame.description}
                  </p>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleEquipAvatarFrame(isEquipped ? 'none' : frame.id)
                    }
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      isEquipped
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white'
                    }`}
                  >
                    {isEquipped ? (
                      <span className="inline-flex items-center justify-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Надета
                      </span>
                    ) : (
                      'Надеть рамку'
                    )}
                  </button>
                ) : (
                  <div className="w-full py-1.5 px-3 rounded-lg bg-[#050812] border border-blue-500/20 text-[11px] font-mono-num text-slate-400 inline-flex items-center justify-center gap-1.5">
                    <Lock className="w-3 h-3 text-slate-500" />
                    <span>
                      {progress} / {frame.requiredAchievements}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 50 Achievements Section */}
      <div className="neon-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-blue-500/20 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">
                Достижения ({achCount} / {ACHIEVEMENTS.length})
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Выполняйте задания на серии дропов, количество кейсов, рекорд баланса и победы в режимах.
            </p>
          </div>

          <div className="neon-subpanel inline-flex items-center gap-1 p-1 rounded-lg self-start">
            {(
              [
                { id: 'all', label: `Все (${ACHIEVEMENTS.length})` },
                { id: 'done', label: `Открытые (${achCount})` },
                { id: 'todo', label: `В процессе (${ACHIEVEMENTS.length - achCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setStatusFilter(tab.id);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(ACHIEVEMENT_CATEGORY_LABELS) as ('all' | AchievementCategory)[]).map(
            (cat) => {
              const isActive = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCatFilter(cat);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_14px_-4px_rgba(34,211,238,0.6)]'
                      : 'bg-[#081022] text-slate-300 hover:text-white border border-blue-500/20'
                  }`}
                >
                  {ACHIEVEMENT_CATEGORY_LABELS[cat]}
                </button>
              );
            }
          )}
        </div>

        {/* Achievements Grid */}
        {filteredAchievements.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            Нет достижений по выбранному фильтру.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAchievements.map((ach, idx) => {
              const done = unlockedSet.has(ach.id);
              const rawProg = achievementProgress[ach.id] ?? 0;
              const prog = done ? ach.target : Math.min(ach.target, rawProg);
              const pct = Math.round((prog / ach.target) * 100);

              return (
                <div
                  key={ach.id}
                  className={`neon-subpanel rounded-xl p-4 flex flex-col justify-between gap-3 transition-all ${
                    done ? 'border-emerald-400/50 shadow-[0_0_18px_-6px_rgba(16,185,129,0.5)]' : ''
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400">
                        {ACHIEVEMENT_CATEGORY_LABELS[ach.category]} · #{idx + 1}
                      </span>
                      {done ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                          <Sparkles className="w-3 h-3" />
                          <span>Выполнено</span>
                        </span>
                      ) : (
                        <span className="font-mono-num text-slate-400">
                          {prog.toLocaleString('ru-RU')} / {ach.target.toLocaleString('ru-RU')}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-display text-base font-bold ${
                        done ? 'text-emerald-300' : 'text-white'
                      }`}
                    >
                      {ach.title}
                    </h3>

                    <p className="text-xs text-slate-400 leading-relaxed">
                      {ach.description}
                    </p>
                  </div>

                  <div className="w-full h-2 bg-[#040712] border border-blue-500/20 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        done
                          ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                          : 'bg-gradient-to-r from-blue-600 to-cyan-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
