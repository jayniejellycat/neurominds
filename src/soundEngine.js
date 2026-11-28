// Sound Studio audio engine. Every sound is generated in the browser with the Web Audio API,
// so there are no audio files to download.

export const CARRIER = 200; // base pitch (Hz) for the binaural beat

// Per-sound loudness trim so every layer sits at a similar volume at the same slider position
const TRIM = { white: 0.4, pink: 0.7, brown: 0.8, rain: 0.5, ocean: 1, wind: 0.9 };

function noiseBuffer(ctx, kind) {
  const len = Math.floor(ctx.sampleRate * 4);
  const fade = Math.floor(ctx.sampleRate * 0.1);
  const raw = new Float32Array(len + fade);

  if (kind === 'brown') {
    let last = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      raw[i] = last * 2.8;
    }
  } else if (kind === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    for (let i = 0; i < raw.length; i++) raw[i] = (Math.random() * 2 - 1) * 0.5;
  }

  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const out = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    if (i < fade) {
      // blend the start with the tail so the loop has no click
      const t = i / fade;
      out[i] = raw[i] * Math.sqrt(t) + raw[len + i] * Math.sqrt(1 - t);
    } else {
      out[i] = raw[i];
    }
  }
  return buf;
}

function buildLayer(ctx, id, master) {
  const level = ctx.createGain();
  level.gain.value = 0;

  const src = ctx.createBufferSource();
  src.loop = true;
  const kind = id === 'white' || id === 'rain' ? 'white' : id === 'pink' || id === 'wind' ? 'pink' : 'brown';
  src.buffer = noiseBuffer(ctx, kind);

  if (id === 'rain') {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7500;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(level);
  } else if (id === 'ocean') {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 800;
    const wave = ctx.createGain();
    wave.gain.value = 0.55;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.1; // one wave about every ten seconds
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.4;
    lfo.connect(lfoGain);
    lfoGain.connect(wave.gain);
    src.connect(lp);
    lp.connect(wave);
    wave.connect(level);
    lfo.start();
  } else if (id === 'wind') {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.8;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 250;
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);
    src.connect(bp);
    bp.connect(level);
    lfo.start();
  } else {
    src.connect(level);
  }

  level.connect(master);
  src.start();
  return { level };
}

function buildBeat(ctx, master) {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const merger = ctx.createChannelMerger(2);
  const left = ctx.createOscillator();
  const right = ctx.createOscillator();
  left.type = 'sine';
  right.type = 'sine';
  left.frequency.value = CARRIER;
  right.frequency.value = CARRIER;
  left.connect(merger, 0, 0); // left ear
  right.connect(merger, 0, 1); // right ear
  merger.connect(gain);
  gain.connect(master);
  left.start();
  right.start();
  return { gain, right };
}

export function createEngine(AudioCtx) {
  const ctx = new AudioCtx();
  const master = ctx.createGain();
  master.gain.value = 0.0001;
  const comp = ctx.createDynamicsCompressor(); // keeps loud peaks in check
  master.connect(comp);
  comp.connect(ctx.destination);

  const layers = {};
  let beat = null;

  return {
    ctx,
    resume() {
      return ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
    },
    setMaster(v) {
      master.gain.setTargetAtTime(Math.max(v, 0.0001), ctx.currentTime, 0.08);
    },
    setLayer(id, v) {
      if (!layers[id]) {
        if (v <= 0) return;
        layers[id] = buildLayer(ctx, id, master);
      }
      layers[id].level.gain.setTargetAtTime(v * (TRIM[id] || 1), ctx.currentTime, 0.15);
    },
    setBeat(hz, vol) {
      const on = hz > 0 && vol > 0;
      if (!beat) {
        if (!on) return;
        beat = buildBeat(ctx, master);
      }
      if (on) beat.right.frequency.setTargetAtTime(CARRIER + hz, ctx.currentTime, 0.05);
      beat.gain.gain.setTargetAtTime(on ? vol * 0.3 : 0, ctx.currentTime, 0.2);
    },
    fadeOut(seconds) {
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, seconds / 3);
    },
    close() {
      try {
        ctx.close();
      } catch (e) {
        /* already closed */
      }
    },
  };
}
