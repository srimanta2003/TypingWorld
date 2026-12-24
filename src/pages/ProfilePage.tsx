import React, { useEffect, useState } from 'react';
import { Award, Crown } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { authFetch } from '../lib/firebase';

export const ProfilePage: React.FC = () => {
  const { firebaseUser, bundle, openAuthModal, refreshProfile, showToast } = useApp();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (bundle?.profile) {
      setFullName(bundle.profile.fullName || '');
      setUsername(bundle.profile.username || '');
      setBio(bundle.profile.bio || '');
      setCountry(bundle.profile.country || '');
    }
  }, [bundle]);

  if (!firebaseUser) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="text-3xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">Profile & Achievements</h1>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2">
          Sign in to customize your public profile and collect TypingWorld badges.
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, username, bio, country }),
      });
      const data = (await res.json()) as { error?: string };
      if (res.ok) {
        showToast('Profile updated.', 'success');
        await refreshProfile();
      } else {
        showToast(data.error || 'Could not update profile.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">Profile & Achievements</h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            {firebaseUser.email} · {bundle?.subscription?.isPro ? 'Pro Member' : 'Free Plan'}
          </p>
        </div>
        {bundle?.subscription?.isPro && (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-text)]">
            <Crown className="w-4 h-4" /> Exclusive Pro Badge Active
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="mt-8 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Account Details</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">Full name</label>
            <input id="prof-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7]" />
          </div>
          <div>
            <label htmlFor="prof-username" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">Username</label>
            <input id="prof-username" type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm font-mono text-[#0F172A] dark:text-[#EDF2F7]" />
          </div>
        </div>
        <div>
          <label htmlFor="prof-country" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">Country</label>
          <input id="prof-country" type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7]" />
        </div>
        <div>
          <label htmlFor="prof-bio" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">Bio</label>
          <textarea id="prof-bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7]" />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      <div className="mt-10">
        <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mb-4">Achievements</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(bundle?.achievements ?? []).map((a) => (
            <div
              key={a.id}
              className={`rounded-2xl border p-5 ${
                a.unlocked
                  ? 'border-[var(--accent)]/50 bg-[var(--accent)]/5'
                  : 'border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <Award className={`w-5 h-5 ${a.unlocked ? 'text-[var(--accent-text)]' : 'text-[#475569]'}`} />
                <span className="text-[11px] font-mono text-[#475569] dark:text-[#8B9EB3]">
                  {a.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#EDF2F7] mt-3">{a.title}</h3>
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3] mt-1 leading-relaxed">{a.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
