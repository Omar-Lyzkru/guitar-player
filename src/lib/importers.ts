/** Everything that turns a file or pasted text into a playable Song. */
import { Midi } from '@tonejs/midi';
import { parseAbc, toGuitarRange } from './abc.ts';
import { abcSong, type Song } from './songs.ts';
import { assignFrets, chordShape, parseChord, TUNING, type RawNote, type TabNote } from './music.ts';
import { notesToTex, strumTex } from './tex.ts';

export const newId = () => 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function guessLevel(notesPerSecond: number, maxFret: number): number {
  return Math.max(1, Math.min(5, Math.round(notesPerSecond * 0.8 + maxFret / 9)));
}

// ------------------------------------------------------------- MIDI

export type MidiPart = { index: number; name: string; notes: number; guitar: boolean };

export function midiParts(data: ArrayBuffer): MidiPart[] {
  const midi = new Midi(data);
  return midi.tracks
    .map((t, index) => ({ index, name: t.name.trim() || t.instrument.name, notes: t.notes.length, guitar: t.instrument.family === 'guitar', drums: t.channel === 9 }))
    .filter((t) => t.notes > 0 && !t.drums)
    .sort((a, b) => +b.guitar - +a.guitar || b.notes - a.notes)
    .map(({ drums: _d, ...t }) => t);
}

export function songFromMidi(data: ArrayBuffer, partIndex: number, title: string): Song {
  const midi = new Midi(data);
  const ppq = midi.header.ppq;
  const bpm = Math.max(30, Math.min(260, midi.header.tempos[0]?.bpm ?? 120));
  const [beats, unit] = midi.header.timeSignatures[0]?.timeSignature ?? [4, 4];
  const raw: RawNote[] = midi.tracks[partIndex].notes.map((n) => ({ start: n.ticks / ppq, dur: n.durationTicks / ppq, midi: n.midi }));
  // A stray note hours after the end would add thousands of empty bars.
  const near = raw.filter((n) => n.start < 4000);
  if (!near.length) throw new Error('That part has no notes near the start.');
  // Line up chords whose notes were recorded a hair apart.
  for (const n of near) n.start = Math.round(n.start * 12) / 12;
  const notes = assignFrets(near);
  const length = (notes.at(-1)?.start ?? 1) * (60 / bpm);
  return {
    id: newId(), title, artist: midi.tracks[partIndex].name || 'MIDI import', kind: 'song', source: 'file', style: 'Imported', bpm: Math.round(bpm),
    level: guessLevel(new Set(notes.map((n) => n.start)).size / Math.max(1, length), Math.max(0, ...notes.map((n) => n.fret))),
    tex: notesToTex(notes, { title, bpm, beats, unit }), addedAt: Date.now(),
  };
}

// ------------------------------------------------------------- pasted text

export type TextKind = 'tab' | 'chords' | 'abc' | null;

const TAB_LINE = /^\s*([A-Ga-g][#b]?)?\s*[|:]?(?=[^|]*-)[-\d|hpbrstxX\/\\~()<>^*=.: vPMTH]{8,}$/;
const isTabLine = (l: string) => TAB_LINE.test(l) && (l.match(/-/g)?.length ?? 0) >= 4;

const chordTokens = (line: string) => line.trim().split(/\s+/).filter((t) => !/^[|/\-–.()x\d]+$/i.test(t));
export function isChordLine(line: string): boolean {
  const toks = chordTokens(line);
  return toks.length > 0 && toks.every((t) => parseChord(t.replace(/[*,|()]/g, '')) !== null);
}

export function detectText(text: string): TextKind {
  const lines = text.split('\n');
  if (/^X:|^K:/m.test(text) && /\|/.test(text)) return 'abc';
  for (let i = 0; i + 5 < lines.length; i++) if (lines.slice(i, i + 6).every(isTabLine)) return 'tab';
  if (lines.some(isChordLine) || /\[[A-G][#b]?[^\]\s]*\]/.test(text)) return 'chords';
  return null;
}

/** ASCII tab has no real rhythm, so timing comes from the spacing inside each bar. */
export function parseTextTab(text: string): { notes: TabNote[]; bars: number } {
  const lines = text.replace(/\t/g, '    ').replace(/[–—]/g, '-').split('\n');
  const notes: TabNote[] = [];
  let bar = 0;
  for (let i = 0; i + 5 < lines.length; i++) {
    const block = lines.slice(i, i + 6);
    if (!block.every(isTabLine)) continue;
    i += 5;
    const rows = block.map((l) => l.replace(/^\s*([A-Ga-g][#b]?)?\s*/, ''));
    const width = Math.max(...rows.map((r) => r.length));
    const isBar = (c: number) => rows.filter((r) => r[c] === '|').length >= 4;
    const cuts = [-1];
    for (let c = 0; c < width; c++) if (isBar(c)) cuts.push(c);
    if (cuts.at(-1)! < width - 1) cuts.push(width);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k] + 1, b = cuts[k + 1];
      if (b - a < 3) continue;
      const cols = new Map<number, [number, number][]>();
      rows.forEach((r, s) => {
        for (const m of r.slice(a, b).matchAll(/\d+/g)) {
          // "12" is fret twelve, but "355" run together is not one fret.
          const f = +m[0];
          if (f > 24) continue;
          cols.set(m.index!, [...(cols.get(m.index!) ?? []), [s + 1, f]]);
        }
      });
      const at = [...cols.keys()].sort((x, y) => x - y);
      const lead = Math.min(at[0] ?? 0, 1);
      // Very wide "bars" are several bars drawn without lines.
      // So are ones with more notes than sixteenths to put them on.
      const span = Math.max(1, Math.round((b - a) / 40), Math.ceil(at.length / 16));
      const slots = 16 * span;
      let last = -1;
      at.forEach((c, n) => {
        let slot = Math.round(((c - lead) / (b - a - lead)) * slots);
        slot = Math.min(Math.max(slot, last + 1), slots - (at.length - n));
        last = slot;
        for (const [string, fret] of cols.get(c)!) {
          notes.push({ start: bar * 4 + slot / 4, dur: 0.5, string, fret, midi: TUNING[string - 1] + fret });
        }
      });
      bar += span;
    }
  }
  return { notes, bars: bar };
}

export function parseChordSheet(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    if (/\[[A-G][^\]]*\]/.test(line) && !/^\s*\[(chorus|verse|bridge|intro|outro|solo|pre)/i.test(line)) {
      for (const m of line.matchAll(/\[([A-G][^\]\s]*)\]/g)) if (parseChord(m[1])) out.push(m[1]);
    } else if (isChordLine(line)) for (const t of chordTokens(line)) out.push(t.replace(/[*,|()]/g, ''));
  }
  return out;
}

export function songFromText(text: string, title: string, artist: string, bpm: number): Song {
  const kind = detectText(text.replace(/\[\/?(ch|tab)\]/g, ''));
  const clean = text.replace(/\r/g, '').replace(/\[\/?(ch|tab)\]/g, '');
  const base = { id: newId(), title, artist: artist || 'Pasted', kind: 'song' as const, source: 'text' as const, style: 'Imported', bpm, addedAt: Date.now() };
  if (kind === 'abc' && !parseAbc(clean).notes.length) throw new Error('That looks like ABC notation, but there are no notes in it.');
  if (kind === 'abc') return { ...abcSong(base.id, clean, { title: title || undefined, bpm }), ...base, title: title || parseAbc(clean).title };
  if (kind === 'tab') {
    const { notes } = parseTextTab(clean);
    if (!notes.length) throw new Error('Found tab lines but no fret numbers in them.');
    const secs = (notes.at(-1)!.start + 1) * (60 / bpm);
    return { ...base, level: guessLevel(new Set(notes.map((n) => n.start)).size / secs, Math.max(...notes.map((n) => n.fret))), tex: notesToTex(notes, { title, artist, bpm }) };
  }
  if (kind === 'chords') {
    const chords = parseChordSheet(clean).filter((c) => chordShape(c));
    if (!chords.length) throw new Error('No chords I know how to play in that text.');
    return { ...base, level: chords.some((c) => /^(F|B|Bm|F#|C#|G#|A#|Bb|Eb|Ab)/.test(c)) ? 3 : 2, sheet: clean.trim(), tex: strumTex(chords, { title, artist, bpm }) };
  }
  throw new Error('That doesn’t look like tab or chords. Paste the six-line tab, or lyrics with chord names above them.');
}

export function songFromRaw(raw: RawNote[], o: { title: string; bpm: number; chords?: { start: number; name: string }[] }): Song {
  const notes = assignFrets(toGuitarRange(raw));
  return { id: newId(), title: o.title, artist: 'My recording', kind: 'song', source: 'recording', style: 'Imported', level: 3, bpm: o.bpm, tex: notesToTex(notes, o), addedAt: Date.now() };
}
