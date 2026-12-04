import {
  AchievementCategory,
  AchievementContext,
  AchievementDef,
  AvatarFrameDef,
  AvatarFrameId,
  PlayerStats,
} from '../types/game';

export const AVATAR_FRAMES: AvatarFrameDef[] = [
  {
    id: 'avatar-tier-1',
    tier: 1,
    name: 'Искра Неона',
    description: 'Выдаётся за выполнение 10 достижений',
    requiredAchievements: 10,
    ringClass: 'avatar-frame-tier-1',
    badgeTextClass: 'text-cyan-300',
  },
  {
    id: 'avatar-tier-2',
    tier: 2,
    name: 'Изумрудный Реактор',
    description: 'Выдаётся за выполнение 20 достижений',
    requiredAchievements: 20,
    ringClass: 'avatar-frame-tier-2',
    badgeTextClass: 'text-emerald-300',
  },
  {
    id: 'avatar-tier-3',
    tier: 3,
    name: 'Кибер-Плазма',
    description: 'Выдаётся за выполнение 30 достижений',
    requiredAchievements: 30,
    ringClass: 'avatar-frame-tier-3',
    badgeTextClass: 'text-fuchsia-300',
  },
  {
    id: 'avatar-tier-4',
    tier: 4,
    name: 'Корона Императора',
    description: 'Выдаётся за выполнение 40 достижений',
    requiredAchievements: 40,
    ringClass: 'avatar-frame-tier-4',
    badgeTextClass: 'text-amber-300',
  },
  {
    id: 'avatar-tier-5',
    tier: 5,
    name: 'TRUE TIP Абсолют',
    description: 'Максимальная радужная аура за все 50 достижений',
    requiredAchievements: 50,
    ringClass: 'avatar-frame-tier-5',
    badgeTextClass: 'rainbow-text font-extrabold',
  },
];

export const VALID_AVATAR_FRAME_IDS: AvatarFrameId[] = [
  'none',
  ...AVATAR_FRAMES.map((f) => f.id),
];

export function getUnlockedAvatarFrames(completedCount: number): AvatarFrameId[] {
  return AVATAR_FRAMES.filter((f) => completedCount >= f.requiredAchievements).map(
    (f) => f.id
  );
}

export function getAvatarFrameDef(
  frameId?: AvatarFrameId | string | null
): AvatarFrameDef | null {
  if (!frameId || frameId === 'none') return null;
  return AVATAR_FRAMES.find((f) => f.id === frameId) || null;
}

export function createEmptyStats(): PlayerStats {
  return {
    consecutiveRarity: null,
    consecutiveCount: 0,
    maxConsecutiveByRarity: {
      обычный: 0,
      необычный: 0,
      крутой: 0,
      лтн: 0,
      'хайлайт из яиц': 0,
      'TRUE TIP': 0,
    },
    rarityDropCounts: {
      обычный: 0,
      необычный: 0,
      крутой: 0,
      лтн: 0,
      'хайлайт из яиц': 0,
      'TRUE TIP': 0,
    },
    openedCaseIds: [],
    upgradesWon: 0,
    lowChanceUpgradeWon: false,
    trueTipUpgradeWon: false,
    rushWins: 0,
    maxRushMultHit: 0,
    contractsSigned: 0,
    maxContractSize: 0,
    itemsSold: 0,
    bonusesClaimed: 0,
  };
}

export const ACHIEVEMENT_CATEGORY_LABELS: Record<'all' | AchievementCategory, string> = {
  all: 'Все',
  streaks: 'Серии дропов',
  cases: 'Кейсы',
  drops: 'Редкости',
  wealth: 'Баланс',
  modes: 'Режимы',
  collection: 'Коллекция и профиль',
};

export const ACHIEVEMENTS: AchievementDef[] = [
  // 1-6: Серии подряд (Streaks)
  {
    id: 'streak-common-3',
    title: 'Белая полоса',
    description: 'Выбей 3 обычных предмета подряд',
    category: 'streaks',
    target: 3,
    getProgress: (c) => c.stats.maxConsecutiveByRarity['обычный'] || 0,
  },
  {
    id: 'streak-common-5',
    title: 'Обычный марафон',
    description: 'Выбей 5 обычных предметов подряд',
    category: 'streaks',
    target: 5,
    getProgress: (c) => c.stats.maxConsecutiveByRarity['обычный'] || 0,
  },
  {
    id: 'streak-uncommon-3',
    title: 'Зелёная серия',
    description: 'Выбей 3 необычных предмета подряд',
    category: 'streaks',
    target: 3,
    getProgress: (c) => c.stats.maxConsecutiveByRarity['необычный'] || 0,
  },
  {
    id: 'streak-cool-3',
    title: 'Тройной крутой',
    description: 'Выбей 3 крутых предмета подряд',
    category: 'streaks',
    target: 3,
    getProgress: (c) => c.stats.maxConsecutiveByRarity['крутой'] || 0,
  },
  {
    id: 'streak-ltn-2',
    title: 'Двойной ЛТН',
    description: 'Выбей 2 предмета редкости «лтн» подряд',
    category: 'streaks',
    target: 2,
    getProgress: (c) => c.stats.maxConsecutiveByRarity['лтн'] || 0,
  },
  {
    id: 'streak-highlight-2',
    title: 'Дубль из яиц',
    description: 'Выбей 2 «хайлайт из яиц» подряд',
    category: 'streaks',
    target: 2,
    getProgress: (c) => c.stats.maxConsecutiveByRarity['хайлайт из яиц'] || 0,
  },

  // 7-17: Кейсы (Cases opened & themes explored)
  {
    id: 'cases-1',
    title: 'Первое открытие',
    description: 'Открой 1 любой кейс',
    category: 'cases',
    target: 1,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-10',
    title: 'Разгон рулетки',
    description: 'Открой 10 кейсов',
    category: 'cases',
    target: 10,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-25',
    title: 'Опытный тип',
    description: 'Открой 25 кейсов',
    category: 'cases',
    target: 25,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-50',
    title: 'Кейс-маньяк',
    description: 'Открой 50 кейсов',
    category: 'cases',
    target: 50,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-100',
    title: 'Сотка на счётчике',
    description: 'Открой 100 кейсов',
    category: 'cases',
    target: 100,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-250',
    title: 'Ветеран ТИПОВ',
    description: 'Открой 250 кейсов',
    category: 'cases',
    target: 250,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-500',
    title: 'Полтысячи за спиной',
    description: 'Открой 500 кейсов',
    category: 'cases',
    target: 500,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'cases-1000',
    title: 'Тысячник',
    description: 'Открой 1000 кейсов',
    category: 'cases',
    target: 1000,
    getProgress: (c) => c.profile.casesOpened,
  },
  {
    id: 'explore-3',
    title: 'Турист',
    description: 'Открой 3 разных тематических кейса',
    category: 'cases',
    target: 3,
    getProgress: (c) => c.stats.openedCaseIds.length,
  },
  {
    id: 'explore-5',
    title: 'Исследователь витрин',
    description: 'Открой 5 разных тематических кейсов',
    category: 'cases',
    target: 5,
    getProgress: (c) => c.stats.openedCaseIds.length,
  },
  {
    id: 'explore-all',
    title: 'Полный обход',
    description: 'Открой все 8 разных кейсов хотя бы по 1 разу',
    category: 'cases',
    target: 8,
    getProgress: (c) => Math.min(c.totalCasesCount, c.stats.openedCaseIds.length),
  },

  // 18-26: Дропы по редкости (Rarity Drops)
  {
    id: 'drop-uncommon-1',
    title: 'Зелёный старт',
    description: 'Получи первый необычный предмет',
    category: 'drops',
    target: 1,
    getProgress: (c) => c.stats.rarityDropCounts['необычный'] || 0,
  },
  {
    id: 'drop-cool-1',
    title: 'Синий стиль',
    description: 'Получи первый крутой предмет',
    category: 'drops',
    target: 1,
    getProgress: (c) => c.stats.rarityDropCounts['крутой'] || 0,
  },
  {
    id: 'drop-ltn-1',
    title: 'Фиолетовый импульс',
    description: 'Получи первый предмет редкости «лтн»',
    category: 'drops',
    target: 1,
    getProgress: (c) => c.stats.rarityDropCounts['лтн'] || 0,
  },
  {
    id: 'drop-highlight-1',
    title: 'Красный хайлайт',
    description: 'Выбей первый «хайлайт из яиц»',
    category: 'drops',
    target: 1,
    getProgress: (c) => c.stats.rarityDropCounts['хайлайт из яиц'] || 0,
  },
  {
    id: 'drop-highlight-5',
    title: 'Охотник за хайлайтами',
    description: 'Получи 5 предметов «хайлайт из яиц»',
    category: 'drops',
    target: 5,
    getProgress: (c) => c.stats.rarityDropCounts['хайлайт из яиц'] || 0,
  },
  {
    id: 'drop-truetip-1',
    title: 'Радужное сияние',
    description: 'Получи первый легендарный «TRUE TIP»',
    category: 'drops',
    target: 1,
    getProgress: (c) => c.stats.rarityDropCounts['TRUE TIP'] || 0,
  },
  {
    id: 'drop-truetip-3',
    title: 'Тройной TRUE TIP',
    description: 'Получи 3 предмета «TRUE TIP»',
    category: 'drops',
    target: 3,
    getProgress: (c) => c.stats.rarityDropCounts['TRUE TIP'] || 0,
  },
  {
    id: 'drop-truetip-5',
    title: 'Повелитель радуги',
    description: 'Получи 5 предметов «TRUE TIP»',
    category: 'drops',
    target: 5,
    getProgress: (c) => c.stats.rarityDropCounts['TRUE TIP'] || 0,
  },
  {
    id: 'drop-total-100',
    title: 'Гора персонажей',
    description: 'Выбей или скрафти суммарно 100 предметов',
    category: 'drops',
    target: 100,
    getProgress: (c) =>
      Object.values(c.stats.rarityDropCounts).reduce((sum, n) => sum + n, 0),
  },

  // 27-34: Баланс и экономика (Wealth)
  {
    id: 'wealth-2500',
    title: 'Первые сбережения',
    description: 'Накопи 2 500 монет на балансе',
    category: 'wealth',
    target: 2500,
    getProgress: (c) => c.profile.maxCoins,
  },
  {
    id: 'wealth-15000',
    title: 'Солидный капитал',
    description: 'Достигни рекорда баланса в 15 000 монет',
    category: 'wealth',
    target: 15000,
    getProgress: (c) => c.profile.maxCoins,
  },
  {
    id: 'wealth-50000',
    title: 'Полтинник в кармане',
    description: 'Достигни рекорда баланса в 50 000 монет',
    category: 'wealth',
    target: 50000,
    getProgress: (c) => c.profile.maxCoins,
  },
  {
    id: 'wealth-150000',
    title: 'Мажор района',
    description: 'Достигни рекорда баланса в 150 000 монет',
    category: 'wealth',
    target: 150000,
    getProgress: (c) => c.profile.maxCoins,
  },
  {
    id: 'wealth-500000',
    title: 'Крипто-олигарх',
    description: 'Достигни рекорда баланса в 500 000 монет',
    category: 'wealth',
    target: 500000,
    getProgress: (c) => c.profile.maxCoins,
  },
  {
    id: 'wealth-1000000',
    title: 'Миллионер ТИПОВ',
    description: 'Достигни рекорда баланса в 1 000 000 монет',
    category: 'wealth',
    target: 1000000,
    getProgress: (c) => c.profile.maxCoins,
  },
  {
    id: 'economy-sell-25',
    title: 'Ловкий торговец',
    description: 'Продай 25 персонажей из дропов или инвентаря',
    category: 'wealth',
    target: 25,
    getProgress: (c) => c.stats.itemsSold,
  },
  {
    id: 'economy-bonus-3',
    title: 'Любитель халявы',
    description: 'Забери бонус +200 монет трижды',
    category: 'wealth',
    target: 3,
    getProgress: (c) => c.stats.bonusesClaimed,
  },

  // 35-45: Игровые режимы (Апгрейд, Раш, Контракт)
  {
    id: 'upgrade-1',
    title: 'Первый апгрейд',
    description: 'Успешно прокачай 1 предмет в Апгрейде',
    category: 'modes',
    target: 1,
    getProgress: (c) => c.stats.upgradesWon,
  },
  {
    id: 'upgrade-5',
    title: 'Мастер апгрейда',
    description: 'Выиграй 5 апгрейдов',
    category: 'modes',
    target: 5,
    getProgress: (c) => c.stats.upgradesWon,
  },
  {
    id: 'upgrade-15',
    title: 'Инженер вероятности',
    description: 'Выиграй 15 апгрейдов',
    category: 'modes',
    target: 15,
    getProgress: (c) => c.stats.upgradesWon,
  },
  {
    id: 'upgrade-30',
    title: 'Легенда колеса',
    description: 'Выиграй 30 апгрейдов',
    category: 'modes',
    target: 30,
    getProgress: (c) => c.stats.upgradesWon,
  },
  {
    id: 'upgrade-risky',
    title: 'Чистый риск',
    description: 'Выиграй апгрейд с шансом 20% или ниже',
    category: 'modes',
    target: 1,
    getProgress: (c) => (c.stats.lowChanceUpgradeWon ? 1 : 0),
  },
  {
    id: 'upgrade-truetip',
    title: 'Ковка легенды',
    description: 'Скрафти «TRUE TIP» через Апгрейд',
    category: 'modes',
    target: 1,
    getProgress: (c) => (c.stats.trueTipUpgradeWon ? 1 : 0),
  },
  {
    id: 'rush-1',
    title: 'Быстрый взлёт',
    description: 'Выиграй 1 раунд в режиме Раш',
    category: 'modes',
    target: 1,
    getProgress: (c) => c.stats.rushWins,
  },
  {
    id: 'rush-5',
    title: 'Железные нервы',
    description: 'Выиграй 5 раундов в режиме Раш',
    category: 'modes',
    target: 5,
    getProgress: (c) => c.stats.rushWins,
  },
  {
    id: 'rush-15',
    title: 'Пилот графиков',
    description: 'Выиграй 15 раундов в режиме Раш',
    category: 'modes',
    target: 15,
    getProgress: (c) => c.stats.rushWins,
  },
  {
    id: 'rush-mult-3',
    title: 'Тройной икс',
    description: 'Забери в Раше с множителем 3.00x или выше',
    category: 'modes',
    target: 1,
    getProgress: (c) => (c.stats.maxRushMultHit >= 3 ? 1 : 0),
  },
  {
    id: 'rush-mult-5',
    title: 'Космический Раш',
    description: 'Забери в Раше с множителем 5.00x или выше',
    category: 'modes',
    target: 1,
    getProgress: (c) => (c.stats.maxRushMultHit >= 5 ? 1 : 0),
  },

  // 46-50: Контракты, Профиль и Индекс (Collection & Profile)
  {
    id: 'contract-1',
    title: 'Первая подпись',
    description: 'Подпиши 1 контракт обмена',
    category: 'collection',
    target: 1,
    getProgress: (c) => c.stats.contractsSigned,
  },
  {
    id: 'contract-full',
    title: 'Максимум слотов',
    description: 'Подпиши контракт сразу из 10 предметов',
    category: 'collection',
    target: 1,
    getProgress: (c) => (c.stats.maxContractSize >= 10 ? 1 : 0),
  },
  {
    id: 'profile-avatar',
    title: 'Лицо игрока',
    description: 'Загрузи своё фото из галереи на аватар',
    category: 'collection',
    target: 1,
    getProgress: (c) => (c.profile.avatarDataUrl ? 1 : 0),
  },
  {
    id: 'collection-25',
    title: 'Собиратель типов',
    description: 'Открой 25 уникальных предметов в Индексе',
    category: 'collection',
    target: 25,
    getProgress: (c) => c.profile.collectedItemIds.length,
  },
  {
    id: 'collection-1cat',
    title: 'Мастер категории',
    description: 'Собери 100% любой категории в Индексе',
    category: 'collection',
    target: 1,
    getProgress: (c) => c.completedCategoriesCount,
  },
];

export function evaluateAchievements(ctx: AchievementContext): {
  unlockedIds: string[];
  progressMap: Record<string, number>;
} {
  const unlockedIds: string[] = [];
  const progressMap: Record<string, number> = {};

  for (const ach of ACHIEVEMENTS) {
    const raw = ach.getProgress(ctx);
    const clamped = Math.max(0, Math.min(ach.target, raw));
    progressMap[ach.id] = clamped;
    if (clamped >= ach.target) {
      unlockedIds.push(ach.id);
    }
  }

  return { unlockedIds, progressMap };
}
