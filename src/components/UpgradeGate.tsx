import React from 'react';
import { Crown } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface UpgradeGateProps {
  title?: string;
  description: string;
  benefits?: string[];
}

export const UpgradeGate: React.FC<UpgradeGateProps> = ({
  title = 'Unlock your full typing potential with TypingWorld Pro.',
  description,
  benefits = [
    'Unlimited typing history & deep key analytics',
    'Unlimited personalized weak-key practice drills',
    'Higher daily limits for AI Typing Coach',
    'Premium accent palettes, custom fonts & badges',
  ],
}) => {
  const { navigate } = useApp();
  return (
    <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-2 text-[var(--accent-text)] text-sm font-semibold">
        <Crown className="w-4 h-4" />
        <span>TypingWorld Pro</span>
      </div>
      <h3 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-2 text-balance">{title}</h3>
      <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2 leading-relaxed">{description}</p>
      <ul className="mt-5 grid sm:grid-cols-2 gap-2.5 text-sm text-[#0F172A] dark:text-[#EDF2F7]">
        {benefits.map((b) => (
          <li key={b} className="flex items-start gap-2">
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--accent)' }} />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('pricing')}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer hover:opacity-90 transition-opacity"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Upgrade to Pro — from ₹149/mo
        </button>
        <button
          type="button"
          onClick={() => navigate('test')}
          className="px-5 py-2.5 rounded-lg text-sm font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
        >
          Continue Free
        </button>
      </div>
    </div>
  );
};
