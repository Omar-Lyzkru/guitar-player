import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Highway, Venue } from '../components/Highway.tsx';
import { Figure, nameOf } from '../components/Figure.tsx';
import { useScene } from '../components/View3D.tsx';
import { Neck, type NeckDot } from '../components/Neck.tsx';
import { Burst, ChordBox, Icon, Modal, Stars, toast } from '../components/bits.tsx';
import { sfx } from '../lib/audio.ts';
import { bump, FIGURES, finishSong, starsFor, type Reward } from '../lib/game.ts';
import { barScores, Judge, worstBars } from '../lib/judge.ts';
import { passStep, shortOf, type Passed, type Step } from '../lib/path.ts';
import { Prize, wonTitle } from './Lessons.tsx';
import { barList, faults, log, say, type Fault } from '../lib/coach.ts';
import { DailyBar } from './Daily.tsx';
import { mic, micError } from '../lib/mic.ts';
import { TUNING } from '../lib/music.ts';
import { Player } from '../lib/player.ts';
import type { Song } from '../lib/songs.ts';
import { getProgress, setSettings, toggleFav, useProgress } from '../lib/store.ts';

type Result = { reward: Reward; acc: number | null; combo: number; timing: number | null; weak: [number, number] | null; faults: Fault[]; waited: boolean; /** Why a lesson isn’t finished yet */ short: string | null; passed: Passed | null | undefined };
type View = 'highway' | 'tab' | 'words';
const pct = (x: number) => `${Math.round(x * 100)}%`;

const SLACK: Record<string, number> = { easy: 1.6, normal: 1, strict: 0.6 };

export function Play({ song, lesson, daily, listen, bars, slow, go, onExit, onFigures, shop }: { song: Song; /** The lesson step this run is for */ lesson?: Step; /** Which part of the ten-minute practice this is */ daily?: number; /** Turn the mic on right away */ listen?: boolean; /** Work on just these */ bars?: [number, number]; slow?: boolean; go: (to: string) => void; onExit: () => void; onFigures: (ids: string[]) => void; shop: (tab: 'stage') => void }) {
  const p = useProgress(), look = p.look, o = look.notes, pr = look.practice, scene = useScene();
  const host = useRef<HTMLDivElement>(null);
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const player = useMemo(() => new Player(), [song.id]);
  const judge = useRef<Judge | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | string>('loading');
  const [view, setView] = useState<View>(pr.view as View);
  const [micOn, setMicOn] = useState(false);
  const [micMsg, setMicMsg] = useState('');
  const [at, setAt] = useState(-1);
  const [hud, setHud] = useState({ combo: 0, acc: 0, any: false });
  const [scores, setScores] = useState<(number | null)[]>([]);
  const [climb, setClimb] = useState(false);
  /** The latest mistake, shown for a moment */
  const [slip, setSlip] = useState<{ text: string; got: NeckDot | null; n: number } | null>(null);
  const part = daily === undefined ? undefined : p.plan?.parts[daily], timeUp = useRef(false);
  const [result, setResult] = useState<Result | null>(null);
  const level = useRef<HTMLElement>(null);
  const head = useRef<HTMLElement>(null);
  const live = useRef({ micOn, climb, seconds: 0, hits: 0, bars: new Set<number>(), loopFrom: [0, 0] });
  live.current.micOn = micOn; live.current.climb = climb;
  const fav = p.favs.includes(song.id);

  // ------------------------------------------------------------- load
  useEffect(() => {
    let gone = false;
    // Handy from the browser console, and how the end-to-end check plays along.
    (window as unknown as { guitarPlayer: Player }).guitarPlayer = player;
    player.onChange = redraw;
    player.onError = (m) => toast(m);
    const first = getProgress().look;
    player.tone = first.sound.tone; player.band = first.sound.band / 100; player.capo = first.practice.capo;
    player.load(song, host.current!).then(() => {
      if (gone) return;
      if (!player.groups.length) { setState('There are no notes to play in this part.'); return; }
      judge.current = newJudge();
      setScores(player.bars.map(() => null));
      player.countIn = first.practice.count; player.metronome = first.practice.metro; player.waiting = lesson ? !!slow : first.practice.wait;
      player.setSpeed((lesson?.kind === 'play' ? lesson.speed : first.practice.speed) / 100);
      if (bars || (part && part.kind !== 'song')) {
        const all: [number, number] = [0, player.bars.length - 1], b = bars ?? part!.bars;
        player.waiting = false;
        player.setLoop(b && b[1] < player.bars.length ? b : all);
        player.setSpeed(0.6); setClimb(true);
        player.seek(player.bars[player.loop![0]].start);
      }
      setState('ready');
      if (first.practice.mic || listen) void toggleMic();
    }).catch((e) => { if (!gone) setState((e as Error).message); });
    return () => { gone = true; settle(); player.destroy(); mic.stop(); };
  }, [player]);

  const newJudge = () => new Judge(player.groups, SLACK[getProgress().look.practice.strict] ?? 1);
  // Sound changes made in Customize while the song is open.
  useEffect(() => { if (state === 'ready') player.setTone(look.sound.tone); }, [look.sound.tone, state]);
  useEffect(() => { if (state === 'ready') player.setBand(look.sound.band / 100); }, [look.sound.band, state]);
  useEffect(() => { if (state === 'ready') player.setCapo(pr.capo); }, [pr.capo, state]);
  useEffect(() => { if (state === 'ready') restartScore(); }, [pr.strict]);

  /** Bank practice time and hits. */
  const settle = useCallback(() => {
    const l = live.current;
    if (l.seconds < 1 && !l.hits) return;
    const got = bump({ seconds: Math.round(l.seconds), hits: l.hits });
    l.seconds = 0; l.hits = 0;
    got.quests.forEach((q) => toast(`Quest done: ${q}`, 'pick'));
    if (got.figures.length) onFigures(got.figures);
  }, [onFigures]);

  const seenSlip = useRef(0), slipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tell = (i: number, s: ReturnType<Judge['wrongNow']>, ms: number) => {
    const g = player.groups[i], text = s ? say(s, g.chord ? g : { ...g, chord: player.groups.slice(0, i + 1).findLast((x) => x.chord)?.chord }, player.tuning) : '';
    // In a fast passage, leave each message up long enough to read.
    if (!text || performance.now() - seenSlip.current < 900) return;
    seenSlip.current = performance.now();
    setSlip({ text, got: s!.kind === 'note' && s!.spot ? { ...s!.spot, state: 'bad' } : null, n: seenSlip.current });
    clearTimeout(slipTimer.current); slipTimer.current = setTimeout(() => setSlip(null), ms);
  };
  useEffect(() => () => clearTimeout(slipTimer.current), []);

  const restartScore = () => { setSlip(null); judge.current = newJudge(); setHud({ combo: 0, acc: 0, any: false }); setScores(player.bars.map(() => null)); live.current.bars.clear(); };

  // ------------------------------------------------------------- end of song, end of loop
  player.onEnd = () => {
    const j = judge.current!, l = live.current;
    const heard = l.bars.size / Math.max(1, player.bars.length);
    if (heard < 0.6) { settle(); player.seek(0); toast('Play it from the top to get the reward.'); restartScore(); return; }
    const scored = l.micOn && !player.waiting && j.hits + j.misses > 0;
    const acc = scored ? j.accuracy : null;
    const s = barScores(player.groups, j.verdict, player.bars.length);
    // Start the next song with the delay learned in this one.
    if (j.hits >= 12 && Math.abs(j.lag) > 0.005) { const { micLatency } = getProgress().settings; setSettings({ micLatency: Math.max(0, Math.min(500, Math.round(micLatency + j.lag * 1000))) }); }
    const weak = scored ? worstBars(s) : null, wa = weak && [s[weak[0]], s[weak[1]]].filter((x): x is number => x !== null);
    if (!player.waiting) log({ k: 'song', id: song.id, acc, speed: player.speed, ...(weak && wa?.length ? { weak: [weak[0], weak[1], wa.reduce((x, y) => x + y) / wa.length] as [number, number, number] } : {}) });
    const mid = [...j.timing].sort((a, b) => a - b)[Math.floor(j.timing.length / 2)];
    const seconds = l.seconds;
    settle();
    const reward = finishSong({ songId: song.id, acc, hits: j.hits, combo: j.bestCombo, speed: player.speed, seconds });
    if (scored) setScores(s);
    const short = lesson ? shortOf(lesson, { acc, speed: player.speed, waited: player.waiting }) : null, passed = lesson && !short ? passStep(lesson.id) : null;
    if (passed) reward.figures = [...reward.figures, ...passed.figures];
    setResult({ short, passed, reward, acc, combo: j.bestCombo, timing: scored && mid !== undefined ? mid : null, weak, faults: scored ? faults(j, player.groups, player.tuning) : [], waited: player.waiting });
    sfx.win();
  };
  player.onLoop = () => {
    const j = judge.current!, l = live.current, [a, b] = player.loop!;
    const got = bump({ loops: 1 });
    got.quests.forEach((q) => toast(`Quest done: ${q}`, 'pick'));
    const h = j.hits - l.loopFrom[0], m = j.misses - l.loopFrom[1];
    const acc = h + m ? h / (h + m) : null;
    if (l.micOn) setScores(barScores(player.groups, j.verdict, player.bars.length));
    if (l.micOn && acc !== null && !player.waiting && b - a < player.bars.length - 1) log({ k: 'bars', id: song.id, from: a, to: b, acc, speed: player.speed });
    if (timeUp.current && daily !== undefined) { player.pause(); go(`daily/${daily + 1}`); return; }
    j.rewind(player.bars[a].start, player.bars[b].end, mic.frame.attacks);
    l.loopFrom = [j.hits, j.misses];
    if (l.climb && player.speed < 1 && !player.waiting && (!l.micOn || (acc ?? 0) >= pr.pass / 100)) {
      player.setSpeed(Math.min(1, player.speed + pr.step / 100));
      toast(l.micOn ? `${pct(acc!)} right. Up to ${pct(player.speed)} speed.` : `Up to ${pct(player.speed)} speed.`);
    } else if (l.micOn && acc !== null) toast(`${pct(acc)} right that time.`);
  };

  // ------------------------------------------------------------- every frame
  useEffect(() => {
    if (state !== 'ready') return;
    let raf = 0, last = performance.now(), shown = -2, bar = -1, lastMic = 0, lastT = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      const l = live.current, j = judge.current!;
      const heard = l.micOn ? mic.since(lastMic) : [];
      if (heard.length) lastMic = heard.at(-1)!.at;
      // Jumped back: those notes get a fresh chance.
      if (player.time < lastT - 0.3) j.rewind(player.time, Infinity, mic.frame.attacks);
      lastT = player.time;
      if (player.playing && !player.counting) {
        l.seconds += dt;
        const b = player.bars.findIndex((x) => player.time < x.end);
        if (b >= 0 && b !== bar) { bar = b; l.bars.add(b); }
        if (player.waiting) {
          if (heard.some((f) => player.holding && j.waitFor(player.cursor, f))) { l.hits++; player.advance(false); setHud({ combo: j.combo, acc: 1, any: true }); setSlip(null); }
          else if (player.holding && heard.length) { const s = j.wrongNow(player.cursor); if (s) tell(player.cursor, s, 4000); }
        } else if (l.micOn) {
          const t = player.time - (getProgress().settings.micLatency / 1000) * player.speed;
          let news = false;
          // Each sound is judged at the moment it was made, not at the moment this ran.
          for (const f of heard) { const got = j.feed(t - ((performance.now() - f.at) / 1000) * player.speed, player.speed, f); l.hits += got.hit.length; news ||= !!(got.hit.length + got.miss.length); for (const i of got.miss) tell(i, j.slips[i], 2600); }
          if (!heard.length) news = !!j.feed(t, player.speed, null).miss.length;
          if (news) setHud({ combo: j.combo, acc: j.accuracy, any: true });
        }
      }
      const cur = player.waiting && player.playing ? player.cursor : player.groups.findLastIndex((g) => g.t <= player.time + 0.03);
      if (cur !== shown) { shown = cur; setAt(cur); }
      if (level.current) level.current.style.transform = `scaleX(${Math.min(1, mic.frame.level * 9)})`;
      if (head.current) head.current.style.left = `${(player.time / player.duration) * 100}%`;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state, player]);

  // ------------------------------------------------------------- mic
  const toggleMic = async () => {
    setMicMsg('');
    if (micOn) { mic.stop(); setMicOn(false); player.setGuide(1); return; }
    try {
      await mic.start(getProgress().settings.micDevice);
      restartScore();
      setMicOn(true);
      // Without headphones the mic would hear the app playing your part and score that.
      if (!getProgress().settings.headphones) player.setGuide(0);
    } catch (e) { setMicMsg(micError(e)); }
  };

  const gotIt = useCallback(() => { if (player.holding) { judge.current!.skip(player.cursor); player.advance(true); } }, [player]);
  const setWait = (on: boolean) => { restartScore(); player.setWaiting(on); };
  const barAt = () => Math.max(0, player.bars.findIndex((b) => player.time < b.end - 0.01));
  const loopHere = () => { if (player.loop) player.setLoop(null); else { const b = barAt(); player.setLoop([b, Math.min(player.bars.length - 1, b + 1)]); } };

  // ------------------------------------------------------------- keys
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (result || state !== 'ready' || (e.target as HTMLElement).closest('input,select,textarea,dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
      const go = (n: number) => player.seek(player.bars[Math.max(0, Math.min(player.bars.length - 1, barAt() + n))].start);
      const act: Record<string, () => void> = {
        play: () => player.toggle(), got: gotIt, prev: () => go(-1), next: () => go(1), slower: () => player.setSpeed(player.speed - 0.05), faster: () => player.setSpeed(player.speed + 0.05),
        loop: loopHere, metro: () => player.setMetronome(!player.metronome), wait: () => setWait(!player.waiting), mic: () => void toggleMic(), start: () => player.seek(0), exit: onExit,
      };
      const pressed = e.key.length === 1 ? e.key.toLowerCase() : e.key, name = Object.keys(act).find((k) => pr[`key_${k}`] === pressed), f = name && act[name];
      if (!f || (name === 'got' && !player.holding)) return;
      // A button that has focus keeps Enter and Space for itself.
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).closest('a') ) return;
      e.preventDefault();
      f();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  // ------------------------------------------------------------- neck and chords
  const groups = player.groups;
  const now = groups[at], next = groups[at + 1];
  const range = useMemo(() => {
    const fr = groups.flatMap((g) => g.notes.map((n) => n.fret)).filter((f) => f > 0);
    const lo = Math.min(...fr, 99), hi = Math.max(...fr, 4);
    const from = lo > 4 && lo < 99 && !groups.some((g) => g.notes.some((n) => n.fret === 0)) ? lo - 2 : 0;
    return { from, to: Math.max(from + 7, hi + 1) };
  }, [groups, state]);
  const dots: NeckDot[] = [
    ...(slip?.got && !now?.notes.some((n) => n.string === slip.got!.string && n.fret === slip.got!.fret) ? [slip.got] : []),
    ...(next?.notes.filter((n) => !now?.notes.some((m) => m.string === n.string && m.fret === n.fret)).map((n) => ({ ...n, state: 'next' as const })) ?? []),
    ...(now?.notes.map((n) => ({ ...n, state: judge.current?.verdict[at] === 'hit' ? ('good' as const) : ('now' as const) })) ?? []),
  ];
  const chordNow = useMemo(() => groups.slice(0, Math.max(0, at) + 1).findLast((g) => g.chord)?.chord, [groups, at]);
  const chordNext = useMemo(() => groups.slice(Math.max(0, at) + 1).find((g) => g.chord)?.chord, [groups, at]);
  const odd = player.tuning.some((m, i) => m !== TUNING[i]) || player.tuning.length !== 6;

  // ------------------------------------------------------------- loop by dragging across the bars
  const drag = useRef<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const barFrom = (x: number) => {
    const r = strip.current!.getBoundingClientRect();
    const t = Math.max(0, Math.min(0.9999, (x - r.left) / r.width)) * player.duration;
    return Math.max(0, player.bars.findIndex((b) => t < b.end));
  };

  const ready = state === 'ready';
  const running = player.playing || player.counting;
  return (
    <main className="play">
      <header className="play-top">
        <button className="round dark" onClick={onExit} aria-label="Back"><Icon n="back" /></button>
        <div className="play-title"><h1>{song.title}</h1><p>{lesson ? `Lesson goal: ${lesson.goal}` : song.artist}{odd && ready ? ` · tuned ${[...player.tuning].reverse().map((m) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12]).join(' ')}` : ''}</p></div>
        <div className="seg" role="group" aria-label="View">
          <button aria-pressed={view === 'highway'} onClick={() => setView('highway')}>Moving</button>
          <button aria-pressed={view === 'tab'} onClick={() => setView('tab')}>Written tab</button>
          {song.sheet && <button aria-pressed={view === 'words'} onClick={() => setView('words')}>Words</button>}
        </div>
        <button className="round dark" onClick={() => { player.pause(); shop('stage'); }} aria-label="Customize" title="Customize"><Icon n="gear" /></button>
        <button className="round dark" aria-pressed={fav} aria-label={fav ? 'Remove from favorites' : 'Add to favorites'} onClick={() => toggleFav(song.id)}><Icon n="heart" fill={fav} /></button>
      </header>

      {part && <DailyBar part={part} i={daily!} ready={ready} onTime={() => { timeUp.current = part.kind !== 'song'; }} go={go} />}
      <section className={`stage v-${view}`}>
        {state === 'loading' && <p className="stage-msg">Setting up the stage…</p>}
        {state !== 'loading' && !ready && <div className="stage-msg"><p>{state}</p><button className="btn" onClick={onExit}>Go back</button></div>}
        <Venue look={look} scene={scene} beat={player.beatSeconds / player.speed} on={player.playing} />
        {ready && view === 'highway' && <Highway player={player} judge={judge} mic={micOn} look={look} />}
        <div className="score-view" aria-hidden={view !== 'tab'}><div ref={host} /></div>
        {view === 'words' && <pre className="words">{song.sheet}</pre>}
        {ready && o.hud && hud.any && view === 'highway' && <div className={`hud${o.reverse ? ' left' : ''}`}><strong key={hud.combo}>{hud.combo}</strong><span>in a row</span>{!player.waiting && <><Stars n={starsFor(hud.acc)} size={22} /><span>{pct(hud.acc)}</span></>}</div>}
        {ready && slip && <p className="slip" key={slip.n} role="status">{slip.text}</p>}
        {ready && player.counting && <p className="count">Get ready…</p>}
        {ready && player.holding && <div className="hold"><span>{micOn ? 'Play this one' : 'Find it, play it, then'}</span>{!micOn && <button className="btn small" onClick={gotIt}>Got it <kbd>{pr.key_got}</kbd></button>}</div>}
      </section>

      <section className="under">
        {o.buddy && <div className="buddy"><Figure id={p.active} playing={player.playing} beat={player.beatSeconds / player.speed} title={nameOf(p, p.active)} /></div>}
        {o.neck && <div className="neck-wrap"><Neck dots={dots} from={range.from} to={range.to} lefty={o.lefty} tuning={player.tuning} /></div>}
        {o.boxes && (chordNow || chordNext) ? <div className="chords-now">{chordNow && <ChordBox name={chordNow} />}{chordNext && <div className="dim"><ChordBox name={chordNext} /></div>}</div> : null}
      </section>

      <footer className="deck" inert={!ready}>
        <div className="strip" ref={strip}
          onPointerDown={(e) => { drag.current = barFrom(e.clientX); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (drag.current === null) return; const b = barFrom(e.clientX); if (b !== drag.current) player.setLoop([Math.min(b, drag.current), Math.max(b, drag.current)]); }}
          onPointerUp={(e) => { const b = barFrom(e.clientX); if (b === drag.current) { if (player.loop && (b < player.loop[0] || b > player.loop[1])) player.setLoop(null); player.seek(player.bars[b].start); } drag.current = null; }}
          role="slider" aria-label="Bars. Click to jump, drag to loop a part." aria-valuemin={1} aria-valuemax={player.bars.length} aria-valuenow={barAt() + 1} tabIndex={0}>
          {player.bars.map((b, i) => {
            const s = scores[i], inLoop = player.loop && i >= player.loop[0] && i <= player.loop[1];
            return <i key={i} className={inLoop ? 'in' : ''} style={{ flexGrow: b.end - b.start, background: s === null || s === undefined ? undefined : s > 0.85 ? '#3ecb7c' : s > 0.6 ? '#ffd23f' : '#ff5a4d' }} />;
          })}
          <b ref={head} />
        </div>
        <div className="controls">
          <button className="go" onClick={() => player.toggle()} disabled={!ready || (!player.ready && player.mode === 'synth')} aria-label={running ? 'Pause' : 'Play'}><Icon n={running ? 'pause' : 'play'} size={34} /></button>
          <div className="speed">
            <label htmlFor="speed">Speed <output>{pct(player.speed)}</output></label>
            <input id="speed" type="range" min="25" max="125" step="5" value={Math.round(player.speed * 100)} onChange={(e) => player.setSpeed(+e.target.value / 100)} style={{ '--v': `${player.speed * 100 - 25}%` } as React.CSSProperties} />
            <div className="presets">{[50, 75, 100].map((s) => <button key={s} aria-pressed={Math.round(player.speed * 100) === s} onClick={() => player.setSpeed(s / 100)}>{s}%</button>)}</div>
          </div>
          <div className="toggles">
            <button className="tog" aria-pressed={player.waiting} onClick={() => setWait(!player.waiting)} title="Stops at each note until you play it (W)"><Icon n="hand" />Wait for me</button>
            <button className="tog" aria-pressed={!!player.loop} onClick={loopHere} title="Repeat a part. Or drag across the bars above (L)"><Icon n="loop" />{player.loop ? `Bars ${player.loop[0] + 1}–${player.loop[1] + 1}` : 'Loop'}</button>
            {player.loop && !player.waiting && <button className="tog" aria-pressed={climb} onClick={() => { setClimb(!climb); if (!climb && player.speed >= 1) player.setSpeed(0.6); }} title={`Each clean pass gets ${pr.step}% faster`}>Speed up</button>}
            <button className="tog" aria-pressed={player.metronome} onClick={() => player.setMetronome(!player.metronome)} title="Metronome (M)"><Icon n="metro" />Click</button>
            <button className="tog" aria-pressed={player.countIn} onClick={() => player.setCountIn(!player.countIn)}>Count in</button>
            {player.hasAudio && <button className="tog" aria-pressed={player.useAudio} onClick={() => player.setUseAudio(!player.useAudio)}>Original sound</button>}
          </div>
          <div className="side">
            {player.tracks.length > 1 && <label className="field-inline">Part<select value={player.track} onChange={(e) => { player.setTrack(+e.target.value); restartScore(); }}>{player.tracks.map((t) => <option key={t.index} value={t.index}>{t.name}</option>)}</select></label>}
            <label className="field-inline" htmlFor="guide"><Icon n="volume" /><span className="sr">Guide volume</span><input id="guide" type="range" min="0" max="100" value={Math.round(player.guide * 100)} onChange={(e) => player.setGuide(+e.target.value / 100)} style={{ '--v': `${player.guide * 100}%` } as React.CSSProperties} /></label>
            <button className={`mic-btn${micOn ? ' on' : ''}`} aria-pressed={micOn} onClick={toggleMic}><Icon n="mic" />{micOn ? 'Listening' : 'Turn on mic'}<i className="meter"><i ref={level} /></i></button>
          </div>
        </div>
        {micMsg && <p className="err" role="alert">{micMsg}</p>}
        {micOn && player.guide > 0 && !p.settings.headphones && <p className="hint">Playing through speakers? Turn the guide volume down, or the mic will score the app instead of you.</p>}
        {micOn && !(player.guide > 0) && player.tracks.length > 1 && look.sound.band > 0 && !p.settings.headphones && <p className="hint">The rest of the band is on your speakers. Wear headphones so the mic hears only you.</p>}
        {song.tip && !micMsg && !micOn && <p className="hint">{song.tip}</p>}
      </footer>

      {result && <Results song={song} r={result} go={go} next={part ? () => go(`daily/${daily! + 1}`) : undefined} close={() => setResult(null)} exit={onExit}
        again={() => { setResult(null); if (result.short && lesson?.kind === 'play') { if (player.waiting) player.setWaiting(false); player.setSpeed(Math.max(player.speed, lesson.speed / 100)); } restartScore(); player.seek(0); player.play(); }}
        fix={(w) => { setResult(null); restartScore(); player.setLoop(w); player.setSpeed(0.6); setClimb(true); player.seek(player.bars[w[0]].start); }}
        figures={onFigures} />}
    </main>
  );
}

function Results({ song, r, go, next, again, fix, exit, close, figures }: { song: Song; r: Result; go: (to: string) => void; /** The ten-minute practice goes on */ next?: () => void; again: () => void; fix: (w: [number, number]) => void; exit: () => void; close: () => void; figures: (ids: string[]) => void }) {
  const done = (f: () => void) => () => { f(); if (r.reward.figures.length) figures(r.reward.figures); };
  const ms = r.timing === null ? null : Math.round(r.timing * 1000);
  return (
    <Modal title={r.passed?.first ? wonTitle(r.passed) : r.acc === null ? 'You played it through' : ['Keep at it', 'Nice going', 'Great playing', 'Brilliant'][r.reward.stars]} onClose={done(close)}>
      <div className="results">
        {(r.reward.stars > 0 || r.reward.levelUp) && <Burst />}
        {r.acc !== null && <><Stars n={r.reward.stars} size={54} />
          <dl className="facts"><div><dt>Right notes</dt><dd>{pct(r.acc)}</dd></div><div><dt>Best run</dt><dd>{r.combo}</dd></div>
            {ms !== null && <div><dt>Timing</dt><dd>{Math.abs(ms) < 25 ? 'On the beat' : `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`}</dd></div>}</dl></>}
        {r.faults.length > 0 && <div className="faults"><h3>What to fix</h3><ul>{r.faults.map((f) => <li key={f.text}><b>{f.text}</b><span>{f.count > 1 ? `${f.count} times. ` : ''}{barList(f.bars)}</span></li>)}</ul></div>}
        {r.passed && <Prize won={r.passed} />}
        {r.short ? <p><b>{r.short}</b></p> : r.acc === null && <p>{r.waited ? 'Every note found. Now try it without waiting.' : r.passed?.first ? 'Turn on the mic next time to get stars for it.' : `Turn on the mic next time and the app will score ${song.title} for you.`}</p>}
        <ul className="loot">
          <li><Icon n="pick" />{r.reward.picks + (r.passed?.picks ?? 0)} picks</li><li>{r.reward.xp} XP</li>
          {r.reward.record && <li>New best</li>}{r.reward.levelUp && <li>Level {r.reward.levelUp}</li>}
          {r.reward.quests.map((q) => <li key={q}>Quest: {q}</li>)}
          {r.reward.figures.length > 0 && <li>New cat waiting</li>}
        </ul>
        <div className="row">
          {next && <button className="btn" onClick={done(next)}>Finish practice</button>}
          {!next && r.passed?.next && <button className="btn" onClick={done(() => go(`lessons/${r.passed!.next!.id}`))}>Next: {r.passed.next.title}</button>}
          {r.weak && !r.passed && <button className={next ? 'btn ghost' : 'btn'} onClick={() => fix(r.weak!)}>Practice bars {r.weak[0] + 1}–{r.weak[1] + 1}</button>}
          <button className={r.weak || r.passed?.next || next ? 'btn ghost' : 'btn'} onClick={again}>Play again</button>
          <button className="btn ghost" onClick={done(exit)}>Done</button>
        </div>
      </div>
    </Modal>
  );
}
