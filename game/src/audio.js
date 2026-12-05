// Every sound in the game, synthesised with WebAudio: no audio files, no
// network. A tiny synth: an oscillator (or filtered noise) through a gain
// envelope. The thrust hum runs while the ship burns; the rest are one-shots.

/** Create the sound board. Call `unlock()` from a user gesture first. */
export function createAudio() {
  let context = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
    return context;
  }

  /** Resume the context after a key press or click (browsers start it suspended). */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, volume, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function noiseBurst(dur, volume, cutoff) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    unlock,
    /** M toggles sound; returns the new muted state. */
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (thrustNodes) this.setThrust(0);
      return muted;
    },
    get muted() {
      return muted;
    },
    /** The scan's rising beep, pitched by how full the ring is. */
    scanTick(progress) {
      tone(520 + progress * 620, 0.09, 'sine', 0.16);
    },
    /** A discovery lands: a two-note chime. */
    discovery() {
      tone(660, 0.16, 'triangle', 0.22);
      setTimeout(() => tone(990, 0.28, 'triangle', 0.2), 90);
    },
    /** Hull takes a hit: a low thud. */
    damage() {
      noiseBurst(0.18, 0.5, 420);
      tone(110, 0.22, 'sawtooth', 0.25, 55);
    },
    /** Fuel is low: a short warning blip. */
    warning() {
      tone(880, 0.1, 'square', 0.1);
      setTimeout(() => tone(880, 0.1, 'square', 0.1), 140);
    },
    /** The survey is complete: a small fanfare. */
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.34, 'triangle', 0.22), i * 130);
      });
    },
    /** The mission fails: a falling tone. */
    lose() {
      tone(392, 0.5, 'sawtooth', 0.2, 98);
    },
    /** A click on a button or a waypoint set. */
    click() {
      tone(740, 0.06, 'sine', 0.12);
    },
    /**
     * The thrust hum. `level` is 0 (off) to 1 (full burn): a looped noise
     * through a low-pass filter whose gain follows the throttle.
     */
    setThrust(level) {
      const ctx = ensure();
      if (!ctx) return;
      if (level <= 0) {
        if (thrustNodes) {
          try {
            thrustNodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
            const nodes = thrustNodes;
            setTimeout(() => {
              try {
                nodes.source.stop();
              } catch { /* already stopped */ }
            }, 400);
          } catch { /* already gone */ }
          thrustNodes = null;
        }
        return;
      }
      if (!thrustNodes) {
        const length = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start();
        thrustNodes = { source, gain };
      }
      thrustNodes.gain.gain.setTargetAtTime(muted ? 0 : 0.1 + level * 0.12, ctx.currentTime, 0.06);
    },
  };
}
