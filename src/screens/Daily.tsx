/** The ten-minute practice: a warm-up, the bars that gave trouble, and a song you like. */
import { useEffect, useRef, useState } from 'react';
import { Figure, nameOf } from '../components/Figure.tsx';
import { Burst, Icon, Stars } from '../components/bits.tsx';
import { sfx } from '../lib/audio.ts';
import { todaysPlan, weeks, type Part } from '../lib/coach.ts';
import { finishDaily, playedToday } from '../lib/game.ts';
import { earOf } from '../lib/ear.ts';
import { findSong, useSongs } from '../lib/library.ts';
import { patternOf } from '../lib/strum.ts';
import { MicError } from '../components/MicError.tsx';
import { mic, micError } from '../lib/mic.ts';
import { useNoMic } from '../lib/nomic.ts';
import { getProgress, today, useProgress, type Progress } from '../lib/store.ts';
import { EarTrainer } from './Ear.tsx';
import { Strum } from './Strum.tsx';

const TITLE = { warm: 'Warm up', weak: 'Fix a tricky part', song: 'Play a song', strum: 'Strumming', ear: 'Ear training' };
const partTitle = (x: Part) => { if (x.tool) return x.kind === 'ear' ? earOf(x.tool).name : patternOf(x.tool).name; const t = findSong(x.song)?.title ?? 'A song'; return x.bars ? `${t}, bars ${x.bars[0] + 1}–${x.bars[1] + 1}` : t; };
const doneToday = (p: Progress) => (p.plan?.date === today() ? p.plan.done : 0);
const useBook = () => useSongs().filter((s) => s.source === 'songbook');

/** On the home screen: one button. */
export function DailyCard({ go }: { go: (to: string) => void }) {
  const p = useProgress(), book = useBook(), plan = p.plan?.date === today() ? p.plan : null, n = doneToday(p), all = plan?.parts.length ?? 3;
  useEffect(() => { todaysPlan(findSong, book); }, [p.plan?.date]);
  const finished = !!plan && n >= all;
  return (
    <section className="lesson-card ten">
      <Figure id={p.active} playing title={nameOf(p, p.active)} />
      <div className="lc-text"><p>{finished ? 'Done for today' : 'Today’s practice'}</p><h2>{finished ? 'Nice. See you tomorrow.' : '10 minutes'}</h2>
        {plan && <ol className="ten-parts">{plan.parts.map((x, i) => <li key={i} className={i < n ? 'done' : ''}>{i < n ? <Icon n="check" size={16} /> : <b>{x.minutes}</b>}<span>{TITLE[x.kind]}</span></li>)}</ol>}</div>
      <div className="lc-go"><button className={`btn big${finished ? ' ghost' : ''}`} onClick={() => go(finished ? 'home/progress' : 'daily')}>{finished ? 'See my progress' : n ? 'Continue' : 'Start practice'}</button></div>
    </section>
  );
}

/** Between the parts: what comes next, and the end. */
export function Daily({ step, tool, go, onFigures }: { step: number | null; /** Inside a strumming or ear training part. 'mic' answers with the guitar */ tool?: string; go: (to: string) => void; onFigures: (ids: string[]) => void }) {
  const p = useProgress(), book = useBook(), [plan] = useState(() => todaysPlan(findSong, book));
  const at = step ?? Math.min(doneToday(p), plan.parts.length), over = at >= plan.parts.length, [prize, setPrize] = useState(0), once = useRef(false);
  const [err, setErr] = useState(''), nomic = useNoMic();
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const got = finishDaily(at);
    if (got) { setPrize(got.picks); if (got.picks) sfx.win(); if (got.figures.length) onFigures(got.figures); }
  }, []);
  const start = (i: number, m = '') => go(plan.parts[i].tool ? `daily/${i}/${m || (p.look.practice.mic && !nomic) ? 'mic' : 'go'}` : `play/${encodeURIComponent(plan.parts[i].song)}/daily/${i}${m}`);
  // Asking here means the browser's question doesn't pop up in the middle of a song.
  const withMic = async () => { try { await mic.start(getProgress().settings.micDevice); mic.stop(); start(at, '/mic'); } catch (e) { setErr(micError(e)); } };
  if (over) {
    const mins = Math.round(playedToday(p) / 60), week = weeks(p, 1)[0], runs = p.log.filter((e) => today(new Date(e.at)) === today() && e.k === 'song' && e.acc !== null);
    const best = runs.reduce((m, e) => (e.k === 'song' && e.acc! > m ? e.acc! : m), 0);
    return (
      <main className="page daily-end"><div className="results">
        {prize > 0 && <Burst />}
        <h1>That’s today’s practice</h1>
        <dl className="facts"><div><dt>Minutes today</dt><dd>{mins}</dd></div><div><dt>Days this week</dt><dd>{week.days}</dd></div>{best > 0 && <div><dt>Best song today</dt><dd>{Math.round(best * 100)}%</dd></div>}</dl>
        {prize > 0 && <ul className="loot"><li><Icon n="pick" />{prize} picks</li></ul>}
        <div className="row"><button className="btn" onClick={() => go('home/progress')}>See my progress</button><button className="btn ghost" onClick={() => go('songs')}>Keep playing</button><button className="btn ghost" onClick={() => go('home')}>Home</button></div>
      </div></main>
    );
  }
  const x = plan.parts[at], b = p.best[x.song];
  if (tool && x.tool) return (
    <main className="page tool">
      <DailyBar part={x} i={at} ready onTime={() => {}} go={go} />
      {x.kind === 'strum' ? <Strum id={x.tool} onFigures={onFigures} /> : <EarTrainer id={x.tool} auto={tool === 'mic'} onFigures={onFigures} />}
    </main>
  );
  return (
    <main className="page daily">
      <div className="head"><h1>10-minute practice</h1><button className="link" onClick={() => go('training/tuner')}>Tune up first</button></div>
      <ol className="ten-list">{plan.parts.map((y, i) => (
        <li key={i} className={i < at ? 'done' : i === at ? 'now' : ''}>
          <span className="ten-n">{i < at ? <Icon n="check" size={26} /> : <><b>{y.minutes}</b> min</>}</span>
          <div><p>{TITLE[y.kind]}</p><h2>{partTitle(y)}</h2>{i === at && <p>{y.why}</p>}{i === at && y.kind === 'song' && b && <Stars n={b.stars} size={18} />}</div>
          {i === at && <div className="row"><button className="btn big" onClick={() => (p.look.practice.mic || nomic ? start(i) : void withMic())}><Icon n={nomic ? 'play' : 'mic'} />Start</button>{!p.look.practice.mic && !nomic && <button className="btn ghost" onClick={() => start(i)}>Without the mic</button>}</div>}
        </li>))}</ol>
      {err && !nomic && <MicError text={err} />}
      <button className="link" onClick={() => go(`daily/${at + 1}`)}>Skip this part</button>
    </main>
  );
}

/** Across the top of the stage during practice: what this is, time left, and the way on. */
export function DailyBar({ part, i, ready, onTime, go }: { part: Part; i: number; ready: boolean; onTime: () => void; go: (to: string) => void }) {
  const [left, setLeft] = useState(part.minutes * 60), up = left <= 0, all = getProgress().plan?.parts.length ?? 3;
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => { if (!document.hidden) setLeft((x) => x - 1); }, 1000);
    return () => clearInterval(t);
  }, [ready]);
  useEffect(() => { if (up) onTime(); }, [up]);
  return (
    <div className="ten-bar">
      <b>{TITLE[part.kind]}</b><span>Part {i + 1} of {all}</span>
      <i className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, 100 - (left / (part.minutes * 60)) * 100)}%` }} /></i>
      <span role="timer">{up ? (part.kind === 'song' ? 'Finish the song' : 'Time’s up. Finish this round') : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</span>
      <button className={`btn small${up ? ' sun' : ' glass'}`} onClick={() => go(`daily/${i + 1}`)}>{i + 1 < all ? 'Next part' : 'Finish'}</button>
    </div>
  );
}
