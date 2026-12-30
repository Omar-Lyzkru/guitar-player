/** Did you play it? Compares what the mic hears with the notes that are due. */
import { chordMatch } from './pitch.ts';
import type { MicFrame } from './mic.ts';
import type { FretNote } from './music.ts';

export type StageNote = FretNote & { midi: number; finger: number };
/** Everything picked at the same moment. t and dur are seconds at normal speed. */
export type Group = { i: number; t: number; dur: number; tick: number; bar: number; notes: StageNote[]; chord?: string };
export type Verdict = 'hit' | 'miss' | null;

const EARLY = 0.16, LATE = 0.2, LATE_CHORD = 0.3;

export class Judge {
  verdict: Verdict[];
  combo = 0; bestCombo = 0; hits = 0; misses = 0;
  /** Seconds, real time. Negative = early. */
  timing: number[] = [];
  private usedAttack = 0;
  private lastMidi = -1;
  private next = 0;

  /** slack: 1 is normal, more forgives more. */
  constructor(private groups: Group[], private slack = 1) { this.verdict = groups.map(() => null); }

  /** Forget everything between two times, so a loop can be judged again. */
  rewind(from: number, to: number, attacks: number) {
    this.groups.forEach((g, i) => { if (g.t >= from - 0.01 && g.t < to) this.verdict[i] = null; });
    this.next = Math.max(0, this.groups.findIndex((g) => g.t >= from - 0.01));
    this.usedAttack = attacks; this.lastMidi = -1;
  }

  sounds(g: Group, f: MicFrame): boolean {
    const fresh = f.attacks > this.usedAttack;
    if (g.notes.length > 1) return fresh && chordMatch(f.chroma, g.notes.map((n) => n.midi % 12)) > 0.5;
    const want = g.notes[0].midi;
    // The same note twice needs a new pick; a new note may be slurred into.
    if (!f.pitch || f.pitch.clarity < 0.8 || (!fresh && want === this.lastMidi)) return false;
    const d = Math.abs(f.pitch.midi - want);
    return d < 0.7 || Math.abs(d - 12) < 0.4;
  }

  private take(i: number, f: MicFrame) {
    const g = this.groups[i];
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
    for (let i = this.next; i < this.groups.length; i++) {
      const g = this.groups[i];
      if (g.t - t > EARLY * this.slack * speed) break;
      if (this.verdict[i]) { if (i === this.next) this.next++; continue; }
      const late = (g.notes.length > 1 ? LATE_CHORD : LATE) * this.slack * speed;
      if (t - g.t > late) {
        this.verdict[i] = 'miss'; this.misses++; this.combo = 0; out.miss.push(i);
        if (i === this.next) this.next++;
      } else if (f && this.sounds(g, f)) {
        const at = t - ((f.at - f.attackAt) / 1000) * speed;
        const off = (at - g.t) / speed;
        if (Math.abs(off) < 0.25) this.timing.push(off);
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
