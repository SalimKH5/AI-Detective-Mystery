// Procedural audio — every sound is synthesized with WebAudio (no asset files to load or miss).
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rainGain: GainNode | null = null;
let rainMute: GainNode | null = null; // separate switch so the storm LFO can't leak through
let rainOn = true;
let enabled = true;
// Background rain level: present but never louder than voices and effects.
const RAIN_LEVEL = 0.16;

function noiseBuffer(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function initAudio() {
  try {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // Compressor keeps loud thunder from clipping while letting quiet ambience be heard.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = enabled ? 1 : 0;
    master.connect(comp);

    // Keep the context alive: browsers can suspend it (tab switch, autoplay policy).
    const resume = () => {
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    };
    document.addEventListener('pointerdown', resume);
    document.addEventListener('keydown', resume);

    // Rain: two looping noise layers — hiss of drops on glass + low rumble of the downpour.
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer(ctx, 4);
    rainSrc.loop = true;
    rainGain = ctx.createGain();
    rainGain.gain.value = RAIN_LEVEL;
    const hiss = ctx.createBiquadFilter();
    hiss.type = 'bandpass';
    hiss.frequency.value = 2500;
    hiss.Q.value = 0.5;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.3;
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'lowpass';
    rumble.frequency.value = 500;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.7;
    rainSrc.connect(hiss).connect(hissGain).connect(rainGain);
    rainSrc.connect(rumble).connect(rumbleGain).connect(rainGain);
    rainMute = ctx.createGain();
    rainMute.gain.value = rainOn ? 1 : 0;
    rainGain.connect(rainMute).connect(master);
    rainSrc.start();

    // Slow swell of the storm (LFO on the rain volume).
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(rainGain.gain);
    lfo.start();

    // Mansion ambience: an audible low hum (110 Hz + fifth), quiet.
    for (const [f, v] of [[110, 0.03], [165, 0.015]] as const) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = v;
      o.connect(g).connect(master);
      o.start();
    }
  } catch {
    ctx = null; // audio is optional
  }
}

/** Lower the rain while a voice is speaking (radio-style ducking). */
export function duckAmbience(on: boolean) {
  if (rainGain && ctx) rainGain.gain.setTargetAtTime(on ? RAIN_LEVEL * 0.35 : RAIN_LEVEL, ctx.currentTime, 0.25);
}

/** Mute / unmute only the rain ambience (voices and effects keep playing). */
export function setRainEnabled(on: boolean) {
  rainOn = on;
  if (rainMute && ctx) rainMute.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.15);
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (master && ctx) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05);
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, delay = 0, slideTo?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function whoosh(dur: number, from: number, to: number, vol = 0.12) {
  if (!ctx || !master) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, dur);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  const t = ctx.currentTime;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start();
}

export const sfx = {
  interact: () => tone(520, 0.08, 'triangle', 0.12, 0, 700),
  discover: () => {
    tone(392, 0.5, 'triangle', 0.14);
    tone(523, 0.5, 'triangle', 0.12, 0.09);
    tone(784, 0.8, 'sine', 0.1, 0.18);
  },
  contradiction: () => {
    tone(196, 0.5, 'sawtooth', 0.07);
    tone(185, 0.6, 'sawtooth', 0.07, 0.12);
  },
  open: () => whoosh(0.35, 400, 2200, 0.1),
  close: () => whoosh(0.3, 2000, 300, 0.08),
  denied: () => tone(160, 0.18, 'square', 0.06),
  /** Old wooden door creaking open. */
  creak: () => {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(95, t);
    o.frequency.linearRampToValueAtTime(140, t + 0.5);
    o.frequency.linearRampToValueAtTime(70, t + 1.3);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 700;
    f.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.15);
    g.gain.setValueAtTime(0.14, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    o.connect(f).connect(g).connect(master);
    o.start(t);
    o.stop(t + 1.5);
  },
  /** Soft chime when entering a new room. */
  room: () => {
    tone(587, 0.6, 'sine', 0.05);
    tone(880, 0.8, 'sine', 0.035, 0.08);
  },
  /** Whoosh + sparkle for an evidence pickup. */
  pickup: () => {
    whoosh(0.5, 300, 3000, 0.08);
    tone(1318, 0.4, 'sine', 0.05, 0.25);
  },
  step: () => {
    // Soft footstep on wood: short low-passed noise thump.
    if (!ctx || !master) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 0.12);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 350 + Math.random() * 150;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(f).connect(g).connect(master);
    src.start();
  },
  thunder: () => {
    if (!ctx || !master) return;
    const dur = 3.5;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 180;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.9, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start();
  },
  win: () => [262, 330, 392, 523].forEach((f, i) => tone(f, 0.9, 'triangle', 0.1, i * 0.14)),
  lose: () => [330, 294, 247, 196].forEach((f, i) => tone(f, 0.9, 'sine', 0.1, i * 0.2)),
};

/** Debug helper (used to diagnose audio state). */
export function audioDebug() {
  return { hasCtx: !!ctx, state: ctx?.state, enabled, master: master?.gain.value, rain: rainGain?.gain.value, sampleRate: ctx?.sampleRate };
}
