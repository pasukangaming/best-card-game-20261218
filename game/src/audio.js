// Emberfall Duel — tiny WebAudio synth. No audio files, no network:
// every sound is a few oscillators scheduled on the fly.
'use strict';

const SoundKit = (() => {
  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type, gain, slideTo) {
    const ac = ensureContext();
    if (!ac || !enabled) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const t0 = ac.currentTime + start;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  const sounds = {
    draw()    { tone(520, 0, 0.09, 'triangle', 0.06, 760); },
    play()    { tone(330, 0, 0.12, 'triangle', 0.1, 495); tone(660, 0.05, 0.1, 'sine', 0.07); },
    hit()     { tone(180, 0, 0.18, 'sawtooth', 0.12, 70); tone(90, 0, 0.22, 'square', 0.06, 50); },
    pierce()  { tone(880, 0, 0.16, 'sawtooth', 0.08, 220); },
    shield()  { tone(240, 0, 0.2, 'sine', 0.11, 360); tone(480, 0.06, 0.16, 'triangle', 0.06); },
    heal()    { [392, 494, 587].forEach((f, i) => tone(f, i * 0.09, 0.22, 'sine', 0.08)); },
    energy()  { tone(740, 0, 0.1, 'square', 0.05, 1180); },
    combo()   { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.24, 'triangle', 0.1)); },
    hurt()    { tone(220, 0, 0.2, 'sawtooth', 0.1, 110); },
    turn()    { tone(440, 0, 0.1, 'triangle', 0.07); tone(587, 0.09, 0.12, 'triangle', 0.07); },
    win()     { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.4, 'triangle', 0.11)); },
    lose()    { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.42, 'sine', 0.11)); },
    click()   { tone(600, 0, 0.05, 'triangle', 0.05); },
    denied()  { tone(160, 0, 0.14, 'square', 0.06, 120); },
  };

  return {
    play(name) { if (enabled && sounds[name]) sounds[name](); },
    toggle() { enabled = !enabled; if (enabled) sounds.click(); return enabled; },
    isEnabled() { return enabled; },
  };
})();
