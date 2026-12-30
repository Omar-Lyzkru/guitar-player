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
  // Strict first: a ringing string otherwise turns into notes nobody played. Easier if that leaves almost nothing.
  const pick = (sure: number) => bp.noteFramesToTime(bp.outputToNotesPoly(frames.map((r) => [...r]), onsets.map((r) => [...r]), sure, 0.3, 7, false, 1320, 77, false))
    .map((n) => ({ time: n.startTimeSeconds, dur: n.durationSeconds, midi: n.pitchMidi, amp: n.amplitude }))
    .filter((n) => growth(pcm, 22050, n.time, n.midi) > 0.05);
  const notes = pick(0.7);
  return notes.length / (pcm.length / 22050) > 0.7 ? notes : pick(0.5);
}

/** 0..1: how much of this note's sound is new at this moment. A string that is only still ringing gives about 0. */
export function growth(pcm: Float32Array, rate: number, time: number, midi: number): number {
  const n = 2048, size = 4096, f0 = 440 * 2 ** ((midi - 69) / 12);
  const heard = (end: number) => {
    const y = new Float32Array(size), from = Math.round(end * rate) - n;
    for (let i = 0; i < n; i++) y[i] = (pcm[from + i] ?? 0) * (1 - Math.cos((2 * Math.PI * i) / n));
    const mag = fftMag(y);
    return [1, 2, 3, 4, 5, 6].map((h) => { const c = (f0 * h * size) / rate; let m = 0; for (let i = Math.floor(c - 1); i <= Math.ceil(c + 1); i++) m = Math.max(m, mag[i] ?? 0); return Math.sqrt(m); });
  };
  const before = heard(time - 0.02), after = heard(time + 0.1);
  let up = 0, all = 1e-9;
  after.forEach((v, i) => { up += Math.max(0, v - before[i]); all += v; });
  return up / all;
}

type HeardNote = { time: number; dur: number; midi: number; amp: number };
/** One string also rings an octave (and more) above itself. Quieter notes sitting exactly there, starting together, aren't played. */
export function dropOvertones(notes: HeardNote[]): HeardNote[] {
  const peak = Math.max(...notes.map((n) => n.amp));
  const together = (n: HeardNote) => notes.filter((m) => m !== n && m.time <= n.time + 0.06 && m.time + m.dur > n.time + 0.02);
  return notes.filter((n) => {
    if (n.amp <= peak * 0.3) return false;
    const others = together(n);
    // A lone note with a faint twin above it is nearly always one string, so be stricter there.
    const limit = others.length <= 1 ? 1.1 : 0.8;
    return !others.some((m) => [12, 19, 24, 28, 31].includes(n.midi - m.midi) && n.amp < m.amp * limit);
  });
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
  const raw: RawNote[] = dropOvertones(heard)
    .filter((n) => n.time >= offset - spb / 4)
    .map((n) => ({ start: Math.max(0, Math.round(((n.time - offset) / spb) * 4) / 4), dur: n.dur / spb, midi: n.midi }));
  const notes = assignFrets(raw);
  if (!notes.length) throw new Error('No clear notes came through. A louder recording with just guitar works best.');
  const secs = pcm.length / 22050;
  return {
    ...base, level: guessLevel(new Set(notes.map((n) => n.start)).size / secs, Math.max(...notes.map((n) => n.fret))),
    tex: notesToTex(notes, { title, bpm, chords: marks }),
  };
}
