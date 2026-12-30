/**
 * Puts the progress of two computers together.
 * Each computer keeps its own count of everything that adds up, and remembers the latest count it has seen from the
 * others. Totals are the sum of those, so joining twice, or in any order, never counts anything double.
 */
import { DEFAULT } from './look.ts';
import { today, yesterday, type Entry, type Progress, type Tally } from './store.ts';

const COUNTS = ['hits', 'seconds', 'songs', 'changes', 'found', 'imports', 'loops'] as const;
const sum = (list: Record<string, number>[]) => { const o: Record<string, number> = {}; for (const r of list) for (const [k, v] of Object.entries(r)) o[k] = (o[k] ?? 0) + v; return o; };
const less = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Math.max(0, v - (b[k] ?? 0))] as const).filter(([, v]) => v > 0));

/** What this computer itself added to the totals. */
export function ownTally(p: Progress, at = Date.now()): Tally {
  const others = Object.values(p.others), of = (k: 'xp' | 'picks') => others.reduce((s, o) => s + o[k], 0);
  return {
    at, xp: p.xp - of('xp'), picks: p.picks - of('picks'),
    stats: less(Object.fromEntries(COUNTS.map((k) => [k, p.stats[k]])), sum(others.map((o) => o.stats))),
    plays: less(p.plays, sum(others.map((o) => o.plays))), days: less(p.days, sum(others.map((o) => o.days))),
  };
}
const uniq = <T,>(list: T[], key: (x: T) => string) => { const seen = new Set<string>(); return list.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); };
const later = <T extends { at: number }>(a: T | undefined, b: T | undefined) => (!a ? b! : !b ? a : b.at > a.at ? b : a);
const entry = (e: Entry) => `${e.at}${e.k}${'id' in e ? e.id : ''}`;

/** Days in a row up to the last day played, from the days themselves. */
export function streakOf(days: Record<string, number>, last: string): number {
  let n = 0;
  for (const d = new Date(`${last}T12:00`); last && days[today(d)]; d.setDate(d.getDate() - 1)) n++;
  return n;
}

/** mine: this computer. theirs: the other one's progress, as it saved it. */
export function mergeProgress(mine: Progress, theirs: Progress): Progress {
  const others: Record<string, Tally> = {};
  for (const [id, t] of [...Object.entries(mine.others), ...Object.entries(theirs.others), [theirs.device, ownTally(theirs, theirs.savedAt)] as const]) if (id !== mine.device) others[id] = later(others[id], t);
  const all = [ownTally(mine), ...Object.values(others)], add = (k: 'xp' | 'picks') => all.reduce((s, o) => s + o[k], 0);
  const stats = { ...mine.stats, ...sum(all.map((o) => o.stats)), combo: Math.max(mine.stats.combo, theirs.stats.combo) };
  const plays = sum(all.map((o) => o.plays)), days = sum(all.map((o) => o.days));

  // Things you can add and take away: the latest choice wins, and without one, having it wins.
  const marks: Progress['marks'] = { ...mine.marks };
  for (const [k, m] of Object.entries(theirs.marks)) marks[k] = later(marks[k], m);
  const kept = (k: string) => marks[k]?.on !== false;

  const best = { ...mine.best };
  for (const [id, b] of Object.entries(theirs.best)) {
    const a = best[id], worth = (x: typeof b) => x.acc * Math.min(1, x.speed);
    best[id] = a ? { ...(worth(b) > worth(a) ? b : a), stars: Math.max(a.stars, b.stars) } : b;
  }
  const ways = { ...mine.ways };
  for (const [id, w] of Object.entries(theirs.ways)) ways[id] = later(ways[id], w);
  const path = { ...mine.path };
  for (const [id, s] of Object.entries(theirs.path)) { const a = path[id]; if (!a || (a.skipped && !s.skipped) || (!!a.skipped === !!s.skipped && s.at < a.at)) path[id] = s; }
  const last = [mine.streak.last, theirs.streak.last].sort()[1], near = [mine.streak, theirs.streak].filter((s) => s.last === last), count = Math.max(streakOf(days, last), ...near.map((s) => s.count));
  const untouched = JSON.stringify(mine.look) === JSON.stringify(DEFAULT);
  const has = (p: Progress, f: string) => p.figures.includes(f), figures = [...new Set([...mine.figures, ...theirs.figures])];
  // Quests count from this morning's totals, so what the other computer adds isn't today's work here.
  const base = { ...mine.quests.base };
  for (const k of Object.keys(base)) { const s = k === 'time' ? 'seconds' : k; if (s in stats) base[k] += (stats as Record<string, number>)[s] - ((mine.stats as Record<string, number>)[s] ?? 0); }
  return {
    ...mine, xp: add('xp'), picks: Math.max(0, add('picks')), others, stats, plays, days, marks, best, ways, path,
    today: { date: today(), seconds: days[today()] ?? 0 },
    log: uniq([...mine.log, ...theirs.log].sort((a, b) => a.at - b.at), entry).slice(-3000),
    streak: { last, count: last === today() || last === yesterday() ? count : Math.max(...near.map((s) => s.count)), best: Math.max(mine.streak.best, theirs.streak.best, count) },
    daily: mine.daily.claimed >= theirs.daily.claimed ? { ...mine.daily, day: Math.max(mine.daily.day, theirs.daily.claimed === mine.daily.claimed ? theirs.daily.day : 0) } : theirs.daily,
    favs: [...new Set([...mine.favs, ...theirs.favs])].filter((id) => kept(`fav:${id}`)),
    recent: [...new Set([...mine.recent, ...theirs.recent])].slice(0, 12),
    figures, unseen: figures.filter((f) => [mine, theirs].every((p) => !has(p, f) || p.unseen.includes(f))),
    crew: uniq([...mine.crew, ...theirs.crew], (c) => c.id).filter((c) => kept(`mate:${c.id}`)),
    active: untouched && mine.active === 'you' ? theirs.active : mine.active, lineup: mine.lineup.length ? mine.lineup : theirs.lineup,
    look: untouched ? theirs.look : mine.look, looks: uniq([...mine.looks, ...theirs.looks], (l) => l.name),
    edits: Object.fromEntries([...new Set([...Object.keys(theirs.edits), ...Object.keys(mine.edits)])].map((id) => [id, { ...theirs.edits[id], ...mine.edits[id] }])),
    quests: { ...mine.quests, base }, plan: theirs.plan?.date === today() && theirs.plan.done > (mine.plan?.date === today() ? mine.plan.done : 0) ? theirs.plan : mine.plan,
  };
}
