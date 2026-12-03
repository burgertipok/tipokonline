import React, { useMemo, useState } from 'react';
import { FileSignature, Sparkles, X } from 'lucide-react';
import { RARITY_STYLES } from '../data/cases';
import { OwnedItem } from '../types/game';
import { useGame } from '../context/GameContext';
import { ItemCard } from './ItemCard';
import { soundEngine } from '../audio/soundEngine';

export const ContractView: React.FC = () => {
  const { inventory, runContract, sellInventoryItem } = useGame();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isForging, setIsForging] = useState(false);
  const [craftedItem, setCraftedItem] = useState<OwnedItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedItems = useMemo(
    () => inventory.filter((i) => selectedIds.includes(i.id)),
    [inventory, selectedIds]
  );

  const totalInputValue = useMemo(
    () => selectedItems.reduce((sum, i) => sum + i.price, 0),
    [selectedItems]
  );

  const minOut = Math.max(45, Math.round(totalInputValue * 0.55));
  const maxOut = Math.round(totalInputValue * 2.4);

  const toggleItem = (id: string) => {
    if (isForging) return;
    soundEngine.playClick();
    setErrorMsg(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 10) {
        setErrorMsg('Максимум 10 предметов в одном контракте');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSignContract = async () => {
    if (selectedItems.length < 3 || isForging) return;
    setErrorMsg(null);
    setCraftedItem(null);
    setIsForging(true);
    soundEngine.playClick();

    const res = await runContract(selectedItems);
    if (!res.ok || !res.crafted) {
      setIsForging(false);
      setErrorMsg(res.error || 'Не удалось выполнить контракт');
      return;
    }

    const resultItem = res.crafted;
    window.setTimeout(() => {
      setIsForging(false);
      setSelectedIds([]);
      setCraftedItem(resultItem);
      soundEngine.playDropSound(resultItem.rarity);
    }, 1300);
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-blue-500/20 pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">
          Контракт обмена
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Положите от 3 до 10 персонажей из инвентаря, чтобы скрафтить нового случайного персонажа с шансом сорвать куш до 2.4x стоимости.
        </p>
      </div>

      {/* Contract Table */}
      <div className="bg-gradient-to-br from-[#0D172E] to-[#070C17] border border-blue-500/20 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">
              Слоты контракта: {selectedItems.length} / 10 (минимум 3)
            </div>
            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-3">
              <span>
                Сумма входа:{' '}
                <strong className="font-mono-num text-amber-400">
                  {totalInputValue.toLocaleString('ru-RU')} 🪙
                </strong>
              </span>
              {selectedItems.length >= 3 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Возможный результат:{' '}
                    <strong className="font-mono-num text-cyan-300">
                      {minOut.toLocaleString('ru-RU')} – {maxOut.toLocaleString('ru-RU')} 🪙
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {selectedItems.length > 0 && (
              <button
                type="button"
                disabled={isForging}
                onClick={() => setSelectedIds([])}
                className="px-3.5 py-2 rounded-lg bg-[#0E1A33] hover:bg-[#16284D] text-xs font-medium text-slate-300 cursor-pointer"
              >
                Очистить
              </button>
            )}
            <button
              type="button"
              disabled={selectedItems.length < 3 || isForging}
              onClick={handleSignContract}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-all cursor-pointer whitespace-nowrap shadow-[0_0_20px_-6px_rgba(59,130,246,0.6)]"
            >
              <FileSignature className="w-4 h-4" />
              <span>{isForging ? 'Подписываем...' : 'Подписать контракт'}</span>
            </button>
          </div>
        </div>

        {errorMsg && <p className="text-xs text-red-400 font-medium">{errorMsg}</p>}

        {/* Crafted Result Banner */}
        {craftedItem && (
          <div className="bg-gradient-to-r from-[#0F1B38] to-[#0A1328] border border-blue-400/35 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-24 shrink-0">
                <ItemCard
                  title={craftedItem.title}
                  image={craftedItem.image}
                  rarity={craftedItem.rarity}
                  price={craftedItem.price}
                  compact
                />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Результат контракта</span>
                </div>
                <h3
                  className={`font-display text-xl font-bold ${
                    RARITY_STYLES[craftedItem.rarity].textClass
                  }`}
                >
                  {craftedItem.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400">
                  Добавлен в ваш инвентарь · Цена:{' '}
                  <strong className="font-mono-num text-amber-400">
                    {craftedItem.price.toLocaleString('ru-RU')} 🪙
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  soundEngine.playWin();
                  const id = craftedItem.id;
                  setCraftedItem(null);
                  await sellInventoryItem(id);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Продать за {craftedItem.price.toLocaleString('ru-RU')} 🪙
              </button>
              <button
                type="button"
                onClick={() => setCraftedItem(null)}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold cursor-pointer"
              >
                Отлично
              </button>
            </div>
          </div>
        )}

        {/* 10 Contract Slots */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, idx) => {
            const slotItem = selectedItems[idx];
            if (!slotItem) {
              return (
                <div
                  key={idx}
                  className="h-36 rounded-xl border border-dashed border-blue-400/20 bg-[#050812] flex items-center justify-center text-xs font-mono-num text-slate-600"
                >
                  Слот {idx + 1}
                </div>
              );
            }
            const st = RARITY_STYLES[slotItem.rarity];
            return (
              <div
                key={slotItem.id}
                className={`relative rounded-xl border-2 ${st.borderClass} bg-[#050812] overflow-hidden h-36 flex flex-col`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(slotItem.id)}
                  aria-label="Убрать из контракта"
                  className="absolute top-1.5 right-1.5 z-10 p-1 rounded bg-black/75 text-slate-200 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <img
                  src={slotItem.image}
                  alt={slotItem.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-20 object-cover"
                />
                <div className="p-2 flex-1 flex flex-col justify-between">
                  <div className={`text-[11px] font-semibold truncate ${st.textClass}`}>
                    {slotItem.title}
                  </div>
                  <div className="font-mono-num text-[11px] text-amber-400 font-bold">
                    {slotItem.price.toLocaleString('ru-RU')} 🪙
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inventory Selection */}
      <div className="bg-gradient-to-br from-[#0D172E] to-[#070C17] border border-blue-500/20 rounded-xl p-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-white">
          Выберите предметы из инвентаря ({inventory.length})
        </h2>

        {inventory.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            Ваш инвентарь пуст. Откройте кейсы, чтобы наполнить его.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {inventory.map((item) => (
              <ItemCard
                key={item.id}
                title={item.title}
                image={item.image}
                rarity={item.rarity}
                price={item.price}
                selected={selectedIds.includes(item.id)}
                onClick={() => toggleItem(item.id)}
                compact
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
