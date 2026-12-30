import { describe, expect, it } from 'vitest';
import { Tape } from '../src/lib/mic';
import { secAt, songAt } from '../src/lib/takes';
import { CLEAN, PATTERNS, review, ROUND, StrumJudge } from '../src/lib/strum';
import { AnswerEar, EARS, nudge } from '../src/lib/ear';
import { chordPitchClasses, chordShape, TUNING } from '../src/lib/music';
import { correctRun, finishSong } from '../src/lib/game';
import { mergeProgress } from '../src/lib/merge';
import { FRESH, getProgress, setProgress, upgrade } from '../src/lib/store';
import { pieceOf, weakSpots } from '../src/lib/coach';
import { Judge } from '../src/lib/judge';

describe('the tape', () => {
  it('gives back exactly the sound between two moments', () => {
    const t = new Tape(1000, 2);
    for (let b = 0; b < 50; b++) t.add(Float32Array.from({ length: 100 }, (_, i) => b * 100 + i), 10 + (b + 1) * 0.1);
    // Sample n was heard at 10 + n / 1000 seconds.
    const c = t.cut(14, 14.5);
    expect([c.length, c[0], c.at(-1)]).toEqual([500, 4000, 4499]);
    // Older than the tape is long, and newer than now.
    expect(t.cut(11, 14)[0]).toBe(3000);
    expect(t.cut(14.9, 16).length).toBeLessThanOrEqual(1100);
    expect(t.cut(5, 6).length).toBe(0);
  });
});

describe('two takes side by side', () => {
  it('finds the same place in the song, whatever the speed', () => {
    const slow = { speed: 0.5, sync: [[0, 0], [2, 1], [4, 2]] as [number, number][] }, fast = { speed: 1, sync: [[0.5, 0], [1.5, 1], [2.5, 2]] as [number, number][] };
    expect(songAt(slow, 3)).toBeCloseTo(1.5);
    expect(secAt(fast, 1.5)).toBeCloseTo(2);
    expect(songAt(slow, 6)).toBeCloseTo(3); // past the last mark
    expect(secAt(fast, 3)).toBeCloseTo(3.5);
    for (const x of [0, 0.7, 1.9, 5]) expect(songAt(fast, secAt(fast, x))).toBeCloseTo(x);
    expect(secAt(fast, -5)).toBe(0);
  });
});

describe('strumming', () => {
  const play = (hand: string, bpm: number, off: (k: number, slot: number) => number | null, extra: number[] = []) => {
    const j = new StrumJudge(hand, bpm, 100), times = [...extra.map((x) => 100 + x)];
    for (let i = 0; i < ROUND * hand.length; i++) if (hand[i % hand.length] !== '.') { const o = off(i, i % hand.length); if (o !== null) times.push(100 + i * j.slot + o, 100 + i * j.slot + o + 0.03); }
    times.sort((a, b) => a - b).forEach((t) => j.heard(t));
    const r = j.round(0);
    return { r, say: review(r, hand, bpm) };
  };
  for (const p of PATTERNS) it(`${p.name}: steady is clean, whatever delay the computer has`, () => {
    for (const lag of [-0.04, 0, 0.08]) { const { r, say } = play(p.hand, 100, () => lag); expect(r.good).toBe(r.all); expect(r.extra).toBe(0); expect(say).toBe('Right on the beat.'); }
  });
  it('hears rushing, dragging, one late place, gaps and extras', () => {
    expect(play('D.DUD.DU', 80, (k) => -k * 0.005).say).toContain('speeding up');
    expect(play('D.DUD.DU', 80, (k) => k * 0.005).say).toContain('slowing down');
    expect(play('D.D.D.D.', 80, () => -0.13).say).toContain('ahead of the beat');
    expect(play('D.DUD.DU', 80, (_, s) => (s === 3 ? 0.07 : 0)).say).toBe('The up after beat 2 comes late.');
    expect(play('D.DUD.DU', 80, (_, s) => (s === 3 ? null : 0)).say).toContain('4 of 24');
    expect(play('D.D.D.D.', 80, () => 0, [0.375, 1.125, 1.875, 2.625]).say).toContain('4 extra');
    expect(play('D.D.D.D.', 80, () => null).say).toContain('Didn’t hear any');
  });
  it('random hands don’t pass', () => {
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 30; k++) { const { r } = play('DUDUDUDU', 100, () => (rnd() - 0.5) * 0.3); expect(r.good / r.all).toBeLessThan(CLEAN); }
  });
});

describe('ear training', () => {
  const frame = (at: number, attackAt: number, attacks: number, midi: number | null, pcs: number[] = []) => { const c = new Float32Array(12); pcs.forEach((p) => (c[p] = 1)); return { at, attackAt, attacks, level: 0.1, pitch: midi === null ? null : { midi, clarity: 0.95 }, chroma: c, fresh: [], freshChroma: c }; };
  const run = (e: AnswerEar, from: number, attacks: number, midi: number | null, pcs?: number[]) => { const out = []; for (let t = 0; t < 600; t += 17) { const g = e.hears(frame(from + t, from, attacks, midi, pcs)); if (g !== null) out.push(g); } return out; };
  it('answers once a pick, and not to the app’s own sound', () => {
    const e = new AnswerEar(null, 1000);
    expect(run(e, 500, 1, 60)).toEqual([]);
    expect(run(e, 1500, 2, 60.1)).toEqual([60]);
    expect(run(e, 2500, 3, 62)).toEqual([62]);
    expect(run(e, 3500, 4, null)).toEqual([]);
  });
  it('tells the chords in every set apart', () => {
    for (const s of EARS.filter((x) => x.chords)) s.chords!.forEach((c, i) => expect(run(new AnswerEar(s.chords!, 0), 100, i + 1, null, chordPitchClasses(c)), c).toEqual([c]));
  });
  it('has playable sets with no note twice', () => {
    for (const s of EARS) { const m = s.notes?.map((n) => TUNING[n.string - 1] + n.fret) ?? []; expect(new Set(m).size).toBe(m.length); expect((s.notes ?? s.chords)!.length).toBeGreaterThan(3); s.chords?.forEach((c) => expect(chordShape(c)).toBeTruthy()); }
  });
  it('points the right way', () => {
    expect(nudge(60, 61)).toBe('So close. Go one fret lower.');
    expect(nudge(60, 52)).toBe('Much too low. Go higher.');
    expect(nudge(52, 64)).toContain('thicker');
    expect(nudge(64, 52)).toContain('thinner');
  });
});

describe('easy runs and second opinions', () => {
  it('leaves the real best alone, and keeps each version’s own line', () => {
    setProgress({ ...structuredClone(FRESH), device: 'x', best: { a: { acc: 0.6, stars: 1, speed: 1 } } });
    const r = finishSong({ songId: 'a', acc: 1, hits: 9, combo: 9, speed: 1, seconds: 60, easy: true });
    expect([r.stars, r.record, getProgress().best.a]).toEqual([3, false, { acc: 0.6, stars: 1, speed: 1 }]);
    expect([pieceOf({ id: 'a' }), pieceOf({ id: 'a', way: 1 }), pieceOf({ id: 'a', way: 3 })]).toEqual(['a', 'a~1', 'a']);
  });
  it('fixes the last run when a right note was marked wrong', () => {
    setProgress({ ...structuredClone(FRESH), device: 'x', best: { a: { acc: 0.7, stars: 1, speed: 1 } }, log: [{ at: 1, k: 'song', id: 'a', acc: 0.5, speed: 1 }, { at: 2, k: 'song', id: 'a', acc: 0.7, speed: 1 }] });
    correctRun('a', 0.95, 1, false);
    expect(getProgress().best.a).toEqual({ acc: 0.95, stars: 3, speed: 1 });
    expect(getProgress().log.map((e) => (e.k === 'song' ? e.acc : 0))).toEqual([0.5, 0.95]);
    const j = new Judge([{ i: 0, t: 1, dur: 1, tick: 0, bar: 0, notes: [{ midi: 60, string: 2, fret: 1, finger: 1 }] }]);
    j.feed(5, 1, null);
    expect([j.misses, j.right(0), j.right(0), j.misses, j.hits, j.accuracy]).toEqual([1, true, false, 0, 1, 1]);
  });
  it('an easy practice run doesn’t clear trouble in the full song', () => {
    const at = 5, base = { at, k: 'song' as const, id: 'a', acc: 0.6, speed: 1, weak: [1, 2, 0.4] as [number, number, number] }, fix = { at: 6, k: 'bars' as const, id: 'a', from: 1, to: 2, acc: 1, speed: 1 };
    expect(weakSpots({ log: [base, { ...fix, way: 1 }] }, () => true)).toHaveLength(1);
    expect(weakSpots({ log: [base, fix] }, () => true)).toHaveLength(0);
    expect(weakSpots({ log: [{ ...base, way: 1 }, { ...fix, way: 1 }] }, () => true)).toHaveLength(0);
  });
  it('the last choice of version wins when computers join, and old saves still load', () => {
    const p = (ways: object) => ({ ...upgrade({ ...structuredClone(FRESH), ways }), device: Math.random().toString(36).slice(2) });
    const m = mergeProgress(p({ a: { way: 1, capo: false, at: 5 }, b: { way: 2, capo: true, at: 1 } }), p({ a: { way: 2, capo: false, at: 9 } }));
    expect(m.ways).toEqual({ a: { way: 2, capo: false, at: 9 }, b: { way: 2, capo: true, at: 1 } });
    const { ways: _, ...old } = structuredClone(FRESH);
    expect(upgrade(old).ways).toEqual({});
    expect(upgrade({ ...old, ways: { a: { way: 7 }, b: 3 } }).ways).toEqual({});
  });
});
