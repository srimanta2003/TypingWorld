import React from 'react';
import { Crown, Volume2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { playKeySound } from '../utils/soundEngine';

const ACCENTS: Array<{
  id: 'teal' | 'violet' | 'emerald' | 'sky' | 'rose' | 'stone';
  label: string;
  color: string;
  pro: boolean;
}> = [
  { id: 'teal', label: 'Arctic Teal', color: '#2DD4BF', pro: false },
  { id: 'violet', label: 'Electric Violet', color: '#A78BFA', pro: true },
  { id: 'emerald', label: 'Emerald', color: '#10B981', pro: true },
  { id: 'sky', label: 'Sky Slate', color: '#0EA5E9', pro: true },
  { id: 'rose', label: 'Crimson Rose', color: '#F43F5E', pro: true },
  { id: 'stone', label: 'Warm Stone', color: '#CBD5E1', pro: true },
];

const FONTS: Array<{ id: 'JetBrains Mono' | 'IBM Plex Mono' | 'Space Mono'; pro: boolean }> = [
  { id: 'JetBrains Mono', pro: false },
  { id: 'IBM Plex Mono', pro: true },
  { id: 'Space Mono', pro: true },
];

export const CustomizePage: React.FC = () => {
  const { settings, updateLocalSettings, bundle, showToast, navigate } = useApp();
  const isPro = Boolean(bundle?.subscription?.isPro);

  const applySetting = async (patch: Parameters<typeof updateLocalSettings>[0]) => {
    const err = await updateLocalSettings(patch);
    if (err) {
      showToast(err, 'error');
    } else {
      showToast('Preferences saved.', 'success');
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">Customization Studio</h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            Personalize your typing environment. Preferences sync automatically when signed in.
          </p>
        </div>
        {!isPro && (
          <button
            type="button"
            onClick={() => navigate('pricing')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            <Crown className="w-3.5 h-3.5" /> Unlock Pro themes & fonts
          </button>
        )}
      </div>

      <div className="mt-8 space-y-6">
        {/* Theme Mode */}
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Appearance</h2>
          <div className="mt-4 flex gap-3">
            {(['dark', 'light'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => void applySetting({ theme: t })}
                className={`px-5 py-2.5 rounded-lg text-sm font-medium capitalize border cursor-pointer transition-colors ${
                  settings.theme === t
                    ? 'border-[var(--accent)] text-[#0F172A] dark:text-[#EDF2F7] bg-[var(--accent)]/12'
                    : 'border-slate-900/10 dark:border-[#1E2C3E] text-[#475569] dark:text-[#8B9EB3]'
                }`}
              >
                {t} Mode
              </button>
            ))}
          </div>
        </div>

        {/* Accent Color */}
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Accent Color</h2>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {ACCENTS.map((a) => {
              const locked = a.pro && !isPro;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => void applySetting({ accentColor: a.id })}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    settings.accentColor === a.id
                      ? 'border-[var(--accent)] bg-[var(--accent)]/8'
                      : 'border-slate-900/10 dark:border-[#1E2C3E] hover:border-slate-900/25 dark:hover:border-slate-500/40'
                  } ${locked ? 'opacity-70' : ''}`}
                >
                  <span className="block w-6 h-6 rounded-full" style={{ backgroundColor: a.color }} />
                  <p className="text-xs font-medium text-[#0F172A] dark:text-[#EDF2F7] mt-2">{a.label}</p>
                  {a.pro ? (
                    <p className="text-[10px] mt-0.5 font-medium" style={{ color: 'var(--accent-text)' }}>Pro</p>
                  ) : (
                    <p className="text-[10px] text-[#475569] dark:text-[#8B9EB3] mt-0.5">Default</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Typography & Caret */}
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Typing Font & Cursor</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => void applySetting({ fontFamily: f.id })}
                style={{ fontFamily: `"${f.id}", monospace` }}
                className={`p-3.5 rounded-xl border text-left text-sm cursor-pointer transition-colors ${
                  settings.fontFamily === f.id
                    ? 'border-[var(--accent)] text-[#0F172A] dark:text-[#EDF2F7] bg-[var(--accent)]/8'
                    : 'border-slate-900/10 dark:border-[#1E2C3E] text-[#475569] dark:text-[#8B9EB3]'
                }`}
              >
                {f.id}
                {f.pro && (
                  <span className="block text-[10px] font-sans font-medium mt-0.5" style={{ color: 'var(--accent-text)' }}>
                    Pro
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-2">
            <div>
              <label htmlFor="font-size" className="flex justify-between text-xs text-[#475569] dark:text-[#8B9EB3] mb-2">
                <span>Typing font size</span>
                <span className="font-mono tabular-nums">{settings.fontSize}px</span>
              </label>
              <input
                id="font-size"
                type="range"
                min={18}
                max={34}
                value={settings.fontSize}
                onChange={(e) => void applySetting({ fontSize: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mb-2">Cursor style</p>
              <div className="flex gap-2">
                {(['bar', 'block', 'underline'] as const).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => void applySetting({ cursorStyle: cs })}
                    className={`px-3.5 py-1.5 rounded-lg text-xs capitalize border cursor-pointer ${
                      settings.cursorStyle === cs
                        ? 'border-[var(--accent)] text-[#0F172A] dark:text-[#EDF2F7] bg-[var(--accent)]/8'
                        : 'border-slate-900/10 dark:border-[#1E2C3E] text-[#475569] dark:text-[#8B9EB3]'
                    }`}
                  >
                    {cs}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Keyboard Audio */}
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Keyboard Sounds</h2>
            <button
              type="button"
              onClick={() => void applySetting({ soundEnabled: !settings.soundEnabled })}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={
                settings.soundEnabled
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { border: '1px solid rgba(139,158,179,0.4)' }
              }
            >
              {settings.soundEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['mechanical', 'soft', 'typewriter'] as const).map((prof) => (
              <button
                key={prof}
                type="button"
                onClick={() => {
                  playKeySound(prof, settings.soundVolume, false);
                  void applySetting({ soundProfile: prof, soundEnabled: true });
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs capitalize border cursor-pointer ${
                  settings.soundProfile === prof
                    ? 'border-[var(--accent)] text-[#0F172A] dark:text-[#EDF2F7] bg-[var(--accent)]/8'
                    : 'border-slate-900/10 dark:border-[#1E2C3E] text-[#475569] dark:text-[#8B9EB3]'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> {prof}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="sound-vol" className="flex justify-between text-xs text-[#475569] dark:text-[#8B9EB3] mb-2">
              <span>Volume</span>
              <span className="font-mono tabular-nums">{Math.round(settings.soundVolume * 100)}%</span>
            </label>
            <input
              id="sound-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => void applySetting({ soundVolume: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
