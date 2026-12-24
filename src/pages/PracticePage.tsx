import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { TypingEngine } from '../components/TypingEngine';
import { UpgradeGate } from '../components/UpgradeGate';
import { authFetch, optionalAuthFetch } from '../lib/firebase';
import type { TypingResultPayload } from '../types';

const KEY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const FOCUS_MODES = [
  { id: 'weak-keys', label: 'Weak Keys' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'speed', label: 'Speed Training' },
  { id: 'accuracy', label: 'Accuracy Training' },
];

export const PracticePage: React.FC = () => {
  const { firebaseUser, bundle, showToast, refreshProfile } = useApp();
  const [focus, setFocus] = useState('weak-keys');
  const [promptText, setPromptText] = useState('');
  const [weakKeys, setWeakKeys] = useState<Array<{ key: string; errorRate: number; errors: number; total: number; avgMs: number }>>([]);
  const [usedToday, setUsedToday] = useState(0);
  const [limit, setLimit] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [gateBlocked, setGateBlocked] = useState(false);

  const loadDrill = async (nextFocus: string) => {
    setLoading(true);
    setGateBlocked(false);
    try {
      const res = await optionalAuthFetch(`/api/practice/exercises?focus=${encodeURIComponent(nextFocus)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          promptText: string;
          weakKeys: typeof weakKeys;
          usedToday: number;
          limit: number | null;
        };
        setPromptText(data.promptText);
        setWeakKeys(data.weakKeys || []);
        setUsedToday(data.usedToday ?? 0);
        setLimit(data.limit ?? null);
        if (nextFocus === 'weak-keys' && data.limit !== null && data.usedToday >= data.limit) {
          setGateBlocked(true);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDrill(focus);
  }, [focus, firebaseUser]);

  const weakMap = new Map(weakKeys.map((w) => [w.key.toLowerCase(), w]));

  const handleComplete = async (result: TypingResultPayload) => {
    showToast(`Practice drill complete — ${result.wpm} WPM at ${result.accuracy}% accuracy.`, 'success');
    if (firebaseUser) {
      const res = await authFetch('/api/practice/session', {
        method: 'POST',
        body: JSON.stringify({
          focusType: focus,
          targetKeys: weakKeys.slice(0, 4).map((w) => w.key),
          wpm: result.wpm,
          accuracy: result.accuracy,
          durationSeconds: result.durationSeconds,
        }),
      });
      if (res.status === 403) {
        setGateBlocked(true);
      }
      await refreshProfile();
      await loadDrill(focus);
    } else {
      void loadDrill(focus);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">Smart Practice</h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            Weak-key detection and targeted exercises derived from your real typing history.
          </p>
        </div>
        {firebaseUser && limit !== null && (
          <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#8B9EB3]">
            Daily smart drills: {usedToday} / {limit} ({bundle?.subscription?.isPro ? 'Pro' : 'Free'})
          </p>
        )}
      </div>

      {/* Mode Selector */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Practice focus">
          {FOCUS_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={focus === m.id}
              onClick={() => setFocus(m.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                focus === m.id
                  ? 'font-semibold'
                  : 'border border-slate-900/10 dark:border-[#1E2C3E] text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
              }`}
              style={focus === m.id ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadDrill(focus)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> New Drill
        </button>
      </div>

      {/* Active Drill */}
      <div className="mt-8">
        {gateBlocked ? (
          <UpgradeGate
            title="Daily smart practice limit reached"
            description="You have used today's included Free weak-key drills. Upgrade to TypingWorld Pro for unlimited personalized drills and advanced error reports."
          />
        ) : loading ? (
          <div className="h-52 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] animate-pulse" />
        ) : (
          <TypingEngine
            initialMode="custom"
            overridePrompt={promptText}
            challengeMode
            onComplete={handleComplete}
          />
        )}
      </div>

      {/* Weak-Key Keyboard Heatmap */}
      <div className="mt-10 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Key Accuracy Heatmap</h2>
            <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-0.5">
              {firebaseUser
                ? weakKeys.length
                  ? 'Highlights based on your recorded error rates.'
                  : 'Complete a few saved tests to populate your personal key heatmap.'
                : 'Sign in to analyze your historical weak keys across sessions.'}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#475569] dark:text-[#8B9EB3]">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-emerald-500/40" /> Steady</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-sky-500/50" /> Watch</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-red-500/60" /> Focus</span>
          </div>
        </div>

        <div className="space-y-2 max-w-2xl mx-auto">
          {KEY_ROWS.map((row, idx) => (
            <div key={idx} className="flex justify-center gap-1.5 sm:gap-2">
              {row.map((k) => {
                const stat = weakMap.get(k);
                let tone = 'bg-black/[0.04] dark:bg-white/[0.05] text-[#0F172A] dark:text-[#EDF2F7] border-slate-900/10 dark:border-[#1E2C3E]';
                if (stat) {
                  if (stat.errorRate >= 15) {
                    tone = 'bg-red-500/20 text-red-500 dark:text-red-300 border-red-500/40';
                  } else if (stat.errorRate >= 5) {
                    tone = 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40';
                  } else {
                    tone = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/35';
                  }
                }
                return (
                  <div
                    key={k}
                    title={stat ? `${k.toUpperCase()}: ${stat.errorRate}% error rate (${stat.errors}/${stat.total})` : `${k.toUpperCase()}: No data yet`}
                    className={`w-9 h-10 sm:w-12 sm:h-12 rounded-lg border flex flex-col items-center justify-center font-mono text-sm uppercase ${tone}`}
                  >
                    <span>{k}</span>
                    {stat && <span className="text-[10px] tabular-nums opacity-80">{Math.round(stat.errorRate)}%</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
