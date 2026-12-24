import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  adminAuditLogs,
  aiRecommendations,
  challengeParticipations,
  dailyChallenges,
  payments,
  platformConfig,
  practiceSessions,
  subscriptions,
  typingResults,
  userAchievements,
  userProfiles,
  users,
  userSettings,
  userStatistics,
} from './schema.ts';
import { computeUpdatedStreak, formatUtcDateKey } from '../utils/typingMath.ts';
import { getDailyChallengeForDate } from '../utils/wordLists.ts';

export const DEFAULT_ACHIEVEMENTS = [
  { code: 'first_test', title: 'First Test', description: 'Complete your first typing test on TypingWorld.', category: 'milestone', threshold: 1, isProBadge: false },
  { code: 'wpm_30', title: '30 WPM Beginner', description: 'Reach a verified typing speed of 30 WPM.', category: 'speed', threshold: 30, isProBadge: false },
  { code: 'wpm_60', title: '60 WPM Speed Master', description: 'Reach a verified typing speed of 60 WPM.', category: 'speed', threshold: 60, isProBadge: false },
  { code: 'wpm_100', title: '100 WPM Lightning Fingers', description: 'Break the 100 WPM barrier in any test.', category: 'speed', threshold: 100, isProBadge: true },
  { code: 'acc_99', title: '99% Accuracy Champion', description: 'Finish a test with at least 99% accuracy.', category: 'accuracy', threshold: 99, isProBadge: false },
  { code: 'tests_100', title: '100 Tests Completed', description: 'Complete 100 saved typing sessions.', category: 'milestone', threshold: 100, isProBadge: false },
  { code: 'streak_7', title: '7-Day Streak', description: 'Practice typing for 7 consecutive UTC days.', category: 'consistency', threshold: 7, isProBadge: false },
  { code: 'race_winner', title: 'Competition Winner', description: 'Finish 1st in a multiplayer typing race.', category: 'competition', threshold: 1, isProBadge: true },
];

export const DEFAULT_PRICING_CONFIG = {
  monthlyPriceInr: 149,
  yearlyPriceInr: 999,
  currency: 'INR',
  freeHistoryLimit: 10,
  freeAiDailyLimit: 3,
  proAiDailyLimit: 40,
  freeSmartPracticeLimit: 3,
};

let seedDone = false;

export async function ensureBaseSeedData(): Promise<void> {
  if (seedDone) return;
  try {
    for (const ach of DEFAULT_ACHIEVEMENTS) {
      await db.insert(achievements).values(ach).onConflictDoNothing({ target: achievements.code });
    }
    await db
      .insert(platformConfig)
      .values({ key: 'pricing_and_limits', value: DEFAULT_PRICING_CONFIG })
      .onConflictDoNothing({ target: platformConfig.key });
    seedDone = true;
  } catch (error) {
    console.error('Failed to seed base config:', error);
  }
}

export async function getPricingConfig() {
  try {
    await ensureBaseSeedData();
    const rows = await db
      .select()
      .from(platformConfig)
      .where(eq(platformConfig.key, 'pricing_and_limits'))
      .limit(1);
    const raw = (rows[0]?.value ?? {}) as Partial<typeof DEFAULT_PRICING_CONFIG>;
    return {
      monthlyPriceInr: Number(raw.monthlyPriceInr ?? DEFAULT_PRICING_CONFIG.monthlyPriceInr),
      yearlyPriceInr: Number(raw.yearlyPriceInr ?? DEFAULT_PRICING_CONFIG.yearlyPriceInr),
      currency: String(raw.currency ?? DEFAULT_PRICING_CONFIG.currency),
      freeHistoryLimit: Number(raw.freeHistoryLimit ?? DEFAULT_PRICING_CONFIG.freeHistoryLimit),
      freeAiDailyLimit: Number(raw.freeAiDailyLimit ?? DEFAULT_PRICING_CONFIG.freeAiDailyLimit),
      proAiDailyLimit: Number(raw.proAiDailyLimit ?? DEFAULT_PRICING_CONFIG.proAiDailyLimit),
      freeSmartPracticeLimit: Number(raw.freeSmartPracticeLimit ?? DEFAULT_PRICING_CONFIG.freeSmartPracticeLimit),
    };
  } catch (error) {
    console.error('Failed to load pricing config:', error);
    return DEFAULT_PRICING_CONFIG;
  }
}

export async function updatePricingConfig(next: Partial<typeof DEFAULT_PRICING_CONFIG>, adminUserId: number) {
  try {
    const current = await getPricingConfig();
    const merged = { ...current, ...next };
    await db
      .insert(platformConfig)
      .values({ key: 'pricing_and_limits', value: merged, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformConfig.key,
        set: { value: merged, updatedAt: new Date() },
      });
    await db.insert(adminAuditLogs).values({
      adminUserId,
      action: 'UPDATE_PRICING_CONFIG',
      targetType: 'platform_config',
      targetId: 'pricing_and_limits',
      details: merged,
    });
    return merged;
  } catch (error) {
    console.error('Failed to update pricing config:', error);
    throw new Error('Could not update pricing configuration.', { cause: error });
  }
}

export async function ensureUserAccount(uid: string, email: string, fullName: string, grantAdminFromEnv: boolean) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let user = existing[0];

    if (!user) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: email || `${uid}@typingworld.local`,
          role: grantAdminFromEnv ? 'admin' : 'user',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email: email || `${uid}@typingworld.local`, updatedAt: new Date() },
        })
        .returning();
      user = inserted[0];
    } else if (grantAdminFromEnv && user.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
      user = updated[0];
    }

    const baseHandle = (email.split('@')[0] || fullName || 'typist')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 16) || 'typist';

    await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        fullName: fullName || baseHandle,
        username: `${baseHandle}_${user.id}`,
      })
      .onConflictDoNothing({ target: userProfiles.userId });

    await db
      .insert(userStatistics)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userStatistics.userId });

    await db
      .insert(userSettings)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userSettings.userId });

    await db
      .insert(subscriptions)
      .values({ userId: user.id, plan: 'free', status: 'active', billingCycle: 'none', provider: 'none' })
      .onConflictDoNothing({ target: subscriptions.userId });

    return user;
  } catch (error) {
    console.error('Database user bootstrap failed:', error);
    throw new Error('Could not load user account. Please try again.', { cause: error });
  }
}

export async function getEffectiveSubscription(userId: number) {
  try {
    const rows = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
    const sub = rows[0];
    if (!sub) {
      return {
        plan: 'free',
        status: 'active',
        billingCycle: 'none',
        provider: 'none',
        renewalDate: null,
        expirationDate: null,
        cancelAtPeriodEnd: false,
        isPro: false,
      };
    }

    const now = Date.now();
    const expired = sub.expirationDate && new Date(sub.expirationDate).getTime() < now;
    if (sub.plan === 'pro' && expired && sub.status !== 'expired') {
      await db
        .update(subscriptions)
        .set({ plan: 'free', status: 'expired', updatedAt: new Date() })
        .where(eq(subscriptions.userId, userId));
      return {
        ...sub,
        plan: 'free',
        status: 'expired',
        isPro: false,
      };
    }

    const isPro = sub.plan === 'pro' && (sub.status === 'active' || sub.status === 'cancelled') && !expired;
    return {
      plan: isPro ? 'pro' : 'free',
      status: sub.status,
      billingCycle: sub.billingCycle,
      provider: sub.provider,
      renewalDate: sub.renewalDate,
      expirationDate: sub.expirationDate,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      isPro,
    };
  } catch (error) {
    console.error('Failed to fetch subscription:', error);
    throw new Error('Could not load subscription status.', { cause: error });
  }
}

export async function getFullUserBundle(userId: number) {
  try {
    await ensureBaseSeedData();
    const [uRows, pRows, sRows, setRows, sub] = await Promise.all([
      db.select({ id: users.id, email: users.email, role: users.role, isSuspended: users.isSuspended, createdAt: users.createdAt }).from(users).where(eq(users.id, userId)).limit(1),
      db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1),
      db.select().from(userStatistics).where(eq(userStatistics.userId, userId)).limit(1),
      db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
      getEffectiveSubscription(userId),
    ]);
    return {
      user: uRows[0],
      profile: pRows[0],
      stats: sRows[0],
      settings: setRows[0],
      subscription: sub,
    };
  } catch (error) {
    console.error('Failed to load user bundle:', error);
    throw new Error('Could not load profile data.', { cause: error });
  }
}

export async function saveTypingResult(
  userId: number,
  payload: {
    mode: string;
    durationSeconds: number;
    configuredDuration: number;
    wpm: number;
    rawWpm: number;
    accuracy: number;
    cpm: number;
    consistency: number;
    correctChars: number;
    incorrectChars: number;
    extraChars: number;
    missedChars: number;
    totalChars: number;
    wpmHistory: Array<{ second: number; wpm: number; raw: number; errors: number }>;
    errorKeys: Record<string, number>;
    keyTimings: Record<string, number>;
  },
) {
  try {
    await ensureBaseSeedData();
    const [inserted] = await db
      .insert(typingResults)
      .values({
        userId,
        mode: payload.mode,
        durationSeconds: payload.durationSeconds,
        configuredDuration: payload.configuredDuration,
        wpm: payload.wpm,
        rawWpm: payload.rawWpm,
        accuracy: payload.accuracy,
        cpm: payload.cpm,
        consistency: payload.consistency,
        correctChars: payload.correctChars,
        incorrectChars: payload.incorrectChars,
        extraChars: payload.extraChars,
        missedChars: payload.missedChars,
        totalChars: payload.totalChars,
        wpmHistory: payload.wpmHistory,
        errorKeys: payload.errorKeys,
        keyTimings: payload.keyTimings,
        verified: true,
      })
      .returning();

    // Update aggregate stats
    const [statsRow] = await db.select().from(userStatistics).where(eq(userStatistics.userId, userId)).limit(1);
    const prevTotal = statsRow?.totalTests ?? 0;
    const nextTotal = prevTotal + 1;
    const prevAvgWpm = statsRow?.avgWpm ?? 0;
    const prevAvgAcc = statsRow?.avgAccuracy ?? 0;
    const weakMap: Record<string, { errors: number; total: number; avgMs: number }> = {
      ...(statsRow?.weakKeyCounts ?? {}),
    };

    for (const [k, count] of Object.entries(payload.errorKeys)) {
      const key = k.toLowerCase();
      if (key.length !== 1) continue;
      const existing = weakMap[key] ?? { errors: 0, total: 0, avgMs: 0 };
      existing.errors += count;
      existing.total += Math.max(count, 1);
      weakMap[key] = existing;
    }
    for (const [k, ms] of Object.entries(payload.keyTimings)) {
      const key = k.toLowerCase();
      if (key.length !== 1) continue;
      const existing = weakMap[key] ?? { errors: 0, total: 0, avgMs: 0 };
      existing.total += 1;
      existing.avgMs = existing.avgMs > 0 ? (existing.avgMs + ms) / 2 : ms;
      weakMap[key] = existing;
    }

    const bestWpm = Math.max(statsRow?.bestWpm ?? 0, payload.wpm);
    const bestAccuracy = Math.max(statsRow?.bestAccuracy ?? 0, payload.accuracy);

    await db
      .update(userStatistics)
      .set({
        totalTests: nextTotal,
        totalTypingSeconds: (statsRow?.totalTypingSeconds ?? 0) + payload.durationSeconds,
        avgWpm: Math.round(((prevAvgWpm * prevTotal + payload.wpm) / nextTotal) * 10) / 10,
        bestWpm,
        avgAccuracy: Math.round(((prevAvgAcc * prevTotal + payload.accuracy) / nextTotal) * 10) / 10,
        bestAccuracy,
        weakKeyCounts: weakMap,
        updatedAt: new Date(),
      })
      .where(eq(userStatistics.userId, userId));

    // Update streak
    const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
    const todayUtc = formatUtcDateKey();
    const updatedStreak = computeUpdatedStreak(profile?.currentStreak ?? 0, profile?.lastActiveDate ?? '', todayUtc);
    await db
      .update(userProfiles)
      .set({
        currentStreak: updatedStreak.currentStreak,
        longestStreak: Math.max(profile?.longestStreak ?? 0, updatedStreak.currentStreak),
        lastActiveDate: updatedStreak.lastActiveDate,
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, userId));

    // Unlock achievements
    const allAch = await db.select().from(achievements);
    const newlyUnlocked: string[] = [];
    for (const ach of allAch) {
      let qualifies = false;
      if (ach.code === 'first_test' && nextTotal >= 1) qualifies = true;
      if (ach.code === 'wpm_30' && bestWpm >= 30) qualifies = true;
      if (ach.code === 'wpm_60' && bestWpm >= 60) qualifies = true;
      if (ach.code === 'wpm_100' && bestWpm >= 100) qualifies = true;
      if (ach.code === 'acc_99' && payload.accuracy >= 99) qualifies = true;
      if (ach.code === 'tests_100' && nextTotal >= 100) qualifies = true;
      if (ach.code === 'streak_7' && updatedStreak.currentStreak >= 7) qualifies = true;

      if (qualifies) {
        const res = await db
          .insert(userAchievements)
          .values({ userId, achievementId: ach.id, progress: 100 })
          .onConflictDoNothing()
          .returning();
        if (res.length > 0) newlyUnlocked.push(ach.title);
      }
    }

    return { result: inserted, newlyUnlocked };
  } catch (error) {
    console.error('Failed to save typing result:', error);
    throw new Error('Could not save typing result.', { cause: error });
  }
}

export async function getUserHistory(userId: number, isPro: boolean, days?: number) {
  try {
    const config = await getPricingConfig();
    const limit = isPro ? 250 : config.freeHistoryLimit;
    const conditions = [eq(typingResults.userId, userId)];
    if (days && days > 0) {
      const since = new Date(Date.now() - days * 86_400_000);
      conditions.push(gte(typingResults.createdAt, since));
    }
    const rows = await db
      .select()
      .from(typingResults)
      .where(and(...conditions))
      .orderBy(desc(typingResults.createdAt))
      .limit(limit);
    return { results: rows, limitApplied: isPro ? null : limit };
  } catch (error) {
    console.error('Failed to load typing history:', error);
    throw new Error('Could not load typing history.', { cause: error });
  }
}

export async function getLeaderboard(period: 'daily' | 'weekly' | 'monthly' | 'all-time') {
  try {
    let sinceDate: Date | null = null;
    const now = Date.now();
    if (period === 'daily') sinceDate = new Date(now - 86_400_000);
    if (period === 'weekly') sinceDate = new Date(now - 7 * 86_400_000);
    if (period === 'monthly') sinceDate = new Date(now - 30 * 86_400_000);

    const whereClause = sinceDate
      ? and(eq(typingResults.verified, true), gte(typingResults.createdAt, sinceDate))
      : eq(typingResults.verified, true);

    const rows = await db
      .select({
        userId: typingResults.userId,
        username: userProfiles.username,
        avatarUrl: userProfiles.avatarUrl,
        wpm: sql<number>`MAX(${typingResults.wpm})`.as('best_wpm'),
        accuracy: sql<number>`ROUND(AVG(${typingResults.accuracy})::numeric, 1)`.as('avg_acc'),
        tests: sql<number>`COUNT(${typingResults.id})::int`.as('test_count'),
      })
      .from(typingResults)
      .innerJoin(userProfiles, eq(typingResults.userId, userProfiles.userId))
      .where(whereClause)
      .groupBy(typingResults.userId, userProfiles.username, userProfiles.avatarUrl)
      .orderBy(desc(sql`MAX(${typingResults.wpm})`))
      .limit(50);

    return rows.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      username: r.username,
      avatarUrl: r.avatarUrl,
      wpm: Number(r.wpm),
      accuracy: Number(r.accuracy),
      tests: Number(r.tests),
    }));
  } catch (error) {
    console.error('Failed to load leaderboard:', error);
    throw new Error('Could not load leaderboard.', { cause: error });
  }
}

export async function ensureTodayDailyChallenge() {
  try {
    const today = formatUtcDateKey();
    const existing = await db
      .select()
      .from(dailyChallenges)
      .where(eq(dailyChallenges.challengeDate, today))
      .limit(1);
    if (existing[0]) return existing[0];

    const seed = getDailyChallengeForDate(today);
    const [inserted] = await db
      .insert(dailyChallenges)
      .values(seed)
      .onConflictDoNothing({ target: dailyChallenges.challengeDate })
      .returning();
    if (inserted) return inserted;

    const retry = await db
      .select()
      .from(dailyChallenges)
      .where(eq(dailyChallenges.challengeDate, today))
      .limit(1);
    return retry[0];
  } catch (error) {
    console.error('Failed to ensure daily challenge:', error);
    throw new Error('Could not load daily challenge.', { cause: error });
  }
}

export async function getDailyChallengeStandings(challengeId: number) {
  try {
    const rows = await db
      .select({
        userId: challengeParticipations.userId,
        username: userProfiles.username,
        wpm: challengeParticipations.wpm,
        accuracy: challengeParticipations.accuracy,
        durationSeconds: challengeParticipations.durationSeconds,
        attempts: challengeParticipations.attempts,
      })
      .from(challengeParticipations)
      .innerJoin(userProfiles, eq(challengeParticipations.userId, userProfiles.userId))
      .where(eq(challengeParticipations.challengeId, challengeId))
      .orderBy(desc(challengeParticipations.wpm))
      .limit(30);
    return rows.map((r, i) => ({ rank: i + 1, ...r }));
  } catch (error) {
    console.error('Failed to load daily standings:', error);
    throw new Error('Could not load daily standings.', { cause: error });
  }
}

export async function getUserAchievementsList(userId: number) {
  try {
    await ensureBaseSeedData();
    const [allAch, unlocked] = await Promise.all([
      db.select().from(achievements),
      db.select().from(userAchievements).where(eq(userAchievements.userId, userId)),
    ]);
    const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));
    return allAch.map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.id),
      unlockedAt: unlockedMap.get(a.id) ?? null,
    }));
  } catch (error) {
    console.error('Failed to load achievements:', error);
    throw new Error('Could not load achievements.', { cause: error });
  }
}

export async function countTodayAiRequests(userId: number): Promise<number> {
  const today = formatUtcDateKey();
  const rows = await db
    .select({ cnt: sql<number>`COUNT(*)::int` })
    .from(aiRecommendations)
    .where(and(eq(aiRecommendations.userId, userId), eq(aiRecommendations.dateKey, today)));
  return Number(rows[0]?.cnt ?? 0);
}

export async function countTodayPracticeSessions(userId: number): Promise<number> {
  const since = new Date(`${formatUtcDateKey()}T00:00:00Z`);
  const rows = await db
    .select({ cnt: sql<number>`COUNT(*)::int` })
    .from(practiceSessions)
    .where(and(eq(practiceSessions.userId, userId), gte(practiceSessions.createdAt, since)));
  return Number(rows[0]?.cnt ?? 0);
}

export async function getAdminOverview() {
  try {
    await ensureBaseSeedData();
    const [
      userCountRes,
      subRows,
      paymentRows,
      recentUsers,
      auditRows,
      pricing,
    ] = await Promise.all([
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(users),
      db.select().from(subscriptions),
      db.select().from(payments).orderBy(desc(payments.createdAt)).limit(50),
      db
        .select({
          id: users.id,
          email: users.email,
          role: users.role,
          isSuspended: users.isSuspended,
          createdAt: users.createdAt,
          username: userProfiles.username,
          plan: subscriptions.plan,
          subStatus: subscriptions.status,
        })
        .from(users)
        .leftJoin(userProfiles, eq(users.id, userProfiles.userId))
        .leftJoin(subscriptions, eq(users.id, subscriptions.userId))
        .orderBy(desc(users.createdAt))
        .limit(50),
      db.select().from(adminAuditLogs).orderBy(desc(adminAuditLogs.createdAt)).limit(30),
      getPricingConfig(),
    ]);

    const proCount = subRows.filter((s) => s.plan === 'pro' && s.status === 'active').length;
    const freeCount = subRows.length - proCount;
    const totalRevenue = paymentRows
      .filter((p) => p.status === 'verified')
      .reduce((acc, p) => acc + p.amount, 0) / 100;
    const failedPayments = paymentRows.filter((p) => p.status === 'failed').length;

    return {
      metrics: {
        totalUsers: Number(userCountRes[0]?.cnt ?? 0),
        proSubscribers: proCount,
        freeSubscribers: Math.max(0, freeCount),
        totalRevenueInr: totalRevenue,
        failedPayments,
      },
      users: recentUsers,
      payments: paymentRows,
      auditLogs: auditRows,
      pricing,
    };
  } catch (error) {
    console.error('Failed to load admin overview:', error);
    throw new Error('Could not load admin dashboard.', { cause: error });
  }
}
