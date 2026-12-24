import React, { useState } from 'react';
import { Sparkles, Play } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { authFetch } from '../lib/firebase';
import { extractWeakKeys } from '../utils/typingMath';

interface CoachAnalysis {
  headline: string;
  summary: string;
  weakKeyInsights: string[];
  recommendedDrills: Array<{ title: string; duration: string; instruction: string }>;
  practiceParagraph: string;
  weeklyPlan: string[];
}

export const CoachPage: React.FC = () => {
  const { firebaseUser, bundle, openAuthModal, setPendingCustomText, setPendingMode, navigate, refreshProfile, showToast } = useApp();
  const [prompt, setPrompt] = useState('');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [loadingDrill, setLoadingDrill] = useState(false);
  const [analysis, setAnalysis] = useState<CoachAnalysis | null>(null);
  const [generatedDrill, setGeneratedDrill] = useState<{ title: string; paragraph: string; tip: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const weakKeys = extractWeakKeys(bundle?.stats?.weakKeyCounts ?? {}, 6);

  const runAnalysis = async () => {
    if (!firebaseUser) {
      openAuthModal('login');
      return;
    }
    setLoadingAnalysis(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify({ prompt: prompt.trim() || undefined }),
      });
      const data = (await res.json()) as { analysis?: CoachAnalysis; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not run AI analysis.');
        return;
      }
      setAnalysis(data.analysis ?? null);
      void refreshProfile();
    } catch {
      setError('Network error while contacting AI Coach.');
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const runPracticeGen = async () => {
    if (!firebaseUser) {
      openAuthModal('login');
      return;
    }
    setLoadingDrill(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/generate-practice', {
        method: 'POST',
        body: JSON.stringify({
          weakKeys: weakKeys.map((w) => w.key),
          difficulty,
          goal: prompt.trim() || 'balanced speed and high accuracy',
        }),
      });
      const data = (await res.json()) as { drill?: { title: string; paragraph: string; tip: string }; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not generate practice passage.');
        return;
      }
      setGeneratedDrill(data.drill ?? null);
      void refreshProfile();
    } catch {
      setError('Network error while generating passage.');
    } finally {
      setLoadingDrill(false);
    }
  };

  const launchParagraph = (text: string) => {
    setPendingCustomText(text);
    setPendingMode('custom');
    navigate('test');
    showToast('Loaded custom AI Coach passage.', 'info');
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--accent-text)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> TypingWorld AI Coach
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7] mt-1">
            Personalized Coaching
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            Server-side performance analysis built strictly from your recorded WPM, accuracy, and weak keys.
          </p>
        </div>

        {bundle?.usage && (
          <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#8B9EB3]">
            Today's AI requests: {bundle.usage.aiUsedToday} / {bundle.usage.aiLimit} ({bundle.subscription.isPro ? 'Pro' : 'Free'})
          </p>
        )}
      </div>

      {/* Input Card */}
      <div className="mt-8 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-4">
        {!firebaseUser ? (
          <div className="text-center py-6">
            <p className="text-sm text-[#475569] dark:text-[#8B9EB3]">
              Sign in so the AI Coach can analyze your actual saved typing history and weak keys.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="mt-4 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Sign In to Use AI Coach
            </button>
          </div>
        ) : (
          <>
            <div className="grid sm:grid-cols-3 gap-4 pb-4 border-b border-slate-900/10 dark:border-[#1E2C3E] text-sm">
              <div>
                <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Average WPM</p>
                <p className="font-mono font-semibold tabular-nums text-lg text-[#0F172A] dark:text-[#EDF2F7]">
                  {bundle?.stats?.avgWpm ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Average Accuracy</p>
                <p className="font-mono font-semibold tabular-nums text-lg text-[#0F172A] dark:text-[#EDF2F7]">
                  {bundle?.stats?.avgAccuracy ?? 0}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Top Weak Keys</p>
                <p className="font-mono font-semibold uppercase text-lg text-[var(--accent-text)]">
                  {weakKeys.length ? weakKeys.slice(0, 4).map((w) => w.key).join(', ') : 'None yet'}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-3">
              <div className="sm:col-span-3">
                <label htmlFor="coach-prompt" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">
                  Coaching goal or focus (optional)
                </label>
                <input
                  id="coach-prompt"
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Example: Help me pass 80 WPM while keeping accuracy above 97%"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7]"
                />
              </div>
              <div>
                <label htmlFor="coach-diff" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">
                  Drill difficulty
                </label>
                <select
                  id="coach-diff"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-white dark:bg-[#121B28] text-sm text-[#0F172A] dark:text-[#EDF2F7]"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                disabled={loadingAnalysis}
                onClick={runAnalysis}
                className="px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {loadingAnalysis ? 'Analyzing...' : 'Analyze My Performance'}
              </button>
              <button
                type="button"
                disabled={loadingDrill}
                onClick={runPracticeGen}
                className="px-5 py-2.5 rounded-lg text-sm font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
              >
                {loadingDrill ? 'Generating...' : 'Generate Practice Paragraph'}
              </button>
            </div>
          </>
        )}

        {error && <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-3.5 py-2.5">{error}</p>}
      </div>

      {/* Generated Paragraph */}
      {generatedDrill && (
        <div className="mt-6 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#0F172A] dark:text-[#EDF2F7]">{generatedDrill.title}</h2>
            <button
              type="button"
              onClick={() => launchParagraph(generatedDrill.paragraph)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Play className="w-3.5 h-3.5" /> Practice This
            </button>
          </div>
          <p className="mt-3 font-mono text-sm leading-relaxed text-[#0F172A] dark:text-[#EDF2F7] bg-black/[0.03] dark:bg-white/[0.03] p-4 rounded-xl">
            {generatedDrill.paragraph}
          </p>
          <p className="mt-3 text-xs text-[#475569] dark:text-[#8B9EB3]">Tip: {generatedDrill.tip}</p>
        </div>
      )}

      {/* Full Analysis Output */}
      {analysis && (
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">{analysis.headline}</h2>
            <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2 leading-relaxed">{analysis.summary}</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Weak-Key Insights</h3>
              <ul className="mt-3 space-y-2 text-sm text-[#475569] dark:text-[#8B9EB3]">
                {analysis.weakKeyInsights.map((ins, i) => (
                  <li key={i}>• {ins}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Recommended Drills</h3>
              <div className="mt-3 space-y-3">
                {analysis.recommendedDrills.map((d, i) => (
                  <div key={i} className="text-sm">
                    <p className="font-medium text-[#0F172A] dark:text-[#EDF2F7]">
                      {d.title} <span className="text-xs font-mono text-[#475569] dark:text-[#8B9EB3]">· {d.duration}</span>
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-0.5">{d.instruction}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Suggested Practice Paragraph</h3>
              <button
                type="button"
                onClick={() => launchParagraph(analysis.practiceParagraph)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Play className="w-3.5 h-3.5" /> Type This Now
              </button>
            </div>
            <p className="mt-3 font-mono text-sm leading-relaxed text-[#0F172A] dark:text-[#EDF2F7]">{analysis.practiceParagraph}</p>
          </div>

          {analysis.weeklyPlan.length > 0 && (
            <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">7-Day Training Plan</h3>
              <ol className="mt-3 space-y-2 text-sm text-[#475569] dark:text-[#8B9EB3]">
                {analysis.weeklyPlan.map((step, i) => (
                  <li key={i}>
                    <span className="font-mono text-[var(--accent-text)] mr-2">D{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
