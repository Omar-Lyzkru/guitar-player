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
/** Nothing when the browser blocks storage. Even asking throws then. */
const disk = (() => { try { return localStorage; } catch { return null; } })();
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

const obj = (x: any): any => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const newDevice = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
const tally = (t: any): Tally => ({ at: num(t?.at), xp: num(t?.xp), picks: num(t?.picks), stats: nums(t?.stats), plays: nums(t?.plays), days: nums(t?.days) });

// A save can come from an old version, another computer or a damaged file, so everything in it is checked before use.
const num = (x: any, d = 0) => (Number.isFinite(x) ? (x as number) : d);
const words = (x: any): string[] => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);
const each = (x: any, good: (v: any, k: string) => boolean): Record<string, any> => Object.fromEntries(Object.entries(obj(x)).filter(([k, v]) => good(v, k)));
const nums = (x: any): Record<string, number> => each(x, Number.isFinite);
/** Keeps what has the right type and takes the rest from `d`. */
const fill = <T extends object>(d: T, x: any): T => ({ ...d, ...each(x, (v, k) => (typeof (d as any)[k] === 'number' ? Number.isFinite(v) : typeof v === typeof (d as any)[k])) });
const NEEDS: Record<string, [string, ...string[]]> = { song: ['id', 'speed'], bars: ['id', 'from', 'to', 'acc', 'speed'], changes: ['set', 'n'], move: ['id', 'good', 'tries'], strum: ['id', 'good', 'tries', 'bpm'], ear: ['id', 'good', 'tries'] };
const line = (e: any): boolean => {
  if (!Number.isFinite(e?.at) || typeof e.k !== 'string') return false;
  const [name, ...rest] = NEEDS[e.k] ?? [];
  return !name || (typeof e[name] === 'string' && rest.every((k) => Number.isFinite(e[k])) && (e.k !== 'song' || ((e.acc === null || Number.isFinite(e.acc)) && (e.weak === undefined || (Array.isArray(e.weak) && e.weak.length === 3 && e.weak.every(Number.isFinite))))));
};
const PARTS = ['warm', 'weak', 'song', 'strum', 'ear'];
const plan = (x: any): Progress['plan'] => (typeof x?.date === 'string' && Number.isInteger(x.done) && x.done >= 0 && Array.isArray(x.parts) && x.parts.length > 0
  && x.parts.every((y: any) => PARTS.includes(y?.kind) && typeof y.song === 'string' && y.minutes > 0 && typeof y.why === 'string' && (y.tool === undefined || typeof y.tool === 'string') && (y.bars === undefined || (Array.isArray(y.bars) && y.bars.length === 2 && y.bars.every(Number.isInteger)))) ? x : null);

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
    ...FRESH, ...p, plain: true, stats: fill(FRESH.stats, p.stats), settings: fill(FRESH.settings, p.settings), look, path: each(p.path, (x) => typeof x?.at === 'string'),
    xp: num(p.xp), picks: num(p.picks), active: typeof p.active === 'string' ? p.active : FRESH.active, favs: words(p.favs), recent: words(p.recent), unseen: words(p.unseen),
    streak: fill(FRESH.streak, p.streak), daily: fill(FRESH.daily, p.daily), plays: nums(p.plays), best: each(p.best, (b) => [b?.acc, b?.stars, b?.speed].every(Number.isFinite)),
    quests: { date: typeof p.quests?.date === 'string' ? p.quests.date : '', done: words(p.quests?.done), base: nums(p.quests?.base) },
    today: fill(FRESH.today, p.today), edits: Object.fromEntries(Object.entries(obj(p.edits)).map(([id, e]) => [id, each(e, (v) => typeof v === 'string')])),
    looks: (Array.isArray(p.looks) ? p.looks : []).map((x: any) => ({ name: String(x?.name ?? 'Look').slice(0, 30), look: cleanLook(x?.look) })),
    crew: (Array.isArray(p.crew) ? p.crew : []).filter((c: any) => typeof c?.id === 'string' && typeof c.pic === 'string').map((c: any) => ({ id: c.id, name: String(c.name ?? '').slice(0, 24), pic: c.pic, raw: String(c.raw ?? c.pic), cut: !!c.cut, flip: !!c.flip, size: Math.max(60, Math.min(130, +c.size || 100)) })), lineup: words(p.lineup),
    figures: [...new Set(['patch', ...words(p.figures)])],
    days: p.days ? each(p.days, (v, k) => Number.isFinite(v) && /^\d{4}-\d\d-\d\d$/.test(k)) : p.today?.date ? nums({ [p.today.date]: p.today.seconds }) : {}, log: Array.isArray(p.log) ? p.log.filter(line) : [],
    ways: Object.fromEntries(Object.entries(obj(p.ways)).filter(([, w]: [string, any]) => [1, 2, 3].includes(w?.way)).map(([id, w]: [string, any]) => [id, { way: w.way, capo: !!w.capo, at: +w.at || 0 }])),
    plan: plan(p.plan), marks: each(p.marks, (m) => Number.isFinite(m?.at) && typeof m.on === 'boolean'),
    device: typeof p.device === 'string' && p.device ? p.device : newDevice(), savedAt: num(p.savedAt), others: Object.fromEntries(Object.entries(obj(p.others)).map(([k, t]) => [k, tally(t)])),
  };
}

const read = (): Progress => {
  let raw: string | null = null;
  try {
    raw = disk?.getItem(KEY) ?? null;
    const p = JSON.parse(raw ?? 'null');
    if (p?.v === 1) return upgrade(p);
  } catch { /* unreadable: start fresh */ }
  // Starting fresh writes over the old save, so an unreadable one is put aside first.
  try { if (raw) disk?.setItem(`${KEY}-unreadable`, raw); } catch { /* no room */ }
  return { ...structuredClone(FRESH), device: newDevice() };
};

let state: Progress = disk ? read() : structuredClone(FRESH);
let warned = false;
const subs = new Set<() => void>();
// The app open in a second tab: take over what it saves, so the two never write over each other.
if (disk && typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try { const p = JSON.parse(e.newValue); if (p?.v === 1) { state = upgrade(p); subs.forEach((s) => s()); } } catch { /* keep what's here */ }
});
export const getProgress = () => state;
export function setProgress(change: Partial<Progress> | ((p: Progress) => Partial<Progress>)) {
  state = { ...state, ...(typeof change === 'function' ? change(state) : change) };
  // Storage full or blocked: say so once, and keep playing.
  try { disk!.setItem(KEY, JSON.stringify(state)); } catch { if (!warned && typeof dispatchEvent === 'function') { warned = true; dispatchEvent(new Event('not-saving')); } }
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
