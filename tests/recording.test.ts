import { describe, expect, it } from 'vitest';
import * as at from '@coderline/alphatab';
import { finishSong, rateRun, todaysQuests } from '../src/lib/game';
import type { Song } from '../src/lib/songs';
import { getProgress } from '../src/lib/store';
import { fromName, id3 } from '../src/lib/tags';
import { beatAt, rechord, refit, tabOf, type Heard } from '../src/lib/transcribe';

/** A band that slows down: the bars get longer and longer. */
const beats = Array.from({ length: 17 }, (_, i) => 1.2 + i * 0.5 + i * i * 0.004).slice(0, 16);
const heard: Heard = { meter: 4, cents: 0, beats, chords: ['', '', ...Array(6).fill('G'), ...Array(2).fill('C'), ...Array(2).fill('D'), ...Array(4).fill('Em')] };
const open = (tex: string) => at.importer.ScoreLoader.loadAlphaTex(tex, new at.Settings());
/** Seconds each bar starts at, from the speeds written in the tab. */
const starts = (s: at.model.Score) => { let t = 0; return s.masterBars.map((b) => { const was = t; t += (b.calculateDuration(false) / 960) * (60 / b.tempoAutomations[0].value); return was; }); };

describe('a tab made from a recording', () => {
  it('keeps time with a band that slows down', () => {
    const song = tabOf(heard, 'Test'), score = open(song.tex!);
    expect(song.offset).toBeCloseTo(beats[0], 6);
    expect(score.masterBars).toHaveLength(4);
    starts(score).forEach((t, i) => expect(t + song.offset!).toBeCloseTo(beats[i * 4], 2));
  });
  it('strums every beat, rests before the music, and changes chord inside a bar', () => {
    const bars = open(tabOf(heard, 'Test').tex!).tracks[0].staves[0].bars.map((b) => b.voices[0].beats);
    expect(bars[0].map((b) => b.notes.length > 0)).toEqual([false, false, true, true]);
    expect(bars[2].map((b) => b.chord?.name ?? '')).toEqual(['C', '', 'D', '']);
  });
  it('counts in three', () => {
    const score = open(tabOf({ ...heard, meter: 3, beats: beats.slice(0, 12), chords: Array(12).fill('Am') }, 'Waltz').tex!);
    expect(score.masterBars.map((b) => b.timeSignatureNumerator)).toEqual([3, 3, 3, 3]);
  });
  it('gives two parts once every note is written, both in time', () => {
    const notes = [4, 5, 6.5, 8, 13].map((b) => ({ time: beats[Math.floor(b)] + (b % 1) * (beats[Math.floor(b) + 1] - beats[Math.floor(b)]), dur: 0.3, midi: 64 }));
    const score = open(tabOf({ ...heard, notes }, 'Both').tex!);
    expect(score.tracks.map((t) => t.name)).toEqual(['Every note', 'Chords']);
    expect(score.tracks.map((t) => t.staves[0].bars.length)).toEqual([4, 4]);
    starts(score).forEach((t, i) => expect(t).toBeCloseTo(beats[i * 4] - beats[0], 2));
    const played = score.tracks[0].staves[0].bars.flatMap((b) => b.voices[0].beats.filter((x) => x.notes.some((n) => !n.isTieDestination)).map((x) => b.index * 4 + x.playbackStart / 960));
    expect(played).toEqual([4, 5, 6.5, 8, 13]);
  });
  it('says so when the recording is tuned differently', () => {
    expect(tabOf(heard, 'x').tip).toBeUndefined();
    expect(tabOf({ ...heard, cents: -30 }, 'x').tip).toMatch(/lower than usual, by 30 cents/);
  });
  it('finds the beat a moment falls on', () => {
    expect(beatAt([1, 2, 4], 3)).toBe(1.5);
    expect(beatAt([1, 2, 4], 0.5)).toBe(-0.5);
    expect(beatAt([1, 2, 4], 6)).toBe(3);
  });
});

describe('putting it right', () => {
  it('moves, doubles, halves and turns the beat', () => {
    expect(refit([0, 1, 2, 3], 4, 'later').beats).toEqual([0.5, 1.5, 2.5]);
    expect(refit([0, 1, 2, 3], 4, 'twice').beats).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3]);
    expect(refit([0, 1, 2, 3], 4, 'half').beats).toEqual([0, 2]);
    expect(refit([0, 1, 2, 3], 4, 'bar').beats).toEqual([1, 2, 3]);
    expect(refit([0, 1, 2, 3], 4, 'meter').meter).toBe(3);
  });
  it('changes the chord in one bar only', () => {
    const song = { id: 'a', title: 'x', ...tabOf(heard, 'x') } as Song, next = rechord(song, 1, 'Bm');
    expect(next.heard!.chords.slice(4, 8)).toEqual(['Bm', 'Bm', 'Bm', 'Bm']);
    expect(next.heard!.chords.slice(8)).toEqual(heard.chords.slice(8));
    expect(next.tex).toContain('ch "Bm"');
  });
});

describe('what a song file is called', () => {
  it('reads artist and title from the name', () => {
    expect(fromName('03 - The Someones - Small Town.mp3')).toEqual({ artist: 'The Someones', title: 'Small Town' });
    expect(fromName('Someone - Little Song (Official Video) [dQw4w9WgXcQ].webm')).toEqual({ artist: 'Someone', title: 'Little Song' });
    expect(fromName('my_demo (live).wav')).toEqual({ artist: '', title: 'my demo (live)' });
    expect(fromName('99 Balloons.mp3').title).toBe('99 Balloons');
  });
  it('reads the label inside an MP3, and shrugs at a broken one', () => {
    const frame = (id: string, body: number[]) => [...id].map((c) => c.charCodeAt(0)).concat([0, 0, 0, body.length, 0, 0], body);
    const body = [...frame('TIT2', [3, ...new TextEncoder().encode('Café')]), ...frame('TPE1', [1, 0xff, 0xfe, 0x41, 0, 0x62, 0])];
    const file = Uint8Array.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, body.length + 10, ...body, ...Array(20).fill(0)]);
    expect(id3(file)).toEqual({ title: 'Café', artist: 'Ab' });
    for (let cut = 0; cut < file.length; cut++) expect(() => id3(file.slice(0, cut))).not.toThrow();
    expect(id3(Uint8Array.from({ length: 400 }, (_, i) => (i < 3 ? [0x49, 0x44, 0x33][i] : 255)))).toEqual({ title: '', artist: '' });
  });
});

describe('without a mic', () => {
  it('lets you give the stars, and never invents a percentage', () => {
    finishSong({ songId: 'greensleeves', acc: null, hits: 0, combo: 0, speed: 1, seconds: 60 });
    expect(getProgress().best.greensleeves).toBeUndefined();
    rateRun('greensleeves', 2, 1, false);
    expect(getProgress().best.greensleeves).toEqual({ acc: 0, speed: 1, stars: 2 });
    rateRun('greensleeves', 1, 1, false);
    expect(getProgress().best.greensleeves.stars).toBe(2);
    finishSong({ songId: 'greensleeves', acc: 0.6, hits: 5, combo: 3, speed: 1, seconds: 60 });
    expect(getProgress().best.greensleeves).toMatchObject({ acc: 0.6, stars: 2 });
  });
  it('never asks for notes hit with a mic', () => {
    expect(todaysQuests(getProgress(), true).map((q) => q.id)).not.toContain('hits');
    expect(todaysQuests(getProgress(), true)).toHaveLength(3);
  });
});
