/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ActiveTab } from './types/game';
import { GameProvider } from './context/GameContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { WorkspaceBar } from './components/WorkspaceBar';
import { CasesView } from './components/CasesView';
import { UpgradeView } from './components/UpgradeView';
import { RushView } from './components/RushView';
import { ContractView } from './components/ContractView';
import { LeaderboardView } from './components/LeaderboardView';
import { InventoryModal } from './components/InventoryModal';
import { AccountModal } from './components/AccountModal';

function MainLayout() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('cases');
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#04060C] via-[#071024] to-[#0A1938] text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <WorkspaceBar
        onOpenInventory={() => setInventoryOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'cases' && <CasesView />}
        {activeTab === 'upgrade' && <UpgradeView />}
        {activeTab === 'rush' && <RushView />}
        {activeTab === 'contract' && <ContractView />}
        {activeTab === 'leaderboard' && (
          <LeaderboardView onOpenAccount={() => setAccountOpen(true)} />
        )}
      </main>

      <footer className="border-t border-blue-500/15 py-6 px-4 sm:px-6 text-center text-xs text-slate-400">
        ТИПЫ · Онлайн-симулятор кейсов · Кейсы, Апгрейд, Раш, Контракт и Лидерборд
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
