/** Strumming patterns, and whether each strum came on time. */
import type { MicFrame } from './mic.ts';

export type Pattern = { id: string; name: string; /** One letter for each half beat: down, up, or a miss */ hand: string; tip: string };
export const PATTERNS: Pattern[] = [
  { id: 'downs', name: 'Four downs', hand: 'D.D.D.D.', tip: 'One down on each beat. The hand comes back up without touching the strings.' },
  { id: 'one-up', name: 'One up', hand: 'D.D.D.DU', tip: 'Four downs with an up on the way back at the end. The hand moves the same as before.' },
  { id: 'pairs', name: 'Down, down-up', hand: 'D.DUD.DU', tip: 'An up after beats 2 and 4. Say it as you play: one, two and, three, four and.' },
  { id: 'eighths', name: 'Down-up all the way', hand: 'DUDUDUDU', tip: 'Both ways, every time. Keep the ups light: two or three thin strings are enough.' },
  { id: 'campfire', name: 'Campfire', hand: 'D.DU.UDU', tip: 'The one that fits hundreds of songs. On beat 3 the hand goes down and misses.' },
  { id: 'waltz', name: 'Waltz', hand: 'D.DUDU', tip: 'Three beats to the bar, for songs like Amazing Grace and Greensleeves.' },
];
export const patternOf = (id: string) => PATTERNS.find((p) => p.id === id) ?? PATTERNS[0];
/** Bars in one round */
export const ROUND = 4;
/** This share on time is a clean round. */
export const CLEAN = 0.85;
/** Clean at this many beats a minute, a pattern is ready for songs. */
export const FLUENT = 80;

/** off: seconds from where it should be. Negative is early. null: not played. */
export type Stroke = { slot: number; off: number | null };
export type Round = { strokes: Stroke[]; /** Strums where the hand should have missed */ extra: number; good: number; all: number; lag: number };

export class StrumJudge {
  readonly slot: number;
  readonly perBar: number;
  /** loud: how much the sound swelled. Ringing strings can wobble like a soft strum, but they don't swell. */
  private seen: { t: number; loud: number }[] = [];
  private last = 0; private levels: { at: number; v: number }[] = []; private floor = 0;
  /** start: when the first beat falls, in seconds, on the same clock as the strums. */
  constructor(readonly hand: string, readonly bpm: number, readonly start: number) { this.slot = 30 / bpm; this.perBar = hand.length; }
  /** One strum is several strings in a row, and can be heard as more than one. */
  heard(t: number, loud = 9) { if (t - (this.seen.at(-1)?.t ?? -9) > Math.min(0.11, this.slot * 0.5)) this.seen.push({ t, loud }); }
  /** Follows the mic, frame by frame. delay: milliseconds the sound took to get here. */
  feed(f: MicFrame, delay = 0) {
    this.levels = [...this.levels.filter((x) => f.at - x.at < 200), { at: f.at, v: f.level }];
    if (f.attacks !== this.last) {
      this.last = f.attacks;
      const n = this.seen.length, before = this.levels.filter((x) => x.at < f.attackAt - 15);
      this.heard((f.attackAt - delay) / 1000, 0);
      if (this.seen.length > n) this.floor = Math.max(1e-4, Math.min(...before.map((x) => x.v), f.level));
    }
    const s = this.seen.at(-1);
    if (s && f.at - delay - s.t * 1000 < 100) s.loud = Math.max(s.loud, f.level / this.floor);
  }
  /** Start listening from here on. */
  skip(attacks: number) { this.last = attacks; }

  round(n: number): Round {
    const from = this.start + n * ROUND * this.perBar * this.slot, want = Array.from({ length: ROUND * this.perBar }, (_, i) => i).filter((i) => this.hand[i % this.perBar] !== '.');
    const reach = Math.min(0.24, this.slot * 0.55), to = from + ROUND * this.perBar * this.slot;
    const near = this.seen.filter(({ t }) => t > from - reach && t < to - reach), here = near.map((x) => x.t), used = new Set<number>();
    const strokes = want.map((slot): Stroke => {
      const at = from + slot * this.slot, t = here.filter((x) => !used.has(x) && Math.abs(x - at) <= reach).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
      if (t === undefined) return { slot, off: null };
      used.add(t);
      return { slot, off: t - at };
    });
    // Every computer is a little late to hear. A steady lateness is the computer's, not yours.
    const offs = strokes.flatMap((s) => (s.off === null ? [] : [s.off])).sort((a, b) => a - b), mid = offs[offs.length >> 1] ?? 0, lag = Math.max(-0.05, Math.min(0.09, mid));
    const ok = tolerance(this.slot);
    return { strokes, extra: near.filter((x) => !used.has(x.t) && x.loud > 1.4).length, lag, all: want.length, good: strokes.filter((s) => s.off !== null && Math.abs(s.off - lag) <= ok).length };
  }
}
export const tolerance = (slot: number) => Math.min(0.065, slot * 0.28);

const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / (x.length || 1);
/** What to say about a round: the one thing worth fixing first. */
export function review(r: Round, hand: string, bpm: number): string {
  const played = r.strokes.filter((s): s is { slot: number; off: number } => s.off !== null), slot = 30 / bpm, per = hand.length, lap = r.strokes.length;
  if (played.length < lap * 0.3) return played.length ? 'Only heard a few of those. Strum a little harder, or move closer to the mic.' : 'Didn’t hear any strums. Check that the mic is on and near the guitar.';
  const off = played.map((s) => s.off - r.lag), ok = tolerance(slot), left = lap - played.length;
  // Speeding up or slowing down over the round is the player's doing, whatever the computer's delay is.
  const third = Math.max(1, Math.floor(played.length / 3)), drift = mean(played.slice(-third).map((s) => s.off)) - mean(played.slice(0, third).map((s) => s.off));
  if (drift < -Math.max(0.045, ok * 0.8)) return 'You’re speeding up. Hang back and let the light lead.';
  if (drift > Math.max(0.045, ok * 0.8)) return 'You’re slowing down. Keep the hand swinging, even on the misses.';
  const raw = mean(played.map((s) => s.off));
  if (raw < -0.075) return 'You’re ahead of the beat. Wait for the light, then strum.';
  if (raw > 0.13) return 'You’re behind the beat. Start the hand a little sooner.';
  // One place in the bar that's always off.
  const at = [...hand].map((_, i) => { const x = off.filter((_, k) => played[k].slot % per === i); return { i, n: x.length, m: mean(x) }; }).filter((x) => x.n >= ROUND - 1), worst = at.sort((a, b) => Math.abs(b.m) - Math.abs(a.m))[0];
  if (worst && Math.abs(worst.m) > ok * 0.75) return `The ${hand[worst.i] === 'U' ? 'up after' : 'down on'} beat ${Math.floor(worst.i / 2) + 1} comes ${worst.m < 0 ? 'early' : 'late'}.`;
  if (left > lap * 0.15) return `${left} of ${lap} strums didn’t come through.`;
  if (r.extra > 2) return `${r.extra} extra strums. Let the hand miss where there’s no arrow.`;
  return r.good >= lap * CLEAN ? 'Right on the beat.' : 'A bit uneven. Count out loud and go slower.';
}
