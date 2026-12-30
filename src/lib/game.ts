/** Levels, daily rewards, quests, and how each figure is earned. */
import { getProgress, setProgress, today, yesterday, type Progress } from './store.ts';
import { SONGBOOK } from './songs.ts';

export const xpFor = (level: number) => 80 + 40 * level;
export function levelOf(xp: number) {
  let level = 1, left = xp;
  while (left >= xpFor(level)) { left -= xpFor(level); level++; }
  return { level, into: left, need: xpFor(level) };
}
export const RANKS = ['Bedroom player', 'Porch picker', 'Garage band', 'Open-mic regular', 'Bar band', 'Opening act', 'Tour bus', 'Headliner', 'Festival closer', 'Legend'];
export const rankOf = (level: number) => RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 3))];

export const DAILY = [10, 15, 20, 25, 30, 40, 75];
export const canClaim = (p: Progress) => p.daily.claimed !== today();
export function claimDaily() {
  const p = getProgress();
  if (!canClaim(p)) return null;
  const day = p.daily.day % 7;
  setProgress({ picks: p.picks + DAILY[day], daily: { claimed: today(), day: p.daily.day + 1 } });
  return { picks: DAILY[day], figures: checkUnlocks() };
}

// ------------------------------------------------------------- quests

type Quest = { id: string; text: string; goal: number; stat: (p: Progress) => number };
export const QUESTS: Quest[] = [
  { id: 'songs', text: 'Finish 3 songs', goal: 3, stat: (p) => p.stats.songs },
  { id: 'hits', text: 'Hit 80 notes with the mic on', goal: 80, stat: (p) => p.stats.hits },
  { id: 'time', text: 'Play for 10 minutes', goal: 600, stat: (p) => p.stats.seconds },
  { id: 'changes', text: 'Make 20 chord changes', goal: 20, stat: (p) => p.stats.changes },
  { id: 'found', text: 'Find 15 notes on the neck', goal: 15, stat: (p) => p.stats.found },
  { id: 'loops', text: 'Loop a tricky part 5 times', goal: 5, stat: (p) => p.stats.loops },
];
export const QUEST_PICKS = 15;

/** Three quests a day, the same three all day. */
export function todaysQuests(p: Progress) {
  const d = today();
  const seed = [...d].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pool = [...QUESTS], out: Quest[] = [];
  for (let i = 0; i < 3; i++) out.push(pool.splice((seed >>> (i * 5)) % pool.length, 1)[0]);
  const fresh = p.quests.date !== d;
  return out.map((q) => ({
    ...q, done: !fresh && p.quests.done.includes(q.id),
    value: fresh ? 0 : Math.min(q.goal, q.stat(p) - (p.quests.base[q.id] ?? q.stat(p))),
  }));
}
export function rollQuests() {
  const p = getProgress();
  if (p.quests.date !== today()) setProgress({ quests: { date: today(), done: [], base: Object.fromEntries(QUESTS.map((q) => [q.id, q.stat(p)])) } });
}
function settleQuests(): string[] {
  const p = getProgress();
  const won = todaysQuests(p).filter((q) => !q.done && q.value >= q.goal);
  if (won.length) setProgress({ picks: p.picks + won.length * QUEST_PICKS, quests: { ...p.quests, done: [...p.quests.done, ...won.map((q) => q.id)] } });
  return won.map((q) => q.text);
}

// ------------------------------------------------------------- figures

export type FigureInfo = { id: string; name: string; bio: string; how: string; goal: number; have: (p: Progress) => number; price?: number };
const plays = (p: Progress, id: string) => p.plays[id] ?? 0;
const styleCount = (p: Progress, style: string) => SONGBOOK.filter((s) => s.style === style && plays(p, s.id) > 0).length;
const styleplays = (p: Progress, style: string) => SONGBOOK.filter((s) => s.style === style).reduce((n, s) => n + plays(p, s.id), 0);

export const FIGURES: FigureInfo[] = [
  { id: 'patch', name: 'Doze', bio: 'Solves any song by the second chorus. Runs entirely on cake.', how: 'With you from the start', goal: 0, have: () => 0 },
  { id: 'spike', name: 'Kazu', bio: 'Trains all night. Shouts the name of every chord.', how: 'Finish Power Chord Stomp 5 times', goal: 5, have: (p) => plays(p, 'power-stomp') },
  { id: 'marlo', name: 'Valentino', bio: 'Strikes a pose between every note. Is always posing.', how: 'Finish the Twelve-Bar Shuffle 5 times', goal: 5, have: (p) => plays(p, 'twelve-bar') },
  { id: 'brine', name: 'Captain Brine', bio: 'Keeps time by the waves.', how: 'Finish Drunken Sailor 5 times', goal: 5, have: (p) => plays(p, 'drunken-sailor') },
  { id: 'wren', name: 'Wren', bio: 'Learned every song from somebody’s grandmother.', how: 'Finish 3 different Folk songs', goal: 3, have: (p) => styleCount(p, 'Folk') },
  { id: 'baron', name: 'Baron von Riff', bio: 'Insists the wig is his real hair.', how: 'Finish 4 different Classical pieces', goal: 4, have: (p) => styleCount(p, 'Classical') },
  { id: 'frost', name: 'Frostbite', bio: 'Only comes down from the mountain for the holidays.', how: 'Play Holiday songs 5 times', goal: 5, have: (p) => styleplays(p, 'Holiday') },
  { id: 'dot', name: 'D.O.T.', bio: 'Transcribes in its sleep mode.', how: 'Add your own song', goal: 1, have: (p) => p.stats.imports },
  { id: 'grim', name: 'Grim', bio: 'Very loud. Very polite.', how: 'Hit 40 notes in a row with the mic on', goal: 40, have: (p) => p.stats.combo },
  { id: 'nova', name: 'Nova', bio: 'In space, everyone can hear you shred.', how: 'Hit 1,000 notes with the mic on', goal: 1000, have: (p) => p.stats.hits },
  { id: 'midnight', name: 'Ash', bio: 'Quit smoking nine times this week.', how: 'Play 7 days in a row', goal: 7, have: (p) => p.streak.best },
  { id: 'disco', name: 'Ronnie Glitter', bio: 'Brought the mirror ball from home.', how: 'Claim 7 daily rewards', goal: 7, have: (p) => p.daily.day },
  { id: 'goldie', name: 'Doc Hazard', bio: 'It’s just chemistry. The tone is 99.1% pure.', how: 'Earn 3 stars on 8 songs', goal: 8, have: (p) => Object.values(p.best).filter((b) => b.stars >= 3).length },
  { id: 'plunk', name: 'Old Plunk', bio: 'Taught everyone you’ve ever heard of. Won’t say who.', how: 'Play your first full song on the lesson path', goal: 1, have: (p) => (p.path.saints && !p.path.saints.skipped ? 1 : 0) },
  { id: 'duck', name: 'Sir Quacksalot', bio: 'Plays by ear. Has no visible ears.', how: 'Trade 120 picks', goal: 120, have: (p) => p.picks, price: 120 },
  { id: 'boo', name: 'Boo', bio: 'Great sustain. Goes straight through the walls.', how: 'Trade 250 picks', goal: 250, have: (p) => p.picks, price: 250 },
  { id: 'king', name: 'Hollywood Hank', bio: 'Was in a very famous TV show. Will tell you about it.', how: 'Trade 500 picks', goal: 500, have: (p) => p.picks, price: 500 },
];

/** Gives out any figure whose goal is now met. Returns the new ones. */
export function checkUnlocks(): string[] {
  const p = getProgress();
  const won = FIGURES.filter((f) => !f.price && !p.figures.includes(f.id) && f.have(p) >= f.goal).map((f) => f.id);
  if (won.length) setProgress({ figures: [...p.figures, ...won], unseen: [...p.unseen, ...won] });
  return won;
}
export function buyFigure(id: string): boolean {
  const p = getProgress(), f = FIGURES.find((x) => x.id === id);
  if (!f?.price || p.figures.includes(id) || p.picks < f.price) return false;
  setProgress({ picks: p.picks - f.price, figures: [...p.figures, id], unseen: [...p.unseen, id] });
  return true;
}

// ------------------------------------------------------------- rewards for playing

export const starsFor = (acc: number) => (acc >= 0.92 ? 3 : acc >= 0.75 ? 2 : acc >= 0.5 ? 1 : 0);

export function bump(stats: Partial<Progress['stats']>) {
  const p = getProgress();
  const s = { ...p.stats };
  for (const [k, v] of Object.entries(stats) as [keyof typeof s, number][]) s[k] = k === 'combo' ? Math.max(s.combo, v) : s[k] + v;
  const day = p.today.date === today() ? p.today.seconds : 0;
  setProgress({ stats: s, ...(stats.seconds ? { today: { date: today(), seconds: day + stats.seconds } } : {}) });
  return { quests: settleQuests(), figures: checkUnlocks() };
}

/** Seconds played today. */
export const playedToday = (p: Progress) => (p.today.date === today() ? p.today.seconds : 0);

/** Counts today towards the streak. */
export function markPractised() {
  const p = getProgress();
  if (p.streak.last === today()) return;
  const count = p.streak.last === yesterday() ? p.streak.count + 1 : 1;
  setProgress({ streak: { last: today(), count, best: Math.max(p.streak.best, count) } });
}

export type PlayResult = { songId: string; acc: number | null; hits: number; combo: number; speed: number; seconds: number };
export type Reward = { xp: number; picks: number; stars: number; record: boolean; levelUp: number | null; quests: string[]; figures: string[] };

export function finishSong(r: PlayResult): Reward {
  markPractised();
  const p = getProgress();
  const stars = r.acc === null ? 0 : starsFor(r.acc);
  const xp = Math.round(20 + Math.min(60, r.seconds / 4) + (r.acc ?? 0) * 60 * Math.min(1, r.speed));
  const picks = 5 + stars * 5;
  const old = p.best[r.songId];
  const score = (b?: { acc: number; speed: number }) => (b ? b.acc * Math.min(1, b.speed) : -1);
  const mine = r.acc === null ? null : { acc: r.acc, speed: r.speed, stars: Math.max(stars, old?.stars ?? 0) };
  const record = !!mine && mine.acc > 0 && score(mine) > score(old);
  const before = levelOf(p.xp).level;
  setProgress({
    xp: p.xp + xp, picks: p.picks + picks,
    plays: { ...p.plays, [r.songId]: plays(p, r.songId) + 1 },
    recent: [r.songId, ...p.recent.filter((x) => x !== r.songId)].slice(0, 12),
    best: mine && (record || old) ? { ...p.best, [r.songId]: record ? mine : { ...old!, stars: mine.stars } } : p.best,
  });
  const got = bump({ songs: 1, combo: r.combo });
  const after = levelOf(p.xp + xp).level;
  return { xp, picks, stars, record, levelUp: after > before ? after : null, ...got };
}
