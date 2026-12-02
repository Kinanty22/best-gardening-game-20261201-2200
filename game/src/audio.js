// SUNSPROUT VALLEY — tiny procedural WebAudio synth, no files: a soft pluck
// for planting, a splash for watering, a chime for harvest, a coin blip for
// selling, a buzz for pests, a season bell and a festival fanfare.
// Created lazily on the first user gesture; silent until then.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.18;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, freq, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    plant() { tone(420, 0.12, 'sine', 0.5); tone(630, 0.14, 'sine', 0.35, 0.07); },
    till() { noise(0.12, 0.35, 500); },
    water() { noise(0.35, 0.3, 1200); tone(880, 0.2, 'sine', 0.15, 0.05, 660); },
    harvest() { tone(523, 0.12, 'triangle', 0.5); tone(659, 0.12, 'triangle', 0.5, 0.08); tone(784, 0.2, 'triangle', 0.5, 0.16); },
    sell() { tone(988, 0.09, 'square', 0.25); tone(1319, 0.14, 'square', 0.25, 0.06); },
    buy() { tone(740, 0.1, 'sine', 0.4); },
    pest() { tone(180, 0.25, 'sawtooth', 0.3, 0, 120); },
    shoo() { tone(300, 0.12, 'square', 0.3, 0, 520); },
    season() { tone(392, 0.5, 'sine', 0.4); tone(523, 0.6, 'sine', 0.35, 0.15); },
    quest() { tone(659, 0.12, 'triangle', 0.45); tone(880, 0.18, 'triangle', 0.45, 0.09); },
    win() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.5, i * 0.13));
    },
  };
}
