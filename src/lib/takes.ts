/** Recordings of you playing, and short clips of notes the app got wrong. Both stay in this browser. */
import { useSyncExternalStore } from 'react';
import type { Way } from './easy.ts';
import { run } from './library.ts';

export type Take = {
  id: string; at: number; song: string; title: string; way: Way; speed: number;
  seconds: number; acc: number | null;
  /** Pairs of seconds into the recording and seconds into the song, so two takes can be lined up */
  sync: [number, number][];
  blob: Blob;
};
/** A few seconds of sound the app judged wrong, with what it wanted and what it thought it heard. */
export type Clip = { id: string; at: number; song: string; way: Way; said: string; want: { string: number; fret: number; midi: number }[]; heard: number | null; /** Seconds into the clip where the note was due */ due: number; delay: number; rate: number; data: Int16Array };

const MOST_CLIPS = 30;
let takes: Take[] = [], clips: Clip[] = [], state = { takes, clips };
const subs = new Set<() => void>();
const changed = () => { state = { takes, clips }; subs.forEach((s) => s()); };
const newId = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

export async function loadTakes() {
  try {
    takes = (await run<Take[]>('readonly', (s) => s.getAll(), 'takes')).sort((a, b) => a.at - b.at);
    clips = (await run<Clip[]>('readonly', (s) => s.getAll(), 'clips')).sort((a, b) => a.at - b.at);
    changed();
  } catch { /* private window: nothing kept */ }
}
export const useTakes = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => state);
export const allTakes = () => takes;

export async function saveTake(t: Omit<Take, 'id'>): Promise<Take> {
  const take = { ...t, id: newId() };
  await run('readwrite', (s) => s.put(take), 'takes');
  takes = [...takes, take];
  changed();
  return take;
}
export async function removeTake(id: string) { await run('readwrite', (s) => s.delete(id), 'takes'); takes = takes.filter((t) => t.id !== id); changed(); }

export async function saveClip(c: Omit<Clip, 'id' | 'data'> & { data: Float32Array }): Promise<void> {
  const clip: Clip = { ...c, id: newId(), data: Int16Array.from(c.data, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767)) };
  await run('readwrite', (s) => s.put(clip), 'clips');
  clips = [...clips, clip];
  // Enough to learn from. The oldest make room.
  for (const old of clips.slice(0, -MOST_CLIPS)) await run('readwrite', (s) => s.delete(old.id), 'clips');
  clips = clips.slice(-MOST_CLIPS);
  changed();
}
export async function clearClips() { await run('readwrite', (s) => s.clear(), 'clips'); clips = []; changed(); }

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
/** Every clip in one file, to send to whoever looks after the listening. No names or settings go in it besides what's needed to replay the sound. */
export const clipsFile = () => new Blob([JSON.stringify({ app: 'guitar-player', kind: 'clips', clips: clips.map(({ data, id: _, ...c }) => ({ ...c, data: b64(new Uint8Array(data.buffer, data.byteOffset, data.byteLength)) })) })], { type: 'application/json' });

// ------------------------------------------------------------- lining takes up

/** Where in the song a recording is, a number of seconds in. */
export function songAt(t: Pick<Take, 'sync' | 'speed'>, sec: number): number {
  const i = Math.max(0, t.sync.findLastIndex(([s]) => s <= sec)), [s, x] = t.sync[i] ?? [0, 0], after = t.sync[i + 1];
  return after && after[0] > s ? x + ((sec - s) / (after[0] - s)) * (after[1] - x) : x + (sec - s) * t.speed;
}
/** The other way round. */
export function secAt(t: Pick<Take, 'sync' | 'speed'>, song: number): number {
  const i = Math.max(0, t.sync.findLastIndex(([, x]) => x <= song)), [s, x] = t.sync[i] ?? [0, 0], after = t.sync[i + 1];
  return Math.max(0, after && after[1] > x ? s + ((song - x) / (after[1] - x)) * (after[0] - s) : s + (song - x) / (t.speed || 1));
}
export const sizeOf = (ts: Take[]) => ts.reduce((n, t) => n + t.blob.size, 0);
export const fileName = (t: Take) => `${t.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'take'}-${new Date(t.at).toISOString().slice(0, 10)}.${/ogg/.test(t.blob.type) ? 'ogg' : /mp4/.test(t.blob.type) ? 'm4a' : 'webm'}`;
