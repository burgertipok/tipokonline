import React, { useMemo, useState } from 'react';
import { Coins, Crown, PackageOpen, Trophy } from 'lucide-react';
import { RARITY_STYLES } from '../data/cases';
import { useGame } from '../context/GameContext';
import { NicknameBadge } from './NicknameBadge';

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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-blue-500/20 pb-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">
            Онлайн-лидерборд
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Рейтинг игроков в реальном времени по монетам, открытым кейсам и лучшему дропу. Соберите всю категорию в Индексе, чтобы получить рамку никнейма!
          </p>
        </div>

        <div className="neon-subpanel inline-flex items-center gap-1 p-1 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSortBy('coins')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              sortBy === 'coins'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_16px_-4px_rgba(34,211,238,0.6)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>Самые богатые</span>
          </button>
          <button
            type="button"
            onClick={() => setSortBy('cases')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              sortBy === 'cases'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_16px_-4px_rgba(34,211,238,0.6)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PackageOpen className="w-4 h-4" />
            <span>Больше всего кейсов</span>
          </button>
        </div>
      </div>

      {isGuest ? (
        <div className="neon-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">
              Войдите в аккаунт, чтобы попасть в таблицу лидеров
            </div>
            <p className="text-xs text-slate-400">
              После входа ваш баланс, инвентарь, коллекционные рамки и место в рейтинге синхронизируются между всеми устройствами.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-sm whitespace-nowrap cursor-pointer shadow-[0_0_20px_-5px_rgba(34,211,238,0.65)]"
          >
            Войти в аккаунт
          </button>
        </div>
      ) : (
        <div className="neon-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span>Ваш профиль:</span>
            <NicknameBadge
              nickname={profile.nickname}
              frameId={profile.activeFrame}
              size="sm"
            />
            {myRank && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Позиция:{' '}
                  <strong className="font-mono-num text-cyan-300">#{myRank}</strong>
                </span>
              </>
            )}
          </div>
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
      <div className="neon-panel-strong rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-cyan-400/20 text-xs font-semibold text-slate-400 bg-[#060c1b]/80">
                <th className="py-3.5 px-5 w-16">Место</th>
                <th className="py-3.5 px-4">Игрок</th>
                <th className="py-3.5 px-4">Лучший дроп за всё время</th>
                <th className="py-3.5 px-4 text-right">Открыто кейсов</th>
                <th className="py-3.5 px-5 text-right">Баланс</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-500/15 text-sm">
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
                        isMe ? 'bg-blue-500/15' : 'hover:bg-cyan-500/[0.05]'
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

                      <td className="py-3.5 px-4">
                        <NicknameBadge
                          nickname={row.nickname}
                          frameId={row.activeFrame}
                          isMe={isMe}
                        />
                      </td>

                      <td className="py-3.5 px-4">
                        {row.bestItemTitle && bestStyle ? (
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-semibold ${bestStyle.textClass}`}>
                              {row.bestItemTitle}
                            </span>
                            {row.bestItemPrice !== undefined && row.bestItemPrice > 0 && (
                              <span className="font-mono-num text-[11px] text-slate-400">
                                ({row.bestItemPrice.toLocaleString('ru-RU')} 🪙)
                              </span>
                            )}
                          </div>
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
