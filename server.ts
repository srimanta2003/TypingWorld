import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import crypto from 'crypto';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { attachMultiplayerSocket, getPublicRoomsList } from './src/server/multiplayer.ts';
import { analyzeTypingPerformance, generateCustomPracticeParagraph } from './src/server/ai.ts';
import {
  createRazorpayOrder,
  createStripeCheckoutSession,
  getPaymentGatewayStatus,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  verifyStripeWebhookSignature,
} from './src/server/payments.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from './src/middleware/auth.ts';
import { db } from './src/db/index.ts';
import {
  adminAuditLogs,
  aiRecommendations,
  challengeParticipations,
  dailyChallenges,
  payments,
  practiceSessions,
  subscriptions,
  userProfiles,
  users,
  userSettings,
  userStatistics,
} from './src/db/schema.ts';
import {
  countTodayAiRequests,
  countTodayPracticeSessions,
  ensureBaseSeedData,
  ensureTodayDailyChallenge,
  getAdminOverview,
  getDailyChallengeStandings,
  getFullUserBundle,
  getLeaderboard,
  getPricingConfig,
  getUserAchievementsList,
  getUserHistory,
  saveTypingResult,
  updatePricingConfig,
} from './src/db/queries.ts';
import { extractWeakKeys, formatUtcDateKey, validateScorePlausibility } from './src/utils/typingMath.ts';
import { generatePracticeDrill } from './src/utils/wordLists.ts';

const app = express();
app.set('trust proxy', 1);

const server = http.createServer(app);
attachMultiplayerSocket(server);

// Security headers (relaxed CSP for Vite dev/preview iframe and Google fonts)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  }),
);
app.use(cors({ origin: true, credentials: true }));

// Simple per-IP in-memory rate limiter for API protection
const rateHits = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMinute: number) {
  return (req: Request, res: Response, next: express.NextFunction) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const entry = rateHits.get(key);
    if (!entry || entry.resetAt < now) {
      rateHits.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
      return;
    }
    entry.count++;
    next();
  };
}

// Preserve raw body for payment webhook HMAC signature verification
app.use(
  express.json({
    limit: '256kb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  }),
);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'typingworld' });
});

// Public plans & gateway availability
app.get('/api/subscriptions/plans', async (_req, res) => {
  try {
    const config = await getPricingConfig();
    const gateways = getPaymentGatewayStatus();
    res.json({
      plans: [
        {
          id: 'free',
          name: 'Free',
          audience: 'For everyday typists building speed',
          monthlyPriceInr: 0,
          yearlyPriceInr: 0,
          limits: {
            historyLimit: config.freeHistoryLimit,
            aiDailyLimit: config.freeAiDailyLimit,
            smartPracticeDailyLimit: config.freeSmartPracticeLimit,
          },
          features: [
            'Unlimited typing tests (15s, 30s, 60s, 120s)',
            'All modes: Time, Words, Quote, Paragraph, Custom',
            `Last ${config.freeHistoryLimit} saved results`,
            'Basic WPM, Raw WPM, Accuracy, and CPM metrics',
            `Smart practice (${config.freeSmartPracticeLimit} guided drills/day)`,
            'Public leaderboards, daily challenges & multiplayer',
            `AI Coach (${config.freeAiDailyLimit} requests/day)`,
          ],
        },
        {
          id: 'pro',
          name: 'Pro',
          audience: 'For committed learners & competitors',
          monthlyPriceInr: config.monthlyPriceInr,
          yearlyPriceInr: config.yearlyPriceInr,
          limits: {
            historyLimit: null,
            aiDailyLimit: config.proAiDailyLimit,
            smartPracticeDailyLimit: null,
          },
          features: [
            'Everything in Free',
            'Unlimited typing history & full retention',
            'Unlimited personalized weak-key practice drills',
            'Advanced consistency & key-latency analytics',
            'All premium accent palettes, fonts & sound profiles',
            `AI Typing Coach (${config.proAiDailyLimit} requests/day) + 7-day plans`,
            'Exclusive Pro profile badges',
          ],
        },
      ],
      pricing: config,
      gateways,
    });
  } catch (error) {
    console.error('Plans fetch error:', error);
    res.status(500).json({ error: 'Could not load subscription plans.' });
  }
});

// Authenticated Profile & Bundle
app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bundle = await getFullUserBundle(req.dbUser!.id);
    const achievements = await getUserAchievementsList(req.dbUser!.id);
    const aiUsedToday = await countTodayAiRequests(req.dbUser!.id);
    const practiceUsedToday = await countTodayPracticeSessions(req.dbUser!.id);
    const pricing = await getPricingConfig();
    res.json({
      ...bundle,
      achievements,
      usage: {
        aiUsedToday,
        aiLimit: bundle.subscription.isPro ? pricing.proAiDailyLimit : pricing.freeAiDailyLimit,
        practiceUsedToday,
        practiceLimit: bundle.subscription.isPro ? null : pricing.freeSmartPracticeLimit,
      },
    });
  } catch (error) {
    console.error('Profile load error:', error);
    res.status(500).json({ error: 'Could not load profile.' });
  }
});

const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(60).optional(),
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/).optional(),
  bio: z.string().max(240).optional(),
  country: z.string().max(50).optional(),
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide valid profile details (username: letters, numbers, underscores).' });
    return;
  }
  try {
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.fullName !== undefined) update.fullName = parsed.data.fullName.trim();
    if (parsed.data.username !== undefined) update.username = parsed.data.username.trim().toLowerCase();
    if (parsed.data.bio !== undefined) update.bio = parsed.data.bio.trim();
    if (parsed.data.country !== undefined) update.country = parsed.data.country.trim();

    const [updated] = await db
      .update(userProfiles)
      .set(update)
      .where(eq(userProfiles.userId, req.dbUser!.id))
      .returning();
    res.json({ profile: updated });
  } catch (error: unknown) {
    const pgCode = (error as { cause?: { code?: string }; code?: string })?.code ?? (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    res.status(500).json({ error: 'Could not update profile.' });
  }
});

// User Settings (Customization Studio)
const settingsSchema = z.object({
  theme: z.enum(['dark', 'light']).optional(),
  accentColor: z.enum(['teal', 'violet', 'amber', 'emerald', 'sky', 'rose', 'stone']).optional(),
  fontFamily: z.enum(['JetBrains Mono', 'IBM Plex Mono', 'Space Mono']).optional(),
  fontSize: z.number().int().min(16).max(36).optional(),
  soundEnabled: z.boolean().optional(),
  soundProfile: z.enum(['mechanical', 'soft', 'typewriter']).optional(),
  soundVolume: z.number().min(0).max(1).optional(),
  cursorStyle: z.enum(['bar', 'block', 'underline']).optional(),
  language: z.string().min(2).max(20).optional(),
  defaultDuration: z.number().int().min(10).max(600).optional(),
});

app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid customization settings.' });
    return;
  }
  const isPro = Boolean(req.subscription?.isPro);
  const data = { ...parsed.data };
  // Enforce Pro gates server-side
  if (!isPro) {
    if (data.accentColor && data.accentColor !== 'teal') {
      res.status(403).json({ error: 'Premium accent palettes require TypingWorld Pro.', code: 'PRO_REQUIRED' });
      return;
    }
    if (data.fontFamily && data.fontFamily !== 'JetBrains Mono') {
      res.status(403).json({ error: 'Custom typing fonts require TypingWorld Pro.', code: 'PRO_REQUIRED' });
      return;
    }
  }
  try {
    const [updated] = await db
      .update(userSettings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(userSettings.userId, req.dbUser!.id))
      .returning();
    res.json({ settings: updated });
  } catch (error) {
    console.error('Settings update error:', error);
    res.status(500).json({ error: 'Could not save customization settings.' });
  }
});

// Typing Results
const typingResultSchema = z.object({
  mode: z.string().min(1).max(30),
  durationSeconds: z.number().min(1).max(3600),
  configuredDuration: z.number().int().min(1).max(3600).default(30),
  wpm: z.number().min(0).max(300),
  rawWpm: z.number().min(0).max(350),
  accuracy: z.number().min(0).max(100),
  cpm: z.number().min(0).max(2000),
  consistency: z.number().min(0).max(100).default(0),
  correctChars: z.number().int().min(0),
  incorrectChars: z.number().int().min(0),
  extraChars: z.number().int().min(0).default(0),
  missedChars: z.number().int().min(0).default(0),
  totalChars: z.number().int().min(0),
  wpmHistory: z.array(z.object({ second: z.number(), wpm: z.number(), raw: z.number(), errors: z.number() })).max(600).default([]),
  errorKeys: z.record(z.string(), z.number().int().min(0)).default({}),
  keyTimings: z.record(z.string(), z.number().min(0).max(10000)).default({}),
});

app.post('/api/typing/results', rateLimit(40), requireAuth, async (req: AuthRequest, res) => {
  const parsed = typingResultSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid typing result payload.' });
    return;
  }
  const check = validateScorePlausibility(parsed.data);
  if (!check.valid) {
    res.status(400).json({ error: check.reason ?? 'Score failed validation.' });
    return;
  }
  try {
    const saved = await saveTypingResult(req.dbUser!.id, parsed.data);
    res.status(201).json(saved);
  } catch (error) {
    console.error('Save result error:', error);
    res.status(500).json({ error: 'Could not save typing result.' });
  }
});

app.get('/api/typing/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const daysParam = Number(req.query.days);
    const days = Number.isFinite(daysParam) && daysParam > 0 ? daysParam : undefined;
    const data = await getUserHistory(req.dbUser!.id, Boolean(req.subscription?.isPro), days);
    res.json(data);
  } catch (error) {
    console.error('History error:', error);
    res.status(500).json({ error: 'Could not fetch typing history.' });
  }
});

app.get('/api/typing/statistics', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [stats] = await db
      .select()
      .from(userStatistics)
      .where(eq(userStatistics.userId, req.dbUser!.id))
      .limit(1);
    const weakKeys = extractWeakKeys(stats?.weakKeyCounts ?? {}, 12);
    const achievements = await getUserAchievementsList(req.dbUser!.id);
    res.json({ stats, weakKeys, achievements });
  } catch (error) {
    console.error('Statistics error:', error);
    res.status(500).json({ error: 'Could not load statistics.' });
  }
});

// Smart Practice
app.get('/api/practice/exercises', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const focus = String(req.query.focus || 'weak-keys');
    let weakKeys: Array<{ key: string; errorRate: number; errors: number; total: number; avgMs: number }> = [];
    let usedToday = 0;
    let limit: number | null = null;

    if (req.dbUser) {
      const [stats] = await db
        .select()
        .from(userStatistics)
        .where(eq(userStatistics.userId, req.dbUser.id))
        .limit(1);
      weakKeys = extractWeakKeys(stats?.weakKeyCounts ?? {}, 10);
      usedToday = await countTodayPracticeSessions(req.dbUser.id);
      const pricing = await getPricingConfig();
      limit = req.subscription?.isPro ? null : pricing.freeSmartPracticeLimit;
    }

    const promptText = generatePracticeDrill(
      focus,
      weakKeys.map((w) => w.key),
    );
    res.json({ focus, weakKeys, promptText, usedToday, limit });
  } catch (error) {
    console.error('Practice exercises error:', error);
    res.status(500).json({ error: 'Could not load practice drill.' });
  }
});

const practiceSessionSchema = z.object({
  focusType: z.string().min(1).max(30),
  targetKeys: z.array(z.string().max(4)).max(12).default([]),
  wpm: z.number().min(0).max(260),
  accuracy: z.number().min(0).max(100),
  durationSeconds: z.number().min(1).max(3600),
});

app.post('/api/practice/session', requireAuth, async (req: AuthRequest, res) => {
  const parsed = practiceSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid practice session.' });
    return;
  }
  try {
    const isPro = Boolean(req.subscription?.isPro);
    if (!isPro && parsed.data.focusType === 'weak-keys') {
      const used = await countTodayPracticeSessions(req.dbUser!.id);
      const config = await getPricingConfig();
      if (used >= config.freeSmartPracticeLimit) {
        res.status(403).json({
          error: `Daily limit of ${config.freeSmartPracticeLimit} guided smart practice drills reached on Free plan. Upgrade to Pro for unlimited practice.`,
          code: 'PRO_REQUIRED',
        });
        return;
      }
    }
    const [inserted] = await db
      .insert(practiceSessions)
      .values({ userId: req.dbUser!.id, ...parsed.data })
      .returning();
    res.status(201).json({ session: inserted });
  } catch (error) {
    console.error('Practice session save error:', error);
    res.status(500).json({ error: 'Could not save practice session.' });
  }
});

// Leaderboards
for (const period of ['daily', 'weekly', 'monthly', 'all-time'] as const) {
  app.get(`/api/leaderboard/${period}`, async (_req, res) => {
    try {
      const rows = await getLeaderboard(period);
      res.json({ period, entries: rows });
    } catch (error) {
      console.error('Leaderboard error:', error);
      res.status(500).json({ error: 'Could not load leaderboard.' });
    }
  });
}

// Daily Challenges
app.get('/api/challenges/today', optionalAuth, async (_req, res) => {
  try {
    const challenge = await ensureTodayDailyChallenge();
    const standings = challenge ? await getDailyChallengeStandings(challenge.id) : [];
    res.json({ challenge, standings });
  } catch (error) {
    console.error('Daily challenge error:', error);
    res.status(500).json({ error: 'Could not load daily challenge.' });
  }
});

app.post('/api/challenges/today/submit', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    wpm: z.number().min(0).max(260),
    rawWpm: z.number().min(0).max(300),
    accuracy: z.number().min(0).max(100),
    durationSeconds: z.number().min(1).max(3600),
    correctChars: z.number().int().min(0),
    totalChars: z.number().int().min(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid daily challenge result.' });
    return;
  }
  const check = validateScorePlausibility(parsed.data);
  if (!check.valid) {
    res.status(400).json({ error: check.reason ?? 'Score failed validation.' });
    return;
  }
  try {
    const challenge = await ensureTodayDailyChallenge();
    const existing = await db
      .select()
      .from(challengeParticipations)
      .where(and(eq(challengeParticipations.challengeId, challenge.id), eq(challengeParticipations.userId, req.dbUser!.id)))
      .limit(1);

    if (existing[0]) {
      const bestWpm = Math.max(existing[0].wpm, parsed.data.wpm);
      const bestAcc = parsed.data.wpm >= existing[0].wpm ? parsed.data.accuracy : existing[0].accuracy;
      await db
        .update(challengeParticipations)
        .set({
          wpm: bestWpm,
          rawWpm: Math.max(existing[0].rawWpm, parsed.data.rawWpm),
          accuracy: bestAcc,
          durationSeconds: parsed.data.wpm >= existing[0].wpm ? parsed.data.durationSeconds : existing[0].durationSeconds,
          attempts: existing[0].attempts + 1,
          updatedAt: new Date(),
        })
        .where(eq(challengeParticipations.id, existing[0].id));
    } else {
      await db.insert(challengeParticipations).values({
        challengeId: challenge.id,
        userId: req.dbUser!.id,
        wpm: parsed.data.wpm,
        rawWpm: parsed.data.rawWpm,
        accuracy: parsed.data.accuracy,
        durationSeconds: parsed.data.durationSeconds,
      });
    }

    const standings = await getDailyChallengeStandings(challenge.id);
    res.json({ standings });
  } catch (error) {
    console.error('Daily challenge submit error:', error);
    res.status(500).json({ error: 'Could not submit daily challenge.' });
  }
});

// Public multiplayer room list
app.get('/api/multiplayer/rooms', (_req, res) => {
  res.json({ rooms: getPublicRoomsList() });
});

// Subscriptions & Payments (Strictly Server-Verified)
app.get('/api/subscriptions/current', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subscription = req.subscription;
    const history = await db
      .select()
      .from(payments)
      .where(eq(payments.userId, req.dbUser!.id))
      .orderBy(desc(payments.createdAt))
      .limit(30);
    res.json({ subscription, payments: history, gateways: getPaymentGatewayStatus() });
  } catch (error) {
    console.error('Subscription fetch error:', error);
    res.status(500).json({ error: 'Could not fetch subscription.' });
  }
});

app.post('/api/subscriptions/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [updated] = await db
      .update(subscriptions)
      .set({
        cancelAtPeriodEnd: true,
        status: 'cancelled',
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.userId, req.dbUser!.id))
      .returning();
    res.json({
      subscription: updated,
      message: 'Auto-renewal cancelled. Your existing history and current billing period remain preserved.',
    });
  } catch (error) {
    console.error('Subscription cancel error:', error);
    res.status(500).json({ error: 'Could not cancel subscription.' });
  }
});

app.post('/api/payments/razorpay/create-order', rateLimit(10), requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ billingCycle: z.enum(['monthly', 'yearly']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select monthly or yearly billing cycle.' });
    return;
  }
  try {
    const pricing = await getPricingConfig();
    const amountInInr =
      parsed.data.billingCycle === 'yearly' ? pricing.yearlyPriceInr : pricing.monthlyPriceInr;
    const amountInPaise = amountInInr * 100;
    const receipt = `tw_${req.dbUser!.id}_${Date.now()}`;

    const order = await createRazorpayOrder({
      amountInPaise,
      currency: 'INR',
      receipt,
      notes: { userId: String(req.dbUser!.id), billingCycle: parsed.data.billingCycle },
    });

    await db.insert(payments).values({
      userId: req.dbUser!.id,
      amount: amountInPaise,
      currency: 'INR',
      plan: 'pro',
      billingCycle: parsed.data.billingCycle,
      provider: 'razorpay',
      providerOrderId: order.id,
      status: 'pending',
    });

    res.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: order.keyId });
  } catch (error: unknown) {
    const err = error as { statusCode?: number; message?: string; code?: string };
    res.status(err.statusCode ?? 500).json({
      error: err.message ?? 'Could not initiate Razorpay order.',
      code: err.code,
    });
  }
});

app.post('/api/payments/razorpay/verify', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      razorpay_order_id: z.string().min(1),
      razorpay_payment_id: z.string().min(1),
      razorpay_signature: z.string().min(1),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing payment verification fields.' });
    return;
  }
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  if (!verifyRazorpayPaymentSignature({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature })) {
    res.status(400).json({ error: 'Invalid payment signature. Subscription was not activated.' });
    return;
  }
  try {
    const [existing] = await db
      .select()
      .from(payments)
      .where(and(eq(payments.providerOrderId, razorpay_order_id), eq(payments.userId, req.dbUser!.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Payment order not found.' });
      return;
    }
    if (existing.status === 'verified') {
      res.json({ verified: true, message: 'Payment already verified.' });
      return;
    }

    await db
      .update(payments)
      .set({ status: 'verified', transactionRef: razorpay_payment_id, updatedAt: new Date() })
      .where(eq(payments.id, existing.id));

    const durationDays = existing.billingCycle === 'yearly' ? 365 : 30;
    const now = new Date();
    const expiry = new Date(now.getTime() + durationDays * 86_400_000);

    await db
      .update(subscriptions)
      .set({
        plan: 'pro',
        status: 'active',
        billingCycle: existing.billingCycle,
        provider: 'razorpay',
        providerSubscriptionId: razorpay_payment_id,
        startDate: now,
        renewalDate: expiry,
        expirationDate: expiry,
        cancelAtPeriodEnd: false,
        updatedAt: now,
      })
      .where(eq(subscriptions.userId, req.dbUser!.id));

    res.json({ verified: true, expirationDate: expiry });
  } catch (error) {
    console.error('Razorpay verify error:', error);
    res.status(500).json({ error: 'Could not verify payment.' });
  }
});

app.post('/api/payments/razorpay/webhook', async (req: Request & { rawBody?: string }, res) => {
  const sig = String(req.headers['x-razorpay-signature'] || '');
  if (!verifyRazorpayWebhookSignature(req.rawBody || '', sig)) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }
  try {
    const event = req.body as { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } } } };
    const paymentEntity = event.payload?.payment?.entity;
    if (event.event === 'payment.captured' && paymentEntity?.order_id) {
      const [payRow] = await db
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, paymentEntity.order_id))
        .limit(1);
      if (payRow && payRow.status !== 'verified') {
        await db
          .update(payments)
          .set({ status: 'verified', transactionRef: paymentEntity.id ?? '', updatedAt: new Date() })
          .where(eq(payments.id, payRow.id));
        const durationDays = payRow.billingCycle === 'yearly' ? 365 : 30;
        const now = new Date();
        const expiry = new Date(now.getTime() + durationDays * 86_400_000);
        await db
          .update(subscriptions)
          .set({
            plan: 'pro',
            status: 'active',
            billingCycle: payRow.billingCycle,
            provider: 'razorpay',
            providerSubscriptionId: paymentEntity.id ?? '',
            startDate: now,
            renewalDate: expiry,
            expirationDate: expiry,
            cancelAtPeriodEnd: false,
            updatedAt: now,
          })
          .where(eq(subscriptions.userId, payRow.userId));
      }
    } else if (event.event === 'payment.failed' && paymentEntity?.order_id) {
      await db
        .update(payments)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(eq(payments.providerOrderId, paymentEntity.order_id));
    }
    res.json({ received: true });
  } catch (error) {
    console.error('Razorpay webhook error:', error);
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

app.post('/api/payments/stripe/create-checkout', rateLimit(10), requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ billingCycle: z.enum(['monthly', 'yearly']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select monthly or yearly billing cycle.' });
    return;
  }
  try {
    const pricing = await getPricingConfig();
    const amountInInr =
      parsed.data.billingCycle === 'yearly' ? pricing.yearlyPriceInr : pricing.monthlyPriceInr;
    const orderId = `str_${crypto.randomBytes(6).toString('hex')}`;
    const appUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;

    const session = await createStripeCheckoutSession({
      amountInInr,
      billingCycle: parsed.data.billingCycle,
      customerEmail: req.dbUser!.email,
      orderId,
      appUrl,
      userId: req.dbUser!.id,
    });

    await db.insert(payments).values({
      userId: req.dbUser!.id,
      amount: amountInInr * 100,
      currency: 'INR',
      plan: 'pro',
      billingCycle: parsed.data.billingCycle,
      provider: 'stripe',
      providerOrderId: orderId,
      transactionRef: session.id,
      status: 'pending',
    });

    res.json({ url: session.url, orderId });
  } catch (error: unknown) {
    const err = error as { statusCode?: number; message?: string; code?: string };
    res.status(err.statusCode ?? 500).json({
      error: err.message ?? 'Could not initiate Stripe checkout.',
      code: err.code,
    });
  }
});

app.post('/api/payments/stripe/webhook', async (req: Request & { rawBody?: string }, res) => {
  const sig = String(req.headers['stripe-signature'] || '');
  if (!verifyStripeWebhookSignature(req.rawBody || '', sig)) {
    res.status(400).json({ error: 'Invalid Stripe webhook signature.' });
    return;
  }
  try {
    const event = req.body as {
      type?: string;
      data?: { object?: { id?: string; client_reference_id?: string; metadata?: { orderId?: string } } };
    };
    const obj = event.data?.object;
    const orderId = obj?.metadata?.orderId || obj?.client_reference_id;
    if (event.type === 'checkout.session.completed' && orderId) {
      const [payRow] = await db.select().from(payments).where(eq(payments.providerOrderId, orderId)).limit(1);
      if (payRow && payRow.status !== 'verified') {
        await db
          .update(payments)
          .set({ status: 'verified', transactionRef: obj?.id ?? '', updatedAt: new Date() })
          .where(eq(payments.id, payRow.id));
        const durationDays = payRow.billingCycle === 'yearly' ? 365 : 30;
        const now = new Date();
        const expiry = new Date(now.getTime() + durationDays * 86_400_000);
        await db
          .update(subscriptions)
          .set({
            plan: 'pro',
            status: 'active',
            billingCycle: payRow.billingCycle,
            provider: 'stripe',
            providerSubscriptionId: obj?.id ?? '',
            startDate: now,
            renewalDate: expiry,
            expirationDate: expiry,
            cancelAtPeriodEnd: false,
            updatedAt: now,
          })
          .where(eq(subscriptions.userId, payRow.userId));
      }
    }
    res.json({ received: true });
  } catch (error) {
    console.error('Stripe webhook error:', error);
    res.status(500).json({ error: 'Stripe webhook error.' });
  }
});

app.get('/api/payments/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const history = await db
      .select()
      .from(payments)
      .where(eq(payments.userId, req.dbUser!.id))
      .orderBy(desc(payments.createdAt))
      .limit(50);
    res.json({ payments: history });
  } catch (error) {
    console.error('Payments history error:', error);
    res.status(500).json({ error: 'Could not load payment history.' });
  }
});

// Gemini AI Typing Coach (Server-side only, quota-enforced)
app.post('/api/ai/analyze', rateLimit(12), requireAuth, async (req: AuthRequest, res) => {
  try {
    const isPro = Boolean(req.subscription?.isPro);
    const pricing = await getPricingConfig();
    const limit = isPro ? pricing.proAiDailyLimit : pricing.freeAiDailyLimit;
    const used = await countTodayAiRequests(req.dbUser!.id);
    if (used >= limit) {
      res.status(429).json({
        error: isPro
          ? `You reached today's AI Coach limit (${limit} requests). It resets at midnight UTC.`
          : `You reached the Free plan limit of ${limit} AI Coach requests/day. Upgrade to Pro for ${pricing.proAiDailyLimit}/day.`,
        code: isPro ? 'RATE_LIMIT' : 'PRO_REQUIRED',
      });
      return;
    }

    const [statsRow] = await db
      .select()
      .from(userStatistics)
      .where(eq(userStatistics.userId, req.dbUser!.id))
      .limit(1);
    const history = await getUserHistory(req.dbUser!.id, isPro);
    const weakKeys = extractWeakKeys(statsRow?.weakKeyCounts ?? {}, 10);

    const analysis = await analyzeTypingPerformance({
      isPro,
      stats: {
        totalTests: statsRow?.totalTests ?? 0,
        avgWpm: statsRow?.avgWpm ?? 0,
        bestWpm: statsRow?.bestWpm ?? 0,
        avgAccuracy: statsRow?.avgAccuracy ?? 0,
        weakKeys,
      },
      recentResults: history.results.map((r) => ({
        wpm: r.wpm,
        accuracy: r.accuracy,
        mode: r.mode,
        durationSeconds: r.durationSeconds,
      })),
      userPrompt: typeof req.body?.prompt === 'string' ? req.body.prompt.slice(0, 300) : undefined,
    });

    await db.insert(aiRecommendations).values({
      userId: req.dbUser!.id,
      kind: 'analysis',
      summary: analysis.headline,
      payload: analysis,
      dateKey: formatUtcDateKey(),
    });

    res.json({ analysis, usedToday: used + 1, limit });
  } catch (error: unknown) {
    console.error('AI Coach analyze error:', error);
    const message = error instanceof Error ? error.message : 'AI Coach is currently unavailable.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/generate-practice', rateLimit(12), requireAuth, async (req: AuthRequest, res) => {
  try {
    const isPro = Boolean(req.subscription?.isPro);
    const pricing = await getPricingConfig();
    const limit = isPro ? pricing.proAiDailyLimit : pricing.freeAiDailyLimit;
    const used = await countTodayAiRequests(req.dbUser!.id);
    if (used >= limit) {
      res.status(429).json({
        error: `Daily AI Coach limit (${limit}) reached.`,
        code: isPro ? 'RATE_LIMIT' : 'PRO_REQUIRED',
      });
      return;
    }

    const parsed = z
      .object({
        weakKeys: z.array(z.string().max(3)).max(10).default([]),
        difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
        goal: z.string().max(120).default('balanced speed and accuracy'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid practice generation options.' });
      return;
    }

    const drill = await generateCustomPracticeParagraph(parsed.data);
    await db.insert(aiRecommendations).values({
      userId: req.dbUser!.id,
      kind: 'practice',
      summary: drill.title,
      payload: drill,
      dateKey: formatUtcDateKey(),
    });

    res.json({ drill, usedToday: used + 1, limit });
  } catch (error: unknown) {
    console.error('AI generate practice error:', error);
    const message = error instanceof Error ? error.message : 'AI practice generator unavailable.';
    res.status(502).json({ error: message });
  }
});

// Admin Dashboard (strictly protected)
app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({ error: 'Could not load admin overview.' });
  }
});

app.put('/api/admin/pricing', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      monthlyPriceInr: z.number().int().min(1).max(100000),
      yearlyPriceInr: z.number().int().min(1).max(1000000),
      freeHistoryLimit: z.number().int().min(1).max(1000),
      freeAiDailyLimit: z.number().int().min(0).max(500),
      proAiDailyLimit: z.number().int().min(1).max(2000),
      freeSmartPracticeLimit: z.number().int().min(0).max(500),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid pricing configuration values.' });
    return;
  }
  try {
    const updated = await updatePricingConfig(parsed.data, req.dbUser!.id);
    res.json({ pricing: updated });
  } catch (error) {
    console.error('Admin pricing update error:', error);
    res.status(500).json({ error: 'Could not update pricing.' });
  }
});

app.post('/api/admin/users/:id/suspend', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  const suspended = Boolean(req.body?.isSuspended);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  if (targetId === req.dbUser!.id) {
    res.status(400).json({ error: 'Administrators cannot suspend their own account.' });
    return;
  }
  try {
    const [updated] = await db
      .update(users)
      .set({ isSuspended: suspended, updatedAt: new Date() })
      .where(eq(users.id, targetId))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await db.insert(adminAuditLogs).values({
      adminUserId: req.dbUser!.id,
      action: suspended ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
      targetType: 'user',
      targetId: String(targetId),
      details: { email: updated.email },
    });
    res.json({ user: updated });
  } catch (error) {
    console.error('Admin suspend error:', error);
    res.status(500).json({ error: 'Could not update user status.' });
  }
});

app.post('/api/admin/challenges', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      challengeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      title: z.string().min(3).max(80),
      promptText: z.string().min(20).max(800),
      difficulty: z.enum(['Standard', 'Intermediate', 'Advanced']).default('Standard'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid YYYY-MM-DD date, title, and prompt.' });
    return;
  }
  try {
    const [row] = await db
      .insert(dailyChallenges)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: dailyChallenges.challengeDate,
        set: {
          title: parsed.data.title,
          promptText: parsed.data.promptText,
          difficulty: parsed.data.difficulty,
        },
      })
      .returning();
    await db.insert(adminAuditLogs).values({
      adminUserId: req.dbUser!.id,
      action: 'UPSERT_DAILY_CHALLENGE',
      targetType: 'daily_challenge',
      targetId: parsed.data.challengeDate,
      details: { title: parsed.data.title },
    });
    res.json({ challenge: row });
  } catch (error) {
    console.error('Admin challenge upsert error:', error);
    res.status(500).json({ error: 'Could not save daily challenge.' });
  }
});

// Mount Vite middleware in development, static dist in production
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    // Provide a lightweight no-op HMR client shim when HMR WebSockets are disabled
    // so Vite CSS/module dev transforms still inject styles without failing on ws://localhost:24678.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/socket.io')) {
        next();
        return;
      }
      try {
        const url = req.originalUrl;
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        let html = await vite.transformIndexHtml(url, template);
        html = html.replace(/<script\s+type="module"\s+src="\/@vite\/client"><\/script>\s*/g, '');
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Lazy seed after listener starts without blocking boot
  const port = Number(process.env['PORT'] || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`TypingWorld server listening on http://0.0.0.0:${port}`);
    void ensureBaseSeedData();
  });
}

void startServer();
