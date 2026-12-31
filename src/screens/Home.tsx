import { useMemo, useState, type ReactNode } from 'react';
import { band as lineup, BandStage, Figure } from '../components/Figure.tsx';
import { Burst, Icon, Level, toast } from '../components/bits.tsx';
import { sfx } from '../lib/audio.ts';
import { canClaim, claimDaily, DAILY, FIGURES, playedToday, QUEST_PICKS, todaysQuests } from '../lib/game.ts';
import { findSong, useSongs } from '../lib/library.ts';
import { type Song } from '../lib/songs.ts';
import { useNoMic } from '../lib/nomic.ts';
import { useProgress } from '../lib/store.ts';
import { DailyCard } from './Daily.tsx';
import { LessonCard } from './Lessons.tsx';
import { SongCard } from './Songs.tsx';

const time = (s: number) => (s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} hours`);

export function Home({ play, go, onFigures, shop }: { play: (s: Song) => void; go: (tab: string) => void; onFigures: (ids: string[]) => void; shop: (tab?: 'guitar' | 'home' | 'stage') => void }) {
  const p = useProgress(), songs = useSongs();
  const [skip, setSkip] = useState(0);
  const [pop, setPop] = useState(false);
  const book = songs.filter((s) => s.source === 'songbook');
  // Next up: the easiest things not yet played, then the least-starred ones.
  const queue = useMemo(() => [...book].sort((a, b) => (p.plays[a.id] ? 1 : 0) - (p.plays[b.id] ? 1 : 0) || (p.best[a.id]?.stars ?? 0) - (p.best[b.id]?.stars ?? 0) || a.level - b.level).map((s) => s.id), []);
  const up = findSong(queue[skip % queue.length])!;
  const band = lineup(p);
  const recent = p.recent.map(findSong).filter((s): s is Song => !!s && s.kind === 'song').slice(0, 6);
  const quests = todaysQuests(p, useNoMic());
  const claim = canClaim(p), day = p.daily.day % 7;
  const nomic = useNoMic(), nextFig = FIGURES.filter((f) => !p.figures.includes(f.id) && !(nomic && /mic on/.test(f.how))).map((f) => ({ f, k: Math.min(1, f.have(p) / f.goal) })).sort((a, b) => b.k - a.k)[0];
  const goal = p.look.practice.goal * 60, done = playedToday(p);

  const take = () => {
    const got = claimDaily();
    if (!got) return;
    sfx.coin(); setPop(true); setTimeout(() => setPop(false), 1200);
    toast(`${got.picks} picks. See you tomorrow for more.`, 'pick');
    if (got.figures.length) setTimeout(() => onFigures(got.figures), 900);
  };

  const plates: Record<string, () => ReactNode> = {
    daily: () => <section key="daily" className="plate">
      <h2>Daily picks</h2>
      <ol className="week">{DAILY.map((n, i) => <li key={i} className={i < day ? 'got' : i === day && claim ? 'now' : ''}><Icon n="pick" size={i === 6 ? 44 : 34} /><b>{n}</b><span className="sr">{i < day ? 'claimed' : `day ${i + 1}`}</span></li>)}</ol>
      <div className="claim"><button className="btn" disabled={!claim} onClick={take}>{claim ? `Take ${DAILY[day]} picks` : 'Back tomorrow'}</button>{pop && <Burst />}</div>
    </section>,
    quests: () => <section key="quests" className="plate">
      <h2>Today’s quests</h2>
      <ul className="quests">{quests.map((q) => <li key={q.id} className={q.done ? 'done' : ''}><span>{q.text}</span><b>{q.done ? <><Icon n="pick" size={15} />{QUEST_PICKS}</> : q.id === 'time' ? `${Math.floor(q.value / 60)}/10` : `${q.value}/${q.goal}`}</b><i style={{ width: `${q.done ? 100 : (q.value / q.goal) * 100}%` }} /></li>)}</ul>
    </section>,
    next: () => nextFig && <section key="next" className="plate nextfig">
      <div><h2>Next to join</h2><h3>{nextFig.f.name}</h3><p>{nextFig.f.how}</p>
        <div className="bar"><i style={{ width: `${nextFig.k * 100}%` }} /></div><p className="small">{Math.min(nextFig.f.have(p), nextFig.f.goal)} of {nextFig.f.goal}</p></div>
      <Figure id={nextFig.f.id} locked title={`${nextFig.f.name}, not unlocked yet`} />
    </section>,
    stats: () => <section key="stats" className="plate">
      <div className="head"><h2>My numbers</h2><button className="link" onClick={() => go('home/progress')}>See more</button></div>
      <p className="today"><b>{Math.floor(done / 60)}</b> of {p.look.practice.goal} minutes today</p><div className="bar"><i style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} /></div>
      <dl className="nums">{([['Time played', time(p.stats.seconds)], ['Songs finished', p.stats.songs], ['Notes hit', p.stats.hits.toLocaleString()], ['Longest run', p.stats.combo], ['Best streak', `${p.streak.best} days`], ['Songs with 3 stars', Object.values(p.best).filter((b) => b.stars >= 3).length]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>,
  };
  const wide: Record<string, () => ReactNode> = {
    ten: () => <DailyCard key="ten" go={go} />,
    lesson: () => <LessonCard key="lesson" go={go} />,
    gig: () => <section key="gig" className="gig">
      <BandStage ids={band} />
      <div className="gig-text">
        <p>{p.stats.songs ? 'Up next' : 'Play a song'}</p>
        <h1>{up.title}</h1>
        <p className="by">{up.artist} <Level n={up.level} /></p>
        <div className="row"><button className="btn big" onClick={() => play(up)}><Icon n="play" />Play</button><button className="btn ghost light" onClick={() => setSkip(skip + 1)}>Pick another</button></div>
      </div>
    </section>,
    songs: () => <section key="songs">
      <div className="head"><h2>{recent.length ? 'Jump back in' : 'Good first songs'}</h2><button className="link" onClick={() => go('songs')}>All songs</button></div>
      <div className="cards">{(recent.length ? recent : book.slice(0, 6)).map((s) => <SongCard key={s.id} song={s} play={play} />)}</div>
    </section>,
  };
  // Small cards that follow each other share a row.
  const rows: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = (k: string) => { if (run.length) rows.push(<div key={`row-${k}`} className={`trio n${run.length}`}>{run}</div>); run = []; };
  for (const id of p.look.home.order.split(',')) { if (wide[id]) { flush(id); rows.push(wide[id]()); } else { const x = plates[id]?.(); if (x) run.push(x); } }
  flush('end');
  return <main className="page home">{rows.length ? rows : <div className="empty"><h2>Your home screen is empty</h2><button className="btn" onClick={() => shop('home')}>Choose what goes here</button></div>}</main>;
}
