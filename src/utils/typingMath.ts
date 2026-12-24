export interface CharacterStats {
  correct: number;
  incorrect: number;
  extra: number;
  missed: number;
  totalTyped: number;
}

export interface TypingMetrics {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  cpm: number;
  consistency: number;
}

export interface WpmSample {
  second: number;
  wpm: number;
  raw: number;
  errors: number;
}

/**
 * Consistent TypingWorld scoring formulas:
 * WPM = Correct characters / 5 / elapsed minutes
 * Raw WPM = Total typed characters / 5 / elapsed minutes
 * Accuracy = Correct characters / Total typed characters * 100
 * CPM = Correct characters / elapsed minutes
 * Safely handles zero elapsed time and empty input.
 */
export function calculateTypingMetrics(
  stats: CharacterStats,
  elapsedSeconds: number,
  wpmSamples: WpmSample[] = [],
): TypingMetrics {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) {
    return { wpm: 0, rawWpm: 0, accuracy: 0, cpm: 0, consistency: 0 };
  }

  const elapsedMinutes = elapsedSeconds / 60;
  const correct = Math.max(0, Math.floor(stats.correct));
  const totalTyped = Math.max(0, Math.floor(stats.totalTyped));

  const wpm = correct / 5 / elapsedMinutes;
  const rawWpm = totalTyped / 5 / elapsedMinutes;
  const cpm = correct / elapsedMinutes;
  const accuracy = totalTyped > 0 ? Math.min(100, (correct / totalTyped) * 100) : 0;
  const consistency = calculateConsistency(wpmSamples.map((s) => s.raw));

  return {
    wpm: round1(wpm),
    rawWpm: round1(rawWpm),
    accuracy: round1(accuracy),
    cpm: Math.round(cpm),
    consistency: round1(consistency),
  };
}

export function calculateConsistency(samples: number[]): number {
  const valid = samples.filter((v) => Number.isFinite(v) && v >= 0);
  if (valid.length < 2) return valid.length === 1 && valid[0] > 0 ? 100 : 0;
  const mean = valid.reduce((acc, v) => acc + v, 0) / valid.length;
  if (mean <= 0) return 0;
  const variance = valid.reduce((acc, v) => acc + (v - mean) ** 2, 0) / valid.length;
  const stdDev = Math.sqrt(variance);
  const cv = (stdDev / mean) * 100;
  return Math.max(0, Math.min(100, 100 - cv));
}

export function evaluateTypedText(target: string, typed: string): CharacterStats & { errorKeys: Record<string, number> } {
  const targetWords = target.split(' ');
  const typedWords = typed.split(' ');
  const errorKeys: Record<string, number> = {};

  let correct = 0;
  let incorrect = 0;
  let extra = 0;
  let missed = 0;

  const isTrailingPartial = !typed.endsWith(' ');

  for (let w = 0; w < targetWords.length; w++) {
    const tWord = targetWords[w];
    const uWord = typedWords[w];
    if (uWord === undefined) {
      break;
    }

    const isLastTypedWord = w === typedWords.length - 1;
    const minLen = Math.min(tWord.length, uWord.length);

    for (let c = 0; c < minLen; c++) {
      if (tWord[c] === uWord[c]) {
        correct++;
      } else {
        incorrect++;
        const expected = tWord[c].toLowerCase();
        if (expected.trim()) {
          errorKeys[expected] = (errorKeys[expected] ?? 0) + 1;
        }
      }
    }

    if (uWord.length > tWord.length) {
      const ex = uWord.length - tWord.length;
      extra += ex;
      incorrect += ex;
    } else if (uWord.length < tWord.length && !(isLastTypedWord && isTrailingPartial)) {
      missed += tWord.length - uWord.length;
      for (let c = uWord.length; c < tWord.length; c++) {
        const expected = tWord[c].toLowerCase();
        if (expected.trim()) {
          errorKeys[expected] = (errorKeys[expected] ?? 0) + 1;
        }
      }
    }

    // Count space separator if word was completed with a space
    if (w < typedWords.length - 1) {
      correct++;
    }
  }

  const totalTyped = typed.length;
  return { correct, incorrect, extra, missed, totalTyped, errorKeys };
}

export function extractWeakKeys(
  keyStats: Record<string, { errors: number; total: number; avgMs: number }>,
  limit = 6,
): Array<{ key: string; errorRate: number; errors: number; total: number; avgMs: number }> {
  return Object.entries(keyStats)
    .filter(([k, v]) => k.length === 1 && v.total > 0)
    .map(([key, v]) => ({
      key,
      errors: v.errors,
      total: v.total,
      avgMs: Math.round(v.avgMs || 0),
      errorRate: round1((v.errors / v.total) * 100),
    }))
    .sort((a, b) => b.errorRate - a.errorRate || b.errors - a.errors || b.avgMs - a.avgMs)
    .slice(0, limit);
}

export function validateScorePlausibility(params: {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  durationSeconds: number;
  totalChars: number;
  correctChars: number;
}): { valid: boolean; reason?: string } {
  const { wpm, rawWpm, accuracy, durationSeconds, totalChars, correctChars } = params;
  if (durationSeconds < 1 || durationSeconds > 3600) {
    return { valid: false, reason: 'Invalid test duration.' };
  }
  if (wpm < 0 || wpm > 260 || rawWpm < 0 || rawWpm > 300) {
    return { valid: false, reason: 'Typing speed outside verifiable human range.' };
  }
  if (accuracy < 0 || accuracy > 100) {
    return { valid: false, reason: 'Accuracy out of bounds.' };
  }
  if (correctChars > totalChars || totalChars < 0 || correctChars < 0) {
    return { valid: false, reason: 'Character counts are inconsistent.' };
  }
  const recomputed = calculateTypingMetrics(
    { correct: correctChars, incorrect: totalChars - correctChars, extra: 0, missed: 0, totalTyped: totalChars },
    durationSeconds,
  );
  if (Math.abs(recomputed.wpm - wpm) > 4.0) {
    return { valid: false, reason: 'Reported WPM does not match character counts and duration.' };
  }
  return { valid: true };
}

export function computeUpdatedStreak(
  currentStreak: number,
  lastActiveDate: string,
  todayUtc: string,
): { currentStreak: number; lastActiveDate: string } {
  if (!lastActiveDate) return { currentStreak: 1, lastActiveDate: todayUtc };
  if (lastActiveDate === todayUtc) return { currentStreak: Math.max(1, currentStreak), lastActiveDate: todayUtc };

  const prev = new Date(`${lastActiveDate}T00:00:00Z`).getTime();
  const curr = new Date(`${todayUtc}T00:00:00Z`).getTime();
  const diffDays = Math.round((curr - prev) / 86_400_000);
  if (diffDays === 1) {
    return { currentStreak: currentStreak + 1, lastActiveDate: todayUtc };
  }
  return { currentStreak: 1, lastActiveDate: todayUtc };
}

export function formatUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
