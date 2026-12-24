import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX, Edit3 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { calculateTypingMetrics, evaluateTypedText, type WpmSample } from '../utils/typingMath';
import { generateWordSequence } from '../utils/wordLists';
import { playKeySound } from '../utils/soundEngine';
import type { TypingResultPayload } from '../types';

export type TestMode =
  | 'time'
  | 'words'
  | 'quote'
  | 'paragraph'
  | 'custom'
  | 'punctuation'
  | 'numbers'
  | 'advanced';

interface TypingEngineProps {
  compact?: boolean;
  initialMode?: TestMode;
  overridePrompt?: string | null;
  challengeMode?: boolean;
  onComplete?: (result: TypingResultPayload) => void;
}

const MODES: Array<{ id: TestMode; label: string }> = [
  { id: 'time', label: 'Time' },
  { id: 'words', label: 'Words' },
  { id: 'quote', label: 'Quote' },
  { id: 'paragraph', label: 'Paragraph' },
  { id: 'punctuation', label: 'Punctuation' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'custom', label: 'Custom' },
];

const DURATIONS = [15, 30, 60, 120];
const WORD_COUNTS = [15, 25, 50, 100];

export const TypingEngine: React.FC<TypingEngineProps> = ({
  compact = false,
  initialMode = 'time',
  overridePrompt = null,
  challengeMode = false,
  onComplete,
}) => {
  const { settings, updateLocalSettings } = useApp();
  const [mode, setMode] = useState<TestMode>(initialMode);
  const [duration, setDuration] = useState<number>(compact ? 30 : settings.defaultDuration || 30);
  const [customDurationInput, setCustomDurationInput] = useState<string>('45');
  const [showCustomDuration, setShowCustomDuration] = useState(false);
  const [wordCount, setWordCount] = useState<number>(25);
  const [customTextDraft, setCustomTextDraft] = useState<string>('');
  const [showCustomModal, setShowCustomModal] = useState(false);

  const [targetText, setTargetText] = useState<string>(() =>
    overridePrompt?.trim()
      ? overridePrompt.trim()
      : generateWordSequence({ mode: initialMode, wordCount: initialMode === 'words' ? 25 : 55 }),
  );
  const [typed, setTyped] = useState<string>('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [focused, setFocused] = useState<boolean>(true);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeWordRef = useRef<HTMLSpanElement>(null);
  const lastKeyTimeRef = useRef<number | null>(null);
  const keyTimingsRef = useRef<Record<string, number>>({});
  const samplesRef = useRef<WpmSample[]>([]);
  const typedRef = useRef<string>('');
  const finishedRef = useRef<boolean>(false);
  const targetTextRef = useRef<string>(targetText);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    typedRef.current = typed;
  }, [typed]);
  useEffect(() => {
    finishedRef.current = finished;
  }, [finished]);
  useEffect(() => {
    targetTextRef.current = targetText;
  }, [targetText]);
  useEffect(() => {
    startedAtRef.current = startedAt;
  }, [startedAt]);

  const isTimedMode = !challengeMode && (mode === 'time' || mode === 'punctuation' || mode === 'numbers' || mode === 'advanced');

  const rebuildPrompt = useCallback(
    (nextMode: TestMode, nextWordCount: number, customOverride?: string | null) => {
      const prompt = customOverride?.trim()
        ? customOverride.trim()
        : generateWordSequence({
            mode: nextMode,
            wordCount: nextMode === 'words' ? nextWordCount : compact ? 36 : 70,
            punctuation: nextMode === 'punctuation' || nextMode === 'advanced',
            numbers: nextMode === 'numbers' || nextMode === 'advanced',
            customText: nextMode === 'custom' ? customTextDraft : '',
          });
      setTargetText(prompt);
      setTyped('');
      setStartedAt(null);
      setElapsedSeconds(0);
      setFinished(false);
      setSamples([]);
      samplesRef.current = [];
      keyTimingsRef.current = {};
      lastKeyTimeRef.current = null;
      window.setTimeout(() => inputRef.current?.focus(), 40);
    },
    [compact, customTextDraft],
  );

  useEffect(() => {
    if (overridePrompt && overridePrompt.trim()) {
      setTargetText(overridePrompt.trim());
      setTyped('');
      setStartedAt(null);
      setElapsedSeconds(0);
      setFinished(false);
      setSamples([]);
      samplesRef.current = [];
      keyTimingsRef.current = {};
      lastKeyTimeRef.current = null;
    }
  }, [overridePrompt]);

  const finalizeTest = useCallback(
    (finalTyped: string, finalElapsed: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setFinished(true);

      const safeElapsed = Math.max(0.5, finalElapsed);
      const evalStats = evaluateTypedText(targetTextRef.current, finalTyped);
      const metrics = calculateTypingMetrics(evalStats, safeElapsed, samplesRef.current);

      const result: TypingResultPayload = {
        mode: challengeMode ? 'daily' : mode,
        durationSeconds: Math.round(safeElapsed * 10) / 10,
        configuredDuration: isTimedMode ? duration : Math.round(safeElapsed),
        wpm: metrics.wpm,
        rawWpm: metrics.rawWpm,
        accuracy: metrics.accuracy,
        cpm: metrics.cpm,
        consistency: metrics.consistency,
        correctChars: evalStats.correct,
        incorrectChars: evalStats.incorrect,
        extraChars: evalStats.extra,
        missedChars: evalStats.missed,
        totalChars: evalStats.totalTyped,
        wpmHistory: samplesRef.current.length
          ? samplesRef.current
          : [{ second: Math.max(1, Math.round(safeElapsed)), wpm: metrics.wpm, raw: metrics.rawWpm, errors: evalStats.incorrect }],
        errorKeys: evalStats.errorKeys,
        keyTimings: keyTimingsRef.current,
        targetText: targetTextRef.current,
      };
      onComplete?.(result);
    },
    [challengeMode, duration, isTimedMode, mode, onComplete],
  );

  // Live timer & per-second sampling
  useEffect(() => {
    if (!startedAt || finished) return;
    const interval = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      setElapsedSeconds(elapsed);

      const sec = Math.floor(elapsed);
      if (sec >= 1 && (samplesRef.current.length === 0 || samplesRef.current[samplesRef.current.length - 1].second < sec)) {
        const evalStats = evaluateTypedText(targetTextRef.current, typedRef.current);
        const m = calculateTypingMetrics(evalStats, elapsed);
        const nextSample: WpmSample = { second: sec, wpm: m.wpm, raw: m.rawWpm, errors: evalStats.incorrect };
        samplesRef.current = [...samplesRef.current, nextSample];
        setSamples(samplesRef.current);
      }

      if (isTimedMode && elapsed >= duration) {
        window.clearInterval(interval);
        setElapsedSeconds(duration);
        finalizeTest(typedRef.current, duration);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [duration, finalizeTest, finished, isTimedMode, startedAt]);

  // Keep active word scrolled smoothly into view
  useEffect(() => {
    const el = activeWordRef.current;
    const container = containerRef.current;
    if (!el || !container) return;
    const elTop = el.offsetTop;
    if (elTop > container.scrollTop + container.clientHeight - 64) {
      container.scrollTop = Math.max(0, elTop - 48);
    } else if (elTop < container.scrollTop) {
      container.scrollTop = Math.max(0, elTop - 24);
    }
  }, [typed]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (finished) return;
    const val = e.target.value;
    const prev = typed;

    const now = Date.now();
    if (!startedAt && val.length > 0) {
      setStartedAt(now);
      startedAtRef.current = now;
    }

    if (val.length > prev.length) {
      const addedChar = val[val.length - 1];
      const expectedChar = targetText[val.length - 1];
      const isErr = expectedChar !== undefined && addedChar !== expectedChar;

      if (settings.soundEnabled) {
        playKeySound(settings.soundProfile, settings.soundVolume, isErr);
      }
      if (lastKeyTimeRef.current && expectedChar && expectedChar.trim()) {
        const dt = now - lastKeyTimeRef.current;
        if (dt > 10 && dt < 2500) {
          const k = expectedChar.toLowerCase();
          keyTimingsRef.current[k] = keyTimingsRef.current[k]
            ? Math.round((keyTimingsRef.current[k] + dt) / 2)
            : dt;
        }
      }
      lastKeyTimeRef.current = now;
    }

    setTyped(val);

    // Finish on exact text completion for non-timed modes or daily challenge
    if (!isTimedMode && val.length >= targetText.length) {
      const elap = startedAtRef.current ? (now - startedAtRef.current) / 1000 : 1;
      finalizeTest(val, elap);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      rebuildPrompt(mode, wordCount, overridePrompt);
    }
  };

  const liveEval = useMemo(() => evaluateTypedText(targetText, typed), [targetText, typed]);
  const liveMetrics = useMemo(
    () => calculateTypingMetrics(liveEval, elapsedSeconds, samples),
    [elapsedSeconds, liveEval, samples],
  );
  const remainingTime = isTimedMode ? Math.max(0, Math.ceil(duration - elapsedSeconds)) : Math.floor(elapsedSeconds);

  const words = useMemo(() => targetText.split(' '), [targetText]);
  const typedWords = useMemo(() => typed.split(' '), [typed]);
  const activeWordIdx = typedWords.length - 1;

  const fontSizeStyle = compact ? Math.min(22, settings.fontSize) : settings.fontSize;

  return (
    <div className="w-full">
      {/* Mode & Duration Toolbar */}
      {!challengeMode && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Test mode">
            {(compact ? MODES.slice(0, 4) : MODES).map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => {
                  setMode(m.id);
                  if (m.id === 'custom') {
                    setShowCustomModal(true);
                  } else {
                    rebuildPrompt(m.id, wordCount);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  mode === m.id
                    ? 'bg-black/10 dark:bg-white/12 text-[#0F172A] dark:text-[#EDF2F7]'
                    : 'text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isTimedMode && (
              <div className="flex items-center gap-1 border-l border-slate-900/10 dark:border-[#1E2C3E] pl-3">
                {DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setDuration(sec);
                      setShowCustomDuration(false);
                      rebuildPrompt(mode, wordCount);
                    }}
                    className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                      duration === sec && !showCustomDuration
                        ? 'text-[#0B111A] font-semibold'
                        : 'text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
                    }`}
                    style={duration === sec && !showCustomDuration ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}
                  >
                    {sec}s
                  </button>
                ))}
                {!compact && (
                  <button
                    type="button"
                    onClick={() => setShowCustomDuration((v) => !v)}
                    className="px-2 py-1 rounded text-xs text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7] cursor-pointer"
                    aria-label="Custom test duration"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {mode === 'words' && (
              <div className="flex items-center gap-1 border-l border-slate-900/10 dark:border-[#1E2C3E] pl-3">
                {WORD_COUNTS.map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      setWordCount(cnt);
                      rebuildPrompt('words', cnt);
                    }}
                    className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                      wordCount === cnt
                        ? 'font-semibold'
                        : 'text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
                    }`}
                    style={wordCount === cnt ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => void updateLocalSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label={settings.soundEnabled ? 'Mute keyboard sounds' : 'Enable keyboard sounds'}
              className="p-1.5 rounded-md text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-[var(--accent-text)]" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {showCustomDuration && (
        <div className="mb-4 flex items-center gap-2 text-xs">
          <label htmlFor="custom-sec" className="text-[#475569] dark:text-[#8B9EB3]">
            Custom seconds:
          </label>
          <input
            id="custom-sec"
            type="number"
            min={10}
            max={600}
            value={customDurationInput}
            onChange={(e) => setCustomDurationInput(e.target.value)}
            className="w-20 px-2 py-1 rounded border border-slate-900/15 dark:border-[#243449] bg-transparent font-mono tabular-nums text-[#0F172A] dark:text-[#EDF2F7]"
          />
          <button
            type="button"
            onClick={() => {
              const val = Math.min(600, Math.max(10, Number(customDurationInput) || 30));
              setDuration(val);
              setShowCustomDuration(false);
              rebuildPrompt(mode, wordCount);
            }}
            className="px-3 py-1 rounded font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Apply
          </button>
        </div>
      )}

      {/* Live Metrics Strip */}
      <div className="mb-3 grid grid-cols-4 sm:grid-cols-6 gap-3 sm:gap-4 text-left">
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">{isTimedMode ? 'Time' : 'Elapsed'}</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[var(--accent-text)]" data-testid="live-timer">
            {remainingTime}s
          </p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">WPM</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]" data-testid="live-wpm">
            {Math.round(liveMetrics.wpm)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Raw</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">
            {Math.round(liveMetrics.rawWpm)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Accuracy</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]" data-testid="live-accuracy">
            {typed.length > 0 ? `${liveMetrics.accuracy.toFixed(1)}%` : '—'}
          </p>
        </div>
        <div className="hidden sm:block">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">CPM</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">
            {liveMetrics.cpm}
          </p>
        </div>
        <div className="hidden sm:block">
          <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Chars</p>
          <p className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#EDF2F7]">
            <span className="text-emerald-500">{liveEval.correct}</span>
            <span className="text-[#475569] dark:text-[#8B9EB3]">/</span>
            <span className="text-red-500">{liveEval.incorrect}</span>
          </p>
        </div>
      </div>

      {/* Interactive Typing Surface */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={`relative rounded-2xl border transition-colors cursor-text bg-white dark:bg-[#121B28] ${
          focused ? 'border-[var(--accent)]/60' : 'border-slate-900/10 dark:border-[#1E2C3E]'
        } ${compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'}`}
      >
        <input
          ref={inputRef}
          type="text"
          value={typed}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-label="Typing test input"
          className="sr-only"
          data-testid="typing-input"
        />

        <div
          ref={containerRef}
          className={`overflow-y-auto leading-[1.75] tracking-wide select-none pb-2 ${compact ? 'max-h-[172px]' : 'max-h-[224px]'}`}
          style={{
            fontFamily: `"${settings.fontFamily}", "JetBrains Mono", monospace`,
            fontSize: `${fontSizeStyle}px`,
          }}
        >
          <div className="flex flex-wrap gap-x-[0.55em] gap-y-[0.22em]">
            {words.map((word, wIdx) => {
              const userWord = typedWords[wIdx];
              const isCurrent = wIdx === activeWordIdx && !finished;
              const isPast = wIdx < activeWordIdx;
              const extraChars = userWord && userWord.length > word.length ? userWord.slice(word.length) : '';

              return (
                <span
                  key={`${wIdx}-${word}`}
                  ref={isCurrent ? activeWordRef : undefined}
                  className={`relative inline-flex ${
                    isPast && userWord !== word ? 'underline decoration-red-500/70 decoration-2 underline-offset-4' : ''
                  }`}
                >
                  {word.split('').map((ch, cIdx) => {
                    const typedCh = userWord?.[cIdx];
                    const showCaretHere = isCurrent && (userWord?.length ?? 0) === cIdx;

                    let colorClass = 'text-[#475569]/70 dark:text-[#8B9EB3]/55';
                    if (typedCh !== undefined) {
                      colorClass =
                        typedCh === ch
                          ? 'text-[#0F172A] dark:text-[#EDF2F7]'
                          : 'text-red-500 dark:text-red-400';
                    }

                    return (
                      <span
                        key={cIdx}
                        className={`relative ${colorClass} ${
                          showCaretHere && settings.cursorStyle === 'block'
                            ? 'bg-[var(--accent)]/35 rounded-[2px]'
                            : ''
                        } ${
                          showCaretHere && settings.cursorStyle === 'underline'
                            ? 'border-b-2 border-[var(--accent)]'
                            : ''
                        }`}
                      >
                        {showCaretHere && settings.cursorStyle === 'bar' && (
                          <span
                            aria-hidden="true"
                            className="caret-blink absolute -left-[1px] top-[0.12em] h-[1.15em] w-[2px] rounded-full"
                            style={{ backgroundColor: 'var(--accent)' }}
                          />
                        )}
                        {ch}
                      </span>
                    );
                  })}

                  {extraChars.split('').map((ex, eIdx) => (
                    <span key={`ex-${eIdx}`} className="text-red-600/80 dark:text-red-400/80 bg-red-500/10 rounded-[2px]">
                      {ex}
                    </span>
                  ))}

                  {isCurrent && (userWord?.length ?? 0) >= word.length && settings.cursorStyle === 'bar' && (
                    <span
                      aria-hidden="true"
                      className="caret-blink absolute -right-[2px] top-[0.12em] h-[1.15em] w-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-black/5 dark:border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#8B9EB3]">
          <span>
            {finished
              ? 'Test finished.'
              : startedAt
                ? 'Press Esc anytime to restart'
                : 'Click the text and start typing to begin'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              rebuildPrompt(mode, wordCount, overridePrompt);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Custom Text Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#0F172A] dark:text-[#EDF2F7]">Custom Typing Text</h3>
            <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
              Paste your own passage, notes, or code snippet to practice.
            </p>
            <textarea
              value={customTextDraft}
              onChange={(e) => setCustomTextDraft(e.target.value)}
              rows={5}
              placeholder="Paste or type your passage here..."
              className="mt-4 w-full rounded-xl border border-slate-900/15 dark:border-[#243449] bg-transparent p-3 text-sm font-mono text-[#0F172A] dark:text-[#EDF2F7] focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCustomModal(false);
                  rebuildPrompt('custom', wordCount, customTextDraft || 'Practice makes steady speed and clean accuracy.');
                }}
                className="px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Start Custom Test
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
