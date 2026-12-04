import React, { useEffect, useRef, useState } from 'react';
import { Award, Camera, Check, Trash2, UserCheck, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { NICKNAME_FRAMES } from '../data/frames';
import { TOTAL_UNIQUE_ITEMS } from '../data/cases';
import { NicknameBadge } from './NicknameBadge';
import { AvatarBadge } from './AvatarBadge';
import { compressAvatarFile } from '../utils/avatarImage';
import { soundEngine } from '../audio/soundEngine';

interface AccountModalProps {
  isOpen: boolean;
  isOnboarding?: boolean;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  isOnboarding = false,
  onClose,
}) => {
  const {
    profile,
    inventory,
    unlockedFrames,
    completeOnboarding,
    updateNickname,
    updateAvatar,
    equipFrame,
  } = useGame();

  const [nicknameInput, setNicknameInput] = useState(
    isOnboarding ? '' : profile.nickname
  );
  const [draftAvatar, setDraftAvatar] = useState<string | null>(profile.avatarDataUrl);
  const [savedNotice, setSavedNotice] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNicknameInput(isOnboarding ? '' : profile.nickname);
    setDraftAvatar(profile.avatarDataUrl);
    setAvatarError(null);
  }, [profile.nickname, profile.avatarDataUrl, isOpen, isOnboarding]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nicknameInput.trim().length < 2) return;
    soundEngine.playWin();
    if (isOnboarding) {
      completeOnboarding(nicknameInput, draftAvatar);
      onClose();
      return;
    }
    updateNickname(nicknameInput);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    try {
      const dataUrl = await compressAvatarFile(file);
      soundEngine.playClick();
      if (isOnboarding) {
        setDraftAvatar(dataUrl);
      } else {
        updateAvatar(dataUrl);
      }
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Не удалось загрузить фото');
    }
  };

  const totalInventoryVal = inventory.reduce((s, i) => s + i.price, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="neon-panel-strong rounded-xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-cyan-400/20 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">
            {isOnboarding ? 'Добро пожаловать в ТИПЫ' : 'Оффлайн-профиль ТИПЫ'}
          </h2>
          {!isOnboarding && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно профиля"
              className="p-1.5 rounded-lg bg-[#0E1A33] hover:bg-[#16284D] text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {isOnboarding ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <p className="text-sm text-slate-300 leading-relaxed">
                Придумайте никнейм для игры. Сайт работает полностью оффлайн — весь ваш баланс, кейсы, достижения и коллекция сохраняются автоматически на этом устройстве.
              </p>

              <div className="flex flex-col items-center gap-3">
                <AvatarBadge
                  nickname={nicknameInput || 'ТИП'}
                  avatarDataUrl={draftAvatar}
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E1A33] hover:bg-[#16284D] border border-blue-500/30 text-xs font-semibold text-cyan-200 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Выбрать аватар из галереи</span>
                  </button>
                  {draftAvatar && (
                    <button
                      type="button"
                      onClick={() => setDraftAvatar(null)}
                      aria-label="Удалить выбранный аватар"
                      className="p-1.5 rounded-lg bg-[#0E1A33] hover:bg-red-500/20 text-slate-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {avatarError && <p className="text-xs text-red-400">{avatarError}</p>}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-nickname-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Ваш никнейм (от 2 до 24 символов)
                </label>
                <input
                  id="onboarding-nickname-input"
                  type="text"
                  minLength={2}
                  maxLength={24}
                  required
                  autoFocus
                  placeholder="Например: TrueTipok"
                  value={nicknameInput}
                  onChange={(e) => setNicknameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050812] border border-cyan-400/40 text-sm text-white focus:outline-none focus:border-cyan-300"
                />
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-sm transition-all cursor-pointer shadow-[0_0_20px_-5px_rgba(34,211,238,0.65)]"
              >
                <UserCheck className="w-4 h-4" />
                <span>Начать игру</span>
              </button>
            </form>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <AvatarBadge
                  nickname={profile.nickname}
                  avatarDataUrl={profile.avatarDataUrl}
                  avatarFrameId={profile.activeAvatarFrame}
                  size="lg"
                />
                <div className="space-y-1.5 min-w-0">
                  <NicknameBadge
                    nickname={profile.nickname}
                    frameId={profile.activeFrame}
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E1A33] hover:bg-[#16284D] border border-blue-500/30 text-[11px] font-semibold text-cyan-300 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                      <span>Сменить фото</span>
                    </button>
                    {profile.avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() => updateAvatar(null)}
                        className="px-2 py-1 rounded bg-[#0E1A33] hover:bg-red-500/20 text-[11px] text-slate-400 hover:text-red-300 cursor-pointer"
                      >
                        Удалить
                      </button>
                    )}
                  </div>
                  {avatarError && <p className="text-[11px] text-red-400">{avatarError}</p>}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-2">
                <label
                  htmlFor="nickname-input"
                  className="block text-xs font-medium text-slate-400"
                >
                  Никнейм (2–24 символа)
                </label>
                <div className="flex gap-2">
                  <input
                    id="nickname-input"
                    type="text"
                    minLength={2}
                    maxLength={24}
                    required
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#050812] border border-blue-500/30 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-semibold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                  >
                    {savedNotice ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-4 h-4" />
                        Готово
                      </span>
                    ) : (
                      'Сохранить'
                    )}
                  </button>
                </div>
              </form>

              {/* Category Nickname Frame Selector */}
              <div className="space-y-2 pt-2 border-t border-blue-500/20">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                    <Award className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Рамка никнейма ({unlockedFrames.length})</span>
                  </span>
                  {profile.activeFrame !== 'none' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        equipFrame('none');
                      }}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      Снять
                    </button>
                  )}
                </div>

                {unlockedFrames.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Соберите все предметы хотя бы в одной категории в разделе «Индекс», чтобы открыть рамку.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {NICKNAME_FRAMES.filter((f) => unlockedFrames.includes(f.id)).map(
                      (frame) => {
                        const active = profile.activeFrame === frame.id;
                        return (
                          <button
                            key={frame.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              equipFrame(active ? 'none' : frame.id);
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-all ${
                              frame.boxClass
                            } ${active ? 'ring-2 ring-white/80' : 'opacity-80 hover:opacity-100'}`}
                          >
                            <span className={frame.textClass}>{frame.name}</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-blue-500/20">
                <div className="neon-subpanel rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Монеты</div>
                  <div className="font-mono-num text-sm font-bold text-amber-400 mt-0.5">
                    {profile.coins.toLocaleString('ru-RU')}
                  </div>
                </div>
                <div className="neon-subpanel rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Индекс</div>
                  <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                    {profile.collectedItemIds.length}/{TOTAL_UNIQUE_ITEMS}
                  </div>
                </div>
                <div className="neon-subpanel rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Инвентарь</div>
                  <div className="font-mono-num text-sm font-bold text-cyan-300 mt-0.5">
                    {totalInventoryVal.toLocaleString('ru-RU')}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
