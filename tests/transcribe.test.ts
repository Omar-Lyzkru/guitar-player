import { expect, it } from 'vitest';
import { dropOvertones } from '../src/lib/transcribe';
const n = (midi: number, amp: number, time = 0) => ({ midi, amp, time, dur: 0.5 });
it('drops ringing overtones but keeps strummed octaves', () => {
  expect(dropOvertones([n(52, 0.7), n(64, 0.7)]).map((x) => x.midi)).toEqual([52]);
  expect(dropOvertones([n(40, 0.7), n(47, 0.6), n(52, 0.65), n(56, 0.6), n(59, 0.6), n(64, 0.7)])).toHaveLength(6);
  expect(dropOvertones([n(52, 0.7, 0), n(64, 0.5, 1)])).toHaveLength(2);
});
