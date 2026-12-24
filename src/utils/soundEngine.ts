let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playKeySound(profile: string = 'mechanical', volume: number = 0.35, isError = false): void {
  const ctx = getCtx();
  if (!ctx || volume <= 0) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const vol = Math.min(1, Math.max(0, volume)) * (isError ? 0.14 : 0.09);

  if (isError) {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.055);
  } else if (profile === 'soft') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.03);
  } else if (profile === 'typewriter') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
  } else {
    // Tactile mechanical click
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.035);
  }

  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (isError ? 0.06 : 0.038));

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + (isError ? 0.065 : 0.042));
}
