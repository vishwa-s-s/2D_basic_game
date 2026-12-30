let audioCtx = null;
let muted = false;

function getCtx() {
  if (muted) return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  getCtx();
}

export function setMuted(val) {
  muted = !!val;
}

export function isMuted() {
  return muted;
}

function playTone(freq, duration = 0.12, type = 'sine', gainVal = 0.08, delay = 0, slideTo = null) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playClick() {
  playTone(620, 0.06, 'triangle', 0.05);
}

export function playEnter() {
  playTone(587, 0.12, 'sine', 0.05, 0);
  playTone(784, 0.16, 'sine', 0.05, 0.08);
}

export function playAssist() {
  playTone(523, 0.09, 'triangle', 0.06, 0);
  playTone(659, 0.09, 'triangle', 0.06, 0.07);
  playTone(784, 0.14, 'sine', 0.07, 0.14);
}

export function playPickup() {
  playTone(460, 0.07, 'sine', 0.05, 0, 740);
}

export function playRestock() {
  playTone(392, 0.08, 'triangle', 0.06, 0);
  playTone(523, 0.08, 'triangle', 0.06, 0.06);
  playTone(659, 0.12, 'triangle', 0.06, 0.12);
}

export function playCheckout() {
  playTone(880, 0.07, 'square', 0.04, 0);
  playTone(1175, 0.14, 'sine', 0.07, 0.08);
  playTone(1568, 0.22, 'sine', 0.06, 0.16);
}

export function playClean() {
  playTone(660, 0.10, 'sine', 0.05, 0, 1080);
  playTone(990, 0.14, 'sine', 0.05, 0.08, 1320);
}

export function playLevelUp() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => playTone(n, 0.24, 'triangle', 0.08, i * 0.10));
}
