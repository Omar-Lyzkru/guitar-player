/** The lesson path: a map you follow along a guitar cable, and the page for each stop. */
import { Moves } from './Moves.tsx';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Burst, ChordBox, Icon, Modal, Stars } from '../components/bits.tsx';
import { Figure, nameOf } from '../components/Figure.tsx';
import { Neck } from '../components/Neck.tsx';
import { pluck, sfx, strum } from '../lib/audio.ts';
import { markPractised } from '../lib/game.ts';
import { chordShape, shapeNotes, TUNING } from '../lib/music.ts';
import { chapterDone, chapterOf, CHAPTERS, isAhead, isDone, nextStep, passStep, skipTo, STEPS, type Card, type Chapter, type Passed, type Step } from '../lib/path.ts';
import { useNoMic } from '../lib/nomic.ts';
import { useProgress } from '../lib/store.ts';
import { EarTrainer } from './Ear.tsx';
import { Strum } from './Strum.tsx';
import { ChordGym, NoteFinder, Tuner } from './Training.tsx';

const ICON: Record<Step['kind'], string> = { know: 'hand', play: 'play', tune: 'metro', changes: 'loop', find: 'search', move: 'hand', strum: 'guitar', ear: 'volume' };
/** All chapters turn sideways at the same width, so the longest one decides. */
const LONGEST = Math.max(...CHAPTERS.map((c) => c.steps.length));
const isGig = (s: Step) => s.kind === 'play' && !!s.gig;
const scene = (c: Chapter) => ({ backgroundImage: `url(scenes/${c.scene}.webp)` });

export function Lessons({ go }: { go: (to: string) => void }) {
  const p = useProgress(), next = nextStep(p) ?? STEPS.find((s) => !isDone(p, s.id));
  const done = STEPS.filter((s) => isDone(p, s.id)).length;
  const here = next && chapterOf(next.id).id;
  useEffect(() => {
    if (here && here !== CHAPTERS[0].id) { const r = requestAnimationFrame(() => document.getElementById(`ch-${here}`)?.scrollIntoView({ block: 'center' })); return () => cancelAnimationFrame(r); }
  }, []);
  return (
    <main className="page lessons">
      <div className="head"><h1>Lessons</h1><p>{done} of {STEPS.length} done</p></div>
      {next ? <button className="btn big" onClick={() => go(`lessons/${next.id}`)}><Icon n="play" />{done ? 'Continue' : 'Start'}: {next.title}</button>
        : <p className="ask">You finished every lesson. Pick any song and go.</p>}
      {CHAPTERS.map((c) => <Stretch key={c.id} c={c} now={next?.id} go={go} />)}
    </main>
  );
}

/** One chapter of the map. */
function Stretch({ c, now, go }: { c: Chapter; now?: string; go: (to: string) => void }) {
  const p = useProgress(), box = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!, read = () => setW(el.clientWidth), o = new ResizeObserver(read);
    read(); o.observe(el);
    return () => o.disconnect();
  }, []);
  const n = c.steps.length, wide = w > 208 + (LONGEST - 1) * 128, last = c === CHAPTERS.at(-1);
  const h = wide ? 250 : n * 112 + 14;
  const pts = c.steps.map((_, i): [number, number] => (wide ? [104 + (i * (w - 208)) / (n - 1), i % 2 ? 150 : 116] : [i % 2 ? 104 : 58, 52 + i * 112]));
  const reached = c.steps.findLastIndex((s) => s.id === now || isDone(p, s.id)), all = chapterDone(p, c);
  // The cable hangs a little between stops.
  const hang = (a: [number, number], b: [number, number]) => (wide ? `C${a[0] + (b[0] - a[0]) * 0.35} ${a[1] + 62} ${b[0] - (b[0] - a[0]) * 0.35} ${b[1] + 62} ${b[0]} ${b[1]}` : `C${a[0]} ${a[1] + 60} ${b[0]} ${b[1] - 60} ${b[0]} ${b[1]}`);
  const start: [number, number] = wide ? [-10, 110] : [pts[0][0], -10], end: [number, number] = wide ? [w + 10, 110] : [pts[n - 1][0], h + 10];
  const line = (k: number, out: boolean) => `M${start}${pts.slice(0, k + 1).map((q, i) => hang(i ? pts[i - 1] : start, q)).join('')}${out ? hang(pts[n - 1], end) : ''}`;
  return (
    <section className={`chapter${wide ? ' wide' : ''}`} id={`ch-${c.id}`} aria-label={c.name}>
      <div className="chapter-pic" style={scene(c)} aria-hidden="true" />
      <header><Figure id={c.host} playing title={nameOf(p, c.host)} /><div><h2>{c.name}</h2><p>{c.about}</p></div>
        <p className="tally">{all ? <><Icon n="check" />Done</> : `${c.steps.filter((s) => isDone(p, s.id)).length} of ${n}`}</p></header>
      <div className="map" ref={box} style={{ height: h }}>
        {w > 0 && <svg className="cable" width={w} height={h} aria-hidden="true"><path d={line(n - 1, !last)} className="off" /><path d={line(n - 1, !last)} className="core" />
          {reached >= 0 && <><path d={line(reached, all && !last)} className="on" pathLength="1" /><path d={line(reached, all && !last)} className="shine" pathLength="1" /></>}</svg>}
        {w > 0 && <ol>{c.steps.map((s, i) => {
          const ok = isDone(p, s.id), cur = s.id === now, best = s.kind === 'play' && ok ? p.best[s.song]?.stars : 0, state = cur ? 'now' : ok ? 'done' : p.path[s.id] ? 'skipped' : 'later';
          return <li key={s.id} className={`stop ${state}${isGig(s) ? ' gig-stop' : ''}`} style={{ left: pts[i][0], top: pts[i][1], '--gap': `${(w - 208) / (n - 1) - 4}px` } as CSSProperties}>
            {cur && <span className="me"><Figure id={p.active} playing title={`${nameOf(p, p.active)} is here`} /></span>}
            <button onClick={() => go(`lessons/${s.id}`)} aria-current={cur ? 'step' : undefined}>
              <span className="knob">{isGig(s) ? <Amp /> : <Pick />}<Icon n={ok ? 'check' : ICON[s.kind]} size={isGig(s) ? 26 : 24} /></span>
              <b>{s.title}</b>{best ? <Stars n={best} size={15} /> : <span className="sr">{{ now: 'next up', done: 'done', skipped: 'skipped', later: 'not started' }[state]}</span>}
            </button></li>;
        })}</ol>}
      </div>
    </section>
  );
}
const Pick = () => <svg viewBox="0 0 80 80" aria-hidden="true"><path className="lip" d="M40 79C26 79 4 38 6 25 8 12 26 9 40 9s32 3 34 16C76 38 54 79 40 79Z" /><path className="face" d="M40 73C26 73 4 32 6 19 8 6 26 3 40 3s32 3 34 16C76 32 54 73 40 73Z" /><path className="glint" d="M15 20C18 13 30 11 42 11" /></svg>;
const Amp = () => <svg viewBox="0 0 112 92" aria-hidden="true"><path className="line" d="M40 12V6q0-3 3-3h26q3 0 3 3v6" /><rect className="lip" x="4" y="12" width="104" height="77" rx="10" /><rect className="face" x="4" y="11" width="104" height="72" rx="10" /><rect className="grille" x="13" y="31" width="86" height="44" rx="5" />
  {[22, 34, 46].map((x) => <circle key={x} className="dial-dot" cx={x} cy="21" r="4" />)}<circle className="lamp" cx="92" cy="21" r="4" /></svg>;

/** The home screen's shortcut to wherever you are on the path. */
export function LessonCard({ go }: { go: (to: string) => void }) {
  const p = useProgress(), s = nextStep(p);
  if (!s) return null;
  const c = chapterOf(s.id), done = STEPS.filter((x) => isDone(p, x.id)).length;
  return (
    <section className="lesson-card">
      <Figure id={c.host} playing title={nameOf(p, c.host)} />
      <div className="lc-text"><p>{done ? 'Next lesson' : 'New to guitar? Start with'}</p><h2>{s.title}</h2>
        <div className="lc-bar" role="img" aria-label={`${done} of ${STEPS.length} lessons done`}>{CHAPTERS.map((x) => <i key={x.id} style={{ flexGrow: x.steps.length }}><i style={{ width: `${(x.steps.filter((y) => isDone(p, y.id)).length / x.steps.length) * 100}%` }} /></i>)}</div></div>
      <div className="lc-go"><button className="btn big" onClick={() => go(`lessons/${s.id}`)}>{done ? 'Continue' : 'Start'}</button></div>
    </section>
  );
}

// ------------------------------------------------------------- one lesson

const hearChord = (c: string) => strum(shapeNotes(chordShape(c)!).map((n) => TUNING[n.string - 1] + n.fret));

export function Lesson({ step: s, go, onFigures }: { step: Step; go: (to: string) => void; onFigures: (ids: string[]) => void }) {
  const nomic = useNoMic(), p = useProgress(), c = chapterOf(s.id), ahead = isAhead(p, s.id);
  const [i, setI] = useState(0), [asked, setAsked] = useState(0), [miss, setMiss] = useState<string>(''), [tool, setTool] = useState(false), [won, setWon] = useState<Passed | null>(null);
  const card: Card = s.cards[i], end = i === s.cards.length - 1, waiting = !!card.ask && asked < card.ask.length;
  const finish = () => { if (won) return; markPractised(); sfx.win(); setWon(passStep(s.id)); };
  const pass = () => { setI(i + 1); setAsked(0); setMiss(''); };
  const tap = (n: { string: number; fret: number }) => {
    pluck(TUNING[n.string - 1] + n.fret);
    const q = card.ask?.[asked];
    if (!q) return;
    if (q.string === n.string && q.fret === n.fret) { setMiss(''); setAsked(asked + 1); if (asked + 1 === card.ask!.length) sfx.coin(); }
    else setMiss(n.string !== q.string ? 'Right idea, wrong string. Try again.' : 'Right string, wrong fret. Try again.');
  };
  const dots = [...(card.dots ?? []), ...(card.ask?.slice(0, asked).map((q) => ({ string: q.string, fret: q.fret, state: 'good' as const })) ?? [])];
  const frets = [...(card.dots ?? []), ...(card.ask ?? [])].map((d) => d.fret), box = frets.length > 0 && Math.min(...frets) > 4;
  const leave = (to: string) => () => { const f = won?.figures ?? []; setWon(null); go(to); if (f.length) onFigures(f); };

  if (tool) return (
    <main className="page tool">
      <button className="link back" onClick={() => setTool(false)}><Icon n="back" />{s.title}</button>
      <p className="goal"><Icon n="star" />{s.goal}{s.kind === 'tune' && <button className="link" onClick={finish}>I tuned it another way</button>}{s.kind === 'strum' && !nomic && <button className="link" onClick={finish}>I did it without the mic</button>}</p>
      {s.kind === 'tune' && <Tuner onDone={finish} />}
      {s.kind === 'changes' && <ChordGym onFigures={onFigures} first={s.set} need={s.need} onDone={finish} />}
      {s.kind === 'move' && <Moves id={s.move} need onDone={finish} onFigures={onFigures} />}
      {s.kind === 'strum' && <Strum id={s.pattern} need={s.bpm} onDone={finish} onFigures={onFigures} />}
      {s.kind === 'ear' && <EarTrainer id={s.set} need={s.need} onDone={finish} onFigures={onFigures} />}
      {s.kind === 'find' && <NoteFinder onFigures={onFigures} need={s.need} onDone={finish} />}
      {won && <Done won={won} s={s} leave={leave} />}
    </main>
  );
  return (
    <main className="page lesson">
      <button className="link back" onClick={() => go('lessons')}><Icon n="back" />All lessons</button>
      <div className="lesson-in">
        <aside className="teacher"><div className="chapter-pic" style={scene(c)} aria-hidden="true" /><Figure id={c.host} playing title={nameOf(p, c.host)} /></aside>
        <section className="board" key={i}>
          <h1>{s.title}</h1>
          <div className="says"><h2>{card.title}</h2><p>{card.say}</p></div>
          {card.chords && <div className="chord-row">{card.chords.map((x) => <button key={x} onClick={() => hearChord(x)} aria-label={`Hear ${x}`}><ChordBox name={x} /><span><Icon n="volume" size={16} />Hear it</span></button>)}</div>}
          {(card.dots || card.ask) && <div className="neck-dark"><Neck dots={dots} from={box ? 3 : 0} to={Math.max(5, ...frets) + (box ? 1 : 0)} lefty={p.look.notes.lefty} onPick={tap} /></div>}
          {card.ask && <p className="ask" role="status">{waiting ? <>Tap {card.ask[asked].q}. {miss && <span className="miss">{miss}</span>}</> : 'Got them all.'}</p>}
          {end && <p className="goal"><Icon n="star" />{s.goal}</p>}
          {ahead && end ? <div className="row"><button className="btn big" onClick={() => skipTo(s.id)}>Skip ahead to here</button><button className="btn ghost" onClick={() => go(`lessons/${nextStep(p)!.id}`)}>Go to my spot</button><p className="small">Anything you skip stays open, so you can come back to it.</p></div>
            : <div className="row">
              {!end ? <button className="btn big" disabled={waiting} onClick={pass}>Next</button>
                : s.kind === 'know' ? <button className="btn big" disabled={waiting} onClick={finish}>Finish</button>
                  : s.kind === 'play' ? <><button className="btn big" onClick={() => go(`play/${s.song}/${s.id}`)}><Icon n="play" />Play it</button><button className="btn ghost" onClick={() => go(`play/${s.song}/${s.id}/slow`)}><Icon n="hand" />One note at a time</button></>
                    : <button className="btn big" onClick={() => setTool(true)}>{{ tune: 'Open the tuner', changes: 'Start changing', find: 'Start the hunt', move: 'Try it', strum: 'Start strumming', ear: 'Start listening' }[s.kind]}</button>}
              {i > 0 && <button className="link" onClick={() => { setI(i - 1); setAsked(0); setMiss(''); }}>Back</button>}
              {s.cards.length > 1 && <span className="pips" role="img" aria-label={`Page ${i + 1} of ${s.cards.length}`}>{s.cards.map((_, k) => <Icon key={k} n="pick" size={k === i ? 18 : 13} />)}</span>}
            </div>}
        </section>
      </div>
      {won && <Done won={won} s={s} leave={leave} />}
    </main>
  );
}

export const wonTitle = (w: Passed) => (w.first && w.step.id === 'saints' ? 'Your first full song' : w.chapter ? 'Chapter done' : 'Lesson done');
/** What you get for a finished step, and where to go now. */
export function Prize({ won }: { won: Passed }) {
  const p = useProgress();
  if (!won.first) return null;
  const gig = isGig(won.step), c = chapterOf(won.step.id);
  return <>{(gig || won.chapter) && <><Burst /><span className="prize"><Figure id={c.host} playing title={nameOf(p, c.host)} /></span></>}
    <p>{won.step.id === 'saints' ? 'You just played a song from start to finish. You’re a guitar player now.' : won.chapter ? `You finished “${won.chapter.name}”.` : gig ? 'The crowd wants another one.' : `“${won.step.title}” is in the bag.`}</p></>;
}
function Done({ won, s, leave }: { won: Passed; s: Step; leave: (to: string) => () => void }) {
  return (
    <Modal title={wonTitle(won)} onClose={leave('lessons')}>
      <div className="results">
        <Prize won={won} />
        {!won.first && <p>“{s.title}” still sounds good.</p>}
        <ul className="loot">{won.picks > 0 && <li><Icon n="pick" />{won.picks} picks</li>}{won.figures.length > 0 && <li>New cat waiting</li>}</ul>
        <div className="row">{won.next && <button className="btn" onClick={leave(`lessons/${won.next.id}`)}>Next: {won.next.title}</button>}<button className="btn ghost" onClick={leave('lessons')}>See the path</button></div>
      </div>
    </Modal>
  );
}
