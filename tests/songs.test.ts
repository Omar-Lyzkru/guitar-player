import { describe, expect, it } from 'vitest';
import * as at from '@coderline/alphatab';
import { DRILLS, MISCOUNTED, SONGBOOK } from '../src/lib/songs';
import { keySignature, parseAbc } from '../src/lib/abc';
import { assignFrets, chordPitchClasses, chordShape, shapeNotes, TUNING } from '../src/lib/music';
import { detectText, parseChordSheet, songFromText } from '../src/lib/importers';

export function load(tex: string) {
  const im = new at.importer.AlphaTexImporter();
  im.initFromString(tex, new at.Settings());
  try { return im.readScore(); } catch (e: any) {
    const c = e.cause ?? e;
    throw new Error([...(c.lexerDiagnostics?.items ?? []), ...(c.parserDiagnostics?.items ?? []), ...(c.semanticDiagnostics?.items ?? [])].map((d: any) => `${d.message} @${d.start?.line}:${d.start?.col}`).join('; ') || e.message);
  }
}
const midis = (tex: string) => load(tex).tracks[0].staves[0].bars.flatMap((b) => b.voices[0].beats).flatMap((b) => b.notes.filter((n) => !n.isTieDestination).map((n) => n.realValue));

describe('songbook', () => {
  for (const s of [...SONGBOOK, ...DRILLS]) {
    it(`${s.title}: loads, every bar is exactly full, frets are playable`, () => {
      const score = load(s.tex!);
      for (const bar of score.tracks[0].staves[0].bars) {
        const beats = bar.voices[0].beats;
        const len = beats.reduce((t, b) => t + b.playbackDuration, 0);
        expect(Math.abs(len - score.masterBars[bar.index].calculateDuration()), `bar ${bar.index + 1}`).toBeLessThan(4);
        for (const n of beats.flatMap((b) => b.notes)) expect(n.fret).toBeLessThanOrEqual(15);
      }
    });
  }
  it('melodies are typed in with full bars', () => expect(MISCOUNTED).toEqual({}));
  it('ABC melodies fill whole bars', () => {
    const t = parseAbc('M:6/8\nL:1/8\nK:G\n|:GAG GAB|1 ABA ABd:|2 G3 G3|');
    expect(t.notes.length).toBe(6 + 6 + 6 + 2);
    expect(t.notes[1].midi).toBe(69);
  });
  it('keeps the melody when choosing frets', () => {
    const ode = midis(SONGBOOK.find((s) => s.id === 'ode-to-joy')!.tex!);
    const d = ode[0];
    expect(ode.slice(0, 8).map((m) => m - d)).toEqual([0, 0, 1, 3, 3, 1, 0, -2]);
  });
});

describe('theory', () => {
  it('reads key signatures', () => {
    expect(keySignature('Edor')).toEqual({ F: 1, C: 1 });
    expect(keySignature('Bm')).toEqual({ F: 1, C: 1 });
    expect(keySignature('F')).toEqual({ B: -1 });
    expect(keySignature('Amix')).toEqual({ F: 1, C: 1 });
  });
  it('chord shapes contain only notes of the chord', () => {
    for (const root of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'])
      for (const q of ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', '5']) {
        const pcs = chordPitchClasses(root + q);
        const got = shapeNotes(chordShape(root + q)!).map((n) => (TUNING[n.string - 1] + n.fret) % 12);
        for (const p of got) expect(pcs, `${root}${q}`).toContain(p);
        expect(new Set(got).size, `${root}${q}`).toBeGreaterThanOrEqual(Math.min(3, pcs.length));
      }
  });
  it('fret choice is reversible to pitch', () => {
    const raw = [40, 47, 52, 55, 59, 64, 67, 72].map((midi, i) => ({ start: i, dur: 1, midi }));
    expect(assignFrets(raw).map((n) => TUNING[n.string - 1] + n.fret)).toEqual(raw.map((r) => r.midi));
  });
});

describe('pasted text', () => {
  const tab = `Intro
e|-----------------|-----------------|
B|-----------------|-----------------|
G|-----------------|-----------------|
D|-----------------|-----------------|
A|-----------------|--2--2-----------|
E|--0--3--5--0-----|--------3--12----|
`;
  it('reads six-line tab', () => {
    expect(detectText(tab)).toBe('tab');
    expect(midis(songFromText(tab, 'x', '', 100).tex!)).toEqual([40, 43, 45, 40, 47, 47, 43, 52]);
  });
  it('reads chords over lyrics', () => {
    const sheet = '[Verse]\nG      D/F#    Em\nHello there my old friend\nC          Cadd9\nAnd again';
    expect(detectText(sheet)).toBe('chords');
    expect(parseChordSheet(sheet)).toEqual(['G', 'D/F#', 'Em', 'C', 'Cadd9']);
    load(songFromText(sheet, 'x', '', 100).tex!);
  });
  it('rejects prose', () => expect(detectText('A quick note about my day')).toBeNull());
});
