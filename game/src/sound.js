// Small synthesised sounds, made with the Web Audio API and nothing else:
// no audio files are shipped, so the game stays fully offline. Every
// sound is a short oscillator blip; creating the context lazily on the
// first user gesture keeps browsers from blocking it.

export function makeSound() {
  let ctx = null;
  let muted = false;

  function audio() {
    if (muted) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function blip(freq, at, dur, kind, gain) {
    const ac = audio();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = kind;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ac.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + at + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(ac.currentTime + at);
    osc.stop(ac.currentTime + at + dur + 0.02);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    // Two-note chime when a difference is found.
    found() {
      blip(660, 0, 0.14, 'sine', 0.18);
      blip(880, 0.09, 0.2, 'sine', 0.18);
    },
    // Low thud for a wrong click.
    miss() {
      blip(160, 0, 0.16, 'triangle', 0.2);
    },
    // Soft tick for a hint.
    hint() {
      blip(520, 0, 0.1, 'sine', 0.12);
    },
    // Rising arpeggio when a scene is cleared.
    clear() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, i * 0.09, 0.22, 'sine', 0.16));
    },
    // A gentle two-note sigh when the clock runs out.
    timeup() {
      blip(392, 0, 0.2, 'sine', 0.14);
      blip(311, 0.16, 0.3, 'sine', 0.14);
    },
  };
}
