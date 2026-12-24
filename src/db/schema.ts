import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. User (Core account linked to Firebase Auth UID)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  isSuspended: boolean('is_suspended').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. UserProfile
export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  fullName: text('full_name').notNull().default(''),
  username: text('username').notNull().unique(),
  avatarUrl: text('avatar_url').notNull().default(''),
  bio: text('bio').notNull().default(''),
  country: text('country').notNull().default(''),
  currentStreak: integer('current_streak').notNull().default(0),
  longestStreak: integer('longest_streak').notNull().default(0),
  lastActiveDate: text('last_active_date').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. TypingResult
export const typingResults = pgTable(
  'typing_results',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    mode: text('mode').notNull(), // time | words | quote | paragraph | custom | punctuation | numbers | advanced | practice | daily
    durationSeconds: real('duration_seconds').notNull(),
    configuredDuration: integer('configured_duration').notNull().default(30),
    wpm: real('wpm').notNull(),
    rawWpm: real('raw_wpm').notNull(),
    accuracy: real('accuracy').notNull(),
    cpm: real('cpm').notNull(),
    consistency: real('consistency').notNull().default(0),
    correctChars: integer('correct_chars').notNull(),
    incorrectChars: integer('incorrect_chars').notNull(),
    extraChars: integer('extra_chars').notNull().default(0),
    missedChars: integer('missed_chars').notNull().default(0),
    totalChars: integer('total_chars').notNull(),
    wpmHistory: jsonb('wpm_history').$type<Array<{ second: number; wpm: number; raw: number; errors: number }>>().default([]),
    errorKeys: jsonb('error_keys').$type<Record<string, number>>().default({}),
    keyTimings: jsonb('key_timings').$type<Record<string, number>>().default({}),
    verified: boolean('verified').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('typing_results_user_created_idx').on(table.userId, table.createdAt),
    index('typing_results_wpm_idx').on(table.wpm),
    index('typing_results_created_idx').on(table.createdAt),
  ],
);

// 4. UserStatistics (Aggregated metrics for fast dashboards)
export const userStatistics = pgTable('user_statistics', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  totalTests: integer('total_tests').notNull().default(0),
  totalTypingSeconds: real('total_typing_seconds').notNull().default(0),
  avgWpm: real('avg_wpm').notNull().default(0),
  bestWpm: real('best_wpm').notNull().default(0),
  avgAccuracy: real('avg_accuracy').notNull().default(0),
  bestAccuracy: real('best_accuracy').notNull().default(0),
  weakKeyCounts: jsonb('weak_key_counts').$type<Record<string, { errors: number; total: number; avgMs: number }>>().default({}),
  raceWins: integer('race_wins').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 5. PracticeSession
export const practiceSessions = pgTable('practice_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  focusType: text('focus_type').notNull(), // weak-keys | beginner | intermediate | advanced | speed | accuracy | custom | ai
  targetKeys: jsonb('target_keys').$type<string[]>().default([]),
  wpm: real('wpm').notNull(),
  accuracy: real('accuracy').notNull(),
  durationSeconds: real('duration_seconds').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. Achievement
export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(), // speed | accuracy | consistency | competition | milestone
  threshold: integer('threshold').notNull(),
  isProBadge: boolean('is_pro_badge').notNull().default(false),
});

// 7. UserAchievement
export const userAchievements = pgTable(
  'user_achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    achievementId: integer('achievement_id').references(() => achievements.id, { onDelete: 'cascade' }).notNull(),
    progress: integer('progress').notNull().default(0),
    unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_achievement_unique_idx').on(table.userId, table.achievementId)],
);

// 8. MultiplayerRoom
export const multiplayerRooms = pgTable('multiplayer_rooms', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  isPrivate: boolean('is_private').notNull().default(false),
  status: text('status').notNull().default('waiting'), // waiting | countdown | racing | finished
  promptText: text('prompt_text').notNull(),
  maxPlayers: integer('max_players').notNull().default(5),
  createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  startedAt: timestamp('started_at'),
  finishedAt: timestamp('finished_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. MultiplayerParticipant
export const multiplayerParticipants = pgTable('multiplayer_participants', {
  id: serial('id').primaryKey(),
  roomId: integer('room_id').references(() => multiplayerRooms.id, { onDelete: 'cascade' }).notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  displayName: text('display_name').notNull(),
  wpm: real('wpm').notNull().default(0),
  accuracy: real('accuracy').notNull().default(100),
  progress: real('progress').notNull().default(0),
  position: integer('position'),
  finishedAt: timestamp('finished_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. DailyChallenge
export const dailyChallenges = pgTable('daily_challenges', {
  id: serial('id').primaryKey(),
  challengeDate: text('challenge_date').notNull().unique(), // YYYY-MM-DD (UTC)
  title: text('title').notNull(),
  promptText: text('prompt_text').notNull(),
  difficulty: text('difficulty').notNull().default('standard'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. ChallengeParticipation
export const challengeParticipations = pgTable(
  'challenge_participations',
  {
    id: serial('id').primaryKey(),
    challengeId: integer('challenge_id').references(() => dailyChallenges.id, { onDelete: 'cascade' }).notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    wpm: real('wpm').notNull(),
    rawWpm: real('raw_wpm').notNull(),
    accuracy: real('accuracy').notNull(),
    durationSeconds: real('duration_seconds').notNull(),
    attempts: integer('attempts').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('challenge_user_unique_idx').on(table.challengeId, table.userId)],
);

// 12. UserSettings
export const userSettings = pgTable('user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  theme: text('theme').notNull().default('dark'), // dark | light
  accentColor: text('accent_color').notNull().default('teal'), // teal | violet | emerald | sky | rose | stone
  fontFamily: text('font_family').notNull().default('JetBrains Mono'),
  fontSize: integer('font_size').notNull().default(24),
  soundEnabled: boolean('sound_enabled').notNull().default(false),
  soundProfile: text('sound_profile').notNull().default('mechanical'),
  soundVolume: real('sound_volume').notNull().default(0.35),
  cursorStyle: text('cursor_style').notNull().default('bar'), // bar | block | underline
  language: text('language').notNull().default('english'),
  defaultDuration: integer('default_duration').notNull().default(30),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 13. Subscription
export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  plan: text('plan').notNull().default('free'), // free | pro
  status: text('status').notNull().default('active'), // active | pending | cancelled | expired
  billingCycle: text('billing_cycle').notNull().default('none'), // none | monthly | yearly
  provider: text('provider').notNull().default('none'), // none | razorpay | stripe
  providerSubscriptionId: text('provider_subscription_id').notNull().default(''),
  startDate: timestamp('start_date').defaultNow().notNull(),
  renewalDate: timestamp('renewal_date'),
  expirationDate: timestamp('expiration_date'),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 14. Payment
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  amount: integer('amount').notNull(), // In smallest currency unit (paise / cents)
  currency: text('currency').notNull().default('INR'),
  plan: text('plan').notNull().default('pro'),
  billingCycle: text('billing_cycle').notNull().default('monthly'),
  provider: text('provider').notNull(), // razorpay | stripe
  providerOrderId: text('provider_order_id').notNull().unique(),
  transactionRef: text('transaction_ref').notNull().default(''),
  status: text('status').notNull().default('pending'), // pending | verified | failed | refunded
  metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 15. AIRecommendation
export const aiRecommendations = pgTable('ai_recommendations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  kind: text('kind').notNull(), // analysis | practice | weekly-plan
  summary: text('summary').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().default({}),
  dateKey: text('date_key').notNull(), // YYYY-MM-DD for rate limiting
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 16. Friend
export const friends = pgTable(
  'friends',
  {
    id: serial('id').primaryKey(),
    requesterId: integer('requester_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    addresseeId: integer('addressee_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    status: text('status').notNull().default('pending'), // pending | accepted
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('friends_pair_unique_idx').on(table.requesterId, table.addresseeId)],
);

// 17. AdminAuditLog
export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  adminUserId: integer('admin_user_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull().default(''),
  details: jsonb('details').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 18. PlatformConfig (Configurable pricing & feature limits managed from Admin Dashboard)
export const platformConfig = pgTable('platform_config', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
