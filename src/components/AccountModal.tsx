import React, { useEffect, useState } from 'react';
import { Check, LogIn, LogOut, Smartphone, X } from 'lucide-react';
import { useGame } from '../context/GameContext';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ isOpen, onClose }) => {
  const {
    user,
    profile,
    inventory,
    isGuest,
    authError,
    signInWithGoogle,
    signOutAccount,
    updateNickname,
    clearAuthError,
  } = useGame();

  const [nicknameInput, setNicknameInput] = useState(profile.nickname);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNicknameInput(profile.nickname);
  }, [profile.nickname, isOpen]);

  if (!isOpen) return null;

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nicknameInput.trim().length < 2) return;
    await updateNickname(nicknameInput);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const totalInventoryVal = inventory.reduce((s, i) => s + i.price, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-gradient-to-br from-[#0D172E] to-[#060B17] border border-blue-500/25 rounded-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-blue-500/20 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">
            Онлайн-аккаунт ТИПЫ
          </h2>
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              onClose();
            }}
            aria-label="Закрыть окно аккаунта"
            className="p-1.5 rounded-lg bg-[#0E1A33] hover:bg-[#16284D] text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isGuest ? (
            <>
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-white">
                  Создайте облачный профиль
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Войдите через Google, чтобы создать постоянный аккаунт на сайте. Вы сможете заходить в него с любого телефона или компьютера и участвовать в общем лидерборде.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-[#050812] border border-blue-500/20 flex items-start gap-3 text-xs text-slate-300">
                <Smartphone className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Текущие монеты ({profile.coins.toLocaleString('ru-RU')} 🪙) и предметы из гостевой сессии сохранятся при первом создании аккаунта.
                </span>
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Войти через Google</span>
              </button>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <div className="text-xs text-slate-400">Статус синхронизации</div>
                <div className="text-sm font-medium text-cyan-300">
                  Аккаунт подключен к облаку · Доступен с любых устройств
                </div>
                {user?.email && (
                  <div className="text-xs text-slate-500">{user.email}</div>
                )}
              </div>

              <form onSubmit={handleSaveNickname} className="space-y-2">
                <label
                  htmlFor="nickname-input"
                  className="block text-xs font-medium text-slate-400"
                >
                  Отображаемый никнейм в лидерборде (2–24 символа)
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
                    className="flex-1 px-3 py-2 rounded-lg bg-[#050812] border border-blue-500/25 text-sm text-white focus:outline-none focus:border-blue-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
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

              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-blue-500/15">
                <div className="bg-[#050812] border border-blue-500/15 rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Монеты</div>
                  <div className="font-mono-num text-sm font-bold text-amber-400 mt-0.5">
                    {profile.coins.toLocaleString('ru-RU')}
                  </div>
                </div>
                <div className="bg-[#050812] border border-blue-500/15 rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Кейсы</div>
                  <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                    {profile.casesOpened}
                  </div>
                </div>
                <div className="bg-[#050812] border border-blue-500/15 rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Инвентарь</div>
                  <div className="font-mono-num text-sm font-bold text-cyan-300 mt-0.5">
                    {totalInventoryVal.toLocaleString('ru-RU')}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await signOutAccount();
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0E1A33] hover:bg-red-500/20 hover:text-red-300 text-slate-300 border border-blue-500/20 text-sm font-medium transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Выйти из аккаунта</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
