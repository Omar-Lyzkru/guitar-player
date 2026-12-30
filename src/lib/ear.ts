/** Ear training: something plays, you find it on the guitar. */
import { ChordEar } from './judge.ts';
import type { MicFrame } from './mic.ts';
import { chordPitchClasses, TUNING, type FretNote } from './music.ts';

export type EarSet = { id: string; name: string; tip: string; notes?: FretNote[]; chords?: string[] };
const natural = (n: FretNote) => [0, 2, 4, 5, 7, 9, 11].includes((TUNING[n.string - 1] + n.fret) % 12);
const area = (strings: number[], frets: number): FretNote[] => {
  const all = strings.flatMap((string) => Array.from({ length: frets + 1 }, (_, fret) => ({ string, fret })));
  // The same note can sit on two strings. Keep the one nearer the nut.
  return all.filter((n) => !all.some((o) => o !== n && TUNING[o.string - 1] + o.fret === TUNING[n.string - 1] + n.fret && o.fret < n.fret));
};
export const EARS: EarSet[] = [
  { id: 'open', name: 'Open strings', tip: 'Six notes, no fingers. Hum it first, then look for the string.', notes: area([6, 5, 4, 3, 2, 1], 0) },
  { id: 'thin', name: 'Three thin strings', tip: 'Frets 0 to 3, only plain letters. Most tunes live here.', notes: area([3, 2, 1], 3).filter(natural) },
  { id: 'first', name: 'All six strings', tip: 'Frets 0 to 3, only plain letters.', notes: area([6, 5, 4, 3, 2, 1], 3).filter(natural) },
  { id: 'sharps', name: 'With sharps', tip: 'Every note on frets 0 to 4.', notes: area([6, 5, 4, 3, 2, 1], 4) },
  { id: 'mood', name: 'Major or minor', tip: 'Major sounds bright, minor sounds sad. That’s the whole trick.', chords: ['E', 'Em', 'A', 'Am', 'D', 'Dm'] },
  { id: 'campfire', name: 'Campfire chords', tip: 'The four chords behind most singalongs.', chords: ['G', 'C', 'D', 'Em'] },
  { id: 'open-chords', name: 'All open chords', tip: 'Listen for the lowest note. It’s usually the chord’s name.', chords: ['G', 'C', 'D', 'E', 'A', 'Em', 'Am', 'Dm'] },
];
export const earOf = (id: string) => EARS.find((e) => e.id === id) ?? EARS[0];
/** Questions in a round */
export const ASKS = 10;

/** Reads one answer for each pick: a note, or one of a few chords. Says nothing until it's sure. */
export class AnswerEar {
  private attack = 0; private votes = new Map<number, number>(); private reads = 0; private done = false;
  private chords = new ChordEar();
  private like = new Map<string, number>();
  /** after: ignore anything picked before this moment (performance.now). The app was still playing. */
  constructor(private names: string[] | null, public after: number) {}
  hears(f: MicFrame): number | string | null {
    if (f.attackAt < this.after) return null;
    if (f.attacks !== this.attack) { this.attack = f.attacks; this.votes.clear(); this.like.clear(); this.reads = 0; this.done = false; }
    const age = f.at - f.attackAt;
    if (this.done || age < 70 || age > 700) return null;
    if (this.names) {
      const got = this.names.filter((n) => this.chords.hears(f, chordPitchClasses(n)));
      // Chords that share notes can both pass for a moment. Give them time to settle.
      for (const n of got) this.like.set(n, (this.like.get(n) ?? 0) + 1);
      const [a, b] = [...this.like].sort((x, y) => y[1] - x[1]);
      if (a && a[1] >= 6 && a[1] >= (b?.[1] ?? 0) + 4) { this.done = true; return a[0]; }
      return null;
    }
    if (!f.pitch || f.pitch.clarity < 0.88) return null;
    const m = Math.round(f.pitch.midi);
    if (Math.abs(f.pitch.midi - m) > 0.42) return null;
    this.votes.set(m, (this.votes.get(m) ?? 0) + 1); this.reads++;
    const n = this.votes.get(m)!;
    if (n >= 7 && n >= this.reads * 0.7) { this.done = true; return m; }
    return null;
  }
}
/** A nudge in the right direction. */
export function nudge(want: number, got: number): string {
  const d = got - want;
  if (d % 12 === 0) return d > 0 ? 'Same note, but too high. Look on a thicker string.' : 'Same note, but too low. Look on a thinner string.';
  if (Math.abs(d) === 1) return `So close. Go one fret ${d > 0 ? 'lower' : 'higher'}.`;
  return `${Math.abs(d) > 5 ? 'Much too' : 'Too'} ${d > 0 ? 'high' : 'low'}. Go ${d > 0 ? 'lower' : 'higher'}.`;
}
