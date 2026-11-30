// TIDEBOUND · DEEP — sound, all synthesized (see README).
// WebAudio only, no files and nothing fetched: a muffled bed of filtered noise with a slow swell, far
// whale calls now and then, bubbles, a different knock for each material mined and placed, the chime of
// a room sealing, the rush of a flood, the rumble of a deep current, a heartbeat when the air runs out,
// and a four-note loop under the title.

const NOTE = {
  g3: 196,
  b3: 246.9,
  d4: 293.7,
  f3: 174.6,
  a3: 220,
  c4: 261.6,
};

// Where each block lands when struck, by block id.
const BREAK_TONE = [700, 700, 750, 900, 1300, 1200, 900, 1600, 1400, 1100, 800, 600, 900, 500, 1500, 1200, 950, 1000, 800];

const TITLE_NOTES = [NOTE.g3, NOTE.b3, NOTE.d4, NOTE.b3, NOTE.f3, NOTE.a3, NOTE.c4, NOTE.a3];

export function createAudio() {
  let ctx = null;
  let master = null;
  let waterBus = null;
  let ambience = null;
  let noise = null;

  let muted = false;
  let musicTimer = null;
  let whaleTimer = null;
  let musicStep = 0;
  let underwater = false;

  /** Two seconds of brown-ish noise, the raw material for every hit and every bed. */
  function makeNoise() {
    const frames = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let running = 0;
    for (let i = 0; i < frames; i += 1) {
      const white = Math.random() * 2 - 1;
      running = (running + 0.015 * white) / 1.015;
      data[i] = running * 4.2;
    }
    return buffer;
  }

  /** Build the graph once, on the first gesture. */
  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }

    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;

    ctx = new AudioCtor();

    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);

    // Everything heard underwater passes this lowpass, so the whole mix sounds submerged.
    waterBus = ctx.createBiquadFilter();
    waterBus.type = 'lowpass';
    waterBus.frequency.value = 1500;
    waterBus.Q.value = 0.3;
    waterBus.connect(master);

    noise = makeNoise();

    // The bed, raised and lowered by a very slow LFO so the sea breathes.
    ambience = ctx.createGain();
    ambience.gain.value = 0.05;
    ambience.connect(waterBus);

    const rumble = ctx.createBufferSource();
    rumble.buffer = noise;
    rumble.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 180;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.7;
    rumble.connect(rumbleFilter).connect(rumbleGain).connect(ambience);
    rumble.start();

    const hiss = ctx.createBufferSource();
    hiss.buffer = noise;
    hiss.loop = true;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.value = 520;
    hissFilter.Q.value = 0.4;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.16;
    hiss.connect(hissFilter).connect(hissGain).connect(ambience);
    hiss.start();

    const swell = ctx.createOscillator();
    swell.frequency.value = 0.06;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 0.02;
    swell.connect(swellDepth).connect(ambience.gain);
    swell.start();

    scheduleWhale();
  }

  /** A single oscillator note, with an optional glide and a soft attack and release. */
  function tone(freq, duration, type = 'sine', volume = 0.2, endFreq = null, delay = 0, bus = waterBus) {
    if (!ctx || muted) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.05, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain).connect(bus ?? waterBus);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  /** A burst of filtered noise: knocks, scrapes, water. */
  function noiseHit(duration, volume, frequency, type = 'lowpass', delay = 0, q = 0.8) {
    if (!ctx || muted) return;

    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noise;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(filter).connect(gain).connect(waterBus);
    source.start(start);
    source.stop(start + duration + 0.03);
  }

  /** Rising bubbles, a tone each, panned out in time. */
  function bubble(count = 3, volume = 0.06) {
    if (!ctx || muted) return;
    for (let i = 0; i < count; i += 1) {
      const f = 380 + Math.random() * 620;
      tone(f, 0.08 + Math.random() * 0.08, 'sine', volume, f * 1.8, i * 0.045);
    }
  }

  /** A whale somewhere out past the reef, every twenty or forty seconds. */
  function scheduleWhale() {
    if (!ctx) return;
    const wait = 16000 + Math.random() * 22000;

    whaleTimer = window.setTimeout(() => {
      if (!muted) {
        const base = 120 + Math.random() * 90;
        tone(base, 3.6, 'sine', 0.055, base * 0.72, 0);
        tone(base * 1.5, 3.2, 'triangle', 0.02, base * 1.1, 0.45);
        tone(base * 0.5, 4.2, 'sine', 0.035, base * 0.42, 0.9);
      }
      scheduleWhale();
    }, wait);
  }

  function startMusic() {
    if (!ctx || musicTimer) return;

    const playStep = () => {
      if (!muted) {
        const freq = TITLE_NOTES[musicStep % TITLE_NOTES.length];
        tone(freq, 2.8, 'sine', 0.035, null, 0, master);
        tone(freq * 2, 2.2, 'triangle', 0.012, null, 0.12, master);
        if (musicStep % 4 === 0) tone(freq / 2, 4.5, 'sine', 0.03, null, 0, master);
      }
      musicStep += 1;
    };

    playStep();
    musicTimer = window.setInterval(playStep, 2600);
  }

  function stopMusic() {
    if (musicTimer) window.clearInterval(musicTimer);
    musicTimer = null;
  }

  return {
    muted: () => muted,
    ensure,
    startMusic,
    stopMusic,

    breakBlock(id) {
      noiseHit(0.18, 0.26, BREAK_TONE[id] ?? 900, 'bandpass');
      tone(95 + (id % 5) * 12, 0.12, 'triangle', 0.1, 60);
      bubble(2, 0.04);
    },

    placeBlock(id) {
      noiseHit(0.08, 0.16, 1200 + (id % 7) * 120, 'bandpass');
      tone(180 + (id % 6) * 20, 0.1, 'triangle', 0.12, 130);
      bubble(1, 0.03);
    },

    pearl() {
      [880, 1174, 1568, 2093].forEach((f, i) => {
        tone(f, 0.55, 'sine', 0.08 - i * 0.012, null, i * 0.07);
      });
      bubble(4, 0.03);
    },

    treasure() {
      [392, 494, 587, 784, 988, 1174].forEach((f, i) => {
        tone(f, 0.7, 'triangle', 0.09, null, i * 0.1);
      });
      noiseHit(0.4, 0.1, 400);
    },

    sealed() {
      tone(392, 1.0, 'sine', 0.11);
      tone(587, 1.1, 'sine', 0.08, null, 0.12);
      tone(784, 1.4, 'sine', 0.06, null, 0.24);
      bubble(6, 0.03);
    },

    flood() {
      noiseHit(0.9, 0.3, 700, 'lowpass');
      tone(150, 1.1, 'sawtooth', 0.07, 60);
      bubble(8, 0.05);
    },

    current() {
      noiseHit(2.6, 0.32, 240, 'lowpass');
      tone(58, 2.8, 'sine', 0.16, 38);
      tone(87, 2.4, 'triangle', 0.08, 54, 0.1);
      bubble(10, 0.04);
    },

    warning() {
      tone(520, 0.12, 'square', 0.05);
      tone(390, 0.14, 'square', 0.045, null, 0.17);
    },

    heartbeat() {
      tone(62, 0.14, 'sine', 0.2, 48);
      tone(58, 0.16, 'sine', 0.16, 44, 0.22);
    },

    splash() {
      noiseHit(0.4, 0.2, 1500, 'bandpass');
      bubble(5, 0.04);
    },

    eelBite() {
      noiseHit(0.2, 0.3, 600, 'bandpass');
      tone(180, 0.3, 'sawtooth', 0.1, 80);
    },

    lose() {
      tone(196, 1.0, 'sine', 0.16, 80);
      tone(146, 1.4, 'triangle', 0.12, 55, 0.18);
      tone(98, 2.0, 'sine', 0.1, 36, 0.36);
      noiseHit(1.4, 0.12, 300);
      stopMusic();
    },

    win() {
      [392, 494, 587, 784, 988, 1480].forEach((f, i) => {
        tone(f, 1.0, 'sine', 0.1, null, i * 0.16, master);
      });
      tone(196, 3.0, 'triangle', 0.06, null, 0, master);
    },

    /** Head under the surface muffles the mix; out of it, the mix opens back up. */
    setUnderwater(value) {
      if (!ctx || value === underwater) return;
      underwater = value;
      waterBus.frequency.setTargetAtTime(value ? 900 : 2200, ctx.currentTime, 0.3);
      ambience.gain.setTargetAtTime(value ? 0.06 : 0.045, ctx.currentTime, 0.4);
    },

    setMuted(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : 0.85, ctx.currentTime, 0.05);
    },
  };
}
