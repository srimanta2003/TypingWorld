import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Crown } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { authFetch } from '../lib/firebase';
import type { TypingResultPayload } from '../types';

export const DashboardPage: React.FC = () => {
  const { firebaseUser, bundle, openAuthModal, navigate } = useApp();
  const [daysFilter, setDaysFilter] = useState<number>(30);
  const [history, setHistory] = useState<TypingResultPayload[]>([]);
  const [limitApplied, setLimitApplied] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    const q = daysFilter > 0 ? `?days=${daysFilter}` : '';
    authFetch(`/api/typing/history${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { results?: TypingResultPayload[]; limitApplied?: number | null } | null) => {
        if (data) {
          setHistory(data.results ?? []);
          setLimitApplied(data.limitApplied ?? null);
        }
      })
      .finally(() => setLoading(false));
  }, [daysFilter, firebaseUser]);

  if (!firebaseUser) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="text-3xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">Personal Dashboard</h1>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2">
          Sign in to track your WPM trends, accuracy averages, streaks, history, and achievements.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="mt-6 px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Sign In
        </button>
      </section>
    );
  }

  const isPro = Boolean(bundle?.subscription?.isPro);
  const chartData = [...history]
    .reverse()
    .map((r, i) => ({
      idx: i + 1,
      wpm: r.wpm,
      accuracy: r.accuracy,
    }));

  const stats = bundle?.stats;
  const totalMinutes = Math.round((stats?.totalTypingSeconds ?? 0) / 60);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--accent-text)] flex items-center gap-1.5">
            {isPro && <Crown className="w-3.5 h-3.5" />}
            <span>{isPro ? 'TypingWorld Pro' : 'Free Plan'}</span>
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7] mt-0.5">
            Welcome, {bundle?.profile?.fullName || bundle?.profile?.username || 'Typist'}
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5" role="tablist">
          {[
            { d: 7, l: '7 days' },
            { d: 30, l: '30 days' },
            { d: 90, l: '90 days' },
            { d: 0, l: 'All time' },
          ].map((opt) => (
            <button
              key={opt.d}
              type="button"
              role="tab"
              aria-selected={daysFilter === opt.d}
              onClick={() => setDaysFilter(opt.d)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                daysFilter === opt.d
                  ? 'bg-white dark:bg-[#121B28] text-[#0F172A] dark:text-[#EDF2F7] shadow-sm'
                  : 'text-[#475569] dark:text-[#8B9EB3]'
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Personal Best</p>
          <p className="text-3xl font-mono font-bold tabular-nums text-[var(--accent-text)] mt-1">{stats?.bestWpm ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Average WPM</p>
          <p className="text-3xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{stats?.avgWpm ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Avg Accuracy</p>
          <p className="text-3xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{stats?.avgAccuracy ?? 0}%</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Total Tests</p>
          <p className="text-3xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{stats?.totalTests ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Typing Time</p>
          <p className="text-3xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{totalMinutes}m</p>
        </div>
      </div>

      {/* Progress Chart */}
      <div className="mt-8 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
        <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7] mb-4">Speed & Accuracy Trend</h2>
        {chartData.length < 2 ? (
          <div className="h-56 flex flex-col items-center justify-center text-center">
            <p className="text-sm text-[#475569] dark:text-[#8B9EB3]">Complete at least 2 typing tests to see your progression chart.</p>
            <button
              type="button"
              onClick={() => navigate('test')}
              className="mt-4 px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Start a Test
            </button>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,160,171,0.18)" />
                <XAxis dataKey="idx" tick={{ fontSize: 12, fill: '#8B9EB3' }} />
                <YAxis tick={{ fontSize: 12, fill: '#8B9EB3' }} />
                <Tooltip contentStyle={{ backgroundColor: '#121B28', borderColor: 'rgba(255,255,255,0.12)', borderRadius: 10, color: '#EDF2F7' }} />
                <Area type="monotone" dataKey="wpm" stroke="#2DD4BF" strokeWidth={2.5} fill="#2DD4BF" fillOpacity={0.18} name="WPM" />
                <Area type="monotone" dataKey="accuracy" stroke="#10B981" strokeWidth={2} fill="#10B981" fillOpacity={0.08} name="Accuracy %" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Results Table */}
      <div className="mt-8 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-900/10 dark:border-[#1E2C3E] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Recent Results</h2>
          {limitApplied !== null && (
            <button
              type="button"
              onClick={() => navigate('pricing')}
              className="text-xs text-[var(--accent-text)] hover:underline cursor-pointer"
            >
              Showing last {limitApplied} (Free) · Upgrade for unlimited history
            </button>
          )}
        </div>
        {loading ? (
          <div className="p-8 text-sm text-[#475569] dark:text-[#8B9EB3]">Loading results...</div>
        ) : history.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#475569] dark:text-[#8B9EB3]">No saved results yet.</p>
        ) : (
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-900/10 dark:border-[#1E2C3E] text-xs text-[#475569] dark:text-[#8B9EB3]">
                <th className="py-3 px-5">Mode</th>
                <th className="py-3 px-5 text-right">WPM</th>
                <th className="py-3 px-5 text-right">Raw</th>
                <th className="py-3 px-5 text-right">Accuracy</th>
                <th className="py-3 px-5 text-right">Duration</th>
                <th className="py-3 px-5 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {history.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-5 capitalize font-medium text-[#0F172A] dark:text-[#EDF2F7]">{r.mode}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-[var(--accent-text)]">{r.wpm}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#475569] dark:text-[#8B9EB3]">{r.rawWpm}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">{r.accuracy}%</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#475569] dark:text-[#8B9EB3]">{r.durationSeconds}s</td>
                  <td className="py-3 px-5 text-right font-mono text-xs text-[#475569] dark:text-[#8B9EB3]">
                    {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Achievements Strip */}
      <div className="mt-8 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Achievements</h2>
          <button type="button" onClick={() => navigate('profile')} className="text-xs text-[var(--accent-text)] hover:underline cursor-pointer">
            View all
          </button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(bundle?.achievements ?? []).slice(0, 4).map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 ${
                a.unlocked
                  ? 'border-[var(--accent)]/40 bg-[var(--accent)]/5'
                  : 'border-slate-900/10 dark:border-[#1E2C3E] opacity-65'
              }`}
            >
              <Award className={`w-4 h-4 ${a.unlocked ? 'text-[var(--accent-text)]' : 'text-[#475569]'}`} />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#EDF2F7] mt-2">{a.title}</p>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-0.5">{a.unlocked ? 'Unlocked' : 'Locked'}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
