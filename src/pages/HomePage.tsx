import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, ChevronDown, Keyboard, Minus, Sparkles, Target, Trophy } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { TypingEngine } from '../components/TypingEngine';
import type { TypingResultPayload } from '../types';

const STUDIO_KEYBOARD_IMG = '/src/assets/images/teal_studio_keyboard_1798120764242.jpg';
const KEYCAP_MACRO_IMG = '/src/assets/images/teal_keycap_macro_1798120765669.jpg';
const WORKSPACE_IMG = '/src/assets/images/modern_blue_workspace_1798120769471.jpg';

const PLAN_MATRIX: Array<{ feature: string; free: string | boolean; pro: string | boolean }> = [
  { feature: 'Typing tests (15s, 30s, 60s, 120s)', free: 'Unlimited', pro: 'Unlimited + custom' },
  { feature: 'Saved result history', free: 'Last 10 sessions', pro: 'Unlimited retention' },
  { feature: 'Weak-key intelligence & drills', free: 'Basic overview', pro: 'Unlimited targeted drills' },
  { feature: 'Multiplayer races & leaderboards', free: true, pro: true },
  { feature: 'Daily UTC Challenge', free: true, pro: true },
  { feature: 'AI Typing Coach (Gemini)', free: 'Fair daily limit', pro: 'Expanded plans & 7-day drills' },
  { feature: 'Pro accent palettes & monospace fonts', free: false, pro: true },
  { feature: 'Pro badge & profile flair', free: false, pro: true },
];

const FAQS = [
  {
    q: 'Do I need an account to take a typing test?',
    a: 'No. Anyone can run full typing tests, view detailed charts, join public multiplayer races, and practice as a guest. Create a free account to save results, track weak keys, and unlock achievements.',
  },
  {
    q: 'What stays free forever on TypingWorld?',
    a: 'Unlimited typing tests (15s, 30s, 60s, 120s), core modes, public leaderboards, daily challenges, basic multiplayer races, and your last 10 saved results remain free with zero paywall on essentials.',
  },
  {
    q: 'How are WPM, Raw WPM, and Accuracy calculated?',
    a: 'TypingWorld uses standard formulas: WPM = Correct chars ÷ 5 ÷ minutes, Raw WPM = Total typed chars ÷ 5 ÷ minutes, CPM = Correct chars ÷ minutes, and Accuracy = Correct ÷ Total typed × 100.',
  },
  {
    q: 'What happens to my data if my Pro subscription ends?',
    a: 'Your typing history is never deleted. If a Pro subscription expires or is cancelled, your account transitions back to Free while keeping your previous records safe.',
  },
  {
    q: 'How does the AI Typing Coach protect privacy and usage?',
    a: 'All Gemini AI requests run strictly on our backend server using only your aggregated performance metrics—never exposing API keys to the browser—and enforce fair daily limits per plan.',
  },
];

export const HomePage: React.FC = () => {
  const { navigate, setLastResult } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handlePreviewComplete = (result: TypingResultPayload) => {
    setLastResult(result);
    navigate('results');
  };

  return (
    <div className="w-full">
      {/* Typing-First Hero — Live Engine Immediately Above the Fold */}
      <section className="relative overflow-hidden border-b border-slate-900/10 dark:border-[#1E2C3E]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full opacity-20 dark:opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(ellipse at center, var(--accent) 0%, transparent 70%)' }}
        />

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-16">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="text-center max-w-3xl mx-auto"
          >
            <p className="text-xs font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--accent-text)' }}>
              Test · Improve · Compete
            </p>
            <h1 className="mt-3 text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#0F172A] dark:text-[#EDF2F7] text-balance">
              Master Your Typing. Unlock Your Potential.
            </h1>
            <p className="mt-3.5 text-sm sm:text-base text-[#475569] dark:text-[#8B9EB3] max-w-2xl mx-auto leading-relaxed">
              Test your speed, pinpoint weak keys, race typists live, and train with focused feedback—right from the first keystroke below.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('test')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <span>Start Typing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('pricing')}
                className="px-5 py-2.5 rounded-lg text-sm font-semibold border border-slate-900/15 dark:border-[#1E2C3E] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-[#121B28] transition-colors cursor-pointer"
              >
                Explore Pro
              </button>
            </div>
          </motion.div>

          {/* Embedded Interactive Typing Preview */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8"
          >
            <TypingEngine compact onComplete={handlePreviewComplete} />
          </motion.div>

          {/* Architectural Specification Strip (no fabricated vanity stats) */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-7 border-t border-slate-900/10 dark:border-[#1E2C3E]">
            <div>
              <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">8 modes</p>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1">Time, Words, Quote, Custom & more</p>
            </div>
            <div>
              <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">Real-time</p>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1">Socket.IO server-validated races</p>
            </div>
            <div>
              <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">26 keys</p>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1">Per-key error & speed tracking</p>
            </div>
            <div>
              <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">₹0 / ₹149</p>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1">Generous Free, optional Pro</p>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Interior Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--accent-text)' }}>
              Inside the Studio
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7] text-balance">
              Engineered for calm focus, sharp drills, and fair races.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('test')}
            className="text-sm font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            Open full workspace →
          </button>
        </div>

        <div className="mt-10 grid lg:grid-cols-12 gap-5">
          {/* Wide Hero Bento Card — Precision Testing */}
          <article className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-slate-900/10 dark:border-[#1E2C3E] bg-[#121B28] min-h-[320px] flex flex-col justify-end">
            <img
              src={STUDIO_KEYBOARD_IMG}
              alt="Frosted slate mechanical keyboard in a calm midnight-teal studio"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/65 to-[#0B111A]/10" />
            <div className="relative p-7 text-[#EDF2F7]">
              <Keyboard className="w-5 h-5 text-[#5EEAD4]" />
              <h3 className="text-2xl font-bold mt-3">01. Precision Testing</h3>
              <p className="text-sm text-[#CBD5E1] mt-2 max-w-lg leading-relaxed">
                Switch effortlessly between 15s sprints, word counts, quotes, punctuation, numbers, or custom passages with exact WPM, Raw, CPM, and consistency curves.
              </p>
              <button
                type="button"
                onClick={() => navigate('test')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#5EEAD4] hover:underline cursor-pointer"
              >
                Launch test <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>

          {/* Tall Side Bento Card — Smart Practice & Keycap Macro */}
          <article className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] flex flex-col">
            <div className="h-48 sm:h-52 overflow-hidden bg-[#121B28]">
              <img
                src={KEYCAP_MACRO_IMG}
                alt="Macro view of matte charcoal-blue keycaps with frosted teal accent key"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#0F172A] dark:text-[#EDF2F7]">
                  <Target className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  <h3 className="text-xl font-bold">02. Weak-Key Practice</h3>
                </div>
                <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2 leading-relaxed">
                  Every saved session maps your slowest and most mistyped characters so practice targets real bottlenecks instead of random text.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('practice')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                Open smart practice <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>

          {/* Lower Left Bento Card — AI Typing Coach */}
          <article className="lg:col-span-5 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-7 flex flex-col justify-between">
            <div>
              <Sparkles className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
              <h3 className="text-xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-3">03. AI Typing Coach</h3>
              <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2 leading-relaxed">
                Analyze your aggregated speed, accuracy, and consistency on our backend to receive actionable drills and a structured 7-day plan powered by Gemini.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-900/10 dark:border-[#1E2C3E] flex items-center justify-between">
              <span className="text-xs font-mono text-[#475569] dark:text-[#8B9EB3]">Server-side · Privacy first</span>
              <button
                type="button"
                onClick={() => navigate('coach')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--accent-text)' }}
              >
                Visit coach <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>

          {/* Lower Right Wide Bento Card — Multiplayer Arena & Workspace Photo */}
          <article className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-slate-900/10 dark:border-[#1E2C3E] bg-[#121B28] min-h-[260px] flex flex-col justify-end">
            <img
              src={WORKSPACE_IMG}
              alt="Minimalist Scandinavian twilight workspace with clean twin typing desks"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B111A]/95 via-[#0B111A]/70 to-[#0B111A]/25" />
            <div className="relative p-7 text-[#EDF2F7] max-w-xl">
              <Trophy className="w-5 h-5 text-[#5EEAD4]" />
              <h3 className="text-2xl font-bold mt-3">04. Live Arena & Daily Challenge</h3>
              <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed">
                Race friends in private rooms, jump into public Socket.IO matchmaking, and climb global boards on the same UTC daily prompt.
              </p>
              <div className="mt-5 flex flex-wrap gap-5">
                <button
                  type="button"
                  onClick={() => navigate('multiplayer')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5EEAD4] hover:underline cursor-pointer"
                >
                  Enter arena <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('daily')}
                  className="text-sm font-medium text-[#EDF2F7]/90 hover:text-white hover:underline cursor-pointer"
                >
                  Today&apos;s challenge
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Free vs Pro Comparison Matrix */}
      <section className="border-y border-slate-900/10 dark:border-[#1E2C3E] bg-slate-900/[0.025] dark:bg-[#0E1622] py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--accent-text)' }}>
                Transparent Pricing
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">
                Free vs Pro, side by side
              </h2>
            </div>
            <p className="text-sm text-[#475569] dark:text-[#8B9EB3] max-w-sm">
              Core typing stays free forever. Upgrade to Pro for ₹149/month or ₹999/year when you want full history and deep training tools.
            </p>
          </div>

          <div className="mt-10 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-[#1E2C3E]">
                  <th className="py-4 px-6 text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-[#8B9EB3]">
                    Capability
                  </th>
                  <th className="py-4 px-6 text-sm font-bold text-[#0F172A] dark:text-[#EDF2F7] w-44">
                    Free <span className="block text-xs font-mono font-normal text-[#475569] dark:text-[#8B9EB3] mt-0.5">₹0 forever</span>
                  </th>
                  <th className="py-4 px-6 text-sm font-bold text-[#0F172A] dark:text-[#EDF2F7] w-52 bg-[var(--accent)]/[0.06]">
                    Pro <span className="block text-xs font-mono font-normal mt-0.5" style={{ color: 'var(--accent-text)' }}>₹149/mo · ₹999/yr</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/10 dark:divide-[#1E2C3E] text-sm">
                {PLAN_MATRIX.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-3.5 px-6 text-[#0F172A] dark:text-[#EDF2F7] font-medium">{row.feature}</td>
                    <td className="py-3.5 px-6 text-[#475569] dark:text-[#8B9EB3]">
                      {typeof row.free === 'boolean' ? (
                        row.free ? (
                          <Check className="w-4 h-4 text-[#475569] dark:text-[#8B9EB3]" aria-label="Included" />
                        ) : (
                          <Minus className="w-4 h-4 text-[#475569]/40 dark:text-[#8B9EB3]/40" aria-label="Not included" />
                        )
                      ) : (
                        row.free
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-[#0F172A] dark:text-[#EDF2F7] bg-[var(--accent)]/[0.06]">
                      {typeof row.pro === 'boolean' ? (
                        row.pro ? (
                          <Check className="w-4 h-4" style={{ color: 'var(--accent-text)' }} aria-label="Included" />
                        ) : (
                          <Minus className="w-4 h-4 text-[#475569]/40" aria-label="Not included" />
                        )
                      ) : (
                        <span className="font-medium">{row.pro}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-5 border-t border-slate-900/10 dark:border-[#1E2C3E] flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate('test')}
                className="px-5 py-2.5 rounded-lg text-sm font-semibold border border-slate-900/15 dark:border-[#1E2C3E] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer"
              >
                Start Free
              </button>
              <button
                type="button"
                onClick={() => navigate('pricing')}
                className="px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                View Pricing & Upgrade
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Split Community Voices (Honest Placeholders) + FAQ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20 grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <h2 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">Community Voices</h2>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1.5 leading-relaxed">
            Genuine member stories will populate these slots as verified typists record progress on TypingWorld.
          </p>
          <div className="mt-6 space-y-4">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-xl border border-dashed border-slate-900/15 dark:border-[#1E2C3E] p-5 bg-white/50 dark:bg-[#121B28]/50"
              >
                <p className="text-xs font-mono text-[#475569] dark:text-[#8B9EB3]">Open slot 0{slot}</p>
                <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2 leading-relaxed">
                  Reserved for verified member feedback once early community sessions are collected.
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <h2 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">Frequently asked questions</h2>
          <div className="mt-6 divide-y divide-slate-900/10 dark:divide-[#1E2C3E] border-y border-slate-900/10 dark:border-[#1E2C3E]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-[#0F172A] dark:text-[#EDF2F7] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-[#475569] dark:text-[#8B9EB3] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-[#475569] dark:text-[#8B9EB3] leading-relaxed">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900/10 dark:border-[#1E2C3E] py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-base font-bold text-[#0F172A] dark:text-[#EDF2F7]">TypingWorld</p>
            <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1">Test. Improve. Compete.</p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#475569] dark:text-[#8B9EB3]">
            <button type="button" onClick={() => navigate('test')} className="hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer">Typing Test</button>
            <button type="button" onClick={() => navigate('practice')} className="hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer">Practice</button>
            <button type="button" onClick={() => navigate('multiplayer')} className="hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer">Multiplayer</button>
            <button type="button" onClick={() => navigate('leaderboard')} className="hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer">Leaderboard</button>
            <button type="button" onClick={() => navigate('daily')} className="hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer">Daily Challenge</button>
            <button type="button" onClick={() => navigate('pricing')} className="hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer">Pricing</button>
          </nav>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">© {new Date().getFullYear()} TypingWorld</p>
        </div>
      </footer>
    </div>
  );
};
