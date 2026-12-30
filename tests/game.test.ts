import { describe, expect, it } from 'vitest';
import { Judge, worstBars, type Group } from '../src/lib/judge';
import { FIGURES, finishSong, levelOf, starsFor, todaysQuests, xpFor } from '../src/lib/game';
import { FRESH, getProgress, setProgress, today, yesterday } from '../src/lib/store';

const g = (i: number, t: number, ...midi: number[]): Group => ({ i, t, dur: 0.5, tick: 0, bar: 0, notes: midi.map((m) => ({ midi: m, string: 1, fret: 0, finger: 0 })) });
const frame = (midi: number | null, attacks: number, at = 1000, ago = 0) => ({ at, level: 0.1, attackAt: at - ago, attacks, chroma: new Float32Array(12), fresh: midi === null ? [] : [{ midi: Math.round(midi), strength: 1 }], freshChroma: new Float32Array(12), pitch: midi === null ? null : { midi, clarity: 0.95 } });

describe('scoring', () => {
  it('counts right notes, misses silence, and needs a new pick for a repeated note', () => {
    const j = new Judge([g(0, 1, 60), g(1, 1.5, 60), g(2, 2, 62), g(3, 2.5, 64)]);
    expect(j.feed(0.5, 1, frame(60, 1)).hit).toEqual([]);
    expect(j.feed(1.02, 1, frame(60.1, 1)).hit).toEqual([0]);
    expect(j.feed(1.5, 1, frame(60, 1)).hit).toEqual([]);
    expect(j.feed(1.55, 1, frame(60, 2)).hit).toEqual([1]);
    // Hammered on: no new pick, so the new pitch has to stay a moment.
    expect(j.feed(2.0, 1, frame(62, 2, 1500)).hit).toEqual([]);
    expect(j.feed(2.04, 1, frame(62, 2, 1540)).hit).toEqual([2]);
    expect(j.combo).toBe(3);
    expect(j.feed(2.5, 1, frame(66, 3)).hit).toEqual([]);
    expect(j.feed(2.95, 1, null).miss).toEqual([3]);
    expect([j.hits, j.misses, j.combo, j.bestCombo]).toEqual([3, 1, 0, 3]);
  });
  it('hears chords by their notes', () => {
    const j = new Judge([g(0, 1, 48, 52, 55)]);
    const f = frame(null, 1, 1000, 100);
    [0, 4, 7].forEach((p) => (f.freshChroma[p] = 1));
    const got = [0, 1, 2, 3].map((k) => j.feed(1.1 + k * 0.016, 1, { ...f, at: 1000 + k * 16 }).hit.length);
    expect(got).toEqual([0, 0, 0, 1]);
  });
  it('slower speed keeps the same real-time leeway', () => {
    const j = new Judge([g(0, 1, 60)]);
    expect(j.feed(0.9, 0.5, frame(60, 1)).hit).toEqual([]);
    expect(j.feed(0.93, 0.5, frame(60, 1)).hit).toEqual([0]);
  });
  it('points at the weakest bars', () => {
    expect(worstBars([1, 1, 0.2, 0.4, 1])).toEqual([2, 3]);
    expect(worstBars([1, 0.9, null])).toBeNull();
  });
});

describe('progress', () => {
  it('levels, stars, streaks, figures', () => {
    setProgress(structuredClone(FRESH));
    expect(levelOf(xpFor(1)).level).toBe(2);
    expect([0.4, 0.6, 0.8, 0.95].map(starsFor)).toEqual([0, 1, 2, 3]);
    setProgress({ streak: { last: yesterday(), count: 6, best: 6 } });
    let r = finishSong({ songId: 'power-stomp', acc: 0.95, hits: 40, combo: 41, speed: 1, seconds: 60 });
    expect(r.stars).toBe(3);
    expect(r.figures.sort()).toEqual(['grim', 'midnight']);
    expect(getProgress().streak).toEqual({ last: today(), count: 7, best: 7 });
    for (let i = 0; i < 4; i++) r = finishSong({ songId: 'power-stomp', acc: null, hits: 0, combo: 0, speed: 1, seconds: 60 });
    expect(r.figures).toEqual(['spike']);
    expect(getProgress().best['power-stomp'].stars).toBe(3);
  });
  it('gives three different quests', () => expect(new Set(todaysQuests(getProgress()).map((q) => q.id)).size).toBe(3));
  it('every figure is reachable', () => { for (const f of FIGURES) expect(typeof f.have(FRESH)).toBe('number'); });
});

it('learns how late this computer hears you', () => {
  const notes = Array.from({ length: 20 }, (_, i) => g(i, 1 + i * 0.5, 60 + (i % 5)));
  const j = new Judge(notes);
  notes.forEach((n, i) => j.feed(n.t + 0.12, 1, frame(60 + (i % 5), i + 1, 1000 + n.t * 1000)));
  expect(j.hits).toBe(20);
  expect(j.lag).toBeGreaterThan(0.1);
  expect(Math.abs(j.timing.at(-1)!)).toBeLessThan(0.02);
});
