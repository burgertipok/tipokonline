export type Rarity =
  | 'обычный'
  | 'необычный'
  | 'крутой'
  | 'лтн'
  | 'хайлайт из яиц'
  | 'TRUE TIP';

export interface RarityStyle {
  id: Rarity;
  label: string;
  rank: number;
  textClass: string;
  borderClass: string;
  bgTintClass: string;
  glowClass: string;
  hexColor: string;
  isRainbow?: boolean;
}

export interface CaseItem {
  id: string;
  title: string;
  image: string;
  rarity: Rarity;
  price: number;
  chance: number;
}

export interface CaseDefinition {
  id: string;
  name: string;
  subtitle: string;
  theme: string;
  price: number;
  coverImage: string;
  accentHex: string;
  items: CaseItem[];
}

export type ItemSource = 'case' | 'upgrade' | 'contract';

export interface OwnedItem {
  id: string;
  itemId: string;
  title: string;
  image: string;
  rarity: Rarity;
  price: number;
  source: ItemSource;
  createdAtMs: number;
}

export type NicknameFrameId =
  | 'none'
  | 'frame-dns-orange'
  | 'frame-zoo-emerald'
  | 'frame-countries-cobalt'
  | 'frame-mc-diamond'
  | 'frame-elite-gold'
  | 'frame-meme-neon'
  | 'frame-street-crimson'
  | 'frame-multiverse-plasma'
  | 'frame-true-rainbow';

export interface NicknameFrameDef {
  id: NicknameFrameId;
  name: string;
  description: string;
  requiredCaseId: string | 'all';
  badgeLabel: string;
  boxClass: string;
  textClass: string;
}

export type AvatarFrameId =
  | 'none'
  | 'avatar-tier-1'
  | 'avatar-tier-2'
  | 'avatar-tier-3'
  | 'avatar-tier-4'
  | 'avatar-tier-5';

export interface AvatarFrameDef {
  id: AvatarFrameId;
  tier: number;
  name: string;
  description: string;
  requiredAchievements: number;
  ringClass: string;
  badgeTextClass: string;
}

export interface PlayerStats {
  consecutiveRarity: Rarity | null;
  consecutiveCount: number;
  maxConsecutiveByRarity: Record<Rarity, number>;
  rarityDropCounts: Record<Rarity, number>;
  openedCaseIds: string[];
  upgradesWon: number;
  lowChanceUpgradeWon: boolean;
  trueTipUpgradeWon: boolean;
  rushWins: number;
  maxRushMultHit: number;
  contractsSigned: number;
  maxContractSize: number;
  itemsSold: number;
  bonusesClaimed: number;
}

export type AchievementCategory =
  | 'streaks'
  | 'cases'
  | 'drops'
  | 'wealth'
  | 'modes'
  | 'collection';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  target: number;
  getProgress: (ctx: AchievementContext) => number;
}

export interface AchievementContext {
  profile: PlayerProfile;
  stats: PlayerStats;
  completedCategoriesCount: number;
  totalCasesCount: number;
  totalUniqueItems: number;
}

export interface PlayerProfile {
  nickname: string;
  hasCreatedProfile: boolean;
  avatarDataUrl: string | null;
  coins: number;
  maxCoins: number;
  casesOpened: number;
  lastBonusAt: number;
  bestItemTitle?: string;
  bestItemRarity?: Rarity;
  bestItemPrice?: number;
  collectedItemIds: string[];
  activeFrame: NicknameFrameId;
  activeAvatarFrame: AvatarFrameId;
}

export type ActiveTab =
  | 'cases'
  | 'upgrade'
  | 'rush'
  | 'contract'
  | 'index'
  | 'profile';
