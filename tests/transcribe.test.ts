import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { clues, played, splitBeats, type Forest } from '../src/lib/transcribe';
import { renderPluck } from '../src/lib/audio';
const forest: Forest = JSON.parse(readFileSync('public/model/played.json', 'utf8'));

it('tells a new pluck from a string that is still ringing', async () => {
  const sr = 22050, pcm = new Float32Array(sr * 2);
  const add = (at: number, midi: number) => renderPluck(midi, sr).forEach((v, i) => { const k = Math.round(at * sr) + i; if (k < pcm.length) pcm[k] += v * 0.3; });
  add(0.3, 55); add(0.9, 64);
  // What the note finder reports: how sure it is that a string starts (onsets) and sounds (frames), 86 times a second.
  const frames = Array.from({ length: 172 }, () => Array(88).fill(0)), onsets = frames.map((r) => [...r]);
  for (let i = 26; i < 172; i++) frames[i][55 - 21] = 0.8;
  for (let i = 78; i < 172; i++) frames[i][64 - 21] = 0.8;
  onsets[26][55 - 21] = 0.95; onsets[78][64 - 21] = 0.95; onsets[78][55 - 21] = 0.45;
  const notes = [{ time: 0.3, dur: 0.6, midi: 55, amp: 0.8 }, { time: 0.9, dur: 0.8, midi: 64, amp: 0.8 }, { time: 0.9, dur: 0.8, midi: 55, amp: 0.5 }];
  const facts = await clues(pcm, frames, onsets, notes);
  expect(facts.map((f) => f.length)).toEqual([19, 19, 19]);
  expect(facts.map((f) => played(f, forest))).toEqual([true, true, false]);
});

it('knows triplets from sixteenths, even played loosely', () => {
  const loose = (t: number, i: number) => t + [0.03, -0.02, 0.01, -0.03][i % 4];
  expect(splitBeats([0, 1 / 3, 2 / 3, 1, 4 / 3, 5 / 3, 2, 3].map(loose))).toBe(3);
  expect(splitBeats([0, 0.5, 1, 1.25, 1.5, 1.75, 2, 2.5].map(loose))).toBe(4);
  expect(splitBeats([0, 1, 2, 3, 4].map(loose))).toBe(4);
});
