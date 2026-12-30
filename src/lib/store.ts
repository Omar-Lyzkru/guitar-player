/** Progress and settings. Saved in this browser after every change. */
import { useSyncExternalStore } from 'react';
import { cleanLook, DEFAULT, type Look, type Sec } from './look.ts';

export type Best = { acc: number; stars: number; speed: number };
export type Settings = { micDevice: string; micLatency: number; headphones: boolean };
/** Your own name, picture and notes for a song. */
export type Mate = { id: string; name: string; pic: string; raw: string; cut: boolean; flip?: boolean; size?: number };
export type Edit = { title?: string; artist?: string; note?: string; /** A photo of yours, by id */ cover?: string; /** An album picture found online */ art?: string };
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
  /** Characters you added from your own pictures. `raw` keeps the background. */
  crew: Mate[];
  /** Who stands behind the front figure, if you've chosen. */
  lineup: string[];
  plain: boolean; look: Look; looks: { name: string; look: Look }[];
  edits: Record<string, Edit>;
  /** Lesson steps finished or skipped */
  path: Record<string, { at: string; skipped?: boolean }>;
  /** Seconds played on one day */
  today: { date: string; seconds: number };
};

const KEY = 'guitar-player';
export const FRESH: Progress = {
  v: 1, xp: 0, picks: 0,
  streak: { last: '', count: 0, best: 0 },
  daily: { claimed: '', day: 0 },
  plays: {}, best: {}, favs: [], recent: [],
  figures: ['patch'], active: 'you', unseen: [],
  stats: { hits: 0, seconds: 0, songs: 0, combo: 0, changes: 0, found: 0, imports: 0, loops: 0 },
  quests: { date: '', done: [], base: {} },
  settings: { micDevice: '', micLatency: 60, headphones: false },
  plain: true, crew: [], lineup: [], look: DEFAULT, looks: [], edits: {}, path: {}, today: { date: '', seconds: 0 },
};

/** Fills in anything an older save doesn't have. */
export function upgrade(p: any): Progress {
  const old = p.look ? {} : { notes: { lefty: p.settings?.leftHanded }, sound: { ui: p.settings?.uiSound } };
  const look = cleanLook(p.look ?? old);
  // The first look came with a grainy background and heavy outlines. Anyone still on it gets the plain one, once.
  if (!p.plain && look.theme.texture === 'tolex' && look.theme.bg === DEFAULT.theme.bg && look.theme.line === 3) look.theme = { ...look.theme, texture: 'none', line: 2 };
  const order = look.home.order as string;
  // Lessons came later: put their card on a home screen saved before that.
  if (!p.path && !order.split(',').includes('lesson')) look.home = { ...look.home, order: order.includes('gig') ? order.replace('gig', 'gig,lesson') : `lesson,${order}` };
  return {
    ...FRESH, ...p, plain: true, stats: { ...FRESH.stats, ...p.stats }, settings: { ...FRESH.settings, ...p.settings }, look, path: p.path && typeof p.path === 'object' ? p.path : {},
    looks: (Array.isArray(p.looks) ? p.looks : []).map((x: any) => ({ name: String(x?.name ?? 'Look').slice(0, 30), look: cleanLook(x?.look) })),
    crew: (Array.isArray(p.crew) ? p.crew : []).filter((c: any) => typeof c?.id === 'string' && typeof c.pic === 'string').map((c: any) => ({ id: c.id, name: String(c.name ?? '').slice(0, 24), pic: c.pic, raw: String(c.raw ?? c.pic), cut: !!c.cut, flip: !!c.flip, size: Math.max(60, Math.min(130, +c.size || 100)) })), lineup: Array.isArray(p.lineup) ? p.lineup.filter((x: any) => typeof x === 'string') : [],
    figures: [...new Set(['patch', ...(p.figures ?? [])])] as string[],
  };
}

const read = (): Progress => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return p?.v === 1 ? upgrade(p) : structuredClone(FRESH);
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
export const setLook = (look: Look) => setProgress({ look });
export const setPart = <S extends Sec>(s: S, k: string, v: unknown) => setProgress((p) => ({ look: { ...p.look, [s]: { ...p.look[s], [k]: v } } }));
export const useProgress = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, getProgress);

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };

export const useLook = () => useProgress().look;
