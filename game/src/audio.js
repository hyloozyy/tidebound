// Every sound is synthesized in the browser with WebAudio: a soft surf bed, a thud for broken
// blocks, a wooden tap for placed ones, a shell chime for pearls, the long tide horn, and the two
// notes that warn you the air is running out. No files, no network, no borrowed audio.

export function createAudio() {
  let ctx = null;
  let master = null;
  let surfGain = null;
  let surfFilter = null;
  let noiseBuffer = null;
  let muted = false;

  function makeNoise() {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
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
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    noiseBuffer = makeNoise();

    // The surf: filtered noise, breathing under a slow gain wave.
    const surf = ctx.createBufferSource();
    surf.buffer = noiseBuffer;
    surf.loop = true;
    surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'bandpass';
    surfFilter.frequency.value = 560;
    surfFilter.Q.value = 0.55;
    surfGain = ctx.createGain();
    surfGain.gain.value = 0.055;
    surf.connect(surfFilter).connect(surfGain).connect(master);
    surf.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(surfGain.gain);
    lfo.start();
  }

  function tone(freq, duration, type = 'sine', volume = 0.2, endFreq = null, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.04, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function noiseHit(duration, volume, frequency, type = 'lowpass') {
    if (!ctx || muted) return;
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  return {
    ensure,
    breakBlock() {
      noiseHit(0.16, 0.32, 900);
      tone(110, 0.1, 'triangle', 0.12, 70);
    },
    placeBlock() {
      noiseHit(0.07, 0.18, 1800);
      tone(190, 0.09, 'triangle', 0.14, 140);
    },
    pearl() {
      tone(880, 0.35, 'sine', 0.2);
      tone(1320, 0.45, 'sine', 0.14, null, 0.08);
      tone(1760, 0.5, 'sine', 0.08, null, 0.16);
    },
    cache() {
      noiseHit(0.2, 0.25, 500);
      tone(320, 0.25, 'triangle', 0.18, 260);
      tone(660, 0.3, 'sine', 0.1, 880, 0.1);
    },
    tideHorn() {
      tone(98, 2.6, 'sawtooth', 0.16, 74);
      tone(147, 2.6, 'triangle', 0.12, 110, 0.08);
      tone(196, 2.2, 'sine', 0.06, 147, 0.16);
      noiseHit(2.2, 0.12, 300);
    },
    warning() {
      tone(520, 0.12, 'square', 0.07);
      tone(390, 0.14, 'square', 0.06, null, 0.17);
    },
    splash() {
      noiseHit(0.3, 0.2, 1400);
    },
    lose() {
      tone(220, 0.7, 'sine', 0.22, 90);
      tone(165, 1.0, 'triangle', 0.16, 65, 0.12);
      tone(110, 1.3, 'sine', 0.14, 45, 0.25);
      noiseHit(0.9, 0.14, 380);
    },
    win() {
      const notes = [392, 494, 587, 784, 988];
      notes.forEach((freq, index) => tone(freq, 0.6, 'sine', 0.15, null, index * 0.13));
      tone(196, 1.8, 'triangle', 0.1);
    },
    setUnderwater(under) {
      if (!ctx || !surfFilter) return;
      const target = under ? 240 : 560;
      surfFilter.frequency.setTargetAtTime(target, ctx.currentTime, 0.25);
      surfGain.gain.setTargetAtTime(under ? 0.09 : 0.055, ctx.currentTime, 0.3);
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.05);
    },
  };
}
