/**
 * Easier versions of any song. Works on the loaded score itself, so the written tab, the sound and the scoring
 * all follow. Notes keep their time and pitch: weak ones are left out, and hard chords get small shapes.
 */
import type * as AT from '@coderline/alphatab';
import { assignFrets, chordPitchClasses, chordShape, NAMES, parseChord, type ChordShape, type FretNote } from './music.ts';

/** 1 easy, 2 medium, 3 as written */
export type Way = 1 | 2 | 3;
export const WAYS: Record<Way, string> = { 1: 'Easy', 2: 'Medium', 3: 'Full' };
export type CapoTip = { fret: number; names: string[] };
export type Eased = { /** Where the capo goes on the neck, 0 for none */ capo: number; /** Chord shapes that differ from the usual ones */ shapes: Map<string, ChordShape>; /** A capo that would turn the barre chords into open ones */ tip: CapoTip | null };

const name2 = (root: number, quality: string) => NAMES[((root % 12) + 12) % 12] + quality;
/** The same chord moved up or down. Slash basses move along. */
export function moveChord(name: string, by: number): string {
  const c = parseChord(name);
  if (!c || !by) return name;
  const bass = /\/([A-G][#b]?)$/.exec(name), b = bass && parseChord(bass[1]);
  return name2(c.root + by, c.quality) + (b ? `/${name2(b.root + by, '')}` : '');
}

const BARRE = new Set(['F', 'B', 'Bm', 'F#m']);
const plain = (name: string) => { const c = parseChord(name); return c ? name2(c.root, c.quality) : name; };
/** Does this chord need a barre, or a reach past the open position? */
export function isHard(name: string): boolean {
  const s = chordShape(name);
  if (!s || BARRE.has(plain(name))) return !!s;
  return !s.frets.includes(0) || Math.max(...s.frets) > 4;
}
const fingersIn = (s: ChordShape) => new Set(s.fingers.filter((f) => f > 0)).size;

const little = new Map<string, ChordShape | null>();
/** A chord on the three or four thin strings, with as few fingers as possible. Sevenths and other extras become the plain chord. */
export function littleShape(name: string): ChordShape | null {
  const c = parseChord(name);
  if (!c) return null;
  const minor = /^m(?!aj)/.test(c.quality), q = /^(sus2|sus4|dim|aug)$/.test(c.quality) ? c.quality : c.quality === 'm7b5' ? 'dim' : minor ? 'm' : '';
  const key = name2(c.root, q), was = little.get(key);
  if (was !== undefined) return was;
  const pcs = chordPitchClasses(key);
  let best: ChordShape | null = null, low = Infinity;
  for (let d = -1; d <= 4; d++) for (let g = 0; g <= 5; g++) for (let b = 0; b <= 5; b++) for (let e = 0; e <= 5; e++) {
    const f = [d, g, b, e], midi = [50 + d, 55 + g, 59 + b, 64 + e].slice(d < 0 ? 1 : 0);
    if (!midi.every((m) => pcs.includes(m % 12)) || !pcs.every((p) => midi.some((m) => m % 12 === p))) continue;
    const down = f.filter((x) => x > 0);
    if (down.length && Math.max(...down) - Math.min(...down) > 2) continue;
    const fingers = fingering(f), cost = Math.max(0, ...fingers.map((x, i) => (f[i] > 0 ? x : 0))) + (down.length ? Math.max(...down) * 0.15 : 0) + (d >= 0 ? 0.3 : 0) + (d > 0 ? 0.5 : 0);
    if (cost < low) { low = cost; best = { name: key, frets: [-1, -1, ...f], fingers: [0, 0, ...(down.length === 1 ? f.map((x) => (x > 0 ? Math.min(x, 3) : 0)) : fingers)] }; }
  }
  // Same fingers as the full shape where it's just a corner of it, so moving up to the full one is easy.
  const full = chordShape(key);
  if (best && full && best.frets.every((f, i) => f < 0 || f === full.frets[i])) best = { ...best, fingers: full.fingers.map((x, i) => (best!.frets[i] < 0 ? 0 : x)) };
  little.set(key, best);
  return best;
}
/** Low string to high. One finger may lie across thin strings that share the lowest fret. */
function fingering(f: number[]): number[] {
  const out = f.map(() => 0), lo = Math.min(...f.filter((x) => x > 0), 99);
  let n = 0;
  if (f.at(-1) === lo) { n = 1; for (let i = f.length - 1; i >= 0 && f[i] === lo; i--) out[i] = 1; }
  for (let fret = lo; fret <= 12; fret++) f.forEach((x, i) => { if (x === fret && !out[i]) out[i] = ++n; });
  return out;
}
/** The shape an easier version uses for a chord. */
export function easyShape(name: string, way: Way): ChordShape | null {
  const full = chordShape(name);
  if (!full || way === 3) return full;
  if (way === 2) return isHard(name) ? littleShape(name) ?? full : full;
  return !isHard(name) && fingersIn(full) <= 2 ? full : littleShape(name) ?? full;
}

/** Names a chord from its notes: plain major and minor, and sevenths. */
export function nameChord(midis: number[]): string {
  const pcs = [...new Set(midis.map((m) => m % 12))].sort((a, b) => a - b), bass = Math.min(...midis) % 12;
  const same = (n: string) => { const c = chordPitchClasses(n); return c.length === pcs.length && c.every((x) => pcs.includes(x)); };
  for (const r of [bass, ...pcs]) for (const q of ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9']) if (same(NAMES[r] + q)) return NAMES[r] + q;
  return '';
}

/** The lowest capo that gets rid of most of the hard chords. */
export function capoFor(chords: Map<string, number>, taken = 0): CapoTip | null {
  const all = [...chords.values()].reduce((a, b) => a + b, 0), hard = (k: number) => [...chords].reduce((s, [n, w]) => s + (isHard(moveChord(n, -k)) ? w : 0), 0) / (all || 1), now = hard(0);
  if (now < 0.12) return null;
  let best = 0, low = now;
  for (let k = 1; k + taken <= 7; k++) { const h = hard(k) + k * 0.03; if (h < low - 0.001) { low = h; best = k; } }
  if (!best || hard(best) > now / 2) return null;
  const names = [...new Set([...chords.keys()].map((n) => moveChord(n, -best)))];
  return { fret: best + taken, names };
}

// ------------------------------------------------------------- the score

type Beat = AT.model.Beat;
type Spot = { beat: Beat; bar: number; voice: number; at: number; long: number; notes: (FretNote & { midi: number })[]; chord: string; worth: number };
/** Share of the picks to keep, and the most a second. */
const KEEP = { 1: [0.55, 1.6], 2: [0.76, 2.8] } as const;

/** How much a moment in the bar matters: the first beat most, places between beats least. The last step before a stronger place leads into it, so it counts a little more. */
export function weight(at: number, num: number, den: number): number {
  const beat = den === 8 && num % 3 === 0 && num > 3 ? 1440 : 3840 / den, beats = Math.round((num * 3840) / den / beat);
  const on = (step: number) => { const r = at % step; return Math.min(r, step - r) < 20; };
  if (at < 20) return 5;
  const half = beats % 2 === 0 ? beat * (beats / 2) : beat * beats;
  if (on(half)) return 4;
  if (on(beat)) return (at + beat) % (beat * beats) < 20 ? 3.2 : 3;
  const step = [beat / 2, beat / 3, beat / 4].find(on), third = step === beat / 3;
  return !step ? 1 : step === beat / 4 ? ((at + step) % beat < 20 ? 1.2 : 1) : (at + step) % (third ? beat : beat * 2) < 20 ? 2.2 : 2;
}
/** The cut-off that comes closest to the wanted share. One cut-off for the whole song keeps the rhythm the same in every bar. */
export function cutoff(worth: number[], share: number): number {
  const steps = [...new Set(worth)].sort((a, b) => a - b);
  let best = -Infinity, gap = Infinity;
  for (const s of steps) { const k = worth.filter((w) => w >= s).length / worth.length, d = Math.abs(k - share); if (d < gap - 1e-9) { gap = d; best = s; } }
  return best;
}

/** Changes one track of a score, in place. `Note` comes from the engine that loaded it. */
export function ease(score: AT.model.Score, track: number, way: 1 | 2, wantCapo: boolean, Note: new () => AT.model.Note, settings: AT.Settings): Eased {
  const staff = score.tracks[track]?.staves[0], none: Eased = { capo: staff?.capo ?? 0, shapes: new Map(), tip: null };
  if (!staff?.isStringed || staff.isPercussion || staff.tuning.length !== 6) return none;
  const tuning = [...staff.tuning], spots: Spot[] = [], S = (n: number) => 7 - n;
  let chord = '';
  const chordAt = new Map<number, string>();
  for (const bar of staff.bars) for (const v of bar.voices) for (const beat of v.beats) {
    if (beat.chord?.name && parseChord(beat.chord.name)) chordAt.set(bar.index * 1e6 + beat.playbackStart, chord = beat.chord.name);
    const fresh = beat.graceType === 0 ? beat.notes.filter((n) => !n.isTieDestination && !n.isDead) : [];
    if (!fresh.length) continue;
    const notes = fresh.map((n) => ({ string: S(n.string), fret: n.fret, midi: n.realValue - staff.capo }));
    const own = notes.length > 2 ? nameChord(notes.map((n) => n.midi)) : '';
    if (own && !(chord && chordPitchClasses(own).every((p) => chordPitchClasses(chord).includes(p)))) chord = own;
    const mb = score.masterBars[bar.index];
    spots.push({ beat, bar: bar.index, voice: v.index, at: beat.playbackStart, long: beat.playbackDuration, notes, chord, worth: weight(beat.playbackStart, mb.timeSignatureNumerator, mb.timeSignatureDenominator) + Math.min(1.5, Math.floor(beat.playbackDuration / 480) / 4) });
  }
  if (!spots.length) return none;

  // What kind of part is it? Strummed or picked chords can change shape. A tune can't.
  const strums = spots.filter((s) => s.notes.length > 2 && s.chord && new Set(s.notes.map((n) => n.midi % 12)).size > 2);
  const inShape = (s: Spot) => { const f = s.chord && chordShape(s.chord)?.frets; return !!f && s.notes.every((n) => f[6 - n.string] === n.fret); };
  const singles = spots.filter((s) => s.notes.length < 3), chordal = strums.length >= spots.length * 0.4, picked = !chordal && singles.filter(inShape).length >= spots.length * 0.9;
  const used = new Map<string, number>();
  for (const s of chordal ? strums : picked ? singles : []) used.set(plain(s.chord), (used.get(plain(s.chord)) ?? 0) + 1);
  let tip = capoFor(used, staff.capo);
  // Notes between the chords have to stay reachable above the capo.
  if (tip && chordal && spots.some((s) => !strums.includes(s) && !inShape(s) && s.notes.some((n) => n.midi < Math.min(...tuning) + tip!.fret - staff.capo))) tip = null;
  const up = wantCapo && tip ? tip.fret - staff.capo : 0, high = tuning.map((m) => m + up);

  // ------------------------------------------------------------- which ones stay
  const lead = new Map<number, number>();
  if (way === 1) for (const s of spots) lead.set(s.bar, Math.min(lead.get(s.bar) ?? 9, s.voice));
  const stay = way === 1 ? spots.filter((s) => s.voice === lead.get(s.bar)) : spots;
  const quarters = score.masterBars.reduce((n, mb) => n + mb.calculateDuration(false) / 960, 0), rate = stay.length / ((quarters * 60) / (score.tempo || 100));
  const worth = stay.map((s) => s.worth), at = (w: 1 | 2) => cutoff(worth, Math.min(KEEP[w][0], KEEP[w][1] / rate));
  let cut = rate < 0.7 ? -Infinity : at(way);
  // Easy should be easier than medium, as long as there's a tune left.
  if (way === 1 && cut === at(2)) { const more = Math.min(...worth.filter((w) => w > cut)); if (worth.filter((w) => w >= more).length >= worth.length * 0.3) cut = more; }
  const keep = new Set<Beat>(), full = new Set<number>();
  for (const s of stay) if (s.worth >= cut) { keep.add(s.beat); full.add(s.bar); }
  // Never empty a bar that had something in it.
  for (const s of [...stay].sort((a, b) => b.worth - a.worth)) if (!full.has(s.bar)) { keep.add(s.beat); full.add(s.bar); }

  // ------------------------------------------------------------- what they become
  const shapes = new Map<string, ChordShape>(), next = new Map<Beat, FretNote[]>();
  const loose: { s: Spot; notes: { midi: number }[] }[] = [];
  const shapeOf = (name: string) => { const s = easyShape(moveChord(name, -up), way); if (s) shapes.set(s.name, s); return s; };
  for (const s of spots) {
    if (!keep.has(s.beat)) continue;
    const pcs = new Set(s.notes.map((n) => n.midi % 12)), low = s.notes.reduce((a, b) => (b.midi < a.midi ? b : a)), top = s.notes.reduce((a, b) => (b.midi > a.midi ? b : a));
    const five = pcs.size === 2 && top.midi - low.midi <= 12 && s.notes.some((n) => n.midi - low.midi === 7);
    if (strums.includes(s)) {
      // Leave a chord alone when it's already easy, whatever way the song plays it.
      const own = nameChord(s.notes.map((n) => n.midi)), name = own || s.chord, sh = shapeOf(name);
      if (sh && !(way === 2 && !up && !isHard(name))) next.set(s.beat, sh.frets.map((fret, i) => ({ string: 6 - i, fret })).filter((n) => n.fret >= 0));
      continue;
    }
    if (up && inShape(s)) {
      const sh = chordShape(moveChord(s.chord, -up))!, old = chordShape(s.chord)!, bass = 6 - old.frets.findIndex((f) => f >= 0), first = 6 - sh.frets.findIndex((f) => f >= 0);
      const seen = new Set<number>();
      for (const n of s.notes) seen.add(n.string === bass ? first : sh.frets[6 - n.string] >= 0 ? n.string : first);
      next.set(s.beat, [...seen].map((string) => ({ string, fret: sh.frets[6 - string] })));
      continue;
    }
    if (up) { loose.push({ s, notes: s.notes }); continue; }
    if (five && s.notes.length > 1) { next.set(s.beat, way === 1 ? [low] : [...s.notes].sort((a, b) => a.midi - b.midi).slice(0, 2)); continue; }
    if (way === 1 && s.notes.length > 1) { loose.push({ s, notes: [top] }); continue; }
    if (way === 1) loose.push({ s, notes: s.notes });
  }
  // Bends turn into the note they reach, so the tune stays right.
  const bent = (b: Beat) => { const n = b.notes.find((x) => x.hasBend && !x.isTieDestination); return n ? Math.round(Math.max(...n.bendPoints!.map((p) => p.value)) / 2) : 0; };
  // The tune moves down to the first frets where it fits there.
  const reach = up ? 12 : 4, fits = loose.flatMap(({ s, notes }, i) => (notes.every((n) => n.midi + bent(s.beat) <= high[0] + reach && n.midi >= Math.min(...high)) ? notes.map((n) => ({ start: i, dur: 1, midi: n.midi + bent(s.beat) })) : []));
  const placed = new Map<number, FretNote[]>(), far = new Set<number>(), here = new Set(fits.map((f) => f.start));
  // One hand position to a bar: move all of it down, or none.
  loose.forEach(({ s }, i) => { if (!here.has(i)) far.add(s.bar); });
  for (const n of assignFrets(fits, high, reach)) placed.set(n.start, [...(placed.get(n.start) ?? []), { string: n.string, fret: n.fret }]);
  loose.forEach(({ s, notes }, i) => {
    const now = notes.map((n) => ({ string: (n as Spot['notes'][number]).string, fret: (n as Spot['notes'][number]).fret + bent(s.beat) }));
    const high = loose.some((o) => o.s.bar === s.bar && o.notes.some((n) => (n as Spot['notes'][number]).fret > 4)), special = s.beat.notes.some((n) => n.isHarmonic);
    if (!special && placed.has(i) && (up || (high && !far.has(s.bar)))) next.set(s.beat, placed.get(i)!);
    else if (notes.length < s.notes.length || bent(s.beat)) next.set(s.beat, now);
  });
  for (const s of spots) if (way === 2 && keep.has(s.beat) && !next.has(s.beat) && bent(s.beat)) next.set(s.beat, s.notes.map((n) => ({ string: n.string, fret: n.fret + (s.beat.notes.find((x) => S(x.string) === n.string)?.hasBend ? bent(s.beat) : 0) })));

  // ------------------------------------------------------------- write it back
  const put = (beat: Beat, list: FretNote[], tied: boolean) => {
    for (const n of [...beat.notes]) beat.removeNote(n);
    for (const x of [...list].sort((a, b) => b.string - a.string)) { const n = new Note(); n.string = S(x.string); n.fret = x.fret; n.isTieDestination = tied; beat.addNote(n); }
  };
  for (const bar of staff.bars) for (const v of bar.voices) if (v.beats.some((b) => b.graceType !== 0)) v.beats = v.beats.filter((b) => b.graceType === 0);
  const ring = new Map<number, FretNote[] | null>();
  for (const bar of staff.bars) for (const v of bar.voices) {
    const quiet = way === 1 && lead.has(bar.index) && lead.get(bar.index) !== v.index;
    for (const beat of v.beats) {
      const hold = ring.get(v.index), rest = !beat.notes.length;
      if (quiet) { put(beat, [], false); beat.isEmpty = true; ring.set(v.index, null); }
      else if (rest) ring.set(v.index, null);
      else if (keep.has(beat)) {
        if (next.has(beat)) put(beat, next.get(beat)!, false);
        else for (const n of beat.notes.filter((x) => x.isTieDestination || x.isDead)) beat.removeNote(n);
        ring.set(v.index, beat.notes.map((n) => ({ string: S(n.string), fret: n.fret })));
      } else put(beat, hold ?? [], !!hold); // left out: the last one rings on
      tidy(beat, way, keep);
    }
  }
  if (up) staff.capo += up;
  if (staff.chords) for (const c of staff.chords.values()) {
    const s = chordal ? shapeOf(c.name) : up ? chordShape(moveChord(c.name, -up)) : null;
    if (s) { c.name = s.name; c.strings = [...s.frets].reverse(); c.firstFret = 1; c.barreFrets = []; }
  }
  score.tracks[track].finish(settings, new Map());
  return { capo: staff.capo, shapes, tip };
}

/** Takes off bends, slides and other extras, and every link the engine worked out from the notes that were there before. */
function tidy(beat: Beat, way: 1 | 2, keep: Set<Beat>) {
  const b = beat as any;
  b.effectSlurOrigin = b.effectSlurDestination = null; b.isEffectSlurOrigin = false; b.whammyBarPoints = null; b.maxWhammyPoint = b.minWhammyPoint = null; b.whammyBarType = 0; b.isContinuedWhammy = false;
  b.tremoloPicking = undefined; b.fade = 0; b.vibrato = 0; b.tap = b.slap = b.pop = b.deadSlapped = false;
  if (beat.notes.length < 2) b.brushType = 0;
  for (const note of beat.notes) {
    const n = note as any, to = n.hammerPullDestination ?? n.slideTarget, from = n.hammerPullOrigin ?? n.slideOrigin;
    // Medium keeps a hammer-on or slide when both of its notes are still there.
    const whole = way === 2 && (!to || (keep.has(to.beat) && to.beat.notes.includes(to))) && (!from || (keep.has(from.beat) && from.beat.notes.includes(from)));
    n.effectSlur = n.effectSlurSegment = null; n.effectSlurOrigin = n.effectSlurDestination = null; n.hasEffectSlur = n.isEffectSlurOrigin = false;
    n.tieOrigin = n.tieDestination = null; n.bendType = 0; n.bendPoints = null; n.maxBendPoint = null; n.isContinuedBend = false;
    n.slurOrigin = n.slurDestination = null; n.isSlurDestination = false; n.trillValue = -1; n.slideInType = 0; n.vibrato = way === 2 ? n.vibrato : 0;
    if (!whole) { n.isHammerPullOrigin = false; n.hammerPullOrigin = n.hammerPullDestination = null; n.slideOutType = 0; n.slideTarget = n.slideOrigin = null; }
    if (way === 1) n.isPalmMute = n.isStaccato = false;
  }
}

/** Is it time for the next version up, or a step down? */
export function nextWay(way: Way, acc: number | null, speed: number): Way {
  if (acc === null) return way;
  if (way < 3 && acc >= 0.85 && speed >= 0.95) return (way + 1) as Way;
  if (way > 1 && acc < 0.5) return (way - 1) as Way;
  return way;
}
