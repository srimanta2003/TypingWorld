import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { TypingEngine } from '../components/TypingEngine';
import { authFetch } from '../lib/firebase';
import type { TypingResultPayload } from '../types';

interface DailyChallengeData {
  id: number;
  challengeDate: string;
  title: string;
  promptText: string;
  difficulty: string;
}

interface Standing {
  rank: number;
  userId: number;
  username: string;
  wpm: number;
  accuracy: number;
  durationSeconds: number;
  attempts: number;
}

export const DailyChallengePage: React.FC = () => {
  const { firebaseUser, bundle, openAuthModal, showToast } = useApp();
  const [challenge, setChallenge] = useState<DailyChallengeData | null>(null);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastScore, setLastScore] = useState<{ wpm: number; accuracy: number } | null>(null);

  useEffect(() => {
    fetch('/api/challenges/today')
      .then((r) => r.json())
      .then((data: { challenge?: DailyChallengeData; standings?: Standing[] }) => {
        setChallenge(data.challenge ?? null);
        setStandings(data.standings ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleComplete = async (result: TypingResultPayload) => {
    setLastScore({ wpm: result.wpm, accuracy: result.accuracy });
    if (!firebaseUser) {
      showToast(`Finished daily challenge: ${result.wpm} WPM! Sign in to rank on today's board.`, 'info');
      return;
    }
    const res = await authFetch('/api/challenges/today/submit', {
      method: 'POST',
      body: JSON.stringify({
        wpm: result.wpm,
        rawWpm: result.rawWpm,
        accuracy: result.accuracy,
        durationSeconds: result.durationSeconds,
        correctChars: result.correctChars,
        totalChars: result.totalChars,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { standings: Standing[] };
      setStandings(data.standings);
      showToast('Daily challenge score recorded.', 'success');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Could not submit score.', 'error');
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--accent-text)] flex items-center gap-1.5 font-medium">
            <Calendar className="w-3.5 h-3.5" />
            <span>UTC Challenge · {challenge?.challengeDate || 'Today'}</span>
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7] mt-1">
            {challenge?.title || 'Daily Challenge'}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            One shared passage for every typist today. Difficulty: {challenge?.difficulty || 'Standard'}.
          </p>
        </div>

        {bundle?.profile && (
          <div className="text-right">
            <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Current streak</p>
            <p className="text-2xl font-mono font-bold tabular-nums text-[var(--accent-text)]">
              {bundle.profile.currentStreak}d
            </p>
          </div>
        )}
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="h-48 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] animate-pulse" />
        ) : challenge ? (
          <TypingEngine
            initialMode="custom"
            overridePrompt={challenge.promptText}
            challengeMode
            onComplete={handleComplete}
          />
        ) : null}
      </div>

      {lastScore && !firebaseUser && (
        <div className="mt-5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-[#0F172A] dark:text-[#EDF2F7]">
            Score: <strong className="font-mono tabular-nums">{lastScore.wpm} WPM</strong> · {lastScore.accuracy}% accuracy
          </span>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
          >
            Sign in to submit to today's rankings
          </button>
        </div>
      )}

      {/* Daily Standings */}
      <div className="mt-10 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-900/10 dark:border-[#1E2C3E]">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Today's Standings</h2>
        </div>
        {standings.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#475569] dark:text-[#8B9EB3]">
            No submissions yet for today's UTC challenge. Be the first on the board!
          </p>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-900/10 dark:border-[#1E2C3E] text-xs text-[#475569] dark:text-[#8B9EB3]">
                <th className="py-3 px-5">Rank</th>
                <th className="py-3 px-5">Typist</th>
                <th className="py-3 px-5 text-right">WPM</th>
                <th className="py-3 px-5 text-right">Accuracy</th>
                <th className="py-3 px-5 text-right">Attempts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {standings.map((s) => (
                <tr key={s.userId}>
                  <td className="py-3 px-5 font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#EDF2F7]">{s.rank}</td>
                  <td className="py-3 px-5 font-medium text-[#0F172A] dark:text-[#EDF2F7]">{s.username}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-[var(--accent-text)]">{s.wpm}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">{s.accuracy}%</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#475569] dark:text-[#8B9EB3]">{s.attempts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
