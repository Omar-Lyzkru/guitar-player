/** Turns note lists into alphaTex, the text format the tab engine reads. */
import { type FretNote, type TabNote, chordShape, shapeNotes } from './music.ts';

export type ChordMark = { start: number; name: string };
export type TexOptions = {
  title: string; artist?: string; bpm: number; beats?: number; unit?: number;
  tuningName?: string; chords?: ChordMark[]; program?: number;
  /** Beats a minute in each bar, for a tab that follows a recording */
  tempos?: number[];
  track?: string;
};

const esc = (s: string) => s.replace(/\\/g, '').replace(/"/g, "'").replace(/\s+/g, ' ').trim();
// Lengths in 1/12ths of a quarter note, so both 16ths and triplets are whole numbers.
const Q = 12;
const STRAIGHT: [number, string, string][] = [
  [48, '1', ''], [36, '2', 'd'], [24, '2', ''], [18, '4', 'd'], [12, '4', ''], [9, '8', 'd'], [6, '8', ''], [3, '16', ''],
];
const TRIPLET: [number, string, string][] = [[8, '4', 'tu 3'], [4, '8', 'tu 3'], [2, '16', 'tu 3']];

type Seg = { from: number; to: number; notes: FretNote[] | null; first: boolean };

export function header(o: TexOptions) {
  const u = o.unit ?? 4, b = o.beats ?? 4;
  return `\\title "${esc(o.title)}"\n${o.artist ? `\\artist "${esc(o.artist)}"\n` : ''}\\tempo ${Math.round(o.bpm * 100) / 100}\n` +
    `\\track "${esc(o.track ?? 'Guitar')}" \\staff {tabs} \\instrument ${o.program ?? 25} \\ts (${b} ${u})\n`;
}

const joined = (bars: string[], o: TexOptions) => bars.map((b, i) => (o.tempos?.length ? `\\tempo ${Math.round((o.tempos[i] ?? o.tempos.at(-1)!) * 1000) / 1000} ${b}` : b)).join(' |\n');

/** bpm is always quarter notes per minute; start and dur are in quarter notes. */
export function notesToTex(notes: TabNote[], o: TexOptions): string {
  const barLen = Math.round(((o.beats ?? 4) * 4 * Q) / (o.unit ?? 4));
  // Choose straight 16ths or triplets for each beat, whichever fits what was played.
  const beatOf = (t: number) => Math.floor(t + 0.04);
  const byBeat = new Map<number, number[]>();
  for (const n of notes) {
    const b = beatOf(n.start);
    byBeat.set(b, [...(byBeat.get(b) ?? []), Math.max(0, n.start - b)]);
  }
  const grid = new Map<number, number>();
  for (const [b, xs] of byBeat) {
    const err = (g: number) => xs.reduce((s, x) => s + Math.abs(x * Q - Math.round((x * Q) / g) * g), 0) / xs.length;
    const triplet = err(4) < 0.35 && err(3) > 0.6;
    grid.set(b, triplet ? 4 : 3);
  }
  const snap = (t: number) => {
    const b = beatOf(t), g = grid.get(b) ?? 3;
    return b * Q + Math.round((Math.max(0, t - b) * Q) / g) * g;
  };

  const slices = new Map<number, { notes: FretNote[]; end: number }>();
  for (const n of notes) {
    const at = snap(n.start);
    const s = slices.get(at) ?? { notes: [], end: at };
    if (!s.notes.some((x) => x.string === n.string)) s.notes.push({ string: n.string, fret: n.fret });
    s.end = Math.max(s.end, at + Math.max(3, Math.round((n.dur * Q) / 3) * 3));
    slices.set(at, s);
  }
  const onsets = [...slices.keys()].sort((a, b) => a - b);
  const segs: Seg[] = [];
  let cursor = 0;
  onsets.forEach((at, i) => {
    if (at > cursor) segs.push({ from: cursor, to: at, notes: null, first: true });
    const next = onsets[i + 1] ?? Math.ceil((at + 1) / barLen) * barLen;
    const s = slices.get(at)!;
    // Small gaps ring through; only real silences become rests.
    const to = next - s.end <= Q ? next : Math.min(next, s.end);
    segs.push({ from: at, to, notes: s.notes, first: true });
    cursor = to;
  });
  const total = Math.max(barLen, Math.ceil(cursor / barLen) * barLen);
  if (cursor < total) segs.push({ from: cursor, to: total, notes: null, first: true });

  const isTrip = (t: number) => grid.get(Math.floor(t / Q)) === 4;
  const marks = [...(o.chords ?? [])].sort((a, b) => a.start - b.start).map((c) => ({ at: Math.round(c.start * Q), name: c.name }));
  const bars: string[][] = Array.from({ length: total / barLen }, () => []);
  for (const seg of segs) {
    let t = seg.from, first = seg.first;
    while (t < seg.to) {
      const barEnd = (Math.floor(t / barLen) + 1) * barLen;
      let end = Math.min(seg.to, barEnd);
      const trip = isTrip(t);
      if (trip) end = Math.min(end, (Math.floor(t / Q) + 1) * Q);
      else for (let b = Math.floor(t / Q) + 1; b * Q < end; b++) if (isTrip(b * Q)) { end = b * Q; break; }
      const len = end - t;
      const table = trip && len < Q ? TRIPLET : STRAIGHT;
      const hit = table.find(([l]) => l <= len) ?? table.at(-1)!;
      const props = [hit[2]];
      if (first || !seg.notes) {
        let name = '';
        while (marks.length && marks[0].at <= t) name = marks.shift()!.name;
        if (name) props.push(`ch "${esc(name)}"`);
      }
      const p = props.filter(Boolean).join(' ');
      const body = seg.notes
        ? seg.notes.length === 1
          ? `${first ? seg.notes[0].fret : '-'}.${seg.notes[0].string}`
          : `(${seg.notes.map((n) => `${first ? n.fret : '-'}.${n.string}`).join(' ')})`
        : 'r';
      bars[Math.floor(t / barLen)].push(`${body}.${hit[1]}${p ? `{${p}}` : ''}`);
      t += Math.min(hit[0], len);
      first = false;
    }
  }
  return header(o) + joined(bars.map((b) => b.join(' ')), o);
}

/** Strumming part for a chord progression: one entry per bar. */
export function strumTex(chords: string[], o: TexOptions, pattern: 'down' | 'pop' | 'half' | 'whole' = 'pop'): string {
  // pop = down, down-up, (miss) up-down-up
  const steps: [string, string][] = pattern === 'whole' ? [['1', 'sd']] : pattern === 'half' ? [['2', 'sd'], ['2', 'sd']] : pattern === 'down' ? [['4', 'sd'], ['4', 'sd'], ['4', 'sd'], ['4', 'sd']]
    : [['4', 'sd'], ['8', 'sd'], ['8', 'su'], ['r8', ''], ['8', 'su'], ['8', 'sd'], ['8', 'su']];
  const bars = chords.map((name) => {
    const shape = chordShape(name);
    const notes = shape ? shapeNotes(shape) : [];
    const body = `(${notes.map((n) => `${n.fret}.${n.string}`).join(' ')})`;
    return steps.map(([d, dir], i) => {
      if (d === 'r8' || !notes.length) return `r.${d.replace('r', '')}`;
      return `${body}.${d}{${dir}${i === 0 ? ` ch "${esc(name)}"` : ''}}`;
    }).join(' ');
  });
  return header(o) + bars.join(' |\n');
}

/** One strum on every beat, from a chord for each beat. '' is a beat of silence. */
export function beatsTex(chords: string[], o: TexOptions): string {
  const n = o.beats ?? 4, bars: string[] = [];
  let was = '';
  for (let b = 0; b < chords.length; b += n) bars.push(Array.from({ length: n }, (_, k) => {
    const name = chords[b + k] ?? '', shape = name && chordShape(name);
    if (!shape) return 'r.4';
    const mark = name !== was || k === 0;
    was = name;
    return `(${shapeNotes(shape).map((x) => `${x.fret}.${x.string}`).join(' ')}).4{sd${mark ? ` ch "${esc(name)}"` : ''}}`;
  }).join(' '));
  return header(o) + joined(bars, o);
}

/** Finger-picked chords. Pattern entries: 'b' = bass note of the chord, 1-6 = string number. */
export function pickTex(chords: string[], pattern: (number | 'b')[], dur: number, o: TexOptions): string {
  const bars = chords.map((name) => {
    const notes = shapeNotes(chordShape(name)!);
    const bass = notes.at(-1)!;
    return pattern.map((p, i) => {
      const n = p === 'b' ? bass : notes.find((x) => x.string === p) ?? notes[0];
      return `${n.fret}.${n.string}.${dur}${i === 0 ? `{ch "${name}"}` : ''}`;
    }).join(' ');
  });
  return header(o) + bars.join(' |\n');
}

/** Adds a second player with the tune, so your part has something to play along to. */
export function withTune(tex: string, tune: TabNote[], o: TexOptions): string {
  const bars = notesToTex(tune, { ...o, chords: [] }).slice(header(o).length);
  return `${tex}\n\\track "Tune" \\staff {tabs} \\instrument ${o.program ?? 27}\n${bars}`;
}
