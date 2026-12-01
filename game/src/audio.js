// Tiny WebAudio synth — no audio files. Silent until the first user gesture.
export function createAudio() {
  let ac = null, muted = false;
  function ensure() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    chop() { tone(180, 0.08, 'triangle', 0.15, -80); },
    pickup() { tone(660, 0.09, 'sine', 0.12, 220); },
    craft() { tone(392, 0.12, 'sine', 0.12); setTimeout(() => tone(523, 0.14, 'sine', 0.12), 90); },
    hurt() { tone(140, 0.22, 'sawtooth', 0.16, -60); },
    wolf() { tone(90, 0.5, 'sawtooth', 0.10, 40); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.12), i * 120)); },
    click() { tone(520, 0.05, 'square', 0.06); },
  };
}
