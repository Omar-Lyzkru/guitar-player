import { ChordEar } from '../lib/judge.ts';
import { useEffect, useRef, useState } from 'react';
import { Neck, type NeckDot } from '../components/Neck.tsx';
import { ChordBox, Icon, Level, Stars, toast } from '../components/bits.tsx';
import { audio, click, pluck, sfx, strum } from '../lib/audio.ts';
import { log } from '../lib/coach.ts';
import { bump, markPractised } from '../lib/game.ts';
import { mic } from '../lib/mic.ts';
import { chordPitchClasses, chordShape, midiToHz, NAMES, noteName, shapeNotes, STRING_COLORS, TUNING, type FretNote } from '../lib/music.ts';
import { chordMatch } from '../lib/pitch.ts';
import { DRILLS, type Song } from '../lib/songs.ts';
import { useNoMic } from '../lib/nomic.ts';
import { useProgress } from '../lib/store.ts';
import { MicError } from '../components/MicError.tsx';
import { useMic } from '../components/useMic.ts';
import { DailyCard } from './Daily.tsx';
import { EarTrainer } from './Ear.tsx';
import { Moves } from './Moves.tsx';
import { Strum } from './Strum.tsx';
import { Takes } from './Takes.tsx';

export type Tool = 'tuner' | 'chords' | 'moves' | 'notes' | 'metronome' | 'strum' | 'ear' | 'takes';
const say = (r: { quests: string[] }) => r.quests.forEach((q) => toast(`Quest done: ${q}`, 'pick'));

export function Training({ play, tool, move, setTool, go, onFigures }: { play: (s: Song) => void; tool: Tool | null; move?: string; go: (to: string) => void; setTool: (t: Tool | null) => void; onFigures: (ids: string[]) => void }) {
  const p = useProgress();
  if (tool) return (
    <main className="page tool">
      <button className="link back" onClick={() => setTool(null)}><Icon n="back" />Training</button>
      {tool === 'tuner' && <Tuner />}{tool === 'chords' && <ChordGym onFigures={onFigures} />}{tool === 'moves' && <Moves id={move} pick={(id) => go(`training/moves/${id}`)} onFigures={onFigures} />}{tool === 'notes' && <NoteFinder onFigures={onFigures} />}{tool === 'metronome' && <Metronome />}
      {tool === 'strum' && <Strum id={move} pick={(id) => go(`training/strum/${id}`)} onFigures={onFigures} />}{tool === 'ear' && <EarTrainer id={move} pick={(id) => go(`training/ear/${id}`)} onFigures={onFigures} />}{tool === 'takes' && <Takes song={move} go={go} />}
    </main>
  );
  return (
    <main className="page">
      <div className="head"><h1>Training</h1><button className="link" onClick={() => go('home/progress')}>My progress</button></div>
      <DailyCard go={go} />
      <div className="pedals">
        {([['tuner', 'Tuner', 'Do this first, every time', '#3ecb7c'], ['chords', 'Chord changes', 'How many in a minute?', '#ffb930'], ['strum', 'Strumming', 'Do you rush or drag?', '#ff9440'], ['moves', 'Techniques', 'Bends, slides and more', '#b678f2'], ['notes', 'Note finder', 'Learn the neck by heart', '#41a8ff'], ['ear', 'Ear training', 'Hear it, then find it', '#2ec8b0'], ['metronome', 'Metronome', 'Keep steady time', '#e5402b'], ['takes', 'My recordings', 'Now, and a month ago', '#ff86b0']] as const).map(([id, name, sub, c]) =>
          <button key={id} className="pedal" style={{ background: c }} onClick={() => setTool(id)}>
            <span className="knobs" aria-hidden="true"><i /><i /><i /></span><b>{name}</b><span>{sub}</span><span className="stomp" aria-hidden="true" /></button>)}
      </div>
      <div className="head"><h2>Drills</h2></div>
      <ul className="drills">{DRILLS.map((d) => <li key={d.id}><button onClick={() => play(d)}><b>{d.title}</b><span>{d.tip}</span>{p.best[d.id] ? <Stars n={p.best[d.id].stars} size={16} /> : <Level n={d.level} />}<Icon n="play" /></button></li>)}</ul>
    </main>
  );
}

const NTH = ['1st (thinnest)', '2nd', '3rd', '4th', '5th', '6th (thickest)'];
/** Tuning without a mic: the app plays a string, you turn the peg until yours sounds the same. */
function ByEar({ onDone }: { onDone?: () => void }) {
  const [s, setS] = useState(5), [on, setOn] = useState(false), [ok, setOk] = useState<boolean[]>(Array(6).fill(false)), done = ok.every(Boolean);
  useEffect(() => { if (!on) return; const hit = () => pluck(TUNING[s]); hit(); const t = setInterval(hit, 2600); return () => clearInterval(t); }, [on, s]);
  useEffect(() => { if (done) { setOn(false); sfx.win(); onDone?.(); } }, [done]);
  const same = () => { const now = ok.map((x, i) => x || i === s); setOk(now); const next = [5, 4, 3, 2, 1, 0].find((i) => !now[i]); if (next !== undefined) setS(next); };
  return (
    <section className="tuner by-ear">
      <h1>Tuner</h1>
      <div className="dial"><strong>{noteName(TUNING[s])}</strong><p role="status">{done ? 'All six match. You’re in tune.' : `The ${NTH[s]} string`}</p></div>
      <div className="pegs">{[5, 4, 3, 2, 1, 0].map((i) => <button key={i} className={`${s === i ? 'on' : ''}${ok[i] ? ' ok' : ''}`} style={{ borderColor: STRING_COLORS[i] }} onClick={() => { setS(i); setOn(true); }} aria-pressed={s === i} aria-label={`String ${i + 1}, ${noteName(TUNING[i])}`}>{noteName(TUNING[i])}</button>)}</div>
      <div className="row middle">{on ? <><button className="btn big" onClick={same}>Mine sounds the same</button><button className="btn ghost" onClick={() => setOn(false)}>Stop the sound</button></> : <button className="btn big" onClick={() => { if (done) setOk(Array(6).fill(false)); setOn(true); }}><Icon n="volume" />{done ? 'Go again' : 'Play the string'}</button>}</div>
      <p className="center">Pluck your string along with it. If yours sounds lower, tighten the peg. If it sounds higher, loosen it. When the two match, the wobble between them disappears.</p>
    </section>
  );
}

export function Tuner(props: { onDone?: () => void }) {
  const none = useNoMic(), [ear, setEar] = useState(false);
  return none || ear ? <ByEar {...props} /> : <MicTuner {...props} byEar={() => setEar(true)} />;
}
function MicTuner({ onDone, byEar }: { onDone?: () => void; byEar: () => void }) {
  const m = useMic(true);
  const [pinned, setPinned] = useState<number | null>(null);
  const [r, setR] = useState<{ s: number; cents: number; hz: number; age: number } | null>(null);
  const [ok, setOk] = useState<boolean[]>(Array(6).fill(false));
  const pin = useRef(pinned); pin.current = pinned;
  useEffect(() => { if (ok.every(Boolean)) onDone?.(); }, [ok]);
  useEffect(() => {
    const hist: number[] = [];
    let steady = 0, at = 0;
    return mic.onFrame((f) => {
      if (!f.pitch || f.pitch.clarity < 0.85) { if (f.at - at > 1500) setR(null); return; }
      const v = f.pitch.midi;
      if (hist.length && Math.abs(hist.at(-1)! - v) > 1) hist.length = 0;
      hist.push(v); if (hist.length > 9) hist.shift();
      const mid = [...hist].sort((a, b) => a - b)[hist.length >> 1];
      const s = pin.current ?? TUNING.reduce((b, t, i) => (Math.abs(t - mid) < Math.abs(TUNING[b] - mid) ? i : b), 0);
      const cents = (mid - TUNING[s]) * 100;
      at = f.at;
      setR({ s, cents, hz: midiToHz(mid), age: f.at });
      steady = Math.abs(cents) < 6 && hist.length > 6 ? steady + 1 : 0;
      if (steady === 14) setOk((o) => { if (!o[s]) sfx.coin(); return o.map((x, i) => x || i === s); });
    });
  }, []);
  const c = r ? Math.max(-50, Math.min(50, r.cents)) : 0, good = r && Math.abs(r.cents) < 6;
  return (
    <section className="tuner">
      <h1>Tuner</h1>
      <div className={`dial${good ? ' good' : ''}`}>
        <svg viewBox="0 0 400 210" role="img" aria-label={r ? `${noteName(TUNING[r.s])}, ${Math.round(r.cents)} cents` : 'No sound yet'}>
          <path d="M40 190A160 160 0 0 1 360 190" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="26" />
          <path d="M184 31A160 160 0 0 1 216 31" fill="none" stroke="#3ecb7c" strokeWidth="26" />
          {Array.from({ length: 21 }, (_, i) => <path key={i} d="M200 50v12" stroke="#fff" strokeOpacity={i % 5 ? 0.35 : 0.9} strokeWidth="3" transform={`rotate(${(i - 10) * 8.4} 200 190)`} />)}
          <g className="needle" style={{ transform: `rotate(${c * 1.68}deg)`, opacity: r ? 1 : 0.25 }}><path d="M195 190 199 40h2l4 150Z" fill={good ? '#3ecb7c' : '#ff5a4d'} /></g><circle cx="200" cy="190" r="14" fill="#fbfaf3" />
        </svg>
        <strong>{r ? noteName(TUNING[r.s]) : '–'}</strong>
        <p role="status">{!m.on ? 'Mic is off' : !r ? 'Play one string' : good ? 'In tune' : r.cents < 0 ? (r.cents < -90 ? 'Much too low. Tighten it.' : 'Too low. Tighten a little.') : r.cents > 90 ? 'Much too high. Loosen it.' : 'Too high. Loosen a little.'}</p>
      </div>
      <div className="pegs">{[5, 4, 3, 2, 1, 0].map((i) => <button key={i} className={`${(pinned ?? r?.s) === i ? 'on' : ''}${ok[i] ? ' ok' : ''}`} style={{ borderColor: STRING_COLORS[i] }} onClick={() => { pluck(TUNING[i]); setPinned(pinned === i ? null : i); }} aria-pressed={pinned === i} aria-label={`String ${i + 1}, ${noteName(TUNING[i])}: hear it and lock the tuner to it`}>{noteName(TUNING[i])}</button>)}</div>
      <p className="center">Press a string to hear it and lock the tuner to it. No mic? <button className="link" onClick={byEar}>Tune by ear</button></p>
      {m.err && <MicError text={m.err} again={m.start} />}
    </section>
  );
}

const SETS: [string, string[]][] = [['Two-finger start', ['Em', 'Am']], ['Campfire', ['G', 'C', 'D', 'Em']], ['Folk', ['C', 'Am', 'F', 'G']], ['Blues', ['E7', 'A7', 'B7']], ['Barre', ['F', 'Bm', 'C', 'G']]];

export function ChordGym({ onFigures, first = 0, need, onDone }: { onFigures: (ids: string[]) => void; first?: number; need?: number; onDone?: () => void }) {
  const m = useMic();
  const [set, setSet] = useState(first);
  const [run, setRun] = useState<{ until: number; i: number; n: number } | null>(null);
  const [left, setLeft] = useState(60);
  const [last, setLast] = useState<number | null>(null);
  const [fit, setFit] = useState(0);
  const names = SETS[set][1];
  const cur = names[(run?.i ?? 0) % names.length], next = names[((run?.i ?? 0) + 1) % names.length];
  const best = useProgress().log.reduce((m, e) => (e.k === 'changes' && e.set === SETS[set][0] ? Math.max(m, e.n) : m), 0);
  const ref = useRef({ run, names, set, used: 0 }); ref.current.run = run; ref.current.set = set; ref.current.names = names;
  const chords = useRef(new ChordEar());
  const step = () => { ref.current.used = mic.frame.attacks; setRun((r) => r && { ...r, i: r.i + 1, n: r.n + 1 }); };

  useEffect(() => mic.onFrame((f) => {
    const { run: r, names: ns, used } = ref.current;
    if (!r) return;
    const want = chordPitchClasses(ns[r.i % ns.length]);
    setFit(f.level > 0.006 ? chordMatch(f.chroma, want) : 0);
    if (f.attacks > used && chords.current.hears(f, want)) step();
  }), []);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((run.until - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        const n = ref.current.run!.n;
        log({ k: 'changes', set: SETS[ref.current.set][0], n, mic: mic.on });
        setRun(null); setLast(n); markPractised(); sfx.win();
        const got = bump({ changes: n, seconds: 60 });
        say(got); if (got.figures.length) onFigures(got.figures);
        if (need && n >= need) onDone?.();
      }
    }, 200);
    return () => clearInterval(t);
  }, [run?.until]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === ' ' && ref.current.run && !m.on) { e.preventDefault(); step(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const go = () => { ref.current.used = mic.frame.attacks; setLast(null); setLeft(60); setRun({ until: Date.now() + 60000, i: 0, n: 0 }); };
  const hear = (c: string) => strum(shapeNotes(chordShape(c)!).map((n) => TUNING[n.string - 1] + n.fret));

  return (
    <section className="gym">
      <h1>Chord changes</h1>
      <p>Strum the chord you see. {m.none ? 'When it rings clean, press Space and the next one appears.' : 'Once it rings clean, the next one appears.'} You have one minute.</p>
      {!need && <div className="chips">{SETS.map(([n, cs], i) => <button key={n} aria-pressed={set === i} disabled={!!run} onClick={() => setSet(i)}>{n}: {cs.join(' ')}</button>)}</div>}
      <div className="gym-floor">
        <div className="gym-now"><ChordBox name={cur} big />{run && m.on && <div className="bar"><i style={{ width: `${Math.min(100, (fit / 0.52) * 100)}%` }} /></div>}</div>
        <div className="gym-side"><div className="dim"><p>Then</p><ChordBox name={next} /></div>
          <dl className="facts"><div><dt>Time left</dt><dd>{left}</dd></div><div><dt>Changes</dt><dd>{run?.n ?? last ?? 0}</dd></div>{best > 0 && <div><dt>Your best</dt><dd>{best}</dd></div>}</dl></div>
      </div>
      <div className="row">
        {run ? <button className="btn ghost" onClick={() => { setRun(null); setLeft(60); }}>Stop</button> : <button className="btn big" onClick={go}>{last === null ? 'Start the minute' : 'Go again'}</button>}
        {!run && names.map((c) => <button key={c} className="btn ghost" onClick={() => hear(c)}><Icon n="volume" />{c}</button>)}
        {run && !m.on && <button className="btn big" onClick={step}>Got it <kbd>Space</kbd></button>}
        {!m.on && !m.none && <button className="btn dark" onClick={m.start}><Icon n="mic" />Turn on mic</button>}
      </div>
      {last !== null && <p role="status">{last} changes in a minute. {need && last < need ? `${need} finishes the lesson, so ${need - last} more.` : last >= 40 ? 'That’s performance speed.' : last >= 20 ? 'That’s enough for most slow songs.' : 'Aim for 20 next. Slow and clean gets there faster than rushing.'}</p>}
      {m.err && !m.none && <MicError text={m.err} />}
    </section>
  );
}

export function NoteFinder({ onFigures, need, onDone }: { onFigures: (ids: string[]) => void; need?: number; onDone?: () => void }) {
  const m = useMic();
  const p = useProgress();
  const [max, setMax] = useState(5);
  const make = (prev?: FretNote): FretNote => {
    for (;;) { const n = { string: 1 + Math.floor(Math.random() * 6), fret: Math.floor(Math.random() * (max + 1)) }; if ((n.string !== prev?.string || n.fret !== prev?.fret) && !noteName(TUNING[n.string - 1] + n.fret).includes('#')) return n; }
  };
  const [goal, setGoal] = useState<FretNote>(() => make());
  const [mark, setMark] = useState<NeckDot[]>([]);
  const [run, setRun] = useState(0);
  const [found, setFound] = useState(0);
  useEffect(() => { if (need && found === need) onDone?.(); }, [found]);
  const ref = useRef({ goal, busy: false, used: 0 }); ref.current.goal = goal;
  const name = noteName(TUNING[goal.string - 1] + goal.fret);
  const ordinal = ['', '1st (thinnest)', '2nd', '3rd', '4th', '5th', '6th (thickest)'];

  const right = () => {
    const g = ref.current.goal;
    ref.current.busy = true;
    setMark([{ ...g, state: 'good', label: noteName(TUNING[g.string - 1] + g.fret) }]);
    setRun((r) => r + 1); setFound((f) => f + 1); markPractised();
    const got = bump({ found: 1 }); say(got); if (got.figures.length) onFigures(got.figures);
    setTimeout(() => { setMark([]); setGoal(make(g)); ref.current.busy = false; ref.current.used = mic.frame.attacks; }, 750);
  };
  const pick = (n: FretNote) => {
    if (ref.current.busy) return;
    const midi = TUNING[n.string - 1] + n.fret;
    pluck(midi);
    if (n.string === goal.string && midi % 12 === (TUNING[goal.string - 1] + goal.fret) % 12) right();
    else { setRun(0); setMark([{ ...n, state: 'bad', label: noteName(midi) }]); setTimeout(() => setMark((x) => (x[0]?.state === 'bad' ? [] : x)), 900); }
  };
  useEffect(() => mic.onFrame((f) => {
    const { goal: g, busy, used } = ref.current;
    if (!busy && f.pitch && f.pitch.clarity > 0.88 && f.attacks > used && Math.abs(f.pitch.midi - (TUNING[g.string - 1] + g.fret)) < 0.5) right();
  }), [max]);
  return (
    <section>
      <h1>Note finder</h1>
      <p className="ask">Find <b style={{ background: STRING_COLORS[goal.string - 1] }}>{name}</b> on the {ordinal[goal.string]} string</p>
      <div className="neck-dark"><Neck dots={mark} from={0} to={Math.max(7, max)} lefty={p.look.notes.lefty} onPick={pick} /></div>
      <div className="row"><p className="run">{need ? <><b>{Math.min(found, need)}</b> of {need} found</> : <><b>{run}</b> in a row</>}</p>
        <div className="chips">{[5, 9, 12].map((n) => <button key={n} aria-pressed={max === n} onClick={() => setMax(n)}>Frets 0–{n}</button>)}</div>
        {m.none ? null : !m.on ? <button className="btn dark" onClick={m.start}><Icon n="mic" />Answer with your guitar</button> : <button className="btn ghost" onClick={m.stop}>Listening. Turn off</button>}
        <button className="btn ghost" onClick={() => { pluck(TUNING[goal.string - 1] + goal.fret); setMark([{ ...goal, state: 'next', label: name }]); setRun(0); }}>Show me</button></div>
      <p className="small">The notes go {NAMES.filter((n) => !n.includes('#')).join(' ')}. Each is two frets up from the last, except E to F and B to C, which are one.</p>
      {m.err && !m.none && <MicError text={m.err} />}
    </section>
  );
}

function Metronome() {
  const [bpm, setBpm] = useState(90);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  const v = useRef({ bpm, beats }); v.current = { bpm, beats };
  useEffect(() => {
    if (!on) { setBeat(-1); return; }
    const c = audio();
    let next = c.currentTime + 0.08, n = 0;
    // Schedule slightly ahead on the audio clock so it never drifts.
    const t = setInterval(() => {
      while (next < c.currentTime + 0.12) {
        const b = n % v.current.beats;
        click(b === 0, next);
        setTimeout(() => setBeat(b), Math.max(0, (next - c.currentTime) * 1000));
        next += 60 / v.current.bpm; n++;
      }
    }, 25);
    return () => clearInterval(t);
  }, [on]);
  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((x) => now - x < 2500), now].slice(-6);
    const x = taps.current;
    if (x.length > 2) setBpm(Math.max(30, Math.min(240, Math.round(60000 / ((x.at(-1)! - x[0]) / (x.length - 1))))));
  };
  return (
    <section className="metro">
      <h1>Metronome</h1>
      <div className="beats" aria-hidden="true">{Array.from({ length: beats }, (_, i) => <i key={i} className={i === beat ? 'on' : ''} />)}</div>
      <p className="bpm"><b>{bpm}</b> beats a minute</p>
      <input id="bpm" aria-label="Beats a minute" type="range" min="30" max="240" value={bpm} onChange={(e) => setBpm(+e.target.value)} style={{ '--v': `${((bpm - 30) / 210) * 100}%` } as React.CSSProperties} />
      <div className="row"><button className="btn big" onClick={() => setOn(!on)}><Icon n={on ? 'pause' : 'play'} />{on ? 'Stop' : 'Start'}</button><button className="btn dark" onClick={tap}>Tap the beat</button>
        <div className="chips">{[2, 3, 4, 6].map((b) => <button key={b} aria-pressed={beats === b} onClick={() => setBeats(b)}>{b} beats</button>)}</div></div>
    </section>
  );
}
