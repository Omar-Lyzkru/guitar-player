/** Shared audio context, plucked-string synth, and small UI sounds. */
import { midiToHz } from './music.ts';

let ctx: AudioContext | null = null;
let master: GainNode;

export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const cache = new Map<number, AudioBuffer>();

/** Karplus-Strong: a burst of noise going round a delay line. Sounds like a real string. */
export function renderPluck(midi: number, rate: number, seconds = 2.2): Float32Array {
  const hz = midiToHz(midi);
  const period = rate / hz;
  const n = Math.floor(period - 0.5);
  const frac = period - 0.5 - n;
  const c = (1 - frac) / (1 + frac); // tuning allpass
  const out = new Float32Array(Math.floor(rate * seconds));
  const line = new Float32Array(n);
  let seed = midi * 7919 + 1, low = 0;
  for (let i = 0; i < n; i++) {
    seed = (seed * 16807) % 2147483647;
    low += ((seed / 1073741823.5 - 1) - low) * 0.55;
    line[i] = low;
  }
  // Pluck position notch: subtract a copy 1/6 of the string away.
  const pos = Math.max(1, Math.round(n / 6));
  const shaped = line.map((v, i) => v - line[(i + pos) % n]);
  const decay = 0.9985 - Math.max(0, midi - 52) * 0.00016;
  let prev = 0, apX = 0, apY = 0;
  for (let i = 0, k = 0; i < out.length; i++, k = (k + 1) % n) {
    const x = shaped[k];
    out[i] = x;
    const avg = decay * 0.5 * (x + prev);
    prev = x;
    const y = c * avg + apX - c * apY;
    apX = avg; apY = y;
    shaped[k] = y;
  }
  const fade = Math.floor(rate * 0.25);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak) for (let i = 0; i < out.length; i++) out[i] *= 0.8 / peak;
  return out;
}

export function pluck(midi: number, opts: { gain?: number; when?: number; to?: AudioNode } = {}) {
  const c = audio();
  let buf = cache.get(midi);
  if (!buf) {
    const data = renderPluck(midi, c.sampleRate);
    buf = c.createBuffer(1, data.length, c.sampleRate);
    buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    cache.set(midi, buf);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = opts.gain ?? 0.5;
  src.connect(g).connect(opts.to ?? master);
  src.start(opts.when ?? c.currentTime);
}

/** Strum from low to high, slightly spread. */
export function strum(midis: number[], gain = 0.3, spread = 0.028) {
  const t = audio().currentTime;
  [...midis].sort((a, b) => a - b).forEach((m, i) => pluck(m, { gain, when: t + i * spread }));
}

export function click(accent = false, when?: number) {
  const c = audio();
  const t = when ?? c.currentTime;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle';
  o.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(accent ? 0.5 : 0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + 0.06);
}

let muted = false;
export const setUiMuted = (m: boolean) => { muted = m; };
export const sfx = {
  tab: (i: number) => { if (!muted) pluck(52 + [0, 3, 7, 10, 12, 15][i % 6], { gain: 0.12 }); },
  win: () => { if (!muted) strum([52, 59, 64, 68, 71, 76], 0.3, 0.05); },
  coin: () => { if (!muted) { pluck(76, { gain: 0.25 }); pluck(83, { gain: 0.25, when: audio().currentTime + 0.08 }); } },
  no: () => { if (!muted) pluck(41, { gain: 0.25 }); },
};
