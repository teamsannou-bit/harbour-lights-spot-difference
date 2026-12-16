// audio.js — Tiny WebAudio sound effects. No audio assets, no network.
let ctx = null;

function audioCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, startAt, dur, type = 'sine', vol = 0.12) {
  const ac = audioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, ac.currentTime + startAt);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + startAt + dur);
  osc.connect(gain); gain.connect(ac.destination);
  osc.start(ac.currentTime + startAt);
  osc.stop(ac.currentTime + startAt + dur);
}

export function playFindSound(muted) {
  if (muted) return;
  tone(660, 0, 0.14, 'sine', 0.14);
  tone(990, 0.09, 0.22, 'sine', 0.14);
  tone(1320, 0.18, 0.18, 'triangle', 0.08);
}

export function playMissSound(muted) {
  if (muted) return;
  tone(180, 0, 0.25, 'sawtooth', 0.06);
}

export function playClearSound(muted) {
  if (muted) return;
  [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.12));
}

export function playToolSound(muted) {
  if (muted) return;
  tone(880, 0, 0.08, 'square', 0.05);
  tone(1174, 0.07, 0.12, 'square', 0.05);
}
