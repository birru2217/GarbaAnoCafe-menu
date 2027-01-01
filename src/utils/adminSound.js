function triggerNote(audioCtx, { freq, delay, dur, peak }) {
  const start = audioCtx.currentTime + delay;

  // Fundamental crisp bell tone
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);

  // Dual harmonic overtones for louder, clearer bell projection
  const harmonic2 = audioCtx.createOscillator();
  const h2Gain = audioCtx.createGain();
  harmonic2.type = 'triangle';
  harmonic2.frequency.setValueAtTime(freq * 2, start);
  h2Gain.gain.setValueAtTime(0.0001, start);
  h2Gain.gain.exponentialRampToValueAtTime(peak * 0.35, start + 0.01);
  h2Gain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.65);
  harmonic2.connect(h2Gain);
  h2Gain.connect(audioCtx.destination);
  harmonic2.start(start);
  harmonic2.stop(start + dur * 0.7);

  const harmonic3 = audioCtx.createOscillator();
  const h3Gain = audioCtx.createGain();
  harmonic3.type = 'sine';
  harmonic3.frequency.setValueAtTime(freq * 3, start);
  h3Gain.gain.setValueAtTime(0.0001, start);
  h3Gain.gain.exponentialRampToValueAtTime(peak * 0.16, start + 0.008);
  h3Gain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.4);
  harmonic3.connect(h3Gain);
  h3Gain.connect(audioCtx.destination);
  harmonic3.start(start);
  harmonic3.stop(start + dur * 0.45);
}

export const VIBRATE_STORAGE_KEY = 'garba_admin_vibrate';

export function isOrderVibrationEnabled() {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(VIBRATE_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function triggerOrderVibration() {
  if (!isOrderVibrationEnabled()) return;
  try {
    navigator.vibrate?.([350, 120, 350, 120, 450]);
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}

/**
 * Plays the boosted Default Luxury Cafe Chime using Web Audio API and triggers strong vibration if enabled.
 */
export function playDefaultLuxuryChime(audioCtx) {
  triggerOrderVibration();
  if (!audioCtx) return;
  try {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const notes = [
      { freq: 523.25, delay: 0.0, dur: 0.55, peak: 0.36 },
      { freq: 659.25, delay: 0.1, dur: 0.55, peak: 0.38 },
      { freq: 783.99, delay: 0.2, dur: 0.65, peak: 0.42 },
      { freq: 1046.5, delay: 0.31, dur: 0.9, peak: 0.46 },
    ];
    for (const note of notes) {
      triggerNote(audioCtx, note);
    }
  } catch {
    // Ignore Web Audio errors if blocked by browser policy
  }
}
