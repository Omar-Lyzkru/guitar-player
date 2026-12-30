/**
 * Everything you can change, in one place. Each control below draws itself on the Customize screen,
 * can be shuffled, reset, searched, and shared as a code, and is checked before it's trusted.
 */
export type Opt = [value: string, label: string];
type Base = { k: string; label: string; note?: string; when?: (l: Look) => boolean; /** Left alone by Surprise me */ keep?: boolean; /** Never put in a share code */ local?: boolean };
export type Control = Base & (
  | { t: 'color'; d: string }
  | { t: 'pick'; d: string; o: Opt[]; swatch?: boolean }
  | { t: 'range'; d: number; min: number; max: number; step: number; unit?: string }
  | { t: 'toggle'; d: boolean }
  | { t: 'text'; d: string; max: number }
  | { t: 'pic'; d: string }
  | { t: 'key'; d: string }
  | { t: 'order'; d: string; o: Opt[] }
);
export type Group = { name: string; items: Control[] };

export const BODIES: Opt[] = [['double', 'Double cut'], ['single', 'Single cut'], ['slab', 'Slab'], ['horns', 'Twin horns'], ['offset', 'Offset'], ['vee', 'Flying V'], ['bolt', 'Lightning'], ['hollow', 'Hollow body'], ['acoustic', 'Acoustic']];
const FONTS: Opt[] = [['Shrikhand', 'Shrikhand'], ['Righteous', 'Righteous'], ['Bungee', 'Bungee'], ['Monoton', 'Monoton'], ['Rye', 'Rye'], ['Permanent Marker', 'Marker'], ['Metal Mania', 'Metal Mania'], ['Bebas Neue', 'Bebas Neue'], ['Press Start 2P', '8-bit'], ['Archivo Variable', 'Archivo']];
const TEXT_FONTS: Opt[] = [['Archivo Variable', 'Archivo'], ['Nunito Variable', 'Nunito'], ['Atkinson Hyperlegible', 'Hyperlegible'], ['OpenDyslexic', 'OpenDyslexic']];
export const SCENES: Opt[] = [['club', 'Club'], ['arena', 'Arena'], ['theatre', 'Ballet Onstage, Degas'], ['garage', 'Garage'], ['rooftop', 'Rooftop'], ['space', 'Space'], ['campfire', 'Camp Fire, Homer'], ['wave', 'The Great Wave, Hokusai'], ['wheat', 'Wheat Field, Van Gogh'], ['storm', 'Northeaster, Homer'], ['stars', 'Landscape with Stars, Cross'], ['winter', 'Frozen River, Van der Neer'], ['plain', 'No backdrop'], ['mine', 'My photo']];
export const HOME: Opt[] = [['gig', 'The stage'], ['lesson', 'Next lesson'], ['daily', 'Daily picks'], ['quests', 'Quests'], ['next', 'Next figure'], ['songs', 'Songs'], ['stats', 'My numbers']];
export const RIFFS: Opt[] = [['garage', 'Garage riff'], ['blues', 'Slow blues'], ['surf', 'Surf run'], ['folk', 'Fingerpicking'], ['metal', 'Heavy'], ['none', 'Silence']];
export const TONES: Opt[] = [['song', 'As written'], ['24', 'Nylon string'], ['25', 'Steel string'], ['26', 'Jazz box'], ['27', 'Clean electric'], ['28', 'Palm muted'], ['29', 'Overdrive'], ['30', 'Distortion'], ['105', 'Banjo'], ['104', 'Sitar'], ['0', 'Piano'], ['12', 'Marimba'], ['80', '8-bit synth'], ['40', 'Violin']];

const guitarish = (l: Look) => l.guitar.body !== 'acoustic';
const HAIR: Opt[] = [['none', 'None'], ['messy', 'Messy'], ['spiky', 'Spiky'], ['swoop', 'Swoop'], ['bob', 'Bob'], ['short', 'Short'], ['long', 'Long'], ['mohawk', 'Mohawk'], ['afro', 'Afro'], ['pigtails', 'Pigtails'], ['quiff', 'Quiff'], ['bun', 'Bun'], ['curls', 'Curls'], ['wig', 'Powdered wig']];
const HATS: Opt[] = [['none', 'None'], ['beanie', 'Beanie'], ['fedora', 'Fedora'], ['cowboy', 'Cowboy hat'], ['cap', 'Cap'], ['captain', 'Captain'], ['crown', 'Crown'], ['top', 'Top hat'], ['phones', 'Headphones'], ['horns', 'Horns'], ['cat', 'Cat ears'], ['flower', 'Flower'], ['band', 'Headband']];
const TOPS: Opt[] = [['tee', 'T-shirt'], ['stripes', 'Striped tee'], ['jacket', 'Leather jacket'], ['suit', 'Suit'], ['hoodie', 'Hoodie'], ['star', 'Star tee'], ['poncho', 'Poncho'], ['royal', 'Royal coat'], ['sweater', 'Big sweater'], ['track', 'Track jacket'], ['coat', 'Long coat'], ['robe', 'Robe'], ['disco', 'Disco shirt'], ['astro', 'Space suit']];
const EXTRAS: Opt[] = [['none', 'Nothing'], ['cake', 'Slice of cake'], ['menace', 'Menacing bolts'], ['plaster', 'Plaster'], ['patch', 'Eye patch'], ['mole', 'Beauty spot'], ['medal', 'Star chain'], ['astro', 'Space helmet']];

export const SECTIONS = [
  { id: 'guitar', name: 'My guitar', view: 'guitar', groups: [
    { name: 'Body', items: [
      { k: 'body', t: 'pick', label: 'Shape', d: 'double', o: BODIES },
      { k: 'finish', t: 'pick', label: 'Finish', d: 'burst', o: [['gloss', 'Gloss'], ['satin', 'Satin'], ['metallic', 'Metallic'], ['sparkle', 'Sparkle'], ['burst', 'Sunburst'], ['flame', 'Flame maple'], ['natural', 'Natural wood'], ['stripes', 'Tape stripes'], ['checker', 'Checkerboard'], ['photo', 'My photo']] },
      { k: 'color', t: 'color', label: 'Color', d: '#f0522f', when: (l) => l.guitar.finish !== 'photo' },
      { k: 'color2', t: 'color', label: 'Second color', d: '#4a0d0a', when: (l) => ['burst', 'flame', 'stripes', 'checker', 'sparkle'].includes(l.guitar.finish) },
      { k: 'pic', t: 'pic', label: 'Photo on the body', d: '', when: (l) => l.guitar.finish === 'photo' },
      { k: 'wear', t: 'range', label: 'Wear and tear', d: 0, min: 0, max: 100, step: 5, unit: '%' },
    ] },
    { name: 'Hardware', items: [
      { k: 'guard', t: 'pick', label: 'Pickguard', d: 'pearl', o: [['white', 'White'], ['pearl', 'Pearl'], ['mint', 'Mint'], ['black', 'Black'], ['tortoise', 'Tortoiseshell'], ['gold', 'Gold'], ['none', 'None']] },
      { k: 'pickups', t: 'pick', label: 'Pickups', d: 'sss', when: guitarish, o: [['sss', 'Three singles'], ['hss', 'One humbucker'], ['hh', 'Two humbuckers'], ['hhh', 'Three humbuckers'], ['p90', 'Two P-90s'], ['h', 'Just one']] },
      { k: 'pickupColor', t: 'color', label: 'Pickups and knobs', d: '#f3ead6', when: guitarish },
      { k: 'metal', t: 'pick', label: 'Metal', d: 'chrome', o: [['chrome', 'Chrome'], ['gold', 'Gold'], ['black', 'Black'], ['copper', 'Copper']] },
      { k: 'strap', t: 'toggle', label: 'Strap', d: true },
      { k: 'strapColor', t: 'color', label: 'Strap color', d: '#2f6f8f', when: (l) => l.guitar.strap },
    ] },
    { name: 'Neck', items: [
      { k: 'neck', t: 'pick', label: 'Fingerboard', d: 'rosewood', o: [['maple', 'Maple'], ['rosewood', 'Rosewood'], ['ebony', 'Ebony']] },
      { k: 'inlay', t: 'pick', label: 'Markers', d: 'dots', o: [['dots', 'Dots'], ['blocks', 'Blocks'], ['fins', 'Shark fins'], ['stars', 'Stars'], ['none', 'None']] },
      { k: 'head', t: 'pick', label: 'Headstock', d: 'inline', o: [['inline', 'Six in a line'], ['three', 'Three a side'], ['point', 'Pointed'], ['vee', 'Swallowtail']] },
      { k: 'headPaint', t: 'toggle', label: 'Paint the headstock to match', d: false },
    ] },
  ] },
  { id: 'you', name: 'My figure', view: 'you', groups: [
    { name: 'Face', items: [
      { k: 'name', t: 'text', label: 'Name', d: 'You', max: 18, keep: true, local: true },
      { k: 'skin', t: 'color', label: 'Skin', d: '#d79a6e' },
      { k: 'eyes', t: 'pick', label: 'Eyes', d: 'dots', o: [['dots', 'Bright'], ['sparkle', 'Sparkly'], ['sleepy', 'No sleep'], ['tired', 'Over it'], ['wide', 'Startled'], ['fierce', 'Fierce'], ['smoulder', 'Smoulder'], ['lash', 'Closed'], ['glasses', 'Glasses'], ['shades', 'Shades'], ['stars', 'Star glasses'], ['cat', 'Cat'], ['paint', 'Face paint']] },
      { k: 'iris', t: 'color', label: 'Eye color', d: '#6b4423' },
      { k: 'mouth', t: 'pick', label: 'Mouth', d: 'smile', o: [['smile', 'Smile'], ['grin', 'Grin'], ['open', 'Happy'], ['shout', 'Shouting'], ['smirk', 'Smirk'], ['cat', 'Cat smile'], ['stitch', 'Stitched'], ['flat', 'Serious']] },
      { k: 'beard', t: 'pick', label: 'Beard', d: 'none', o: [['none', 'None'], ['stubble', 'Goatee'], ['full', 'Full'], ['long', 'Long'], ['tash', 'Mustache']] },
    ] },
    { name: 'Hair and hat', items: [
      { k: 'hair', t: 'pick', label: 'Hair', d: 'quiff', o: HAIR }, { k: 'hairColor', t: 'color', label: 'Hair color', d: '#3a2113' },
      { k: 'hat', t: 'pick', label: 'Hat', d: 'phones', o: HATS }, { k: 'hatColor', t: 'color', label: 'Hat color', d: '#e5402b', when: (l) => l.you.hat !== 'none' },
    ] },
    { name: 'Clothes', items: [
      { k: 'topStyle', t: 'pick', label: 'Top', d: 'jacket', o: TOPS }, { k: 'top', t: 'color', label: 'Top color', d: '#23282d' }, { k: 'top2', t: 'color', label: 'Second color', d: '#fbfaf3' },
      { k: 'legs', t: 'color', label: 'Legs', d: '#27406e' }, { k: 'shoes', t: 'color', label: 'Shoes', d: '#e5402b' },
      { k: 'extra', t: 'pick', label: 'Goes with', d: 'none', o: EXTRAS },
    ] },
    { name: 'The whole band', items: [
      { k: 'myGuitar', t: 'toggle', label: 'Whoever is on stage plays my guitar', d: true, keep: true },
    ] },
  ] },
  { id: 'theme', name: 'Colors and type', view: 'theme', groups: [
    { name: 'Colors', items: [
      { k: 'bg', t: 'color', label: 'Background', d: '#86cdb9' }, { k: 'card', t: 'color', label: 'Cards', d: '#fbfaf3' }, { k: 'ink', t: 'color', label: 'Text and outlines', d: '#12231f' },
      { k: 'accent', t: 'color', label: 'Buttons', d: '#e5402b' }, { k: 'sun', t: 'color', label: 'Highlights', d: '#ffb930' },
    ] },
    { name: 'Type', items: [
      { k: 'show', t: 'pick', label: 'Headings', d: 'Shrikhand', o: FONTS }, { k: 'body', t: 'pick', label: 'Reading text', d: 'Archivo Variable', o: TEXT_FONTS },
      { k: 'zoom', t: 'range', label: 'Size of everything', d: 100, min: 80, max: 140, step: 5, unit: '%', keep: true, local: true },
    ] },
    { name: 'Shape and texture', items: [
      { k: 'texture', t: 'pick', label: 'Background texture', d: 'tolex', o: [['tolex', 'Amp vinyl'], ['tweed', 'Tweed'], ['rays', 'Sun rays'], ['dots', 'Print dots'], ['check', 'Checkers'], ['wood', 'Wood'], ['none', 'Flat'], ['photo', 'My photo']] },
      { k: 'pic', t: 'pic', label: 'Background photo', d: '', when: (l) => l.theme.texture === 'photo' },
      { k: 'round', t: 'range', label: 'Rounded corners', d: 100, min: 0, max: 200, step: 10, unit: '%' },
      { k: 'line', t: 'range', label: 'Outline thickness', d: 3, min: 0, max: 6, step: 1, unit: ' px' },
      { k: 'motion', t: 'pick', label: 'Animation', d: 'full', o: [['full', 'Full'], ['less', 'Less'], ['off', 'Off']], keep: true, local: true },
      { k: 'graphics', t: 'pick', label: '3D graphics', note: 'Still uses less power. Auto picks Still on computers without a graphics chip.', d: 'auto', o: [['auto', 'Auto'], ['live', 'Moving'], ['still', 'Still']], keep: true, local: true },
    ] },
  ] },
  { id: 'stage', name: 'Stage', view: 'notes', groups: [
    { name: 'Venue', items: [
      { k: 'scene', t: 'pick', label: 'Backdrop', d: 'club', o: SCENES },
      { k: 'pic', t: 'pic', label: 'My backdrop', d: '', when: (l) => l.stage.scene === 'mine' },
      { k: 'color', t: 'color', label: 'Stage color', d: '#0f1a1d' },
      { k: 'dim', t: 'range', label: 'Darken the backdrop', d: 62, min: 0, max: 95, step: 1, unit: '%', keep: true },
      { k: 'blur', t: 'range', label: 'Blur the backdrop', d: 3, min: 0, max: 20, step: 1, unit: ' px', keep: true },
    ] },
    { name: 'Lights', items: [
      { k: 'light1', t: 'color', label: 'Left light', d: '#ffb930' }, { k: 'light2', t: 'color', label: 'Middle light', d: '#ff5a4d' }, { k: 'light3', t: 'color', label: 'Right light', d: '#58d3c0' },
      { k: 'lights', t: 'range', label: 'Brightness', d: 60, min: 0, max: 100, step: 5, unit: '%' },
      { k: 'sway', t: 'toggle', label: 'Lights move to the beat', d: true },
      { k: 'haze', t: 'range', label: 'Dust in the air', d: 45, min: 0, max: 100, step: 5, unit: '%' },
    ] },
  ] },
  { id: 'notes', name: 'Notes', view: 'notes', groups: [
    { name: 'Notes', items: [
      { k: 'shape', t: 'pick', label: 'Shape', d: 'tile', o: [['tile', 'Tile'], ['pill', 'Pill'], ['round', 'Round'], ['pick', 'Pick'], ['gem', 'Gem'], ['bare', 'Just the number']] },
      { k: 'label', t: 'pick', label: 'Shows', d: 'fret', o: [['fret', 'Fret'], ['finger', 'Finger'], ['name', 'Note name'], ['none', 'Nothing']] },
      { k: 'size', t: 'range', label: 'Size', d: 100, min: 60, max: 160, step: 5, unit: '%', keep: true },
      { k: 'speed', t: 'range', label: 'Spacing', note: 'Wider spacing slides past faster.', d: 100, min: 50, max: 250, step: 10, unit: '%', keep: true },
      { k: 'tail', t: 'toggle', label: 'Tails on long notes', d: true },
      { k: 'burst', t: 'pick', label: 'When you hit one', d: 'sparks', o: [['sparks', 'Sparks'], ['rings', 'Rings'], ['fire', 'Fire'], ['notes', 'Notes fly off'], ['none', 'Nothing']] },
    ] },
    { name: 'String colors', items: [
      { k: 's1', t: 'color', label: 'e (thin)', d: '#b678f2' }, { k: 's2', t: 'color', label: 'B', d: '#3ecb7c' }, { k: 's3', t: 'color', label: 'G', d: '#ff9440' }, { k: 's4', t: 'color', label: 'D', d: '#41a8ff' }, { k: 's5', t: 'color', label: 'A', d: '#ffd23f' }, { k: 's6', t: 'color', label: 'E (thick)', d: '#ff5a4d' },
    ] },
    { name: 'Layout', items: [
      { k: 'flip', t: 'toggle', label: 'Thick string at the top', d: false, keep: true },
      { k: 'reverse', t: 'toggle', label: 'Notes come from the left', d: false, keep: true },
      { k: 'line', t: 'range', label: 'Where the play line sits', d: 20, min: 8, max: 60, step: 2, unit: '%', keep: true },
      { k: 'tilt', t: 'range', label: 'Tilt into the distance', d: 0, min: 0, max: 40, step: 2, unit: '°' },
      { k: 'chords', t: 'toggle', label: 'Chord names above the strings', d: true, keep: true },
      { k: 'neck', t: 'toggle', label: 'Guitar neck', d: true, keep: true },
      { k: 'boxes', t: 'toggle', label: 'Chord diagrams', d: true, keep: true },
      { k: 'buddy', t: 'toggle', label: 'Figure beside the neck', d: true, keep: true },
      { k: 'hud', t: 'toggle', label: 'Live score', d: true, keep: true },
      { k: 'lefty', t: 'toggle', label: 'Left-handed neck', d: false, keep: true, local: true },
    ] },
  ] },
  { id: 'sound', name: 'Sound', view: 'sound', groups: [
    { name: 'Guitar', items: [
      { k: 'tone', t: 'pick', label: 'Your part sounds like', d: 'song', o: TONES },
      { k: 'master', t: 'range', label: 'Volume', d: 80, min: 0, max: 100, step: 5, unit: '%', keep: true, local: true },
      { k: 'band', t: 'range', label: 'Other instruments', d: 100, min: 0, max: 100, step: 5, unit: '%', keep: true },
      { k: 'pluck', t: 'pick', label: 'Menus and wait mode', d: 'steel', o: [['steel', 'Steel string'], ['nylon', 'Nylon string'], ['muted', 'Palm muted'], ['fuzz', 'Fuzz']] },
    ] },
    { name: 'Everything else', items: [
      { k: 'click', t: 'pick', label: 'Metronome', d: 'block', o: [['block', 'Wood block'], ['beep', 'Beep'], ['bell', 'Cowbell'], ['stick', 'Sticks'], ['hat', 'Hi-hat']] },
      { k: 'riff', t: 'pick', label: 'Title music', d: 'garage', o: RIFFS },
      { k: 'ui', t: 'toggle', label: 'Menu sounds', d: true, keep: true, local: true },
      { k: 'a4', t: 'range', label: 'Tuner: A equals', d: 440, min: 415, max: 466, step: 1, unit: ' Hz', keep: true, local: true },
    ] },
  ] },
  { id: 'practice', name: 'Practice', view: '', groups: [
    { name: 'How songs start', items: [
      { k: 'speed', t: 'range', label: 'Starting speed', d: 100, min: 25, max: 125, step: 5, unit: '%', keep: true },
      { k: 'wait', t: 'toggle', label: 'Wait for me', d: false, keep: true }, { k: 'metro', t: 'toggle', label: 'Metronome', d: false, keep: true }, { k: 'count', t: 'toggle', label: 'Count in', d: true, keep: true },
      { k: 'mic', t: 'toggle', label: 'Turn on the mic', d: false, keep: true, local: true },
      { k: 'view', t: 'pick', label: 'Open on', d: 'highway', o: [['highway', 'Moving notes'], ['tab', 'Written tab']], keep: true },
    ] },
    { name: 'Scoring', items: [
      { k: 'strict', t: 'pick', label: 'Timing', d: 'normal', o: [['easy', 'Forgiving'], ['normal', 'Normal'], ['strict', 'Tight']], keep: true },
      { k: 'step', t: 'range', label: 'Speed up by', d: 5, min: 1, max: 20, step: 1, unit: '%', keep: true },
      { k: 'pass', t: 'range', label: 'When this much is right', d: 85, min: 50, max: 100, step: 5, unit: '%', keep: true },
      { k: 'capo', t: 'range', label: 'My guitar is', note: 'Use minus numbers if you tune down, plus for a capo. The app plays and listens to match.', d: 0, min: -5, max: 7, step: 1, unit: ' frets up', keep: true, local: true },
      { k: 'goal', t: 'range', label: 'Daily goal', d: 10, min: 5, max: 60, step: 5, unit: ' minutes', keep: true, local: true },
    ] },
    { name: 'Keys', items: ([['play', 'Play and pause', ' '], ['got', 'Got it', 'Enter'], ['prev', 'Back a bar', 'ArrowLeft'], ['next', 'Forward a bar', 'ArrowRight'], ['slower', 'Slower', '-'], ['faster', 'Faster', '='], ['loop', 'Loop', 'l'], ['wait', 'Wait for me', 'w'], ['metro', 'Metronome', 'm'], ['mic', 'Mic', 'i'], ['start', 'Back to the start', 'Home'], ['exit', 'Leave the song', 'Escape']] as const).map(([k, label, d]) => ({ k: `key_${k}`, t: 'key' as const, label, d, keep: true, local: true })) },
  ] },
  { id: 'home', name: 'Home and title', view: 'theme', groups: [
    { name: 'Title screen', items: [
      { k: 'title', t: 'text', label: 'Name of the app', d: 'Guitar Player', max: 28, keep: true, local: true },
      { k: 'enter', t: 'text', label: 'Message at the bottom', d: 'Press any key to plug in', max: 40, keep: true, local: true },
      { k: 'open', t: 'pick', label: 'First screen', d: 'home', o: [['home', 'Home'], ['lessons', 'Lessons'], ['songs', 'Songs'], ['favorites', 'Favorites'], ['training', 'Training']], keep: true, local: true },
    ] },
    { name: 'Home screen', items: [{ k: 'order', t: 'order', label: 'What’s on it, top to bottom', d: 'gig,lesson,daily,quests,next,songs', o: HOME, keep: true, local: true }] },
  ] },
] satisfies { id: string; name: string; view: string; groups: Group[] }[] as { id: Sec; name: string; view: 'guitar' | 'you' | 'theme' | 'notes' | 'sound' | ''; groups: Group[] }[];

export type GuitarSpec = { body: string; finish: string; color: string; color2: string; pic: string; wear: number; guard: string; pickups: string; pickupColor: string; metal: string; strap: boolean; strapColor: string; neck: string; inlay: string; head: string; headPaint: boolean };
export type YouSpec = { name: string; skin: string; eyes: string; mouth: string; beard: string; hair: string; hairColor: string; hat: string; hatColor: string; topStyle: string; top: string; top2: string; legs: string; shoes: string; myGuitar: boolean; iris: string; extra: string };
export type Look = {
  guitar: GuitarSpec; you: YouSpec;
  theme: { bg: string; card: string; ink: string; accent: string; sun: string; show: string; body: string; zoom: number; texture: string; pic: string; round: number; line: number; motion: string; graphics: string };
  stage: { scene: string; pic: string; color: string; dim: number; blur: number; light1: string; light2: string; light3: string; lights: number; sway: boolean; haze: number };
  notes: { shape: string; label: string; size: number; speed: number; tail: boolean; burst: string; s1: string; s2: string; s3: string; s4: string; s5: string; s6: string; flip: boolean; reverse: boolean; line: number; tilt: number; chords: boolean; neck: boolean; boxes: boolean; buddy: boolean; hud: boolean; lefty: boolean };
  sound: { tone: string; master: number; band: number; pluck: string; click: string; riff: string; ui: boolean; a4: number };
  practice: { speed: number; wait: boolean; metro: boolean; count: boolean; mic: boolean; view: string; strict: string; step: number; pass: number; capo: number; goal: number } & Record<`key_${string}`, string>;
  home: { title: string; enter: string; open: string; order: string };
};
export type Sec = keyof Look;
type Loose = Record<string, Record<string, unknown>>;

export const controls = (id: Sec) => SECTIONS.find((s) => s.id === id)!.groups.flatMap((g) => g.items);
export const DEFAULT = Object.fromEntries(SECTIONS.map((s) => [s.id, Object.fromEntries(controls(s.id).map((c) => [c.k, c.d]))])) as unknown as Look;

/** Turns anything (an old save, a pasted code) into a value this control allows. */
export function clean(c: Control, v: unknown): unknown {
  switch (c.t) {
    case 'color': return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : c.d;
    case 'pick': return c.o.some((o) => o[0] === v) ? v : c.d;
    case 'range': return typeof v === 'number' && Number.isFinite(v) ? Math.max(c.min, Math.min(c.max, v)) : c.d;
    case 'toggle': return typeof v === 'boolean' ? v : c.d;
    case 'text': return typeof v === 'string' ? v.slice(0, c.max) : c.d;
    case 'key': return typeof v === 'string' && v.length > 0 && v.length < 20 ? v : c.d;
    case 'pic': return typeof v === 'string' && /^[\w-]{0,40}$/.test(v) ? v : c.d;
    case 'order': return typeof v === 'string' ? [...new Set(v.split(',').filter((x) => c.o.some((o) => o[0] === x)))].join(',') : c.d;
  }
}
export function cleanLook(raw: unknown): Look {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Loose;
  return Object.fromEntries(SECTIONS.map((s) => [s.id, Object.fromEntries(controls(s.id).map((c) => [c.k, clean(c, r[s.id]?.[c.k])]))])) as unknown as Look;
}

// ------------------------------------------------------------- color sums

export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** The wanted color if it can be read on that background, otherwise near-black or white. */
export const readable = (want: string, on: string, min = 4.5) => (contrast(want, on) >= min ? want : ['#101614', '#ffffff'].find((c) => contrast(c, on) >= 4.5) ?? '#000000');

// ------------------------------------------------------------- ready-made looks

type Part = { [K in Sec]?: Partial<Look[K]> };
const strings = (...c: string[]) => Object.fromEntries(c.map((v, i) => [`s${i + 1}`, v])) as Partial<Look['notes']>;
export const PRESETS: { id: string; name: string; look: Part }[] = [
  { id: 'surf', name: 'Surf shop', look: {} },
  { id: 'neon', name: 'Midnight neon', look: {
    guitar: { body: 'offset', finish: 'metallic', color: '#3b2bd6', guard: 'black', pickupColor: '#15121f', metal: 'black', neck: 'ebony', inlay: 'blocks', strapColor: '#ff3fa4', head: 'inline', headPaint: true },
    theme: { bg: '#17122b', card: '#251d45', ink: '#f2ecff', accent: '#ff3fa4', sun: '#3df0e0', show: 'Monoton', texture: 'none', round: 60, line: 2 },
    stage: { scene: 'rooftop', color: '#0c0918', light1: '#ff3fa4', light2: '#7a4bff', light3: '#3df0e0', lights: 85 }, notes: { shape: 'pill', burst: 'rings', ...strings('#ff3fa4', '#ff8a3f', '#ffe14a', '#4dff9c', '#3df0e0', '#8f7bff') }, sound: { riff: 'surf', click: 'beep' } } },
  { id: 'tweed', name: 'Tweed and cream', look: {
    guitar: { body: 'slab', finish: 'natural', color: '#e8b765', guard: 'black', pickups: 'sss', pickupColor: '#1a1613', metal: 'chrome', neck: 'maple', strapColor: '#7a4522', head: 'inline' },
    theme: { bg: '#d9b26f', card: '#fff6e2', ink: '#3a2110', accent: '#8c3a1b', sun: '#e8a020', show: 'Rye', texture: 'tweed', round: 60, line: 3 },
    stage: { scene: 'theatre', color: '#1d120b', light1: '#ffcf7a', light2: '#ff9d4d', light3: '#ffe3b0' }, notes: { shape: 'tile', ...strings('#f2d3a0', '#e8a020', '#d9682a', '#c9483a', '#8fb35c', '#6fa8b8') }, sound: { riff: 'blues', click: 'stick' } } },
  { id: 'punk', name: 'Photocopied', look: {
    guitar: { body: 'single', finish: 'checker', color: '#f6f6f2', color2: '#111111', guard: 'none', pickups: 'h', pickupColor: '#111111', metal: 'black', neck: 'ebony', wear: 60, strapColor: '#ffe600', head: 'three' },
    theme: { bg: '#ffe600', card: '#ffffff', ink: '#0c0c0c', accent: '#e6006f', sun: '#ffe600', show: 'Permanent Marker', texture: 'dots', round: 0, line: 5 },
    stage: { scene: 'garage', color: '#101010', light1: '#ffe600', light2: '#ffffff', light3: '#e6006f' }, notes: { shape: 'tile', burst: 'notes', ...strings('#ff4fa3', '#ffe600', '#ffffff', '#5ad1ff', '#ff8a00', '#ff3b30') }, sound: { riff: 'garage', pluck: 'fuzz' } } },
  { id: 'camp', name: 'Campfire', look: {
    guitar: { body: 'acoustic', finish: 'natural', color: '#e2a65a', guard: 'tortoise', metal: 'gold', neck: 'rosewood', inlay: 'dots', strapColor: '#4c6b3a', head: 'three' },
    theme: { bg: '#33513f', card: '#f7efdc', ink: '#1f2a1f', accent: '#d2622a', sun: '#ffc04d', show: 'Righteous', texture: 'wood', round: 120, line: 3 },
    stage: { scene: 'campfire', color: '#120f0b', light1: '#ff8a3a', light2: '#ffb24d', light3: '#5b7bd6', haze: 80 }, notes: { shape: 'round', burst: 'fire', ...strings('#ffd08a', '#ffae4d', '#ff7a3a', '#a9cf6d', '#6fc2a8', '#7fa7f0') }, sound: { tone: '25', riff: 'folk', pluck: 'nylon', click: 'block' } } },
  { id: 'metal', name: 'Steel and thunder', look: {
    guitar: { body: 'vee', finish: 'gloss', color: '#111114', guard: 'none', pickups: 'hh', pickupColor: '#0a0a0b', metal: 'black', neck: 'ebony', inlay: 'fins', head: 'point', headPaint: true, strapColor: '#5c0d12' },
    theme: { bg: '#1a1a1d', card: '#2a2a2f', ink: '#f1efea', accent: '#c3121d', sun: '#ff6a2a', show: 'Metal Mania', texture: 'tolex', round: 20, line: 2 },
    stage: { scene: 'arena', color: '#0a0708', light1: '#ff2a1c', light2: '#ffffff', light3: '#ff6a1c', lights: 95 }, notes: { shape: 'gem', burst: 'fire', tilt: 16, ...strings('#f5f5f0', '#ffc9a0', '#ff9a4d', '#ff6a2a', '#ff3b2a', '#c81e4a') }, sound: { tone: '30', riff: 'metal', pluck: 'fuzz', click: 'hat' } } },
  { id: 'bit', name: '8-bit', look: {
    guitar: { body: 'bolt', finish: 'stripes', color: '#36d13b', color2: '#0b2d7a', guard: 'white', pickups: 'hh', metal: 'chrome', neck: 'maple', inlay: 'blocks', head: 'point' },
    theme: { bg: '#5c94fc', card: '#fcfcfc', ink: '#0a1030', accent: '#d82800', sun: '#fcd000', show: 'Press Start 2P', texture: 'check', round: 0, line: 4 },
    stage: { scene: 'space', color: '#050514', light1: '#fcd000', light2: '#5c94fc', light3: '#58f898' }, notes: { shape: 'tile', burst: 'sparks', ...strings('#f878f8', '#58d854', '#fc9838', '#3cbcfc', '#f8d820', '#f83800') }, sound: { tone: '80', click: 'beep', riff: 'surf' } } },
  { id: 'gum', name: 'Bubblegum', look: {
    guitar: { body: 'horns', finish: 'sparkle', color: '#ff7eb6', color2: '#ffd1ea', guard: 'pearl', pickups: 'hh', pickupColor: '#ffffff', metal: 'gold', neck: 'maple', inlay: 'stars', head: 'three', headPaint: true, strapColor: '#9a7bff' },
    theme: { bg: '#ffc2de', card: '#fffafd', ink: '#4a1740', accent: '#8a4bdb', sun: '#ffcf33', show: 'Bungee', texture: 'dots', round: 180, line: 3 },
    stage: { scene: 'arena', color: '#1d0f24', light1: '#ff7eb6', light2: '#b79bff', light3: '#7fe0ff' }, notes: { shape: 'pick', burst: 'notes', ...strings('#ff8fc4', '#ffc46b', '#fff08a', '#8ff0b5', '#86d9ff', '#c5a3ff') }, sound: { riff: 'folk' } } },
  { id: 'clear', name: 'Big and clear', look: {
    guitar: { body: 'double', finish: 'gloss', color: '#0072b2', guard: 'white', neck: 'maple' },
    theme: { bg: '#ffffff', card: '#ffffff', ink: '#000000', accent: '#0b4f8a', sun: '#ffd400', show: 'Archivo Variable', body: 'Atkinson Hyperlegible', texture: 'none', round: 60, line: 4 },
    stage: { scene: 'plain', color: '#000000', lights: 0, haze: 0 }, notes: { shape: 'tile', size: 130, burst: 'rings', ...strings('#cc79a7', '#56b4e9', '#ffffff', '#f0e442', '#e69f00', '#37d6a0') } } },
];

/** Lays a partial look over the defaults for the sections it is about, keeping personal choices. */
export function applyPart(now: Look, part: Part): Look {
  const out = structuredClone(now) as unknown as Loose;
  for (const s of ['guitar', 'theme', 'stage', 'notes', 'sound'] as Sec[]) for (const c of controls(s)) {
    if (c.t === 'pic') continue; // photos stay chosen, ready for “My photo”
    if (c.keep && !(part[s] && c.k in part[s]!)) continue;
    out[s][c.k] = (part[s] as Record<string, unknown> | undefined)?.[c.k] ?? c.d;
  }
  return cleanLook(out);
}

const any = <A>(a: readonly A[]) => a[Math.floor(Math.random() * a.length)];
const hsl = (h: number, s: number, l: number) => { const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
/** Shuffles a section, or several. Themes get colors that go together instead of six random ones. */
export function shuffle(now: Look, secs: Sec[]): Look {
  const out = structuredClone(now) as unknown as Loose;
  for (const s of secs) {
    for (const c of controls(s)) {
      if (c.keep || c.t === 'pic' || c.t === 'text' || c.t === 'key' || c.t === 'order') continue;
      if (c.t === 'pick') out[s][c.k] = any(c.o.filter((o) => o[0] !== 'photo' && o[0] !== 'mine'))[0];
      if (c.t === 'toggle') out[s][c.k] = Math.random() < 0.6;
      if (c.t === 'range') out[s][c.k] = c.k === 'wear' ? (Math.random() < 0.6 ? 0 : Math.round(Math.random() * 14) * 5) : c.k === 'tilt' ? any([0, 0, 0, 12, 20]) : c.min + Math.round((Math.random() * (c.max - c.min)) / c.step) * c.step;
      if (c.t === 'color') out[s][c.k] = hsl(Math.random() * 360, 0.35 + Math.random() * 0.55, 0.3 + Math.random() * 0.45);
    }
    const h = Math.random() * 360, dark = Math.random() < 0.4, off = any([30, 150, 180, 210]);
    if (s === 'theme') Object.assign(out.theme, { bg: hsl(h, dark ? 0.35 : 0.5, dark ? 0.13 : 0.68), card: hsl(h, dark ? 0.28 : 0.6, dark ? 0.22 : 0.97), ink: hsl(h, 0.3, dark ? 0.94 : 0.12), accent: hsl(h + off, 0.75, dark ? 0.58 : 0.42), sun: hsl(h + off + 40, 0.95, 0.6), line: any([2, 3, 3, 4]), round: any([0, 40, 100, 140, 200]) });
    if (s === 'notes') for (let i = 0; i < 6; i++) out.notes[`s${i + 1}`] = hsl(h + i * 52, 0.85, 0.66);
    if (s === 'stage') Object.assign(out.stage, { color: hsl(h, 0.35, 0.07), light1: hsl(h, 0.95, 0.62), light2: hsl(h + 60, 0.9, 0.65), light3: hsl(h + off, 0.9, 0.62) });
    if (s === 'you') { out.you.skin = any(['#f3d3bb', '#e9b48a', '#d79a6e', '#c98f63', '#a8683f', '#8d5a36', '#6a4026', '#8fc7e8', '#9bd48a']); out.you.hairColor = any(['#1c1512', '#3a2113', '#74402a', '#c98a3a', '#e8d08a', '#c9d1d6', '#e5402b', '#35c46f', '#b678f2', '#41a8ff']); }
  }
  return cleanLook(out);
}

// ------------------------------------------------------------- codes to share

const SHARED: Sec[] = ['guitar', 'you', 'theme', 'stage', 'notes', 'sound'];
export function toCode(l: Look): string {
  const diff: Loose = {};
  for (const s of SHARED) for (const c of controls(s)) {
    if (c.local || c.t === 'pic') continue;
    const v = (l as unknown as Loose)[s][c.k];
    if (v !== c.d) (diff[s] ??= {})[c.k] = v;
  }
  return `GP1.${btoa(unescape(encodeURIComponent(JSON.stringify(diff)))).replace(/=+$/, '')}`;
}
export function fromCode(code: string, now: Look): Look {
  let d: Loose;
  try {
    const m = code.trim().match(/^GP1\.([A-Za-z0-9+/]+)$/);
    d = JSON.parse(decodeURIComponent(escape(atob(m![1]))));
  } catch { throw new Error('That isn’t a look code. They start with GP1.'); }
  const out = structuredClone(now) as unknown as Loose;
  for (const s of SHARED) for (const c of controls(s)) if (!c.local && c.t !== 'pic') out[s][c.k] = d[s]?.[c.k] ?? c.d;
  return cleanLook(out);
}
