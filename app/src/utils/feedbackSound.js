const SOUND_KEY = 'tu_mejor_precio_sound';

let sharedCtx = null;

export function isSoundEnabled() {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) sharedCtx = new Ctx();
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function vibrate(pattern) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

function playNotes(notes, type = 'sine', volume = 0.08) {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  let offset = ctx.currentTime;
  for (const { freq, duration, gap = 0.02 } of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, offset);

    gain.gain.setValueAtTime(0.0001, offset);
    gain.gain.exponentialRampToValueAtTime(volume, offset + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, offset + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(offset);
    osc.stop(offset + duration + 0.01);
    offset += duration + gap;
  }
}

export function playScanSuccess() {
  playNotes(
    [
      { freq: 980, duration: 0.065, gap: 0.025 },
      { freq: 1480, duration: 0.09, gap: 0 }
    ],
    'sine',
    0.1
  );
  vibrate([35, 25, 55]);
}

export function playMicStart() {
  playNotes(
    [
      { freq: 520, duration: 0.06, gap: 0.015 },
      { freq: 760, duration: 0.08, gap: 0 }
    ],
    'sine',
    0.08
  );
  vibrate(25);
}

export function playMicStop() {
  playNotes(
    [
      { freq: 620, duration: 0.055, gap: 0.015 },
      { freq: 420, duration: 0.075, gap: 0 }
    ],
    'sine',
    0.07
  );
}

export function playClose() {
  playNotes([{ freq: 340, duration: 0.055, gap: 0 }], 'triangle', 0.06);
}

export function playSuccess() {
  playNotes(
    [
      { freq: 600, duration: 0.055, gap: 0.015 },
      { freq: 900, duration: 0.075, gap: 0 }
    ],
    'sine',
    0.07
  );
  vibrate(20);
}

export function playError() {
  playNotes(
    [
      { freq: 250, duration: 0.08, gap: 0.025 },
      { freq: 195, duration: 0.1, gap: 0 }
    ],
    'triangle',
    0.08
  );
  vibrate([50, 35, 50]);
}
