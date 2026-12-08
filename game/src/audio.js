// Synthesised match-day sound: whistle, kicks, posts and a crowd swell.
// Everything is generated with WebAudio; the game loads no audio files.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() { ensureContext(); }
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, filterFreq = 900, delay = 0) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.7;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export function playKick(power = 0.5) {
  tone(120 + power * 60, 0.12, 'sine', 0.16, 45);
  noiseBurst(0.06, 0.05 + power * 0.06, 500);
}

export function playPass() { playKick(0.25); }

export function playTackle() {
  noiseBurst(0.14, 0.12, 350);
  tone(90, 0.16, 'triangle', 0.1, 50);
}

export function playPost() {
  tone(1240, 0.35, 'triangle', 0.1, 1180);
  tone(1860, 0.22, 'sine', 0.05, 1790);
}

export function playWhistle(long = false) {
  const dur = long ? 0.85 : 0.32;
  for (let i = 0; i < 3; i++) tone(2350, dur, 'square', 0.028, 2280, i * 0.012);
}

export function playGoal() {
  noiseBurst(1.4, 0.16, 1100);
  noiseBurst(1.1, 0.1, 1700, 0.08);
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.11));
}

export function playClick() { tone(660, 0.07, 'triangle', 0.07, 520); }
export function playSave() { noiseBurst(0.18, 0.13, 700); tone(180, 0.14, 'sine', 0.1, 90); }
