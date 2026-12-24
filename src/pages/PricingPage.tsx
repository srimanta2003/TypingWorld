import React, { useEffect, useState } from 'react';
import { Check, Crown } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { authFetch } from '../lib/firebase';
import type { GatewayStatus, PlanInfo } from '../types';

interface PaymentRecord {
  id: number;
  amount: number;
  currency: string;
  billingCycle: string;
  provider: string;
  providerOrderId: string;
  status: string;
  createdAt: string;
}

export const PricingPage: React.FC = () => {
  const { firebaseUser, bundle, openAuthModal, refreshProfile, showToast, navigate } = useApp();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [gateways, setGateways] = useState<GatewayStatus | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/subscriptions/plans')
      .then((r) => r.json())
      .then((data: { plans?: PlanInfo[]; gateways?: GatewayStatus }) => {
        setPlans(data.plans ?? []);
        setGateways(data.gateways ?? null);
      });
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    authFetch('/api/subscriptions/current')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { payments?: PaymentRecord[] } | null) => {
        if (data?.payments) setPayments(data.payments);
      })
      .catch(() => {});
  }, [firebaseUser]);

  const handleRazorpay = async () => {
    if (!firebaseUser) {
      openAuthModal('login');
      return;
    }
    setBusy('razorpay');
    setNotice(null);
    try {
      const res = await authFetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({ billingCycle: billing }),
      });
      const data = (await res.json()) as {
        error?: string;
        code?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
      };
      if (!res.ok) {
        setNotice(data.error || 'Could not initiate Razorpay checkout.');
        return;
      }
      // Load Razorpay Checkout only when server returned a real verified order ID
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => {
        const RazorpayCtor = (window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay;
        if (!RazorpayCtor) {
          setNotice('Razorpay checkout script failed to load.');
          return;
        }
        const rzp = new RazorpayCtor({
          key: data.keyId,
          amount: data.amount,
          currency: data.currency,
          order_id: data.orderId,
          name: 'TypingWorld',
          description: `TypingWorld Pro (${billing})`,
          handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            const verifyRes = await authFetch('/api/payments/razorpay/verify', {
              method: 'POST',
              body: JSON.stringify(resp),
            });
            const vData = (await verifyRes.json()) as { verified?: boolean; error?: string };
            if (verifyRes.ok && vData.verified) {
              showToast('Payment verified! TypingWorld Pro is now active.', 'success');
              await refreshProfile();
            } else {
              setNotice(vData.error || 'Payment signature verification failed.');
            }
          },
        });
        rzp.open();
      };
      document.body.appendChild(script);
    } finally {
      setBusy(null);
    }
  };

  const handleStripe = async () => {
    if (!firebaseUser) {
      openAuthModal('login');
      return;
    }
    setBusy('stripe');
    setNotice(null);
    try {
      const res = await authFetch('/api/payments/stripe/create-checkout', {
        method: 'POST',
        body: JSON.stringify({ billingCycle: billing }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        setNotice(data.error || 'Stripe checkout is not configured yet.');
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } finally {
      setBusy(null);
    }
  };

  const handleCancel = async () => {
    setBusy('cancel');
    try {
      const res = await authFetch('/api/subscriptions/cancel', { method: 'POST' });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        showToast(data.message || 'Auto-renewal cancelled.', 'info');
        await refreshProfile();
      } else {
        showToast(data.error || 'Could not cancel subscription.', 'error');
      }
    } finally {
      setBusy(null);
    }
  };

  const proPlan = plans.find((p) => p.id === 'pro');
  const freePlan = plans.find((p) => p.id === 'free');
  const isPro = Boolean(bundle?.subscription?.isPro);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">
          Plans & Subscriptions
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-2">
          Core typing speed tests stay free forever. Pro unlocks unlimited history, advanced analytics, customization, and higher AI Coach limits.
        </p>

        <div className="mt-6 inline-flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={billing === 'monthly'}
            onClick={() => setBilling('monthly')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              billing === 'monthly'
                ? 'bg-white dark:bg-[#121B28] text-[#0F172A] dark:text-[#EDF2F7] shadow-sm'
                : 'text-[#475569] dark:text-[#8B9EB3]'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={billing === 'yearly'}
            onClick={() => setBilling('yearly')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              billing === 'yearly'
                ? 'bg-white dark:bg-[#121B28] text-[#0F172A] dark:text-[#EDF2F7] shadow-sm'
                : 'text-[#475569] dark:text-[#8B9EB3]'
            }`}
          >
            Yearly (Save 44%)
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-6 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-3 text-sm text-[#0F172A] dark:text-[#EDF2F7]">
          {notice}
        </div>
      )}

      <div className="mt-10 grid md:grid-cols-2 gap-6 items-stretch">
        {/* Free Card */}
        <div className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-7 flex flex-col">
          <p className="text-xs font-medium text-[#475569] dark:text-[#8B9EB3]">{freePlan?.audience || 'For everyday typists'}</p>
          <h2 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-1">Free</h2>
          <p className="text-4xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-3">₹0</p>
          <ul className="mt-6 space-y-2.5 text-sm text-[#475569] dark:text-[#8B9EB3] flex-1">
            {(freePlan?.features ?? []).map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => navigate('test')}
            className="mt-7 w-full py-2.5 rounded-lg text-sm font-semibold border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            {firebaseUser && !isPro ? 'Current Plan' : 'Start Free'}
          </button>
        </div>

        {/* Pro Card */}
        <div className="rounded-2xl border border-[var(--accent)]/60 bg-white dark:bg-[#121B28] p-7 flex flex-col">
          <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
            <Crown className="w-3.5 h-3.5" /> {proPlan?.audience || 'For committed learners'}
          </p>
          <h2 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-1">Pro</h2>
          <p className="text-4xl font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#EDF2F7] mt-3">
            ₹{billing === 'yearly' ? proPlan?.yearlyPriceInr ?? 999 : proPlan?.monthlyPriceInr ?? 149}
            <span className="text-sm font-sans font-normal text-[#475569] dark:text-[#8B9EB3]">
              {' '}/ {billing === 'yearly' ? 'year' : 'month'}
            </span>
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-[#0F172A] dark:text-[#EDF2F7] flex-1">
            {(proPlan?.features ?? []).map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 mt-0.5 text-[var(--accent-text)] shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 space-y-2.5">
            {isPro ? (
              <button
                type="button"
                disabled={busy === 'cancel'}
                onClick={handleCancel}
                className="w-full py-2.5 rounded-lg text-sm font-semibold border border-red-500/35 text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                {busy === 'cancel' ? 'Updating...' : 'Cancel Auto-Renewal'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={handleRazorpay}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {busy === 'razorpay' ? 'Opening Razorpay...' : 'Upgrade with Razorpay (India)'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={handleStripe}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
                >
                  {busy === 'stripe' ? 'Opening Stripe...' : 'Upgrade with Stripe (International)'}
                </button>
              </>
            )}
            <p className="text-[11px] text-center text-[#475569] dark:text-[#8B9EB3] pt-1">
              Server-verified checkout · No card data stored on TypingWorld
              {gateways && !gateways.razorpay.configured && !gateways.stripe.configured
                ? ' · Test-mode notice: configure gateway secrets in Settings > Secrets for live billing.'
                : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Subscription & Payment History */}
      {firebaseUser && (
        <div className="mt-12 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-900/10 dark:border-[#1E2C3E]">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Subscription & Billing History</h2>
            <span className="text-xs font-mono text-[#475569] dark:text-[#8B9EB3]">
              Current: {bundle?.subscription?.plan?.toUpperCase() || 'FREE'} · {bundle?.subscription?.status || 'active'}
            </span>
          </div>
          {payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#475569] dark:text-[#8B9EB3]">
              No payment transactions recorded on this account yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs text-[#475569] dark:text-[#8B9EB3] border-b border-black/5 dark:border-white/5">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Provider</th>
                    <th className="py-2.5 pr-4">Cycle</th>
                    <th className="py-2.5 pr-4 text-right">Amount</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5 font-mono text-xs">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4">{p.providerOrderId}</td>
                      <td className="py-2.5 pr-4 capitalize">{p.provider}</td>
                      <td className="py-2.5 pr-4 capitalize">{p.billingCycle}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">₹{(p.amount / 100).toFixed(0)}</td>
                      <td className="py-2.5 text-right capitalize">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
