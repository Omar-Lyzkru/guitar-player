/** Did you play it? Compares what the mic hears with the notes that are due. */
import { chordMatch, isChord } from './pitch.ts';
import type { MicFrame } from './mic.ts';
import { NAMES, type FretNote } from './music.ts';

/** What the left or right hand does to a note besides fretting it: hammer-on, pull-off, slide, bend, vibrato, palm mute. */
export type Trick = 'h' | 'p' | 's' | 'b' | 'v' | 'm';
export type StageNote = FretNote & { midi: number; finger: number; trick?: Trick; /** How far a bend goes, in frets */ bend?: number };
/** Everything picked at the same moment. t and dur are seconds at normal speed. */
export type Group = { i: number; t: number; dur: number; tick: number; bar: number; notes: StageNote[]; chord?: string };
export type Verdict = 'hit' | 'miss' | null;

/** One pick the mic heard, and what was in it. t is its place in the song. */
type Pick = { t: number; attack: number; at: number; used: boolean; said: boolean; votes: Map<number, number>; reads: number; chroma: Float32Array; frames: number; /** The chord it was accepted for */ chord?: number };
/** Why a note or chord didn't count. */
export type Slip = { i: number } & (
  | { kind: 'silent' | 'early' | 'late' | 'unsure' }
  /** Another note. `spot` is where it most likely was. */
  | { kind: 'note'; midi: number; spot: FretNote | null }
  /** Strings that didn't sound, or the chord it sounded like instead */
  | { kind: 'chord'; dead: number[]; like: string }
);

const EARLY = 0.16, LATE = 0.2;
/** Seconds after the last moment to play it that the sound may still be recognised */
const HEAR = 0.16;
const CHORD_WAIT = 75, CHORD_HOLD = 4;
/** How far above a ringing string its strong overtones are */
const HIDES = [12, 19, 24, 28, 31];
const OVERTONES = [19, 24, 28, 31, 34, 36];

/** Decides whether a strum is a certain chord. Chords share notes, so one lucky moment isn't enough: it has to hold. */
export class ChordEar {
  private runs = new Map<string, { at: number; attack: number; n: number }>();
  /** again: this same chord was just played. Its notes never stopped, so the whole sound counts, not only what's new.
   * The same goes for two-string chords, which have so little to go on. */
  hears(f: MicFrame, pcs: number[], again = false): boolean {
    // Low strings blur together at first, so give a chord a moment to ring.
    if (f.at - f.attackAt < CHORD_WAIT) return false;
    const key = [...new Set(pcs)].sort().join(), was = this.runs.get(key);
    if (was?.at === f.at) return was.n >= CHORD_HOLD;
    const n = isChord(f.freshChroma, pcs) || ((again || pcs.length === 2) && isChord(f.chroma, pcs)) ? (was?.attack === f.attacks ? was.n : 0) + 1 : 0;
    this.runs.set(key, { at: f.at, attack: f.attacks, n });
    return n >= CHORD_HOLD;
  }
}

/** Below this share of the loudest note, a string isn't really sounding. */
export const DEAD = 0.05;
/** Strings of a chord that can't be heard. A note that two strings share only counts as missing when neither gives it. */
export function deadStrings(notes: StageNote[], chroma: Float32Array): number[] {
  return notes.filter((n) => chroma[n.midi % 12] < DEAD).map((n) => n.string);
}
/** The plain major or minor chord this sounds like, when it clearly isn't the one asked for. */
function soundsLike(chroma: Float32Array, pcs: number[]): string {
  const mine = chordMatch(chroma, pcs);
  let best = '', top = Math.max(0.5, mine + 0.12);
  for (let r = 0; r < 12; r++) for (const [kind, third] of [['', 4], ['m', 3]] as const) {
    const o = [r, (r + third) % 12, (r + 7) % 12], v = chordMatch(chroma, o);
    if (v > top && !o.every((x) => pcs.includes(x)) && isChord(chroma, o)) { top = v; best = NAMES[r] + kind; }
  }
  return best;
}
/** Where a wrong note most likely was: a fret or two along the same string, or the string next door. */
function spotOf(want: StageNote, midi: number): FretNote | null {
  const off = midi - want.midi;
  // Strings are five frets apart, except the B string, which is four above G.
  const door = [1, -1].map((d) => { const string = want.string + d, gap = Math.min(string, want.string) === 2 ? 4 : 5; return { string, fret: want.fret + off + d * gap }; }).filter((x) => x.string >= 1 && x.string <= 6 && x.fret >= 0);
  if (Math.abs(off) >= 4) { const same = door.find((x) => x.fret === want.fret); if (same) return same; }
  if (Math.abs(off) <= 4 && want.fret + off >= 0) return { string: want.string, fret: want.fret + off };
  return door.find((x) => Math.abs(x.fret - want.fret) <= 2) ?? null;
}

export class Judge {
  verdict: Verdict[];
  /** For each note that didn't count: what the mic heard instead */
  slips: (Slip | null)[];
  /** Chords that did count, and the strings that stayed quiet in them */
  quiet: { i: number; dead: number[] }[] = [];
  /** Bends that were picked right, and how far they got, in frets */
  bends: { i: number; got: number; want: number; done: boolean }[] = [];
  private picks: Pick[] = [];
  combo = 0; bestCombo = 0; hits = 0; misses = 0;
  /** Seconds, real time. Negative = early. */
  timing: number[] = [];
  /**
   * Seconds this computer takes to get sound in, on top of the delay already removed. Every setup differs,
   * so it's learned from the notes you hit, a little at a time.
   */
  lag = 0;
  private usedAttack = 0;
  private lastMidi = -1;
  private next = 0;
  private chords = new ChordEar();
  /** How strongly the last few right notes came through */
  private usual: number[] = [];
  /** The note ringing now, and since when */
  private held = -1; private heldSince = 0;

  /** slack: 1 is normal, more forgives more. */
  private groups: Group[];
  private slack: number;
  constructor(groups: Group[], slack = 1) { this.groups = groups; this.slack = slack; this.verdict = groups.map(() => null); this.slips = groups.map(() => null); }

  /** Forget everything between two times, so a loop can be judged again. */
  rewind(from: number, to: number, attacks: number) {
    this.groups.forEach((g, i) => { if (g.t >= from - 0.01 && g.t < to) { this.verdict[i] = null; this.slips[i] = null; } });
    this.picks = [];
    this.next = Math.max(0, this.groups.findIndex((g) => g.t >= from - 0.01));
    this.usedAttack = attacks; this.lastMidi = -1;
  }

  /** from, to: the earliest and latest moment (performance.now) this could have been played. Older sound is a leftover. */
  sounds(g: Group, f: MicFrame, from = -Infinity, to = Infinity): boolean {
    const fresh = f.attacks > this.usedAttack && f.attackAt >= from && f.attackAt <= to;
    if (g.notes.length > 1) {
      const pcs = (x?: Group) => [...new Set(x?.notes.map((n) => n.midi % 12))].sort((a, b) => a - b), mine = pcs(g);
      return fresh && this.chords.hears(f, mine, pcs(this.groups[g.i - 1]).join() === mine.join());
    }
    const want = g.notes[0].midi, up = (f.fresh[0]?.midi ?? -99) - want, bend = g.notes[0].bend ?? 0;
    // A bend can be on its way up before it's heard.
    if (bend && fresh && f.pitch && f.pitch.clarity > 0.85 && f.pitch.midi > want - 0.5 && f.pitch.midi < want + bend + 0.6) return true;
    // The note just picked, with whatever was still ringing taken out.
    if (fresh && (up === 0 || up === 12)) return true;
    if (fresh && f.at - f.attackAt >= 85 && this.hidden(g, f)) return true;
    if (!f.pitch || f.pitch.clarity < 0.8) return false;
    const d = Math.abs(f.pitch.midi - want);
    if (d > 0.5 && Math.abs(d - 12) > 0.3) return false;
    // The same string again: its low part never stopped, so the pick mostly adds overtones.
    if (fresh && OVERTONES.includes(up)) return true;
    // A note that slid or was hammered into has no new pick, but its pitch must be new, and stay.
    return this.heldSince >= from && f.at - this.heldSince >= 25 && f.at <= to && (fresh || want !== this.lastMidi);
  }

  /**
   * Every part of this note can sit inside a lower one that's still ringing, so picking it adds next to nothing.
   * A wrong note would stand out. Only trusted once a few notes have come through clearly.
   */
  private hidden(g: Group, f: MicFrame): boolean {
    const want = g.notes[0].midi, top = f.fresh[0]?.strength;
    if (!top || this.usual.length < 4) return false;
    if (top > (this.usual.reduce((s, v) => s + v, 0) / this.usual.length) * 0.5) return false;
    for (let i = g.i - 1; i >= 0 && i >= g.i - 5; i--)
      if (this.verdict[i] === 'hit' && this.groups[i].notes.some((n) => HIDES.includes(want - n.midi))) return true;
    return false;
  }

  /** Keeps a short memory of every pick, so a miss can be explained. */
  private note(t: number, speed: number, f: MicFrame) {
    let p = this.picks.at(-1);
    if (p?.attack !== f.attacks) {
      if (!f.attacks || f.at - f.attackAt > 500) return;
      this.picks = [...this.picks.slice(-23), p = { t: t - ((f.at - f.attackAt) / 1000) * speed, attack: f.attacks, at: f.attackAt, used: f.attacks <= this.usedAttack, said: false, votes: new Map(), reads: 0, chroma: new Float32Array(12), frames: 0 }];
    }
    const b = this.bends.at(-1), g = b && !b.done ? this.groups[b.i] : null;
    if (b && g) {
      const base = g.notes[0].midi, next = this.groups[b.i + 1];
      if (f.pitch && f.pitch.clarity > 0.85 && Math.abs(f.pitch.midi - base) < b.want + 1) b.got = Math.max(b.got, f.pitch.midi - base);
      if (b.got >= b.want - 0.35 || t > g.t + g.dur + 0.1 || (next && t >= next.t - 0.02) || f.attacks > this.usedAttack) b.done = true;
    }
    const age = f.at - f.attackAt;
    if (age < 60 || age > 320) return;
    const vote = (m: number, w: number) => { p!.votes.set(m, (p!.votes.get(m) ?? 0) + w); p!.reads += w; };
    if (f.fresh[0]) vote(f.fresh[0].midi, 1);
    if (f.pitch && f.pitch.clarity > 0.9) vote(Math.round(f.pitch.midi), 1);
    f.chroma.forEach((v, i) => { p!.chroma[i] += v; });
    // A chord can count with a string missing. Once it has rung a moment, note which.
    if (++p.frames === 12 && p.chord !== undefined) this.quiet.push({ i: p.chord, dead: deadStrings(this.groups[p.chord].notes, this.chromaIn(p)) });
  }
  private chromaIn(p: Pick) { const top = Math.max(...p.chroma) || 1; return p.chroma.map((v) => v / top); }

  /** What was in this pick, held against what should have been. */
  private compare(i: number, p: Pick, speed: number): Slip {
    const g = this.groups[i], off = (p.t - g.t) / speed, timing = (): Slip => ({ i, kind: Math.abs(off) < 0.12 ? 'unsure' : off < 0 ? 'early' : 'late' });
    if (g.notes.length > 1) {
      if (p.frames < 4) return { i, kind: 'unsure' };
      const c = this.chromaIn(p), pcs = [...new Set(g.notes.map((n) => n.midi % 12))], dead = deadStrings(g.notes, c), like = soundsLike(c, pcs);
      return like || dead.length ? { i, kind: 'chord', dead: dead.length < g.notes.length ? dead : [], like } : timing();
    }
    const [midi, n] = [...p.votes].reduce((a, b) => (b[1] > a[1] ? b : a), [-1, 0]), want = g.notes[0];
    // Only speak up when the reading is steady.
    if (n < 4 || n < p.reads * 0.6) return { i, kind: 'unsure' };
    if ((midi - want.midi) % 12 === 0) return midi === want.midi ? timing() : { i, kind: 'unsure' };
    if (OVERTONES.includes(midi - want.midi)) return { i, kind: 'unsure' };
    return { i, kind: 'note', midi, spot: spotOf(want, midi) };
  }
  private explain(i: number, speed: number): Slip {
    const g = this.groups[i], gap = (k: number) => (this.groups[k] ? (Math.abs(this.groups[k].t - g.t) / speed) * 0.6 : 1);
    const near = this.picks.filter((p) => !p.used && (p.t - g.t) / speed > -Math.min(0.4, gap(i - 1)) && (p.t - g.t) / speed < Math.min(0.4, gap(i + 1)));
    const p = near.sort((a, b) => Math.abs(a.t - g.t) - Math.abs(b.t - g.t))[0];
    if (!p) return { i, kind: 'silent' };
    p.used = true;
    return this.compare(i, p, speed);
  }
  /** Wait mode: what was wrong with the pick just heard, once. */
  wrongNow(i: number): Slip | null {
    const p = this.picks.at(-1);
    if (!p || p.used || p.said || p.attack <= this.usedAttack || p.frames < 12) return null;
    p.said = true;
    const s = this.compare(i, { ...p, t: this.groups[i].t }, 1);
    return s.kind === 'note' || s.kind === 'chord' ? s : null;
  }

  private take(i: number, f: MicFrame) {
    const g = this.groups[i], first = f.fresh[0];
    if (g.notes.length === 1 && first && (first.midi - g.notes[0].midi) % 12 === 0) this.usual = [...this.usual.slice(-7), first.strength];
    this.verdict[i] = 'hit';
    this.usedAttack = f.attacks;
    const p = this.picks.at(-1);
    if (p?.attack === f.attacks) { p.used = true; if (g.notes.length > 1) p.chord = i; }
    this.lastMidi = g.notes.length > 1 ? -1 : g.notes[0].midi;
    if (g.notes[0].bend) this.bends.push({ i, got: 0, want: g.notes[0].bend, done: false });
    this.hits++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
  }

  /** t = place in the song when this sound was made, delay already removed. Returns groups decided now. */
  feed(t: number, speed: number, f: MicFrame | null): { hit: number[]; miss: number[] } {
    const out = { hit: [] as number[], miss: [] as number[] };
    t -= this.lag * speed;
    if (f?.pitch) { const m = Math.round(f.pitch.midi); if (m !== this.held) { this.held = m; this.heldSince = f.at; } }
    if (f) this.note(t, speed, f);
    for (let i = this.next; i < this.groups.length; i++) {
      const g = this.groups[i];
      if (g.t - t > EARLY * this.slack * speed) break;
      if (this.verdict[i]) { if (i === this.next) this.next++; continue; }
      const past = (t - g.t) / speed, late = LATE * this.slack;
      if (past > late + HEAR) {
        this.verdict[i] = 'miss'; this.slips[i] = this.explain(i, speed); this.misses++; this.combo = 0; out.miss.push(i);
        if (i === this.next) this.next++;
      } else if (f && this.sounds(g, f, f.at - (past + EARLY * this.slack) * 1000, f.at - (past - late) * 1000)) {
        const at = t - ((f.at - f.attackAt) / 1000) * speed;
        const off = (at - g.t) / speed;
        if (Math.abs(off) < 0.25) { this.timing.push(off); this.lag = Math.max(-0.1, Math.min(0.2, this.lag + off * 0.15)); }
        this.take(i, f); out.hit.push(i);
      }
    }
    return out;
  }

  /** Wait mode: nothing moves until this one is right. */
  waitFor(i: number, f: MicFrame): boolean {
    this.note(this.groups[i].t, 1, f);
    if (!this.sounds(this.groups[i], f)) return false;
    this.take(i, f);
    return true;
  }
  /** Wait mode without a mic: the player says "got it". */
  skip(i: number) { this.verdict[i] = 'hit'; }

  /** The player says this one was right after all. Returns whether anything changed. */
  right(i: number): boolean {
    if (this.verdict[i] !== 'miss') return false;
    this.verdict[i] = 'hit'; this.slips[i] = null; this.misses--; this.hits++;
    return true;
  }

  get accuracy() { const n = this.hits + this.misses; return n ? this.hits / n : 0; }
}

export const barScores = (groups: Group[], verdict: Verdict[], bars: number) => {
  const s = Array.from({ length: bars }, () => ({ hit: 0, all: 0 }));
  groups.forEach((g, i) => { if (verdict[i]) { s[g.bar].all++; if (verdict[i] === 'hit') s[g.bar].hit++; } });
  return s.map((x) => (x.all ? x.hit / x.all : null));
};

/** The two-bar stretch that went worst, if any went badly. */
export function worstBars(scores: (number | null)[]): [number, number] | null {
  let at = -1, low = 0.8;
  for (let i = 0; i < scores.length; i++) {
    const pair = [scores[i], scores[i + 1]].filter((x): x is number => x !== null && x !== undefined);
    if (!pair.length || scores[i] === null) continue;
    const v = pair.reduce((a, b) => a + b) / pair.length;
    if (v < low) { low = v; at = i; }
  }
  return at < 0 ? null : [at, Math.min(scores.length - 1, at + 1)];
}
