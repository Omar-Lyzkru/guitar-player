/** Recording in, tab out. Uses Spotify's Basic Pitch model, running in this browser. */
import { analyseAudio, fftMag } from './pitch.ts';
import { assignFrets, chordShape, type RawNote } from './music.ts';
import { notesToTex, strumTex } from './tex.ts';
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
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * rate), rate);
  const s = off.createBufferSource();
  s.buffer = buf; s.connect(off.destination); s.start();
  return (await off.startRendering()).getChannelData(0);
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
  const forest: Forest = await (await fetch(`${import.meta.env.BASE_URL}model/played.json`)).json();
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

export async function songFromAudio(blob: Blob, title: string, mode: Mode, step: (s: Step) => void): Promise<Song> {
  step({ label: 'Reading the recording', progress: 0.02 });
  const pcm = await toMono(blob, 22050);
  const facts = await analyseAudio(pcm, 22050, (p) => step({ label: 'Finding the beat and chords', progress: 0.05 + p * (mode === 'chords' ? 0.9 : 0.25) }));
  const bpm = facts.bpm;
  const spb = 60 / bpm;
  const offset = facts.offset;
  const base = { id: newId(), title, artist: 'From a recording', kind: 'song' as const, source: 'recording' as const, style: 'Imported', bpm, audio: blob, offset, addedAt: Date.now() };
  const marks = facts.chords.map((c) => ({ start: Math.round((c.time - offset) / spb), name: c.name }));

  if (mode === 'chords') {
    const bars = Math.max(1, Math.ceil((pcm.length / 22050 - offset) / (spb * 4)));
    const perBar = Array.from({ length: bars }, (_, b) => {
      // The chord that fills most of the bar.
      const count = new Map<string, number>();
      for (let q = 0; q < 4; q++) {
        const c = marks.filter((m) => m.start <= b * 4 + q).at(-1)?.name ?? marks[0]?.name;
        if (c) count.set(c, (count.get(c) ?? 0) + (q === 0 ? 1.5 : 1));
      }
      return [...count].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'E';
    });
    if (!perBar.some((c) => chordShape(c))) throw new Error('No chords came through in that recording.');
    return { ...base, level: perBar.some((c) => /[#BF]/.test(c)) ? 3 : 2, tex: strumTex(perBar, { title, bpm }, 'down') };
  }

  const heard = await findNotes(pcm, (p) => step({ label: 'Listening for every note', progress: 0.3 + p * 0.65 }));
  if (!heard.length) throw new Error('No clear notes came through. A louder recording with just guitar works best.');
  step({ label: 'Working out where to put your fingers', progress: 0.97 });
  // Notes played before the first beat that was found: start counting some beats sooner.
  const sooner = Math.max(0, Math.ceil((offset - Math.min(...heard.map((n) => n.time))) / spb - 0.15));
  const from = offset - sooner * spb;
  const beats = heard.map((n) => Math.max(0, (n.time - from) / spb)), parts = splitBeats(beats);
  const raw: RawNote[] = heard.map((n, i) => ({ start: Math.round(beats[i] * parts) / parts, dur: n.dur / spb, midi: n.midi }));
  const notes = assignFrets(raw);
  if (!notes.length) throw new Error('No clear notes came through. A louder recording with just guitar works best.');
  const secs = pcm.length / 22050;
  return {
    ...base, offset: from, level: guessLevel(new Set(notes.map((n) => n.start)).size / secs, Math.max(...notes.map((n) => n.fret))),
    tex: notesToTex(notes, { title, bpm, chords: marks.map((m) => ({ ...m, start: m.start + sooner })) }),
  };
}
