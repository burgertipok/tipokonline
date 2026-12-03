/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Award, X } from 'lucide-react';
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
import { LeaderboardView } from './components/LeaderboardView';
import { InventoryModal } from './components/InventoryModal';
import { AccountModal } from './components/AccountModal';
import { CelebrationEffects } from './components/CelebrationEffects';

function MainLayout() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('cases');
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { recentFrameUnlock, dismissFrameUnlock } = useGame();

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
        onOpenAccount={() => setAccountOpen(true)}
      />

      {recentFrameUnlock && (
        <div className="fixed bottom-5 right-5 z-40 max-w-sm w-[calc(100%-2.5rem)] neon-panel-strong rounded-xl p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-cyan-300">
                Категория собрана! Открыта рамка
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

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'cases' && <CasesView />}
        {activeTab === 'upgrade' && <UpgradeView />}
        {activeTab === 'rush' && <RushView />}
        {activeTab === 'contract' && <ContractView />}
        {activeTab === 'index' && <IndexView />}
        {activeTab === 'leaderboard' && (
          <LeaderboardView onOpenAccount={() => setAccountOpen(true)} />
        )}
      </main>

      <footer className="border-t border-cyan-400/20 py-6 px-4 sm:px-6 text-center text-xs text-slate-400">
        ТИПЫ · Онлайн-симулятор кейсов · Кейсы, Апгрейд, Раш, Контракт, Индекс и Лидерборд
      </footer>

      <InventoryModal
        isOpen={inventoryOpen}
        onClose={() => setInventoryOpen(false)}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <AccountModal
        isOpen={accountOpen}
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
