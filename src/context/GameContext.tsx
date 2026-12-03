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
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  CaseDefinition,
  CaseItem,
  ItemSource,
  LeaderboardPlayer,
  OwnedItem,
  PlayerProfile,
} from '../types/game';
import { ALL_ITEMS, RARITY_STYLES, rollCaseItem } from '../data/cases';
import { soundEngine } from '../audio/soundEngine';

const STARTING_COINS = 1500;
const BONUS_AMOUNT = 500;
const BONUS_COOLDOWN_MS = 60_000;

function sanitizeNickname(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (cleaned.length < 2) return 'Игрок';
  return cleaned;
}

function makeDocId(prefix = 'itm'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

function getBestItem(items: OwnedItem[]): { title?: string; rarity?: OwnedItem['rarity'] } {
  if (items.length === 0) return {};
  const sorted = [...items].sort((a, b) => {
    const rankDiff = RARITY_STYLES[b.rarity].rank - RARITY_STYLES[a.rarity].rank;
    if (rankDiff !== 0) return rankDiff;
    return b.price - a.price;
  });
  return {
    title: sorted[0].title.slice(0, 80),
    rarity: sorted[0].rarity,
  };
}

interface GameContextValue {
  user: User | null;
  authReady: boolean;
  profile: PlayerProfile;
  inventory: OwnedItem[];
  leaderboard: LeaderboardPlayer[];
  isGuest: boolean;
  isSyncing: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  updateNickname: (nickname: string) => Promise<void>;
  claimBonus: () => Promise<{ ok: boolean; waitSeconds?: number }>;
  spendCoinsForCase: (caseDef: CaseDefinition) => Promise<{ ok: boolean; winner?: CaseItem; error?: string }>;
  keepCaseDrop: (item: CaseItem, source?: ItemSource) => Promise<OwnedItem | null>;
  sellDirectDrop: (item: CaseItem) => Promise<void>;
  sellInventoryItem: (ownedId: string) => Promise<void>;
  sellAllInventory: () => Promise<number>;
  runUpgrade: (
    sourceItem: OwnedItem,
    targetItem: CaseItem
  ) => Promise<{ ok: boolean; won: boolean; chance: number; newItem?: OwnedItem; error?: string }>;
  runRushSettle: (betAmount: number, targetMultiplier: number) => Promise<{
    ok: boolean;
    won: boolean;
    crashPoint: number;
    payout: number;
    error?: string;
  }>;
  runContract: (selectedItems: OwnedItem[]) => Promise<{
    ok: boolean;
    crafted?: OwnedItem;
    error?: string;
  }>;
  clearAuthError: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>({
    uid: 'guest',
    nickname: 'Гость',
    coins: STARTING_COINS,
    casesOpened: 0,
    lastBonusAt: 0,
  });

  const [inventory, setInventory] = useState<OwnedItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardPlayer[]>([]);

  // Keep refs for guest migration on first sign-in
  const guestProfileRef = useRef<PlayerProfile>(profile);
  const guestInventoryRef = useRef<OwnedItem[]>(inventory);
  useEffect(() => {
    if (!user) {
      guestProfileRef.current = profile;
      guestInventoryRef.current = inventory;
    }
  }, [user, profile, inventory]);

  // Listen to public online leaderboard
  useEffect(() => {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('coins', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: LeaderboardPlayer[] = snapshot.docs.map((d) => {
          const data = d.data();
          const ts = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();
          return {
            uid: String(data.uid || d.id),
            nickname: String(data.nickname || 'Игрок'),
            coins: Number(data.coins || 0),
            casesOpened: Number(data.casesOpened || 0),
            bestItemTitle: data.bestItemTitle ? String(data.bestItemTitle) : undefined,
            bestItemRarity: data.bestItemRarity || undefined,
            updatedAtMs: ts,
          };
        });
        setLeaderboard(list);
      },
      (err) => {
        console.error('Leaderboard listener error:', err);
      }
    );
    return () => unsub();
  }, []);

  // Auth state & cloud account bootstrap / sync
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubItems: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubItems) {
        unsubItems();
        unsubItems = null;
      }

      setUser(firebaseUser);

      if (!firebaseUser) {
        setAuthReady(true);
        setProfile({
          uid: 'guest',
          nickname: 'Гость',
          coins: guestProfileRef.current.coins || STARTING_COINS,
          casesOpened: guestProfileRef.current.casesOpened || 0,
          lastBonusAt: guestProfileRef.current.lastBonusAt || 0,
        });
        setInventory(guestInventoryRef.current);
        return;
      }

      setIsSyncing(true);
      const uid = firebaseUser.uid;
      const playerRef = doc(db, 'players', uid);
      const lbRef = doc(db, 'leaderboard', uid);

      try {
        const existingSnap = await getDoc(playerRef);
        if (!existingSnap.exists()) {
          const initialNickname = sanitizeNickname(
            firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Игрок'
          );
          const starterCoins = Math.max(STARTING_COINS, guestProfileRef.current.coins);
          const starterCases = guestProfileRef.current.casesOpened;

          await setDoc(playerRef, {
            uid,
            nickname: initialNickname,
            coins: starterCoins,
            casesOpened: starterCases,
            lastBonusAt: guestProfileRef.current.lastBonusAt || 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const best = getBestItem(guestInventoryRef.current);
          await setDoc(lbRef, {
            uid,
            nickname: initialNickname,
            coins: starterCoins,
            casesOpened: starterCases,
            ...(best.title ? { bestItemTitle: best.title, bestItemRarity: best.rarity } : {}),
            updatedAt: serverTimestamp(),
          });

          // Carry over guest items into newly created account
          if (guestInventoryRef.current.length > 0) {
            const batch = writeBatch(db);
            for (const gItem of guestInventoryRef.current.slice(0, 40)) {
              const docId = makeDocId('itm');
              batch.set(doc(db, 'players', uid, 'items', docId), {
                id: docId,
                ownerId: uid,
                itemId: gItem.itemId,
                title: gItem.title,
                image: gItem.image,
                rarity: gItem.rarity,
                price: gItem.price,
                source: gItem.source,
                createdAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }
        }

        unsubProfile = onSnapshot(
          playerRef,
          (snap) => {
            if (snap.exists()) {
              const d = snap.data();
              setProfile({
                uid,
                nickname: String(d.nickname || 'Игрок'),
                coins: Number(d.coins ?? 0),
                casesOpened: Number(d.casesOpened ?? 0),
                lastBonusAt: Number(d.lastBonusAt ?? 0),
              });
            }
            setIsSyncing(false);
            setAuthReady(true);
          },
          (error) => {
            setIsSyncing(false);
            setAuthReady(true);
            handleFirestoreError(error, OperationType.GET, `players/${uid}`);
          }
        );

        const itemsQ = query(
          collection(db, 'players', uid, 'items'),
          orderBy('createdAt', 'desc')
        );
        unsubItems = onSnapshot(
          itemsQ,
          (snap) => {
            const items: OwnedItem[] = snap.docs.map((d) => {
              const data = d.data();
              const ms =
                data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
              return {
                id: d.id,
                itemId: String(data.itemId),
                title: String(data.title),
                image: String(data.image),
                rarity: data.rarity,
                price: Number(data.price),
                source: data.source || 'case',
                createdAtMs: ms,
              };
            });
            setInventory(items);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `players/${uid}/items`);
          }
        );
      } catch (err) {
        setIsSyncing(false);
        setAuthReady(true);
        handleFirestoreError(err, OperationType.WRITE, `players/${uid}`);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubItems) unsubItems();
    };
  }, []);

  const syncLeaderboardAndProfile = useCallback(
    async (
      nextCoins: number,
      nextCasesOpened: number,
      nextNickname: string,
      nextBest?: { title?: string; rarity?: OwnedItem['rarity'] },
      extraLastBonusAt?: number
    ) => {
      if (!user) return;
      const uid = user.uid;
      const batch = writeBatch(db);
      const playerRef = doc(db, 'players', uid);
      const lbRef = doc(db, 'leaderboard', uid);

      batch.update(playerRef, {
        nickname: nextNickname,
        coins: Math.max(0, Math.round(nextCoins)),
        casesOpened: Math.max(0, Math.round(nextCasesOpened)),
        ...(extraLastBonusAt !== undefined ? { lastBonusAt: extraLastBonusAt } : {}),
        updatedAt: serverTimestamp(),
      });

      const lbPayload: Record<string, unknown> = {
        uid,
        nickname: nextNickname,
        coins: Math.max(0, Math.round(nextCoins)),
        casesOpened: Math.max(0, Math.round(nextCasesOpened)),
        updatedAt: serverTimestamp(),
      };
      if (nextBest?.title && nextBest?.rarity) {
        lbPayload.bestItemTitle = nextBest.title.slice(0, 80);
        lbPayload.bestItemRarity = nextBest.rarity;
      }
      batch.set(lbRef, lbPayload, { merge: true });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `players/${uid}`);
      }
    },
    [user]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось войти в аккаунт';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    await signOut(auth);
    setInventory([]);
    setProfile({
      uid: 'guest',
      nickname: 'Гость',
      coins: STARTING_COINS,
      casesOpened: 0,
      lastBonusAt: 0,
    });
  }, []);

  const updateNickname = useCallback(
    async (rawNickname: string) => {
      const safe = sanitizeNickname(rawNickname);
      if (!user) {
        setProfile((prev) => ({ ...prev, nickname: safe }));
        return;
      }
      await syncLeaderboardAndProfile(
        profile.coins,
        profile.casesOpened,
        safe,
        getBestItem(inventory)
      );
    },
    [user, profile.coins, profile.casesOpened, inventory, syncLeaderboardAndProfile]
  );

  const claimBonus = useCallback(async (): Promise<{ ok: boolean; waitSeconds?: number }> => {
    const now = Date.now();
    const diff = now - (profile.lastBonusAt || 0);
    if (diff < BONUS_COOLDOWN_MS) {
      return { ok: false, waitSeconds: Math.ceil((BONUS_COOLDOWN_MS - diff) / 1000) };
    }
    const nextCoins = profile.coins + BONUS_AMOUNT;
    if (!user) {
      setProfile((prev) => ({ ...prev, coins: nextCoins, lastBonusAt: now }));
      return { ok: true };
    }
    await syncLeaderboardAndProfile(
      nextCoins,
      profile.casesOpened,
      profile.nickname,
      getBestItem(inventory),
      now
    );
    return { ok: true };
  }, [user, profile, inventory, syncLeaderboardAndProfile]);

  const spendCoinsForCase = useCallback(
    async (
      caseDef: CaseDefinition
    ): Promise<{ ok: boolean; winner?: CaseItem; error?: string }> => {
      if (profile.coins < caseDef.price) {
        return { ok: false, error: 'Недостаточно монет для открытия этого кейса' };
      }
      const winner = rollCaseItem(caseDef);
      const nextCoins = profile.coins - caseDef.price;
      const nextCases = profile.casesOpened + 1;

      if (!user) {
        setProfile((prev) => ({
          ...prev,
          coins: nextCoins,
          casesOpened: nextCases,
        }));
      } else {
        await syncLeaderboardAndProfile(
          nextCoins,
          nextCases,
          profile.nickname,
          getBestItem(inventory)
        );
      }

      return { ok: true, winner };
    },
    [user, profile, inventory, syncLeaderboardAndProfile]
  );

  const keepCaseDrop = useCallback(
    async (item: CaseItem, source: ItemSource = 'case'): Promise<OwnedItem | null> => {
      const docId = makeDocId('itm');
      const newOwned: OwnedItem = {
        id: docId,
        itemId: item.id,
        title: item.title,
        image: item.image,
        rarity: item.rarity,
        price: item.price,
        source,
        createdAtMs: Date.now(),
      };

      if (!user) {
        setInventory((prev) => [newOwned, ...prev]);
        return newOwned;
      }

      const uid = user.uid;
      const batch = writeBatch(db);
      const itemRef = doc(db, 'players', uid, 'items', docId);
      batch.set(itemRef, {
        id: docId,
        ownerId: uid,
        itemId: item.id,
        title: item.title.slice(0, 80),
        image: item.image,
        rarity: item.rarity,
        price: item.price,
        source,
        createdAt: serverTimestamp(),
      });

      const nextBest = getBestItem([newOwned, ...inventory]);
      if (nextBest.title && nextBest.rarity) {
        batch.set(
          doc(db, 'leaderboard', uid),
          {
            uid,
            nickname: profile.nickname,
            coins: profile.coins,
            casesOpened: profile.casesOpened,
            bestItemTitle: nextBest.title,
            bestItemRarity: nextBest.rarity,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `players/${uid}/items/${docId}`);
      }
      return newOwned;
    },
    [user, inventory, profile]
  );

  const sellDirectDrop = useCallback(
    async (item: CaseItem) => {
      const nextCoins = profile.coins + item.price;
      if (!user) {
        setProfile((prev) => ({ ...prev, coins: nextCoins }));
        return;
      }
      await syncLeaderboardAndProfile(
        nextCoins,
        profile.casesOpened,
        profile.nickname,
        getBestItem(inventory)
      );
    },
    [user, profile, inventory, syncLeaderboardAndProfile]
  );

  const sellInventoryItem = useCallback(
    async (ownedId: string) => {
      const target = inventory.find((i) => i.id === ownedId);
      if (!target) return;
      const nextCoins = profile.coins + target.price;
      const remaining = inventory.filter((i) => i.id !== ownedId);

      if (!user) {
        setInventory(remaining);
        setProfile((prev) => ({ ...prev, coins: nextCoins }));
        return;
      }

      const uid = user.uid;
      const batch = writeBatch(db);
      batch.delete(doc(db, 'players', uid, 'items', ownedId));
      batch.update(doc(db, 'players', uid), {
        coins: nextCoins,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'leaderboard', uid),
        {
          uid,
          nickname: profile.nickname,
          coins: nextCoins,
          casesOpened: profile.casesOpened,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `players/${uid}/items/${ownedId}`);
      }
    },
    [user, inventory, profile]
  );

  const sellAllInventory = useCallback(async (): Promise<number> => {
    if (inventory.length === 0) return 0;
    const totalValue = inventory.reduce((sum, item) => sum + item.price, 0);
    const nextCoins = profile.coins + totalValue;

    if (!user) {
      setInventory([]);
      setProfile((prev) => ({ ...prev, coins: nextCoins }));
      return totalValue;
    }

    const uid = user.uid;
    // Firestore batch supports up to 500 ops; chunk safely at 450
    const chunks: OwnedItem[][] = [];
    for (let i = 0; i < inventory.length; i += 450) {
      chunks.push(inventory.slice(i, i + 450));
    }

    try {
      for (let c = 0; c < chunks.length; c++) {
        const batch = writeBatch(db);
        for (const item of chunks[c]) {
          batch.delete(doc(db, 'players', uid, 'items', item.id));
        }
        if (c === chunks.length - 1) {
          batch.update(doc(db, 'players', uid), {
            coins: nextCoins,
            updatedAt: serverTimestamp(),
          });
          batch.set(
            doc(db, 'leaderboard', uid),
            {
              uid,
              nickname: profile.nickname,
              coins: nextCoins,
              casesOpened: profile.casesOpened,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `players/${uid}/items`);
    }

    return totalValue;
  }, [user, inventory, profile]);

  const runUpgrade = useCallback(
    async (
      sourceItem: OwnedItem,
      targetItem: CaseItem
    ): Promise<{
      ok: boolean;
      won: boolean;
      chance: number;
      newItem?: OwnedItem;
      error?: string;
    }> => {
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

      const newDocId = makeDocId('upg');
      const crafted: OwnedItem | undefined = won
        ? {
            id: newDocId,
            itemId: targetItem.id,
            title: targetItem.title,
            image: targetItem.image,
            rarity: targetItem.rarity,
            price: targetItem.price,
            source: 'upgrade',
            createdAtMs: Date.now(),
          }
        : undefined;

      if (!user) {
        setInventory((prev) => {
          const withoutSource = prev.filter((i) => i.id !== sourceItem.id);
          return crafted ? [crafted, ...withoutSource] : withoutSource;
        });
        return { ok: true, won, chance, newItem: crafted };
      }

      const uid = user.uid;
      const batch = writeBatch(db);
      batch.delete(doc(db, 'players', uid, 'items', sourceItem.id));

      if (crafted) {
        batch.set(doc(db, 'players', uid, 'items', newDocId), {
          id: newDocId,
          ownerId: uid,
          itemId: crafted.itemId,
          title: crafted.title.slice(0, 80),
          image: crafted.image,
          rarity: crafted.rarity,
          price: crafted.price,
          source: 'upgrade',
          createdAt: serverTimestamp(),
        });

        const nextBest = getBestItem([
          crafted,
          ...inventory.filter((i) => i.id !== sourceItem.id),
        ]);
        if (nextBest.title && nextBest.rarity) {
          batch.set(
            doc(db, 'leaderboard', uid),
            {
              uid,
              nickname: profile.nickname,
              coins: profile.coins,
              casesOpened: profile.casesOpened,
              bestItemTitle: nextBest.title,
              bestItemRarity: nextBest.rarity,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `players/${uid}/items`);
      }

      return { ok: true, won, chance, newItem: crafted };
    },
    [user, inventory, profile]
  );

  const runRushSettle = useCallback(
    async (
      betAmount: number,
      targetMultiplier: number
    ): Promise<{
      ok: boolean;
      won: boolean;
      crashPoint: number;
      payout: number;
      error?: string;
    }> => {
      if (betAmount < 10) {
        return { ok: false, won: false, crashPoint: 1, payout: 0, error: 'Минимальная ставка 10 монет' };
      }
      if (betAmount > profile.coins) {
        return { ok: false, won: false, crashPoint: 1, payout: 0, error: 'Недостаточно монет' };
      }
      if (targetMultiplier < 1.2 || targetMultiplier > 25) {
        return { ok: false, won: false, crashPoint: 1, payout: 0, error: 'Некорректный множитель' };
      }

      // Fair crash distribution with 5% house edge
      const u = Math.max(0.01, Math.random());
      const rawCrash = Math.floor((0.95 / u) * 100) / 100;
      const crashPoint = Math.min(35, Math.max(1.0, rawCrash));
      const won = crashPoint >= targetMultiplier;
      const payout = won ? Math.round(betAmount * targetMultiplier) : 0;
      const nextCoins = profile.coins - betAmount + payout;

      if (!user) {
        setProfile((prev) => ({ ...prev, coins: nextCoins }));
      } else {
        await syncLeaderboardAndProfile(
          nextCoins,
          profile.casesOpened,
          profile.nickname,
          getBestItem(inventory)
        );
      }

      return { ok: true, won, crashPoint, payout };
    },
    [user, profile, inventory, syncLeaderboardAndProfile]
  );

  const runContract = useCallback(
    async (
      selectedItems: OwnedItem[]
    ): Promise<{ ok: boolean; crafted?: OwnedItem; error?: string }> => {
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

      // Slight weight toward middle-high value items
      const chosen = finalPool[Math.floor(Math.random() * finalPool.length)];
      const newDocId = makeDocId('ctr');
      const crafted: OwnedItem = {
        id: newDocId,
        itemId: chosen.id,
        title: chosen.title,
        image: chosen.image,
        rarity: chosen.rarity,
        price: chosen.price,
        source: 'contract',
        createdAtMs: Date.now(),
      };

      const selectedIds = new Set(selectedItems.map((i) => i.id));

      if (!user) {
        setInventory((prev) => [crafted, ...prev.filter((i) => !selectedIds.has(i.id))]);
        return { ok: true, crafted };
      }

      const uid = user.uid;
      const batch = writeBatch(db);
      for (const item of selectedItems) {
        batch.delete(doc(db, 'players', uid, 'items', item.id));
      }
      batch.set(doc(db, 'players', uid, 'items', newDocId), {
        id: newDocId,
        ownerId: uid,
        itemId: crafted.itemId,
        title: crafted.title.slice(0, 80),
        image: crafted.image,
        rarity: crafted.rarity,
        price: crafted.price,
        source: 'contract',
        createdAt: serverTimestamp(),
      });

      const nextBest = getBestItem([
        crafted,
        ...inventory.filter((i) => !selectedIds.has(i.id)),
      ]);
      if (nextBest.title && nextBest.rarity) {
        batch.set(
          doc(db, 'leaderboard', uid),
          {
            uid,
            nickname: profile.nickname,
            coins: profile.coins,
            casesOpened: profile.casesOpened,
            bestItemTitle: nextBest.title,
            bestItemRarity: nextBest.rarity,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `players/${uid}/items`);
      }

      return { ok: true, crafted };
    },
    [user, inventory, profile]
  );

  // Unlock calm main-menu music gracefully on first pointer interaction
  useEffect(() => {
    const onFirstInteraction = () => {
      soundEngine.unlockAndStartMusicIfEnabled();
      window.removeEventListener('pointerdown', onFirstInteraction);
    };
    window.addEventListener('pointerdown', onFirstInteraction);
    return () => window.removeEventListener('pointerdown', onFirstInteraction);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<GameContextValue>(
    () => ({
      user,
      authReady,
      profile,
      inventory,
      leaderboard,
      isGuest: !user,
      isSyncing,
      authError,
      signInWithGoogle,
      signOutAccount,
      updateNickname,
      claimBonus,
      spendCoinsForCase,
      keepCaseDrop,
      sellDirectDrop,
      sellInventoryItem,
      sellAllInventory,
      runUpgrade,
      runRushSettle,
      runContract,
      clearAuthError,
    }),
    [
      user,
      authReady,
      profile,
      inventory,
      leaderboard,
      isSyncing,
      authError,
      signInWithGoogle,
      signOutAccount,
      updateNickname,
      claimBonus,
      spendCoinsForCase,
      keepCaseDrop,
      sellDirectDrop,
      sellInventoryItem,
      sellAllInventory,
      runUpgrade,
      runRushSettle,
      runContract,
      clearAuthError,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
