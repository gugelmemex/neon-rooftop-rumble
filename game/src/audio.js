// Synthesized sound effects: every noise the game makes is built from
// oscillators and filtered noise in WebAudio, so the game ships no audio
// files and still lands its hits out loud. Browsers only let a page make
// sound after a gesture, so the context is created (and resumed) on the
// first unlock() call from a key press or click; until then play() is a
// no-op, and any failure anywhere in here is swallowed — sound must never
// break the fight.

export function createAudio() {
  let context = null;
  let noiseBuffer = null;

  function unlock() {
    try {
      if (context === null) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        context = new AudioCtor();
        const length = Math.floor(context.sampleRate * 0.5);
        noiseBuffer = context.createBuffer(1, length, context.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      }
      if (context.state === 'suspended') context.resume();
    } catch {
      context = null;
    }
  }

  /** A short pitched blip that slides from `from` to `to` Hz. */
  function blip(from, to, seconds, type, gain) {
    const t = context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(context.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A burst of noise through a band filter: the smack in every hit. */
  function smack(seconds, filterHz, gain, type = 'bandpass') {
    const t = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterHz;
    filter.Q.value = 0.9;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    source.connect(filter).connect(amp).connect(context.destination);
    source.start(t);
    source.stop(t + seconds + 0.02);
  }

  /** A low sine thump, the weight under a heavy hit and the K.O. */
  function thump(from, seconds, gain) {
    const t = context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(context.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  const SOUNDS = {
    hitLight() {
      smack(0.09, 1800, 0.5);
      thump(160, 0.1, 0.35);
    },
    hitHeavy() {
      smack(0.16, 900, 0.7);
      thump(120, 0.24, 0.6);
    },
    block() {
      blip(2400, 1500, 0.06, 'square', 0.12);
      smack(0.05, 3200, 0.2, 'highpass');
    },
    whiff() {
      smack(0.11, 700, 0.13);
    },
    jump() {
      blip(300, 620, 0.12, 'sine', 0.1);
    },
    ko() {
      thump(90, 0.6, 0.8);
      smack(0.4, 300, 0.5, 'lowpass');
      blip(700, 60, 0.55, 'sawtooth', 0.16);
    },
    bell() {
      blip(1560, 1560, 0.5, 'triangle', 0.22);
      blip(2340, 2340, 0.34, 'sine', 0.1);
    },
    select() {
      blip(660, 990, 0.09, 'triangle', 0.16);
    },
  };

  return {
    unlock,
    /** Play one named effect ('hitLight', 'hitHeavy', 'block', ...), if sound is unlocked. */
    play(name) {
      if (context === null || context.state !== 'running') return;
      try {
        const sound = SOUNDS[name];
        if (sound) sound();
      } catch {
        // A failed effect is silence, never an exception in the game loop.
      }
    },
  };
}
