import { NicknameFrameDef, NicknameFrameId } from '../types/game';
import { CASES } from './cases';

export const NICKNAME_FRAMES: NicknameFrameDef[] = [
  {
    id: 'frame-dns-orange',
    name: 'Неон DNS',
    description: 'Соберите всю коллекцию «Продуктовый & DNS»',
    requiredCaseId: 'case-dns-food',
    badgeLabel: 'DNS',
    boxClass: 'frame-dns-orange',
    textClass: 'text-orange-200',
  },
  {
    id: 'frame-zoo-emerald',
    name: 'Тропический Неон',
    description: 'Соберите всю коллекцию «Зоопарк & Пляж»',
    requiredCaseId: 'case-zoo-beach',
    badgeLabel: 'ZOO',
    boxClass: 'frame-zoo-emerald',
    textClass: 'text-emerald-200',
  },
  {
    id: 'frame-countries-cobalt',
    name: 'Имперский Кобальт',
    description: 'Соберите всю коллекцию «Страны»',
    requiredCaseId: 'case-countries',
    badgeLabel: 'WORLD',
    boxClass: 'frame-countries-cobalt',
    textClass: 'text-cyan-200',
  },
  {
    id: 'frame-mc-diamond',
    name: 'Алмазный Кристалл',
    description: 'Соберите всю коллекцию «Майнкрафт & YouTube»',
    requiredCaseId: 'case-minecraft-yt',
    badgeLabel: 'CRAFT',
    boxClass: 'frame-mc-diamond',
    textClass: 'text-sky-200',
  },
  {
    id: 'frame-elite-gold',
    name: 'Мажорный Люкс',
    description: 'Соберите всю коллекцию «Мажоры & Автопарк»',
    requiredCaseId: 'case-elite-luxury',
    badgeLabel: 'LUX',
    boxClass: 'frame-elite-gold',
    textClass: 'text-amber-200',
  },
  {
    id: 'frame-meme-neon',
    name: 'Мемный Эксклюзив',
    description: 'Соберите всю коллекцию «Быт, Еда & Приколы»',
    requiredCaseId: 'case-meme-room',
    badgeLabel: 'MEME',
    boxClass: 'frame-meme-neon',
    textClass: 'text-lime-200',
  },
  {
    id: 'frame-street-crimson',
    name: 'Король Квартала',
    description: 'Соберите всю коллекцию «Улица, Граффити & Город»',
    requiredCaseId: 'case-street-urban',
    badgeLabel: 'GOAT',
    boxClass: 'frame-street-crimson',
    textClass: 'text-rose-200',
  },
  {
    id: 'frame-multiverse-plasma',
    name: 'Портал Вселенной',
    description: 'Соберите всю коллекцию «Мультивселенная & Безумие»',
    requiredCaseId: 'case-multiverse',
    badgeLabel: 'PORTAL',
    boxClass: 'frame-multiverse-plasma',
    textClass: 'text-fuchsia-200',
  },
  {
    id: 'frame-true-rainbow',
    name: 'TRUE TIP Абсолют',
    description: 'Соберите абсолютно все предметы из всех 8 категорий',
    requiredCaseId: 'all',
    badgeLabel: 'TRUE TIP',
    boxClass: 'frame-true-rainbow',
    textClass: 'rainbow-text font-extrabold',
  },
];

export const VALID_FRAME_IDS: NicknameFrameId[] = [
  'none',
  ...NICKNAME_FRAMES.map((f) => f.id),
];

export function getUnlockedFrames(collectedItemIds: string[]): NicknameFrameId[] {
  const set = new Set(collectedItemIds);
  const unlocked: NicknameFrameId[] = [];
  let allDone = true;

  for (const frame of NICKNAME_FRAMES) {
    if (frame.requiredCaseId === 'all') continue;
    const cat = CASES.find((c) => c.id === frame.requiredCaseId);
    if (cat && cat.items.every((item) => set.has(item.id))) {
      unlocked.push(frame.id);
    } else {
      allDone = false;
    }
  }

  if (allDone && CASES.length > 0) {
    unlocked.push('frame-true-rainbow');
  }

  return unlocked;
}

export function getFrameDef(frameId?: NicknameFrameId | string | null): NicknameFrameDef | null {
  if (!frameId || frameId === 'none') return null;
  return NICKNAME_FRAMES.find((f) => f.id === frameId) || null;
}
