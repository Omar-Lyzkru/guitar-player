/** Damaged saves, odd files and pasted junk: nothing here may crash, hang, or lose good data. */
import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { planToday } from '../src/lib/coach';
import { midiParts, songFromMidi, songFromText } from '../src/lib/importers';
import { mergeProgress } from '../src/lib/merge';
import { SONGBOOK } from '../src/lib/songs';
import { FRESH, upgrade, type Progress } from '../src/lib/store';

const JUNK = [null, 5, NaN, 'x', true, [], {}, [null], [{}], { a: null }, { ode: 'x' }, { date: 5, parts: [null], done: 'a' }, { parts: [{ kind: 'nope' }], done: -1, date: '' }];
/** The same kinds of thing in the same places as a fresh save. */
const sameShape = (a: any, b: any, at = ''): void => {
  for (const [k, v] of Object.entries(a)) {
    if (k === 'plan') continue;
    expect(Array.isArray(b[k]), at + k).toBe(Array.isArray(v)); expect(typeof b[k], at + k).toBe(typeof v);
    if (typeof v === 'number') expect(Number.isFinite(b[k]), at + k).toBe(true);
    if (v && typeof v === 'object' && !Array.isArray(v)) sameShape(v, b[k], `${at}${k}.`);
  }
};

describe('a damaged save', () => {
  it('always loads as a complete one', () => {
    for (const k of Object.keys(FRESH).filter((x) => x !== 'v')) for (const v of JUNK) {
      const p = upgrade({ ...structuredClone(FRESH), [k]: v });
      sameShape(FRESH, p);
      expect(() => { mergeProgress(p, upgrade(structuredClone(FRESH))); mergeProgress(upgrade(structuredClone(FRESH)), p); }, `${k} ${JSON.stringify(v)}`).not.toThrow();
      expect(() => planToday(p, (id) => SONGBOOK.find((x) => x.id === id), SONGBOOK), `${k} ${JSON.stringify(v)}`).not.toThrow();
    }
  });
  it('loses only the damaged lines', () => {
    const good = [{ at: 1, k: 'song', id: 'ode', acc: null, speed: 1 }, { at: 2, k: 'song', id: 'ode', acc: 0.8, speed: 1, weak: [1, 2, 0.4] }, { at: 3, k: 'strum', id: 'downs', good: 3, tries: 4, bpm: 60 }, { at: 4, k: 'something-new' }];
    const p = upgrade({ ...structuredClone(FRESH), xp: 900, log: [...good, { at: 5, k: 'song' }, { at: 6, k: 'song', id: 'ode', acc: 1, speed: 1, weak: 3 }, { at: 'x', k: 'ear' }], plays: { ode: 3, mary: 'x' }, days: { '2026-12-01': 60, junk: 9 }, favs: ['ode', null] });
    expect(p.log).toEqual(good); expect(p.plays).toEqual({ ode: 3 }); expect(p.days).toEqual({ '2026-12-01': 60 }); expect(p.favs).toEqual(['ode']); expect(p.xp).toBe(900);
  });
  it('leaves a healthy one as it was', () => { const p = upgrade(structuredClone(FRESH)) as Progress; expect(upgrade(structuredClone(p))).toEqual(p); });
});

describe('pasted tab', () => {
  const starts = (tex: string) => tex.split('\n').filter((l) => !l.startsWith('\\')).join(' ');
  it('keeps every note of a crowded bar, in order', () => {
    const frets = Array.from({ length: 20 }, (_, i) => (i % 9) + 1), row = `|${frets.join('-')}-|`, rest = `|${'-'.repeat(40)}|`;
    const s = songFromText([`e${row}`, ...['B', 'G', 'D', 'A', 'E'].map((x) => x + rest)].join('\n'), 'Fast', '', 120);
    const played = [...starts(s.tex!).matchAll(/(\d+)\.1\.\d+/g)].map((m) => +m[1]);
    expect(played).toEqual(frets);
  });
  it('gives a reason for junk, never a crash', () => {
    for (const t of ['', ' ', '\0\0\0', '<script>alert(1)</script>', '-'.repeat(5000), '|\n|\n|\n|\n|\n|', '😺'.repeat(99), 'e|---|\nB|---|', 'X:\nK:|', '[Xyz] hi']) expect(() => songFromText(t, 't', '', 90), t.slice(0, 20)).toThrow(/\w{3,} \w+/);
  });
});

describe('odd MIDI files', () => {
  const file = (notes: [number, number, number][], sig?: [number, number], bpm?: number) => { const m = new Midi(), t = m.addTrack(); if (bpm) m.header.setTempo(bpm); if (sig) m.header.timeSignatures.push({ ticks: 0, timeSignature: sig }); m.header.update(); for (const [midi, ticks, durationTicks] of notes) t.addNote({ midi, ticks, durationTicks }); return m.toArray().buffer as ArrayBuffer; };
  const make = (d: ArrayBuffer) => songFromMidi(d, midiParts(d)[0].index, 'x');
  it('handles notes far outside the guitar, no length, odd meters and strange speeds', () => {
    for (const [n, sig, bpm] of [[[[0, 0, 480], [127, 480, 480]]], [[[60, 0, 0]]], [[[60, 0, 480], [64, 480, 480]], [7, 8]], [[[60, 0, 480]], [1, 16]], [[[60, 0, 480]], [4, 4], 999], [[[60, 0, 480]], [4, 4], 5]] as [[number, number, number][], [number, number]?, number?][]) expect(make(file(n, sig, bpm)).tex).toMatch(/\d+\.[1-6]\./);
  });
  it('doesn’t choke on ten notes at once or a stray note hours later', () => {
    expect(make(file(Array.from({ length: 10 }, (_, i) => [40 + i * 3, 0, 480]))).tex).toMatch(/\.[1-6]/);
    const t = Date.now(); let r = ''; try { r = make(file([[60, 0, 480], [60, 480 * 200000, 480]])).tex!; } catch (e) { r = (e as Error).message; }
    expect(r.length).toBeGreaterThan(10); expect(r.length).toBeLessThan(9000); expect(Date.now() - t).toBeLessThan(3000);
  });
  it('makes long songs', () => { expect(make(file(Array.from({ length: 6000 }, (_, i) => [45 + (i * 7) % 30, i * 120, 120]))).tex!.length).toBeGreaterThan(6000 * 4); });
});
