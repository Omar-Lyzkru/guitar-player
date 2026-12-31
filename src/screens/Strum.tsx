/** Strumming trainer: a pattern, a light that moves along it, and whether you rush or drag. */
import { useEffect, useRef, useState } from 'react';
import { ChordBox, Icon, toast } from '../components/bits.tsx';
import { MicError } from '../components/MicError.tsx';
import { useMic } from '../components/useMic.ts';
import { audio, click, pluck } from '../lib/audio.ts';
import { log } from '../lib/coach.ts';
import { bump, markPractised } from '../lib/game.ts';
import { mic } from '../lib/mic.ts';
import { chordShape, shapeNotes, TUNING } from '../lib/music.ts';
import { getProgress, useProgress } from '../lib/store.ts';
import { CLEAN, FLUENT, patternOf, PATTERNS, review, ROUND, StrumJudge, tolerance, type Round } from '../lib/strum.ts';

const CHORDS = ['Em', 'G', 'C', 'D', 'Am', 'E', 'A'];
const COUNT = ['1', '&', '2', '&', '3', '&', '4', '&'];
type Going = { judge: StrumJudge; /** performance.now of the first beat */ p0: number; hear: boolean };

type Props = { /** Lets you switch between patterns */ pick?: (id: string) => void; /** A lesson: one clean round at this speed finishes it */ need?: number; onDone?: () => void; onFigures: (ids: string[]) => void };
export function Strum({ id, ...rest }: Props & { id?: string }) {
  const p = patternOf(id ?? '').id;
  return <StrumTrainer key={p} id={p} {...rest} />;
}
function StrumTrainer({ id, pick, need, onDone, onFigures }: Props & { id: string }) {
  const m = useMic(), p = patternOf(id), phones = useProgress().settings.headphones;
  const best = useProgress().log.reduce((n, e) => (e.k === 'strum' && e.id === id ? Math.max(n, e.bpm) : n), 0);
  const [bpm, setBpm] = useState(need ?? Math.max(60, Math.min(best, 100))), [chord, setChord] = useState('Em'), [climb, setClimb] = useState(true);
  const [on, setOn] = useState<'' | 'hear' | 'play'>(''), [laps, setLaps] = useState(0), [slot, setSlot] = useState(-1), [last, setLast] = useState<{ r: Round; say: string; clean: boolean; n: number } | null>(null);
  const v = useRef({ bpm, chord, climb }); v.current = { bpm, chord, climb };
  const stop = useRef(() => {});

  /** hear: with the app's guitar. Without a mic, you follow the click and judge it yourself. */
  const begin = async (hear: boolean) => {
    stop.current();
    const alone = m.none;
    if (!hear && !alone && !mic.on && !(await m.start())) return;
    const c = audio(), sum = { heard: false, good: 0, tries: 0, bpm: 0, t: performance.now() }, per = p.hand.length;
    // The mic would score the app's own click, so it stays quiet unless you're on headphones.
    const loud = hear || alone || phones;
    const from = mic.frame.attacks;
    let going: Going, next = 0, rounds = 0;
    const launch = (tempo: number, lead: boolean) => {
      const wait = 0.15, slotLen = 30 / tempo, intro = lead ? per * slotLen : 0, a0 = c.currentTime + wait + intro, p0 = performance.now() + (wait + intro) * 1000;
      if (lead) for (let k = 0; k < per; k += 2) click(k === 0, a0 - intro + k * slotLen);
      going = { judge: new StrumJudge(p.hand, tempo, p0 / 1000), p0, hear };
      going.judge.skip(mic.frame.attacks);
      next = 0; rounds = 0;
    };
    launch(v.current.bpm, true);
    setLast(null); setLaps(0); setOn(hear ? 'hear' : 'play');
    const off = hear || alone ? () => {} : mic.onFrame((f) => { if (f.attacks > from) sum.heard = true; going.judge.feed(f, getProgress().settings.micLatency); });
    const timer = setInterval(() => {
      const j = going.judge, now = (performance.now() - going.p0) / 1000, at = Math.floor(now / j.slot);
      // Sound goes to the sound card a little early, so it lands on time however busy the page is.
      while (next * j.slot < now + 0.12) {
        const when = c.currentTime + Math.max(0, next * j.slot - now), k = next % per, hand = p.hand[k];
        if (loud && k % 2 === 0) click(k === 0, when);
        if (hear && hand !== '.') { const notes = shapeNotes(chordShape(v.current.chord)!).map((n) => TUNING[n.string - 1] + n.fret).sort((a, b) => a - b), list = hand === 'U' ? notes.slice(-4).reverse() : notes; list.forEach((x, i) => pluck(x, { gain: hand === 'U' ? 0.16 : 0.24, when: when + i * 0.012 })); }
        next++;
      }
      setSlot(at < 0 ? -1 : at % per);
      if (alone && now > (rounds + 1) * ROUND * per * j.slot) setLaps(++rounds);
      // A round is judged once its last strum has had time to arrive.
      if (!hear && !alone && now > (rounds + 1) * ROUND * per * j.slot + 0.12) {
        const r = j.round(rounds), clean = r.good >= r.all * CLEAN && r.extra <= 2;
        rounds++;
        const played = r.strokes.some((s) => s.off !== null);
        if (played) { sum.good += r.good; sum.tries += r.all; if (clean) sum.bpm = Math.max(sum.bpm, j.bpm); }
        if (clean && need && j.bpm >= need) { stop.current(); setLast({ r, clean, n: performance.now(), say: review(r, p.hand, j.bpm) }); onDone?.(); return; }
        const faster = clean && (v.current.climb || !!need) && j.bpm < 160;
        setLast({ r, clean, n: performance.now(), say: review(r, p.hand, j.bpm) + (faster ? ` Up to ${j.bpm + 5}.` : '') });
        if (faster) { setBpm(j.bpm + 5); launch(j.bpm + 5, true); }
      }
    }, 20);
    stop.current = () => {
      stop.current = () => {};
      clearInterval(timer); off(); setOn(''); setSlot(-1);
      if (alone ? !rounds : hear || !sum.heard) return;
      if (alone) markPractised();
      // Stopping before the first verdict still counts the minutes.
      if (sum.tries) { log({ k: 'strum', id, good: sum.good, tries: sum.tries, bpm: sum.bpm }); markPractised(); }
      const got = bump({ seconds: Math.round((performance.now() - sum.t) / 1000) });
      got.quests.forEach((q) => toast(`Quest done: ${q}`, 'pick')); if (got.figures.length) onFigures(got.figures);
    };
  };
  useEffect(() => () => stop.current(), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key !== ' ' || (e.target as HTMLElement).closest('button,input,select,a')) return; e.preventDefault(); if (on) stop.current(); else void begin(false); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  const per = p.hand.length, ok = tolerance(30 / bpm);
  // The last round, folded onto one bar: how far off each arrow was, on average.
  const folded = [...p.hand].map((_, i) => { const s = last?.r.strokes.filter((x) => x.slot % per === i) ?? [], hit = s.filter((x) => x.off !== null), off = hit.reduce((n, x) => n + x.off! - last!.r.lag, 0) / (hit.length || 1); return { n: s.length, hit: hit.length, off }; });
  const nextUp = PATTERNS[PATTERNS.indexOf(p) + 1];
  return (
    <section className="strum">
      <h1>{pick ? 'Strumming' : p.name}</h1>
      {pick && <div className="chips">{PATTERNS.map((x) => <button key={x.id} aria-pressed={x.id === id} onClick={() => { stop.current(); pick(x.id); }}>{x.name}</button>)}</div>}
      <p>{p.tip}</p>
      <div className="strum-floor">
        <ol className="hand" style={{ '--n': per } as React.CSSProperties}>{[...p.hand].map((h, i) => {
          const f = folded[i], state = !last || !f.n ? '' : f.hit < f.n / 2 ? 'gone' : Math.abs(f.off) <= ok ? 'good' : 'off';
          return <li key={i} className={`${i === slot ? 'lit ' : ''}${h === '.' ? 'ghost' : ''}`} aria-label={`${COUNT[i]}: ${h === 'D' ? 'down' : h === 'U' ? 'up' : 'miss the strings'}`}>
            <svg viewBox="0 0 48 72" aria-hidden="true"><path d={(h === '.' ? i % 2 : +(h === 'U')) ? 'M24 66V10M7 27 24 9l17 18' : 'M24 6v56M7 45l17 18 17-18'} /></svg>
            <b>{COUNT[i]}</b>
            <span className={`when ${state}`}>{state === 'gone' ? 'missed' : state === 'off' ? (f.off < 0 ? 'early' : 'late') : state === 'good' ? <Icon n="check" size={16} /> : ''}</span>
          </li>;
        })}</ol>
        <div className="strum-side"><ChordBox name={chord} /><label className="field-inline pick-one">Chord<select value={chord} onChange={(e) => setChord(e.target.value)}>{CHORDS.map((x) => <option key={x}>{x}</option>)}</select></label></div>
      </div>
      <p className="strum-say" role="status" key={last?.n ?? 0}>{m.none ? (on ? (laps ? `${laps * ROUND} bars. Are your strums landing with the click?` : on === 'hear' ? 'This is how it goes. Strum along.' : 'Follow the light with your hand.') : 'Listen to it first, then strum along with the click.') : last ? <><b>{last.r.good} of {last.r.all} on time.</b> {last.say}</> : on === 'play' ? 'Listening. You get a verdict every four bars.' : on === 'hear' ? 'This is how it goes. Strum along.' : 'Any chord will do. Follow the light with your hand.'}</p>
      <div className="row">
        {on ? <button className="btn big" onClick={() => stop.current()}><Icon n="pause" />Stop</button> : <button className="btn big" onClick={() => void begin(false)}><Icon n="play" />Start</button>}
        {on !== 'play' && <button className="btn ghost" onClick={() => (on ? stop.current() : void begin(true))}><Icon n="volume" />{on ? 'Stop' : 'Hear it'}</button>}
        <label className="field-inline tempo">Speed <output>{bpm}</output><input type="range" min="40" max="160" step="5" value={bpm} disabled={on === 'play' && !m.none} onChange={(e) => { setBpm(+e.target.value); if (on) stop.current(); }} style={{ '--v': `${((bpm - 40) / 120) * 100}%` } as React.CSSProperties} aria-label="Beats a minute" /></label>
        {m.none && laps > 0 && <button className="btn dark" onClick={() => { const far = bpm >= (need ?? 160); stop.current(); if (far) { setLaps(0); onDone?.(); } else { setBpm(Math.min(160, bpm + 5)); setLaps(0); } }}>{bpm >= (need ?? 160) ? 'I kept up' : 'I kept up. Go faster'}</button>}
        {!need && !m.none && <label className="switcher" htmlFor="strum-climb"><span>Speed up when it’s clean</span><input id="strum-climb" type="checkbox" role="switch" checked={climb} onChange={(e) => setClimb(e.target.checked)} /></label>}
      </div>
      {pick && best >= FLUENT && nextUp && <p>Clean at {best} beats a minute. <button className="link" onClick={() => { stop.current(); pick(nextUp.id); }}>Try {nextUp.name}</button></p>}
      {!m.none && <p className="small">The mic hears when you strum, not which way. Down or up is for you to watch.{phones ? '' : ' The click goes quiet after the count-in, so the mic hears only you.'}</p>}
      {m.err && !m.none && <MicError text={m.err} />}
    </section>
  );
}
