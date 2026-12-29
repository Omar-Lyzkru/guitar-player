/** Progress and settings. Saved in this browser after every change. */
import { useSyncExternalStore } from 'react';

export type Best = { acc: number; stars: number; speed: number };
export type Settings = {
  micDevice: string; micLatency: number; leftHanded: boolean; uiSound: boolean; headphones: boolean;
};
export type Progress = {
  v: 1; xp: number; picks: number;
  streak: { last: string; count: number; best: number };
  daily: { claimed: string; day: number };
  plays: Record<string, number>;
  best: Record<string, Best>;
  favs: string[]; recent: string[];
  figures: string[]; active: string; unseen: string[];
  stats: { hits: number; seconds: number; songs: number; combo: number; changes: number; found: number; imports: number; loops: number };
  quests: { date: string; done: string[]; base: Record<string, number> };
  settings: Settings;
};

const KEY = 'guitar-player';
export const FRESH: Progress = {
  v: 1, xp: 0, picks: 0,
  streak: { last: '', count: 0, best: 0 },
  daily: { claimed: '', day: 0 },
  plays: {}, best: {}, favs: [], recent: [],
  figures: ['patch'], active: 'patch', unseen: [],
  stats: { hits: 0, seconds: 0, songs: 0, combo: 0, changes: 0, found: 0, imports: 0, loops: 0 },
  quests: { date: '', done: [], base: {} },
  settings: { micDevice: '', micLatency: 60, leftHanded: false, uiSound: true, headphones: false },
};

const read = (): Progress => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return p?.v === 1 ? { ...FRESH, ...p, stats: { ...FRESH.stats, ...p.stats }, settings: { ...FRESH.settings, ...p.settings } } : structuredClone(FRESH);
  } catch { return structuredClone(FRESH); }
};

let state: Progress = typeof localStorage === 'undefined' ? structuredClone(FRESH) : read();
const subs = new Set<() => void>();
export const getProgress = () => state;
export function setProgress(change: Partial<Progress> | ((p: Progress) => Partial<Progress>)) {
  state = { ...state, ...(typeof change === 'function' ? change(state) : change) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: keep playing */ }
  subs.forEach((s) => s());
}
export const setSettings = (s: Partial<Settings>) => setProgress((p) => ({ settings: { ...p.settings, ...s } }));
export const useProgress = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, getProgress);

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };
