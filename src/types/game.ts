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

export interface PlayerProfile {
  uid: string;
  nickname: string;
  coins: number;
  casesOpened: number;
  lastBonusAt: number;
  bestItemTitle?: string;
  bestItemRarity?: Rarity;
  bestItemPrice?: number;
}

export interface LeaderboardPlayer {
  uid: string;
  nickname: string;
  coins: number;
  casesOpened: number;
  bestItemTitle?: string;
  bestItemRarity?: Rarity;
  bestItemPrice?: number;
  updatedAtMs: number;
}

export type ActiveTab =
  | 'cases'
  | 'upgrade'
  | 'rush'
  | 'contract'
  | 'leaderboard';
