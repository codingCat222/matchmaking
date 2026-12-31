const SOUND_MUTED_KEY = 'unilink_sound_muted';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(SOUND_MUTED_KEY) === 'true';
}

export function setSoundMuted(muted: boolean) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_MUTED_KEY, muted ? 'true' : 'false');
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume = 0.12,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

/** Pleasant 2-note chime for general notifications, likes & comments */
export function playNotificationSound() {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 880, 0, 0.14, 0.1, 'sine');
  playTone(ctx, 1174.66, 0.09, 0.22, 0.1, 'sine');
}

/** Crisp pop chime for incoming/outgoing chat messages */
export function playMessageSound() {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 783.99, 0, 0.1, 0.09, 'triangle');
  playTone(ctx, 1046.5, 0.07, 0.16, 0.09, 'sine');
}

/** Celebratory arpeggio chime for AI Auto-Match & "It's a Match!" */
export function playMatchSound() {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.16, 0.1, 'sine');
  playTone(ctx, 659.25, 0.09, 0.16, 0.1, 'sine');
  playTone(ctx, 783.99, 0.18, 0.18, 0.11, 'sine');
  playTone(ctx, 1046.5, 0.27, 0.32, 0.12, 'sine');
}

/** Pleasant rhythmic phone ringtone + vibration for incoming video/voice calls */
export function playRingtoneChime() {
  if (isSoundMuted()) return;
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate([250, 120, 250]);
  }
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 659.25, 0, 0.22, 0.14, 'sine');
  playTone(ctx, 880, 0.18, 0.26, 0.14, 'sine');
  playTone(ctx, 987.77, 0.36, 0.22, 0.12, 'sine');
  playTone(ctx, 659.25, 0.72, 0.22, 0.14, 'sine');
  playTone(ctx, 880, 0.9, 0.28, 0.14, 'sine');
}

/** Classic WhatsApp-style outgoing calling ringback tone while waiting for answer */
export function playOutgoingDialTone() {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  // Soft dual-tone ringback (440Hz + 480Hz)
  playTone(ctx, 440, 0, 0.9, 0.06, 'sine');
  playTone(ctx, 480, 0, 0.9, 0.06, 'sine');
}
