import { useEffect, useMemo, useRef, useState } from 'react';
import { bigArt, Cover, Icon, Level, LEVELS, Modal, Stars, toast } from '../components/bits.tsx';
import { Figure } from '../components/Figure.tsx';
import { usePic } from '../components/View3D.tsx';
import { COVERS } from '../lib/covers.ts';
import { editSong, removeSong, savePic, saveSong, useSongs } from '../lib/library.ts';
import { fetchTune, searchTracks, searchTunes, tabSites, type Track, type Tune } from '../lib/online.ts';
import type { Song } from '../lib/songs.ts';
import { useNoMic } from '../lib/nomic.ts';
import { mark, setProgress, toggleFav, useProgress } from '../lib/store.ts';
import type { AddStart } from './AddSong.tsx';

export function Fav({ id }: { id: string }) {
  const on = useProgress().favs.includes(id);
  return <button className={`round heart${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? 'Remove from favorites' : 'Add to favorites'} onClick={(e) => { e.stopPropagation(); toggleFav(id); }}><Icon n="heart" fill={on} /></button>;
}

export function SongCard({ song, play }: { song: Song; play: (s: Song) => void }) {
  const b = useProgress().best[song.id];
  return (
    <article className="card">
      <button className="card-main" onClick={() => play(song)}><span className="art"><Cover song={song} /><span className="art-play"><Icon n="play" size={30} /></span></span><h3>{song.title}</h3><p>{song.artist}</p></button>
      <div className="card-foot">{b?.stars ? <Stars n={b.stars} /> : <Level n={song.level} />}<Fav id={song.id} /></div>
    </article>
  );
}

function Row({ song, play }: { song: Song; play: (s: Song) => void }) {
  const p = useProgress(), b = p.best[song.id], n = p.plays[song.id];
  const [sure, setSure] = useState(false), [edit, setEdit] = useState(false);
  return (
    <li className={`song${song.source === 'songbook' ? '' : ' mine'}`}>
      <button className="song-main" onClick={() => play(song)}>
        <span className="art"><Cover song={song} /></span>
        <span className="song-name"><b>{song.title}</b><span>{song.artist}</span></span>
        <span className="song-style">{song.source === 'songbook' ? song.style : 'Yours'}</span>
        <Level n={song.level} />
        <span className="song-best">{b ? <><Stars n={b.stars} size={16} /> {b.acc > 0 && `${Math.round(b.acc * 100)}%`}</> : n ? `Played ${n}×` : ''}</span>
      </button>
      {song.source !== 'songbook' && (sure
        ? <button className="btn small" onClick={() => { void removeSong(song.id); setProgress((q) => ({ favs: q.favs.filter((x) => x !== song.id), ...mark(`song:${song.id}`, false) })); }} onBlur={() => setSure(false)}>Delete it?</button>
        : <button className="round" aria-label={`Delete ${song.title}`} onClick={() => setSure(true)}><Icon n="trash" /></button>)}
      <button className="round edit" aria-label={`Change cover and details for ${song.title}`} title="Cover and details" onClick={() => setEdit(true)}><Icon n="edit" /></button>
      <Fav id={song.id} />
      {edit && <EditSong song={song} close={() => setEdit(false)} />}
    </li>
  );
}

/** Your own cover, name and notes for a song. */
function EditSong({ song, close }: { song: Song; close: () => void }) {
  const e = useProgress().edits[song.id] ?? {}, pic = usePic(e.cover ?? ''), c = COVERS[song.id];
  const [found, setFound] = useState<Track[] | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const look = async () => { setErr(''); setBusy(true); try { setFound((await searchTracks(`${song.title} ${song.artist}`)).filter((t) => t.art)); } catch (x) { setErr((x as Error).message); } setBusy(false); };
  const plain = !pic && !e.art && !song.art;
  return (
    <Modal title="Cover and details" onClose={close}>
      <div className="edit-song"><div className="art big"><Cover song={song} /></div><div>
        {plain && c && <p className="small">{c.art}, by {c.by}. The Metropolitan Museum of Art, public domain.</p>}
        <div className="row"><label className="btn small">Use my photo<input type="file" accept="image/*" className="sr" onChange={async (x) => { const f = x.target.files?.[0]; x.target.value = ''; if (!f) return; setErr(''); try { editSong(song.id, { cover: await savePic(f) }); } catch (y) { setErr((y as Error).message); } }} /></label>
          <button className="btn ghost small" onClick={look} disabled={busy}>{busy ? 'Looking…' : 'Find the album cover'}</button>
          {(e.cover || e.art) && <button className="btn ghost small" onClick={() => editSong(song.id, { cover: '', art: '' })}>Original cover</button>}</div></div></div>
      {found && (found.length ? <div className="arts">{[...new Map(found.map((t) => [t.art, t])).values()].map((t) => <button key={t.art} onClick={() => { editSong(song.id, { art: t.art, cover: '' }); setFound(null); }} title={`${t.album}, ${t.artist}`}><img src={bigArt(t.art)} alt={`${t.album}, ${t.artist}`} /></button>)}</div> : <p>No covers found for that name.</p>)}
      <div className="two"><label className="field">Title<input value={e.title ?? song.title} onChange={(x) => editSong(song.id, { title: x.target.value })} /></label><label className="field">Artist<input value={e.artist ?? song.artist} onChange={(x) => editSong(song.id, { artist: x.target.value })} /></label></div>
      <label className="field">Note to self<textarea className="note" rows={3} value={e.note ?? song.tip ?? ''} onChange={(x) => editSong(song.id, { note: x.target.value })} placeholder="Shown under the song while you play" /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" onClick={close}>Done</button>
    </Modal>
  );
}

type Online = { state: 'idle' | 'busy' | 'done'; q: string; tunes: Tune[]; tracks: Track[]; error: string };
/** Works even when the song lookup is down: whatever was typed, sent straight to the tab sites. */
const asTyped = (q: string): Track => ({ id: 0, title: q, artist: '', album: '', year: '', art: '' });
const NONE: Online = { state: 'idle', q: '', tunes: [], tracks: [], error: '' };

export function Songs({ play, add }: { play: (s: Song) => void; add: (a?: AddStart) => void }) {
  const songs = useSongs();
  const [q, setQ] = useState('');
  const [level, setLevel] = useState(0);
  const [net, setNet] = useState<Online>(NONE);
  const [open, setOpen] = useState<Track | null>(null);
  const [busy, setBusy] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = useMemo(() => songs.filter((s) => (!level || s.level === level) && words.every((w) => `${s.title} ${s.artist} ${s.style}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')))), [songs, q, level]);
  useEffect(() => { if (q.trim() !== net.q) setNet(NONE); }, [q]);

  const online = async () => {
    const term = q.trim();
    if (!term) { box.current?.focus(); return; }
    setNet({ ...NONE, state: 'busy', q: term });
    const [a, b] = await Promise.allSettled([searchTunes(term), searchTracks(term)]);
    setNet({ state: 'done', q: term, tunes: a.status === 'fulfilled' ? a.value : [], tracks: b.status === 'fulfilled' ? b.value : [], error: a.status === 'rejected' && b.status === 'rejected' ? (a.reason as Error).message : '' });
  };
  const openTune = async (t: Tune) => {
    setBusy(t.id);
    try { const s = await fetchTune(t); await saveSong(s).catch(() => {}); play(s); } catch (e) { toast((e as Error).message); }
    setBusy(0);
  };

  return (
    <main className="page">
      <form className="finder" role="search" onSubmit={(e) => { e.preventDefault(); void online(); }}>
        <label className="searchbox"><Icon n="search" size={26} /><span className="sr">Search songs</span><input id="q" ref={box} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song, artist or style" autoComplete="off" /></label>
        <button className="btn big" disabled={net.state === 'busy'}>{net.state === 'busy' ? 'Searching…' : 'Search online'}</button>
        <button type="button" className="btn big dark" onClick={() => add()}><Icon n="plus" />Add a song</button>
      </form>
      <div className="chips" role="group" aria-label="Difficulty">{LEVELS.map((l, i) => <button key={i} aria-pressed={level === i} onClick={() => setLevel(i)}>{l || 'Any level'}</button>)}</div>

      {net.state === 'done' && <section className="online">
        {net.error && <p className="err">{net.error}</p>}
        {net.tunes.length > 0 && <div><h2>Plays right away</h2><ul className="plain">{net.tunes.map((t) => <li key={t.id}><button onClick={() => openTune(t)} disabled={!!busy}><b>{t.name}</b><span>{busy === t.id ? 'Writing the tab…' : `Traditional ${t.type}`}</span><Icon n="play" /></button></li>)}</ul><p className="small">Folk tunes from thesession.org</p></div>}
        <div><h2>Find the tab for</h2><ul className="plain">{[...net.tracks, ...(net.tracks.length ? [] : [asTyped(net.q)])].map((t) => <li key={t.id}><button onClick={() => setOpen(t)}>{t.art && <img src={t.art} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} width="44" height="44" loading="lazy" />}<b>{t.title}</b><span>{t.id ? `${t.artist}${t.year && `, ${t.year}`}` : 'Look on the tab sites'}</span><Icon n="plus" /></button></li>)}</ul></div>
      </section>}

      <ul className="songs">{list.map((s) => <Row key={s.id} song={s} play={play} />)}</ul>
      {!list.length && <div className="empty"><h2>{q ? `“${q}” isn’t in your songbook yet` : 'No songs at that level'}</h2><p>{q ? 'Search online for it, or drop in the song file and the app works out the chords.' : 'Try another level.'}</p></div>}
      {open && <FindTab t={open} close={() => setOpen(null)} add={(a) => { setOpen(null); add(a); }} />}
    </main>
  );
}

function FindTab({ t, close, add }: { t: Track; close: () => void; add: (a: AddStart) => void }) {
  const nomic = useNoMic();
  const meta = { title: t.title, artist: t.artist, art: t.art };
  return (
    <Modal title={t.title} onClose={close}>
      {t.artist && <div className="found">{t.art && <img src={bigArt(t.art)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}<p>{t.artist}{t.album && `, from ${t.album}`}</p></div>}
      <h3>1. Open a tab site</h3>
      <ul className="plain">{tabSites(t.title, t.artist).map((s) => <li key={s.name}><a href={s.url} target="_blank" rel="noreferrer"><b>{s.name}</b><span>{s.note}</span><Icon n="out" /></a></li>)}</ul>
      <h3>2. Bring it back here</h3>
      <div className="row"><button className="btn" onClick={() => add({ ...meta, tab: 'paste' })}>Paste the tab or chords</button><button className="btn ghost" onClick={() => add({ ...meta, tab: 'file' })}>Use a file</button>{!nomic && <button className="btn ghost" onClick={() => add({ ...meta, tab: 'record' })}>Record it</button>}</div>
      <h3>No tab anywhere?</h3>
      <p>If you have the song as a sound file, like an MP3, choose “Use a file”. The app listens to it and writes the chords.</p>
    </Modal>
  );
}

export function Favorites({ play, go }: { play: (s: Song) => void; go: (tab: string) => void }) {
  const p = useProgress(), songs = useSongs();
  const favs = p.favs.map((id) => songs.find((s) => s.id === id)).filter((s): s is Song => !!s);
  const shuffle = () => play(favs[Math.floor(Math.random() * favs.length)]);
  return (
    <main className="page">
      <div className="head"><h1>Favorites</h1>{favs.length > 1 && <button className="btn" onClick={shuffle}>Play a random one</button>}</div>
      {favs.length ? <div className="cards">{favs.map((s) => <SongCard key={s.id} song={s} play={play} />)}</div>
        : <div className="empty mid"><Figure id="patch" playing /><h2>No favorites yet</h2><p>Tap the heart on any song and it’s kept here.</p><button className="btn" onClick={() => go('songs')}>Browse songs</button></div>}
    </main>
  );
}
