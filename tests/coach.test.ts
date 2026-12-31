import { beforeEach, describe, expect, it } from 'vitest';
import { barList, faults, log, planToday, say, skillToday, todaysPlan, weakSpots, weeks } from '../src/lib/coach';
import { DAILY_PICKS, finishDaily, finishSong, bump } from '../src/lib/game';
import type { Group, Slip } from '../src/lib/judge';
import { findSong } from '../src/lib/library';
import { mergeProgress } from '../src/lib/merge';
import { EARS } from '../src/lib/ear';
import { PATTERNS } from '../src/lib/strum';
import { SONGBOOK } from '../src/lib/songs';
import { FRESH, getProgress, mark, setProgress, today, toggleFav, upgrade, type Entry, type Progress } from '../src/lib/store';

const fresh = (device = 'pc') => ({ ...structuredClone(FRESH), device });
beforeEach(() => setProgress(fresh()));
const g = (string: number, fret: number, midi: number, bar = 0, i = 0): Group => ({ i, t: i, dur: 1, tick: 0, bar, notes: [{ string, fret, midi, finger: 0 }] });
const chord = (name: string, i = 0): Group => ({ i, t: i, dur: 1, tick: 0, bar: i, chord: name, notes: [[5, 3, 48], [4, 2, 52], [3, 0, 55], [2, 1, 60], [1, 0, 64]].map(([string, fret, midi]) => ({ string, fret, midi, finger: 0 })) });

describe('mistakes in words', () => {
  const note = (midi: number, spot: any): Slip => ({ i: 0, kind: 'note', midi, spot });
  it('names the fret, the string or the note', () => {
    expect(say(note(58, { string: 3, fret: 3 }), g(3, 2, 57))).toBe('That was fret 3. It’s fret 2.');
    expect(say(note(55, { string: 3, fret: 0 }), g(3, 2, 57))).toBe('That was the open G string. It’s fret 2.');
    expect(say(note(47, { string: 5, fret: 2 }), g(4, 2, 52))).toBe('That was the A string. It’s the D string.');
    expect(say(note(60, null), g(6, 0, 40))).toBe('That was a C. It’s an E: thick E string, open.');
    expect(say({ i: 0, kind: 'late' }, g(1, 0, 64))).toContain('too late');
    expect(say({ i: 0, kind: 'unsure' }, g(1, 0, 64))).toBe('');
  });
  it('says what was wrong with a chord', () => {
    expect(say({ i: 0, kind: 'chord', dead: [2], like: '' }, chord('C'))).toBe('In C, the B string didn’t ring.');
    expect(say({ i: 0, kind: 'chord', dead: [], like: 'Am' }, chord('C'))).toBe('That sounded like Am. It’s C.');
  });
  it('adds up the same mistake, and ignores a string that was quiet once', () => {
    const G = [g(3, 2, 57, 0, 0), g(3, 2, 57, 1, 1), g(3, 2, 57, 1, 2), g(1, 0, 64, 3, 3)];
    const f = faults({ slips: [note(58, { string: 3, fret: 3 }), { ...note(58, { string: 3, fret: 3 }), i: 1 } as Slip, { ...note(58, { string: 3, fret: 3 }), i: 2 } as Slip, { i: 3, kind: 'silent' }], quiet: [], bends: [] }, G);
    expect(f.map((x) => [x.count, x.bars])).toEqual([[3, [0, 1]], [1, [3]]]);
    const C = [0, 1, 2, 3].map((i) => chord('C', i));
    expect(faults({ slips: [], quiet: [{ i: 0, dead: [2] }, { i: 1, dead: [] }, { i: 2, dead: [] }, { i: 3, dead: [] }], bends: [] }, C)).toEqual([]);
    expect(faults({ slips: [], quiet: [0, 1, 2, 3].map((i) => ({ i, dead: i ? [2] : [] })), bends: [] }, C)[0]).toMatchObject({ text: 'In C, the B string didn’t ring.', count: 3 });
    expect(barList([4])).toBe('Bar 5'); expect(barList([3, 1])).toBe('Bars 2 and 4'); expect(barList([0, 1, 2, 3, 4, 5])).toBe('Bars 1, 2, 3, 4 and 2 more');
  });
});

describe('the ten minutes', () => {
  const DAY = 864e5, now = new Date(2026, 5, 17, 12).getTime();
  const run = (id: string, at: number, weak?: [number, number, number]) => ({ k: 'song' as const, id, at, acc: 0.7, speed: 1, ...(weak ? { weak } : {}) });
  it('is ten minutes whatever has been played, and uses yesterday’s trouble', () => {
    const p = fresh();
    const first = planToday(p, findSong, SONGBOOK, now);
    expect(first.map((x) => x.kind)).toEqual(['warm', 'song']);
    expect(first.reduce((s, x) => s + x.minutes, 0)).toBe(10);
    p.log = [run('canon', now - 5 * DAY, [3, 4, 0.2]), run('minuet-in-g', now - DAY, [6, 7, 0.4]), run('twinkle', now - 1000, [0, 1, 0.5])];
    p.plays = { canon: 1, 'minuet-in-g': 1, twinkle: 1 }; p.favs = ['romance'];
    const plan = planToday(p, findSong, SONGBOOK, now);
    expect(plan[1]).toMatchObject({ kind: 'weak', song: 'minuet-in-g', bars: [6, 7] });
    expect(plan[2].song).toBe('romance');
    expect(plan.reduce((s, x) => s + x.minutes, 0)).toBe(10);
  });
  it('drops bars once they’re played well at full speed', () => {
    const log = [run('canon', now - DAY, [3, 4, 0.2])], fix = (speed: number, acc: number) => ({ k: 'bars' as const, id: 'canon', at: now, from: 3, to: 4, acc, speed });
    expect(weakSpots({ log }, () => true)).toHaveLength(1);
    expect(weakSpots({ log: [...log, fix(0.6, 1)] }, () => true)).toHaveLength(1);
    expect(weakSpots({ log: [...log, fix(1, 0.95)] }, () => true)).toHaveLength(0);
    expect(weakSpots({ log }, () => false)).toHaveLength(0);
  });
  it('brings in strumming and ear training once they’ve been taught, and still fits ten minutes', () => {
    const sum = (x: { minutes: number }[]) => x.reduce((s, y) => s + y.minutes, 0), at = { at: '2026-06-01' };
    const p = fresh();
    expect(skillToday(p, false)).toBeNull();
    p.path = { 'ear-strings': at };
    expect(planToday(p, findSong, SONGBOOK, now)).toMatchObject([{ kind: 'warm' }, { kind: 'ear', tool: 'open' }, { kind: 'song' }]);
    // Knowing chords ends the first-week plan.
    const q = fresh(); q.path = { 'em-am': at };
    expect(planToday(q, findSong, SONGBOOK, now).map((x) => x.kind)).toEqual(['warm', 'strum', 'song']);
    // A tricky part leaves room for one of them, turn and turn about.
    q.log = [run('canon', now - 5 * DAY, [3, 4, 0.2])];
    const two = [now, now + DAY].map((t) => planToday(q, findSong, SONGBOOK, t));
    expect(two.map((x) => x[0].kind).sort()).toEqual(['strum', 'warm']);
    for (const x of [planToday(p, findSong, SONGBOOK, now), ...two]) { expect(x).toHaveLength(3); expect(sum(x)).toBe(10); }
  });
  it('picks the skill that’s behind, without getting stuck on it', () => {
    const strum = (id: string, bpm: number, at: number) => ({ k: 'strum' as const, id, good: 16, tries: 16, bpm, at }), ear = (id: string, good: number, at: number) => ({ k: 'ear' as const, id, good, tries: 10, at });
    const pick = (log: Entry[]) => skillToday({ path: {}, log }, true)!;
    expect(pick([strum('downs', 90, now - DAY)])).toMatchObject({ kind: 'ear', tool: 'open' });
    expect(pick([ear('open', 9, now - DAY)])).toMatchObject({ kind: 'strum', tool: 'downs' });
    // Solid ones are left alone, and the next two take turns.
    expect(pick([ear('open', 9, now - 2 * DAY), ear('thin', 9, now - 2 * DAY), strum('downs', 90, now - DAY), strum('one-up', 40, now - DAY)])).toMatchObject({ kind: 'strum', tool: 'pairs' });
    // Ears far behind, but two days of them in a row is enough.
    const far = [...PATTERNS.map((x) => strum(x.id, 100, now - 9 * DAY)), ear('open', 2, now - 2 * DAY)];
    expect(pick(far).kind).toBe('ear');
    expect(pick([...far, ear('open', 2, now - DAY)]).kind).toBe('strum');
    // Everything solid: still something to do.
    const all = [...PATTERNS.map((x, i) => strum(x.id, 100, now - i)), ...EARS.map((x, i) => ear(x.id, 10, now - i))].sort((a, b) => a.at - b.at);
    expect(pick(all).tool).toBeTruthy();
  });
  it('keeps a plan that has a strumming part in it', () => {
    setProgress({ path: { 'em-am': { at: '2026-06-01' } } });
    const plan = todaysPlan(findSong, SONGBOOK);
    expect(plan.parts.some((x) => x.tool)).toBe(true);
    expect(todaysPlan(findSong, SONGBOOK)).toBe(plan);
  });
  it('stays the same all day and pays once, only if you played', () => {
    const plan = todaysPlan(findSong, SONGBOOK);
    expect(todaysPlan(findSong, SONGBOOK)).toEqual(plan);
    expect(finishDaily(9)!.picks).toBe(0);
    setProgress({ plan: { ...plan, done: 0 } }); bump({ seconds: 300 });
    expect(finishDaily(1)!.picks).toBe(0);
    const before = getProgress().picks;
    expect(finishDaily(9)!.picks).toBe(DAILY_PICKS);
    expect(finishDaily(9)).toBeNull();
    expect(getProgress().picks).toBe(before + DAILY_PICKS);
  });
  it('counts minutes by week, Monday to Sunday', () => {
    const w = weeks({ days: { '2026-06-14': 600, '2026-06-15': 300, '2026-06-17': 900 } }, 2, new Date(now));
    expect(w.map((x) => [x.minutes, x.days])).toEqual([[10, 1], [20, 2]]);
  });
});

describe('two computers', () => {
  const play = (songId: string, acc: number) => { bump({ seconds: 60, hits: 10 }); finishSong({ songId, acc, hits: 10, combo: 5, speed: 1, seconds: 60 }); log({ k: 'song', id: songId, acc, speed: 1 }, Date.now() + Math.random()); };
  const on = (p: Progress, f: () => void) => { setProgress(p); f(); return { ...getProgress(), savedAt: Date.now() }; };
  it('adds up, and never twice', () => {
    const pc = on(fresh('pc'), () => { play('twinkle', 0.9); play('twinkle', 1); }), lap = on(fresh('laptop'), () => play('canon', 0.8));
    const a = mergeProgress(pc, lap), b = mergeProgress(lap, pc);
    for (const p of [a, b, mergeProgress(a, lap), mergeProgress(a, b), mergeProgress(mergeProgress(a, b), lap)]) {
      expect(p.stats).toMatchObject({ seconds: 180, hits: 30, songs: 3 });
      expect(p.xp).toBe(pc.xp + lap.xp); expect(p.picks).toBe(pc.picks + lap.picks);
      expect(p.plays).toEqual({ twinkle: 2, canon: 1 }); expect(p.days[today()]).toBe(180); expect(p.log).toHaveLength(3);
      expect(Object.keys(p.best).sort()).toEqual(['canon', 'twinkle']);
    }
    expect(a.device).toBe('pc'); expect(b.device).toBe('laptop');
    // More on both sides, then again.
    const a2 = on(a, () => play('romance', 0.5)), b2 = on(b, () => play('canon', 0.95)), c = mergeProgress(a2, b2), d = mergeProgress(b2, c);
    for (const p of [c, d]) { expect(p.stats).toMatchObject({ seconds: 300, songs: 5 }); expect(p.plays).toEqual({ twinkle: 2, canon: 2, romance: 1 }); expect(p.best.canon.acc).toBe(0.95); }
  });
  it('a third computer hears about the first through the second', () => {
    const a = on(fresh('a'), () => play('twinkle', 1)), b = mergeProgress({ ...on(fresh('b'), () => play('canon', 1)) }, a), c = mergeProgress(fresh('c'), b);
    expect(c.stats.songs).toBe(2);
    expect(mergeProgress(c, a).stats.songs).toBe(2);
  });
  it('spending picks on one doesn’t bring them back from the other', () => {
    const a = on(fresh('a'), () => play('twinkle', 1)), b = mergeProgress(fresh('b'), a), b2 = on(b, () => setProgress((p) => ({ picks: p.picks - 5 })));
    expect(mergeProgress(a, b2).picks).toBe(a.picks - 5);
  });
  it('keeps what you took away, away', async () => {
    const a = on(fresh('a'), () => toggleFav('canon')), b = mergeProgress(fresh('b'), a);
    expect(b.favs).toEqual(['canon']);
    await new Promise((r) => setTimeout(r, 3));
    const b2 = on(b, () => { toggleFav('canon'); setProgress(mark('song:x', false)); });
    expect(mergeProgress(a, b2).favs).toEqual([]); expect(mergeProgress(b2, a).favs).toEqual([]);
    expect(mergeProgress(a, b2).marks['song:x'].on).toBe(false);
  });
  it('leaves this computer’s mic, look and quests alone', () => {
    const a = on(fresh('a'), () => { setProgress({ quests: { date: today(), done: [], base: { hits: 0, time: 0, songs: 0 } } }); play('twinkle', 1); });
    const b = on(fresh('b'), () => { play('canon', 1); setProgress((p) => ({ settings: { ...p.settings, micDevice: 'usb', micLatency: 200 } })); });
    const m = mergeProgress(a, b);
    expect(m.settings).toEqual(a.settings);
    expect(m.stats.hits - m.quests.base.hits).toBe(10); expect(m.stats.seconds - m.quests.base.time).toBe(60);
    expect(m.streak.count).toBe(1);
  });
  it('joins days on both into one streak', () => {
    const d = (n: number) => { const x = new Date(); x.setDate(x.getDate() - n); return today(x); };
    const a = { ...fresh('a'), days: { [d(0)]: 60, [d(2)]: 60 }, streak: { last: d(0), count: 1, best: 1 } }, b = { ...fresh('b'), days: { [d(1)]: 60 }, streak: { last: d(1), count: 1, best: 1 } };
    expect(mergeProgress(a, b).streak).toEqual({ last: d(0), count: 3, best: 3 });
  });
  it('an older save gets a name, its last day, and the practice card', () => {
    const old: any = structuredClone(FRESH); for (const k of ['days', 'log', 'plan', 'device', 'others', 'marks', 'savedAt']) delete old[k];
    old.today = { date: '2026-06-01', seconds: 90 }; old.look.home.order = 'gig,lesson,songs';
    const up = upgrade(old);
    expect(up.device).toMatch(/^\w{12}$/); expect(up.days).toEqual({ '2026-06-01': 90 }); expect(up.look.home.order).toBe('gig,ten,lesson,songs');
    up.look.home.order = 'songs'; expect(upgrade(up).look.home.order).toBe('songs');
  });
});
