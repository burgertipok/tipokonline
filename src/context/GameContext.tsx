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
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  CaseDefinition,
  CaseItem,
  ItemSource,
  LeaderboardPlayer,
  NicknameFrameDef,
  NicknameFrameId,
  OwnedItem,
  PlayerProfile,
  Rarity,
} from '../types/game';
import { ALL_ITEMS, RARITY_STYLES, rollCaseItem } from '../data/cases';
import { VALID_FRAME_IDS, getFrameDef, getUnlockedFrames } from '../data/frames';
import { soundEngine } from '../audio/soundEngine';
import { triggerEffect } from '../components/CelebrationEffects';

const STARTING_COINS = 1500;
const BONUS_AMOUNT = 200;
const BONUS_COOLDOWN_MS = 60_000;
const ADMIN_EMAIL = 'akakijvesnuskin@gmail.com';

declare global {
  interface Window {
    giveCoins?: (targetOrAmount: string | number, maybeAmount?: number) => Promise<string>;
    setCoins?: (targetOrAmount: string | number, maybeAmount?: number) => Promise<string>;
  }
}

const VALID_ITEM_ID_SET = new Set(ALL_ITEMS.map((i) => i.id));

interface BestDropInfo {
  title?: string;
  rarity?: Rarity;
  price?: number;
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
  return Array.from(set).slice(0, 64);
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

function getBestFromList(
  items: { title: string; rarity: Rarity; price: number }[],
  existingBest: BestDropInfo = {}
): BestDropInfo {
  let best = existingBest;
  for (const item of items) {
    best = pickBetterDrop(best, item);
  }
  return best;
}

interface GameContextValue {
  user: User | null;
  authReady: boolean;
  profile: PlayerProfile;
  inventory: OwnedItem[];
  leaderboard: LeaderboardPlayer[];
  unlockedFrames: NicknameFrameId[];
  recentFrameUnlock: NicknameFrameDef | null;
  dismissFrameUnlock: () => void;
  isGuest: boolean;
  isSyncing: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  updateNickname: (nickname: string) => Promise<void>;
  equipFrame: (frameId: NicknameFrameId) => Promise<void>;
  claimBonus: () => Promise<{ ok: boolean; waitSeconds?: number }>;
  spendCoinsForCase: (
    caseDef: CaseDefinition
  ) => Promise<{ ok: boolean; winner?: CaseItem; error?: string }>;
  keepCaseDrop: (item: CaseItem, source?: ItemSource) => Promise<OwnedItem | null>;
  sellDirectDrop: (item: CaseItem) => Promise<void>;
  sellInventoryItem: (ownedId: string) => Promise<void>;
  sellAllInventory: () => Promise<number>;
  runUpgrade: (
    sourceItem: OwnedItem,
    targetItem: CaseItem
  ) => Promise<{
    ok: boolean;
    won: boolean;
    chance: number;
    newItem?: OwnedItem;
    error?: string;
  }>;
  runRushSettle: (
    betAmount: number,
    targetMultiplier: number
  ) => Promise<{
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
  const [recentFrameUnlock, setRecentFrameUnlock] = useState<NicknameFrameDef | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>({
    uid: 'guest',
    nickname: 'Гость',
    coins: STARTING_COINS,
    casesOpened: 0,
    lastBonusAt: 0,
    collectedItemIds: [],
    activeFrame: 'none',
  });

  const [inventory, setInventory] = useState<OwnedItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardPlayer[]>([]);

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
            bestItemPrice:
              data.bestItemPrice !== undefined ? Number(data.bestItemPrice) : undefined,
            activeFrame: sanitizeFrameId(data.activeFrame),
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
          bestItemTitle: guestProfileRef.current.bestItemTitle,
          bestItemRarity: guestProfileRef.current.bestItemRarity,
          bestItemPrice: guestProfileRef.current.bestItemPrice,
          collectedItemIds: guestProfileRef.current.collectedItemIds || [],
          activeFrame: guestProfileRef.current.activeFrame || 'none',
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
          const best = getBestFromList(guestInventoryRef.current, {
            title: guestProfileRef.current.bestItemTitle,
            rarity: guestProfileRef.current.bestItemRarity,
            price: guestProfileRef.current.bestItemPrice,
          });
          const initialCollected = mergeCollectedIds(
            guestProfileRef.current.collectedItemIds || [],
            guestInventoryRef.current.map((i) => i.itemId)
          );
          const unlockedStarterFrames = getUnlockedFrames(initialCollected);
          const initialFrame: NicknameFrameId =
            guestProfileRef.current.activeFrame !== 'none' &&
            unlockedStarterFrames.includes(guestProfileRef.current.activeFrame)
              ? guestProfileRef.current.activeFrame
              : unlockedStarterFrames[0] || 'none';

          await setDoc(playerRef, {
            uid,
            nickname: initialNickname,
            coins: starterCoins,
            casesOpened: starterCases,
            lastBonusAt: guestProfileRef.current.lastBonusAt || 0,
            collectedItemIds: initialCollected,
            activeFrame: initialFrame,
            ...(best.title && best.rarity
              ? {
                  bestItemTitle: best.title,
                  bestItemRarity: best.rarity,
                  bestItemPrice: best.price ?? 0,
                }
              : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await setDoc(lbRef, {
            uid,
            nickname: initialNickname,
            coins: starterCoins,
            casesOpened: starterCases,
            activeFrame: initialFrame,
            ...(best.title && best.rarity
              ? {
                  bestItemTitle: best.title,
                  bestItemRarity: best.rarity,
                  bestItemPrice: best.price ?? 0,
                }
              : {}),
            updatedAt: serverTimestamp(),
          });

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
              const rawCollected = Array.isArray(d.collectedItemIds)
                ? mergeCollectedIds([], d.collectedItemIds)
                : [];
              setProfile({
                uid,
                nickname: String(d.nickname || 'Игрок'),
                coins: Number(d.coins ?? 0),
                casesOpened: Number(d.casesOpened ?? 0),
                lastBonusAt: Number(d.lastBonusAt ?? 0),
                bestItemTitle: d.bestItemTitle ? String(d.bestItemTitle) : undefined,
                bestItemRarity: d.bestItemRarity || undefined,
                bestItemPrice:
                  d.bestItemPrice !== undefined ? Number(d.bestItemPrice) : undefined,
                collectedItemIds: rawCollected,
                activeFrame: sanitizeFrameId(d.activeFrame),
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

        // Query MUST filter by ownerId == uid to match firestore.rules list rule; sort client-side to avoid composite index
        const itemsQ = query(
          collection(db, 'players', uid, 'items'),
          where('ownerId', '==', uid)
        );
        unsubItems = onSnapshot(
          itemsQ,
          (snap) => {
            const items: OwnedItem[] = snap.docs
              .map((d) => {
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
              })
              .sort((a, b) => b.createdAtMs - a.createdAtMs);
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

  // Automatically backfill existing inventory items into collectedItemIds if missing
  const backfillInFlightRef = useRef(false);
  useEffect(() => {
    if (!authReady || inventory.length === 0) return;
    const invIds = inventory.map((i) => i.itemId);
    const merged = mergeCollectedIds(profile.collectedItemIds, invIds);
    if (merged.length === profile.collectedItemIds.length) return;

    if (!user) {
      setProfile((prev) => ({
        ...prev,
        collectedItemIds: mergeCollectedIds(prev.collectedItemIds, invIds),
      }));
      return;
    }

    if (backfillInFlightRef.current) return;
    backfillInFlightRef.current = true;
    const uid = user.uid;
    const batch = writeBatch(db);
    batch.update(doc(db, 'players', uid), {
      collectedItemIds: merged,
      updatedAt: serverTimestamp(),
    });
    batch
      .commit()
      .catch((err) => handleFirestoreError(err, OperationType.UPDATE, `players/${uid}`))
      .finally(() => {
        backfillInFlightRef.current = false;
      });
  }, [authReady, user, inventory, profile.collectedItemIds]);

  const effectiveCollectedIds = useMemo(
    () =>
      mergeCollectedIds(
        profile.collectedItemIds,
        inventory.map((i) => i.itemId)
      ),
    [profile.collectedItemIds, inventory]
  );

  const unlockedFrames = useMemo(
    () => getUnlockedFrames(effectiveCollectedIds),
    [effectiveCollectedIds]
  );

  const evaluateFrameUnlock = useCallback(
    (
      prevCollected: string[],
      nextCollected: string[],
      currentActiveFrame: NicknameFrameId
    ): NicknameFrameId => {
      const prevFrames = new Set(getUnlockedFrames(prevCollected));
      const nextFrames = getUnlockedFrames(nextCollected);
      const newlyUnlocked = nextFrames.filter((f) => !prevFrames.has(f));

      if (newlyUnlocked.length > 0) {
        // Prefer specific category frame or rainbow absolute frame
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

  const currentAllTimeBest = useMemo<BestDropInfo>(() => {
    const profileBest: BestDropInfo = {
      title: profile.bestItemTitle,
      rarity: profile.bestItemRarity,
      price: profile.bestItemPrice,
    };
    return getBestFromList(inventory, profileBest);
  }, [profile.bestItemTitle, profile.bestItemRarity, profile.bestItemPrice, inventory]);

  const syncLeaderboardAndProfile = useCallback(
    async (
      nextCoins: number,
      nextCasesOpened: number,
      nextNickname: string,
      nextBest: BestDropInfo,
      options?: {
        lastBonusAt?: number;
        collectedItemIds?: string[];
        activeFrame?: NicknameFrameId;
      }
    ) => {
      if (!user) return;
      const uid = user.uid;
      const batch = writeBatch(db);
      const playerRef = doc(db, 'players', uid);
      const lbRef = doc(db, 'leaderboard', uid);

      const bestFields =
        nextBest.title && nextBest.rarity
          ? {
              bestItemTitle: nextBest.title.slice(0, 80),
              bestItemRarity: nextBest.rarity,
              bestItemPrice: Math.max(0, Math.round(nextBest.price ?? 0)),
            }
          : {};

      const frameToSave = options?.activeFrame ?? profile.activeFrame ?? 'none';

      batch.update(playerRef, {
        nickname: nextNickname,
        coins: Math.max(0, Math.round(nextCoins)),
        casesOpened: Math.max(0, Math.round(nextCasesOpened)),
        activeFrame: frameToSave,
        ...(options?.lastBonusAt !== undefined ? { lastBonusAt: options.lastBonusAt } : {}),
        ...(options?.collectedItemIds !== undefined
          ? { collectedItemIds: options.collectedItemIds }
          : {}),
        ...bestFields,
        updatedAt: serverTimestamp(),
      });

      batch.set(
        lbRef,
        {
          uid,
          nickname: nextNickname,
          coins: Math.max(0, Math.round(nextCoins)),
          casesOpened: Math.max(0, Math.round(nextCasesOpened)),
          activeFrame: frameToSave,
          ...bestFields,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `players/${uid}`);
      }
    },
    [user, profile.activeFrame]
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
      collectedItemIds: [],
      activeFrame: 'none',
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
        currentAllTimeBest
      );
    },
    [user, profile.coins, profile.casesOpened, currentAllTimeBest, syncLeaderboardAndProfile]
  );

  const equipFrame = useCallback(
    async (frameId: NicknameFrameId) => {
      if (frameId !== 'none' && !unlockedFrames.includes(frameId)) {
        return;
      }
      if (!user) {
        setProfile((prev) => ({ ...prev, activeFrame: frameId }));
        return;
      }
      await syncLeaderboardAndProfile(
        profile.coins,
        profile.casesOpened,
        profile.nickname,
        currentAllTimeBest,
        { activeFrame: frameId }
      );
    },
    [
      user,
      unlockedFrames,
      profile.coins,
      profile.casesOpened,
      profile.nickname,
      currentAllTimeBest,
      syncLeaderboardAndProfile,
    ]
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
      currentAllTimeBest,
      { lastBonusAt: now }
    );
    return { ok: true };
  }, [user, profile, currentAllTimeBest, syncLeaderboardAndProfile]);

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
      const nextBest = pickBetterDrop(currentAllTimeBest, winner);

      if (!user) {
        setProfile((prev) => ({
          ...prev,
          coins: nextCoins,
          casesOpened: nextCases,
          bestItemTitle: nextBest.title,
          bestItemRarity: nextBest.rarity,
          bestItemPrice: nextBest.price,
        }));
      } else {
        await syncLeaderboardAndProfile(
          nextCoins,
          nextCases,
          profile.nickname,
          nextBest
        );
      }

      return { ok: true, winner };
    },
    [user, profile, currentAllTimeBest, syncLeaderboardAndProfile]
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

      const nextBest = pickBetterDrop(currentAllTimeBest, item);
      const nextCollected = mergeCollectedIds(effectiveCollectedIds, [item.id]);
      const nextFrame = evaluateFrameUnlock(
        effectiveCollectedIds,
        nextCollected,
        profile.activeFrame
      );

      if (!user) {
        setInventory((prev) => [newOwned, ...prev]);
        setProfile((prev) => ({
          ...prev,
          bestItemTitle: nextBest.title,
          bestItemRarity: nextBest.rarity,
          bestItemPrice: nextBest.price,
          collectedItemIds: nextCollected,
          activeFrame: nextFrame,
        }));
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

      const bestFields =
        nextBest.title && nextBest.rarity
          ? {
              bestItemTitle: nextBest.title,
              bestItemRarity: nextBest.rarity,
              bestItemPrice: nextBest.price ?? 0,
            }
          : {};

      batch.update(doc(db, 'players', uid), {
        ...bestFields,
        collectedItemIds: nextCollected,
        activeFrame: nextFrame,
        updatedAt: serverTimestamp(),
      });

      batch.set(
        doc(db, 'leaderboard', uid),
        {
          uid,
          nickname: profile.nickname,
          coins: profile.coins,
          casesOpened: profile.casesOpened,
          activeFrame: nextFrame,
          ...bestFields,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `players/${uid}/items/${docId}`);
      }
      return newOwned;
    },
    [user, currentAllTimeBest, effectiveCollectedIds, evaluateFrameUnlock, profile]
  );

  const sellDirectDrop = useCallback(
    async (item: CaseItem) => {
      const nextCoins = profile.coins + item.price;
      const nextBest = pickBetterDrop(currentAllTimeBest, item);
      const nextCollected = mergeCollectedIds(effectiveCollectedIds, [item.id]);
      const nextFrame = evaluateFrameUnlock(
        effectiveCollectedIds,
        nextCollected,
        profile.activeFrame
      );
      if (!user) {
        setProfile((prev) => ({
          ...prev,
          coins: nextCoins,
          bestItemTitle: nextBest.title,
          bestItemRarity: nextBest.rarity,
          bestItemPrice: nextBest.price,
          collectedItemIds: nextCollected,
          activeFrame: nextFrame,
        }));
        return;
      }
      await syncLeaderboardAndProfile(
        nextCoins,
        profile.casesOpened,
        profile.nickname,
        nextBest,
        { collectedItemIds: nextCollected, activeFrame: nextFrame }
      );
    },
    [
      user,
      profile,
      currentAllTimeBest,
      effectiveCollectedIds,
      evaluateFrameUnlock,
      syncLeaderboardAndProfile,
    ]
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
          activeFrame: profile.activeFrame,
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
              activeFrame: profile.activeFrame,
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

      const nextBest = crafted
        ? pickBetterDrop(currentAllTimeBest, crafted)
        : currentAllTimeBest;
      const nextCollected = crafted
        ? mergeCollectedIds(effectiveCollectedIds, [crafted.itemId])
        : effectiveCollectedIds;
      const nextFrame = crafted
        ? evaluateFrameUnlock(effectiveCollectedIds, nextCollected, profile.activeFrame)
        : profile.activeFrame;

      if (!user) {
        setInventory((prev) => {
          const withoutSource = prev.filter((i) => i.id !== sourceItem.id);
          return crafted ? [crafted, ...withoutSource] : withoutSource;
        });
        if (crafted) {
          setProfile((prev) => ({
            ...prev,
            bestItemTitle: nextBest.title,
            bestItemRarity: nextBest.rarity,
            bestItemPrice: nextBest.price,
            collectedItemIds: nextCollected,
            activeFrame: nextFrame,
          }));
        }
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

        const bestFields =
          nextBest.title && nextBest.rarity
            ? {
                bestItemTitle: nextBest.title,
                bestItemRarity: nextBest.rarity,
                bestItemPrice: nextBest.price ?? 0,
              }
            : {};

        batch.update(doc(db, 'players', uid), {
          ...bestFields,
          collectedItemIds: nextCollected,
          activeFrame: nextFrame,
          updatedAt: serverTimestamp(),
        });

        batch.set(
          doc(db, 'leaderboard', uid),
          {
            uid,
            nickname: profile.nickname,
            coins: profile.coins,
            casesOpened: profile.casesOpened,
            activeFrame: nextFrame,
            ...bestFields,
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

      return { ok: true, won, chance, newItem: crafted };
    },
    [user, currentAllTimeBest, effectiveCollectedIds, evaluateFrameUnlock, profile]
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
        return {
          ok: false,
          won: false,
          crashPoint: 1,
          payout: 0,
          error: 'Минимальная ставка 10 монет',
        };
      }
      if (betAmount > profile.coins) {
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
      const nextCoins = profile.coins - betAmount + payout;

      if (!user) {
        setProfile((prev) => ({ ...prev, coins: nextCoins }));
      } else {
        await syncLeaderboardAndProfile(
          nextCoins,
          profile.casesOpened,
          profile.nickname,
          currentAllTimeBest
        );
      }

      return { ok: true, won, crashPoint, payout };
    },
    [user, profile, currentAllTimeBest, syncLeaderboardAndProfile]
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
      const nextBest = pickBetterDrop(currentAllTimeBest, crafted);
      const nextCollected = mergeCollectedIds(effectiveCollectedIds, [crafted.itemId]);
      const nextFrame = evaluateFrameUnlock(
        effectiveCollectedIds,
        nextCollected,
        profile.activeFrame
      );

      if (!user) {
        setInventory((prev) => [crafted, ...prev.filter((i) => !selectedIds.has(i.id))]);
        setProfile((prev) => ({
          ...prev,
          bestItemTitle: nextBest.title,
          bestItemRarity: nextBest.rarity,
          bestItemPrice: nextBest.price,
          collectedItemIds: nextCollected,
          activeFrame: nextFrame,
        }));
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

      const bestFields =
        nextBest.title && nextBest.rarity
          ? {
              bestItemTitle: nextBest.title,
              bestItemRarity: nextBest.rarity,
              bestItemPrice: nextBest.price ?? 0,
            }
          : {};

      batch.update(doc(db, 'players', uid), {
        ...bestFields,
        collectedItemIds: nextCollected,
        activeFrame: nextFrame,
        updatedAt: serverTimestamp(),
      });

      batch.set(
        doc(db, 'leaderboard', uid),
        {
          uid,
          nickname: profile.nickname,
          coins: profile.coins,
          casesOpened: profile.casesOpened,
          activeFrame: nextFrame,
          ...bestFields,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `players/${uid}/items`);
      }

      return { ok: true, crafted };
    },
    [user, currentAllTimeBest, effectiveCollectedIds, evaluateFrameUnlock, profile]
  );

  useEffect(() => {
    const onFirstInteraction = () => {
      soundEngine.unlockAndStartMusicIfEnabled();
      window.removeEventListener('pointerdown', onFirstInteraction);
    };
    window.addEventListener('pointerdown', onFirstInteraction);
    return () => window.removeEventListener('pointerdown', onFirstInteraction);
  }, []);

  // Admin-only console commands: giveCoins(amount) / giveCoins("nickname", amount) / setCoins(...)
  useEffect(() => {
    const adjustCoins = async (
      mode: 'add' | 'set',
      targetOrAmount: string | number,
      maybeAmount?: number
    ): Promise<string> => {
      if (!user || user.email !== ADMIN_EMAIL || !user.emailVerified) {
        const msg = 'Доступ запрещён: войдите через Google в аккаунт администратора.';
        console.warn(msg);
        return msg;
      }

      let targetQuery = '';
      let rawAmount = NaN;

      if (typeof targetOrAmount === 'number') {
        rawAmount = targetOrAmount;
      } else if (typeof targetOrAmount === 'string') {
        targetQuery = targetOrAmount.trim();
        rawAmount = Number(maybeAmount);
      }

      if (!Number.isFinite(rawAmount)) {
        const msg =
          mode === 'add'
            ? 'Использование: giveCoins(10000) или giveCoins("НикИгрока", 10000)'
            : 'Использование: setCoins(50000) или setCoins("НикИгрока", 50000)';
        console.warn(msg);
        return msg;
      }

      const amount = Math.round(rawAmount);
      let targetUid = user.uid;
      let targetName = profile.nickname;

      if (targetQuery) {
        const needle = targetQuery.toLowerCase();
        const found = leaderboard.find(
          (row) => row.uid === targetQuery || row.nickname.trim().toLowerCase() === needle
        );
        if (!found) {
          const msg = `Игрок «${targetQuery}» не найден в лидерборде.`;
          console.warn(msg);
          return msg;
        }
        targetUid = found.uid;
        targetName = found.nickname;
      }

      const playerRef = doc(db, 'players', targetUid);
      const lbRef = doc(db, 'leaderboard', targetUid);
      const snap = await getDoc(playerRef);
      if (!snap.exists()) {
        const msg = `Профиль игрока ${targetName} (${targetUid}) не найден.`;
        console.warn(msg);
        return msg;
      }

      const currentCoins = Number(snap.data().coins ?? 0);
      const nextCoins = Math.min(
        1_000_000_000,
        Math.max(0, mode === 'add' ? currentCoins + amount : amount)
      );

      const batch = writeBatch(db);
      batch.update(playerRef, {
        coins: nextCoins,
        updatedAt: serverTimestamp(),
      });
      batch.update(lbRef, {
        coins: nextCoins,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      if (targetUid === user.uid) {
        soundEngine.playWin();
        triggerEffect('confetti', 1);
      }

      const okMsg =
        mode === 'add'
          ? `Выдано ${amount >= 0 ? '+' : ''}${amount} монет игроку «${targetName}». Новый баланс: ${nextCoins.toLocaleString('ru-RU')} 🪙`
          : `Баланс игрока «${targetName}» установлен на ${nextCoins.toLocaleString('ru-RU')} 🪙`;
      console.info(okMsg);
      return okMsg;
    };

    window.giveCoins = (targetOrAmount, maybeAmount) =>
      adjustCoins('add', targetOrAmount, maybeAmount);
    window.setCoins = (targetOrAmount, maybeAmount) =>
      adjustCoins('set', targetOrAmount, maybeAmount);

    return () => {
      delete window.giveCoins;
      delete window.setCoins;
    };
  }, [user, profile.nickname, leaderboard]);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const dismissFrameUnlock = useCallback(() => setRecentFrameUnlock(null), []);

  const effectiveProfile = useMemo<PlayerProfile>(
    () => ({
      ...profile,
      collectedItemIds: effectiveCollectedIds,
    }),
    [profile, effectiveCollectedIds]
  );

  const value = useMemo<GameContextValue>(
    () => ({
      user,
      authReady,
      profile: effectiveProfile,
      inventory,
      leaderboard,
      unlockedFrames,
      recentFrameUnlock,
      dismissFrameUnlock,
      isGuest: !user,
      isSyncing,
      authError,
      signInWithGoogle,
      signOutAccount,
      updateNickname,
      equipFrame,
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
      effectiveProfile,
      inventory,
      leaderboard,
      unlockedFrames,
      recentFrameUnlock,
      dismissFrameUnlock,
      isSyncing,
      authError,
      signInWithGoogle,
      signOutAccount,
      updateNickname,
      equipFrame,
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
