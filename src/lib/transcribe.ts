/** Recording in, tab out. Uses Spotify's Basic Pitch model, running in this browser. */
import { analyseAudio } from './analyse.ts';
import { assignFrets, type RawNote } from './music.ts';
import { fftMag } from './pitch.ts';
import { beatsTex, notesToTex } from './tex.ts';
import { guessLevel, newId } from './importers.ts';
import type { Song } from './songs.ts';

export type Mode = 'notes' | 'chords';
export type Step = { label: string; progress: number };

async function toMono(blob: Blob, rate: number): Promise<Float32Array> {
  const probe = new OfflineAudioContext(1, 1, rate);
  let buf: AudioBuffer;
  try { buf = await probe.decodeAudioData(await blob.arrayBuffer()); }
  catch { throw new Error('That file couldn’t be read as audio. MP3, WAV, OGG, FLAC and M4A usually work.'); }
  if (buf.duration < 1.5) throw new Error('That’s under two seconds long. Try a longer clip.');
  if (buf.duration > 1200) throw new Error(`That’s ${Math.round(buf.duration / 60)} minutes long. Add one song at a time, up to 20 minutes.`);
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * rate), rate);
  const s = off.createBufferSource();
  s.buffer = buf; s.connect(off.destination); s.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  if (!pcm.some((v) => Math.abs(v) > 0.002)) throw new Error('There’s no sound in that file.');
  return pcm;
}

async function findNotes(pcm: Float32Array, onProgress: (p: number) => void): Promise<HeardNote[]> {
  const [bp, tf] = await Promise.all([import('@spotify/basic-pitch'), import('@tensorflow/tfjs')]);
  await tf.ready();
  const model = new bp.BasicPitch(`${import.meta.env.BASE_URL}model/model.json`);
  const frames: number[][] = [], onsets: number[][] = [];
  await model.evaluateModel(pcm, (f, o) => { frames.push(...f); onsets.push(...o); }, onProgress);
  // Take in everything that might be a note, then sort out what was really played.
  const maybe = bp.noteFramesToTime(bp.outputToNotesPoly(frames.map((r) => [...r]), onsets.map((r) => [...r]), 0.4, 0.3, 5, false, 1320, 77, false))
    .map((n) => ({ time: n.startTimeSeconds, dur: n.durationSeconds, midi: n.pitchMidi, amp: n.amplitude }));
  const forest: Forest = await (await fetch(`${import.meta.env.BASE_URL}played.json`)).json();
  const facts = await clues(pcm, frames, onsets, maybe);
  return maybe.filter((_, i) => played(facts[i], forest));
}

type HeardNote = { time: number; dur: number; midi: number; amp: number };
type Tree = number | [clue: number, limit: number, below: Tree, above: Tree];
export type Forest = { base: number; trees: Tree[] };

/**
 * Was this note really picked, or is it a string still ringing, or an overtone of another string?
 * A few hundred small yes/no trees vote on it. They learned from 72 made-up pieces (strumming, picked chords,
 * tunes, riffs) played with real guitar samples, clean and noisy.
 */
export function played(facts: number[], forest: Forest): boolean {
  let vote = forest.base;
  for (let t of forest.trees) {
    while (typeof t !== 'number') t = facts[t[0]] <= t[1] ? t[2] : t[3];
    vote += t;
  }
  return vote > -0.2;
}

/** What the trees look at, for each note. The order matters: it's the order they learned in. */
export async function clues(pcm: Float32Array, frames: number[][], onsets: number[][], notes: HeardNote[]): Promise<number[][]> {
  const rate = 22050, n = 2048, size = 4096, log = (v: number) => Math.log(v + 1e-3);
  const top = Math.max(...notes.map((c) => c.amp));
  let memo = new Map<number, Float32Array>();
  const spectrum = (time: number) => {
    const key = Math.round(time * 200), old = memo.get(key);
    if (old) return old;
    const y = new Float32Array(size), from = Math.round((key / 200) * rate) - n;
    for (let i = 0; i < n; i++) y[i] = (pcm[from + i] ?? 0) * (1 - Math.cos((2 * Math.PI * i) / n));
    const mag = fftMag(y);
    memo.set(key, mag);
    return mag;
  };
  const at = (mag: Float32Array, hz: number) => {
    const c = (hz * size) / rate;
    let m = 0;
    for (let i = Math.floor(c - 1); i <= Math.ceil(c + 1); i++) m = Math.max(m, mag[i] ?? 0);
    return Math.sqrt(m);
  };
  const order = notes.map((_, i) => i).sort((a, b) => notes[a].time - notes[b].time);
  const own: { up: number; g: number; odd: number; first: number; on: number; before: number; after: number }[] = [];
  for (const [k, i] of order.entries()) {
    // Lets the page draw, and keeps only the part of the recording being worked on.
    if (k % 100 === 99) { memo = new Map(); await new Promise((r) => setTimeout(r)); }
    const c = notes[i], f = 440 * 2 ** ((c.midi - 69) / 12), a = spectrum(c.time - 0.02), b = spectrum(c.time + 0.1);
    let up = 0, all = 1e-9, odd = 0, allOdd = 1e-9;
    for (let h = 1; h <= 6; h++) {
      const y = at(b, f * h), more = Math.max(0, y - at(a, f * h));
      up += more; all += y;
      if (h % 2) { odd += more; allOdd += y; }
    }
    const fr = Math.round(c.time * 86.13), p = c.midi - 21;
    let on = 0, after = 0;
    for (let j = fr - 3; j <= fr + 3; j++) on = Math.max(on, onsets[j]?.[p] ?? 0);
    for (let j = fr + 2; j <= fr + 12; j++) after += (frames[j]?.[p] ?? 0) / 11;
    own[i] = { up, g: up / all, odd: odd / allOdd, first: Math.max(0, at(b, f) - at(a, f)) / (at(b, f) + 1e-9), on, before: Math.max(frames[fr - 4]?.[p] ?? 0, frames[fr - 6]?.[p] ?? 0), after };
  }
  const out: number[][] = [], last = new Map<number, number>();
  order.forEach((i, k) => {
    const c = notes[i], me = own[i], near: number[] = [];
    for (let j = k - 1; j >= 0 && c.time - notes[order[j]].time < 0.06; j--) near.push(order[j]);
    for (let j = k + 1; j < order.length && notes[order[j]].time - c.time < 0.06; j++) near.push(order[j]);
    const under = near.filter((j) => [12, 19, 24, 28, 31].includes(c.midi - notes[j].midi));
    const over = near.some((j) => [12, 19, 24].includes(notes[j].midi - c.midi));
    const most = (list: number[], f: (j: number) => number) => Math.max(...list.map(f));
    const loudest = most([i, ...near], (j) => own[j].up);
    out[i] = [
      me.on, log(me.g), log(me.odd), log(me.first), me.before, c.amp / top, log(me.up / (loudest + 1e-9)),
      under.length ? most(under, (j) => notes[j].amp) - c.amp : -0.5, under.length ? 1 : 0, over ? 1 : 0,
      Math.min(5, near.length) / 5, Math.min(0.6, c.dur), (c.midi - 55) / 12, me.after, me.after - me.before,
      Math.min(1.5, c.time - (last.get(c.midi) ?? -9)),
      near.length ? me.on - most(near, (j) => own[j].on) : 0, near.length ? c.amp - most(near, (j) => notes[j].amp) : 0,
      !near.length || most(near, (j) => own[j].up) / (1e-9 + me.up) < 1 ? 1 : 0,
    ];
    last.set(c.midi, c.time);
  });
  return out;
}

/** Is each beat split in four, or in three? Whichever these times sit closer to. */
export function splitBeats(times: number[]): 3 | 4 {
  const off = (parts: number) => times.reduce((s, t) => s + Math.abs(t * parts - Math.round(t * parts)) / parts, 0);
  return off(3) < off(4) * 0.6 ? 3 : 4;
}

export type Heard = {
  beats: number[]; meter: number; chords: string[]; cents: number;
  /** Only when every note was written down */
  notes?: { time: number; dur: number; midi: number }[];
};

/** Where a moment in the recording falls, counted in beats. */
export function beatAt(beats: number[], t: number): number {
  let i = beats.findIndex((b) => b > t);
  i = i < 0 ? beats.length - 2 : Math.max(0, Math.min(beats.length - 2, i - 1));
  return i + (t - beats[i]) / (beats[i + 1] - beats[i]);
}

/** Writes what was heard as a tab that keeps time with the recording. */
export function tabOf(h: Heard, title: string): Pick<Song, 'tex' | 'bpm' | 'offset' | 'level' | 'tip' | 'heard'> {
  const { beats, meter } = h, bars = Math.max(1, Math.ceil(beats.length / meter)), end = 2 * beats.at(-1)! - beats.at(-2)!;
  // Each bar gets the speed it was played at.
  const tempos = Array.from({ length: bars }, (_, b) => { const a = b * meter, z = Math.min(beats.length, a + meter); return (60 * (z - a)) / ((beats[z] ?? end) - beats[a]); });
  const bpm = Math.round(tempos[bars >> 1]), o = { title, bpm: tempos[0], beats: meter, tempos }, cents = Math.abs(h.cents);
  const rest = { bpm, offset: beats[0], heard: h, tip: undefined, ...(cents >= 12 ? { tip: `This recording is tuned a little ${h.cents > 0 ? 'higher' : 'lower'} than usual, by ${cents} cents. Your guitar may sound slightly off against it.` } : {}) };
  const strums = beatsTex(h.chords, o);
  if (!h.notes) return { ...rest, level: h.chords.some((c) => /[#BF]/.test(c)) ? 3 : 2, tex: strums };
  const at = h.notes.map((n) => Math.max(0, beatAt(beats, n.time))), parts = splitBeats(at);
  const raw: RawNote[] = h.notes.map((n, i) => ({ start: Math.round(at[i] * parts) / parts, dur: beatAt(beats, n.time + n.dur) - beatAt(beats, n.time), midi: n.midi })), notes = assignFrets(raw);
  const chords = h.chords.map((name, start) => ({ start, name })).filter((c, i) => c.name && c.name !== h.chords[i - 1]);
  // Two parts to pick from: every note, and the chords.
  return { ...rest, level: guessLevel(new Set(notes.map((n) => n.start)).size / (end - beats[0]), Math.max(...notes.map((n) => n.fret))), tex: `${notesToTex(notes, { ...o, chords, track: 'Every note' })}\n${beatsTex(h.chords, { ...o, tempos: undefined, track: 'Chords' }).split('\n').slice(2).join('\n')}` };
}

const listenFor = async (pcm: Float32Array, step: (p: number) => void) => {
  const notes = (await findNotes(pcm, step)).map(({ time, dur, midi }) => ({ time, dur, midi }));
  if (!notes.length) throw new Error('No clear notes came through. A louder recording with just guitar works best.');
  return notes;
};

export async function songFromAudio(blob: Blob, title: string, mode: Mode, step: (s: Step) => void): Promise<Song> {
  step({ label: 'Reading the recording', progress: 0.02 });
  const pcm = await toMono(blob, 22050), share = mode === 'chords' ? 0.93 : 0.25;
  const { bpm: _, ...heard }: Heard & { bpm: number } = await analyseAudio(pcm, 22050, (p) => step({ label: p < 0.5 ? 'Finding the chords' : 'Finding the beat', progress: 0.05 + p * share }));
  if (mode === 'notes') heard.notes = await listenFor(pcm, (p) => step({ label: 'Listening for every note', progress: 0.3 + p * 0.65 }));
  return { id: newId(), title, artist: 'From a recording', kind: 'song', source: 'recording', style: 'Imported', audio: blob, addedAt: Date.now(), ...tabOf(heard, title) };
}

/** Ways the beat can be wrong, and what puts it right. */
export type Fix = 'later' | 'twice' | 'half' | 'bar' | 'meter';
export function refit(beats: number[], meter: number, fix: Fix): { beats: number[]; meter: number } {
  const mid = beats.slice(1).map((t, i) => (t + beats[i]) / 2);
  if (fix === 'later') return { beats: mid, meter };
  if (fix === 'twice') return { beats: beats.flatMap((t, i) => (i < mid.length ? [t, mid[i]] : [t])), meter };
  if (fix === 'half') return { beats: beats.filter((_, i) => i % 2 === 0), meter };
  if (fix === 'bar') return { beats: beats.slice(1), meter };
  return { beats, meter: meter === 4 ? 3 : 4 };
}
/** Listens to the chords again, on beats that were put right. */
export async function retime(song: Song, fix: Fix): Promise<Song> {
  const h = song.heard!, next = refit(h.beats, h.meter, fix);
  if (next.beats.length < next.meter) throw new Error('There’s too little left to count.');
  const { chords, cents } = await analyseAudio(await toMono(song.audio!, 22050), 22050, undefined, next);
  return { ...song, ...tabOf({ ...next, chords, cents, notes: h.notes }, song.title) };
}
/** One bar gets another chord. */
export function rechord(song: Song, bar: number, name: string): Song {
  const h = song.heard!, chords = h.chords.map((c, i) => (Math.floor(i / h.meter) === bar ? name : c));
  return { ...song, ...tabOf({ ...h, chords }, song.title) };
}
export async function withNotes(song: Song, step: (p: number) => void): Promise<Song> {
  return { ...song, ...tabOf({ ...song.heard!, notes: await listenFor(await toMono(song.audio!, 22050), step) }, song.title) };
}
