/** Songs you added, kept in the browser's database. */
import { useSyncExternalStore } from 'react';
import { DRILLS, LESSON_SONGS, SONGBOOK, type Song } from './songs.ts';
import { mergeProgress } from './merge.ts';
import { getProgress, setProgress, upgrade, type Edit, type Progress } from './store.ts';

let mine: Song[] = [];
const subs = new Set<() => void>();
const mineToo = (s: Song): Song => { const e = getProgress().edits[s.id]; return e ? { ...s, title: e.title || s.title, artist: e.artist || s.artist, tip: e.note || s.tip } : s; };
const changed = () => { all = [...mine, ...SONGBOOK].map(mineToo); subs.forEach((s) => s()); };
let all: Song[] = [...SONGBOOK].map(mineToo);
export function editSong(id: string, e: Edit) { setProgress((p) => ({ edits: { ...p.edits, [id]: { ...p.edits[id], ...e } } })); changed(); }

const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('guitar-player', 3);
  r.onupgradeneeded = () => { for (const s of ['songs', 'pics', 'takes', 'clips']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>, store = 'songs') => {
  const d = await db();
  return new Promise<T>((ok, no) => {
    const t = d.transaction(store, mode), r = f(t.objectStore(store));
    t.oncomplete = () => { d.close(); ok(r.result); };
    t.onerror = t.onabort = () => { d.close(); no(t.error); };
  });
};

export async function loadLibrary() {
  try { mine = (await run<Song[]>('readonly', (s) => s.getAll())).sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0)); changed(); }
  catch { /* private window: songs last until the tab closes */ }
}
export async function saveSong(song: Song) {
  mine = [song, ...mine.filter((s) => s.id !== song.id)];
  changed();
  await run('readwrite', (s) => s.put(song));
}
export async function removeSong(id: string) {
  mine = mine.filter((s) => s.id !== id);
  changed();
  await run('readwrite', (s) => s.delete(id));
}
export const mySongs = () => mine;
export const findSong = (id: string) => all.find((s) => s.id === id) ?? DRILLS.find((s) => s.id === id) ?? LESSON_SONGS.find((s) => s.id === id);
export const useSongs = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => all);

// ------------------------------------------------------------- your pictures

type Pic = { id: string; blob: Blob };
const urls = new Map<string, Promise<string>>();
/** Shrinks a photo to a sensible size and keeps it in this browser. Returns its id. */
export async function savePic(f: Blob): Promise<string> {
  let b: ImageBitmap;
  try { b = await createImageBitmap(f); } catch { throw new Error('That picture couldn’t be opened. JPG, PNG and WebP work.'); }
  const k = Math.min(1, 1920 / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) });
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('That picture couldn’t be saved.'))), 'image/webp', 0.88));
  const id = `pic-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  urls.set(id, Promise.resolve(URL.createObjectURL(blob)));
  await run('readwrite', (s) => s.put({ id, blob }), 'pics').catch(() => {});
  return id;
}
/** Lifts a drawing off a plain background: everything reachable from the edges in the edge's own color goes clear, then the empty margin is trimmed. */
export function cutOut(px: Uint8ClampedArray, w: number, h: number, reach = 34): { x: number; y: number; w: number; h: number } {
  const n = w * h, edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  // The commonest color round the edge, in coarse steps.
  const tally = new Map<number, number[]>();
  for (const i of edge) { const k = (px[i * 4] >> 4 << 8) | (px[i * 4 + 1] >> 4 << 4) | (px[i * 4 + 2] >> 4); (tally.get(k) ?? tally.set(k, []).get(k)!).push(i); }
  const best = [...tally.values()].sort((a, b) => b.length - a.length)[0], bg = [0, 1, 2].map((c) => best.reduce((s, i) => s + px[i * 4 + c], 0) / best.length);
  const off = (i: number) => Math.max(Math.abs(px[i * 4] - bg[0]), Math.abs(px[i * 4 + 1] - bg[1]), Math.abs(px[i * 4 + 2] - bg[2]));
  if (!edge.some((i) => px[i * 4 + 3] < 40)) { // already see-through pictures only need trimming
    const seen = new Uint8Array(n), todo = edge.filter((i) => off(i) <= reach);
    todo.forEach((i) => { seen[i] = 1; });
    while (todo.length) {
      const i = todo.pop()!, x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && off(j) <= reach) { seen[j] = 1; todo.push(j); }
    }
    for (let i = 0; i < n; i++) if (seen[i]) px[i * 4 + 3] = 0;
    // Soften the rim, so a pale fringe doesn't show on a dark stage.
    for (let i = 0; i < n; i++) if (!seen[i]) { const x = i % w; if ((x && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || seen[i - w] || seen[i + w]) px[i * 4 + 3] = Math.min(px[i * 4 + 3], Math.min(255, off(i) * 3)); }
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 40) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** Makes a character out of a picture. */
export async function savePerson(f: Blob, cut: boolean): Promise<string> {
  const b = await createImageBitmap(f).catch(() => { throw new Error('That picture couldn’t be opened. JPG, PNG and WebP work.'); });
  const k = Math.min(1, 720 / Math.max(b.width, b.height)), w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k)), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(b, 0, 0, w, h);
  if (!cut) return savePic(await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!), 'image/webp', 0.92)));
  const d = g.getImageData(0, 0, w, h), r = cutOut(d.data, w, h), out = Object.assign(document.createElement('canvas'), { width: r.w, height: r.h });
  out.getContext('2d')!.putImageData(d, -r.x, -r.y);
  return savePic(await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!), 'image/webp', 0.92)));
}
/** An address the page can show, or nothing if the picture is gone. */
export function picURL(id: string): Promise<string> {
  if (!id) return Promise.resolve('');
  let u = urls.get(id);
  if (!u) { u = run<Pic | undefined>('readonly', (s) => s.get(id), 'pics').then((p) => (p ? URL.createObjectURL(p.blob) : '')).catch(() => ''); urls.set(id, u); }
  return u;
}
const usedPics = (p: Progress) => new Set([p.look, ...p.looks.map((l) => l.look)].flatMap((l) => [l.guitar.pic, l.you.pic, l.theme.pic, l.stage.pic]).concat(Object.values(p.edits).map((e) => e.cover ?? ''), p.crew.flatMap((c) => [c.pic, c.raw])).filter(Boolean));

// ------------------------------------------------------------- backup file, to move between computers

const b64 = async (b: Blob | ArrayBuffer) => {
  const u = new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b);
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
};
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function exportBackup(progress: Progress): Promise<Blob> {
  const keep = usedPics(progress), all = (await run<Pic[]>('readonly', (s) => s.getAll(), 'pics').catch(() => [])).filter((p) => keep.has(p.id));
  const pics = await Promise.all(all.map(async (p) => ({ id: p.id, type: p.blob.type, data: await b64(p.blob) })));
  const songs = await Promise.all(mine.map(async (s) => ({ ...s, file: s.file && (await b64(s.file)), audio: s.audio && { type: s.audio.type, data: await b64(s.audio) } })));
  return new Blob([JSON.stringify({ app: 'guitar-player', progress: { ...progress, savedAt: Date.now() }, songs, pics })], { type: 'application/json' });
}
/** Can the timing of this song still be put right? */
const heardOk = (h: Song['heard']) => !!h && (h.meter === 3 || h.meter === 4) && Array.isArray(h.beats) && h.beats.length > 1 && h.beats.every((b, i) => Number.isFinite(b) && (!i || b > h.beats[i - 1])) && Array.isArray(h.chords) && h.chords.length === h.beats.length && h.chords.every((c) => typeof c === 'string')
  && Number.isFinite(h.cents) && (h.notes === undefined || (Array.isArray(h.notes) && h.notes.length > 0 && h.notes.every((n) => [n?.time, n?.dur, n?.midi].every(Number.isFinite))));
type Backup = { progress: Progress; songs: any[]; pics: any[] };
export async function readBackup(text: string): Promise<Backup> {
  let d: any;
  try { d = JSON.parse(text); } catch { d = null; }
  if (d?.app !== 'guitar-player' || !Array.isArray(d.songs) || d.progress?.v !== 1) throw new Error('That isn’t a Guitar Player backup file.');
  // Backups from before computers had names: the same file gets the same name, so loading it twice adds nothing.
  if (!d.progress.device) { let h = 7; for (let i = 0; i < text.length; i += 1 + (text.length >> 16)) h = (h * 31 + text.charCodeAt(i)) >>> 0; d.progress.device = `file${h.toString(36)}`; }
  return { progress: upgrade(d.progress), songs: d.songs, pics: Array.isArray(d.pics) ? d.pics : [] };
}
export type Arrived = { songs: number; minutes: number };
/** Adds what another computer has to what's here. Nothing here is lost, and doing it twice changes nothing. */
export async function takeIn(d: Backup): Promise<Arrived> {
  const was = getProgress(), p = mergeProgress(was, d.progress), gone = (id: string, since = 0) => p.marks[`song:${id}`]?.on === false && p.marks[`song:${id}`].at > since;
  let songs = 0;
  for (const s of d.songs) {
    if (typeof s?.id !== 'string' || gone(s.id, s.addedAt) || mine.some((x) => x.id === s.id)) continue;
    // A recording is rebuilt from its bytes. Anything else in the file's place is left out, and so is a song that can't be read.
    const text = (x: unknown, d = '') => (typeof x === 'string' ? x : d), n = (x: unknown, d: number) => (Number.isFinite(x) ? (x as number) : d);
    let song: Song;
    try { song = { ...s, kind: 'song', title: text(s.title, 'Untitled'), artist: text(s.artist), style: text(s.style, 'Imported'), bpm: Math.max(20, Math.min(400, n(s.bpm, 90))), level: Math.max(1, Math.min(5, Math.round(n(s.level, 3)))), file: typeof s.file === 'string' ? bytes(s.file).buffer : undefined, audio: s.audio?.data ? new Blob([bytes(s.audio.data)], { type: String(s.audio.type) }) : undefined, heard: s.audio?.data && heardOk(s.heard) ? s.heard : undefined }; } catch { continue; }
    if (typeof song.tex !== 'string' && !song.file) continue;
    // Out of space: the song still works until the tab closes, and the rest still arrives.
    await saveSong(song).catch(() => {});
    songs++;
  }
  for (const s of [...mine]) if (gone(s.id, s.addedAt)) await removeSong(s.id);
  for (const x of d.pics) if (/^pic-\w+$/.test(x?.id) && /^image\/(webp|png|jpeg)$/.test(x.type)) try { const blob = new Blob([bytes(x.data)], { type: x.type }); urls.delete(x.id); await run('readwrite', (s) => s.put({ id: x.id, blob }), 'pics'); } catch { /* one picture less */ }
  setProgress(p);
  changed();
  return { songs, minutes: Math.round((p.stats.seconds - was.stats.seconds) / 60) };
}
export const arrivedText = (a: Arrived) => { const got = [a.songs && `${a.songs} ${a.songs === 1 ? 'song' : 'songs'}`, a.minutes > 0 && `${a.minutes} ${a.minutes === 1 ? 'minute' : 'minutes'} of practice`].filter(Boolean); return got.length ? `Added ${got.join(' and ')}.` : 'Everything already matched.'; };
