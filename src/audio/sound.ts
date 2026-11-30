// Procedural audio — every sound is synthesized with WebAudio (no asset files to load or miss).
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rainGain: GainNode | null = null;
let enabled = true;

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
    master = ctx.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    master.connect(ctx.destination);

    // Rain: looping filtered noise.
    const rain = ctx.createBufferSource();
    rain.buffer = noiseBuffer(ctx, 3);
    rain.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.value = 1800;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 300;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.11;
    rain.connect(bp).connect(hp).connect(rainGain).connect(master);
    rain.start();

    // Mansion ambience: low drone.
    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 55;
    const dg = ctx.createGain();
    dg.gain.value = 0.035;
    drone.connect(dg).connect(master);
    drone.start();
  } catch {
    ctx = null; // audio is optional
  }
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (master && ctx) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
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
