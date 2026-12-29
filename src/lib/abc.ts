/** Reads ABC notation: the text format folk-tune collections like The Session use. */
import type { RawNote } from './music.ts';
import type { ChordMark } from './tex.ts';

export type AbcTune = {
  title: string; beats: number; unit: number; bpm: number; notes: RawNote[]; chords: ChordMark[]; pickup: number;
  /** Bars whose notes don't add up to the time signature */
  odd: number[];
};

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARPS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const TONIC: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1 };
const MODE: Record<string, number> = { '': 0, maj: 0, ion: 0, mix: -1, dor: -2, m: -3, min: -3, aeo: -3, phr: -4, loc: -5, lyd: 1 };

export function keySignature(k: string): Record<string, number> {
  const m = /^\s*([A-G])([#b]?)\s*([A-Za-z]*)/.exec(k);
  const acc: Record<string, number> = {};
  if (!m) return acc;
  const word = m[3].toLowerCase();
  const mode = word === 'm' ? 'm' : word.slice(0, 3);
  const n = TONIC[m[1]] + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) + (MODE[mode] ?? 0);
  if (n > 0) SHARPS.slice(0, n).forEach((s) => (acc[s] = 1));
  if (n < 0) [...SHARPS].reverse().slice(0, -n).forEach((s) => (acc[s] = -1));
  return acc;
}

type Bar = { notes: RawNote[]; chords: ChordMark[]; len: number; open: boolean; close: boolean; ending: number };

export function parseAbc(src: string, defaults: { title?: string; meter?: string; key?: string; bpm?: number } = {}): AbcTune {
  let title = defaults.title ?? 'Untitled', meter = defaults.meter ?? '4/4', key = defaults.key ?? 'C', unitLen = 0, bpm = defaults.bpm ?? 0;
  const body: string[] = [];
  for (const line of src.replace(/\r/g, '').split('\n')) {
    const h = /^([A-Za-z]):\s*(.*)$/.exec(line);
    if (h && !line.startsWith('|')) {
      const v = h[2].replace(/%.*/, '').trim();
      if (h[1] === 'T' && title === (defaults.title ?? 'Untitled')) title = v || title;
      if (h[1] === 'M') meter = v;
      if (h[1] === 'L') { const [a, b] = v.split('/').map(Number); unitLen = (4 * a) / (b || 1); }
      if (h[1] === 'K') key = v;
      if (h[1] === 'Q') { const q = /(\d+)\s*$/.exec(v); if (q) bpm = +q[1]; }
      continue;
    }
    body.push(line.replace(/%.*/, ''));
  }
  if (meter === 'C') meter = '4/4';
  if (meter === 'C|') meter = '2/2';
  const [beats, unit] = meter.split('/').map(Number);
  if (!unitLen) unitLen = beats / unit < 0.75 ? 0.25 : 0.5;

  const text = body.join(' ').replace(/![a-zA-Z0-9.<>()+]{2,12}!/g, '').replace(/!/g, ' ').replace(/\{[^}]*\}/g, '').replace(/\\/g, '');
  let sig = keySignature(key);
  let local: Record<string, number> = {};
  const bars: Bar[] = [];
  let bar: Bar = { notes: [], chords: [], len: 0, open: false, close: false, ending: 0 };
  let pos = 0, tuplet = 0, tupletRatio = 1, broken = 1, tie: RawNote[] = [];
  let i = 0;

  const flush = () => {
    if (pos > 1e-6) { bar.len = pos; bars.push(bar); }
    const carry = pos > 1e-6 ? { open: false, ending: 0 } : { open: bar.open, ending: bar.ending };
    bar = { notes: [], chords: [], len: 0, close: false, ...carry };
    pos = 0; local = {};
  };
  const length = () => {
    const m = /^(\d*)(\/*)(\d*)/.exec(text.slice(i))!;
    i += m[0].length;
    const num = m[1] ? +m[1] : 1;
    const den = m[2] ? (m[3] ? +m[3] : 2 ** m[2].length) : 1;
    return num / den;
  };
  const pitch = (): number | null => {
    const m = /^(\^\^|\^|__|_|=)?([A-Ga-g])([',]*)/.exec(text.slice(i));
    if (!m) return null;
    i += m[0].length;
    const L = m[2].toUpperCase();
    let oct = m[2] === L ? 0 : 1;
    for (const c of m[3]) oct += c === "'" ? 1 : -1;
    if (m[1]) local[L + oct] = m[1] === '=' ? 0 : m[1][0] === '^' ? m[1].length : -m[1].length;
    return 60 + LETTER[L] + 12 * oct + (local[L + oct] ?? sig[L] ?? 0);
  };
  const place = (midis: number[], len: number) => {
    let dur = len * unitLen * broken;
    broken = 1;
    if (tuplet > 0) { dur *= tupletRatio; tuplet--; }
    const br = /^\s*(>+|<+)/.exec(text.slice(i));
    if (br) {
      i += br[0].length;
      const f = 2 ** -br[1].length;
      dur *= br[1][0] === '>' ? 2 - f : f;
      broken = br[1][0] === '>' ? f : 2 - f;
    }
    const made: RawNote[] = [];
    for (const midi of midis) {
      const held = tie.find((t) => t.midi === midi);
      if (held) { held.dur += dur; made.push(held); }
      else { const n = { start: pos, dur, midi }; bar.notes.push(n); made.push(n); }
    }
    pos += dur;
    if (/^\s*-/.test(text.slice(i))) { i += /^\s*-/.exec(text.slice(i))![0].length; tie = made; } else tie = [];
  };

  while (i < text.length) {
    const rest = text.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^"([^"]*)"/.exec(rest))) {
      if (/^[A-G]/.test(m[1])) bar.chords.push({ start: pos, name: m[1] });
      i += m[0].length;
    } else if ((m = /^\[([A-Za-z]):([^\]]*)\]/.exec(rest))) {
      if (m[1] === 'K') sig = keySignature(m[2]);
      i += m[0].length;
    } else if ((m = /^(:*\|+[\]:]*|\|?\[\||::|:\||\[(?=\s*[12]))(?:\s*\[?\s*([12])(?![\d\/]))?/.exec(rest))) {
      // Any kind of bar line, with repeat dots and 1st/2nd endings.
      const t = m[1];
      if (t.startsWith(':')) bar.close = true;
      if (t === '::') bar.close = true;
      if (bar.close && pos <= 1e-6 && bars.length) { bars.at(-1)!.close = true; bar.close = false; }
      flush();
      if ((t.length > 1 && t.endsWith(':')) || t === '::') bar.open = true;
      if (m[2]) bar.ending = +m[2];
      i += m[0].length;
    } else if ((m = /^\((\d)(?::(\d)?(?::(\d)?)?)?/.exec(rest))) {
      const p = +m[1];
      const q = m[2] ? +m[2] : p === 3 || p === 6 ? 2 : p === 2 || p === 4 || p === 8 ? 3 : 2;
      tuplet = m[3] ? +m[3] : p; tupletRatio = q / p;
      i += m[0].length;
    } else if (rest[0] === '[' && /^\[[\^_=A-Ga-g]/.test(rest)) {
      i++;
      const ms: number[] = [];
      let inner = 1;
      while (i < text.length && text[i] !== ']') {
        const p = pitch();
        if (p === null) { i++; continue; }
        ms.push(p); inner = length();
      }
      i++;
      place(ms, inner * length());
    } else if (/^[zxZ]/.test(rest)) {
      const whole = rest[0] === 'Z';
      i++;
      const l = length();
      place([], whole ? (l * beats * 4) / unit / unitLen : l);
    } else if (/^[\^_=]*[A-Ga-g]/.test(rest)) {
      const p = pitch();
      if (p === null) i++; else place([p], length());
    } else i++;
  }
  flush();

  // Play the repeats out in full.
  const order: Bar[] = [];
  let from = 0;
  for (let b = 0; b < bars.length; b++) {
    if (bars[b].open) from = b;
    order.push(bars[b]);
    if (bars[b].close) {
      const second = bars[b + 1]?.ending === 2;
      for (let r = from; r <= b; r++) {
        if (second && bars[r].ending === 1) break;
        order.push(bars[r]);
      }
      from = b + 1;
    }
  }
  const full = (beats * 4) / unit;
  const pickup = order.length && order[0].len < full - 1e-3 ? order[0].len : 0;
  const notes: RawNote[] = [], chords: ChordMark[] = [];
  let t = pickup ? full - pickup : 0;
  for (const b of order) {
    for (const n of b.notes) notes.push({ ...n, start: t + n.start });
    for (const c of b.chords) chords.push({ ...c, start: t + c.start });
    t += b.len;
  }
  const odd = order.flatMap((b, n) => (Math.abs(b.len - full) > 1e-3 && !(n === 0 && pickup) ? [n + 1] : []));
  return { title, beats, unit, bpm: bpm || 100, notes, chords, pickup, odd };
}

/** Guitar music is written an octave higher than it sounds, so tunes usually drop an octave. */
export function toGuitarRange(notes: RawNote[]): RawNote[] {
  if (!notes.length) return notes;
  const low = Math.min(...notes.map((n) => n.midi)), high = Math.max(...notes.map((n) => n.midi));
  let shift = 0;
  while (low + shift - 12 >= 40 && high + shift > 71) shift -= 12;
  while (low + shift < 40) shift += 12;
  return notes.map((n) => ({ ...n, midi: n.midi + shift }));
}
