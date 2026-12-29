/** Songs you added, kept in the browser's database. */
import { useSyncExternalStore } from 'react';
import { DRILLS, SONGBOOK, type Song } from './songs.ts';

let mine: Song[] = [];
const subs = new Set<() => void>();
const changed = () => { all = [...mine, ...SONGBOOK]; subs.forEach((s) => s()); };
let all: Song[] = [...SONGBOOK];

const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('guitar-player', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const d = await db();
  return new Promise<T>((ok, no) => {
    const t = d.transaction('songs', mode), r = f(t.objectStore('songs'));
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
export const findSong = (id: string) => all.find((s) => s.id === id) ?? DRILLS.find((s) => s.id === id);
export const useSongs = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => all);

// ------------------------------------------------------------- backup file, to move between computers

const b64 = async (b: Blob | ArrayBuffer) => {
  const u = new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b);
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
};
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function exportBackup(progress: unknown): Promise<Blob> {
  const songs = await Promise.all(mine.map(async (s) => ({ ...s, file: s.file && (await b64(s.file)), audio: s.audio && { type: s.audio.type, data: await b64(s.audio) } })));
  return new Blob([JSON.stringify({ app: 'guitar-player', progress, songs })], { type: 'application/json' });
}
export async function importBackup(file: File): Promise<unknown> {
  let d: any;
  try { d = JSON.parse(await file.text()); } catch { d = null; }
  if (d?.app !== 'guitar-player' || !Array.isArray(d.songs) || d.progress?.v !== 1) throw new Error('That isn’t a Guitar Player backup file.');
  for (const s of d.songs) {
    if (typeof s?.id !== 'string') continue;
    await saveSong({ ...s, file: s.file ? bytes(s.file).buffer : undefined, audio: s.audio ? new Blob([bytes(s.audio.data)], { type: s.audio.type }) : undefined });
  }
  return d.progress;
}
