/** The lesson path: chapters, their steps, and what counts as finishing one. */
import { checkUnlocks } from './game.ts';
import { MOVE_GOAL, moveOf, type MoveId } from './moves.ts';
import { ASKS } from './ear.ts';
import type { FretNote } from './music.ts';
import { ROUND } from './strum.ts';
import { getProgress, setProgress, today, type Progress } from './store.ts';

type Dot = FretNote & { finger?: number; label?: string };
export type Card = { title: string; say: string; dots?: Dot[]; chords?: string[]; /** Find these on the neck to go on */ ask?: (FretNote & { q: string })[] };
export type Step = {
  id: string; title: string; cards: Card[];
  /** What finishing it takes, in the learner's words */
  goal: string;
} & (
  | { kind: 'know' }
  | { kind: 'play'; song: string; /** Percent of full speed */ speed: number; /** The show at the end of a chapter */ gig?: boolean }
  | { kind: 'tune' }
  | { kind: 'changes'; set: number; need: number }
  | { kind: 'find'; need: number }
  | { kind: 'move'; move: MoveId }
  | { kind: 'strum'; pattern: string; /** Beats a minute for the clean round */ bpm: number }
  | { kind: 'ear'; set: string; /** Found by ear, in as many tries as it takes */ need: number }
);
export type Chapter = { id: string; name: string; about: string; host: string; scene: string; steps: Step[] };

/** Share of right notes that finishes a step when the mic is on. */
export const PASS = 0.7;
export const STEP_PICKS = 10, GIG_PICKS = 40;

const play = (id: string, title: string, song: string, speed: number, cards: Card[]): Step => ({ id, title, kind: 'play', song, speed, cards, goal: speed === 100 ? 'Play it to the end at full speed.' : `Play it to the end at ${speed}% speed.` });
const gig = (id: string, title: string, song: string, speed: number, cards: Card[]): Step => ({ ...play(id, title, song, speed, cards), gig: true } as Step);
const trick = (move: MoveId, title: string, say: string): Step => { const m = moveOf(move)!; return { id: `do-${move}`, title: m.name, kind: 'move', move, goal: `Get ${MOVE_GOAL} clean ones.`, cards: [{ title, say, dots: [{ string: m.string, fret: m.fret, finger: m.fingers[0] }, ...(m.to !== m.fret ? [{ string: m.string, fret: m.to, finger: m.fingers[1] }] : [])] }] }; };
const beat = (id: string, title: string, pattern: string, bpm: number, cards: Card[]): Step => ({ id, title, kind: 'strum', pattern, bpm, cards, goal: `Strum ${ROUND} clean bars at ${bpm} beats a minute.` });
const listen = (id: string, title: string, set: string, need: number, cards: Card[]): Step => ({ id, title, kind: 'ear', set, need, cards, goal: `Find ${need} of ${ASKS} by ear. Take as many tries as you like.` });
const open = (...s: number[]) => s.map((string) => ({ string, fret: 0 }));

export const CHAPTERS: Chapter[] = [
  { id: 'plug-in', name: 'Plug in', about: 'Get in tune and make some noise', host: 'patch', scene: 'prison', steps: [
    { id: 'strings', title: 'Meet the strings', kind: 'know', goal: 'Find three strings.', cards: [
      { title: 'Get comfortable', say: 'Sit up and rest the guitar’s waist on your leg, with the neck pointing slightly up. Drop your shoulders. If anything hurts, move.' },
      { title: 'Six strings, six names', say: 'From thick to thin: E, A, D, G, B, e. Try “Eddie ate dynamite, good bye Eddie.” The drawing shows what you see looking down, so the thick one is nearest to you.', dots: open(6, 5, 4, 3, 2, 1) },
      { title: 'Your turn', say: 'Tap each one. You’ll hear it too.', ask: [{ q: 'the thickest string, low E', string: 6, fret: 0 }, { q: 'the G string', string: 3, fret: 0 }, { q: 'the thinnest string, high e', string: 1, fret: 0 }] },
    ] },
    { id: 'tune', title: 'Get in tune', kind: 'tune', goal: 'Get all six strings in tune.', cards: [
      { title: 'Always tune first', say: 'An out-of-tune guitar makes good playing sound bad. Play one string, turn its peg slowly, and stop when the needle sits in the green. A new day means a new tune-up.' },
    ] },
    play('thump', 'The big string', 'l-thump', 100, [
      { title: 'Hold the pick', say: 'Lay it on the side of your index finger and put your thumb on top. Only the tip should poke out. Grip it like a potato chip you don’t want to break.' },
      { title: 'One string, slow beats', say: 'Pick the thickest string and let it ring. When the notes move, go one string over to A.', dots: open(6, 5) },
    ]),
    play('all-six', 'All six strings', 'd-open-strings', 80, [
      { title: 'Travel across', say: 'Four of each, thick to thin. Rest the side of your hand on the bridge so it knows where it is without looking.', dots: open(6, 5, 4, 3, 2, 1) },
    ]),
    gig('garage', 'Garage Warm-Up', 'l-garage', 100, [
      { title: 'Your first gig', say: 'You keep the low strings going and another guitar plays the tune on top. That’s a band. E, A, E, D, A, E, and don’t stop if you miss one.', dots: open(6, 5, 4) },
    ]),
  ] },
  { id: 'first-notes', name: 'First notes', about: 'Six notes and your first real tune', host: 'wren', scene: 'wheat', steps: [
    { id: 'frets', title: 'Fingers and frets', kind: 'know', goal: 'Find three frets.', cards: [
      { title: 'Your fingers have numbers', say: 'Index is 1, middle 2, ring 3, pinky 4. Use the tip, and press just behind the metal fret. Right on top of it goes dull. Too far back buzzes.', dots: [1, 2, 3, 4].map((f) => ({ string: 3, fret: f, finger: f })) },
      { title: 'Reading tab', say: 'Tab is a picture of the strings. The line says which string and the number says which fret. A 0 means don’t press anything.' },
      { title: 'Your turn', say: 'Tap the spot on the neck.', ask: [{ q: 'fret 3 on the thinnest string', string: 1, fret: 3 }, { q: 'fret 1 on the B string', string: 2, fret: 1 }, { q: 'fret 2 on the A string', string: 5, fret: 2 }] },
    ] },
    play('efg', 'E, F and G', 'l-efg', 100, [
      { title: 'Three notes, thin string', say: 'Open is E. Fret 1 with your index finger is F. Fret 3 with your ring finger is G. Keep the thumb behind the neck.', dots: [{ string: 1, fret: 0, label: 'E' }, { string: 1, fret: 1, label: 'F' }, { string: 1, fret: 3, label: 'G' }] },
    ]),
    play('bcd', 'B, C and D', 'l-bcd', 100, [
      { title: 'Same shape, next string', say: 'Move one string over and the fingers stay the same: open B, fret 1 is C, fret 3 is D. Arch your fingers so the thin string can still ring.', dots: [{ string: 2, fret: 0, label: 'B' }, { string: 2, fret: 1, label: 'C' }, { string: 2, fret: 3, label: 'D' }] },
    ]),
    play('mary', 'Mary Had a Little Lamb', 'l-mary', 80, [
      { title: 'Your first tune', say: 'It only uses notes from the last two lessons. Hum it once, then play it. If your ear says a note is wrong, it’s right about that.', dots: [{ string: 1, fret: 0, label: 'E' }, { string: 1, fret: 3, label: 'G' }, { string: 2, fret: 1, label: 'C' }, { string: 2, fret: 3, label: 'D' }] },
    ]),
    listen('ear-strings', 'Name that string', 'open', 7, [
      { title: 'Your ear can lead', say: 'One open string plays and you find it. Hum the sound first and hold on to it while you try. If you miss, I’ll tell you whether to go higher or lower.', dots: open(6, 5, 4, 3, 2, 1) },
    ]),
    gig('ode', 'Ode to Joy', 'ode-to-joy', 70, [
      { title: 'Beethoven wrote this one', say: 'Almost every move goes to the note next door. There is one low G near the middle, on the open G string. Watch for it.', dots: [{ string: 1, fret: 0, label: 'E' }, { string: 1, fret: 1, label: 'F' }, { string: 1, fret: 3, label: 'G' }, { string: 2, fret: 1, label: 'C' }, { string: 2, fret: 3, label: 'D' }, { string: 3, fret: 0, label: 'G' }] },
    ]),
  ] },
  { id: 'first-riff', name: 'First riff', about: 'Low strings, stronger fingers, faster picking', host: 'grim', scene: 'circus', steps: [
    play('walk', 'Low string walk', 'l-walk', 100, [
      { title: 'Go low', say: 'Riffs live on the thick strings. Here it’s open, 3 and 5. Don’t squeeze. Press only as hard as it takes for the buzz to stop.', dots: [{ string: 6, fret: 0 }, { string: 6, fret: 2, finger: 1 }, { string: 6, fret: 3, finger: 1 }, { string: 6, fret: 5, finger: 3 }] },
    ]),
    play('spider', 'The spider', 'd-spider', 70, [
      { title: 'One finger per fret', say: 'Fingers 1, 2, 3, 4 on frets 1, 2, 3, 4, across every string and back. It’s awkward for everyone. Slow and clean wins.', dots: [1, 2, 3, 4].map((f) => ({ string: 6, fret: f, finger: f })) },
    ]),
    play('eighths', 'Down, up, down, up', 'l-eighths', 100, [
      { title: 'Two notes in one beat', say: 'Your picking hand already comes back up after each stroke. Let it hit the string on the way. Count “one and two and.” Down on the number, up on the “and”.' },
    ]),
    { id: 'hunt', title: 'Note hunt', kind: 'find', need: 8, goal: 'Find 8 notes on the neck.', cards: [
      { title: 'Know where you are', say: 'I name a note and a string, you find the fret. Most letters are two frets apart. E to F and B to C are only one. Click the neck, or answer with your guitar.' },
    ] },
    gig('riff', 'Garage Door Riff', 'first-riff', 80, [
      { title: 'Now make it loud', say: 'Two strings and four frets, that’s the entire riff. Dig in with the pick. The same two bars come back again and again, so learn those first.', dots: [{ string: 6, fret: 0 }, { string: 6, fret: 2, finger: 1 }, { string: 6, fret: 3, finger: 2 }, { string: 6, fret: 5, finger: 4 }, { string: 5, fret: 0 }, { string: 5, fret: 3, finger: 2 }, { string: 5, fret: 5, finger: 4 }] },
    ]),
  ] },
  { id: 'first-chords', name: 'First chords', about: 'Two shapes, and switching between them in time', host: 'midnight', scene: 'bridge', steps: [
    { id: 'chord-box', title: 'Reading a chord box', kind: 'know', goal: 'Put both fingers of Em down.', cards: [
      { title: 'A chord is many strings at once', say: 'The box is the neck standing up, with the thick string on the left. Dots are fingers. An O above means play it open. An X means leave that string out.', chords: ['Em'] },
      { title: 'Your turn', say: 'This is E minor. Tap where the two fingers go.', chords: ['Em'], ask: [{ q: 'the finger on the A string', string: 5, fret: 2 }, { q: 'the finger on the D string', string: 4, fret: 2 }] },
    ] },
    play('em-am', 'Em and Am', 'l-em-am', 100, [
      { title: 'One strum, then move', say: 'Strum once and use the rest of the bar to change. Am leaves out the thickest string. Pick the strings one at a time to check that each one rings.', chords: ['Em', 'Am'] },
    ]),
    beat('strum-downs', 'Strum on the beat', 'downs', 60, [
      { title: 'Move from the elbow', say: 'Hold Em and brush down across the strings, once on every beat. Keep the wrist loose. The hand comes back up without touching, ready for the next one.', chords: ['Em'] },
    ]),
    play('em-am-steady', 'Keep the strum going', 'd-chords-easy', 80, [
      { title: 'Four strums a bar', say: 'The middle and ring fingers move together, one string over. Your strumming hand never waits for the other one. Strum the open strings if you’re late.', chords: ['Em', 'Am'] },
    ]),
    { id: 'minute-1', title: 'One-minute changes', kind: 'changes', set: 0, need: 12, goal: 'Change chords 12 times in a minute.', cards: [
      { title: 'Beat the clock', say: 'Swap between Em and Am as many times as you can in a minute. Do it once a day and the number climbs fast. Twelve gets you through.', chords: ['Em', 'Am'] },
    ] },
    gig('porch', 'Two-Chord Town', 'l-porch', 100, [
      { title: 'Two chords, one band', say: 'You strum and the lead guitar does the talking. Two strums a bar. Nobody in the crowd counts wrong notes, but everyone notices if you stop.', chords: ['Em', 'Am'] },
    ]),
  ] },
  { id: 'full-song', name: 'Your first full song', about: 'G, C and D, and a song from start to finish', host: 'duck', scene: 'campfire', steps: [
    play('g-c', 'G and C', 'l-g-c', 100, [
      { title: 'The big two', say: 'G uses all six strings. C skips the thickest. These stretch more than Em did, so give your hand a few days with them.', chords: ['G', 'C'] },
    ]),
    play('g-d', 'Add D', 'l-g-d', 100, [
      { title: 'A small triangle', say: 'D sits on the three thinnest strings. Strum from the D string down. Now you have the three chords behind thousands of songs.', chords: ['D', 'G', 'C'] },
    ]),
    beat('strum-pairs', 'Add the ups', 'pairs', 60, [
      { title: 'Down, down-up', say: 'The hand moves exactly as before. After beats 2 and 4, let it brush the thin strings on the way back up. Two or three strings are plenty.', chords: ['Em'] },
    ]),
    play('strum', 'The strum everyone uses', 'd-chords-gcd', 70, [
      { title: 'Down, down-up, up-down-up', say: 'Keep your hand moving down and up the entire time. On beat three it goes past without touching. Say it out loud first, then play it.', chords: ['G', 'C', 'D'] },
    ]),
    { id: 'minute-2', title: 'One-minute changes', kind: 'changes', set: 1, need: 15, goal: 'Change chords 15 times in a minute.', cards: [
      { title: 'Four chords this time', say: 'G, C, D, Em, around and around. Look at the next box while the current chord rings. Fifteen gets you through.', chords: ['G', 'C', 'D', 'Em'] },
    ] },
    gig('saints', 'When the Saints Go Marching In', 'l-saints', 80, [
      { title: 'A full song, start to finish', say: 'Two verses, three chords, and a trumpet playing the tune. Pick “Words” at the top if you want to sing it. This is what all the rest was for.', chords: ['G', 'C', 'D'] },
    ]),
  ] },
  { id: 'the-band', name: 'Join the band', about: 'Rock, blues and picking, so you can choose your road', host: 'king', scene: 'crowd', steps: [
    play('power', 'Power Chord Stomp', 'power-stomp', 80, [
      { title: 'One shape, whole neck', say: 'A power chord is two strings. Slide the same shape up and down and you can play most of rock. Rest your other fingers on the strings you don’t want.', chords: ['E5', 'G5', 'A5'] },
    ]),
    play('box-one', 'The solo box', 'd-am-pent', 70, [
      { title: 'Where solos come from', say: 'Five notes, one box. Index finger on fret 5, and the others reach for 7 and 8. Learn it until your fingers walk it without you.', dots: [[6, 5, 1], [6, 8, 4], [5, 5, 1], [5, 7, 3], [4, 5, 1], [4, 7, 3], [3, 5, 1], [3, 7, 3], [2, 5, 1], [2, 8, 4], [1, 5, 1], [1, 8, 4]].map(([string, fret, finger]) => ({ string, fret, finger })) },
    ]),
    listen('ear-chords', 'Name that chord', 'campfire', 7, [
      { title: 'Hear the change', say: 'G, C, D or Em plays, and you find which. Em is the sad one. For the others, hum the lowest note and look for it on the thick strings.', chords: ['G', 'C', 'D', 'Em'] },
    ]),
    play('blues', 'Twelve-bar blues', 'twelve-bar', 80, [
      { title: 'The song every jam knows', say: 'Twelve bars, three places: A, D and E. It swings, so think long-short, long-short. Learn the order by heart and you can sit in with anyone.' },
    ]),
    gig('sun', 'House of the Rising Sun', 'rising-sun', 75, [
      { title: 'Headline show', say: 'Hold each chord and pick it apart, low string first. F is the hard one. If it buzzes, play only its four thinnest strings. When this works, you play guitar.', chords: ['Am', 'C', 'D', 'F', 'E'] },
    ]),
  ] },
  { id: 'make-it-sing', name: 'Make it sing', about: 'Hammer-ons, slides, mutes and bends', host: 'goldie', scene: 'starhall', steps: [
    trick('hammer', 'One pick, two notes', 'Pick fret 5, then drop your ring finger on fret 7 so hard that the string sounds again. It feels weak at first. A week of these and it won’t.'),
    trick('slide', 'Glide', 'Pick once and drag the finger up the neck without letting go. Press as hard while you move as you did when you picked.'),
    trick('mute', 'Chug', 'Rest the side of your picking hand on the bridge, just touching the strings. That’s the tight sound behind most rock riffs.'),
    trick('half', 'Push the string', 'Bending is pushing a string until its note goes up. Use three fingers together and turn your wrist. Thin strings are easiest.'),
    gig('lead', 'Back Porch Lead', 'l-lead', 70, [
      { title: 'Everything at once', say: 'Labels over the notes tell you what to do: hammer, pull, slide, bend, mute. Miss a trick and keep going. A lead with a few rough edges still sounds like a lead.' },
    ]),
  ] },
];

export const STEPS = CHAPTERS.flatMap((c) => c.steps);
export const stepOf = (id: string) => STEPS.find((s) => s.id === id);
export const chapterOf = (id: string) => CHAPTERS.find((c) => c.steps.some((s) => s.id === id))!;
export const isDone = (p: Progress, id: string) => !!p.path[id] && !p.path[id].skipped;
/** The step after the furthest one done or skipped, so a lesson added to an earlier chapter doesn't pull anyone back. Then any still open. Undefined when the path is finished. */
export const nextStep = (p: Progress): Step | undefined => STEPS[STEPS.findLastIndex((s) => p.path[s.id]) + 1] ?? STEPS.find((s) => !p.path[s.id]);
export const isAhead = (p: Progress, id: string) => { const n = nextStep(p); return !!n && !p.path[id] && STEPS.findIndex((s) => s.id === id) > STEPS.indexOf(n); };
export const chapterDone = (p: Progress, c: Chapter) => c.steps.every((s) => isDone(p, s.id));

/** Jump forward: everything before this step is marked as skipped, and can still be done later. */
export function skipTo(id: string) {
  const p = getProgress(), path = { ...p.path };
  for (const s of STEPS) { if (s.id === id) break; path[s.id] ??= { at: today(), skipped: true }; }
  setProgress({ path });
}

/** Why a finished run doesn't finish the step, or null if it does. */
export function shortOf(s: Step, r: { acc: number | null; speed: number; waited: boolean }): string | null {
  if (s.kind !== 'play') return null;
  if (r.waited) return 'You found every note. Now play it without “Wait for me” to finish the lesson.';
  if (Math.round(r.speed * 100) < s.speed) return `That was ${Math.round(r.speed * 100)}% speed. Play it at ${s.speed}% to finish the lesson.`;
  if (r.acc !== null && r.acc < PASS) return `Get ${Math.round(PASS * 100)}% of the notes right to finish the lesson.`;
  return null;
}

export type Passed = { step: Step; first: boolean; picks: number; chapter: Chapter | null; next: Step | undefined; figures: string[] };
export function passStep(id: string): Passed {
  const p = getProgress(), s = stepOf(id)!, c = chapterOf(id);
  const first = !isDone(p, id), was = chapterDone(p, c);
  const picks = first ? (s.kind === 'play' && s.gig ? GIG_PICKS : STEP_PICKS) : 0;
  if (first) setProgress({ path: { ...p.path, [id]: { at: today() } }, picks: p.picks + picks });
  const now = getProgress(), i = STEPS.indexOf(s);
  // After redoing an old step, carry on from there if the one after it was skipped.
  const next = STEPS.slice(i + 1).find((x) => !isDone(now, x.id)) ?? STEPS.find((x) => !isDone(now, x.id));
  return { step: s, first, picks, chapter: !was && chapterDone(now, c) ? c : null, next, figures: checkUnlocks() };
}
