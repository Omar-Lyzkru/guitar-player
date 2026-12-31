/** Technique trainer: hear it, try it, and get told what to change. */
import { useEffect, useRef, useState } from 'react';
import { Neck, type NeckDot } from '../components/Neck.tsx';
import { Icon, toast } from '../components/bits.tsx';
import { pluckShape, sfx } from '../lib/audio.ts';
import { log } from '../lib/coach.ts';
import { bump, markPractised } from '../lib/game.ts';
import { MicError } from '../components/MicError.tsx';
import { mic, micError } from '../lib/mic.ts';
import { useNoMic } from '../lib/nomic.ts';
import { MOVE_GOAL, MoveEar, moveOf, MOVES, SHAPE, type Move, type Try } from '../lib/moves.ts';
import { TUNING } from '../lib/music.ts';
import { getProgress, useProgress } from '../lib/store.ts';

export function Moves({ id, pick, need, onDone, onFigures }: { id?: string; /** Lets you switch between them */ pick?: (id: string) => void; need?: boolean; onDone?: () => void; onFigures: (ids: string[]) => void }) {
  const m = moveOf(id ?? '') ?? MOVES[0];
  return (
    <section className="moves">
      <h1>{need ? m.name : 'Techniques'}</h1>
      {pick && <div className="chips">{MOVES.map((x) => <button key={x.id} aria-pressed={x.id === m.id} onClick={() => pick(x.id)}>{x.name}</button>)}</div>}
      <Trainer key={m.id} m={m} onDone={onDone} onFigures={onFigures} />
    </section>
  );
}

function Trainer({ m, onDone, onFigures }: { m: Move; onDone?: () => void; onFigures: (ids: string[]) => void }) {
  const nomic = useNoMic(), selfMade = useRef(false);
  const p = useProgress(), [on, setOn] = useState(false), [err, setErr] = useState(''), [tries, setTries] = useState<Try[]>([]), [busy, setBusy] = useState(false);
  const good = tries.filter((t) => t.ok).length, last = tries.at(-1), line = useRef<SVGPathElement>(null), quiet = useRef(0), all = useRef<Try[]>([]), began = useRef(0);
  all.current = tries;
  const goal = m.to - m.fret, bendy = m.id === 'half' || m.id === 'full' || m.id === 'vibrato', lo = Math.min(-1, goal - 1), hi = Math.max(bendy && goal === 0 ? 1.2 : 1, goal + 1), Y = (v: number) => 12 + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 126, long = m.id === 'mute' ? 450 : 1900, X = (t: number) => 90 + (Math.min(t, long) / long) * 500;

  useEffect(() => {
    let ear = new MoveEar(m), was = false;
    return mic.onFrame((f) => {
      // The example playing through the speakers isn't a try.
      if (performance.now() < quiet.current) { ear = new MoveEar(m); return; }
      const r = ear.feed(f);
      if (ear.busy !== was) { was = ear.busy; setBusy(was); }
      if (line.current && ear.curve.length) line.current.setAttribute('d', ear.curve.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(''));
      if (!r) return;
      if (r.ok) sfx.coin();
      quiet.current = performance.now() + (r.ok ? 500 : 0);
      setTries((t) => [...t, r]);
    });
  }, [m.id]);
  useEffect(() => () => {
    mic.stop();
    const t = all.current;
    if (!t.length) return;
    // Only what the mic heard goes in the diary.
    if (!selfMade.current) log({ k: 'move', id: m.id, good: t.filter((x) => x.ok).length, tries: t.length });
    bump({ seconds: Math.min(1200, Math.round((performance.now() - began.current) / 1000)) });
  }, []);
  useEffect(() => { if (good === MOVE_GOAL && last?.ok) { markPractised(); sfx.win(); const got = bump({}); got.quests.forEach((q) => toast(`Quest done: ${q}`, 'pick')); if (got.figures.length) onFigures(got.figures); onDone?.(); } }, [good]);

  const start = async () => { setErr(''); try { await mic.start(getProgress().settings.micDevice); began.current ||= performance.now(); setOn(true); } catch (e) { setErr(micError(e)); } };
  /** Without a mic you're the judge. */
  const mine = (ok: boolean) => { selfMade.current = true; began.current ||= performance.now(); if (ok) sfx.coin(); setTries((t) => [...t, { ok, text: ok ? 'Good. Same again.' : 'Listen once more, then try it slower.' } as Try]); };
  const hear = () => { quiet.current = performance.now() + 2300; pluckShape(TUNING[m.string - 1] + m.fret, SHAPE[m.id], m.id === 'mute'); };
  const dots: NeckDot[] = [{ string: m.string, fret: m.fret, finger: m.fingers[0], state: 'now' }, ...(m.to !== m.fret ? [{ string: m.string, fret: m.to, finger: bendy ? 0 : m.fingers[1], label: bendy ? '♪' : undefined, state: 'next' as const }] : [])];
  return (
    <>
      <div className="move-top">
        <div><h2>{m.name}</h2><p>{m.what}</p><ol className="how">{m.steps.map((s) => <li key={s}>{s}</li>)}</ol></div>
        <div className="move-score">
          <div className="move-pips" role="img" aria-label={`${good} of ${MOVE_GOAL} clean`}>{Array.from({ length: MOVE_GOAL }, (_, i) => <span key={i} className={i < good ? 'on' : ''}><Icon n="check" size={20} /></span>)}</div>
          <p className={`move-say${last ? (last.ok ? ' ok' : ' no') : ''}`} role="status" key={tries.length}>{good >= MOVE_GOAL ? 'Five clean ones. That one’s yours.' : busy ? 'Listening…' : last?.text ?? (nomic ? 'Listen first, then play it. Does yours sound like that?' : on ? 'Go ahead, play it.' : 'Turn on the mic, or listen first.')}</p>
        </div>
      </div>
      <div className="neck-dark"><Neck dots={dots} from={m.fret > 4 ? m.fret - 3 : 0} to={Math.max(5, m.fret + 3, m.to + 1)} lefty={p.look.notes.lefty} /></div>
      {m.id !== 'mute' && !nomic && <svg viewBox="0 0 600 150" className="pitch-line" role="img" aria-label="Your pitch over time">
        <path className="from" d={`M90 ${Y(0)}H590`} /><text x="80" y={Y(0) + 5} textAnchor="end">fret {m.fret}</text>
        {goal !== 0 && <><path className="aim" d={`M90 ${Y(goal)}H590`} /><text x="80" y={Y(goal) + 5} textAnchor="end">{bendy ? 'like fret ' : 'fret '}{m.to}</text></>}
        <path ref={line} className="you" />
      </svg>}
      <div className="row"><button className="btn dark" onClick={hear}><Icon n="volume" />Hear it</button>{nomic ? <><button className="btn" onClick={() => mine(true)}>That was clean</button><button className="btn ghost" onClick={() => mine(false)}>Not quite</button></> : !on ? <button className="btn" onClick={start}><Icon n="mic" />Turn on mic</button> : <button className="btn ghost" onClick={() => { mic.stop(); setOn(false); }}>Listening. Turn off</button>}
        {!on && !nomic && onDone && <button className="link" onClick={onDone}>I can do it, move on</button>}</div>
      {(m.id === 'hammer' || m.id === 'pull') && !nomic && <p className="small">The mic hears both notes, but it can’t always tell a second pick from your left hand. That part is up to you.</p>}
      {err && !nomic && <MicError text={err} />}
    </>
  );
}
