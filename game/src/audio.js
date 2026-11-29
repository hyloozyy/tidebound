// TIDEBOUND DEEP — audio — see README
// Every sound is synthesized in the browser with WebAudio: a muffled underwater bed of filtered noise,
// distant whale-like calls, bubbles, per-material mining and placing, the sealed-room chime, the flood,
// the deep current's rumble, a heartbeat when the air runs low, and a slow four-note title loop. No
// files, no network, no borrowed audio.

export function createAudio() {
  let ctx = null;
  let master = null;
  let waterBus = null;
  let ambienceGain = null;
  let noiseBuffer = null;
  let muted = false;
  let musicTimer = null;
  let whaleTimer = null;
  let musicStep = 0;
  let underwater = false;

  function makeNoise() {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.015 * white) / 1.015;
      data[i] = last * 4.2;
    }
    return buffer;
  }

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
    // A lowpass bus makes everything sound like it is heard through water.
    waterBus = ctx.createBiquadFilter();
    waterBus.type = 'lowpass';
    waterBus.frequency.value = 1500;
    waterBus.Q.value = 0.3;
    waterBus.connect(master);
    noiseBuffer = makeNoise();

    // The bed: deep rumble plus a hiss of moving water, breathing under a slow gain wave.
    ambienceGain = ctx.createGain();
    ambienceGain.gain.value = 0.05;
    ambienceGain.connect(waterBus);
    const rumble = ctx.createBufferSource();
    rumble.buffer = noiseBuffer;
    rumble.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 180;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.7;
    rumble.connect(rumbleFilter).connect(rumbleGain).connect(ambienceGain);
    rumble.start();
    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer;
    hiss.loop = true;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.value = 520;
    hissFilter.Q.value = 0.4;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.16;
    hiss.connect(hissFilter).connect(hissGain).connect(ambienceGain);
    hiss.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(ambienceGain.gain);
    lfo.start();
    scheduleWhale();
  }

  function tone(freq, duration, type = 'sine', volume = 0.2, endFreq = null, delay = 0, bus = waterBus) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.05, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(bus ?? waterBus);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  function noiseHit(duration, volume, frequency, type = 'lowpass', delay = 0, q = 0.8) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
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

  function bubble(count = 3, volume = 0.06) {
    if (!ctx || muted) return;
    for (let i = 0; i < count; i += 1) {
      const f = 380 + Math.random() * 620;
      tone(f, 0.08 + Math.random() * 0.08, 'sine', volume, f * 1.8, i * 0.045);
    }
  }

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
    const notes = [196, 246.9, 293.7, 246.9, 174.6, 220, 261.6, 220];
    const playStep = () => {
      if (!muted) {
        const freq = notes[musicStep % notes.length];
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

  const BREAK_FREQ = [700, 700, 750, 900, 1300, 1200, 900, 1600, 1400, 1100, 800, 600, 900, 500, 1500, 1200, 950, 1000, 800];

  return {
    ensure,
    startMusic,
    stopMusic,
    breakBlock(id) {
      const freq = BREAK_FREQ[id] ?? 900;
      noiseHit(0.18, 0.26, freq, 'bandpass');
      tone(95 + (id % 5) * 12, 0.12, 'triangle', 0.1, 60);
      bubble(2, 0.04);
    },
    placeBlock(id) {
      noiseHit(0.08, 0.16, 1200 + (id % 7) * 120, 'bandpass');
      tone(180 + (id % 6) * 20, 0.1, 'triangle', 0.12, 130);
      bubble(1, 0.03);
    },
    pearl() {
      [880, 1174, 1568, 2093].forEach((f, i) => tone(f, 0.55, 'sine', 0.08 - i * 0.012, null, i * 0.07));
      bubble(4, 0.03);
    },
    treasure() {
      [392, 494, 587, 784, 988, 1174].forEach((f, i) => tone(f, 0.7, 'triangle', 0.09, null, i * 0.1));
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
      [392, 494, 587, 784, 988, 1480].forEach((f, i) => tone(f, 1.0, 'sine', 0.1, null, i * 0.16, master));
      tone(196, 3.0, 'triangle', 0.06, null, 0, master);
    },
    setUnderwater(value) {
      if (!ctx || value === underwater) return;
      underwater = value;
      waterBus.frequency.setTargetAtTime(value ? 900 : 2200, ctx.currentTime, 0.3);
      ambienceGain.gain.setTargetAtTime(value ? 0.06 : 0.045, ctx.currentTime, 0.4);
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : 0.85, ctx.currentTime, 0.05);
    },
  };
}
