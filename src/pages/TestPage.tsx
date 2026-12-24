import React from 'react';
import { useApp } from '../contexts/AppContext';
import { TypingEngine, type TestMode } from '../components/TypingEngine';
import { authFetch } from '../lib/firebase';
import type { TypingResultPayload } from '../types';

export const TestPage: React.FC = () => {
  const {
    firebaseUser,
    navigate,
    setLastResult,
    pendingCustomText,
    setPendingCustomText,
    pendingMode,
    setPendingMode,
    refreshProfile,
    showToast,
  } = useApp();

  const initialMode = (pendingMode as TestMode) || (pendingCustomText ? 'custom' : 'time');

  const handleComplete = async (result: TypingResultPayload) => {
    setPendingCustomText(null);
    setPendingMode(null);

    if (firebaseUser) {
      try {
        const res = await authFetch('/api/typing/results', {
          method: 'POST',
          body: JSON.stringify({
            mode: result.mode,
            durationSeconds: result.durationSeconds,
            configuredDuration: result.configuredDuration,
            wpm: result.wpm,
            rawWpm: result.rawWpm,
            accuracy: result.accuracy,
            cpm: result.cpm,
            consistency: result.consistency,
            correctChars: result.correctChars,
            incorrectChars: result.incorrectChars,
            extraChars: result.extraChars,
            missedChars: result.missedChars,
            totalChars: result.totalChars,
            wpmHistory: result.wpmHistory,
            errorKeys: result.errorKeys,
            keyTimings: result.keyTimings,
          }),
        });
        if (res.ok) {
          const savedData = (await res.json()) as { result: { id: number }; newlyUnlocked?: string[] };
          setLastResult({
            ...result,
            id: savedData.result.id,
            saved: true,
            newlyUnlocked: savedData.newlyUnlocked ?? [],
          });
          if (savedData.newlyUnlocked?.length) {
            showToast(`Achievement unlocked: ${savedData.newlyUnlocked.join(', ')}`, 'success');
          }
          void refreshProfile();
        } else {
          setLastResult({ ...result, saved: false });
        }
      } catch {
        setLastResult({ ...result, saved: false });
      }
    } else {
      setLastResult({ ...result, saved: false });
    }

    navigate('results');
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">
            Typing Test
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            {firebaseUser
              ? 'Results are verified and saved automatically to your dashboard.'
              : 'Guest mode active. Sign in anytime to save results and unlock weak-key insights.'}
          </p>
        </div>
      </div>

      <TypingEngine
        initialMode={initialMode}
        overridePrompt={pendingCustomText}
        onComplete={handleComplete}
      />
    </section>
  );
};
