import { describe, expect, it, vi } from 'vitest';
import { Judge, type Group } from '../src/lib/judge';
import { Mic } from '../src/lib/mic';
import { analyseAudio } from '../src/lib/analyse';
import { chordMatch, chromaFromDb, detectPitch, fftMag } from '../src/lib/pitch';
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
    expect(f.meter).toBe(4);
    expect(Math.abs(f.beats[0] - 0.3)).toBeLessThan(0.04);
    expect(f.chords.slice(0, 32)).toEqual(prog.flatMap((c) => [c, c, c, c]));
  }, 30000);
});

describe('the ear', () => {
  /** Plays notes into the real microphone code: [seconds, midi]. Every string rings on until the end. */
  const listen = (notes: [number, number][], groups: Group[], fps = 60, ring = 9) => {
    const pcm = new Float32Array(SR * 4);
    for (const [t, m] of notes) renderPluck(m, SR).forEach((v, i) => { const at = Math.round(t * SR) + i; if (at < pcm.length && i < ring * SR) pcm[at] += v * 0.12; });
    const mic = new Mic(), j = new Judge(groups);
    let end = 0, now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    (mic as unknown as { node: object }).node = { getFloatTimeDomainData: (a: Float32Array) => { for (let i = 0; i < a.length; i++) a[i] = pcm[end - a.length + i] ?? 0; } };
    for (let f = 0, seen = 0; (end = (f * SR) / fps) < pcm.length; f++) {
      now = 1000 + (f * 1000) / fps; mic.tick(SR);
      for (const x of mic.since(seen)) { j.feed((x.at - 1000) / 1000, 1, x); seen = x.at; }
    }
    clock.mockRestore();
    return j.verdict.map((v) => (v === 'hit' ? 1 : 0)).join('');
  };
  const g = (i: number, t: number, ...midi: number[]): Group => ({ i, t, dur: 0.3, tick: 0, bar: 0, notes: midi.map((m, k) => ({ midi: m, string: k + 1, fret: 0, finger: 0 })) });
  const arp = [45, 52, 57, 60, 64, 60, 57, 52].map((m, i) => [0.3 + i * 0.3, m] as [number, number]);
  const due = arp.map(([t, m], i) => g(i, t, m));

  it('hears every note of a picked chord while the other strings ring', () => expect(listen(arp, due)).toBe('11111111'));
  it('a wrong note is wrong, even one fret off, even while the right one rings', () => {
    expect(listen(arp.map(([t, m], i) => [t, i === 3 ? 61 : i === 6 ? 56 : m]), due)).toBe('11101101');
  });
  it('hears it all on a computer that draws only 8 frames a second', () => expect(listen(arp, due, 8)).toBe('11111111'));
  it('silence is a miss', () => expect(listen(arp.filter((_, i) => i !== 4), due)).toBe('11110111'));
  it('knows a chord from its neighbours', () => {
    const shape = (n: string) => shapeNotes(chordShape(n)!).map((x) => TUNING[x.string - 1] + x.fret);
    const seq = ['G', 'C', 'Em', 'Am'], want = seq.map((n, i) => g(i, 0.3 + i * 0.8, ...shape(n)));
    const strum = (names: string[]) => names.flatMap((n, i) => shape(n).map((m, k) => [0.3 + i * 0.8 + (5 - k) * 0.008, m] as [number, number]));
    // Changing chords stops the strings, so each strum rings until the next one.
    expect(listen(strum(seq), want, 60, 0.79)).toBe('1111');
    expect(listen(strum(['G', 'D', 'Em', 'E']), want, 60, 0.79)).toBe('1010');
  });
});
