/** Hearing: which note or chord is in this slice of sound? Plain maths, no browser needed. */
import { hzToMidi, NAMES } from './music.ts';

export type Heard = { midi: number; clarity: number } | null;

/**
 * McLeod pitch method. Compares the sound with itself, shifted; the shift where it
 * matches best is one vibration of the string.
 */
export function detectPitch(buf: Float32Array, rate: number, minHz = 72, maxHz = 1150): Heard {
  // Halve the rate: plenty for guitar, four times less work.
  const half = new Float32Array(buf.length >> 1);
  for (let i = 0; i < half.length; i++) half[i] = (buf[2 * i] + buf[2 * i + 1]) / 2;
  const sr = rate / 2;
  const maxLag = Math.min(Math.floor(sr / minHz), half.length >> 1);
  const minLag = Math.floor(sr / maxHz);
  const W = half.length - maxLag;
  const nsdf = new Float32Array(maxLag + 1);
  let e0 = 0;
  for (let i = 0; i < W; i++) e0 += half[i] * half[i];
  if (e0 / W < 1e-7) return null;
  let e1 = e0;
  for (let lag = 0; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i < W; i++) s += half[i] * half[i + lag];
    nsdf[lag] = (2 * s) / (e0 + e1 + 1e-12);
    e1 += half[lag + W] ** 2 - half[lag] ** 2;
  }
  // One peak per positive hump, ignoring the hump at zero.
  const peaks: number[] = [];
  let lag = 1;
  while (lag < maxLag && nsdf[lag] > 0) lag++;
  while (lag < maxLag) {
    while (lag < maxLag && nsdf[lag] <= 0) lag++;
    let best = lag;
    while (lag < maxLag && nsdf[lag] > 0) { if (nsdf[lag] > nsdf[best]) best = lag; lag++; }
    if (best > minLag && best < maxLag - 1) peaks.push(best);
  }
  if (!peaks.length) return null;
  const top = Math.max(...peaks.map((p) => nsdf[p]));
  if (top < 0.6) return null;
  const p = peaks.find((x) => nsdf[x] >= top * 0.92)!;
  const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  const midi = hzToMidi(sr / (p + shift));
  return { midi, clarity: b };
}

type Peak = { f: number; mag: number };
export type Voice = { midi: number; strength: number };
/**
 * Which strings are in these peaks, strongest first? A string sounds at 1x, 2x, 3x… its pitch.
 * Find the string that explains the most sound, take its overtones out, and repeat: up to six strings.
 */
export function voicesOf(peaks: Peak[]): Voice[] {
  const out: Voice[] = [];
  if (!peaks.length) return out;
  const amp = peaks.map((p) => Math.sqrt(p.mag)), loudest = Math.max(...amp);
  const stacks: { midi: number; at: number[] }[] = [];
  for (let m = 38; m <= 88; m++) {
    const f0 = 440 * 2 ** ((m - 69) / 12), at: number[] = [];
    for (let k = 1; k <= 8; k++) {
      let best = -1, off = 0.03;
      for (let i = 0; i < peaks.length; i++) { const d = Math.abs(peaks[i].f / (f0 * k) - 1); if (d < off) { off = d; best = i; } }
      at.push(best);
    }
    if (at[0] >= 0) stacks.push({ midi: m, at });
  }
  for (let round = 0; round < 6; round++) {
    let top: (typeof stacks)[number] | null = null, sal = 0;
    for (const st of stacks) {
      if (amp[st.at[0]] < loudest * 0.08) continue;
      let v = 0;
      st.at.forEach((i, k) => { if (i >= 0) v += amp[i] * 0.75 ** k; });
      if (v > sal) { sal = v; top = st; }
    }
    if (!top) break;
    out.push({ midi: top.midi, strength: sal });
    for (const i of top.at) if (i >= 0) amp[i] *= 0.2;
  }
  return out;
}
/** Energy per pitch class, 0..1. */
export function chromaOf(voices: Voice[]): Float32Array {
  const chroma = new Float32Array(12);
  for (const v of voices) chroma[v.midi % 12] += v.strength ** 2;
  const max = Math.max(...chroma);
  if (max > 0) for (let i = 0; i < 12; i++) chroma[i] = Math.sqrt(chroma[i] / max);
  return chroma;
}
/** The bumps in a spectrum, placed between bins. */
function peaksIn(mag: Float32Array, bin: number, floor: number, hiHz = 1400): Peak[] {
  const out: Peak[] = [], hi = Math.min(mag.length - 2, Math.floor(hiHz / bin));
  for (let i = Math.max(1, Math.ceil(75 / bin)); i < hi; i++) {
    if (mag[i] < floor || mag[i] < mag[i - 1] || mag[i] < mag[i + 1]) continue;
    const a = Math.log(mag[i - 1] + 1e-12), b = Math.log(mag[i] + 1e-12), c = Math.log(mag[i + 1] + 1e-12), s = (a - c) / (2 * (a - 2 * b + c) || 1);
    out.push({ f: (i + Math.max(-0.5, Math.min(0.5, s))) * bin, mag: mag[i] });
  }
  return out;
}
/** Energy per pitch class from a dB spectrum (AnalyserNode.getFloatFrequencyData). */
export function chromaFromDb(db: Float32Array, rate: number, fftSize: number): Float32Array {
  return chromaOf(voicesOf(peaksIn(db.map((v) => 10 ** (v / 20)), rate / fftSize, 10 ** (-85 / 20))));
}

const hann = (n: number) => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
const SHORT = 1024, LONG = 8192;
/** Spectrum of n samples ending at `end`, at a level that doesn't depend on n. */
function spectrum(x: Float32Array, end: number, n: number): Float32Array {
  const y = new Float32Array(LONG), from = Math.max(0, end - n);
  for (let i = from; i < end; i++) y[i - from] = x[i] * (1 - Math.cos((2 * Math.PI * (i - from)) / n)) / n;
  return fftMag(y);
}
/**
 * Listens for new plucks. Strings you played earlier keep ringing, so loudness alone can't tell when one is picked.
 * This watches for any part of the sound that suddenly grows, then looks only at the sound since that moment
 * and subtracts what was already ringing, to hear the new note by itself.
 */
export class Ear {
  attacks = 0; attackAt = -1e9;
  /** What the newest pluck added to the sound, strongest first. Empty until there's enough of it to tell. */
  fresh: Voice[] = [];
  freshChroma: Float32Array = new Float32Array(12);
  /** Everything sounding since the newest pluck */
  chroma: Float32Array = new Float32Array(12);
  private winS = hann(SHORT);
  private logs: Float32Array[] = []; private rises: number[] = [];
  private before = new Float32Array(LONG);
  private top = 0.02;

  /** all: the last 8192 samples. now: the time in ms. Call it every frame. */
  hear(all: Float32Array, rate: number, now: number, gate: number) {
    const x = new Float32Array(SHORT);
    let pk = 0;
    for (let i = 0; i < SHORT; i++) { const v = all[LONG - SHORT + i]; pk = Math.max(pk, Math.abs(v)); x[i] = v * this.winS[i]; }
    this.top = Math.max(pk, this.top * 0.997, 0.004);
    const log = fftMag(x), g = 320 / (SHORT * this.top), hi = Math.min(log.length - 1, Math.round((8000 * SHORT) / rate));
    for (let i = 0; i < log.length; i++) log[i] = Math.log1p(log[i] * g);
    const old = this.logs.at(-2);
    let rise = 0;
    if (old) { for (let k = 3; k < hi; k++) { const q = Math.max(old[k - 1], old[k], old[k + 1]); if (log[k] > q) rise += log[k] - q; } rise /= hi - 3; }
    const usual = this.rises.slice(0, -1).reduce((s, v) => s + v, 0) / Math.max(1, this.rises.length - 1);
    this.logs = [...this.logs.slice(-2), log]; this.rises = [...this.rises.slice(-9), rise];
    if (pk > gate * 1.6 && rise > 0.022 + usual && now - this.attackAt > 70) {
      this.attacks++; this.attackAt = now; this.before.set(all); this.fresh = []; this.freshChroma = new Float32Array(12);
    }
    const since = now - this.attackAt;
    if (pk < gate) { this.chroma = new Float32Array(12); return; }
    if (since < 45) return;
    // The pluck began a little before it was noticed.
    const n = Math.min(LONG, Math.round(((since + 12) / 1000) * rate)), mag = spectrum(all, LONG, n);
    this.chroma = chromaOf(voicesIn(mag, rate));
    if (since > 420) return;
    const past = spectrum(this.before, LONG - Math.round(0.03 * rate), n);
    this.fresh = voicesIn(mag.map((v, i) => Math.max(0, v - past[i])), rate);
    this.freshChroma = chromaOf(this.fresh);
  }
}
function voicesIn(mag: Float32Array, rate: number): Voice[] {
  let most = 0;
  for (let i = Math.ceil((75 * LONG) / rate); i < (1400 * LONG) / rate; i++) most = Math.max(most, mag[i]);
  return most > 1e-5 ? voicesOf(peaksIn(mag, rate / LONG, most * 0.03)) : [];
}

/** 0..1: how much of the sound belongs to these notes, and are most of them there? */
export function chordMatch(chroma: Float32Array, pcs: number[]): number {
  const set = [...new Set(pcs)];
  let inside = 0, total = 0;
  chroma.forEach((v, i) => { total += v; if (set.includes(i)) inside += v; });
  if (total < 0.5) return 0;
  const present = set.filter((p) => chroma[p] > 0.22).length / set.length;
  return (inside / total) * present;
}
const TRIADS = Array.from({ length: 24 }, (_, i) => [i % 12, (i + (i < 12 ? 4 : 3)) % 12, (i + 7) % 12]);
/** Is it this chord, and not a neighbour that shares some of its notes? */
export function isChord(chroma: Float32Array, pcs: number[]): boolean {
  const set = [...new Set(pcs)], mine = chordMatch(chroma, set);
  if (mine < 0.42) return false;
  const rivals = [...Array.from({ length: 11 }, (_, k) => set.map((p) => (p + k + 1) % 12)), ...(set.length > 2 ? TRIADS : [])];
  return rivals.every((o) => o.every((p) => set.includes(p)) || chordMatch(chroma, o) * 0.9 < mine);
}

// ------------------------------------------------------------- whole recordings

export function fftMag(re: Float32Array): Float32Array {
  const n = re.length;
  const x = Float32Array.from(re), y = new Float32Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = x[i]; x[i] = x[j]; x[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, h = len >> 1;
    for (let k = 0; k < h; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const j = i + h;
        const tr = x[j] * wr - y[j] * wi, ti = x[j] * wi + y[j] * wr;
        x[j] = x[i] - tr; y[j] = y[i] - ti; x[i] += tr; y[i] += ti;
      }
    }
  }
  const mag = new Float32Array(n >> 1);
  for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(x[i], y[i]);
  return mag;
}

export type AudioFacts = { bpm: number; offset: number; chords: { time: number; name: string }[] };
const pause = () => new Promise((r) => setTimeout(r));

/** Tempo, first beat, and a chord per beat, from mono audio. */
export async function analyseAudio(pcm: Float32Array, rate: number, progress: (p: number) => void = () => {}): Promise<AudioFacts> {
  const N = 4096, hop = Math.round(rate / 86);
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const frames = Math.max(1, Math.floor((pcm.length - N) / hop));
  const flux = new Float32Array(frames);
  const chroma: Float32Array[] = [];
  let prev = new Float32Array(N >> 1);
  const pcOf = Int8Array.from({ length: N >> 1 }, (_, i) => {
    const f = (i * rate) / N;
    return f < 80 || f > 1600 ? -1 : ((Math.round(hzToMidi(f)) % 12) + 12) % 12;
  });
  const seg = new Float32Array(N);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < N; i++) seg[i] = pcm[f * hop + i] * win[i];
    const mag = fftMag(seg);
    let fl = 0;
    const c = new Float32Array(12);
    for (let i = 1; i < mag.length; i++) {
      const v = Math.log1p(mag[i]);
      if (v > prev[i]) fl += v - prev[i];
      prev[i] = v;
      if (pcOf[i] >= 0 && mag[i] > mag[i - 1] && mag[i] >= (mag[i + 1] ?? 0)) c[pcOf[i]] += v;
    }
    flux[f] = f ? fl : 0;
    chroma.push(c);
    if (f % 200 === 0) { progress(f / frames); await pause(); }
  }
  const fps = rate / hop;
  // Remove slow loudness changes so only attacks are left.
  const env = flux.map((v, i) => {
    let s = 0, n = 0;
    for (let k = Math.max(0, i - 20); k < Math.min(frames, i + 20); k++) { s += flux[k]; n++; }
    return Math.max(0, v - s / n);
  });
  let bpm = 100, score = -1;
  for (let b = 60; b <= 180; b += 0.5) {
    const lag = (60 / b) * fps;
    let s = 0;
    for (const [mult, w] of [[1, 1], [2, 0.6], [4, 0.4]]) {
      const L = lag * mult, L0 = Math.floor(L), fr = L - L0;
      let r = 0;
      for (let i = 0; i + L0 + 1 < frames; i++) r += env[i] * (env[i + L0] * (1 - fr) + env[i + L0 + 1] * fr);
      s += (w * r) / Math.max(1, frames - L0);
    }
    s *= Math.exp(-0.5 * (Math.log2(b / 105) / 0.7) ** 2);
    if (s > score) { score = s; bpm = b; }
  }
  // Fine-tune: lay a comb of beats over the whole recording and keep the best fit.
  const coarse = bpm;
  let offset = 0, bestPhase = -1;
  for (let b = coarse - 1; b <= coarse + 1.001; b += 0.05) {
    const beat = (60 / b) * fps;
    for (let p = 0; p < beat; p++) {
      let s = 0;
      for (let t = p; t < frames - 1; t += beat) s += env[Math.round(t)] + 0.5 * (env[Math.round(t) + 1] ?? 0);
      if (s > bestPhase) { bestPhase = s; offset = p; bpm = Math.round(b * 100) / 100; }
    }
  }
  // An attack shows up as soon as it enters the far edge of the window, so shift by most of its length.
  const offsetSec = ((offset * hop + N * 0.78) / rate) % (60 / bpm);

  const labels: { pcs: number[]; name: string }[] = [];
  for (let r = 0; r < 12; r++) labels.push({ name: NAMES[r], pcs: [0, 4, 7].map((x) => (r + x) % 12) }, { name: NAMES[r] + 'm', pcs: [0, 3, 7].map((x) => (r + x) % 12) });
  const beats = Math.max(1, Math.floor((frames / fps - offsetSec) / (60 / bpm)));
  let cost = new Float32Array(24);
  const back: Int16Array[] = [];
  for (let b = 0; b < beats; b++) {
    const c = new Float32Array(12);
    const from = Math.floor((offsetSec + (b * 60) / bpm) * fps), to = Math.min(frames, Math.floor((offsetSec + ((b + 1) * 60) / bpm) * fps));
    for (let f = from; f < to; f++) for (let i = 0; i < 12; i++) c[i] += chroma[f][i];
    const norm = Math.hypot(...c) || 1;
    const next = new Float32Array(24), bk = new Int16Array(24);
    let bestPrev = 0;
    for (let i = 1; i < 24; i++) if (cost[i] > cost[bestPrev]) bestPrev = i;
    labels.forEach((l, i) => {
      const fit = l.pcs.reduce((s, p, k) => s + (c[p] / norm) * (k === 0 ? 1.1 : 1), 0) / Math.sqrt(3);
      const stay = cost[i], move = cost[bestPrev] - 0.28;
      bk[i] = stay >= move ? i : bestPrev;
      next[i] = Math.max(stay, move) + fit;
    });
    back.push(bk);
    cost = next;
  }
  let state = cost.indexOf(Math.max(...cost));
  const path = Array(beats).fill(0);
  for (let b = beats - 1; b >= 0; b--) { path[b] = state; state = back[b][state]; }
  const chords: AudioFacts['chords'] = [];
  path.forEach((s, b) => {
    if (!chords.length || chords.at(-1)!.name !== labels[s].name) chords.push({ time: offsetSec + (b * 60) / bpm, name: labels[s].name });
  });
  progress(1);
  return { bpm, offset: offsetSec, chords };
}
