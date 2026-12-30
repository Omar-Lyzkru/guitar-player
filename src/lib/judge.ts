/** Did you play it? Compares what the mic hears with the notes that are due. */
import { isChord } from './pitch.ts';
import type { MicFrame } from './mic.ts';
import type { FretNote } from './music.ts';

export type StageNote = FretNote & { midi: number; finger: number };
/** Everything picked at the same moment. t and dur are seconds at normal speed. */
export type Group = { i: number; t: number; dur: number; tick: number; bar: number; notes: StageNote[]; chord?: string };
export type Verdict = 'hit' | 'miss' | null;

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

export class Judge {
  verdict: Verdict[];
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
  constructor(private groups: Group[], private slack = 1) { this.verdict = groups.map(() => null); }

  /** Forget everything between two times, so a loop can be judged again. */
  rewind(from: number, to: number, attacks: number) {
    this.groups.forEach((g, i) => { if (g.t >= from - 0.01 && g.t < to) this.verdict[i] = null; });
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
    const want = g.notes[0].midi, up = (f.fresh[0]?.midi ?? -99) - want;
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

  private take(i: number, f: MicFrame) {
    const g = this.groups[i], first = f.fresh[0];
    if (g.notes.length === 1 && first && (first.midi - g.notes[0].midi) % 12 === 0) this.usual = [...this.usual.slice(-7), first.strength];
    this.verdict[i] = 'hit';
    this.usedAttack = f.attacks;
    this.lastMidi = g.notes.length > 1 ? -1 : g.notes[0].midi;
    this.hits++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
  }

  /** t = place in the song when this sound was made, delay already removed. Returns groups decided now. */
  feed(t: number, speed: number, f: MicFrame | null): { hit: number[]; miss: number[] } {
    const out = { hit: [] as number[], miss: [] as number[] };
    t -= this.lag * speed;
    if (f?.pitch) { const m = Math.round(f.pitch.midi); if (m !== this.held) { this.held = m; this.heldSince = f.at; } }
    for (let i = this.next; i < this.groups.length; i++) {
      const g = this.groups[i];
      if (g.t - t > EARLY * this.slack * speed) break;
      if (this.verdict[i]) { if (i === this.next) this.next++; continue; }
      const past = (t - g.t) / speed, late = LATE * this.slack;
      if (past > late + HEAR) {
        this.verdict[i] = 'miss'; this.misses++; this.combo = 0; out.miss.push(i);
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
    if (!this.sounds(this.groups[i], f)) return false;
    this.take(i, f);
    return true;
  }
  /** Wait mode without a mic: the player says "got it". */
  skip(i: number) { this.verdict[i] = 'hit'; }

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
