import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { authFetch } from '../lib/firebase';
import { formatUtcDateKey } from '../utils/typingMath';

interface AdminOverview {
  metrics: {
    totalUsers: number;
    proSubscribers: number;
    freeSubscribers: number;
    totalRevenueInr: number;
    failedPayments: number;
  };
  users: Array<{ id: number; email: string; username: string | null; role: string; isSuspended: boolean; plan: string | null; subStatus: string | null }>;
  payments: Array<{ id: number; amount: number; provider: string; providerOrderId: string; status: string; createdAt: string }>;
  auditLogs: Array<{ id: number; action: string; targetType: string; targetId: string; createdAt: string }>;
  pricing: {
    monthlyPriceInr: number;
    yearlyPriceInr: number;
    freeHistoryLimit: number;
    freeAiDailyLimit: number;
    proAiDailyLimit: number;
    freeSmartPracticeLimit: number;
  };
}

export const AdminPage: React.FC = () => {
  const { bundle, firebaseUser, openAuthModal, showToast } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pricingForm, setPricingForm] = useState<AdminOverview['pricing'] | null>(null);
  const [challengeDate, setChallengeDate] = useState(formatUtcDateKey());
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengePrompt, setChallengePrompt] = useState('');
  const [challengeDiff, setChallengeDiff] = useState<'Standard' | 'Intermediate' | 'Advanced'>('Standard');

  const load = async () => {
    setError(null);
    try {
      const res = await authFetch('/api/admin/overview');
      const json = (await res.json()) as AdminOverview & { error?: string };
      if (!res.ok) {
        setError(json.error || 'Admin access denied.');
        return;
      }
      setData(json);
      setPricingForm(json.pricing);
    } catch {
      setError('Could not load admin dashboard.');
    }
  };

  useEffect(() => {
    if (firebaseUser && bundle?.user?.role === 'admin') {
      void load();
    }
  }, [firebaseUser, bundle]);

  if (!firebaseUser) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7]">Admin Console</h1>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2">Sign in with an authorized administrator account.</p>
        <button type="button" onClick={() => openAuthModal('login')} className="mt-5 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}>
          Sign In
        </button>
      </section>
    );
  }

  if (bundle?.user?.role !== 'admin') {
    return (
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <Shield className="w-8 h-8 mx-auto text-[#475569]" />
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-3">Restricted Area</h1>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2">
          Only authorized administrators can access this console. Configure ADMIN_EMAILS on the server to grant admin access.
        </p>
      </section>
    );
  }

  const savePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingForm) return;
    const res = await authFetch('/api/admin/pricing', {
      method: 'PUT',
      body: JSON.stringify(pricingForm),
    });
    if (res.ok) {
      showToast('Pricing & limits updated.', 'success');
      await load();
    } else {
      const json = (await res.json()) as { error?: string };
      showToast(json.error || 'Could not update pricing.', 'error');
    }
  };

  const toggleSuspend = async (userId: number, current: boolean) => {
    const res = await authFetch(`/api/admin/users/${userId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ isSuspended: !current }),
    });
    if (res.ok) {
      showToast(current ? 'User reinstated.' : 'User suspended.', 'info');
      await load();
    }
  };

  const saveChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/challenges', {
      method: 'POST',
      body: JSON.stringify({
        challengeDate,
        title: challengeTitle,
        promptText: challengePrompt,
        difficulty: challengeDiff,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (res.ok) {
      showToast('Daily challenge saved.', 'success');
      setChallengeTitle('');
      setChallengePrompt('');
      await load();
    } else {
      showToast(json.error || 'Could not save challenge.', 'error');
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div>
        <p className="text-xs font-medium text-[var(--accent-text)]">Protected Console</p>
        <h1 className="text-3xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-1">Admin Dashboard</h1>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Users', value: data.metrics.totalUsers },
              { label: 'Pro Subscribers', value: data.metrics.proSubscribers },
              { label: 'Free Subscribers', value: data.metrics.freeSubscribers },
              { label: 'Verified Revenue', value: `₹${data.metrics.totalRevenueInr}` },
              { label: 'Failed Payments', value: data.metrics.failedPayments },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-5">
                <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">{m.label}</p>
                <p className="text-2xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-1">{m.value}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Configurable Pricing */}
            {pricingForm && (
              <form onSubmit={savePricing} className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Pricing & Feature Limits</h2>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {(
                    [
                      ['monthlyPriceInr', 'Pro Monthly (₹)'],
                      ['yearlyPriceInr', 'Pro Yearly (₹)'],
                      ['freeHistoryLimit', 'Free History Limit'],
                      ['freeSmartPracticeLimit', 'Free Drills / Day'],
                      ['freeAiDailyLimit', 'Free AI / Day'],
                      ['proAiDailyLimit', 'Pro AI / Day'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">{label}</label>
                      <input
                        type="number"
                        value={pricingForm[key]}
                        onChange={(e) => setPricingForm({ ...pricingForm, [key]: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent font-mono tabular-nums text-[#0F172A] dark:text-[#EDF2F7]"
                      />
                    </div>
                  ))}
                </div>
                <button type="submit" className="px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}>
                  Save Configuration
                </button>
              </form>
            )}

            {/* Daily Challenge Manager */}
            <form onSubmit={saveChallenge} className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Schedule Daily Challenge</h2>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" value={challengeDate} onChange={(e) => setChallengeDate(e.target.value)} placeholder="YYYY-MM-DD" className="px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm font-mono text-[#0F172A] dark:text-[#EDF2F7]" />
                <select value={challengeDiff} onChange={(e) => setChallengeDiff(e.target.value as typeof challengeDiff)} className="px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-white dark:bg-[#121B28] text-sm text-[#0F172A] dark:text-[#EDF2F7]">
                  <option value="Standard">Standard</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <input type="text" value={challengeTitle} onChange={(e) => setChallengeTitle(e.target.value)} placeholder="Challenge title" required className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7]" />
              <textarea rows={3} value={challengePrompt} onChange={(e) => setChallengePrompt(e.target.value)} placeholder="Challenge prompt passage (min 20 characters)" required className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm font-mono text-[#0F172A] dark:text-[#EDF2F7]" />
              <button type="submit" className="px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}>
                Save Challenge
              </button>
            </form>
          </div>

          {/* User Management */}
          <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] overflow-x-auto">
            <div className="px-6 py-4 border-b border-slate-900/10 dark:border-[#1E2C3E]">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Users</h2>
            </div>
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-[#1E2C3E] text-xs text-[#475569] dark:text-[#8B9EB3]">
                  <th className="py-3 px-5">User</th>
                  <th className="py-3 px-5">Role</th>
                  <th className="py-3 px-5">Plan</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#0F172A] dark:text-[#EDF2F7]">{u.username || u.email}</p>
                      <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">{u.email}</p>
                    </td>
                    <td className="py-3 px-5 capitalize">{u.role}</td>
                    <td className="py-3 px-5 capitalize">{u.plan || 'free'}</td>
                    <td className="py-3 px-5">{u.isSuspended ? 'Suspended' : 'Active'}</td>
                    <td className="py-3 px-5 text-right">
                      {u.id !== bundle.user.id && (
                        <button
                          type="button"
                          onClick={() => void toggleSuspend(u.id, u.isSuspended)}
                          className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                        >
                          {u.isSuspended ? 'Reinstate' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
