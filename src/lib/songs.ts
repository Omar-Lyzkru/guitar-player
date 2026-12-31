/** The built-in songbook. Every melody here is traditional or out of copyright. */
import { parseAbc, toGuitarRange } from './abc.ts';
import { assignFrets } from './music.ts';
import { header, notesToTex, pickTex, strumTex, withTune, type ChordMark } from './tex.ts';

export type Song = {
  id: string; title: string; artist: string;
  kind: 'song' | 'drill';
  source: 'songbook' | 'file' | 'session' | 'recording' | 'text';
  /** 1 = first week, 5 = hard */
  level: number;
  bpm: number;
  style: string;
  tip?: string;
  tex?: string;
  /** Guitar Pro / MusicXML bytes */
  file?: ArrayBuffer;
  /** Original recording, for songs made from audio */
  audio?: Blob;
  /** Seconds into the recording where beat 0 falls */
  offset?: number;
  /** What was heard in the recording, so the timing can be put right later */
  heard?: import('./transcribe.ts').Heard;
  /** Chords-over-lyrics text */
  sheet?: string;
  /** Album picture from the song lookup */
  art?: string;
  addedAt?: number;
};

export function abcSong(id: string, abc: string, meta: Partial<Song> & { key?: string; meter?: string; bpm?: number }): Song {
  const t = parseAbc(abc, { title: meta.title, key: meta.key, meter: meta.meter, bpm: meta.bpm });
  const notes = assignFrets(toGuitarRange(t.notes));
  const { key: _k, meter: _m, ...rest } = meta;
  return {
    id, title: t.title, artist: 'Traditional', kind: 'song', source: 'songbook', level: 2, style: 'Folk', ...rest, bpm: t.bpm,
    tex: notesToTex(notes, { title: t.title, artist: rest.artist ?? 'Traditional', bpm: t.bpm, beats: t.beats, unit: t.unit, chords: t.chords }),
  };
}

const M = (id: string, title: string, artist: string, level: number, style: string, bpm: number, abc: string, tip?: string) => {
  const { odd } = parseAbc(abc);
  if (odd.length) MISCOUNTED[id] = odd;
  return abcSong(id, abc, { title, artist, level, style, bpm, tip });
};

/** Bars that don't add up, by song. The tests keep this empty. */
export const MISCOUNTED: Record<string, number[]> = {};

const melodies: Song[] = [
  M('ode-to-joy', 'Ode to Joy', 'Ludwig van Beethoven', 1, 'Classical', 92, `M:4/4
L:1/4
K:C
"C"EEFG|"G"GFED|"C"CCDE|"G"E>D D2|"C"EEFG|"G"GFED|"C"CCDE|"G"D>C "C"C2|"G"DDEC|DE/F/EC|DE/F/ED|"C"C"G"DG,2|"C"EEFG|"G"GFED|"C"CCDE|"G"D>C "C"C2|`,
    'Almost every move is one step to the next note. Let each one ring until the next.'),
  M('twinkle', 'Twinkle, Twinkle, Little Star', 'Traditional', 1, 'Nursery', 90, `M:4/4
L:1/4
K:C
"C"CCGG|"F"AA"C"G2|"F"FF"C"EE|"G"DD"C"C2|GG"F"FF|"C"EE"G"D2|"C"GG"F"FF|"C"EE"G"D2|"C"CCGG|"F"AA"C"G2|"F"FF"C"EE|"G"DD"C"C2|`,
    'A good first song: slow, even, and it repeats.'),
  M('frere-jacques', 'Frère Jacques', 'Traditional', 1, 'Nursery', 100, `M:4/4
L:1/4
K:C
"C"CDEC|CDEC|EFG2|EFG2|G/A/G/F/EC|G/A/G/F/EC|CG,C2|CG,C2|`,
    'Each bar is played twice, so you get a second try straight away.'),
  M('when-the-saints', 'When the Saints Go Marching In', 'Traditional', 1, 'Gospel', 120, `M:4/4
L:1/4
K:C
zCEF|"C"G4|zCEF|G4|zCEF|G2E2|C2E2|"G"D4|zEED|"C"C3E|G2G2|"F"F4|z2EF|"C"G2E2|"G"C2D2|"C"C4|`,
    'Three pickup notes, then a long one. Count the rests out loud.'),
  M('happy-birthday', 'Happy Birthday', 'Traditional', 1, 'Party', 100, `M:3/4
L:1/4
K:C
z2G/>G/|"C"AGc|"G"B2G/>G/|AGd|"C"c2G/>G/|gec|"F"BAf/>f/|"C"e"G"cd|"C"c3|`,
    'Worth knowing by heart. Someone always has a birthday coming.'),
  M('jingle-bells', 'Jingle Bells', 'James Lord Pierpont', 2, 'Holiday', 132, `M:4/4
L:1/4
K:C
"C"EEE2|EEE2|EGC>D|E4|"F"FFF>F|F"C"EEE/E/|"G"EDDE|D2G2|"C"EEE2|EEE2|EGC>D|E4|"F"FFF>F|F"C"EEE/E/|"G"GGFD|"C"C4|`),
  M('amazing-grace', 'Amazing Grace', 'Traditional', 2, 'Gospel', 80, `M:3/4
L:1/4
K:G
z2D|"G"G2B/G/|B2A|"C"G2E|"G"D2D|G2B/G/|B2A|"D"d3-|d2B|"G"d2B/G/|B2A|"C"G2E|"G"D2D|G2B/G/|"D"B2A|"G"G3-|G3|`,
    'Slow waltz time: ONE two three. Lean on the first beat.'),
  M('auld-lang-syne', 'Auld Lang Syne', 'Traditional', 2, 'Holiday', 96, `M:4/4
L:1/4
K:G
z3D|"G"G>GGB|"D"A>GAB|"G"G>GBd|"C"e3e|"G"d>BBG|"D"A>GAB|"C"G>E"D"ED|"G"G3e|d>BBG|"D"A>GAe|"G"d>BBd|"C"e3e|"G"d>BBG|"D"A>GAB|"C"G>E"D"ED|"G"G4|`),
  M('silent-night', 'Silent Night', 'Franz Xaver Gruber', 2, 'Holiday', 76, `M:6/8
L:1/8
K:C
"C"G>AGE3|G>AGE3|"G"d2dB3|"C"c2cG3|"F"A2Ac>BA|"C"G>AGE3|"F"A2Ac>BA|"C"G>AGE3|"G"d2df>dB|"C"c3e3|c>GE"G"G>FD|"C"C6|`),
  M('drunken-sailor', 'Drunken Sailor', 'Sea shanty', 2, 'Shanty', 150, `M:4/4
L:1/8
K:Ddor
"Dm"A2AAA2AA|A2D2F2A2|"C"G2GGG2GG|G2C2E2G2|"Dm"A2AAA2AA|A2B2c2d2|"C"c2A2G2E2|"Dm"D4D4|A4A4|A2D2F2A2|"C"G4G4|G2C2E2G2|"Dm"A4A4|A2B2c2d2|"C"c2A2G2E2|"Dm"D4D4|`,
    'Repeated notes: alternate down and up with the pick.'),
  M('scarborough-fair', 'Scarborough Fair', 'Traditional', 2, 'Folk', 104, `M:3/4
L:1/4
K:Ador
"Am"A2A|"Em"e2e|"G"B>cB|"Am"A3|zeg|"C"a2g|"Am"e"D"^fd|"Em"e3-|e2a|"Am"a2a|"G"g2e|"C"ed"G"c|BG2|"Am"A2e|"G"d2c|BAG|"Am"A3|`),
  M('greensleeves', 'Greensleeves', 'Traditional', 3, 'Folk', 84, `M:6/8
L:1/8
K:Am
z3z2A|"Am"c2de>fe|"G"d2BG>AB|"Am"c2AA>^GA|"E"B2^GE2A|"Am"c2de>fe|"G"d2BG>AB|"Am"c>BA"E"^G>^F^G|"Am"A3A3|"C"g3g>fe|"G"d2BG>AB|"Am"c2AA>^GA|"E"B2^GE3|"C"g3g>fe|"G"d2BG>AB|"Am"c>BA"E"^G>^F^G|"Am"A3A3|`),
  M('minuet-in-g', 'Minuet in G', 'Christian Petzold', 3, 'Classical', 108, `M:3/4
L:1/8
K:G
"G"d2GABc|d2G2G2|"C"e2cdef|"G"g2G2G2|"C"c2dcBA|"G"B2cBAG|"D"F2GABG|A6|"G"d2GABc|d2G2G2|"C"e2cdef|"G"g2G2G2|"C"c2dcBA|"G"B2cBAG|"D"A2BAGF|"G"G6|`,
    'Long credited to Bach, found to be Petzold’s. Keep the running eighths even.'),
  M('fur-elise', 'Für Elise (theme)', 'Ludwig van Beethoven', 3, 'Classical', 66, `M:3/8
L:1/16
K:Am
z4e^d|e^deB=dc|"Am"A2zCEA|"E"B2zE^GB|"Am"c2zEe^d|e^deB=dc|"Am"A2zCEA|"E"B2zEcB|"Am"A4Bc|"C"d2e2Gf|"G"e2zGFe|"Am"d2zFEd|"E"c2zEEe|z2Eee^d|e^deB=dc|"Am"A2zCEA|"E"B2zE^GB|"Am"c2zEe^d|e^deB=dc|"Am"A2zCEA|"E"B2zEcB|"Am"A6|`),
  M('mountain-king', 'In the Hall of the Mountain King', 'Edvard Grieg', 3, 'Classical', 120, `M:4/4
L:1/8
K:Bm
B,CDEFDF2|^ECE2=ECE2|B,CDEFDFB|AFDFA4|B,CDEFDF2|^ECE2=ECE2|B,CDEFDFB|AFDFA4|FGABcAc2|dAd2cAc2|FGABcAc2|dAd2c4|B,CDEFDF2|^ECE2=ECE2|B,CDEFDFB|AFDFB4|`,
    'Start at half speed and use the auto speed-up. This one is meant to run away from you.'),
  M('kesh-jig', 'The Kesh Jig', 'Irish traditional', 4, 'Irish', 150, `M:6/8
L:1/8
K:G
|:"G"GAGGAB|"D"ABAABd|"G"eddgdd|"C"edB"D"dBA|"G"GAGGAB|"D"ABAABd|"G"eddgdB|"D"AGF"G"G3:|
|:"G"BABdBd|"C"egedBG|"G"BABdBG|"D"ABAAGA|"G"BABdBd|"C"egedBd|"G"gfg"D"aga|"G"bggg3:|`,
    'Jigs bounce in threes: pick down-up-down, down-up-down.'),
];

// ------------------------------------------------------------- written out as tab

const song = (s: Partial<Song> & Pick<Song, 'id' | 'title' | 'artist' | 'level' | 'bpm' | 'style' | 'tex'>): Song => ({ kind: 'song', source: 'songbook', ...s });
const drill = (s: Partial<Song> & Pick<Song, 'id' | 'title' | 'level' | 'bpm' | 'style' | 'tex'>): Song => ({ kind: 'drill', source: 'songbook', artist: 'Exercise', ...s });

const shuffle = (root: number, third: number, base = 0) =>
  [2, 2, 4, 4, 2, 2, 4, 4].map((f) => `(${base}.${root} ${f}.${third}).8`).join(' ');
const A5 = shuffle(5, 4), D5 = shuffle(4, 3), E5 = shuffle(6, 5);

const romance: [number[], number, number, string, number?][] = [
  [[7, 7, 7], 0, 0, '0.6', 1], [[7, 5, 3], 0, 0, '0.6'], [[3, 2, 0], 0, 0, '0.6'], [[0, 3, 7], 0, 0, '0.6'],
  [[12, 12, 12], 0, 0, '0.6'], [[12, 10, 8], 0, 0, '0.6'], [[8, 7, 5], 5, 5, '0.5', 2], [[5, 7, 8], 5, 5, '0.5'],
  [[7, 8, 7], 7, 8, '7.6', 3], [[11, 8, 7], 7, 8, '7.6'], [[7, 5, 3], 0, 0, '0.6', 1], [[3, 2, 0], 0, 0, '0.6'],
  [[2, 2, 2], 0, 2, '2.5', 3], [[2, 3, 2], 0, 2, '2.5'], [[0, 0, 0], 0, 0, '0.6', 1],
];
const romanceTex = header({ title: 'Romance', artist: 'Anonymous', bpm: 84, beats: 3 }) + romance.map(([mel, s2, s3, bass, ch]) =>
  mel.map((f, i) => `${i ? `${f}.1` : `(${f}.1 ${bass})`}.8{tu 3${ch && !i ? ` ch "${['', 'Em', 'Am', 'B7'][ch]}"` : ''}} ${s2}.2.8{tu 3} ${s3}.3.8{tu 3}`).join(' ')).join(' |\n') +
  ' |\n(0.1 0.2 0.3 0.6).2{d}';

const written: Song[] = [
  song({ id: 'first-riff', title: 'Garage Door Riff', artist: 'Guitar Player originals', level: 1, bpm: 96, style: 'Rock',
    tip: 'One string at a time, all low and loud. Your first riff.',
    tex: header({ title: 'Garage Door Riff', artist: 'Guitar Player originals', bpm: 96, program: 29 }) +
      `0.6.4 3.6.8 0.6.8 5.6.4 3.6.4 | 0.6.4 3.6.8 0.6.8 2.6.4 0.6.4 | 0.5.4 3.5.8 0.5.8 5.5.4 3.5.4 | 0.6.8 0.6.8 3.6.8 2.6.8 0.6.2 |
0.6.4 3.6.8 0.6.8 5.6.4 3.6.4 | 0.6.4 3.6.8 0.6.8 2.6.4 0.6.4 | 2.5.8 2.5.8 0.5.4 3.6.8 3.6.8 2.6.4 | 0.6.1` }),
  song({ id: 'power-stomp', title: 'Power Chord Stomp', artist: 'Guitar Player originals', level: 2, bpm: 104, style: 'Rock',
    tip: 'One shape, moved around. Keep your hand locked and slide it.',
    tex: header({ title: 'Power Chord Stomp', artist: 'Guitar Player originals', bpm: 104, program: 29 }) + [
      ['E5', '(0.6 2.5)'], ['G5', '(3.6 5.5)'], ['A5', '(0.5 2.4)'], ['G5', '(3.6 5.5)'], ['E5', '(0.6 2.5)'], ['D5', '(0.4 2.3)'], ['A5', '(0.5 2.4)'], ['B5', '(2.5 4.4)'],
    ].map(([n, c]) => `${c}.4{ch "${n}"} ${c}.8 ${c}.8 r.8 ${c}.8 ${c}.4`).join(' |\n') + ' |\n(0.6 2.5).1{ch "E5"}' }),
  song({ id: 'twelve-bar', title: 'Twelve-Bar Shuffle in A', artist: 'Traditional blues form', level: 2, bpm: 108, style: 'Blues',
    tip: 'Learn this once and you can jam with anyone.',
    tex: header({ title: 'Twelve-Bar Shuffle in A', artist: 'Traditional blues form', bpm: 108 }) + '\\tf triplet8th ' +
      [A5, A5, A5, A5, D5, D5, A5, A5, E5, D5, A5, E5].join(' |\n') + ' |\n(0.5 2.4 2.3).1' }),
  song({ id: 'rising-sun', title: 'House of the Rising Sun', artist: 'Traditional', level: 3, bpm: 108, style: 'Folk',
    tip: 'Hold the chord, let the picking hand do the work. Thumb plays the low note.',
    tex: pickTex(['Am', 'C', 'D', 'F', 'Am', 'C', 'E', 'E', 'Am', 'C', 'D', 'F', 'Am', 'E', 'Am', 'E'], ['b', 3, 2, 1, 2, 3], 8,
      { title: 'House of the Rising Sun', artist: 'Traditional', bpm: 108, beats: 6, unit: 8 }) }),
  song({ id: 'canon', title: 'Canon in D (picking)', artist: 'Johann Pachelbel', level: 3, bpm: 72, style: 'Classical',
    tex: pickTex(['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A', 'D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A', 'D'], ['b', 3, 2, 1, 2, 3, 2, 3], 8,
      { title: 'Canon in D', artist: 'Johann Pachelbel', bpm: 72 }) }),
  song({ id: 'romance', title: 'Romance (Romanza)', artist: 'Anonymous, Spain', level: 5, bpm: 84, style: 'Classical', tex: romanceTex,
    tip: 'The tune is on the thin string. Let everything else stay quieter.' }),
];

const drills: Song[] = [
  drill({ id: 'd-open-strings', title: 'Open strings', level: 1, bpm: 70, style: 'First steps', tip: 'No left hand yet. Say each string name as you play it.',
    tex: header({ title: 'Open strings', bpm: 70 }) + [6, 5, 4, 3, 2, 1].map((s) => `0.${s}.4 0.${s}.4 0.${s}.4 0.${s}.4`).join(' | ') + ' | 0.6.4 0.5.4 0.4.4 0.3.4 | 0.2.4 0.1.4 0.2.4 0.3.4' }),
  drill({ id: 'd-spider', title: 'Spider 1-2-3-4', level: 1, bpm: 70, style: 'Warm-up', tip: 'One finger per fret. Keep fingers down until you need them.',
    tex: header({ title: 'Spider 1-2-3-4', bpm: 70 }) + [6, 5, 4, 3, 2, 1].map((s) => `1.${s}.4 2.${s}.4 3.${s}.4 4.${s}.4`).join(' | ') + ' | ' + [1, 2, 3, 4, 5, 6].map((s) => `4.${s}.4 3.${s}.4 2.${s}.4 1.${s}.4`).join(' | ') }),
  drill({ id: 'd-c-major', title: 'C major scale', level: 1, bpm: 80, style: 'Scales',
    tex: header({ title: 'C major scale', bpm: 80 }) + '3.5.4 0.4.4 2.4.4 3.4.4 | 0.3.4 2.3.4 0.2.4 1.2.4 | 1.2.4 0.2.4 2.3.4 0.3.4 | 3.4.4 2.4.4 0.4.4 3.5.4' }),
  drill({ id: 'd-am-pent', title: 'A minor pentatonic, box 1', level: 2, bpm: 84, style: 'Scales', tip: 'The rock and blues solo shape. Index stays at fret 5.',
    tex: header({ title: 'A minor pentatonic', bpm: 84 }) + '5.6.8 8.6.8 5.5.8 7.5.8 5.4.8 7.4.8 5.3.8 7.3.8 | 5.2.8 8.2.8 5.1.8 8.1.8 8.1.8 5.1.8 8.2.8 5.2.8 | 7.3.8 5.3.8 7.4.8 5.4.8 7.5.8 5.5.8 8.6.8 5.6.8 | 5.6.1' }),
  drill({ id: 'd-chords-easy', title: 'Em to Am changes', level: 1, bpm: 66, style: 'Chords', tip: 'Both shapes use the same two middle fingers. Move them as a pair.',
    tex: strumTex(['Em', 'Em', 'Am', 'Am', 'Em', 'Am', 'Em', 'Am'], { title: 'Em to Am changes', bpm: 66 }, 'down') }),
  drill({ id: 'd-chords-gcd', title: 'G, C, D strumming', level: 2, bpm: 80, style: 'Chords', tip: 'Thousands of songs are just these chords. Down, down-up, up-down-up.',
    tex: strumTex(['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G', 'Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'G'], { title: 'G, C, D strumming', bpm: 80 }) }),
  drill({ id: 'd-hammer', title: 'Hammer-ons and pull-offs', level: 3, bpm: 72, style: 'Technique', tip: 'Pick the first note only. The left hand makes the second.',
    tex: header({ title: 'Hammer-ons and pull-offs', bpm: 72 }) + [3, 2, 1].map((s) => `5.${s}{h}.8 7.${s}.8 5.${s}{h}.8 7.${s}.8 7.${s}{h}.8 5.${s}.8 7.${s}{h}.8 5.${s}.8`).join(' | ') + ' | 5.3.1' }),
  drill({ id: 'd-slide', title: 'Slides', level: 2, bpm: 72, style: 'Technique', tip: 'Pick once and keep pressing while the finger travels.',
    tex: header({ title: 'Slides', bpm: 72 }) + [3, 2, 1].map((s) => `5.${s}{sl}.4 7.${s}.4 5.${s}{sl}.4 9.${s}.4 | 9.${s}{sl}.4 7.${s}.4 7.${s}{sl}.4 5.${s}.4`).join(' | ') + ' | 5.3.1' }),
  drill({ id: 'd-bend', title: 'Bend and match', level: 4, bpm: 66, style: 'Technique', tip: 'Play the target note first, then bend until yours sounds the same.',
    tex: header({ title: 'Bend and match', bpm: 66 }) + '9.3.2 7.3{b (0 4)}.2 | 9.3.2 7.3{b (0 4)}.2 | 9.2.2 8.2{b (0 2)}.2 | 9.2.2 8.2{b (0 2)}.2 | 10.2.2 8.2{b (0 4)}.2 | 10.2.2 8.2{b (0 4)}.2 | 7.3{b (0 4)}.2 5.3.2 | 7.4{v}.1' }),
  drill({ id: 'd-chug', title: 'Palm-muted chugs', level: 2, bpm: 84, style: 'Technique', tip: 'Side of the hand on the bridge. Lift it only for the chords.',
    tex: header({ title: 'Palm-muted chugs', bpm: 84, program: 29 }) + ['6', '6', '5', '6'].flatMap((s) => [`${`0.${s}{pm}.8 `.repeat(8).trim()}`, `${`0.${s}{pm}.8 `.repeat(6).trim()} ${s === '6' ? '(0.6 2.5)' : '(0.5 2.4)'}.4`]).join(' | ') + ' | (0.6 2.5).1' }),
  drill({ id: 'd-barre', title: 'F and Bm barre chords', level: 4, bpm: 60, style: 'Chords', tip: 'Roll the index finger slightly onto its side, close to the fret.',
    tex: strumTex(['F', 'F', 'C', 'F', 'Bm', 'Bm', 'G', 'Bm'], { title: 'F and Bm barre chords', bpm: 60 }, 'down') }),
];

// ------------------------------------------------------------- made for the lesson path

const les = (id: string, title: string, bpm: number, tip: string, tex: string): Song => drill({ id, title, level: 1, bpm, style: 'Lesson', tip, tex });
const quarters = (...bars: string[]) => bars.map((b) => b.split(' ').map((n) => (/\.\d+\.\d+$/.test(n) ? n : `${n}.4`)).join(' ')).join(' | ');
const tuneOf = (id: string, abc: string, shift = 0) => {
  const t = parseAbc(abc);
  if (t.odd.length) MISCOUNTED[id] = t.odd;
  return assignFrets(t.notes.map((n) => ({ ...n, midi: n.midi + shift })));
};
const again = (tune: ReturnType<typeof tuneOf>, beats: number) => [...tune, ...tune.map((n) => ({ ...n, start: n.start + beats }))];

const SAINTS = tuneOf('l-saints', `M:4/4
L:1/4
K:C
zCEF|G4|zCEF|G4|zCEF|G2E2|C2E2|D4|zEED|C3E|G2G2|F4|z2EF|G2E2|C2D2|C4|`, 7);
const SAINTS_CHORDS = ['G', 'G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'D', 'G'];
const PORCH = ['Em', 'Em', 'Am', 'Am', 'Em', 'Am', 'Em', 'Em'];

export const LESSON_SONGS: Song[] = [
  les('l-thump', 'The big string', 66, 'Let each note ring right up to the next one.',
    header({ title: 'The big string', bpm: 66 }) + quarters('0.6.2 0.6.2', '0.6 0.6 0.6 0.6', '0.6.2 0.6.2', '0.6 0.6 0.6 0.6', '0.5.2 0.5.2', '0.5 0.5 0.5 0.5', '0.6 0.6 0.5 0.5', '0.6.1')),
  les('l-garage', 'Garage Warm-Up', 84, 'Four of the same string, then move. The other guitar has the tune.',
    withTune(header({ title: 'Garage Warm-Up', bpm: 84 }) + ['6', '6', '5', '5', '6', '6', '4', '4', '5', '5', '6'].map((s) => `0.${s}.4 0.${s}.4 0.${s}.4 0.${s}.4`).join(' | ') + ' | 0.6.1',
      tuneOf('l-garage', 'M:4/4\nL:1/8\nK:Em\ne2B2G2B2|e4d2B2|c2A2E2A2|c4B2A2|G2B2e2B2|G4A2B2|A2F2D2F2|A4B2A2|c2c2B2A2|e4d2c2|B2G2A2B2|e8|'), { title: 'Garage Warm-Up', bpm: 84 })),
  les('l-efg', 'E, F and G', 66, 'Open, first fret, third fret. Index finger, then ring finger.',
    header({ title: 'E, F and G', bpm: 66 }) + quarters('0.1 0.1 1.1 1.1', '3.1 3.1 1.1.2', '0.1 1.1 3.1 1.1', '0.1.1', '3.1 3.1 1.1 0.1', '1.1 1.1 0.1.2', '0.1 1.1 3.1 1.1', '0.1.1')),
  les('l-bcd', 'B, C and D', 66, 'The same two fingers in the same two frets, one string over.',
    header({ title: 'B, C and D', bpm: 66 }) + quarters('0.2 0.2 1.2 1.2', '3.2 3.2 1.2.2', '0.2 1.2 3.2 1.2', '0.2.1', '3.2 0.1 3.2 1.2', '0.2 1.2 3.2.2', '0.1 3.2 1.2 0.2', '1.2.1')),
  les('l-mary', 'Mary Had a Little Lamb', 84, 'Every note is one you already know.',
    header({ title: 'Mary Had a Little Lamb', bpm: 84 }) + quarters('0.1 3.2 1.2 3.2', '0.1 0.1 0.1.2', '3.2 3.2 3.2.2', '0.1 3.1 3.1.2', '0.1 3.2 1.2 3.2', '0.1 0.1 0.1 0.1', '3.2 3.2 0.1 3.2', '1.2.1')),
  les('l-walk', 'Low string walk', 76, 'Press right behind the fret, not on top of it.',
    header({ title: 'Low string walk', bpm: 76, program: 29 }) + quarters('0.6 0.6 3.6 3.6', '5.6 5.6 3.6.2', '0.6 3.6 5.6 3.6', '0.6.1', '0.6 3.6 0.6 5.6', '0.6 3.6 0.6.2', '5.6 3.6 2.6 0.6', '0.6.1')),
  les('l-eighths', 'Down, up, down, up', 66, 'Your hand swings like a pendulum. It never stops, even on the long notes.',
    header({ title: 'Down, up, down, up', bpm: 66 }) + ['0.6.4 0.6.4 0.6.8 0.6.8 0.6.4', '0.6.8 0.6.8 0.6.8 0.6.8 0.6.2', '0.5.4 0.5.4 0.5.8 0.5.8 0.5.4', '0.5.8 0.5.8 0.5.8 0.5.8 0.5.2', '0.6.8 0.6.8 3.6.4 0.6.8 0.6.8 3.6.4', '0.6.8 0.6.8 0.6.8 0.6.8 3.6.4 0.6.4', '0.6.8 0.6.8 3.6.4 0.6.8 0.6.8 5.6.4', '0.6.1'].join(' | ')),
  les('l-em-am', 'Em and Am, one strum each', 60, 'You have four whole beats to get to the next shape.',
    strumTex(['Em', 'Em', 'Am', 'Am', 'Em', 'Am', 'Em', 'Am', 'Em'], { title: 'Em and Am', bpm: 60 }, 'whole')),
  les('l-porch', 'Two-Chord Town', 72, 'Two strums a bar. Keep strumming even if a chord comes out messy.',
    withTune(strumTex([...PORCH, ...PORCH], { title: 'Two-Chord Town', bpm: 72 }, 'half'),
      tuneOf('l-porch', 'M:4/4\nL:1/8\nK:Em\nB4e4|d2B2G4|A4c4|e2c2A4|B2e2d2B2|c4A4|G2A2B2G2|E8|e4g4|e2d2B4|c4e4|a2e2c4|B2d2e2g2|e4c4|B2A2G2A2|E8|'), { title: 'Two-Chord Town', bpm: 72 })),
  les('l-g-c', 'G and C, one strum each', 60, 'G hits all six strings. C leaves the thickest one out.',
    strumTex(['G', 'G', 'C', 'C', 'G', 'C', 'G', 'C', 'G'], { title: 'G and C', bpm: 60 }, 'whole')),
  les('l-g-d', 'Now add D', 60, 'D only wants the four thinnest strings.',
    strumTex(['D', 'D', 'G', 'D', 'G', 'D', 'C', 'D', 'G'], { title: 'Now add D', bpm: 60 }, 'whole')),
  { ...les('l-saints', 'When the Saints Go Marching In', 100, 'The first bar is the singer’s. You come in on “saints”.',
    withTune(strumTex([...SAINTS_CHORDS, ...SAINTS_CHORDS], { title: 'When the Saints Go Marching In', artist: 'Traditional', bpm: 100 }, 'down').replace(/^((?:\\.*\n)+).*? \|\n/, '$1r.1 |\n'),
      again(SAINTS, 64), { title: 'When the Saints Go Marching In', artist: 'Traditional', bpm: 100, program: 56 })),
    artist: 'Traditional',
    sheet: `          G
Oh when the saints go marching in
                               D
Oh when the saints go marching in
              G              C
Oh Lord, I want to be in that number
          G         D        G
When the saints go marching in

          G
Oh when the sun refuse to shine
                         D
Oh when the sun refuse to shine
              G              C
Oh Lord, I want to be in that number
          G        D         G
When the sun refuse to shine` },
  les('l-lead', 'Back Porch Lead', 80, 'Slow it down until every trick speaks, then bring it back up.',
    header({ title: 'Back Porch Lead', bpm: 80 }) + ['5.4{h}.8 7.4.8 5.3.8 7.3.8 5.2{v}.2', '8.2.8 5.2.8 7.3{b (0 4)}.2 5.3.4', '0.5{pm}.8 0.5{pm}.8 0.5{pm}.8 0.5{pm}.8 5.3{h}.8 7.3.8 5.2.4', '5.3{sl}.8 7.3.8 5.3.4 7.4.2',
      '5.4{h}.8 7.4.8 5.3.8 7.3.8 8.2{v}.2', '8.2{h}.8 5.2.8 8.2{h}.8 5.2.8 7.3{b (0 4)}.2', '0.6{pm}.8 0.6{pm}.8 3.6{pm}.8 0.6{pm}.8 5.5{h}.8 7.5.8 5.4.4', '7.4{v}.1'].join(' | ')),
];

export const SONGBOOK: Song[] = [...melodies, ...written].sort((a, b) => a.level - b.level);
export const DRILLS: Song[] = drills;
export type { ChordMark };
