export type SoundCueType = 'cart' | 'order' | 'alert' | 'success';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function playSound(type: SoundCueType, volume = 70, enabled = true): void {
  if (!enabled || volume <= 0) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const gainLevel = Math.min(1, Math.max(0, volume / 100)) * 0.18;
    const now = ctx.currentTime;

    const scheduleTone = (
      freq: number,
      startOffset: number,
      duration: number,
      wave: OscillatorType = 'sine'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (type === 'cart') {
      scheduleTone(880, 0, 0.09, 'sine');
      scheduleTone(1174.66, 0.07, 0.12, 'sine');
    } else if (type === 'order') {
      scheduleTone(523.25, 0, 0.12, 'triangle');
      scheduleTone(659.25, 0.1, 0.12, 'triangle');
      scheduleTone(783.99, 0.2, 0.24, 'triangle');
    } else if (type === 'alert') {
      scheduleTone(880, 0, 0.14, 'sine');
      scheduleTone(1318.51, 0.14, 0.18, 'sine');
      scheduleTone(880, 0.34, 0.18, 'sine');
    } else {
      scheduleTone(783.99, 0, 0.1, 'sine');
      scheduleTone(987.77, 0.09, 0.16, 'sine');
    }
  } catch {
    // Ignore Web Audio errors when blocked before user gesture
  }
}
