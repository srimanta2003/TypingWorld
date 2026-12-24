import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

type Period = 'daily' | 'weekly' | 'monthly' | 'all-time';

interface Entry {
  rank: number;
  userId: number;
  username: string;
  wpm: number;
  accuracy: number;
  tests: number;
}

const PERIODS: Array<{ id: Period; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'all-time', label: 'All Time' },
];

export const LeaderboardPage: React.FC = () => {
  const { bundle, navigate } = useApp();
  const [period, setPeriod] = useState<Period>('daily');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/leaderboard/${period}`)
      .then((r) => r.json())
      .then((data: { entries?: Entry[] }) => {
        if (active) setEntries(data.entries ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period]);

  const myRow = bundle?.user ? entries.find((e) => e.userId === bundle.user.id) : null;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">Global Leaderboard</h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            Verified typing test scores ranked fairly across periods.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5" role="tablist">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                period === p.id
                  ? 'bg-white dark:bg-[#121B28] text-[#0F172A] dark:text-[#EDF2F7] shadow-sm'
                  : 'text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {myRow && (
        <div className="mt-6 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-5 py-3 flex items-center justify-between text-sm">
          <span className="font-medium text-[#0F172A] dark:text-[#EDF2F7]">Your {period} ranking</span>
          <span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#EDF2F7]">
            #{myRow.rank} · {myRow.wpm} WPM · {myRow.accuracy}% acc
          </span>
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] overflow-x-auto">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded bg-black/5 dark:bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Trophy className="w-8 h-8 mx-auto text-[#475569] dark:text-[#8B9EB3] opacity-60" />
            <p className="text-sm font-medium text-[#0F172A] dark:text-[#EDF2F7] mt-3">No verified scores yet for this period</p>
            <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1">
              Sign in and finish a typing test to claim the first spot on the board.
            </p>
            <button
              type="button"
              onClick={() => navigate('test')}
              className="mt-5 px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Take a Typing Test
            </button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-900/10 dark:border-[#1E2C3E] text-xs text-[#475569] dark:text-[#8B9EB3]">
                <th className="py-3.5 px-5 font-medium">Rank</th>
                <th className="py-3.5 px-5 font-medium">Typist</th>
                <th className="py-3.5 px-5 font-medium text-right">Best WPM</th>
                <th className="py-3.5 px-5 font-medium text-right">Avg Accuracy</th>
                <th className="py-3.5 px-5 font-medium text-right">Tests</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5 text-sm">
              {entries.map((row) => (
                <tr key={row.userId} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="py-3.5 px-5 font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#EDF2F7]">
                    {row.rank}
                  </td>
                  <td className="py-3.5 px-5 font-medium text-[#0F172A] dark:text-[#EDF2F7]">{row.username}</td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-[var(--accent-text)]">
                    {row.wpm}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">
                    {row.accuracy}%
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#475569] dark:text-[#8B9EB3]">
                    {row.tests}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
