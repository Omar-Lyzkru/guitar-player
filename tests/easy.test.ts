import { describe, expect, it } from 'vitest';
import * as AT from '@coderline/alphatab';
import { capoFor, ease, easyShape, isHard, littleShape, moveChord, nameChord, nextWay, weight, type Way } from '../src/lib/easy';
import { chordPitchClasses, chordShape } from '../src/lib/music';
import { DRILLS, SONGBOOK } from '../src/lib/songs';

const load = (tex: string) => AT.importer.ScoreLoader.loadAlphaTex(tex, new AT.Settings());
type Pick = { bar: number; at: number; long: number; midis: number[]; frets: number[]; chord?: string };
const picks = (s: AT.model.Score, track = 0) => {
  const out: Pick[] = [];
  for (const bar of s.tracks[track].staves[0].bars) for (const v of bar.voices) for (const b of v.beats) {
    const n = b.notes.filter((x) => !x.isTieDestination && !x.isDead);
    if (n.length) out.push({ bar: bar.index, at: b.playbackStart, long: b.playbackDuration, midis: n.map((x) => x.realValue).sort((a, c) => a - c), frets: n.map((x) => x.fret), chord: b.chord?.name });
  }
  return out;
};
const lengths = (s: AT.model.Score) => s.tracks[0].staves[0].bars.map((b) => Math.max(...b.voices.map((v) => Math.max(...v.beats.map((x) => x.playbackStart + x.playbackDuration)))));
const make = (tex: string, way: 1 | 2, capo = false) => { const s = load(tex), e = ease(s, 0, way, capo, AT.model.Note, new AT.Settings()); return { s, e, p: picks(s) }; };

describe('easy versions', () => {
  it('moves chords, names them, and knows the hard ones', () => {
    expect([moveChord('F#m', -2), moveChord('Bb/D', 2), moveChord('C', 0)]).toEqual(['Em', 'C/E', 'C']);
    expect(['C', 'F', 'Bm', 'G#m', 'E7', 'B7'].map(isHard)).toEqual([false, true, true, true, false, false]);
    expect([nameChord([40, 47, 52, 55, 59, 64]), nameChord([53, 57, 60]), nameChord([40, 47])]).toEqual(['Em', 'F', '']);
  });
  it('finds small shapes that still hold the whole chord', () => {
    for (const root of ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']) for (const q of ['', 'm']) {
      const s = littleShape(root + q)!, midi = s.frets.map((f, i) => (f < 0 ? -1 : [40, 45, 50, 55, 59, 64][i] + f)).filter((m) => m >= 0);
      expect(new Set(midi.map((m) => m % 12)), root + q).toEqual(new Set(chordPitchClasses(root + q)));
      expect(new Set(s.fingers.filter(Boolean)).size, root + q).toBeLessThanOrEqual(3);
      expect(Math.max(...s.frets)).toBeLessThanOrEqual(5);
    }
    expect(littleShape('C')!.frets.join()).toBe('-1,-1,-1,0,1,0');
    expect(littleShape('G')!.frets.join()).toBe('-1,-1,0,0,0,3');
    expect(littleShape('F')!.fingers.join()).toBe('0,0,0,2,1,1');
    expect(easyShape('Em', 1)).toEqual(chordShape('Em'));
    expect(easyShape('C', 2)).toEqual(chordShape('C'));
    expect(easyShape('Bm', 2)!.name).toBe('Bm');
  });
  it('suggests a capo only when it helps', () => {
    expect(capoFor(new Map([['G', 4], ['C', 4], ['D', 4]]))).toBeNull();
    // F, Bb and C are E, A and B a fret up; three frets up they're D, G and A, and nothing needs a barre.
    expect(capoFor(new Map([['F', 4], ['A#', 4], ['C', 4]]))).toEqual({ fret: 3, names: ['D', 'G', 'A'] });
    const t = capoFor(new Map([['Bm', 1], ['A', 1], ['G', 1], ['F#m', 1]]))!;
    expect(t.names.filter(isHard).length).toBeLessThan(2);
    // One already on the neck counts too.
    expect(capoFor(new Map([['F', 4], ['A#', 4], ['C', 4]]), 2)!.fret).toBe(5);
  });
  it('weighs places in the bar', () => {
    expect([0, 480, 960, 1920, 2880, 240].map((t) => weight(t, 4, 4))).toEqual([5, 2, 3, 4, 3.2, 1]);
    expect([0, 480, 1440, 960].map((t) => weight(t, 6, 8))).toEqual([5, 2, 4, 2.2]);
  });
  it('steps up when it goes well and down when it doesn’t', () => {
    const go = (w: Way, a: number | null, s = 1) => nextWay(w, a, s);
    expect([go(1, 0.9), go(2, 0.9), go(3, 0.99), go(1, 0.9, 0.6), go(2, 0.4), go(1, 0.1), go(2, 0.7), go(1, null)]).toEqual([2, 3, 3, 1, 1, 1, 2, 1]);
  });
  // Every built-in song and drill, both ways, with and without a capo.
  for (const song of [...SONGBOOK, ...DRILLS]) it(`${song.title}: same time, same tune, fewer notes`, () => {
    const was = load(song.tex!), full = picks(was);
    let before = full.length;
    for (const way of [2, 1] as const) for (const capo of [false, true]) {
      const { s, e, p } = make(song.tex!, way, capo);
      expect(lengths(s)).toEqual(lengths(was));
      expect(p.length, `${way}`).toBeLessThanOrEqual(before);
      expect(new Set(p.map((x) => x.bar))).toEqual(new Set(full.map((x) => x.bar)));
      for (const x of p) {
        const o = full.find((f) => f.bar === x.bar && f.at === x.at)!;
        expect(o, `${x.bar} ${x.at}`).toBeTruthy();
        // Whatever is left belongs to what was there. A chord may lose its seventh, never gain a stranger.
        const bends = was.tracks[0].staves[0].bars[x.bar].voices[0].beats.some((b) => b.notes.some((n) => n.hasBend));
        const okay = new Set(o.midis.flatMap((m) => (bends ? [m, m + 1, m + 2] : [m]).map((k) => k % 12)));
        if (!(e.tip && capo)) expect(x.midis.every((m) => okay.has(m % 12)), `${way} ${x.bar} ${x.at}: ${x.midis} for ${o.midis}`).toBe(true);
        if (o.midis.length === 1 && !(e.tip && capo) && !bends) expect(x.midis).toEqual(o.midis);
        expect(x.frets.every((f) => f >= 0 && f <= 19)).toBe(true);
      }
      if (capo && e.tip) { expect(e.capo).toBe(e.tip.fret); expect(e.tip.names.filter(isHard).length).toBeLessThan(3); }
      // Medium leaves something out wherever there is plenty.
      if (way === 2 && full.length > 60 && song.kind === 'song') expect(p.length).toBeLessThan(full.length);
      if (capo) before = p.length;
    }
  });

  // Everything a real tab file can throw at it.
  const HARD = String.raw`\title "Nasty" \tempo 120
\track "Lead" \staff {tabs} \capo 2 \ts (4 4)
\voice
3.1{h}.8 5.1.8 7.2{b (0 4)}.4 9.3{sl}.8 7.3.8 (0.6 2.5 2.4 0.3 0.2 0.1).4{ch "Em"} |
5.2{gr}.8 7.2.4 x.3.8 5.3.8 5.3{v}.4 -.3.4 |
r.4 (1.1 1.2 2.3 3.4 3.5 1.6).4{ch "F"} 5.3.8{tu 3} 7.3.8{tu 3} 5.2.8{tu 3} 12.1{nh}.4 |
8.1.16 7.1.16 5.1.16 3.1.16 3.1.2 r.4
\voice
r.1 | 3.6.2 3.6.2 | r.1 | 0.6.1
\track "Band" \staff {tabs}
\voice
0.6.1 | 0.6.1 | 0.6.1 | 0.6.1`;
  const ticks = (s: AT.model.Score) => { const f = new AT.midi.MidiFile(), h = new AT.midi.AlphaSynthMidiFileHandler(f, true); new AT.midi.MidiFileGenerator(s, new AT.Settings(), h).generate(); return f.events.length; };
  for (const from of ['text', 'Guitar Pro file']) it(`gets through a nasty ${from}`, () => {
    const open = () => { const s = load(HARD); return from === 'text' ? s : AT.importer.ScoreLoader.loadScoreFromBytes(new AT.exporter.Gp7Exporter().export(s, new AT.Settings()), new AT.Settings()); };
    const was = open(), full = picks(was);
    for (const way of [2, 1] as const) for (const capo of [false, true]) {
      const s = open(), e = ease(s, 0, way, capo, AT.model.Note, new AT.Settings()), p = picks(s), beats = s.tracks[0].staves[0].bars.flatMap((b) => b.voices.flatMap((v) => v.beats));
      expect(lengths(s)).toEqual(lengths(was));
      expect(p.length).toBeLessThan(full.length);
      expect(beats.some((b) => b.graceType !== 0 || b.notes.some((n) => n.hasBend || n.isDead))).toBe(false);
      for (const b of beats) for (const n of b.notes) { expect(n.fret).toBeGreaterThanOrEqual(0); if (n.isTieDestination) { expect(n.tieOrigin, `${b.voice.bar.index}`).toBeTruthy(); expect(n.tieOrigin!.fret).toBe(n.fret); } }
      // The bend up two frets became the note it reaches.
      const bend = p.find((x) => x.bar === 0 && x.at === 960);
      if (bend) expect(bend.midis).toEqual([59 + 7 + 2 + 2]);
      expect(e.capo).toBeGreaterThanOrEqual(2);
      // The other players are left alone, and it can still be turned into sound.
      expect(picks(s, 1)).toEqual(picks(was, 1));
      expect(ticks(s)).toBeGreaterThan(20);
    }
  });
});
