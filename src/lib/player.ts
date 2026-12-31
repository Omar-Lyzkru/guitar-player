/**
 * The stage engine. Loads a song, plays it (tab synth, original recording, or "wait for me"),
 * and keeps one smooth clock that the picture and the scoring both read.
 */
import type * as AT from '@coderline/alphatab';
import { assignFingers, assignFrets } from './music.ts';
import { audio, click, pluck, strum } from './audio.ts';
import { ease, type Eased, type Way } from './easy.ts';
import type { Group, StageNote } from './judge.ts';
import type { Song } from './songs.ts';

declare global { interface Window { alphaTab: typeof AT } }

export const ENGINE = `${import.meta.env?.BASE_URL ?? './'}engine/`;
let engine: Promise<void> | null = null;
export const loadEngine = () => (engine ??= new Promise<void>((ok, no) => {
  const s = document.createElement('script');
  s.src = ENGINE + 'alphaTab.min.js';
  s.onload = () => ok();
  s.onerror = () => { engine = null; no(new Error('The tab engine didn’t load. Reload the page.')); };
  document.head.append(s);
}));

/**
 * The tab engine opens its own sound output, closes it with every song, and keeps asking how late the sound is.
 * In Firefox on Linux that question can freeze the whole page if it comes while the sound is starting.
 * So hand it the app's own output, which stays open, and there answer with a usual delay without asking the browser.
 */
let shared = false;
function shareSound() {
  if (shared) return;
  shared = true;
  const ctx = audio(), Real = window.AudioContext;
  ctx.close = ctx.suspend = async () => {};
  if (navigator.userAgent.includes('Firefox')) Object.defineProperty(ctx, 'outputLatency', { get: () => 0.03 });
  const One = function () { return ctx; } as unknown as typeof AudioContext;
  One.prototype = Real.prototype;
  window.AudioContext = One;
}

/** Reads a Guitar Pro or MusicXML file, or says plainly that it can't. */
export async function readScore(data: ArrayBuffer): Promise<AT.model.Score> {
  await loadEngine();
  try { return window.alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(data), new window.alphaTab.Settings()); }
  catch { throw new Error('That file couldn’t be read. Guitar Pro (.gp, .gpx, .gp3–5) and MusicXML files work.'); }
}

export type Bar = { start: number; end: number; startTick: number; endTick: number };
type Beat = { t: number; first: boolean };
export type TrackInfo = { index: number; name: string };
type Mode = 'synth' | 'audio' | 'wait';

/** How this note is played, if it isn't simply picked. */
function trickOf(n: AT.model.Note): Pick<StageNote, 'trick' | 'bend'> {
  const from = n.hammerPullOrigin;
  if (from) return { trick: n.fret < from.fret ? 'p' : 'h' };
  if (n.slideOrigin) return { trick: 's' };
  if (n.hasBend) { const top = Math.max(...n.bendPoints!.map((b) => b.value)) / 2; if (top >= 0.5) return { trick: 'b', bend: top }; }
  if (n.isPalmMute) return { trick: 'm' };
  return n.vibrato || n.beat.vibrato ? { trick: 'v' } : {};
}

export class Player {
  groups: Group[] = [];
  bars: Bar[] = [];
  tracks: TrackInfo[] = [];
  track = 0;
  tuning: number[] = [64, 59, 55, 50, 45, 40];
  duration = 0;
  beatSeconds = 0.5;
  /** Seconds at normal speed */
  time = 0;
  speed = 1;
  playing = false;
  loop: [number, number] | null = null;
  waiting = false;
  /** Wait mode: the group we're stopped at */
  cursor = 0;
  metronome = false;
  countIn = true;
  counting = false;
  ready = false;
  hasAudio = false;
  useAudio = false;

  onChange = () => {};
  onEnd = () => {};
  onLoop = () => {};
  onError = (_: string) => {};

  private api: AT.AlphaTabApi | null = null;
  private el: HTMLAudioElement | null = null;
  private url = '';
  private raf = 0;
  private last = 0;
  private sync = { t: 0, at: 0 };
  private guideVolume = 1;
  private dead = false;
  private countTimer: ReturnType<typeof setTimeout>[] = [];
  private offset = 0;
  private beats: Beat[] = [];
  private nextBeat = 0;
  /** Set before loading: instrument for your part, volume of the others, frets up or down. */
  tone = 'song';
  band = 1;
  capo = 0;
  /** Easy, medium or as written, and whether to use the suggested capo. Set before loading, or with setWay. */
  way: Way = 3;
  useCapo = false;
  eased: Eased | null = null;
  private song!: Song;
  private onMidi = () => {};

  get mode(): Mode { return this.waiting ? 'wait' : this.useAudio ? 'audio' : 'synth'; }

  async load(song: Song, host: HTMLElement) {
    await loadEngine();
    if (this.dead) return;
    this.song = song;
    shareSound();
    const at = window.alphaTab;
    const api = (this.api = new at.AlphaTabApi(host, {
      core: { fontDirectory: ENGINE + 'font/', engine: 'svg', enableLazyLoading: true, includeNoteBounds: false, logLevel: at.LogLevel.Error },
      display: {
        layoutMode: at.LayoutMode.Page, scale: 1.15, barsPerRow: -1,
        resources: {
          mainGlyphColor: '#eef7ec', secondaryGlyphColor: 'rgba(238,247,236,.45)', staffLineColor: 'rgba(238,247,236,.28)',
          barSeparatorColor: 'rgba(238,247,236,.4)', barNumberColor: '#ffb930', scoreInfoColor: '#eef7ec',
        },
      },
      notation: { elements: { scoreTitle: false, scoreSubTitle: false, scoreArtist: false, scoreAlbum: false, scoreWords: false, scoreMusic: false, scoreWordsAndMusic: false, scoreCopyright: false, trackNames: false, guitarTuning: false } },
      player: {
        playerMode: at.PlayerMode.EnabledSynthesizer, soundFont: ENGINE + 'soundfont/sonivox.sf3', enableCursor: true, enableUserInteraction: true,
        scrollElement: host.parentElement!, scrollOffsetY: -40,
      },
    } as unknown as AT.json.SettingsJson));

    if (song.audio) {
      this.hasAudio = this.useAudio = true;
      this.offset = song.offset ?? 0;
      this.url = URL.createObjectURL(song.audio);
      this.el = new Audio(this.url);
      this.el.preservesPitch = true;
      this.el.addEventListener('ended', () => this.finish());
    }

    api.playerReady.on(() => { this.ready = true; api.metronomeVolume = 0; api.countInVolume = 0; this.applyGuide(); this.onChange(); });
    api.playerPositionChanged.on((e) => {
      if (!api.tickCache || !this.bars.length) return; // fires once before any song is loaded
      if (this.mode !== 'synth') { if (e.isSeek && !this.selfSeek) this.jump(this.toTime(e.currentTick)); return; }
      const t = this.toTime(e.currentTick);
      if (this.playing && t < this.sync.t - 0.3 && this.loop) { this.time = t; this.nextBeat = Math.max(0, this.beats.findIndex((b) => b.t >= t - 0.001)); this.onLoop(); }
      this.sync = { t, at: performance.now() };
      // Jumping around during the count-in reports a position too.
      if (!this.countTimer.length) this.counting = false;
      if (!this.playing) this.time = t;
    });
    api.playerStateChanged.on((e) => {
      if (this.mode !== 'synth') return;
      const on = e.state === at.synth.PlayerState.Playing;
      if (on !== this.playing) { this.playing = on; this.onChange(); }
    });
    api.playerFinished.on(() => { if (this.mode === 'synth' && !this.loop) this.finish(); });

    const loaded = new Promise<void>((ok, no) => {
      api.midiLoad.on(() => { this.read(); this.onMidi(); ok(); });
      api.error.on((e) => no(e));
    });
    api.scoreLoaded.on((s) => {
      this.tracks = s.tracks.map((t, index) => ({ index, name: t.name || `Track ${index + 1}` })).filter((_, i) => !s.tracks[i].staves[0]?.isPercussion);
    });
    if (song.file) {
      const score = await readScore(song.file);
      if (this.dead) return;
      // Start on a six-string guitar part when there is one.
      const guitar = score.tracks.findIndex((t) => t.staves[0]?.tuning.length === 6 && t.playbackInfo.program >= 24 && t.playbackInfo.program <= 31);
      this.track = Math.max(0, guitar >= 0 ? guitar : score.tracks.findIndex((t) => !t.staves[0]?.isPercussion));
    }
    await this.show();
    await loaded;
    if (this.dead) return;
    this.last = performance.now();
    const loop = () => { this.step(); this.raf = requestAnimationFrame(loop); };
    loop();
    this.onChange();
  }

  /** Opens the song afresh, makes it easier if asked, and puts it on the page. */
  private async show() {
    const at = window.alphaTab, song = this.song, settings = new at.Settings();
    const written = () => { try { return at.importer.ScoreLoader.loadAlphaTex(song.tex!, settings); } catch { throw new Error('This song’s tab is damaged. Delete it from Songs and add it again.'); } };
    const score = song.file ? await readScore(song.file) : written();
    if (this.dead) return;
    if (song.file) for (const t of score.tracks) for (const st of t.staves) if (st.isStringed) { st.showTablature = true; st.showStandardNotation = false; }
    this.eased = this.way < 3 ? ease(score, this.track, this.way as 1 | 2, this.useCapo, at.model.Note, settings) : null;
    this.voice(score);
    this.api!.renderScore(score, [this.track]);
  }
  private async rebuild(t = this.time) {
    const loop = this.loop;
    this.pause();
    const done = new Promise<void>((ok) => { this.onMidi = ok; });
    await this.show();
    if (this.dead) return;
    await Promise.race([done, new Promise((ok) => setTimeout(ok, 8000))]);
    if (this.dead) return;
    this.onMidi = () => {};
    this.applyGuide();
    if (loop) this.setLoop(loop);
    this.seek(t);
    this.onChange();
  }
  /** Switches between the easy, medium and full version. The place in the song stays. */
  setWay(way: Way, useCapo = this.useCapo) { this.way = way; this.useCapo = useCapo; return (this.queue = this.queue.then(() => this.rebuild())); }
  /** The same song, written differently. */
  change(song: Song) {
    return (this.queue = this.queue.then(async () => {
      const loops = song.tex!.split('|').length !== this.song.tex!.split('|').length;
      if (loops) this.setLoop(null);
      // Every note was just written down: show that part.
      if (!!song.heard?.notes !== !!this.song.heard?.notes) { this.track = 0; this.written.clear(); }
      this.song = song; this.offset = song.offset ?? 0;
      await this.rebuild();
    }));
  }
  /** One rebuild at a time, however fast the buttons are pressed. */
  private queue: Promise<void> = Promise.resolve();
  /** The capo this part is written for, if any */
  get neckCapo() { return this.api?.score?.tracks[this.track]?.staves[0]?.capo ?? 0; }
  /** Frets everything has moved up by: a capo on the neck, or the guitar's own tuning. */
  get shift() { return this.capo + this.neckCapo; }

  /** What each track was written for, so "As written" can go back to it. */
  private written = new Map<number, number>();
  /** Swap the instrument on your part. */
  private voice(s: AT.model.Score) {
    s.tracks.forEach((t, i) => {
      if (!this.written.has(i)) this.written.set(i, t.playbackInfo.program);
      const mine = i === this.track && this.tone !== 'song' && !t.staves[0]?.isPercussion, program = mine ? +this.tone : this.written.get(i)!;
      t.playbackInfo.program = program;
      if (mine) for (const st of t.staves) for (const b of st.bars) for (const v of b.voices) for (const beat of v.beats) beat.automations = beat.automations.filter((a) => a.type !== window.alphaTab.model.AutomationType.Instrument);
    });
  }
  setTone(tone: string) {
    if (tone === this.tone) return;
    this.tone = tone;
    const s = this.api?.score;
    if (!s || !this.groups.length) return;
    this.swap(() => { this.voice(s); this.api!.loadMidiForScore(); this.applyGuide(); });
  }
  setBand(v: number) { this.band = v; this.applyGuide(); }
  setCapo(n: number) {
    const d = n - this.capo;
    if (!d) return;
    this.capo = n;
    for (const g of this.groups) for (const x of g.notes) x.midi += d;
    this.applyGuide();
  }

  async setTrack(index: number) {
    const s = this.api?.score;
    if (!s) return;
    this.pause();
    this.track = index;
    if (this.way < 3) return this.rebuild(0);
    this.voice(s);
    this.api!.renderTracks([s.tracks[index]]);
    this.read();
    this.applyGuide();
    this.seek(0);
    this.onChange();
  }

  private toTime = (tick: number) => this.api!.tickCache!.tickToTime(tick) / 1000;

  /** Walk the score in playing order (repeats included) and list what to pick, and when. */
  private read() {
    const api = this.api!, score = api.score!, cache = api.tickCache!;
    const staff = score.tracks[this.track].staves[0];
    if (staff.isStringed && staff.tuning.length) this.tuning = [...staff.tuning];
    const strings = this.tuning.length;
    this.bars = []; this.groups = []; this.beats = [];
    let chord = '', due = false;
    cache.masterBars.forEach((mb, b) => {
      this.bars.push({ start: this.toTime(mb.start), end: this.toTime(mb.end), startTick: mb.start, endTick: mb.end });
      const step = (960 * 4) / mb.masterBar.timeSignatureDenominator;
      for (let k = mb.start; k < mb.end - 1; k += step) this.beats.push({ t: this.toTime(k), first: k === mb.start });
      for (const voice of staff.bars[mb.masterBar.index]?.voices ?? []) for (const beat of voice.beats) {
        const tick = mb.start + beat.playbackStart;
        const notes = beat.notes.filter((n) => !n.isTieDestination && !n.isDead);
        const t = this.toTime(tick), dur = this.toTime(tick + beat.playbackDuration) - t;
        if (beat.chord?.name && beat.chord.name !== chord) { chord = beat.chord.name; due = true; }
        const before = this.groups.at(-1);
        for (const n of beat.notes) if (n.isTieDestination && before) before.dur = Math.max(before.dur, t + dur - before.t);
        if (!notes.length) continue;
        const list: StageNote[] = staff.isStringed
          ? notes.map((n) => ({ string: strings - n.string + 1, fret: n.fret, midi: n.realValue + this.capo, finger: 0, ...trickOf(n) }))
          : assignFrets(notes.map((n) => ({ start: 0, dur: 1, midi: n.realValue }))).map((n) => ({ string: n.string, fret: n.fret, midi: n.midi + this.capo, finger: 0 }));
        // A chord named over a rest belongs to the next thing you play.
        const mark = due ? chord : undefined;
        due = false;
        const same = this.groups.find((g) => g.tick === tick);
        if (same) same.notes.push(...list.filter((n) => !same.notes.some((x) => x.string === n.string)));
        else this.groups.push({ i: 0, t, dur, tick, bar: b, notes: list, chord: mark });
      }
    });
    this.groups.sort((a, b) => a.tick - b.tick);
    const fingers = assignFingers(this.groups.map((g) => g.notes));
    const small = [...(this.eased?.shapes.values() ?? [])], fits = (g: Group) => (g.notes.length > 2 ? small.find((s) => s.frets.filter((f) => f >= 0).length === g.notes.length && g.notes.every((n) => s.frets[6 - n.string] === n.fret)) : undefined);
    this.groups.forEach((g, i) => { const s = fits(g); g.i = i; g.notes.forEach((n, k) => { n.finger = s ? s.fingers[6 - n.string] : fingers[i][k]; }); });
    this.duration = this.bars.at(-1)?.end ?? 0;
    this.beatSeconds = 60 / (score.tempo || 100);
  }

  // ------------------------------------------------------------- the clock

  private step() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!this.playing || this.counting) return;
    if (this.metronome && this.mode !== 'wait') this.tock();
    const end = this.loop ? this.bars[this.loop[1]].end : this.duration;
    if (this.mode === 'synth') {
      const since = (now - this.sync.at) / 1000;
      if (since > 0.4) return; // count-in or stalled: hold still
      const target = this.sync.t + since * this.speed, gap = target - this.time;
      this.time = Math.abs(gap) > 0.2 ? target : this.time + dt * this.speed + gap * 0.12;
      return;
    }
    if (this.mode === 'audio') {
      const target = this.el!.currentTime - this.offset, gap = target - this.time;
      this.time = Math.abs(gap) > 0.15 ? target : this.time + dt * this.speed + gap * 0.08;
      this.follow();
      if (this.loop && this.time >= end) { this.jump(this.bars[this.loop[0]].start); this.onLoop(); }
      else if (this.time >= end) this.finish();
      return;
    }
    // Wait mode: glide to the next note, then hold.
    const g = this.groups[this.cursor];
    const stop = g && g.t < end ? g.t : end;
    this.time = Math.min(stop, this.time + dt * this.speed);
    if (this.time >= end) {
      if (this.loop) { this.jump(this.bars[this.loop[0]].start); this.onLoop(); } else this.finish();
    }
  }

  /** Clicks are handed to the sound card slightly early, so they land on the beat however busy the screen is. */
  private tock() {
    const end = this.loop ? this.bars[this.loop[1]].end : this.duration;
    while (this.nextBeat < this.beats.length && this.beats[this.nextBeat].t < this.time - 0.05) this.nextBeat++;
    const b = this.beats[this.nextBeat];
    if (!b || b.t >= end - 0.001) return;
    const wait = (b.t - this.time) / this.speed;
    if (wait < 0.09) { click(b.first, audio().currentTime + Math.max(0, wait)); this.nextBeat++; }
  }
  /** One bar of clicks, then go. */
  private countThen(go: () => void) {
    this.countTimer.forEach(clearTimeout);
    this.countTimer = [];
    if (!this.countIn) { go(); return; }
    this.counting = true;
    const i = Math.max(0, this.bars.findIndex((b) => this.time < b.end - 0.01)), b = this.bars[i];
    const inBar = Math.max(1, this.beats.filter((x) => x.t >= b.start - 0.001 && x.t < b.end - 0.001).length), n = inBar < 3 ? inBar * 2 : inBar;
    const gap = ((b.end - b.start) / inBar / this.speed) * 1000;
    this.countTimer = Array.from({ length: n }, (_, k) => setTimeout(() => click(k === 0), k * gap));
    this.countTimer.push(setTimeout(() => { this.countTimer = []; go(); }, n * gap));
  }

  private selfSeek = false;
  private lastFollow = -1;
  /** Keep the cursor on the written tab in step when the tab synth isn't the one playing. */
  private follow() {
    const g = this.groups.findLastIndex((x) => x.t <= this.time + 0.02);
    if (g < 0 || g === this.lastFollow || !this.ready) return;
    this.lastFollow = g;
    this.selfSeek = true;
    this.api!.tickPosition = this.groups[g].tick;
    setTimeout(() => { this.selfSeek = false; }, 0);
  }

  /** Wait mode: you played it, move on. */
  advance(sound: boolean) {
    const g = this.groups[this.cursor];
    if (!g) return;
    if (sound) this.sound(g);
    this.time = g.t;
    this.cursor++;
    this.follow();
  }
  sound(g: Group) { if (g.notes.length > 1) strum(g.notes.map((n) => n.midi), 0.25); else pluck(g.notes[0].midi, { gain: 0.5 }); }
  /** True when wait mode has arrived at a note and is holding there. */
  get holding() { const g = this.groups[this.cursor]; return this.waiting && this.playing && !!g && this.time >= g.t - 0.001; }

  // ------------------------------------------------------------- controls

  play() {
    if (this.dead || this.playing || !this.groups.length) return;
    if (this.time >= this.duration - 0.05) this.seek(this.loop ? this.bars[this.loop[0]].start : 0);
    if (this.mode === 'synth') {
      if (!this.ready) return;
      this.sync = { t: this.time, at: -1e9 };
      this.countThen(() => { this.api!.play(); });
      this.onChange();
      return;
    }
    this.playing = true;
    if (this.mode === 'audio') {
      const go = () => {
        this.counting = false;
        this.el!.playbackRate = this.speed;
        this.el!.currentTime = Math.max(0, this.time + this.offset);
        this.el!.play().catch(() => { this.playing = false; this.onError('The recording didn’t start. Press play again.'); this.onChange(); });
      };
      this.countThen(go);
    } else this.cursor = Math.max(0, this.groups.findIndex((g) => g.t >= this.time - 0.01));
    this.onChange();
  }

  pause() {
    this.countTimer.forEach(clearTimeout);
    this.countTimer = [];
    this.counting = false;
    if (this.mode === 'synth') this.api?.pause();
    else { this.el?.pause(); this.playing = false; }
    this.onChange();
  }
  toggle() { if (this.playing || this.counting) this.pause(); else this.play(); }

  private jump(t: number) {
    this.time = t;
    this.cursor = Math.max(0, this.groups.findIndex((g) => g.t >= t - 0.01));
    this.lastFollow = -1;
    this.nextBeat = Math.max(0, this.beats.findIndex((b) => b.t >= t - 0.001));
    if (this.mode === 'audio' && this.el) this.el.currentTime = Math.max(0, t + this.offset);
  }
  seek(t: number) {
    t = Math.max(0, Math.min(this.duration, t));
    this.jump(t);
    this.sync = { t, at: performance.now() };
    if (this.ready) {
      this.selfSeek = true;
      this.api!.tickPosition = Math.round(this.api!.tickCache!.timeToTick(t * 1000));
      setTimeout(() => { this.selfSeek = false; }, 0);
    }
    this.onChange();
  }

  setSpeed(s: number) {
    this.speed = Math.max(0.25, Math.min(1.5, Math.round(s * 100) / 100));
    if (this.api) this.api.playbackSpeed = this.speed;
    if (this.el) this.el.playbackRate = this.speed;
    this.onChange();
  }

  /** Bars, both ends included. */
  setLoop(range: [number, number] | null) {
    this.loop = range;
    const api = this.api;
    if (api) {
      api.playbackRange = range ? Object.assign(new window.alphaTab.synth.PlaybackRange(), { startTick: this.bars[range[0]].startTick, endTick: this.bars[range[1]].endTick }) : null;
      api.isLooping = !!range;
    }
    if (range && (this.time < this.bars[range[0]].start || this.time >= this.bars[range[1]].end)) this.seek(this.bars[range[0]].start);
    this.onChange();
  }

  private swap(change: () => void) { const t = this.time; this.pause(); change(); this.seek(t); }
  setWaiting(on: boolean) { this.swap(() => { this.waiting = on; }); }
  setUseAudio(on: boolean) { this.swap(() => { this.useAudio = on && this.hasAudio; }); }
  setMetronome(on: boolean) { this.metronome = on; this.nextBeat = Math.max(0, this.beats.findIndex((b) => b.t >= this.time)); this.onChange(); }
  setCountIn(on: boolean) { this.countIn = on; this.onChange(); }

  /** How loud the app plays your part. */
  get guide() { return this.guideVolume; }
  setGuide(v: number) { this.guideVolume = v; this.applyGuide(); this.onChange(); }
  private applyGuide() {
    const s = this.api?.score;
    if (!s || !this.ready) return;
    s.tracks.forEach((t, i) => this.api!.changeTrackVolume([t], i === this.track ? this.guideVolume : this.band));
    const pitched = s.tracks.filter((t) => !t.staves[0]?.isPercussion);
    this.api!.changeTrackTranspositionPitch(pitched, this.capo);
    if (this.el) this.el.volume = this.guideVolume;
  }

  private finish() {
    if (this.mode !== 'synth') { this.el?.pause(); this.playing = false; }
    this.time = this.duration;
    this.onChange();
    this.onEnd();
  }

  /** Re-layout the written tab after it becomes visible. */
  redraw() { this.api?.render(); }

  destroy() {
    this.dead = true; this.ready = false;
    cancelAnimationFrame(this.raf);
    this.countTimer.forEach(clearTimeout);
    this.el?.pause();
    if (this.url) URL.revokeObjectURL(this.url);
    this.api?.destroy();
    this.api = null;
  }
}
