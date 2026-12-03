import React, { useMemo, useState } from 'react';
import { Coins, Crown, PackageOpen, Trophy } from 'lucide-react';
import { RARITY_STYLES } from '../data/cases';
import { useGame } from '../context/GameContext';

interface LeaderboardViewProps {
  onOpenAccount: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ onOpenAccount }) => {
  const { leaderboard, profile, isGuest } = useGame();
  const [sortBy, setSortBy] = useState<'coins' | 'cases'>('coins');

  const sortedRows = useMemo(() => {
    const copy = [...leaderboard];
    if (sortBy === 'coins') {
      copy.sort((a, b) => b.coins - a.coins || b.casesOpened - a.casesOpened);
    } else {
      copy.sort((a, b) => b.casesOpened - a.casesOpened || b.coins - a.coins);
    }
    return copy;
  }, [leaderboard, sortBy]);

  const myRank = useMemo(() => {
    if (isGuest) return null;
    const idx = sortedRows.findIndex((r) => r.uid === profile.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedRows, isGuest, profile.uid]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">
            Онлайн-лидерборд
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Рейтинг игроков в реальном времени по количеству монет и открытых кейсов.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#131924] border border-white/[0.08] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSortBy('coins')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              sortBy === 'coins'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>Самые богатые</span>
          </button>
          <button
            type="button"
            onClick={() => setSortBy('cases')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              sortBy === 'cases'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PackageOpen className="w-4 h-4" />
            <span>Больше всего кейсов</span>
          </button>
        </div>
      </div>

      {isGuest ? (
        <div className="bg-[#131924] border border-amber-400/25 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">
              Войдите в аккаунт, чтобы попасть в таблицу лидеров
            </div>
            <p className="text-xs text-slate-400">
              После входа ваш баланс, инвентарь и место в рейтинге синхронизируются между всеми устройствами.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm whitespace-nowrap cursor-pointer"
          >
            Войти в аккаунт
          </button>
        </div>
      ) : (
        <div className="bg-[#131924] border border-white/[0.08] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-slate-300">
            Ваш профиль: <strong className="text-white">{profile.nickname}</strong>
            {myRank && (
              <>
                {' '}
                · Позиция в рейтинге:{' '}
                <strong className="font-mono-num text-amber-400">#{myRank}</strong>
              </>
            )}
          </span>
          <div className="flex items-center gap-5 text-xs sm:text-sm">
            <span className="font-mono-num text-amber-400 font-semibold">
              {profile.coins.toLocaleString('ru-RU')} 🪙
            </span>
            <span className="font-mono-num text-slate-300">
              {profile.casesOpened.toLocaleString('ru-RU')} кейсов
            </span>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-[#131924] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-semibold text-slate-400">
                <th className="py-3.5 px-5 w-16">Место</th>
                <th className="py-3.5 px-4">Игрок</th>
                <th className="py-3.5 px-4">Лучший дроп</th>
                <th className="py-3.5 px-4 text-right">Открыто кейсов</th>
                <th className="py-3.5 px-5 text-right">Баланс</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Лидерборд пока пуст. Войдите первым и откройте первый кейс!
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, index) => {
                  const rank = index + 1;
                  const isMe = !isGuest && row.uid === profile.uid;
                  const bestStyle = row.bestItemRarity
                    ? RARITY_STYLES[row.bestItemRarity]
                    : null;

                  return (
                    <tr
                      key={row.uid}
                      className={`transition-colors ${
                        isMe ? 'bg-amber-500/10' : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      <td className="py-3.5 px-5 font-mono-num font-bold">
                        {rank === 1 ? (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <Crown className="w-4 h-4" />1
                          </span>
                        ) : rank === 2 ? (
                          <span className="inline-flex items-center gap-1 text-slate-200">
                            <Trophy className="w-3.5 h-3.5 text-slate-300" />2
                          </span>
                        ) : rank === 3 ? (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />3
                          </span>
                        ) : (
                          <span className="text-slate-500">{rank}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-white">
                        {row.nickname}
                        {isMe && (
                          <span className="ml-2 text-xs font-normal text-amber-400">
                            (Вы)
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {row.bestItemTitle && bestStyle ? (
                          <span className={`text-xs font-medium ${bestStyle.textClass}`}>
                            {row.bestItemTitle}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono-num text-slate-200">
                        {row.casesOpened.toLocaleString('ru-RU')}
                      </td>

                      <td className="py-3.5 px-5 text-right font-mono-num font-bold text-amber-400">
                        {row.coins.toLocaleString('ru-RU')} 🪙
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
