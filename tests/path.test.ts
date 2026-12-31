import { beforeEach, describe, expect, it } from 'vitest';
import { CATS } from '../src/lib/cats';
import { SCENES } from '../src/lib/look';
import { findSong } from '../src/lib/library';
import { chordShape } from '../src/lib/music';
import { CHAPTERS, isAhead, nextStep, passStep, shortOf, skipTo, STEPS, stepOf } from '../src/lib/path';
import { ASKS, EARS } from '../src/lib/ear';
import { PATTERNS } from '../src/lib/strum';
import { LESSON_SONGS } from '../src/lib/songs';
import { FRESH, getProgress, setProgress, upgrade } from '../src/lib/store';
import { load } from './load';

beforeEach(() => setProgress(structuredClone(FRESH)));

describe('lesson path', () => {
  it('every step points at something real', () => {
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
    for (const c of CHAPTERS) { expect(CATS[c.host], c.host).toBeTruthy(); expect(SCENES.some((s) => s[0] === c.scene), c.scene).toBe(true); }
    for (const s of STEPS) {
      expect(s.cards.length, s.id).toBeGreaterThan(0);
      if (s.kind === 'play') expect(findSong(s.song), s.song).toBeTruthy();
      if (s.kind === 'strum') { expect(PATTERNS.some((x) => x.id === s.pattern), s.pattern).toBe(true); expect(s.bpm % 5).toBe(0); }
      if (s.kind === 'ear') { expect(EARS.some((x) => x.id === s.set), s.set).toBe(true); expect(s.need).toBeLessThanOrEqual(ASKS); }
      for (const c of s.cards) for (const x of c.chords ?? []) expect(chordShape(x), x).toBeTruthy();
    }
    for (const s of LESSON_SONGS) expect(STEPS.some((x) => x.kind === 'play' && x.song === s.id), s.id).toBe(true);
  });
  it('backing parts are as long as yours and in guitar range', () => {
    const backed = LESSON_SONGS.map((s) => load(s.tex!)).filter((s) => s.tracks.length > 1);
    expect(backed.length).toBe(3);
    for (const s of backed) expect(s.tracks[1].staves[0].bars.length, s.title).toBe(s.tracks[0].staves[0].bars.length);
  });
  it('pays once, moves on, and gives the figure for the first full song', () => {
    expect(nextStep(getProgress())!.id).toBe('strings');
    expect(passStep('strings')).toMatchObject({ first: true, picks: 10, next: { id: 'tune' } });
    expect(passStep('strings')).toMatchObject({ first: false, picks: 0 });
    expect(getProgress().picks).toBe(10);
    skipTo('saints');
    expect(getProgress().path.tune.skipped).toBe(true);
    expect(getProgress().path.strings.skipped).toBeUndefined();
    expect(getProgress().figures).not.toContain('plunk');
    expect(passStep('saints').figures).toContain('plunk');
    expect(nextStep(getProgress())!.id).toBe('power');
  });
  it('knows which steps are ahead, and when a chapter is finished', () => {
    expect(isAhead(getProgress(), 'strings')).toBe(false);
    expect(isAhead(getProgress(), 'sun')).toBe(true);
    const got = CHAPTERS[0].steps.map((s) => passStep(s.id).chapter?.id);
    expect(got).toEqual([undefined, undefined, undefined, undefined, 'plug-in']);
    for (const s of STEPS) passStep(s.id);
    expect(nextStep(getProgress())).toBeUndefined();
    expect(passStep('sun').next).toBeUndefined();
  });
  it('a lesson added to an old chapter doesn’t pull anyone back', () => {
    const added = ['ear-strings', 'strum-downs', 'strum-pairs', 'ear-chords'];
    // Someone who had got as far as Rising Sun before these existed.
    for (const s of STEPS) { if (s.id === 'sun') break; if (!added.includes(s.id)) passStep(s.id); }
    expect(nextStep(getProgress())!.id).toBe('sun');
    expect(isAhead(getProgress(), 'sun')).toBe(false);
    for (const id of added) expect(isAhead(getProgress(), id)).toBe(false);
    expect(isAhead(getProgress(), 'do-hammer')).toBe(true);
    for (const s of STEPS.slice(STEPS.findIndex((x) => x.id === 'sun'))) passStep(s.id);
    // Only then does it offer what was missed.
    for (const id of added) { expect(nextStep(getProgress())!.id).toBe(id); passStep(id); }
    expect(nextStep(getProgress())).toBeUndefined();
  });
  it('says what is missing', () => {
    const ode = stepOf('ode')!, run = { acc: 0.9, speed: 0.7, waited: false };
    expect(shortOf(ode, run)).toBeNull();
    expect(shortOf(ode, { ...run, acc: null })).toBeNull();
    expect(shortOf(ode, { ...run, acc: 0.5 })).toContain('70%');
    expect(shortOf(ode, { ...run, speed: 0.6 })).toContain('60% speed');
    expect(shortOf(ode, { ...run, waited: true })).toContain('Wait for me');
  });
  it('older saves get the lesson card once', () => {
    const old: any = structuredClone(FRESH); delete old.path; old.look.home.order = 'daily,gig,songs';
    const up = upgrade(old);
    expect(up.look.home.order).toBe('daily,gig,lesson,songs');
    up.look.home.order = 'gig';
    expect(upgrade(up).look.home.order).toBe('gig');
  });
});
