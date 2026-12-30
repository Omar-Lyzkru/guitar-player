import { describe, expect, it } from 'vitest';
import { MoveEar, moveOf, MOVES, type MoveId } from '../src/lib/moves';
import { TUNING } from '../src/lib/music';

/** Plays a pitch curve into the listener: frets above the start and loudness, against milliseconds. */
function hear(id: MoveId, frets: (t: number) => number | null, loud: (t: number) => number = (t) => 0.1 * Math.exp(-t / 900), faintBelow = 0) {
  const m = moveOf(id)!, ear = new MoveEar(m), base = TUNING[m.string - 1] + m.fret;
  const frame = (at: number, attacks: number, d: number | null, level: number): any => { const heard = d === null ? null : { midi: base + d, clarity: 0.95 }; return { at, level, attacks, attackAt: 1000, pitch: level >= faintBelow ? heard : null, faint: level < faintBelow ? heard : null }; };
  ear.feed(frame(900, 0, null, 0));
  for (let t = 0; t < 3000; t += 17) { const r = ear.feed(frame(1000 + t, 1, frets(t), loud(t))); if (r) return r; }
  return null;
}
const ramp = (a: number, b: number, n: number) => (t: number) => (t < a ? 0 : t > b ? n : (n * (t - a)) / (b - a));

describe('techniques', () => {
  it('knows a good one of each', () => {
    expect(hear('hammer', (t) => (t < 400 ? 0 : 2))?.ok).toBe(true);
    expect(hear('pull', (t) => (t < 400 ? 0 : -2))?.ok).toBe(true);
    expect(hear('slide', ramp(400, 650, 4))?.ok).toBe(true);
    expect(hear('mute', () => 0, (t) => 0.1 * Math.exp(-t / 110))?.ok).toBe(true);
    expect(hear('half', ramp(300, 600, 1))?.ok).toBe(true);
    expect(hear('full', ramp(300, 600, 2))?.ok).toBe(true);
    expect(hear('vibrato', (t) => (t < 300 ? 0 : 0.25 - 0.25 * Math.cos(((t - 300) / 1000) * 2 * Math.PI * 5)))?.ok).toBe(true);
  });
  it('says what to change', () => {
    expect(hear('hammer', () => 0)?.text).toContain('second note didn’t sound');
    expect(hear('hammer', ramp(400, 650, 2))?.text).toContain('slide');
    expect(hear('slide', (t) => (t < 400 ? 0 : 4))?.text).toContain('jumped');
    expect(hear('slide', ramp(400, 650, 3))?.text).toContain('Aim for fret');
    expect(hear('mute', () => 0)?.text).toContain('Still ringing');
    expect(hear('full', ramp(300, 600, 1.2))?.text).toContain('60% of the way');
    expect(hear('full', ramp(300, 600, 2.8))?.text).toContain('Too far');
    expect(hear('vibrato', () => 0)?.text).toContain('stayed still');
  });
  it('keeps following a bend after the string gets quiet', () => {
    const soft = (t: number) => 0.02 * Math.exp(-t / 350);
    expect(hear('full', ramp(350, 650, 2), soft, 0.0036)?.ok).toBe(true);
    expect(hear('full', (t) => (t > 500 ? null : ramp(350, 650, 2)(t)), soft)?.text).toContain('died out too soon');
  });
  it('has real frets for every one', () => { for (const m of MOVES) { expect(m.string).toBeGreaterThan(0); expect(m.steps.length).toBeGreaterThan(1); } });
});
