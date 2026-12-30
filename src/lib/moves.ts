/** The left- and right-hand tricks: what each one is, and an ear that says whether you did it. */
import type { MicFrame } from './mic.ts';
import { noteName, TUNING } from './music.ts';

export type MoveId = 'hammer' | 'pull' | 'slide' | 'mute' | 'half' | 'full' | 'vibrato';
export type Move = {
  id: MoveId; name: string; string: number; fret: number;
  /** Where it ends, or for a bend, the fret it should sound like */
  to: number; fingers: [number, number?];
  what: string; steps: string[]; level: number;
};
export const MOVES: Move[] = [
  { id: 'hammer', name: 'Hammer-on', string: 3, fret: 5, to: 7, fingers: [1, 3], level: 2, what: 'Pick once, get two notes. The second one comes from your finger landing.',
    steps: ['Hold fret 5 on the G string with your index finger and pick it.', 'While it rings, drop your ring finger on fret 7 like a little hammer. Don’t pick again.', 'Land right behind the fret, on your fingertip.'] },
  { id: 'pull', name: 'Pull-off', string: 3, fret: 7, to: 5, fingers: [3, 1], level: 2, what: 'A hammer-on backwards. Your finger plucks the string as it leaves.',
    steps: ['Hold fret 5 with your index and fret 7 with your ring finger, both at once. Pick.', 'Pull the ring finger off, slightly down towards the floor, so it plucks the string.', 'Keep the index finger pressed the whole time.'] },
  { id: 'slide', name: 'Slide', string: 3, fret: 5, to: 9, fingers: [1, 1], level: 2, what: 'One finger, two places. The note glides up in between.',
    steps: ['Pick fret 5 on the G string.', 'While it rings, slide the same finger up to fret 9.', 'Keep pressing on the way. If you let go, the sound stops.'] },
  { id: 'mute', name: 'Palm mute', string: 6, fret: 0, to: 0, fingers: [0], level: 2, what: 'The chunky “chug” in rock rhythm. Your picking hand keeps the string short.',
    steps: ['Rest the side of your picking hand on the strings, right where they meet the bridge.', 'Pick the open low E. It should go “dum”, not “daaang”.', 'Still ringing? Move your hand a tiny bit towards the neck. No note at all? Move it back.'] },
  { id: 'half', name: 'Half bend', string: 2, fret: 8, to: 9, fingers: [3], level: 3, what: 'Push the string until it sounds one fret higher.',
    steps: ['Ring finger on fret 8 of the B string. Put your index and middle fingers behind it to help.', 'Pick, then push the string up towards the ceiling.', 'Turn your wrist like a doorknob. It’s stronger than your fingers.'] },
  { id: 'full', name: 'Full bend', string: 3, fret: 7, to: 9, fingers: [3], level: 4, what: 'The same push, twice as far: two frets higher.',
    steps: ['Ring finger on fret 7 of the G string, helpers behind it.', 'Play fret 9 first and remember that sound. That’s where you’re going.', 'Pick fret 7, push, and stop when it matches. Hold it there.'] },
  { id: 'vibrato', name: 'Vibrato', string: 3, fret: 7, to: 7, fingers: [3], level: 4, what: 'A steady wobble that makes long notes sing.',
    steps: ['Pick fret 7 on the G string and let it ring.', 'Pull the string down a little and let it back, over and over, from the wrist.', 'Slow and even beats fast and nervous.'] },
];
export const moveOf = (id: string) => MOVES.find((m) => m.id === id);
/** Good ones in a row of tries that finish a session */
export const MOVE_GOAL = 5;

export type Try = { ok: boolean; text: string };
/** Pitch so far, in frets above the starting note, against milliseconds since the pick. */
export type Curve = [number, number][];
const LONG: Record<MoveId, number> = { hammer: 1500, pull: 1500, slide: 1600, mute: 420, half: 1900, full: 1900, vibrato: 2100 };
const mid = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1] ?? 0;

/** Listens to one try at a time. Feed it every frame; it answers when a try is over. */
export class MoveEar {
  curve: Curve = [];
  private from = -1; private start = 0; private levels: [number, number][] = [];
  private readonly a: number; private readonly b: number;
  constructor(private move: Move) { this.a = TUNING[move.string - 1] + move.fret; this.b = TUNING[move.string - 1] + move.to; }
  get busy() { return this.start > 0; }

  feed(f: MicFrame): Try | null {
    if (!this.start) {
      if (this.from < 0) { this.from = f.attacks; return null; }
      if (f.attacks <= this.from || f.at - f.attackAt > 200) return null;
      this.start = f.attackAt; this.curve = []; this.levels = [];
    }
    const t = f.at - this.start;
    this.levels.push([t, f.level]);
    const heard = f.pitch ?? f.faint;
    if (t > 45 && heard && heard.clarity > 0.85) {
      let d = heard.midi - this.a;
      if (Math.abs(d - 12) < 1) d -= 12; // heard an octave up
      this.curve.push([t, d]);
    }
    const said = this.verdict(t);
    if (!said) return null;
    this.start = 0; this.from = f.attacks;
    return said;
  }

  private loud(from: number, to: number) { const l = this.levels.filter(([t]) => t >= from && t <= to).map(([, v]) => v); return l.length ? Math.max(...l) : 0; }

  private verdict(t: number): Try | null {
    const { id, fret, to } = this.move, no = (text: string): Try => ({ ok: false, text }), yes = (text: string): Try => ({ ok: true, text });
    const peak = this.loud(0, 200), quiet = t > 300 && this.loud(t - 120, t) < Math.max(0.003, peak * 0.02) && t - (this.curve.at(-1)?.[0] ?? 0) > 180, over = t >= LONG[id] || quiet;
    if (id === 'mute') {
      if (!over) return null;
      const drop = 20 * Math.log10(peak / Math.max(1e-5, this.loud(270, 340))), heard = this.curve.filter(([at, d]) => at < 300 && Math.abs(d) < 0.7).length;
      if (this.curve.length > 4 && !heard) return no(`That wasn’t the open low E. Pick the thickest string.`);
      if (drop < 11) return no('Still ringing. Move your palm a little towards the neck.');
      return heard < 2 ? no('Too dead to hear a note. Move your palm back towards the bridge.') : yes('Short and chunky. That’s it.');
    }
    const c = this.curve, first = c.slice(0, 5).map(([, d]) => d);
    if (t < 220) return null;
    // The very first readings say where it started.
    const begin = first.length >= 3 ? mid(first) : null;
    if (begin === null) return over ? no('Couldn’t hear that clearly. Pick a bit firmer.') : null;
    const bent = id === 'half' || id === 'full' || id === 'vibrato', n = this.b - this.a;
    if (bent ? begin < -0.6 || begin > n + 1.2 : Math.abs(begin) > 0.6) {
      if (t < 350) return null;
      if (!bent && Math.abs(begin - n) < 0.6) return no(`You started on fret ${to}. Start on fret ${fret}.`);
      return no(`That was ${noteName(this.a + begin)}. Start on fret ${fret} of the ${noteName(TUNING[this.move.string - 1])} string.`);
    }

    if (id === 'hammer' || id === 'pull' || id === 'slide') {
      let run = 0, at = -1;
      for (let i = 0; i < c.length; i++) { run = Math.abs(c[i][1] - n) < 0.45 ? run + 1 : 0; if (run === 5) { at = i - 4; break; } }
      if (at < 0) {
        if (!over) return null;
        const far = c.length ? c.reduce((m, [, d]) => (Math.abs(d) > Math.abs(m) ? d : m), 0) : 0;
        if (Math.abs(far) < 0.6) return no(id === 'hammer' ? 'The second note didn’t sound. Land harder, right behind the fret.' : id === 'pull' ? 'The second note didn’t sound. Pluck the string as your finger leaves.' : 'The note didn’t move. Keep pressing while you slide.');
        const end = Math.max(0, Math.round(fret + (Math.sign(far) === Math.sign(n) ? c.slice(-5).reduce((s, [, d]) => s + d, 0) / Math.min(5, c.length) : far)));
        return no(`That ended on ${end ? `fret ${end}` : 'the open string'}. Aim for fret ${to}.`);
      }
      const when = c[at][0];
      // Wait until the new note has had time to speak.
      if (t < when + 130) return null;
      const passed = c.slice(0, at).filter(([, d]) => Math.abs(d) > 0.55 && Math.abs(d) < Math.abs(n) - 0.55).length;
      const before = this.loud(0, Math.max(60, when - 60)), after = this.loud(when + 20, when + 130);
      if (id === 'slide') return passed >= 2 ? yes('Smooth. You could hear it travel.') : no('That jumped. Keep the string pressed while you move.');
      if (passed >= 5) return no('That was a slide. Lift the finger clear and drop it on the fret.');
      if (after > before * 1.15) return no('It sounds like you picked twice. Let the left hand make the second note.');
      if (after < this.loud(when - 120, when - 30) * 0.3) return no(id === 'hammer' ? 'Right notes, but the second is weak. Land harder.' : 'Right notes, but the second is weak. Pluck a little as you let go.');
      return yes('Clean. One pick, two notes.');
    }

    // Bends and vibrato: follow the pitch, ignoring single odd readings.
    const smooth = c.map((_, i) => mid(c.slice(Math.max(0, i - 1), i + 2).map(([, d]) => d)));
    if (id === 'vibrato') {
      if (!over) return null;
      const s = smooth.filter((_, i) => c[i][0] > 250), turns: number[] = [];
      let dir = 0, last = s[0] ?? 0;
      for (const v of s) { if (dir >= 0 && v < last - 0.1) { turns.push(last); dir = -1; last = v; } else if (dir <= 0 && v > last + 0.1) { turns.push(last); dir = 1; last = v; } else if (dir >= 0 ? v > last : v < last) last = v; }
      const secs = Math.max(0.5, ((c.at(-1)?.[0] ?? 0) - 250) / 1000), rate = turns.length / 2 / secs;
      if (turns.length < 4) return no(turns.length ? 'It moved, but not enough times. Keep the wobble going.' : 'The note stayed still. Pull the string down and let it back.');
      return rate > 9 ? no('Too nervous. Slow the wobble down.') : yes(`Steady wobble, about ${Math.round(rate)} a second.`);
    }
    const top = Math.max(...smooth), falling = top > n * 0.5 && smooth.length > 5 && smooth.slice(-4).every((v) => v < top - 0.5);
    if (!over && !falling) return null;
    const held = c.filter((_, i) => Math.abs(smooth[i] - n) < 0.35).length * 17;
    // Gone before the finger could finish.
    const faded = quiet && (c.at(-1)?.[0] ?? 0) < 700;
    if (faded && held < 120) return no('The note died out too soon. Pick harder and press firmly while you push.');
    if (top < 0.2) return no('The note didn’t move. Push the string up towards the ceiling.');
    if (top < n - 0.3) return no(`That got ${Math.round((top / n) * 100)}% of the way. Push further, until it sounds like fret ${to}.`);
    if (top > n + 0.35 && held < 200) return no(`Too far. Stop when it sounds like fret ${to}.`);
    return held >= 120 ? yes('Right on the note, and held.') : no('You got there, but only for a moment. Hold it at the top.');
  }
}

/** How each move's pitch goes, for playing an example: [seconds, frets above the start]. */
export const SHAPE: Record<MoveId, [number, number][]> = {
  hammer: [[0, 0], [0.55, 0], [0.551, 2], [1.6, 2]], pull: [[0, 0], [0.55, 0], [0.551, -2], [1.6, -2]], slide: [[0, 0], [0.45, 0], [0.75, 4], [1.7, 4]], mute: [[0, 0], [0.4, 0]],
  half: [[0, 0], [0.3, 0], [0.6, 1], [1.8, 1]], full: [[0, 0], [0.3, 0], [0.7, 2], [1.8, 2]],
  vibrato: [[0, 0], [0.4, 0], ...Array.from({ length: 14 }, (_, i): [number, number] => [0.5 + i * 0.1, i % 2 ? 0 : 0.45])],
};
