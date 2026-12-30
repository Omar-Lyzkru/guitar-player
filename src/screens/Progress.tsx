/** How it's going: minutes a week, accuracy on each song, chord changes, and what still needs work. */
import { useState } from 'react';
import { Bars, Line, Table } from '../components/Chart.tsx';
import { Icon } from '../components/bits.tsx';
import { runsOf, weakSpots, weeks } from '../lib/coach.ts';
import { playedToday } from '../lib/game.ts';
import { findSong } from '../lib/library.ts';
import { MOVE_GOAL, MOVES } from '../lib/moves.ts';
import { today, useProgress, yesterday, type Entry } from '../lib/store.ts';

const date = (at: number | Date) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const pct = (x: number) => Math.round(x * 100);

export function ProgressPage({ go }: { go: (to: string) => void }) {
  const p = useProgress(), wk = weeks(p), now = wk.at(-1)!, runs = runsOf(p);
  const songs = [...new Set(runs.map((r) => r.id).reverse())].filter((id) => findSong(id));
  const [pick, setPick] = useState(songs.find((id) => runs.filter((r) => r.id === id).length > 2) ?? songs[0] ?? ''), [set, setSet] = useState('');
  const mine = runs.filter((r) => r.id === pick).slice(-20);
  const changes = p.log.filter((e): e is Extract<Entry, { k: 'changes' }> => e.k === 'changes'), sets = [...new Set(changes.map((c) => c.set).reverse())], which = sets.includes(set) ? set : sets[0], ch = changes.filter((c) => c.set === which).slice(-20);
  const weak = weakSpots(p, (id) => !!findSong(id)).slice(0, 4);
  const streak = p.streak.last === today() || p.streak.last === yesterday() ? p.streak.count : 0;
  const best = (id: string) => p.log.reduce((m, e) => (e.k === 'move' && e.id === id && e.tries ? Math.max(m, e.good / e.tries) : m), -1);
  const slow = mine.some((r) => r.speed < 0.995);
  return (
    <main className="page progress">
      <button className="link back" onClick={() => go('home')}><Icon n="back" />Home</button>
      <h1>My progress</h1>
      <dl className="facts tiles">
        <div><dt>Minutes today</dt><dd>{Math.floor(playedToday(p) / 60)}</dd></div><div><dt>Minutes this week</dt><dd>{Math.round(now.minutes)}</dd></div>
        <div><dt>Days this week</dt><dd>{now.days}</dd></div><div><dt>Days in a row</dt><dd>{streak}</dd></div>
      </dl>
      <div className="two">
        <section className="plate"><h2>Minutes practiced each week</h2>
          {wk.some((w) => w.minutes >= 1) ? <><Bars label="Minutes practiced each week" data={wk.map((w, i) => ({ x: date(w.from), y: w.minutes, tip: `${Math.round(w.minutes)} minutes on ${w.days} ${w.days === 1 ? 'day' : 'days'}, ${i === wk.length - 1 ? 'this week' : `week of ${date(w.from)}`}` }))} />
            <Table head={['Week of', 'Minutes', 'Days']} rows={wk.map((w) => [date(w.from), Math.round(w.minutes), w.days])} /></> : <p>Your first week shows up here once you’ve played for a minute.</p>}</section>
        <section className="plate"><h2>Right notes, song by song</h2>
          {mine.length ? <><label className="field-inline pick-one">Song<select value={pick} onChange={(e) => setPick(e.target.value)}>{songs.map((id) => <option key={id} value={id}>{findSong(id)!.title}</option>)}</select></label>
            <Line max={100} unit="%" label={`Right notes in ${findSong(pick)?.title}, each time you played it`} data={mine.map((r) => ({ x: date(r.at), y: pct(r.acc), soft: r.speed < 0.995, tip: `${pct(r.acc)}% right at ${pct(r.speed)}% speed, ${date(r.at)}` }))} />
            {slow && <p className="small key"><i className="dot-key" />Full speed <i className="dot-key soft" />Slowed down</p>}
            <Table head={['Day', 'Right notes', 'Speed']} rows={[...mine].reverse().map((r) => [date(r.at), `${pct(r.acc)}%`, `${pct(r.speed)}%`])} /></> : <p>Play a song to the end with the mic on, and every try gets a dot here.</p>}</section>
        <section className="plate"><h2>Chord changes in a minute</h2>
          {ch.length ? <>{sets.length > 1 && <label className="field-inline pick-one">Chords<select value={which} onChange={(e) => setSet(e.target.value)}>{sets.map((s) => <option key={s}>{s}</option>)}</select></label>}
            <Line label={`Chord changes in a minute, ${which}`} data={ch.map((c) => ({ x: date(c.at), y: c.n, tip: `${c.n} changes, ${date(c.at)}` }))} />
            <Table head={['Day', 'Changes']} rows={[...ch].reverse().map((c) => [date(c.at), c.n])} /></> : <><p>See how many clean changes you can make in a minute. 20 is enough for most slow songs.</p><button className="btn" onClick={() => go('training/chords')}>Try a minute</button></>}</section>
        <section className="plate"><h2>Still tricky</h2>
          {weak.length ? <ul className="weak">{weak.map((w) => <li key={w.id}><div><b>{findSong(w.id)!.title}</b><span>Bars {w.bars[0] + 1}–{w.bars[1] + 1}, {pct(w.score)}% right</span></div><button className="btn small" onClick={() => go(`play/${encodeURIComponent(w.id)}/bars/${w.bars[0]}-${w.bars[1]}`)}>Practice</button></li>)}</ul> : <p>Nothing right now. Bars that go badly land here until you play them 90% right at full speed.</p>}
          <h3>Techniques</h3>
          <ul className="moves-list">{MOVES.map((m) => { const b = best(m.id); return <li key={m.id}><button onClick={() => go(`training/moves/${m.id}`)}><span>{m.name}</span><b>{b < 0 ? 'Not tried' : `${Math.round(b * 100)}% clean`}</b></button></li>; })}</ul>
          <span className="sr">{MOVE_GOAL} clean ones finish a session.</span></section>
      </div>
    </main>
  );
}
