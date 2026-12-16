// Harbour Lights 2: sound, synthesised with WebAudio only — no audio files,
// no network. A soft two-note chime on a find, a low thud on a wrong click,
// a little arpeggio on a level clear, and a short blip on a hint. M mutes.
// The context is created lazily on the first sound, so the page never asks
// for audio before the player has interacted with it. Every sound is a
// short envelope, so nothing keeps ringing after its moment passes.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, startAt, duration, type, volume) {
    const ac = ensure();
    if (ac === null || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ac.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(volume, ac.currentTime + startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + startAt + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(ac.currentTime + startAt);
    osc.stop(ac.currentTime + startAt + duration + 0.05);
  }

  function playFound() {
    tone(660, 0, 0.14, 'sine', 0.22);
    tone(880, 0.09, 0.22, 'sine', 0.22);
  }

  function playWrong() {
    tone(140, 0, 0.18, 'triangle', 0.25);
  }

  function playHint() {
    tone(520, 0, 0.12, 'sine', 0.15);
  }

  function playClear() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => tone(freq, i * 0.11, 0.24, 'sine', 0.22));
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { playFound, playWrong, playHint, playClear, toggleMute, isMuted: () => muted };
}
