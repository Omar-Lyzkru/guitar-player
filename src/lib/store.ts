/** Progress and settings. Saved in this browser after every change. */
import { useSyncExternalStore } from 'react';
import type { Way } from './easy.ts';
import { cleanLook, DEFAULT, type Look, type Sec } from './look.ts';

export type Best = { acc: number; stars: number; speed: number };
export type Settings = { micDevice: string; micLatency: number; headphones: boolean };
/** Your own name, picture and notes for a song. */
export type Mate = { id: string; name: string; pic: string; raw: string; cut: boolean; flip?: boolean; size?: number };
export type Edit = { title?: string; artist?: string; note?: string; /** A photo of yours, by id */ cover?: string; /** An album picture found online */ art?: string };
/** What one computer added to the totals. See merge.ts. */
export type Tally = { at: number; xp: number; picks: number; stats: Record<string, number>; plays: Record<string, number>; days: Record<string, number> };
/** One line of the practice log. `at` is Date.now(). */
export type Entry = { at: number } & (
  /** weak: first bar, last bar, share of right notes in them. way: missing for the song as written */
  | { k: 'song'; id: string; acc: number | null; speed: number; weak?: [number, number, number]; way?: Way }
  | { k: 'bars'; id: string; from: number; to: number; acc: number; speed: number; way?: Way }
  | { k: 'changes'; set: string; n: number; mic: boolean }
  | { k: 'move'; id: string; good: number; tries: number }
  /** bpm: the fastest round that was clean, or 0 */
  | { k: 'strum'; id: string; good: number; tries: number; bpm: number }
  | { k: 'ear'; id: string; good: number; tries: number }
);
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
  /** Seconds played on every day */
  days: Record<string, number>;
  log: Entry[];
  /** Which version of a song you're on, and whether you use the capo it suggests */
  ways: Record<string, { way: Way; capo: boolean; at: number }>;
  /** The ten-minute practice: what's in it and how many parts are finished */
  plan: { date: string; parts: { kind: 'warm' | 'weak' | 'song' | 'strum' | 'ear'; song: string; tool?: string; bars?: [number, number]; minutes: number; why: string }[]; done: number } | null;
  /** A name for this browser, made up once, and what the others have added */
  device: string; savedAt: number; others: Record<string, Tally>;
  /** When something was last added or taken away, so a joined computer doesn't bring it back */
  marks: Record<string, { at: number; on: boolean }>;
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
  days: {}, log: [], ways: {}, plan: null, device: '', savedAt: 0, others: {}, marks: {},
};

const obj = (x: any) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const newDevice = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
const tally = (t: any): Tally => ({ at: +t?.at || 0, xp: +t?.xp || 0, picks: +t?.picks || 0, stats: obj(t?.stats), plays: obj(t?.plays), days: obj(t?.days) });

/** Fills in anything an older save doesn't have. */
export function upgrade(p: any): Progress {
  const old = p.look ? {} : { notes: { lefty: p.settings?.leftHanded }, sound: { ui: p.settings?.uiSound } };
  const look = cleanLook(p.look ?? old);
  // The first look came with a grainy background and heavy outlines. Anyone still on it gets the plain one, once.
  if (!p.plain && look.theme.texture === 'tolex' && look.theme.bg === DEFAULT.theme.bg && look.theme.line === 3) look.theme = { ...look.theme, texture: 'none', line: 2 };
  // The ten-minute practice came later too.
  if (!p.days) look.home = { ...look.home, order: /\bten\b/.test(look.home.order) ? look.home.order : /\bgig\b/.test(look.home.order) ? look.home.order.replace('gig', 'gig,ten') : `ten,${look.home.order}` };
  const order = look.home.order as string;
  // Lessons came later: put their card on a home screen saved before that.
  if (!p.path && !order.split(',').includes('lesson')) look.home = { ...look.home, order: order.includes('gig') ? order.replace('gig', 'gig,lesson') : `lesson,${order}` };
  return {
    ...FRESH, ...p, plain: true, stats: { ...FRESH.stats, ...p.stats }, settings: { ...FRESH.settings, ...p.settings }, look, path: p.path && typeof p.path === 'object' ? p.path : {},
    looks: (Array.isArray(p.looks) ? p.looks : []).map((x: any) => ({ name: String(x?.name ?? 'Look').slice(0, 30), look: cleanLook(x?.look) })),
    crew: (Array.isArray(p.crew) ? p.crew : []).filter((c: any) => typeof c?.id === 'string' && typeof c.pic === 'string').map((c: any) => ({ id: c.id, name: String(c.name ?? '').slice(0, 24), pic: c.pic, raw: String(c.raw ?? c.pic), cut: !!c.cut, flip: !!c.flip, size: Math.max(60, Math.min(130, +c.size || 100)) })), lineup: Array.isArray(p.lineup) ? p.lineup.filter((x: any) => typeof x === 'string') : [],
    figures: [...new Set(['patch', ...(p.figures ?? [])])] as string[],
    days: p.days ? obj(p.days) : p.today?.date ? { [p.today.date]: p.today.seconds } : {}, log: Array.isArray(p.log) ? p.log.filter((e: any) => typeof e?.at === 'number' && typeof e.k === 'string') : [],
    ways: Object.fromEntries(Object.entries(obj(p.ways)).filter(([, w]: [string, any]) => [1, 2, 3].includes(w?.way)).map(([id, w]: [string, any]) => [id, { way: w.way, capo: !!w.capo, at: +w.at || 0 }])),
    plan: Array.isArray(p.plan?.parts) ? p.plan : null, marks: obj(p.marks),
    device: typeof p.device === 'string' && p.device ? p.device : newDevice(), savedAt: +p.savedAt || 0, others: Object.fromEntries(Object.entries(obj(p.others)).map(([k, t]) => [k, tally(t)])),
  };
}

const read = (): Progress => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return p?.v === 1 ? upgrade(p) : { ...structuredClone(FRESH), device: newDevice() };
  } catch { return { ...structuredClone(FRESH), device: newDevice() }; }
};

let state: Progress = typeof localStorage === 'undefined' ? structuredClone(FRESH) : read();
const subs = new Set<() => void>();
export const getProgress = () => state;
export function setProgress(change: Partial<Progress> | ((p: Progress) => Partial<Progress>)) {
  state = { ...state, ...(typeof change === 'function' ? change(state) : change) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: keep playing */ }
  subs.forEach((s) => s());
}
/** Remember that something was added or taken away just now. */
export const mark = (key: string, on: boolean) => ({ marks: { ...state.marks, [key]: { at: Date.now(), on } } });
export const toggleFav = (id: string) => setProgress((p) => { const on = !p.favs.includes(id); return { favs: on ? [id, ...p.favs] : p.favs.filter((x) => x !== id), ...mark(`fav:${id}`, on) }; });
export const setSettings = (s: Partial<Settings>) => setProgress((p) => ({ settings: { ...p.settings, ...s } }));
export const setLook = (look: Look) => setProgress({ look });
export const setPart = <S extends Sec>(s: S, k: string, v: unknown) => setProgress((p) => ({ look: { ...p.look, [s]: { ...p.look[s], [k]: v } } }));
export const useProgress = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, getProgress);

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };

export const useLook = () => useProgress().look;
