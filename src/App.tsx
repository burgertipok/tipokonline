/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Award, ShieldCheck, Trophy, X } from 'lucide-react';
import { ActiveTab } from './types/game';
import { GameProvider, useGame } from './context/GameContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { WorkspaceBar } from './components/WorkspaceBar';
import { CasesView } from './components/CasesView';
import { UpgradeView } from './components/UpgradeView';
import { RushView } from './components/RushView';
import { ContractView } from './components/ContractView';
import { IndexView } from './components/IndexView';
import { ProfileView } from './components/ProfileView';
import { InventoryModal } from './components/InventoryModal';
import { AccountModal } from './components/AccountModal';
import { CelebrationEffects } from './components/CelebrationEffects';
import { AvatarBadge } from './components/AvatarBadge';

function MainLayout() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('cases');
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const {
    profile,
    recentFrameUnlock,
    dismissFrameUnlock,
    recentAvatarFrameUnlock,
    dismissAvatarFrameUnlock,
    recentAchievementUnlock,
    dismissAchievementUnlock,
  } = useGame();

  const needsOnboarding = !profile.hasCreatedProfile;

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      <CelebrationEffects />
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <WorkspaceBar
        onOpenInventory={() => setInventoryOpen(true)}
        onOpenProfile={() => setActiveTab('profile')}
      />

      {/* Unlock Toasts Stack */}
      <div className="fixed bottom-5 right-5 z-40 max-w-sm w-[calc(100%-2.5rem)] flex flex-col gap-3 pointer-events-none">
        {recentAvatarFrameUnlock && (
          <div className="pointer-events-auto neon-panel-strong rounded-xl p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AvatarBadge
                nickname={profile.nickname}
                avatarDataUrl={profile.avatarDataUrl}
                avatarFrameId={recentAvatarFrameUnlock.id}
                size="md"
              />
              <div className="space-y-1">
                <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Новая рамка аватара (ур. {recentAvatarFrameUnlock.tier})!</span>
                </div>
                <div className={`text-sm font-bold ${recentAvatarFrameUnlock.badgeTextClass}`}>
                  {recentAvatarFrameUnlock.name}
                </div>
                <p className="text-[11px] text-slate-400">
                  {recentAvatarFrameUnlock.description}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dismissAvatarFrameUnlock();
                    setActiveTab('profile');
                  }}
                  className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer"
                >
                  Открыть Профиль
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissAvatarFrameUnlock}
              aria-label="Закрыть уведомление"
              className="p-1 rounded bg-[#0E1A33] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {recentAchievementUnlock && recentAchievementUnlock.items.length > 0 && (
          <div className="pointer-events-auto neon-panel-strong rounded-xl p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-amber-300">
                  {recentAchievementUnlock.items.length > 1
                    ? `Получено достижений: ${recentAchievementUnlock.items.length}`
                    : 'Достижение выполнено!'}
                </div>
                <div className="text-sm font-bold text-white">
                  {recentAchievementUnlock.items[0].title}
                </div>
                <p className="text-[11px] text-slate-400">
                  {recentAchievementUnlock.items[0].description}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dismissAchievementUnlock();
                    setActiveTab('profile');
                  }}
                  className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer"
                >
                  Смотреть все в Профиле
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissAchievementUnlock}
              aria-label="Закрыть уведомление"
              className="p-1 rounded bg-[#0E1A33] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {recentFrameUnlock && (
          <div className="pointer-events-auto neon-panel-strong rounded-xl p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-cyan-300">
                  Категория собрана! Открыта рамка никнейма
                </div>
                <div
                  className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${recentFrameUnlock.boxClass}`}
                >
                  <span className={recentFrameUnlock.textClass}>
                    {recentFrameUnlock.name}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {recentFrameUnlock.description}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dismissFrameUnlock();
                    setActiveTab('index');
                  }}
                  className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer"
                >
                  Перейти в Индекс
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissFrameUnlock}
              aria-label="Закрыть уведомление"
              className="p-1 rounded bg-[#0E1A33] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'cases' && <CasesView />}
        {activeTab === 'upgrade' && <UpgradeView />}
        {activeTab === 'rush' && <RushView />}
        {activeTab === 'contract' && <ContractView />}
        {activeTab === 'index' && <IndexView />}
        {activeTab === 'profile' && <ProfileView />}
      </main>

      {/* Atmospheric bottom background featuring truetipy */}
      <div className="relative mt-8 overflow-hidden border-t border-cyan-400/20">
        <div className="relative h-64 sm:h-80 md:h-96 w-full bg-[#040814]">
          <img
            src="assets/aistudio/truetipy_43d8e538.png"
            alt="ТИПЫ Corporation"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[center_20%] opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#091a3b] via-[#060f23]/45 to-[#03050a]/95" />
          <div className="absolute inset-x-0 bottom-0 py-6 px-4 sm:px-6 text-center">
            <footer className="text-xs text-slate-300">
              ТИПЫ · Оффлайн-симулятор кейсов · Баланс, коллекция и достижения сохраняются локально
            </footer>
          </div>
        </div>
      </div>

      <InventoryModal
        isOpen={inventoryOpen}
        onClose={() => setInventoryOpen(false)}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <AccountModal
        isOpen={needsOnboarding || accountOpen}
        isOnboarding={needsOnboarding}
        onClose={() => setAccountOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameProvider>
        <MainLayout />
      </GameProvider>
    </ErrorBoundary>
  );
}
