/**
 * Lightweight Web Audio API chimes for Admin verification feedback.
 * Zero external audio files required; respects browsers that block autoplay.
 */
function playTone(
  freqs: Array<{ hz: number; start: number; dur: number; gain: number; type?: OscillatorType }>,
) {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (const note of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = note.type ?? 'sine';
      osc.frequency.setValueAtTime(note.hz, now + note.start);
      g.gain.setValueAtTime(0.0001, now + note.start);
      g.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.03);
    }
    window.setTimeout(() => {
      void ctx.close();
    }, 900);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

/** Warm ascending confirmation chime for Platform Verified actions */
export function playVerifyChime() {
  playTone([
    { hz: 523.25, start: 0, dur: 0.22, gain: 0.14, type: 'triangle' }, // C5
    { hz: 659.25, start: 0.11, dur: 0.26, gain: 0.15, type: 'triangle' }, // E5
    { hz: 783.99, start: 0.22, dur: 0.36, gain: 0.12, type: 'sine' }, // G5
  ]);
}

/** Muted descending alert chime for Flagged / Rejected / Fake QR detections */
export function playFlagChime() {
  playTone([
    { hz: 349.23, start: 0, dur: 0.22, gain: 0.12, type: 'triangle' }, // F4
    { hz: 277.18, start: 0.14, dur: 0.32, gain: 0.11, type: 'triangle' }, // C#4
  ]);
}
