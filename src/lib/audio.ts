/** Shared audio context, plucked-string synth, and small UI sounds. */
import { midiToHz } from './music.ts';

export type Kit = { master: number; pluck: string; click: string };
let kit: Kit = { master: 0.8, pluck: 'steel', click: 'block' };
/** Volume and sounds chosen on the Customize screen. */
export function setKit(k: Kit) { kit = k; if (ctx) master.gain.value = k.master; }

let ctx: AudioContext | null = null;
let master: GainNode;

export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = kit.master;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const cache = new Map<string, AudioBuffer>();

/** Karplus-Strong: a burst of noise going round a delay line. Sounds like a real string. */
export function renderPluck(midi: number, rate: number, seconds = 2.2, tone = 'steel'): Float32Array {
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
    low += ((seed / 1073741823.5 - 1) - low) * (tone === 'nylon' ? 0.16 : tone === 'muted' ? 0.3 : 0.55);
    line[i] = low;
  }
  // Pluck position notch: subtract a copy 1/6 of the string away.
  const pos = Math.max(1, Math.round(n / 6));
  const shaped = line.map((v, i) => v - line[(i + pos) % n]);
  const decay = (tone === 'muted' ? 0.955 : tone === 'nylon' ? 0.9965 : 0.9985) - Math.max(0, midi - 52) * 0.00016;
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
  if (tone === 'fuzz') { let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); let lp = 0; for (let i = 0; i < out.length; i++) { const v = Math.tanh((out[i] / (top || 1)) * 14); lp += (v - lp) * 0.34; out[i] = lp; } }
  const fade = Math.floor(rate * 0.25);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak) for (let i = 0; i < out.length; i++) out[i] *= 0.8 / peak;
  return out;
}

export function pluck(midi: number, opts: { gain?: number; when?: number; to?: AudioNode } = {}) {
  const c = audio();
  const key = `${kit.pluck}${midi}`;
  let buf = cache.get(key);
  if (!buf) {
    const data = renderPluck(midi, c.sampleRate, 2.2, kit.pluck);
    buf = c.createBuffer(1, data.length, c.sampleRate);
    buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    cache.set(key, buf);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = (opts.gain ?? 0.5) * (kit.pluck === 'fuzz' ? 0.45 : 1);
  src.connect(g).connect(opts.to ?? master);
  src.start(opts.when ?? c.currentTime);
}

/** One pick whose pitch then moves: [seconds, frets above the start]. For showing bends, slides and hammer-ons. */
export function pluckShape(midi: number, shape: [number, number][], muted = false) {
  const c = audio(), t = c.currentTime + 0.03, data = renderPluck(midi, c.sampleRate, 2.6, muted ? 'muted' : kit.pluck), buf = c.createBuffer(1, data.length, c.sampleRate), src = c.createBufferSource(), g = c.createGain();
  buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
  src.buffer = buf;
  shape.forEach(([at, v], i) => { if (i) src.detune.linearRampToValueAtTime(v * 100, t + at); else src.detune.setValueAtTime(v * 100, t); });
  g.gain.value = 0.5 * (kit.pluck === 'fuzz' && !muted ? 0.45 : 1);
  if (!muted) g.gain.setTargetAtTime(0, t + shape.at(-1)![0], 0.08);
  src.connect(g).connect(master);
  src.start(t);
}

/** Strum from low to high, slightly spread. */
export function strum(midis: number[], gain = 0.3, spread = 0.028) {
  const t = audio().currentTime;
  [...midis].sort((a, b) => a - b).forEach((m, i) => pluck(m, { gain, when: t + i * spread }));
}

let asked: GainNode | null = null;
/** Plays some notes that are gone after a while, so the mic can listen. Playing again cuts off the last ones. */
export function soft(midis: number[], seconds: number) {
  const c = audio(), g = c.createGain(), t = c.currentTime;
  asked?.gain.cancelScheduledValues(t); asked?.gain.setTargetAtTime(0, t, 0.01);
  asked = g;
  g.connect(master);
  g.gain.setValueAtTime(1, t); g.gain.setTargetAtTime(0, t + seconds - 0.35, 0.07);
  [...midis].sort((a, b) => a - b).forEach((m, i) => pluck(m, { gain: midis.length > 1 ? 0.3 : 0.55, when: t + 0.02 + i * 0.03, to: g }));
}

let hiss: AudioBuffer | null = null;
export function click(accent = false, when?: number) {
  const c = audio(), t = when ?? c.currentTime, g = c.createGain(), loud = accent ? 0.5 : 0.3;
  g.connect(master);
  const tail = (s: number, v = loud) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + s); };
  const osc = (type: OscillatorType, hz: number, s: number, to: AudioNode = g) => { const o = c.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(to); o.start(t); o.stop(t + s); return o; };
  if (kit.click === 'stick' || kit.click === 'hat') {
    if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = hiss; f.type = kit.click === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kit.click === 'hat' ? (accent ? 6500 : 9000) : accent ? 2600 : 1900; f.Q.value = kit.click === 'hat' ? 0.7 : 3;
    n.connect(f).connect(g); n.start(t); n.stop(t + 0.15); tail(kit.click === 'hat' ? 0.09 : 0.05, loud * (kit.click === 'stick' ? 3 : 1)); return;
  }
  if (kit.click === 'bell') { for (const hz of [562, 845]) osc('square', hz * (accent ? 1.12 : 1), 0.3); tail(0.28, loud * 0.35); return; }
  if (kit.click === 'beep') { osc('square', accent ? 1760 : 1320, 0.07); tail(0.06, loud * 0.4); return; }
  const o = osc('triangle', accent ? 1760 : 1175, 0.06); o.frequency.exponentialRampToValueAtTime(accent ? 1500 : 950, t + 0.05); tail(0.05);
}

/** Title music. Each entry is a moment in seconds, then what to pick. */
const RIFFS: Record<string, [number, ...number[]][]> = {
  garage: [[0, 40, 47, 52, 56, 59, 64], [0.62, 64], [0.76, 67], [0.9, 69], [1.12, 71], [1.3, 76]],
  blues: [[0, 40, 47, 52, 56, 62, 64], [0.7, 67], [0.86, 64], [1.0, 62], [1.18, 59], [1.42, 55, 59], [1.62, 52, 40]],
  surf: [[0, 40], [0.1, 40], [0.2, 40], [0.3, 40], [0.42, 52], [0.52, 53], [0.62, 56], [0.72, 57], [0.82, 59], [0.92, 60], [1.02, 59], [1.12, 57], [1.24, 56, 59, 64]],
  folk: [[0, 48, 64], [0.2, 55], [0.4, 60], [0.6, 55], [0.8, 52, 67], [1.0, 55], [1.2, 60, 64], [1.45, 48, 55, 60, 64, 67]],
  metal: [[0, 40, 47, 52], [0.13, 40], [0.26, 40], [0.4, 43, 50, 55], [0.55, 40], [0.68, 40], [0.82, 46, 53, 58], [1.0, 45, 52, 57], [1.3, 40, 47, 52]],
  none: [],
};
export function riff(name: string, wait = 0) { const t = audio().currentTime + wait; for (const [at, ...ms] of RIFFS[name] ?? []) ms.forEach((m, i) => pluck(m, { gain: ms.length > 1 ? 0.26 : 0.3, when: t + at + i * 0.02 })); }

let muted = false;
export const setUiMuted = (m: boolean) => { muted = m; };
export const sfx = {
  tab: (i: number) => { if (!muted) pluck(52 + [0, 3, 7, 10, 12, 15][i % 6], { gain: 0.12 }); },
  win: () => { if (!muted) strum([52, 59, 64, 68, 71, 76], 0.3, 0.05); },
  coin: () => { if (!muted) { pluck(76, { gain: 0.25 }); pluck(83, { gain: 0.25, when: audio().currentTime + 0.08 }); } },
  no: () => { if (!muted) pluck(41, { gain: 0.25 }); },
};
