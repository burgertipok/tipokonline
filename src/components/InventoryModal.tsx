import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { RARITY_ORDER, RARITY_STYLES } from '../data/cases';
import { ActiveTab, Rarity } from '../types/game';
import { useGame } from '../context/GameContext';
import { ItemCard } from './ItemCard';
import { soundEngine } from '../audio/soundEngine';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
}) => {
  const { inventory, sellInventoryItem, sellAllInventory } = useGame();
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [isSellingAll, setIsSellingAll] = useState(false);

  const totalValue = useMemo(
    () => inventory.reduce((sum, i) => sum + i.price, 0),
    [inventory]
  );

  const filtered = useMemo(() => {
    if (rarityFilter === 'all') return inventory;
    return inventory.filter((i) => i.rarity === rarityFilter);
  }, [inventory, rarityFilter]);

  if (!isOpen) return null;

  const handleSellAll = async () => {
    if (inventory.length === 0 || isSellingAll) return;
    setIsSellingAll(true);
    soundEngine.playWin();
    await sellAllInventory();
    setIsSellingAll(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-gradient-to-br from-[#0D172E] to-[#060B17] border border-blue-500/25 rounded-xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-blue-500/20 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Инвентарь персонажей ({inventory.length})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Общая стоимость:{' '}
              <span className="font-mono-num text-amber-400 font-semibold">
                {totalValue.toLocaleString('ru-RU')} 🪙
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {inventory.length > 0 && (
              <button
                type="button"
                disabled={isSellingAll}
                onClick={handleSellAll}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSellingAll
                  ? 'Продажа...'
                  : `Продать всё (${totalValue.toLocaleString('ru-RU')} 🪙)`}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть инвентарь"
              className="p-2 rounded-lg bg-[#0E1A33] hover:bg-[#16284D] text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Rarity Filters */}
        <div className="px-6 py-3 border-b border-blue-500/15 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setRarityFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              rarityFilter === 'all'
                ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold'
                : 'bg-[#0E1A33] text-slate-300 hover:text-white'
            }`}
          >
            Все ({inventory.length})
          </button>
          {RARITY_ORDER.map((r) => {
            const st = RARITY_STYLES[r];
            const count = inventory.filter((i) => i.rarity === r).length;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRarityFilter(r)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  rarityFilter === r
                    ? 'bg-[#142547] ring-1 ring-blue-400'
                    : 'bg-[#0E1A33] hover:bg-[#142547]'
                }`}
              >
                <span className={st.textClass}>{st.label}</span>{' '}
                <span className="text-slate-400">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div className="p-6 overflow-y-auto flex-1">
          {filtered.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-slate-400 text-sm">
                В инвентаре пока нет персонажей по выбранному фильтру.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTab('cases');
                }}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-sm cursor-pointer"
              >
                Открыть кейсы
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filtered.map((item) => (
                <ItemCard
                  key={item.id}
                  title={item.title}
                  image={item.image}
                  rarity={item.rarity}
                  price={item.price}
                  compact
                  footer={
                    <div className="flex flex-col gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playWin();
                          sellInventoryItem(item.id);
                        }}
                        className="w-full py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Продать
                      </button>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onClose();
                            onNavigateTab('upgrade');
                          }}
                          className="py-1 rounded bg-[#0E1A33] hover:bg-[#16284D] text-slate-300 text-[11px] font-medium cursor-pointer"
                        >
                          Апгрейд
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onClose();
                            onNavigateTab('contract');
                          }}
                          className="py-1 rounded bg-[#0E1A33] hover:bg-[#16284D] text-slate-300 text-[11px] font-medium cursor-pointer"
                        >
                          Контракт
                        </button>
                      </div>
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
