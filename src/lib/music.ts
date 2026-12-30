/** Pitch helpers, chord shapes, and the "where do my fingers go" logic. */

/** Standard tuning. Index 0 is string 1 (thin, high E), index 5 is string 6 (thick, low E). */
export const TUNING = [64, 59, 55, 50, 45, 40];
export const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const STRING_COLORS = ['#b678f2', '#3ecb7c', '#ff9440', '#41a8ff', '#ffd23f', '#ff5a4d'];

export const noteName = (midi: number) => NAMES[((Math.round(midi) % 12) + 12) % 12];
/** What A is tuned to. Changed on the Customize screen. */
let a4 = 440;
export const setA4 = (hz: number) => { a4 = hz; };
export const midiToHz = (m: number) => a4 * 2 ** ((m - 69) / 12);
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / a4);

/** string: 1 = high E … 6 = low E */
export type FretNote = { string: number; fret: number };
export type RawNote = { start: number; dur: number; midi: number };
export type TabNote = RawNote & FretNote;

// ---------------------------------------------------------------- chords

export type ChordShape = {
  name: string;
  /** Low E to high E. -1 = muted. */
  frets: number[];
  /** Low E to high E. 0 = no finger. 1 index … 4 pinky. */
  fingers: number[];
};

const OPEN: Record<string, [string, string]> = {
  C: ['x32010', '032010'], D: ['xx0232', '000132'], E: ['022100', '023100'], G: ['320003', '210003'],
  A: ['x02220', '001230'], Am: ['x02210', '002310'], Em: ['022000', '023000'], Dm: ['xx0231', '000231'],
  F: ['133211', '134211'], Bm: ['x24432', '013421'], B: ['x24442', '012341'], 'F#m': ['244222', '134111'],
  C7: ['x32310', '032410'], D7: ['xx0212', '000213'], E7: ['020100', '020100'], G7: ['320001', '320001'],
  A7: ['x02020', '002030'], B7: ['x21202', '021304'],
  Am7: ['x02010', '002010'], Em7: ['022030', '023040'], Dm7: ['xx0211', '000211'],
  Cmaj7: ['x32000', '032000'], Fmaj7: ['xx3210', '003210'], Gmaj7: ['320002', '310002'], Amaj7: ['x02120', '002130'], Dmaj7: ['xx0222', '000123'],
  Dsus4: ['xx0233', '000134'], Dsus2: ['xx0230', '000130'], Asus4: ['x02230', '001240'], Asus2: ['x02200', '001200'], Esus4: ['022200', '023400'],
  Cadd9: ['x32030', '032040'], G5: ['355xxx', '134000'], A5: ['x022xx', '001200'], E5: ['022xxx', '012000'], D5: ['xx023x', '000120'],
};

const FLAT: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };

export function parseChord(name: string): { root: number; quality: string } | null {
  const m = /^([A-G][#b♯♭]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(name.trim());
  if (!m) return null;
  const rootName = m[1].replace('♯', '#').replace('♭', 'b');
  const root = NAMES.indexOf(FLAT[rootName] ?? rootName);
  if (root < 0) return null;
  let q = m[2].replace(/^min/i, 'm').replace(/^-/, 'm').replace(/^(maj|M)$/, '').replace(/^(M7|Δ)$/, 'maj7').replace(/[()]/g, '');
  if (!/^(|m|5|6|7|9|11|13|m6|m7|m9|maj7|maj9|m7b5|dim7?|aug|\+|sus2|sus4|sus|7sus4|add9|2|4|6\/9|7#9|7b9|°)$/.test(q)) return null;
  if (q === 'sus') q = 'sus4';
  if (q === '+') q = 'aug';
  if (q === '°') q = 'dim';
  return { root, quality: q };
}

const FORMULA: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '5': [0, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 2, 4, 7], dim: [0, 3, 6], aug: [0, 4, 8], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9],
};

export function chordPitchClasses(name: string): number[] {
  const c = parseChord(name);
  if (!c) return [];
  const f = FORMULA[c.quality] ?? (c.quality.startsWith('m') && !c.quality.startsWith('maj') ? FORMULA.m : FORMULA['']);
  return f.map((i) => (c.root + i) % 12);
}

const digits = (s: string) => [...s].map((c) => (c === 'x' ? -1 : parseInt(c, 10)));

/** A playable shape for any chord name: open shapes first, then movable barre shapes. */
export function chordShape(name: string): ChordShape | null {
  const c = parseChord(name);
  if (!c) return null;
  const key = NAMES[c.root] + c.quality;
  const open = OPEN[key];
  if (open) return { name, frets: digits(open[0]), fingers: digits(open[1]) };
  const eFret = (c.root - 4 + 12) % 12 || 12;
  const aFret = (c.root - 9 + 12) % 12 || 12;
  const minor = c.quality.startsWith('m') && !c.quality.startsWith('maj');
  const seven = /^m?7/.test(c.quality);
  const build = (base: number, rel: string, fingers: string) => ({
    name, frets: digits(rel).map((f) => (f < 0 ? -1 : f + base)), fingers: digits(fingers),
  });
  if (c.quality === '5') return eFret <= aFret ? build(eFret, '022xxx', '134000') : build(aFret, 'x022xx', '013400');
  if (c.quality === 'maj7') return build(aFret, 'x02120', '013241');
  if (c.quality === 'sus4') return build(aFret, 'x02230', '012341');
  if (c.quality === 'sus2') return build(aFret, 'x02200', '013411');
  if (c.quality === 'dim' || c.quality === 'm7b5') return build(aFret, 'x0121x', '012430');
  if (eFret <= aFret) {
    if (minor) return seven ? build(eFret, '020000', '131111') : build(eFret, '022000', '134111');
    return seven ? build(eFret, '020100', '131211') : build(eFret, '022100', '134211');
  }
  if (minor) return seven ? build(aFret, 'x02010', '013121') : build(aFret, 'x02210', '013421');
  return seven ? build(aFret, 'x02020', '013141') : build(aFret, 'x02220', '012341');
}

/** Shape → notes on the neck (string 1 = high E). */
export const shapeNotes = (s: ChordShape): FretNote[] =>
  s.frets.map((fret, i) => ({ string: 6 - i, fret })).filter((n) => n.fret >= 0).reverse();

// ---------------------------------------------------------------- choosing strings and frets

type Slice = { notes: RawNote[] };
type Option = { frets: FretNote[]; cost: number; anchor: number | null };

function sliceOptions(midis: number[], tuning: number[], maxFret: number): Option[] {
  const out: Option[] = [];
  const pick: FretNote[] = [];
  const sorted = [...midis].sort((a, b) => b - a);
  const walk = (i: number) => {
    if (i === sorted.length) {
      const fretted = pick.filter((n) => n.fret > 0).map((n) => n.fret);
      const lo = fretted.length ? Math.min(...fretted) : 0;
      const hi = fretted.length ? Math.max(...fretted) : 0;
      if (hi - lo > 4) return;
      out.push({
        frets: [...pick],
        anchor: fretted.length ? lo : null,
        cost: lo * 0.12 + (hi - lo) * 0.45 + (hi > 12 ? 2 : 0) + fretted.length * 0.05,
      });
      return;
    }
    for (let s = 0; s < tuning.length; s++) {
      const fret = sorted[i] - tuning[s];
      if (fret < 0 || fret > maxFret || pick.some((p) => p.string === s + 1)) continue;
      pick.push({ string: s + 1, fret });
      walk(i + 1);
      pick.pop();
    }
  };
  walk(0);
  return out.sort((a, b) => a.cost - b.cost).slice(0, 14);
}

/**
 * Turn plain pitches into string + fret choices a hand can actually play.
 * Finds the path through all options with the least stretching and jumping.
 */
export function assignFrets(notes: RawNote[], tuning = TUNING, maxFret = 15): TabNote[] {
  const lowest = Math.min(...tuning), highest = Math.max(...tuning) + maxFret;
  const slices: Slice[] = [];
  for (const n of [...notes].sort((a, b) => a.start - b.start || b.midi - a.midi)) {
    let midi = n.midi;
    while (midi < lowest) midi += 12;
    while (midi > highest) midi -= 12;
    const last = slices.at(-1);
    if (last && Math.abs(last.notes[0].start - n.start) < 1e-3) {
      if (last.notes.length < 6 && !last.notes.some((x) => x.midi === midi)) last.notes.push({ ...n, midi });
    } else slices.push({ notes: [{ ...n, midi }] });
  }
  type Node = { opt: Option; total: number; anchor: number; prev: Node | null; slice: Slice };
  let layer: Node[] = [];
  for (const slice of slices) {
    let opts = sliceOptions(slice.notes.map((n) => n.midi), tuning, maxFret);
    while (!opts.length && slice.notes.length > 1) {
      // Not playable as one grab: drop an inner note, keep melody and bass.
      slice.notes.splice(Math.min(1, slice.notes.length - 1), 1);
      opts = sliceOptions(slice.notes.map((n) => n.midi), tuning, maxFret);
    }
    if (!opts.length) continue;
    layer = opts.map((opt) => {
      let best: Node | null = null, bestTotal = opt.cost, anchor = opt.anchor ?? 1;
      for (const p of layer) {
        const to = opt.anchor ?? p.anchor;
        const jump = Math.max(0, Math.abs(to - p.anchor) - 1);
        const total = p.total + opt.cost + jump * 0.55;
        if (!best || total < bestTotal) { best = p; bestTotal = total; anchor = to; }
      }
      return { opt, total: bestTotal, anchor, prev: best, slice };
    });
  }
  const out: TabNote[] = [];
  let node = layer.length ? layer.reduce((a, b) => (b.total < a.total ? b : a)) : null;
  while (node) {
    for (const f of node.opt.frets) {
      const midi = tuning[f.string - 1] + f.fret;
      const src = node.slice.notes.find((n) => n.midi === midi)!;
      out.push({ ...src, ...f });
    }
    node = node.prev;
  }
  return out.reverse().sort((a, b) => a.start - b.start || a.string - b.string);
}

// ---------------------------------------------------------------- choosing fingers

/** Fingers (1-4) for a group of notes played together, given where the hand sits. */
export function chordFingers(notes: FretNote[], handFret = 0): number[] {
  const frets = Array(6).fill(-1);
  for (const n of notes) if (n.string <= 6) frets[6 - n.string] = n.fret;
  const key = frets.map((f) => (f < 0 ? 'x' : f.toString(36))).join('');
  for (const [shape, fingers] of Object.values(OPEN)) {
    if (shape === key || (notes.length >= 3 && [...key].every((c, i) => c === 'x' || c === shape[i]))) {
      return notes.map((n) => (n.fret ? +fingers[6 - n.string] : 0));
    }
  }
  const fretted = notes.filter((n) => n.fret > 0);
  if (!fretted.length) return notes.map(() => 0);
  const lo = Math.min(...fretted.map((n) => n.fret));
  if (fretted.length === 1) {
    const base = handFret && lo >= handFret && lo <= handFret + 4 ? handFret : lo;
    return notes.map((n) => (n.fret ? Math.min(4, n.fret - base + 1) : 0));
  }
  const order = [...fretted].sort((a, b) => a.fret - b.fret || b.string - a.string);
  const barre = fretted.length > 4;
  const map = new Map<FretNote, number>();
  let last = 0;
  for (const n of order) {
    if (barre && n.fret === lo) { map.set(n, 1); last = 1; continue; }
    last = Math.min(4, Math.max(last + 1, Math.min(4, n.fret - lo + 1)));
    map.set(n, last);
  }
  return notes.map((n) => map.get(n) ?? 0);
}

/** Finger numbers for a whole piece: groups notes into hand positions, then assigns fingers. */
export function assignFingers(groups: FretNote[][]): number[][] {
  const out: number[][] = [];
  let i = 0;
  while (i < groups.length) {
    let lo = Infinity, hi = -Infinity, j = i;
    for (; j < groups.length; j++) {
      const f = groups[j].filter((n) => n.fret > 0).map((n) => n.fret);
      if (!f.length) continue;
      const nlo = Math.min(lo, ...f), nhi = Math.max(hi, ...f);
      if (nhi - nlo > 3 && lo !== Infinity) break;
      lo = nlo; hi = nhi;
    }
    // In open position the index finger covers fret 1 even if fret 1 isn't used.
    const hand = lo === Infinity ? 1 : hi <= 4 ? 1 : lo;
    for (; i < j; i++) out.push(chordFingers(groups[i], hand));
  }
  return out;
}
