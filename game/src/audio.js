// audio.js — tiny procedural WebAudio: card clicks, rivet hits, the hiss
// of vented steam. No files, no network; M toggles mute at any time.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx && typeof window !== 'undefined' && window.AudioContext) {
    ctx = new window.AudioContext();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

function hiss(dur = 0.35) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 3200;
  const amp = ctx.createGain();
  amp.gain.value = 0.12;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.05),
  card: () => tone(440, 0.09, 'triangle', 0.06, 220),
  hit: () => tone(160, 0.14, 'square', 0.07, -90),
  block: () => tone(240, 0.1, 'sine', 0.07, -60),
  vent: () => hiss(0.4),
  forge: () => { tone(880, 0.12, 'square', 0.05); setTimeout(() => tone(1320, 0.16, 'square', 0.05), 90); },
  hurt: () => tone(110, 0.2, 'sawtooth', 0.08, -50),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 130)),
  lose: () => [392, 311, 233, 155].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 170)),
};

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;
