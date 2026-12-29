import { useMemo, useState } from 'react';
import { Figure } from '../components/Figure.tsx';
import { Burst, Icon, Level, toast } from '../components/bits.tsx';
import { sfx } from '../lib/audio.ts';
import { canClaim, claimDaily, DAILY, FIGURES, QUEST_PICKS, todaysQuests } from '../lib/game.ts';
import { findSong } from '../lib/library.ts';
import { SONGBOOK, type Song } from '../lib/songs.ts';
import { useProgress } from '../lib/store.ts';
import { SongCard } from './Songs.tsx';

export function Home({ play, go, onFigures }: { play: (s: Song) => void; go: (tab: string) => void; onFigures: (ids: string[]) => void }) {
  const p = useProgress();
  const [skip, setSkip] = useState(0);
  const [pop, setPop] = useState(false);
  // Next up: the easiest things not yet played, then the least-starred ones.
  const queue = useMemo(() => [...SONGBOOK].sort((a, b) => (p.plays[a.id] ? 1 : 0) - (p.plays[b.id] ? 1 : 0) || (p.best[a.id]?.stars ?? 0) - (p.best[b.id]?.stars ?? 0) || a.level - b.level), []);
  const up = queue[skip % queue.length];
  const band = [p.active, ...p.figures.filter((f) => f !== p.active)].slice(0, 5);
  const recent = p.recent.map(findSong).filter((s): s is Song => !!s && s.kind === 'song').slice(0, 6);
  const quests = todaysQuests(p);
  const claim = canClaim(p), day = p.daily.day % 7;
  const nextFig = FIGURES.filter((f) => !p.figures.includes(f.id)).map((f) => ({ f, k: Math.min(1, f.have(p) / f.goal) })).sort((a, b) => b.k - a.k)[0];

  const take = () => {
    const got = claimDaily();
    if (!got) return;
    sfx.coin(); setPop(true); setTimeout(() => setPop(false), 1200);
    toast(`${got.picks} picks. See you tomorrow for more.`, 'pick');
    if (got.figures.length) setTimeout(() => onFigures(got.figures), 900);
  };

  return (
    <main className="page home">
      <section className="gig">
        <div className="gig-lights" aria-hidden="true"><i /><i /><i /></div>
        <div className="gig-text">
          <p>{p.stats.songs ? 'Up next' : 'Start here'}</p>
          <h1>{up.title}</h1>
          <p className="by">{up.artist} <Level n={up.level} /></p>
          <div className="row"><button className="btn big" onClick={() => play(up)}><Icon n="play" />Play</button><button className="btn ghost light" onClick={() => setSkip(skip + 1)}>Pick another</button></div>
        </div>
        <div className="band">{band.map((f, i) => <button key={f} className={`member m${i}`} onClick={() => go('figures')} aria-label={`${FIGURES.find((x) => x.id === f)?.name}: see all figures`}><Figure id={f} bob={0.62 + i * 0.03} playing /></button>)}</div>
      </section>

      <div className="trio">
        <section className="plate">
          <h2>Daily picks</h2>
          <ol className="week">{DAILY.map((n, i) => <li key={i} className={i < day ? 'got' : i === day && claim ? 'now' : ''}><Icon n="pick" size={i === 6 ? 44 : 34} /><b>{n}</b><span className="sr">{i < day ? 'claimed' : `day ${i + 1}`}</span></li>)}</ol>
          <div className="claim"><button className="btn" disabled={!claim} onClick={take}>{claim ? `Take ${DAILY[day]} picks` : 'Back tomorrow'}</button>{pop && <Burst />}</div>
        </section>
        <section className="plate">
          <h2>Today’s quests</h2>
          <ul className="quests">{quests.map((q) => <li key={q.id} className={q.done ? 'done' : ''}><span>{q.text}</span><b>{q.done ? <><Icon n="pick" size={15} />{QUEST_PICKS}</> : q.id === 'time' ? `${Math.floor(q.value / 60)}/10` : `${q.value}/${q.goal}`}</b><i style={{ width: `${q.done ? 100 : (q.value / q.goal) * 100}%` }} /></li>)}</ul>
        </section>
        {nextFig && <section className="plate nextfig">
          <div><h2>Next to join</h2><h3>{nextFig.f.name}</h3><p>{nextFig.f.how}</p>
            <div className="bar"><i style={{ width: `${nextFig.k * 100}%` }} /></div><p className="small">{Math.min(nextFig.f.have(p), nextFig.f.goal)} of {nextFig.f.goal}</p></div>
          <Figure id={nextFig.f.id} locked title={`${nextFig.f.name}, not unlocked yet`} />
        </section>}
      </div>

      <section>
        <div className="head"><h2>{recent.length ? 'Jump back in' : 'Good first songs'}</h2><button className="link" onClick={() => go('songs')}>All songs</button></div>
        <div className="cards">{(recent.length ? recent : SONGBOOK.slice(0, 6)).map((s) => <SongCard key={s.id} song={s} play={play} />)}</div>
      </section>
    </main>
  );
}
