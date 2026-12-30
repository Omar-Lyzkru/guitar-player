import { expect, it } from 'vitest';
import { dropOvertones, growth } from '../src/lib/transcribe';
import { renderPluck } from '../src/lib/audio';
const n = (midi: number, amp: number, time = 0) => ({ midi, amp, time, dur: 0.5 });
it('drops ringing overtones but keeps strummed octaves', () => {
  expect(dropOvertones([n(52, 0.7), n(64, 0.7)]).map((x) => x.midi)).toEqual([52]);
  expect(dropOvertones([n(40, 0.7), n(47, 0.6), n(52, 0.65), n(56, 0.6), n(59, 0.6), n(64, 0.7)])).toHaveLength(6);
  expect(dropOvertones([n(52, 0.7, 0), n(64, 0.5, 1)])).toHaveLength(2);
});
it('tells a new pluck from a string that is still ringing', () => {
  const sr = 22050, pcm = new Float32Array(sr * 2);
  const add = (at: number, midi: number) => renderPluck(midi, sr).forEach((v, i) => { const k = Math.round(at * sr) + i; if (k < pcm.length) pcm[k] += v * 0.3; });
  add(0.3, 55); add(0.9, 64);
  expect(growth(pcm, sr, 0.3, 55)).toBeGreaterThan(0.5);
  expect(growth(pcm, sr, 0.9, 64)).toBeGreaterThan(0.5);
  expect(growth(pcm, sr, 0.9, 55)).toBeLessThan(growth(pcm, sr, 0.9, 64) / 2);
});
