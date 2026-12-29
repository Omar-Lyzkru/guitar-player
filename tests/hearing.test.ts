import { describe, expect, it } from 'vitest';
import { analyseAudio, chordMatch, chromaFromDb, detectPitch, fftMag } from '../src/lib/pitch';
import { renderPluck } from '../src/lib/audio';
import { chordPitchClasses, chordShape, shapeNotes, TUNING } from '../src/lib/music';

const SR = 48000;
const mix = (parts: Float32Array[]) => {
  const out = new Float32Array(Math.max(...parts.map((p) => p.length)));
  for (const p of parts) p.forEach((v, i) => (out[i] += v / parts.length));
  return out;
};
const chord = (name: string, sr = SR) => mix(shapeNotes(chordShape(name)!).map((n) => renderPluck(TUNING[n.string - 1] + n.fret, sr)));
const chroma = (x: Float32Array) => {
  const N = 8192, seg = new Float32Array(N);
  for (let i = 0; i < N; i++) seg[i] = x[2000 + i] * (0.42 - 0.5 * Math.cos((2 * Math.PI * i) / N) + 0.08 * Math.cos((4 * Math.PI * i) / N));
  return chromaFromDb(fftMag(seg).map((v) => 20 * Math.log10(v / N + 1e-9)), SR, N);
};

describe('hearing', () => {
  it('names every note on the neck from a plucked string', () => {
    const wrong: string[] = [];
    for (let m = 40; m <= 79; m++) {
      const got = detectPitch(renderPluck(m, SR).subarray(2000, 2000 + 4096), SR);
      if (!got || Math.abs(got.midi - m) > 0.3) wrong.push(`${m}→${got?.midi.toFixed(2)}`);
    }
    expect(wrong).toEqual([]);
  });
  it('silence and noise are not notes', () => {
    expect(detectPitch(new Float32Array(4096), SR)).toBeNull();
    let s = 1;
    expect(detectPitch(Float32Array.from({ length: 4096 }, () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5)), SR)).toBeNull();
  });
  it('tells the right chord from the wrong one', () => {
    const names = ['G', 'C', 'D', 'Em', 'Am', 'F', 'E', 'A', 'Dm', 'Bm'];
    for (const played of names) {
      const c = chroma(chord(played));
      const scores = names.map((n) => [n, chordMatch(c, chordPitchClasses(n))] as const).sort((a, b) => b[1] - a[1]);
      expect(scores[0][0], JSON.stringify(scores.slice(0, 3))).toBe(played);
      expect(scores[0][1], played).toBeGreaterThan(0.55);
    }
  });
  it('finds tempo and chords in a recording', async () => {
    const sr = 22050, bpm = 96, spb = 60 / bpm;
    const prog = ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'G'];
    const out = new Float32Array(Math.ceil(sr * (prog.length * 4 * spb + 2)));
    prog.forEach((name, bar) => {
      for (let b = 0; b < 4; b++) {
        const at = Math.round(sr * (0.3 + (bar * 4 + b) * spb));
        const x = chord(name, sr);
        for (let i = 0; i < spb * sr; i++) out[at + i] += x[i];
      }
    });
    const f = await analyseAudio(out, sr);
    expect(Math.abs(f.bpm - bpm)).toBeLessThan(1.5);
    expect(Math.abs(f.offset - 0.3)).toBeLessThan(0.04);
    expect(f.chords.map((c) => c.name).filter((_, i) => i < 7)).toEqual(['G', 'D', 'Em', 'C', 'G', 'D', 'C']);
  }, 30000);
});
