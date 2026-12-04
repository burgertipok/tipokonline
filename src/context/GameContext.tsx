import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AchievementDef,
  AvatarFrameDef,
  AvatarFrameId,
  CaseDefinition,
  CaseItem,
  ItemSource,
  NicknameFrameDef,
  NicknameFrameId,
  OwnedItem,
  PlayerProfile,
  PlayerStats,
  Rarity,
} from '../types/game';
import { ALL_ITEMS, CASES, RARITY_STYLES, TOTAL_UNIQUE_ITEMS, rollCaseItem } from '../data/cases';
import { VALID_FRAME_IDS, getFrameDef, getUnlockedFrames } from '../data/frames';
import {
  ACHIEVEMENTS,
  VALID_AVATAR_FRAME_IDS,
  createEmptyStats,
  evaluateAchievements,
  getAvatarFrameDef,
  getUnlockedAvatarFrames,
} from '../data/achievements';
import { soundEngine } from '../audio/soundEngine';
import { triggerEffect } from '../components/CelebrationEffects';

const STORAGE_KEY = 'tipy_offline_save_v1';
const STARTING_COINS = 1500;
const BONUS_AMOUNT = 200;
const BONUS_COOLDOWN_MS = 60_000;

declare global {
  interface Window {
    giveCoins?: (amount: number) => string;
    setCoins?: (amount: number) => string;
  }
}

const VALID_ITEM_ID_SET = new Set(ALL_ITEMS.map((i) => i.id));
const VALID_CASE_ID_SET = new Set(CASES.map((c) => c.id));

interface BestDropInfo {
  title?: string;
  rarity?: Rarity;
  price?: number;
}

interface PersistedState {
  profile: PlayerProfile;
  inventory: OwnedItem[];
  stats: PlayerStats;
  unlockedAchievementIds: string[];
}

function sanitizeNickname(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (cleaned.length < 2) return 'Игрок';
  return cleaned;
}

function sanitizeFrameId(raw: unknown): NicknameFrameId {
  if (typeof raw === 'string' && VALID_FRAME_IDS.includes(raw as NicknameFrameId)) {
    return raw as NicknameFrameId;
  }
  return 'none';
}

function sanitizeAvatarFrameId(raw: unknown): AvatarFrameId {
  if (typeof raw === 'string' && VALID_AVATAR_FRAME_IDS.includes(raw as AvatarFrameId)) {
    return raw as AvatarFrameId;
  }
  return 'none';
}

function mergeCollectedIds(existing: string[], incomingIds: string[]): string[] {
  const set = new Set<string>();
  for (const id of existing) {
    if (typeof id === 'string' && VALID_ITEM_ID_SET.has(id)) {
      set.add(id);
    }
  }
  for (const id of incomingIds) {
    if (typeof id === 'string' && VALID_ITEM_ID_SET.has(id)) {
      set.add(id);
    }
  }
  return Array.from(set);
}

function makeDocId(prefix = 'itm'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

function pickBetterDrop(
  current: BestDropInfo,
  candidate: { title: string; rarity: Rarity; price: number }
): BestDropInfo {
  const curPrice = current.price ?? 0;
  const curRank = current.rarity ? RARITY_STYLES[current.rarity].rank : -1;
  const candRank = RARITY_STYLES[candidate.rarity].rank;

  if (
    !current.title ||
    candidate.price > curPrice ||
    (candidate.price === curPrice && candRank > curRank)
  ) {
    return {
      title: candidate.title.slice(0, 80),
      rarity: candidate.rarity,
      price: candidate.price,
    };
  }
  return current;
}

function recordDropInStats(prev: PlayerStats, rarity: Rarity): PlayerStats {
  const isSameStreak = prev.consecutiveRarity === rarity;
  const nextStreakCount = isSameStreak ? prev.consecutiveCount + 1 : 1;
  const prevMaxForRarity = prev.maxConsecutiveByRarity[rarity] || 0;

  return {
    ...prev,
    consecutiveRarity: rarity,
    consecutiveCount: nextStreakCount,
    maxConsecutiveByRarity: {
      ...prev.maxConsecutiveByRarity,
      [rarity]: Math.max(prevMaxForRarity, nextStreakCount),
    },
    rarityDropCounts: {
      ...prev.rarityDropCounts,
      [rarity]: (prev.rarityDropCounts[rarity] || 0) + 1,
    },
  };
}

function createDefaultState(): PersistedState {
  return {
    profile: {
      nickname: 'Игрок',
      hasCreatedProfile: false,
      avatarDataUrl: null,
      coins: STARTING_COINS,
      maxCoins: STARTING_COINS,
      casesOpened: 0,
      lastBonusAt: 0,
      collectedItemIds: [],
      activeFrame: 'none',
      activeAvatarFrame: 'none',
    },
    inventory: [],
    stats: createEmptyStats(),
    unlockedAchievementIds: [],
  };
}

function loadSavedState(): PersistedState {
  const defaults = createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const p = parsed.profile;
    const rawCoins = Math.max(0, Math.round(Number(p?.coins ?? STARTING_COINS)));
    const rawMaxCoins = Math.max(
      rawCoins,
      Math.round(Number(p?.maxCoins ?? rawCoins))
    );

    const inventory: OwnedItem[] = Array.isArray(parsed.inventory)
      ? parsed.inventory.filter(
          (i): i is OwnedItem =>
            Boolean(i && typeof i.id === 'string' && typeof i.itemId === 'string')
        )
      : [];

    const collectedItemIds = mergeCollectedIds(
      Array.isArray(p?.collectedItemIds) ? p.collectedItemIds : [],
      inventory.map((i) => i.itemId)
    );

    const emptyStats = createEmptyStats();
    const s = parsed.stats;
    const stats: PlayerStats = {
      ...emptyStats,
      ...(s || {}),
      maxConsecutiveByRarity: {
        ...emptyStats.maxConsecutiveByRarity,
        ...(s?.maxConsecutiveByRarity || {}),
      },
      rarityDropCounts: {
        ...emptyStats.rarityDropCounts,
        ...(s?.rarityDropCounts || {}),
      },
      openedCaseIds: Array.isArray(s?.openedCaseIds)
        ? s.openedCaseIds.filter((id) => VALID_CASE_ID_SET.has(id))
        : [],
    };

    const profile: PlayerProfile = {
      nickname:
        typeof p?.nickname === 'string' && p.nickname.trim().length >= 2
          ? p.nickname.trim().slice(0, 24)
          : 'Игрок',
      hasCreatedProfile: Boolean(p?.hasCreatedProfile),
      avatarDataUrl: typeof p?.avatarDataUrl === 'string' ? p.avatarDataUrl : null,
      coins: rawCoins,
      maxCoins: rawMaxCoins,
      casesOpened: Math.max(0, Math.round(Number(p?.casesOpened ?? 0))),
      lastBonusAt: Number(p?.lastBonusAt ?? 0),
      bestItemTitle: p?.bestItemTitle ? String(p.bestItemTitle) : undefined,
      bestItemRarity: p?.bestItemRarity,
      bestItemPrice:
        p?.bestItemPrice !== undefined ? Number(p.bestItemPrice) : undefined,
      collectedItemIds,
      activeFrame: sanitizeFrameId(p?.activeFrame),
      activeAvatarFrame: sanitizeAvatarFrameId(p?.activeAvatarFrame),
    };

    const unlockedAchievementIds = Array.isArray(parsed.unlockedAchievementIds)
      ? parsed.unlockedAchievementIds.filter((id) => typeof id === 'string')
      : [];

    return {
      profile,
      inventory,
      stats,
      unlockedAchievementIds,
    };
  } catch {
    return defaults;
  }
}

function saveStateToStorage(state: PersistedState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Не удалось сохранить прогресс в localStorage:', err);
  }
}

interface GameContextValue {
  profile: PlayerProfile;
  inventory: OwnedItem[];
  stats: PlayerStats;
  unlockedFrames: NicknameFrameId[];
  unlockedAvatarFrames: AvatarFrameId[];
  unlockedAchievementIds: string[];
  achievementProgress: Record<string, number>;
  recentFrameUnlock: NicknameFrameDef | null;
  dismissFrameUnlock: () => void;
  recentAvatarFrameUnlock: AvatarFrameDef | null;
  dismissAvatarFrameUnlock: () => void;
  recentAchievementUnlock: { items: AchievementDef[] } | null;
  dismissAchievementUnlock: () => void;
  completeOnboarding: (nickname: string, avatarDataUrl?: string | null) => void;
  updateNickname: (nickname: string) => void;
  updateAvatar: (avatarDataUrl: string | null) => void;
  equipFrame: (frameId: NicknameFrameId) => void;
  equipAvatarFrame: (frameId: AvatarFrameId) => void;
  claimBonus: () => { ok: boolean; waitSeconds?: number };
  spendCoinsForCase: (
    caseDef: CaseDefinition
  ) => { ok: boolean; winner?: CaseItem; error?: string };
  spendCoinsForCases: (
    caseDef: CaseDefinition,
    count: number
  ) => { ok: boolean; winners?: CaseItem[]; error?: string };
  keepCaseDrop: (item: CaseItem, source?: ItemSource) => OwnedItem;
  keepMultipleCaseDrops: (items: CaseItem[], source?: ItemSource) => OwnedItem[];
  sellInventoryItem: (ownedId: string) => void;
  sellInventoryItems: (ownedIds: string[]) => number;
  sellAllInventory: () => number;
  runUpgrade: (
    sourceItem: OwnedItem,
    targetItem: CaseItem
  ) => {
    ok: boolean;
    won: boolean;
    chance: number;
    newItem?: OwnedItem;
    error?: string;
  };
  runRushSettle: (
    betAmount: number,
    targetMultiplier: number
  ) => {
    ok: boolean;
    won: boolean;
    crashPoint: number;
    payout: number;
    error?: string;
  };
  runContract: (selectedItems: OwnedItem[]) => {
    ok: boolean;
    crafted?: OwnedItem;
    error?: string;
  };
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadSavedState());
  const [recentFrameUnlock, setRecentFrameUnlock] = useState<NicknameFrameDef | null>(null);
  const [recentAvatarFrameUnlock, setRecentAvatarFrameUnlock] =
    useState<AvatarFrameDef | null>(null);
  const [recentAchievementUnlock, setRecentAchievementUnlock] = useState<{
    items: AchievementDef[];
  } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const collectedSet = useMemo(
    () => new Set(state.profile.collectedItemIds),
    [state.profile.collectedItemIds]
  );

  const completedCategoriesCount = useMemo(
    () =>
      CASES.filter((cat) => cat.items.every((item) => collectedSet.has(item.id))).length,
    [collectedSet]
  );

  const achievementEval = useMemo(
    () =>
      evaluateAchievements({
        profile: state.profile,
        stats: state.stats,
        completedCategoriesCount,
        totalCasesCount: CASES.length,
        totalUniqueItems: TOTAL_UNIQUE_ITEMS,
      }),
    [state.profile, state.stats, completedCategoriesCount]
  );

  const unlockedFrames = useMemo(
    () => getUnlockedFrames(state.profile.collectedItemIds),
    [state.profile.collectedItemIds]
  );

  const unlockedAvatarFrames = useMemo(
    () => getUnlockedAvatarFrames(achievementEval.unlockedIds.length),
    [achievementEval.unlockedIds.length]
  );

  // Sync unlocked achievements & avatar frame tier upgrades automatically
  useEffect(() => {
    const prevSet = new Set(state.unlockedAchievementIds);
    const newlyUnlockedIds = achievementEval.unlockedIds.filter((id) => !prevSet.has(id));

    if (newlyUnlockedIds.length === 0) return;

    const prevAvatarFrames = new Set(getUnlockedAvatarFrames(prevSet.size));
    const nextAvatarFrames = getUnlockedAvatarFrames(achievementEval.unlockedIds.length);
    const newlyUnlockedAvatarFrames = nextAvatarFrames.filter(
      (f) => !prevAvatarFrames.has(f)
    );

    const unlockedDefs = newlyUnlockedIds
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a): a is AchievementDef => Boolean(a));

    setState((prev) => {
      const mergedAchievements = Array.from(
        new Set([...prev.unlockedAchievementIds, ...newlyUnlockedIds])
      );
      const nextBestAvatarFrame =
        newlyUnlockedAvatarFrames.length > 0
          ? newlyUnlockedAvatarFrames[newlyUnlockedAvatarFrames.length - 1]
          : prev.profile.activeAvatarFrame;

      const updated: PersistedState = {
        ...prev,
        unlockedAchievementIds: mergedAchievements,
        profile: {
          ...prev.profile,
          activeAvatarFrame: nextBestAvatarFrame,
        },
      };
      saveStateToStorage(updated);
      return updated;
    });

    if (unlockedDefs.length > 0) {
      setRecentAchievementUnlock({ items: unlockedDefs });
      window.setTimeout(() => {
        soundEngine.playWin();
        triggerEffect('confetti', 1.1);
      }, 150);
    }

    if (newlyUnlockedAvatarFrames.length > 0) {
      const topFrameId = newlyUnlockedAvatarFrames[newlyUnlockedAvatarFrames.length - 1];
      const def = getAvatarFrameDef(topFrameId);
      if (def) {
        setRecentAvatarFrameUnlock(def);
        window.setTimeout(() => {
          triggerEffect('fireworks', 1.4);
        }, 350);
      }
    }
  }, [achievementEval.unlockedIds, state.unlockedAchievementIds]);

  // Persist every change reliably to localStorage
  useEffect(() => {
    saveStateToStorage(state);
  }, [state]);

  const checkCategoryFrameUnlock = useCallback(
    (
      prevCollected: string[],
      nextCollected: string[],
      currentActiveFrame: NicknameFrameId
    ): NicknameFrameId => {
      const prevFrames = new Set(getUnlockedFrames(prevCollected));
      const nextFrames = getUnlockedFrames(nextCollected);
      const newlyUnlocked = nextFrames.filter((f) => !prevFrames.has(f));

      if (newlyUnlocked.length > 0) {
        const chosenId = newlyUnlocked[newlyUnlocked.length - 1];
        const def = getFrameDef(chosenId);
        if (def) {
          setRecentFrameUnlock(def);
          window.setTimeout(() => {
            triggerEffect('fireworks', 1.4);
            soundEngine.playWin();
          }, 350);
        }
        if (currentActiveFrame === 'none' || chosenId === 'frame-true-rainbow') {
          return chosenId;
        }
      }
      return currentActiveFrame;
    },
    []
  );

  const completeOnboarding = useCallback(
    (rawNickname: string, avatarDataUrl?: string | null) => {
      const safe = sanitizeNickname(rawNickname);
      setState((prev) => {
        const next: PersistedState = {
          ...prev,
          profile: {
            ...prev.profile,
            nickname: safe,
            hasCreatedProfile: true,
            avatarDataUrl:
              avatarDataUrl !== undefined ? avatarDataUrl : prev.profile.avatarDataUrl,
          },
        };
        saveStateToStorage(next);
        return next;
      });
    },
    []
  );

  const updateNickname = useCallback((rawNickname: string) => {
    const safe = sanitizeNickname(rawNickname);
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        nickname: safe,
        hasCreatedProfile: true,
      },
    }));
  }, []);

  const updateAvatar = useCallback((avatarDataUrl: string | null) => {
    setState((prev) => {
      const next: PersistedState = {
        ...prev,
        profile: {
          ...prev.profile,
          avatarDataUrl,
        },
      };
      saveStateToStorage(next);
      return next;
    });
  }, []);

  const equipFrame = useCallback(
    (frameId: NicknameFrameId) => {
      if (frameId !== 'none' && !unlockedFrames.includes(frameId)) return;
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          activeFrame: frameId,
        },
      }));
    },
    [unlockedFrames]
  );

  const equipAvatarFrame = useCallback(
    (frameId: AvatarFrameId) => {
      if (frameId !== 'none' && !unlockedAvatarFrames.includes(frameId)) return;
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          activeAvatarFrame: frameId,
        },
      }));
    },
    [unlockedAvatarFrames]
  );

  const claimBonus = useCallback((): { ok: boolean; waitSeconds?: number } => {
    const now = Date.now();
    const cur = stateRef.current.profile;
    const diff = now - (cur.lastBonusAt || 0);
    if (diff < BONUS_COOLDOWN_MS) {
      return { ok: false, waitSeconds: Math.ceil((BONUS_COOLDOWN_MS - diff) / 1000) };
    }

    setState((prev) => {
      const nextCoins = prev.profile.coins + BONUS_AMOUNT;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          coins: nextCoins,
          maxCoins: Math.max(prev.profile.maxCoins, nextCoins),
          lastBonusAt: now,
        },
        stats: {
          ...prev.stats,
          bonusesClaimed: prev.stats.bonusesClaimed + 1,
        },
      };
    });
    return { ok: true };
  }, []);

  const spendCoinsForCases = useCallback(
    (
      caseDef: CaseDefinition,
      count: number
    ): { ok: boolean; winners?: CaseItem[]; error?: string } => {
      const safeCount = Math.max(1, Math.min(10, Math.round(count)));
      const totalCost = caseDef.price * safeCount;
      const cur = stateRef.current;
      if (cur.profile.coins < totalCost) {
        return {
          ok: false,
          error:
            safeCount > 1
              ? `Недостаточно монет для открытия ${safeCount} кейсов (нужно ${totalCost.toLocaleString('ru-RU')} 🪙)`
              : 'Недостаточно монет для открытия этого кейса',
        };
      }

      const winners = Array.from({ length: safeCount }, () => rollCaseItem(caseDef));
      setState((prev) => {
        const nextCoins = Math.max(0, prev.profile.coins - totalCost);
        const openedSet = new Set(prev.stats.openedCaseIds);
        openedSet.add(caseDef.id);
        return {
          ...prev,
          profile: {
            ...prev.profile,
            coins: nextCoins,
            casesOpened: prev.profile.casesOpened + safeCount,
          },
          stats: {
            ...prev.stats,
            openedCaseIds: Array.from(openedSet),
          },
        };
      });

      return { ok: true, winners };
    },
    []
  );

  const spendCoinsForCase = useCallback(
    (caseDef: CaseDefinition): { ok: boolean; winner?: CaseItem; error?: string } => {
      const res = spendCoinsForCases(caseDef, 1);
      return {
        ok: res.ok,
        winner: res.winners?.[0],
        error: res.error,
      };
    },
    [spendCoinsForCases]
  );

  const keepMultipleCaseDrops = useCallback(
    (items: CaseItem[], source: ItemSource = 'case'): OwnedItem[] => {
      if (items.length === 0) return [];
      const now = Date.now();
      const created: OwnedItem[] = items.map((item, idx) => ({
        id: makeDocId(`itm${idx}`),
        itemId: item.id,
        title: item.title,
        image: item.image,
        rarity: item.rarity,
        price: item.price,
        source,
        createdAtMs: now + idx,
      }));

      setState((prev) => {
        let nextBest: BestDropInfo = {
          title: prev.profile.bestItemTitle,
          rarity: prev.profile.bestItemRarity,
          price: prev.profile.bestItemPrice,
        };
        let nextStats = prev.stats;
        for (const item of items) {
          nextBest = pickBetterDrop(nextBest, item);
          nextStats = recordDropInStats(nextStats, item.rarity);
        }

        const nextCollected = mergeCollectedIds(
          prev.profile.collectedItemIds,
          items.map((i) => i.id)
        );
        const nextFrame = checkCategoryFrameUnlock(
          prev.profile.collectedItemIds,
          nextCollected,
          prev.profile.activeFrame
        );

        return {
          ...prev,
          inventory: [...created.slice().reverse(), ...prev.inventory],
          profile: {
            ...prev.profile,
            bestItemTitle: nextBest.title,
            bestItemRarity: nextBest.rarity,
            bestItemPrice: nextBest.price,
            collectedItemIds: nextCollected,
            activeFrame: nextFrame,
          },
          stats: nextStats,
        };
      });

      return created;
    },
    [checkCategoryFrameUnlock]
  );

  const keepCaseDrop = useCallback(
    (item: CaseItem, source: ItemSource = 'case'): OwnedItem => {
      return keepMultipleCaseDrops([item], source)[0];
    },
    [keepMultipleCaseDrops]
  );

  const sellInventoryItems = useCallback((ownedIds: string[]): number => {
    if (ownedIds.length === 0) return 0;
    const idSet = new Set(ownedIds);
    let earned = 0;

    setState((prev) => {
      const toSell = prev.inventory.filter((i) => idSet.has(i.id));
      if (toSell.length === 0) return prev;
      earned = toSell.reduce((sum, i) => sum + i.price, 0);
      const nextCoins = prev.profile.coins + earned;
      return {
        ...prev,
        inventory: prev.inventory.filter((i) => !idSet.has(i.id)),
        profile: {
          ...prev.profile,
          coins: nextCoins,
          maxCoins: Math.max(prev.profile.maxCoins, nextCoins),
        },
        stats: {
          ...prev.stats,
          itemsSold: prev.stats.itemsSold + toSell.length,
        },
      };
    });

    return earned;
  }, []);

  const sellInventoryItem = useCallback(
    (ownedId: string) => {
      sellInventoryItems([ownedId]);
    },
    [sellInventoryItems]
  );

  const sellAllInventory = useCallback((): number => {
    const cur = stateRef.current;
    if (cur.inventory.length === 0) return 0;
    const totalValue = cur.inventory.reduce((sum, item) => sum + item.price, 0);
    const soldCount = cur.inventory.length;

    setState((prev) => {
      const nextCoins = prev.profile.coins + totalValue;
      return {
        ...prev,
        inventory: [],
        profile: {
          ...prev.profile,
          coins: nextCoins,
          maxCoins: Math.max(prev.profile.maxCoins, nextCoins),
        },
        stats: {
          ...prev.stats,
          itemsSold: prev.stats.itemsSold + soldCount,
        },
      };
    });

    return totalValue;
  }, []);

  const runUpgrade = useCallback(
    (
      sourceItem: OwnedItem,
      targetItem: CaseItem
    ): {
      ok: boolean;
      won: boolean;
      chance: number;
      newItem?: OwnedItem;
      error?: string;
    } => {
      if (targetItem.price <= sourceItem.price) {
        return {
          ok: false,
          won: false,
          chance: 0,
          error: 'Целевой персонаж должен быть дороже исходного',
        };
      }

      const chance = Math.min(
        80,
        Math.max(4, Number(((sourceItem.price / targetItem.price) * 90).toFixed(2)))
      );
      const roll = Math.random() * 100;
      const won = roll < chance;

      const crafted: OwnedItem | undefined = won
        ? {
            id: makeDocId('upg'),
            itemId: targetItem.id,
            title: targetItem.title,
            image: targetItem.image,
            rarity: targetItem.rarity,
            price: targetItem.price,
            source: 'upgrade',
            createdAtMs: Date.now(),
          }
        : undefined;

      setState((prev) => {
        const withoutSource = prev.inventory.filter((i) => i.id !== sourceItem.id);
        if (!crafted) {
          return {
            ...prev,
            inventory: withoutSource,
          };
        }

        const prevBest: BestDropInfo = {
          title: prev.profile.bestItemTitle,
          rarity: prev.profile.bestItemRarity,
          price: prev.profile.bestItemPrice,
        };
        const nextBest = pickBetterDrop(prevBest, crafted);
        const nextCollected = mergeCollectedIds(prev.profile.collectedItemIds, [
          crafted.itemId,
        ]);
        const nextFrame = checkCategoryFrameUnlock(
          prev.profile.collectedItemIds,
          nextCollected,
          prev.profile.activeFrame
        );

        const statsWithDrop = recordDropInStats(prev.stats, crafted.rarity);

        return {
          ...prev,
          inventory: [crafted, ...withoutSource],
          profile: {
            ...prev.profile,
            bestItemTitle: nextBest.title,
            bestItemRarity: nextBest.rarity,
            bestItemPrice: nextBest.price,
            collectedItemIds: nextCollected,
            activeFrame: nextFrame,
          },
          stats: {
            ...statsWithDrop,
            upgradesWon: statsWithDrop.upgradesWon + 1,
            lowChanceUpgradeWon: statsWithDrop.lowChanceUpgradeWon || chance <= 20,
            trueTipUpgradeWon:
              statsWithDrop.trueTipUpgradeWon || crafted.rarity === 'TRUE TIP',
          },
        };
      });

      return { ok: true, won, chance, newItem: crafted };
    },
    [checkCategoryFrameUnlock]
  );

  const runRushSettle = useCallback(
    (
      betAmount: number,
      targetMultiplier: number
    ): {
      ok: boolean;
      won: boolean;
      crashPoint: number;
      payout: number;
      error?: string;
    } => {
      const curCoins = stateRef.current.profile.coins;
      if (betAmount < 10) {
        return {
          ok: false,
          won: false,
          crashPoint: 1,
          payout: 0,
          error: 'Минимальная ставка 10 монет',
        };
      }
      if (betAmount > curCoins) {
        return {
          ok: false,
          won: false,
          crashPoint: 1,
          payout: 0,
          error: 'Недостаточно монет',
        };
      }
      if (targetMultiplier < 1.2 || targetMultiplier > 25) {
        return {
          ok: false,
          won: false,
          crashPoint: 1,
          payout: 0,
          error: 'Некорректный множитель',
        };
      }

      const u = Math.max(0.01, Math.random());
      const rawCrash = Math.floor((0.95 / u) * 100) / 100;
      const crashPoint = Math.min(35, Math.max(1.0, rawCrash));
      const won = crashPoint >= targetMultiplier;
      const payout = won ? Math.round(betAmount * targetMultiplier) : 0;

      setState((prev) => {
        const nextCoins = Math.max(0, prev.profile.coins - betAmount + payout);
        return {
          ...prev,
          profile: {
            ...prev.profile,
            coins: nextCoins,
            maxCoins: Math.max(prev.profile.maxCoins, nextCoins),
          },
          stats: won
            ? {
                ...prev.stats,
                rushWins: prev.stats.rushWins + 1,
                maxRushMultHit: Math.max(prev.stats.maxRushMultHit, targetMultiplier),
              }
            : prev.stats,
        };
      });

      return { ok: true, won, crashPoint, payout };
    },
    []
  );

  const runContract = useCallback(
    (selectedItems: OwnedItem[]): { ok: boolean; crafted?: OwnedItem; error?: string } => {
      if (selectedItems.length < 3 || selectedItems.length > 10) {
        return { ok: false, error: 'Выберите от 3 до 10 предметов для контракта' };
      }
      const totalIn = selectedItems.reduce((sum, i) => sum + i.price, 0);
      const minOut = Math.max(45, Math.round(totalIn * 0.55));
      const maxOut = Math.round(totalIn * 2.4);

      const candidates = ALL_ITEMS.filter((i) => i.price >= minOut && i.price <= maxOut);
      const pool =
        candidates.length > 0
          ? candidates
          : ALL_ITEMS.filter((i) => i.price >= minOut).slice(0, 5);
      const finalPool = pool.length > 0 ? pool : [ALL_ITEMS[ALL_ITEMS.length - 1]];

      const chosen = finalPool[Math.floor(Math.random() * finalPool.length)];
      const crafted: OwnedItem = {
        id: makeDocId('ctr'),
        itemId: chosen.id,
        title: chosen.title,
        image: chosen.image,
        rarity: chosen.rarity,
        price: chosen.price,
        source: 'contract',
        createdAtMs: Date.now(),
      };

      const selectedIds = new Set(selectedItems.map((i) => i.id));

      setState((prev) => {
        const prevBest: BestDropInfo = {
          title: prev.profile.bestItemTitle,
          rarity: prev.profile.bestItemRarity,
          price: prev.profile.bestItemPrice,
        };
        const nextBest = pickBetterDrop(prevBest, crafted);
        const nextCollected = mergeCollectedIds(prev.profile.collectedItemIds, [
          crafted.itemId,
        ]);
        const nextFrame = checkCategoryFrameUnlock(
          prev.profile.collectedItemIds,
          nextCollected,
          prev.profile.activeFrame
        );
        const statsWithDrop = recordDropInStats(prev.stats, crafted.rarity);

        return {
          ...prev,
          inventory: [crafted, ...prev.inventory.filter((i) => !selectedIds.has(i.id))],
          profile: {
            ...prev.profile,
            bestItemTitle: nextBest.title,
            bestItemRarity: nextBest.rarity,
            bestItemPrice: nextBest.price,
            collectedItemIds: nextCollected,
            activeFrame: nextFrame,
          },
          stats: {
            ...statsWithDrop,
            contractsSigned: statsWithDrop.contractsSigned + 1,
            maxContractSize: Math.max(
              statsWithDrop.maxContractSize,
              selectedItems.length
            ),
          },
        };
      });

      return { ok: true, crafted };
    },
    [checkCategoryFrameUnlock]
  );

  // Unlock peaceful music on first click
  useEffect(() => {
    const onFirstInteraction = () => {
      soundEngine.unlockAndStartMusicIfEnabled();
      window.removeEventListener('pointerdown', onFirstInteraction);
    };
    window.addEventListener('pointerdown', onFirstInteraction);
    return () => window.removeEventListener('pointerdown', onFirstInteraction);
  }, []);

  // Offline console commands: giveCoins(amount) / setCoins(amount)
  useEffect(() => {
    window.giveCoins = (amount: number) => {
      const numeric = Math.round(Number(amount));
      if (!Number.isFinite(numeric)) {
        return 'Использование: giveCoins(10000)';
      }
      let resultCoins = 0;
      setState((prev) => {
        resultCoins = Math.min(1_000_000_000, Math.max(0, prev.profile.coins + numeric));
        return {
          ...prev,
          profile: {
            ...prev.profile,
            coins: resultCoins,
            maxCoins: Math.max(prev.profile.maxCoins, resultCoins),
          },
        };
      });
      soundEngine.playWin();
      triggerEffect('confetti', 1);
      return `Выдано ${numeric >= 0 ? '+' : ''}${numeric.toLocaleString('ru-RU')} монет. Новый баланс: ${resultCoins.toLocaleString('ru-RU')} 🪙`;
    };

    window.setCoins = (amount: number) => {
      const numeric = Math.round(Number(amount));
      if (!Number.isFinite(numeric)) {
        return 'Использование: setCoins(50000)';
      }
      const nextCoins = Math.min(1_000_000_000, Math.max(0, numeric));
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          coins: nextCoins,
          maxCoins: Math.max(prev.profile.maxCoins, nextCoins),
        },
      }));
      soundEngine.playWin();
      triggerEffect('confetti', 1);
      return `Баланс установлен: ${nextCoins.toLocaleString('ru-RU')} 🪙`;
    };

    return () => {
      delete window.giveCoins;
      delete window.setCoins;
    };
  }, []);

  const dismissFrameUnlock = useCallback(() => setRecentFrameUnlock(null), []);
  const dismissAvatarFrameUnlock = useCallback(
    () => setRecentAvatarFrameUnlock(null),
    []
  );
  const dismissAchievementUnlock = useCallback(
    () => setRecentAchievementUnlock(null),
    []
  );

  const value = useMemo<GameContextValue>(
    () => ({
      profile: state.profile,
      inventory: state.inventory,
      stats: state.stats,
      unlockedFrames,
      unlockedAvatarFrames,
      unlockedAchievementIds: state.unlockedAchievementIds,
      achievementProgress: achievementEval.progressMap,
      recentFrameUnlock,
      dismissFrameUnlock,
      recentAvatarFrameUnlock,
      dismissAvatarFrameUnlock,
      recentAchievementUnlock,
      dismissAchievementUnlock,
      completeOnboarding,
      updateNickname,
      updateAvatar,
      equipFrame,
      equipAvatarFrame,
      claimBonus,
      spendCoinsForCase,
      spendCoinsForCases,
      keepCaseDrop,
      keepMultipleCaseDrops,
      sellInventoryItem,
      sellInventoryItems,
      sellAllInventory,
      runUpgrade,
      runRushSettle,
      runContract,
    }),
    [
      state.profile,
      state.inventory,
      state.stats,
      state.unlockedAchievementIds,
      unlockedFrames,
      unlockedAvatarFrames,
      achievementEval.progressMap,
      recentFrameUnlock,
      dismissFrameUnlock,
      recentAvatarFrameUnlock,
      dismissAvatarFrameUnlock,
      recentAchievementUnlock,
      dismissAchievementUnlock,
      completeOnboarding,
      updateNickname,
      updateAvatar,
      equipFrame,
      equipAvatarFrame,
      claimBonus,
      spendCoinsForCase,
      spendCoinsForCases,
      keepCaseDrop,
      keepMultipleCaseDrops,
      sellInventoryItem,
      sellInventoryItems,
      sellAllInventory,
      runUpgrade,
      runRushSettle,
      runContract,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return ctx;
}
