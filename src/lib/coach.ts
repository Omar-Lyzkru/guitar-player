/** Puts mistakes into words, keeps the practice log, and plans the daily ten minutes. */
import type { Group, Judge, Slip } from './judge.ts';
import { moveChord } from './easy.ts';
import { noteName, TUNING, type FretNote } from './music.ts';
import { ASKS, EARS } from './ear.ts';
import type { Song } from './songs.ts';
import { FLUENT, PATTERNS } from './strum.ts';
import { getProgress, setProgress, today, type Entry, type Progress } from './store.ts';

// ------------------------------------------------------------- what went wrong

const stringName = (s: number, tuning: number[]) => (s === 1 ? 'thin ' : s === tuning.length ? 'thick ' : '') + noteName(tuning[s - 1]);
const fretName = (f: number) => (f ? `fret ${f}` : 'open');
const a = (n: string) => `${/^[AEF]/.test(n) ? 'an' : 'a'} ${n}`;

/** One mistake in one short sentence. Empty when there is nothing useful to say. shift: frets a capo moves everything up. */
export function say(s: Slip, g: Group, tuning = TUNING, shift = 0): string {
  if (s.kind === 'silent') return 'Didn’t hear that one.';
  if (s.kind === 'early') return g.notes.length > 1 ? 'Right chord, too early.' : 'Right note, too early.';
  if (s.kind === 'late') return g.notes.length > 1 ? 'Right chord, too late.' : 'Right note, too late.';
  if (s.kind === 'chord') {
    const name = g.chord ?? '', it = name ? ` It’s ${name}.` : '';
    // Chords are called by their shape, so with a capo the one that was heard has to be too.
    if (s.like) return `That sounded like ${moveChord(s.like, -shift)}.${it}`;
    return s.dead.length ? quietText(s.dead, name, tuning) : '';
  }
  if (s.kind !== 'note') return '';
  const want = g.notes[0], w = `${stringName(want.string, tuning)} string`;
  if (!s.spot) return `That was ${a(noteName(s.midi))}. It’s ${a(noteName(want.midi))}: ${w}, ${fretName(want.fret)}.`;
  if (s.spot.string === want.string) return s.spot.fret === 0 ? `That was the open ${w}. It’s fret ${want.fret}.` : `That was fret ${s.spot.fret}. It’s ${want.fret ? `fret ${want.fret}` : `the open ${w}`}.`;
  return `That was the ${stringName(s.spot.string, tuning)} string. It’s the ${w}${s.spot.fret === want.fret ? '' : `, ${fretName(want.fret)}`}.`;
}
function quietText(dead: number[], chord: string, tuning: number[]) {
  const names = [...dead].sort((x, y) => y - x).map((d) => stringName(d, tuning));
  return `${chord ? `In ${chord}, the` : 'The'} ${names.join(' and ')} string${names.length > 1 ? 's' : ''} didn’t ring.`;
}

export type Fault = { text: string; count: number; bars: number[]; /** Places in the song where it happened */ at: number[]; /** Where it should be, to show on the neck */ want: FretNote[]; got: FretNote | null };
/** The mistakes worth fixing, most frequent first. */
export function faults(j: Pick<Judge, 'slips' | 'quiet' | 'bends'>, groups: Group[], tuning = TUNING, shift = 0, most = 4): Fault[] {
  const by = new Map<string, Fault>();
  const add = (text: string, g: Group, got: FretNote | null) => {
    if (!text) return;
    const f = by.get(text) ?? { text, count: 0, bars: [], at: [], want: g.notes.map(({ string, fret }) => ({ string, fret })), got };
    f.count++; f.at.push(g.i);
    if (!f.bars.includes(g.bar)) f.bars.push(g.bar);
    by.set(text, f);
  };
  for (const s of j.slips) if (s) add(say(s, groups[s.i], tuning, shift), groups[s.i], s.kind === 'note' ? s.spot : null);
  for (const b of j.bends) if (b.got < b.want - 0.35) add(`Bend stopped short. Push until it sounds like ${noteName(groups[b.i].notes[0].midi + b.want)}.`, groups[b.i], null);
  // A string that is quiet once is luck. Half the time, it's a finger.
  const chords = new Map<string, { n: number; dead: Map<number, Group[]> }>();
  for (const q of j.quiet) {
    const g = groups[q.i], key = g.notes.map((n) => `${n.string}.${n.fret}`).join(' '), c = chords.get(key) ?? { n: 0, dead: new Map() };
    c.n++;
    for (const d of q.dead) c.dead.set(d, [...(c.dead.get(d) ?? []), g]);
    chords.set(key, c);
  }
  for (const c of chords.values()) for (const [d, gs] of c.dead) if (gs.length >= 3 && gs.length >= c.n / 2) {
    const name = groups.slice(0, gs[0].i + 1).findLast((g) => g.chord)?.chord ?? '';
    for (const g of gs) add(quietText([d], name, tuning), g, null);
  }
  return [...by.values()].sort((x, y) => y.count - x.count).slice(0, most);
}
export const barList = (bars: number[]) => { const b = [...bars].sort((x, y) => x - y).map((x) => x + 1); return b.length === 1 ? `Bar ${b[0]}` : b.length <= 5 ? `Bars ${b.slice(0, -1).join(', ')} and ${b.at(-1)}` : `Bars ${b.slice(0, 4).join(', ')} and ${b.length - 4} more`; };

// ------------------------------------------------------------- the log

const KEEP = 3000;
/** Adds a line to the practice log. */
export function log(e: DistributiveOmit<Entry, 'at'>, at = Date.now()) {
  setProgress((p) => ({ log: [...p.log, { ...e, at } as Entry].slice(-KEEP) }));
}
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

const day = (at: number) => today(new Date(at));
/** Minutes a week for the last few weeks, oldest first. Weeks start on Monday. */
export function weeks(p: Pick<Progress, 'days'>, n = 8, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: n }, (_, k) => {
    const from = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7 * (n - 1 - k));
    const secs = Array.from({ length: 7 }, (_, d) => p.days[today(new Date(from.getFullYear(), from.getMonth(), from.getDate() + d))] ?? 0);
    return { from, minutes: secs.reduce((x, y) => x + y, 0) / 60, days: secs.filter((x) => x >= 60).length };
  });
}
export type Run = Extract<Entry, { k: 'song' }>;
export const runsOf = (p: Pick<Progress, 'log'>, id?: string) => p.log.filter((e): e is Run & { acc: number } => e.k === 'song' && e.acc !== null && (!id || e.id === id));
/** An easier version is its own piece of work, so it gets its own line. */
export const pieceOf = (r: { id: string; way?: number }) => `${r.id}${r.way && r.way < 3 ? `~${r.way}` : ''}`;

// ------------------------------------------------------------- today's ten minutes

export type Part = { kind: 'warm' | 'weak' | 'song' | 'strum' | 'ear'; /** Empty for strumming and ear training */ song: string; /** Which strumming pattern or ear set */ tool?: string; bars?: [number, number]; minutes: number; why: string };
const WARM = ['d-spider', 'd-chords-easy', 'd-c-major', 'd-hammer', 'd-chords-gcd', 'd-am-pent'];

/** Bars that went badly and haven't been fixed since, most recent song first. */
export function weakSpots(p: Pick<Progress, 'log'>, has: (id: string) => boolean): { id: string; bars: [number, number]; at: number; score: number }[] {
  const out: ReturnType<typeof weakSpots> = [], seen = new Set<string>();
  for (let i = p.log.length - 1; i >= 0; i--) {
    const e = p.log[i];
    if (e.k !== 'song' || e.acc === null || seen.has(e.id)) continue;
    seen.add(e.id);
    if (!e.weak || !has(e.id)) continue;
    const [x, y, score] = e.weak;
    if (!p.log.slice(i + 1).some((f) => f.k === 'bars' && f.id === e.id && (f.way ?? 3) >= (e.way ?? 3) && f.from <= x && f.to >= y && f.acc >= 0.9 && f.speed >= 0.95)) out.push({ id: e.id, bars: [x, y], at: e.at, score });
  }
  return out;
}

/** Strumming or ear training, whichever is further behind, and the piece of it to work on. Null until its first lesson. */
export function skillToday(p: Pick<Progress, 'log' | 'path'>, all: boolean): Pick<Part, 'kind' | 'tool' | 'why'> | null {
  const last = (k: 'strum' | 'ear', id?: string) => p.log.findLast((e) => e.k === k && (!id || e.id === id))?.at ?? 0;
  const strums = PATTERNS.map((x) => { const b = p.log.reduce((m, e) => (e.k === 'strum' && e.id === x.id ? Math.max(m, e.bpm) : m), 0); return { id: x.id, done: b / FLUENT, why: b ? `Clean at ${b} beats a minute so far.` : 'New pattern. Start slow.' }; });
  const ears = EARS.map((x) => { const b = p.log.reduce((m, e) => (e.k === 'ear' && e.id === x.id ? Math.max(m, e.good / e.tries) : m), -1); return { id: x.id, done: Math.max(0, b) / 0.8, why: b >= 0 ? `Your best is ${Math.round(b * ASKS)} of ${ASKS} on the first try.` : 'New sounds. Hum each one before you look for it.' }; });
  const sides = [{ kind: 'strum' as const, on: all || !!p.path['strum-downs'], list: strums }, { kind: 'ear' as const, on: all || !!p.path['ear-strings'], list: ears }].filter((x) => x.on)
    .map((x) => ({ ...x, level: x.list.reduce((s, y) => s + Math.min(1, y.done), 0) / x.list.length })).sort((a, b) => a.level - b.level || last(a.kind) - last(b.kind));
  if (!sides.length) return null;
  // The one further behind, but not a third day in a row.
  const days = [...new Set(p.log.filter((e) => e.k === 'strum' || e.k === 'ear').map((e) => day(e.at)))].slice(-2);
  const again = days.length === 2 && days.every((d) => p.log.every((e) => day(e.at) !== d || (e.k !== 'strum' && e.k !== 'ear') || e.k === sides[0].kind));
  const { kind, list } = sides[again && sides[1] ? 1 : 0], open = list.filter((x) => x.done < 1);
  // The first two that aren't solid yet take turns, so one hard step never blocks the way.
  const it = (open.length ? open.slice(0, 2) : list).sort((a, b) => last(kind, a.id) - last(kind, b.id))[0];
  return { kind, tool: it.id, why: it.why };
}

export function planToday(p: Progress, find: (id: string) => Song | undefined, book: Song[], now = Date.now()): Part[] {
  const date = day(now), n = Math.floor(new Date(`${date}T12:00`).getTime() / 864e5), has = (id: string) => !!find(id);
  // Someone in their first week warms up on easy things.
  const fresh = book.filter((s) => (p.best[s.id]?.stars ?? 0) >= 2).length < 3 && !p.path['em-am'];
  const warm = fresh ? ['d-open-strings', 'd-spider'] : WARM, first = warm[n % warm.length];
  // Yesterday's trouble first, then older trouble.
  const weak = weakSpots(p, has).sort((x, y) => (day(x.at) === date ? 1 : 0) - (day(y.at) === date ? 1 : 0) || y.at - x.at)[0];
  const lastPlayed = (id: string) => p.log.findLast((e) => e.k === 'song' && e.id === id)?.at ?? 0;
  const rested = (ids: string[]) => ids.filter((id) => id !== weak?.id && find(id)?.kind === 'song').sort((x, y) => lastPlayed(x) - lastPlayed(y))[0];
  const liked = rested(p.favs), known = rested(Object.keys(p.plays)), easy = [...book].filter((s) => s.id !== weak?.id).sort((x, y) => x.level - y.level || (p.plays[x.id] ?? 0) - (p.plays[y.id] ?? 0))[0].id;
  const skill = skillToday(p, !fresh), warmUp: Part = { kind: 'warm', song: first, minutes: weak || skill ? 2 : 4, why: 'Goes round slowly and speeds up as you get cleaner.' };
  // With a tricky part to fix there's room for one of the two, so they swap every day.
  const parts: Part[] = !skill ? [warmUp] : !weak ? [warmUp, { ...skill, song: '', minutes: 3 }] : n % 2 ? [{ ...skill, song: '', minutes: 2 }] : [warmUp];
  if (weak) parts.push({ kind: 'weak', song: weak.id, bars: weak.bars, minutes: 3, why: `${Math.round(weak.score * 100)}% right last time. Slow first, then faster.` });
  parts.push({ kind: 'song', song: liked ?? known ?? easy, minutes: weak || skill ? 5 : 6, why: liked ? 'One of your favorites. Play it through.' : known ? 'You’ve played this one. Play it through.' : 'A good first song. Play it through.' });
  return parts;
}
/** Today's plan: made once, so it doesn't change halfway through. */
export function todaysPlan(find: (id: string) => Song | undefined, book: Song[]): NonNullable<Progress['plan']> {
  const p = getProgress();
  if (p.plan?.date === today() && p.plan.parts.every((x) => x.tool || find(x.song))) return p.plan;
  const plan = { date: today(), parts: planToday(p, find, book), done: 0 };
  setProgress({ plan });
  return plan;
}
