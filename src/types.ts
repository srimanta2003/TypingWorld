import type { WpmSample } from './utils/typingMath';

export type PageRoute =
  | 'home'
  | 'test'
  | 'results'
  | 'practice'
  | 'multiplayer'
  | 'leaderboard'
  | 'daily'
  | 'coach'
  | 'pricing'
  | 'dashboard'
  | 'customize'
  | 'profile'
  | 'admin';

export interface TypingResultPayload {
  id?: number;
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
  wpmHistory: WpmSample[];
  errorKeys: Record<string, number>;
  keyTimings: Record<string, number>;
  createdAt?: string;
  saved?: boolean;
  newlyUnlocked?: string[];
  targetText?: string;
}

export interface UserSettings {
  theme: 'dark' | 'light';
  accentColor: 'teal' | 'violet' | 'amber' | 'emerald' | 'sky' | 'rose' | 'stone';
  fontFamily: 'JetBrains Mono' | 'IBM Plex Mono' | 'Space Mono';
  fontSize: number;
  soundEnabled: boolean;
  soundProfile: 'mechanical' | 'soft' | 'typewriter';
  soundVolume: number;
  cursorStyle: 'bar' | 'block' | 'underline';
  language: string;
  defaultDuration: number;
}

export interface AchievementItem {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  threshold: number;
  isProBadge: boolean;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface UserBundle {
  user: {
    id: number;
    email: string;
    role: string;
    isSuspended: boolean;
    createdAt: string;
  };
  profile: {
    fullName: string;
    username: string;
    avatarUrl: string;
    bio: string;
    country: string;
    currentStreak: number;
    longestStreak: number;
    lastActiveDate: string;
  };
  stats: {
    totalTests: number;
    totalTypingSeconds: number;
    avgWpm: number;
    bestWpm: number;
    avgAccuracy: number;
    bestAccuracy: number;
    weakKeyCounts: Record<string, { errors: number; total: number; avgMs: number }>;
    raceWins: number;
  };
  settings: UserSettings;
  subscription: {
    plan: 'free' | 'pro';
    status: string;
    billingCycle: string;
    provider: string;
    renewalDate: string | null;
    expirationDate: string | null;
    cancelAtPeriodEnd: boolean;
    isPro: boolean;
  };
  achievements: AchievementItem[];
  usage: {
    aiUsedToday: number;
    aiLimit: number;
    practiceUsedToday: number;
    practiceLimit: number | null;
  };
}

export interface PlanInfo {
  id: 'free' | 'pro';
  name: string;
  audience: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  limits: {
    historyLimit: number | null;
    aiDailyLimit: number;
    smartPracticeDailyLimit: number | null;
  };
  features: string[];
}

export interface GatewayStatus {
  razorpay: { configured: boolean; keyId: string | null; webhookConfigured: boolean };
  stripe: { configured: boolean; webhookConfigured: boolean };
}
