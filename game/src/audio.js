// audio.js: every sound is synthesised with WebAudio — a puttering mail-plane
// engine, ring chimes, wind and the occasional unhappy thud. No audio files.

let ctx = null;
let engine = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
    return;
  }
  // Engine: two detuned saws through a low-pass, pitch follows the throttle.
  const oscA = ctx.createOscillator(); oscA.type = 'sawtooth';
  const oscB = ctx.createOscillator(); oscB.type = 'square';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0;
  oscA.connect(filter); oscB.connect(filter);
  filter.connect(gain); gain.connect(ctx.destination);
  oscA.start(); oscB.start();
  engine = { oscA, oscB, filter, gain };
}

export function setEngine(throttle, speedKt, flying) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  const base = 52 + throttle * 74 + speedKt * 0.22;
  engine.oscA.frequency.setTargetAtTime(base, t, 0.08);
  engine.oscB.frequency.setTargetAtTime(base * 0.5 + 2, t, 0.08);
  engine.filter.frequency.setTargetAtTime(320 + throttle * 700, t, 0.1);
  engine.gain.gain.setTargetAtTime(flying && !muted ? 0.045 + throttle * 0.05 : 0, t, 0.12);
}

function tone(freq, when, length, type = 'sine', volume = 0.16) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + when;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(start); osc.stop(start + length + 0.05);
}

export function chimeRing() {
  tone(880, 0, 0.35);
  tone(1318, 0.09, 0.45);
}

export function chimeWin() {
  [523, 659, 784, 1046].forEach((freq, i) => tone(freq, i * 0.13, 0.55, 'triangle', 0.18));
}

export function thud() {
  if (!ctx || muted) return;
  const length = 0.5;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
  }
  const source = ctx.createBufferSource(); source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 220;
  const gain = ctx.createGain(); gain.gain.value = 0.5;
  source.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  source.start();
  tone(64, 0, 0.6, 'sine', 0.3);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
