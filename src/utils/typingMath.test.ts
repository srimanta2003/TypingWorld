import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateConsistency,
  calculateTypingMetrics,
  computeUpdatedStreak,
  evaluateTypedText,
  extractWeakKeys,
  validateScorePlausibility,
} from './typingMath';

test('calculateTypingMetrics computes exact WPM, Raw WPM, Accuracy, and CPM', () => {
  const result = calculateTypingMetrics(
    { correct: 250, incorrect: 10, extra: 0, missed: 0, totalTyped: 260 },
    60,
  );
  assert.equal(result.wpm, 50);
  assert.equal(result.rawWpm, 52);
  assert.equal(result.cpm, 250);
  assert.equal(result.accuracy, 96.2);
});

test('calculateTypingMetrics handles zero elapsed time and empty input safely', () => {
  const zeroTime = calculateTypingMetrics(
    { correct: 100, incorrect: 0, extra: 0, missed: 0, totalTyped: 100 },
    0,
  );
  assert.deepEqual(zeroTime, { wpm: 0, rawWpm: 0, accuracy: 0, cpm: 0, consistency: 0 });

  const emptyInput = calculateTypingMetrics(
    { correct: 0, incorrect: 0, extra: 0, missed: 0, totalTyped: 0 },
    30,
  );
  assert.deepEqual(emptyInput, { wpm: 0, rawWpm: 0, accuracy: 0, cpm: 0, consistency: 0 });
});

test('evaluateTypedText detects correct, incorrect, extra, and missed chars', () => {
  const stats = evaluateTypedText('hello world test', 'helo worldx tes');
  assert.ok(stats.correct > 0);
  assert.ok(stats.incorrect > 0);
  assert.equal(stats.extra, 1);
  assert.equal(stats.missed, 1);
  assert.ok(stats.errorKeys['l'] >= 1);
});

test('calculateConsistency rewards steady typing over erratic bursts', () => {
  const steady = calculateConsistency([60, 61, 59, 60, 60]);
  const erratic = calculateConsistency([20, 110, 35, 95, 25]);
  assert.ok(steady > 95);
  assert.ok(erratic < steady);
});

test('extractWeakKeys ranks by error rate then errors', () => {
  const weak = extractWeakKeys({
    a: { errors: 1, total: 50, avgMs: 110 },
    q: { errors: 4, total: 10, avgMs: 240 },
    z: { errors: 3, total: 15, avgMs: 210 },
  });
  assert.equal(weak[0].key, 'q');
  assert.equal(weak[0].errorRate, 40);
  assert.equal(weak[1].key, 'z');
});

test('validateScorePlausibility rejects impossible or inconsistent submissions', () => {
  assert.equal(
    validateScorePlausibility({
      wpm: 80,
      rawWpm: 82,
      accuracy: 97.5,
      durationSeconds: 30,
      totalChars: 205,
      correctChars: 200,
    }).valid,
    true,
  );
  assert.equal(
    validateScorePlausibility({
      wpm: 310,
      rawWpm: 320,
      accuracy: 99,
      durationSeconds: 30,
      totalChars: 800,
      correctChars: 775,
    }).valid,
    false,
  );
  assert.equal(
    validateScorePlausibility({
      wpm: 150,
      rawWpm: 150,
      accuracy: 100,
      durationSeconds: 60,
      totalChars: 250,
      correctChars: 250,
    }).valid,
    false,
  );
});

test('computeUpdatedStreak increments consecutive days and resets after gap', () => {
  assert.deepEqual(computeUpdatedStreak(0, '', '2026-12-24'), {
    currentStreak: 1,
    lastActiveDate: '2026-12-24',
  });
  assert.deepEqual(computeUpdatedStreak(3, '2026-12-23', '2026-12-24'), {
    currentStreak: 4,
    lastActiveDate: '2026-12-24',
  });
  assert.deepEqual(computeUpdatedStreak(3, '2026-12-24', '2026-12-24'), {
    currentStreak: 3,
    lastActiveDate: '2026-12-24',
  });
  assert.deepEqual(computeUpdatedStreak(5, '2026-12-20', '2026-12-24'), {
    currentStreak: 1,
    lastActiveDate: '2026-12-24',
  });
});
