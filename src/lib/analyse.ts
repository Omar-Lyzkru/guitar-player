/**
 * What a whole recording is made of: where the beats fall, how they group into bars, and the chord on every beat.
 * People speed up and slow down, so beats are followed through the song instead of assuming one tempo.
 */
import { NAMES } from './music.ts';
import { fftMag } from './pitch.ts';

export type AudioFacts = {
  /** Middle tempo */
  bpm: number;
  /** Seconds of every beat. The first one starts a bar, and can fall before the recording does. */
  beats: number[];
  /** Beats in a bar: 3 or 4 */
  meter: number;
  /** One for every beat. Empty before the music starts. */
  chords: string[];
  /** How far the band is tuned from a tuned guitar, in cents */
  cents: number;
};
const pause = () => new Promise((r) => setTimeout(r));
const mean = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / (a.length || 1); };
const spread = (a: ArrayLike<number>) => { const m = mean(a); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2; return Math.sqrt(s / (a.length || 1)) || 1; };
const middle = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

/** An attack is seen when it enters the window, a little before its middle. */
const LAG = 260;
const HOP = 256, SHORT = 1024, LONG = 8192, SLOW = 1024;

/** How strongly something starts, 86 times a second: overall, and in the low end where kick and bass live. */
async function attacks(pcm: Float32Array, rate: number, progress: (p: number) => void) {
  const frames = Math.max(1, Math.floor((pcm.length - SHORT) / HOP)), bands = 36, edge = Array.from({ length: bands + 1 }, (_, i) => Math.round((SHORT / rate) * 40 * (9500 / 40) ** (i / bands)));
  const win = Float32Array.from({ length: SHORT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SHORT)), seg = new Float32Array(SHORT);
  const all = new Float32Array(frames), low = new Float32Array(frames), hist: Float32Array[] = [];
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < SHORT; i++) seg[i] = pcm[f * HOP + i] * win[i];
    const mag = fftMag(seg), now = new Float32Array(bands);
    for (let b = 0; b < bands; b++) { let s = 0; for (let i = edge[b]; i <= Math.max(edge[b], edge[b + 1] - 1); i++) s += mag[i]; now[b] = Math.log1p(s * 20); }
    const old = hist[f % 2];
    if (old) for (let b = 0; b < bands; b++) { const d = Math.max(0, now[b] - old[b]); all[f] += d; if (b < 8) low[f] += d; }
    hist[f % 2] = now;
    if (f % 1500 === 0) { progress(f / frames); await pause(); }
  }
  // Take away slow loudness changes and even out quiet and loud passages.
  const even = (x: Float32Array) => {
    const w = 60, out = new Float32Array(frames), sum = new Float64Array(frames + 1), sq = new Float64Array(frames + 1);
    x.forEach((v, i) => { sum[i + 1] = sum[i] + v; sq[i + 1] = sq[i] + v * v; });
    const floor = spread(x) * 0.35;
    for (let i = 0; i < frames; i++) { const a = Math.max(0, i - w), b = Math.min(frames, i + w), m = (sum[b] - sum[a]) / (b - a), s = Math.sqrt(Math.max(0, (sq[b] - sq[a]) / (b - a) - m * m)); out[i] = Math.max(0, (x[i] - m) / (s + floor)); }
    return out;
  };
  return { all: even(all), low: even(low), fps: rate / HOP, rate };
}

/** Works out how well every tempo fits every moment. Ask it for the path near one of them, as frames per beat. */
function pace(env: Float32Array, fps: number): { home: number; near: (bpm: number) => Float32Array } {
  const rates = Array.from({ length: 61 }, (_, i) => 55 * 2 ** (i / 30)), win = Math.round(fps * 8), hop = Math.round(fps), spots = Math.max(1, Math.ceil(env.length / hop));
  const whole = new Float64Array(rates.length), fits: Float64Array[] = [];
  for (let s = 0; s < spots; s++) {
    const a = Math.max(0, Math.min(env.length - win, s * hop - (win >> 1))), b = Math.min(env.length, a + win), fit = new Float64Array(rates.length);
    const same = (lag: number) => { const l = Math.floor(lag), k = lag - l; let r = 0; for (let i = a; i + l + 1 < b; i++) r += env[i] * (env[i + l] * (1 - k) + env[i + l + 1] * k); return r / Math.max(1, b - a - l); };
    let most = 1e-9;
    rates.forEach((r, i) => { const lag = (60 / r) * fps; fit[i] = same(lag) + 0.5 * same(lag * 2) + 0.35 * same(lag * 4) + 0.2 * same(lag * 3); most = Math.max(most, fit[i]); });
    rates.forEach((r, i) => { fit[i] = (fit[i] / most) * Math.exp(-0.5 * (Math.log2(r / 112) / 0.75) ** 2); whole[i] += fit[i]; });
    fits.push(fit);
  }
  const path = (bpm: number) => {
  // A band drifts, but it doesn't jump.
  const home = 30 * Math.log2(bpm / 55), near = (i: number) => (Math.abs(i - home) <= 6 ? 0 : 9);
  let cost = Float64Array.from(rates, (_, i) => fits[0][i] - near(i));
  const back: Int16Array[] = [];
  for (let s = 1; s < spots; s++) {
    const next = new Float64Array(rates.length), from = new Int16Array(rates.length);
    for (let i = 0; i < rates.length; i++) { let best = -1e9; for (let d = -3; d <= 3; d++) { const v = (cost[i + d] ?? -1e9) - 0.09 * d * d; if (v > best) { best = v; from[i] = i + d; } } next[i] = best + fits[s][i] - near(i); }
    back.push(from); cost = next;
  }
  let at = cost.indexOf(Math.max(...cost));
  const lags = new Float32Array(spots);
  for (let s = spots - 1; s >= 0; s--) { lags[s] = (60 / rates[at]) * fps; if (s) at = back[s - 1][at]; }
  return Float32Array.from(env, (_, i) => { const x = Math.min(spots - 1, i / hop), k = Math.floor(x); return lags[k] + ((lags[k + 1] ?? lags[k]) - lags[k]) * (x - k); });
  };
  return { home: rates[whole.indexOf(Math.max(...whole))], near: path };
}

/** The run of beats that lands on the most attacks while keeping close to the tempo. */
function follow(env: Float32Array, period: Float32Array): number[] {
  const n = env.length, score = new Float32Array(n), from = new Int32Array(n).fill(-1);
  const soft = env.map((_, i) => 0.25 * (env[i - 1] ?? 0) + env[i] * 0.5 + 0.25 * (env[i + 1] ?? 0)), k = 1 / spread(soft);
  for (let i = 0; i < n; i++) {
    const p = period[i]; let best = 0, who = -1;
    for (let j = Math.max(0, Math.round(i - p * 1.6)); j <= i - p * 0.6; j++) { const v = score[j] - 110 * Math.log((i - j) / p) ** 2; if (v > best) { best = v; who = j; } }
    score[i] = soft[i] * k + best; from[i] = who;
  }
  let at = n - 1;
  for (let i = Math.max(0, Math.round(n - period[n - 1] * 1.2)); i < n; i++) if (score[i] > score[at]) at = i;
  const out: number[] = [];
  for (; at >= 0; at = from[at]) out.push(at);
  return out.reverse();
}

/** How much of each of the twelve notes is sounding, over time: the whole sound, and only the bass. */
async function harmony(pcm: Float32Array, rate: number, progress: (p: number) => void) {
  const frames = Math.max(1, Math.ceil(pcm.length / SLOW)), win = Float32Array.from({ length: LONG }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / LONG)), seg = new Float32Array(LONG);
  const peaks: [number, number][][] = [];
  let sin = 0, cos = 0;
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < LONG; i++) seg[i] = (pcm[f * SLOW - (LONG >> 1) + i] ?? 0) * win[i];
    const mag = fftMag(seg), list: [number, number][] = [], top = Math.ceil((2200 * LONG) / rate);
    for (let i = Math.floor((38 * LONG) / rate); i < top; i++) {
      if (mag[i] <= mag[i - 1] || mag[i] < mag[i + 1]) continue;
      // Louder than what's around it, or it's a drum.
      let around = 0; for (let d = 3; d <= 14; d++) around += (mag[i - d] ?? 0) + (mag[i + d] ?? 0);
      if (mag[i] < (around / 24) * 2) continue;
      const a = Math.log(mag[i - 1] + 1e-9), b = Math.log(mag[i] + 1e-9), c = Math.log(mag[i + 1] + 1e-9), hz = ((i + (0.5 * (a - c)) / (a - 2 * b + c || 1)) * rate) / LONG, m = 69 + 12 * Math.log2(hz / 440), w = Math.sqrt(mag[i]);
      list.push([m, w]);
      if (hz > 150) { sin += w * Math.sin(2 * Math.PI * m); cos += w * Math.cos(2 * Math.PI * m); }
    }
    peaks.push(list);
    if (f % 200 === 0) { progress(f / frames); await pause(); }
  }
  // The band may be tuned a little sharp or flat.
  const off = Math.atan2(sin, cos) / (2 * Math.PI);
  const all: Float32Array[] = [], bass: Float32Array[] = [];
  for (const list of peaks) {
    const c = new Float32Array(12), b = new Float32Array(12);
    for (const [m, loud] of list) {
      // A third of a chord is easy to imagine: every low note has an overtone there. Take that part away.
      let w = loud;
      for (const [low, v] of list) { const up = m - low; if (Math.abs(up - 27.86) < 0.35) w -= v * 0.5; else if (Math.abs(up - 19.02) < 0.35) w -= v * 0.3; }
      if (w <= 0) continue;
      const x = m - off, pc = ((Math.round(x) % 12) + 12) % 12, near = Math.max(0, 1 - Math.abs(x - Math.round(x)) * 1.6);
      if (x > 45) c[pc] += w * near * (x > 84 ? 0.4 : 1);
      if (x < 53) b[pc] += w * (1 - Math.max(0, x - 45) / 10);
    }
    all.push(c); bass.push(b);
  }
  return { all, bass, fps: rate / SLOW, off };
}

/** The middle value of each note over a stretch, so a passing hit doesn't count. */
function during(frames: Float32Array[], a: number, b: number): Float32Array {
  const list = frames.slice(Math.max(0, Math.floor(a)), Math.max(Math.floor(a) + 1, Math.ceil(b))), c = new Float32Array(12);
  if (list.length) for (let i = 0; i < 12; i++) { const v = list.map((x) => x[i]).sort((x, y) => x - y); c[i] = 0.5 * v[v.length >> 1] + 0.5 * mean(v); }
  const n = Math.hypot(...c) || 1;
  return c.map((v) => v / n);
}

const CHORDS = NAMES.flatMap((name, r) => [{ name, r, third: (r + 4) % 12, fifth: (r + 7) % 12 }, { name: `${name}m`, r, third: (r + 3) % 12, fifth: (r + 7) % 12 }]);
/** How well each of the 24 chords explains the notes. */
function fitsOf(c: Float32Array, b: Float32Array): Float32Array {
  return Float32Array.from(CHORDS, (h, i) => {
    const other = i % 2 ? (h.r + 4) % 12 : (h.r + 3) % 12;
    return (c[h.r] + c[h.third] + c[h.fifth]) / Math.sqrt(3) - 0.3 * c[other] + 0.32 * b[h.r] + 0.1 * b[h.fifth];
  });
}

/** Which beat starts each bar, and whether bars have three beats or four. */
function barsOf(change: number[], low: number[]): { meter: number; /** The first beat that starts a bar */ first: number; total: number } {
  const z = (x: number[]) => { const m = mean(x), s = spread(x); return x.map((v) => Math.max(-2, Math.min(3, (v - m) / s))); };
  const a = z(change), b = z(low), sign = a.map((v, i) => v + 0.35 * b[i]);
  const run = (meter: number) => {
    let total = -Infinity, first = 0;
    for (let p = 0; p < meter; p++) {
      let t = 0;
      sign.forEach((v, i) => { const at = (i - p + meter) % meter; t += (at === 0 ? v * (meter - 1) : meter === 4 && at === 2 ? -v * 0.6 : -v * (meter === 4 ? 1.2 : 1)) / Math.sqrt(meter); });
      if (t > total) { total = t; first = p; }
    }
    return { meter, first, total };
  };
  const four = run(4), three = run(3);
  return three.total > four.total * 1.12 ? three : four;
}

type Tones = Awaited<ReturnType<typeof harmony>>;
type Hits = Awaited<ReturnType<typeof attacks>>;
const apart = (x: Float32Array, y: Float32Array) => 1 - x.reduce((s, v, i) => s + v * y[i], 0);
const both = (l: Float32Array[], i: number, d: number, n: number) => { const c = new Float32Array(12); for (let k = 0; k < n; k++) l[i + (d > 0 ? k : -1 - k)]?.forEach((v, j) => { c[j] += v; }); const h = Math.hypot(...c) || 1; return c.map((v) => v / h); };

/** What sounds on every beat, and how much each beat feels like the start of a bar. Beats in seconds. */
function look(beats: number[], hits: Hits, tones: Tones) {
  const last = beats.length - 1, ends = [...beats.slice(1), 2 * beats[last] - (beats[last - 1] ?? 0)];
  const at = (f: Float32Array[], i: number) => during(f, (beats[i] + 0.04) * tones.fps, (ends[i] - 0.02) * tones.fps);
  const chroma = beats.map((_, i) => at(tones.all, i)), bass = beats.map((_, i) => at(tones.bass, i));
  const change = beats.map((_, i) => (i ? apart(both(chroma, i, -1, 2), both(chroma, i, 1, 2)) + 0.6 * apart(both(bass, i, -1, 2), both(bass, i, 1, 2)) : 0));
  const heavy = beats.map((t) => { let m = 0; const f = Math.round((t - LAG / hits.rate) * hits.fps); for (let k = f - 3; k <= f + 3; k++) m = Math.max(m, hits.low[k] ?? 0); return m; });
  return { chroma, bass, change, heavy };
}

export type Tap = { bpm: number; beats: number[]; facts: number[] };
/**
 * Twice as fast, half as fast and in between the beats often fit the attacks nearly as well as the beat people tap
 * to. So each of those is tried, and described by a few numbers.
 */
export function taps(hits: Hits, tones: Tones): Tap[] {
  const env = hits.all.map((v, i) => v + 0.8 * hits.low[i]), tempo = pace(hits.all, hits.fps), out: Tap[] = [];
  const peak = (e: Float32Array) => (t: number) => { let m = 0; for (let k = Math.round(t) - 3; k <= t + 3; k++) m = Math.max(m, e[k] ?? 0); return m; };
  for (const k of [1, 2, 0.5, 1.5, 2 / 3, 4 / 3, 0.75]) {
    const bpm = tempo.home * k;
    if (bpm < 56 || bpm > 205) continue;
    const on = follow(hits.all, tempo.near(bpm)), mid = on.slice(1).map((t, i) => (t + on[i]) / 2);
    if (on.length < 8) continue;
    for (const [a, b] of [[on, mid], [mid, on]]) {
      const x = a.map(peak(env)), ly = b.map(peak(hits.low)), sec = a.map((f) => f / hits.fps + LAG / hits.rate);
      const l = look(sec, hits, tones);
      const { total } = barsOf(l.change, l.heavy), same = (n: number) => mean(l.chroma.slice(n).map((c, i) => 1 - apart(c, l.chroma[i])));
      // Chords and bass notes should change on the beat, not halfway to the next one.
      const jump = (list: number[]) => { const d = list.map((f) => { const t = f / hits.fps + LAG / hits.rate, h = (30 / bpm) * tones.fps, c = t * tones.fps, turn = (z: Float32Array[]) => apart(during(z, c - h, c), during(z, c + 0.5, c + h)); return turn(tones.all) + 0.6 * turn(tones.bass); }).sort((p, q) => q - p); return mean(d.slice(0, Math.max(4, d.length >> 2))); };
      const ja = jump(a), jb = jump(b);
      out.push({ bpm, beats: sec, facts: [mean(x), Math.log2(bpm / 112) ** 2, total / sec.length, mean(l.change), mean(ly), same(1), k === 1 ? 1 : 0, Math.log2(bpm / 112), ja, ja - jb] });
    }
  }
  return out;
}

/** How much each of those numbers counts. Found by trying them on 72 made-up band songs with a known beat. */
const WEIGH = [1.094, -1.393, 8.407, -10.374, 1.47, -3.52, 1.001, 1.378, 3.82, 3.273];
const best = (list: Tap[]) => list.map((t) => ({ t, s: t.facts.reduce((s, v, i) => s + v * WEIGH[i], 0) })).sort((a, b) => b.s - a.s)[0]?.t.beats ?? [];
const step = (l: number[]) => middle(l.slice(1).map((t, i) => t - l[i]));

/** `known`: beats that were put right by hand, starting on a bar. */
export async function analyseAudio(pcm: Float32Array, rate: number, progress: (p: number) => void = () => {}, known?: { beats: number[]; meter: number }): Promise<AudioFacts> {
  const tones = await harmony(pcm, rate, (p) => progress(p * 0.5)), hits = await attacks(pcm, rate, (p) => progress(0.5 + p * 0.35));

  // Music only: carry the beat on to both ends of the sound, not into silence.
  let loud = 0; for (let i = 0; i < pcm.length; i += 7) loud = Math.max(loud, Math.abs(pcm[i]));
  let first = 0, end = pcm.length - 1;
  while (first < end && Math.abs(pcm[first]) < loud * 0.03) first++;
  while (end > first && Math.abs(pcm[end]) < loud * 0.03) end--;
  const from = first / rate, to = end / rate;
  let beats = known?.beats ?? best(taps(hits, tones)).filter((t) => t > from - 0.08 && t < to);
  if (beats.length < 2) beats = [from, from + 0.6];
  const s0 = step(beats.slice(0, 9)), s1 = step(beats.slice(-9));
  if (!known) {
    while (beats[0] - s0 > from - 0.08 && beats[0] - s0 >= 0) beats.unshift(beats[0] - s0);
    while (beats.at(-1)! + s1 < to) beats.push(beats.at(-1)! + s1);
  }
  const { chroma, bass, change, heavy } = look(beats, hits, tones), bars = known ? { meter: known.meter, first: 0 } : barsOf(change, heavy), { meter } = bars;

  // The chord on each beat. Changing costs least at the start of a bar, more in the middle, most in between.
  let cost = new Float64Array(24); const back: Int8Array[] = [];
  beats.forEach((_, i) => {
    const fit = fitsOf(chroma[i], bass[i]), at = (i - bars.first + meter) % meter, top = cost.indexOf(Math.max(...cost)), move = at === 0 ? 0.18 : meter === 4 && at === 2 ? 0.5 : 1.1, next = new Float64Array(24), who = new Int8Array(24);
    for (let c = 0; c < 24; c++) { const jump = cost[top] - move; who[c] = cost[c] >= jump ? c : top; next[c] = Math.max(cost[c], jump) + fit[c]; }
    back.push(who); cost = next;
  });
  let c = cost.indexOf(Math.max(...cost)); const chords = Array<string>(beats.length);
  for (let i = beats.length - 1; i >= 0; i--) { chords[i] = CHORDS[c].name; c = back[i][c]; }

  // Start on the first beat of a bar, adding beats before the music if it comes in partway.
  const lead = bars.first ? meter - bars.first : 0;
  beats = [...Array.from({ length: lead }, (_, k) => beats[0] - s0 * (lead - k)), ...beats];
  const named = [...Array<string>(lead).fill(''), ...chords].map((n, i) => (beats[i] + s0 * 0.5 < from ? '' : n));
  progress(1);
  return { bpm: Math.round((60 / step(beats)) * 10) / 10, beats, meter, chords: named, cents: Math.round(tones.off * 100) };
}
