import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bookmark, RotateCcw, Share2, Target, Award } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { authFetch } from '../lib/firebase';

export const ResultsPage: React.FC = () => {
  const { lastResult, navigate, firebaseUser, openAuthModal, setPendingCustomText, setPendingMode, setLastResult, showToast, refreshProfile } = useApp();
  const [saving, setSaving] = useState(false);

  if (!lastResult) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">No test result yet</h1>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2">
          Complete a typing test to view your WPM curve, accuracy, consistency, and error breakdown.
        </p>
        <button
          type="button"
          onClick={() => navigate('test')}
          className="mt-6 px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Start Typing Test
        </button>
      </section>
    );
  }

  const errorEntries = Object.entries(lastResult.errorKeys || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, count]) => ({ key: key.toUpperCase(), errors: count }));

  const handleSave = async () => {
    if (!firebaseUser) {
      openAuthModal('login');
      return;
    }
    if (lastResult.saved) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/typing/results', {
        method: 'POST',
        body: JSON.stringify({
          mode: lastResult.mode,
          durationSeconds: lastResult.durationSeconds,
          configuredDuration: lastResult.configuredDuration,
          wpm: lastResult.wpm,
          rawWpm: lastResult.rawWpm,
          accuracy: lastResult.accuracy,
          cpm: lastResult.cpm,
          consistency: lastResult.consistency,
          correctChars: lastResult.correctChars,
          incorrectChars: lastResult.incorrectChars,
          extraChars: lastResult.extraChars,
          missedChars: lastResult.missedChars,
          totalChars: lastResult.totalChars,
          wpmHistory: lastResult.wpmHistory,
          errorKeys: lastResult.errorKeys,
          keyTimings: lastResult.keyTimings,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { result: { id: number }; newlyUnlocked?: string[] };
        setLastResult({ ...lastResult, id: data.result.id, saved: true, newlyUnlocked: data.newlyUnlocked });
        showToast('Result saved to your dashboard.', 'success');
        void refreshProfile();
      } else {
        const err = (await res.json()) as { error?: string };
        showToast(err.error || 'Could not save result.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    const text = `TypingWorld — ${lastResult.wpm} WPM | ${lastResult.accuracy}% accuracy | ${lastResult.consistency}% consistency (${lastResult.mode}, ${lastResult.durationSeconds}s)`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Result summary copied to clipboard.', 'success');
    } catch {
      showToast(text, 'info');
    }
  };

  const handlePracticeMistakes = () => {
    const weak = errorEntries.map((e) => e.key.toLowerCase()).slice(0, 4);
    if (weak.length === 0) {
      navigate('practice');
      return;
    }
    const drill = `Focus keys: ${weak.join(' ')} — practice steady rhythm with ${weak.join(', ')} until accuracy climbs above 98 percent across calm repeated sets.`;
    setPendingCustomText(drill);
    setPendingMode('custom');
    navigate('test');
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-900/10 dark:border-[#1E2C3E]">
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3] capitalize">
            {lastResult.mode} mode · {lastResult.durationSeconds}s duration · {lastResult.saved ? 'Saved to profile' : 'Guest result'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7] mt-1">
            Test Results
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('test')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <RotateCcw className="w-4 h-4" /> Try Again
          </button>
          <button
            type="button"
            onClick={handlePracticeMistakes}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <Target className="w-4 h-4" /> Practice Mistakes
          </button>
          {!lastResult.saved && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
            >
              <Bookmark className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Result'}
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" /> Share
          </button>
        </div>
      </div>

      {lastResult.newlyUnlocked && lastResult.newlyUnlocked.length > 0 && (
        <div className="mt-6 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-5 py-3.5 flex items-center gap-3 text-sm text-[#0F172A] dark:text-[#EDF2F7]">
          <Award className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
          <span>Unlocked achievement: <strong>{lastResult.newlyUnlocked.join(', ')}</strong></span>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Final WPM</p>
          <p className="text-4xl font-mono font-bold tabular-nums text-[var(--accent-text)] mt-1">{lastResult.wpm}</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Accuracy</p>
          <p className="text-4xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{lastResult.accuracy}%</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Raw WPM</p>
          <p className="text-4xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{lastResult.rawWpm}</p>
        </div>
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Consistency</p>
          <p className="text-4xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{lastResult.consistency}%</p>
        </div>
      </div>

      {/* Detailed Character Breakdown */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-4 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">CPM</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-0.5">{lastResult.cpm}</p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Correct</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-emerald-500 mt-0.5">{lastResult.correctChars}</p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Incorrect</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-red-500 mt-0.5">{lastResult.incorrectChars}</p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Extra</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-sky-600 dark:text-sky-300 mt-0.5">{lastResult.extraChars}</p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Missed</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#475569] dark:text-[#8B9EB3] mt-0.5">{lastResult.missedChars}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="mt-8 grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7] mb-4">WPM & Raw Progression</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={lastResult.wpmHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,160,171,0.18)" />
                <XAxis dataKey="second" tick={{ fontSize: 12, fill: '#8B9EB3' }} unit="s" />
                <YAxis tick={{ fontSize: 12, fill: '#8B9EB3' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#121B28', borderColor: 'rgba(255,255,255,0.12)', borderRadius: 10, color: '#EDF2F7' }}
                />
                <Area type="monotone" dataKey="raw" stroke="#8B9EB3" fill="#8B9EB3" fillOpacity={0.1} name="Raw WPM" />
                <Area type="monotone" dataKey="wpm" stroke="#2DD4BF" strokeWidth={2.5} fill="#2DD4BF" fillOpacity={0.2} name="WPM" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7] mb-4">Error Keys</h2>
          {errorEntries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#475569] dark:text-[#8B9EB3] text-center">
              Zero key mistakes recorded in this session.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={errorEntries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,160,171,0.18)" />
                  <XAxis dataKey="key" tick={{ fontSize: 12, fill: '#8B9EB3' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#8B9EB3' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#121B28', borderColor: 'rgba(255,255,255,0.12)', borderRadius: 10, color: '#EDF2F7' }}
                  />
                  <Bar dataKey="errors" fill="#EF4444" radius={[6, 6, 0, 0]} name="Errors" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigate('test')}
          className="px-5 py-2.5 rounded-lg text-sm font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
        >
          New Test
        </button>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="px-5 py-2.5 rounded-lg text-sm font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
        >
          View Dashboard
        </button>
      </div>
    </section>
  );
};
