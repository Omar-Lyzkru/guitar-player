import { useEffect, useRef, useState } from 'react';
import { Icon, Modal, toast } from '../components/bits.tsx';
import { audio } from '../lib/audio.ts';
import { bump } from '../lib/game.ts';
import { detectText, midiParts, newId, songFromMidi, songFromText, type MidiPart } from '../lib/importers.ts';
import { saveSong } from '../lib/library.ts';
import { micError } from '../lib/mic.ts';
import { useNoMic } from '../lib/nomic.ts';
import { readScore } from '../lib/player.ts';
import type { Song } from '../lib/songs.ts';
import { getProgress } from '../lib/store.ts';
import { tagsOf } from '../lib/tags.ts';

export type AddTab = 'file' | 'paste' | 'record';
export type AddStart = { tab?: AddTab; title?: string; artist?: string; art?: string; file?: File };
const TAB_FILES = /\.(gp|gpx|gp3|gp4|gp5|gtp|xml|mxl|musicxml|capx|cap)$/i, MIDI = /\.(mid|midi)$/i, SOUND = /\.(mp3|wav|ogg|oga|flac|m4a|aac|webm|opus|mp4|wma|aif|aiff)$/i;
const nameOf = (f: File) => f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();

export function AddSong({ start, close, play, onFigures }: { start: AddStart; close: () => void; play: (s: Song) => void; onFigures: (ids: string[]) => void }) {
  const [tab, setTab] = useState<AddTab>(start.tab ?? 'file');
  const [title, setTitle] = useState(start.title ?? '');
  const [artist, setArtist] = useState(start.artist ?? '');
  const [text, setText] = useState('');
  const [bpm, setBpm] = useState(90);
  const [err, setErr] = useState('');
  const [midi, setMidi] = useState<{ data: ArrayBuffer; parts: MidiPart[] } | null>(null);
  const [part, setPart] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null);
  const [rec, setRec] = useState<{ stop: () => void; from: number } | null>(null);
  const [secs, setSecs] = useState(0);
  const [work, setWork] = useState<{ label: string; progress: number } | null>(null);
  const [over, setOver] = useState(false);
  const alive = useRef(true);
  useEffect(() => { if (start.file) void take(start.file); return () => { alive.current = false; }; }, []);
  useEffect(() => { if (!rec) return; const t = setInterval(() => setSecs(Math.floor((Date.now() - rec.from) / 1000)), 250); return () => clearInterval(t); }, [rec]);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);
  const recRef = useRef(rec); recRef.current = rec;
  useEffect(() => () => recRef.current?.stop(), []);

  const nomic = useNoMic();
  const save = async (s: Song, ownTitle: unknown = false) => {
    const full = { ...s, title: (!ownTitle && title.trim()) || s.title, artist: artist.trim() || s.artist, ...(start.art ? { art: start.art } : {}) };
    await saveSong(full).catch(() => toast('This browser couldn’t save the song. It works until you close the tab.'));
    const got = bump({ imports: 1 });
    close();
    play(full);
    if (got.figures.length) onFigures(got.figures);
  };
  // One thing at a time, so a double click doesn't add a song twice.
  const busy = useRef(false);
  const attempt = async (f: () => Promise<void> | void) => { if (busy.current) return; busy.current = true; setErr(''); try { await f(); } catch (e) { if (alive.current) { setErr((e as Error).message); setWork(null); } } finally { busy.current = false; } };

  const take = (f: File) => attempt(async () => {
    if (SOUND.test(f.name) || f.type.startsWith('audio/')) {
      setTab('file'); setWork({ label: 'Reading the song', progress: 0 });
      const t = await tagsOf(f), own = title.trim() || t.title || 'My song', by = artist.trim() || t.artist;
      setTitle(own); setArtist(by);
      const { songFromAudio } = await import('../lib/transcribe.ts');
      const s = await songFromAudio(f, own, 'chords', (w) => { if (alive.current) setWork(w); });
      if (alive.current) await save({ ...s, title: own, artist: by || 'From a file' }, true);
      return;
    }
    const name = title.trim() || nameOf(f);
    if (!title) setTitle(name);
    if (MIDI.test(f.name)) {
      const data = await f.arrayBuffer();
      let parts: MidiPart[] = [];
      try { parts = midiParts(data); } catch { throw new Error('That MIDI file couldn’t be read.'); }
      if (!parts.length) throw new Error('That MIDI file has no melody parts in it.');
      setMidi({ data, parts }); setPart(parts[0].index);
    } else if (TAB_FILES.test(f.name)) {
      const file = await f.arrayBuffer(), score = await readScore(file);
      if (!title && score.title) setTitle(score.title);
      await save({ id: newId(), title: score.title || name, artist: score.artist || 'Tab file', kind: 'song', source: 'file', style: 'Imported', level: 3, bpm: Math.round(score.tempo), file, addedAt: Date.now() }, !title && score.title);
    }
    else if (/\.(txt|tab|abc|crd|pro|chopro)$/i.test(f.name)) { setText(await f.text()); setTab('paste'); }
    else throw new Error('That kind of file isn’t supported. Songs (MP3, WAV, M4A) and tabs (Guitar Pro, MusicXML, MIDI, text) work.');
  });

  const record = () => attempt(async () => {
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: getProgress().settings.micDevice ? { ideal: getProgress().settings.micDevice } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { throw new Error(micError(e)); }
    audio();
    const r = new MediaRecorder(stream), chunks: Blob[] = [];
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); if (!alive.current) return; const blob = new Blob(chunks, { type: r.mimeType }); setClip({ blob, url: URL.createObjectURL(blob) }); setRec(null); };
    r.start();
    setSecs(0); setClip(null);
    setRec({ stop: () => { if (r.state !== 'inactive') r.stop(); }, from: Date.now() });
  });

  const listen = (mode: 'notes' | 'chords') => attempt(async () => {
    setWork({ label: 'Reading the recording', progress: 0 });
    const { songFromAudio } = await import('../lib/transcribe.ts');
    const s = await songFromAudio(clip!.blob, title.trim() || 'My recording', mode, (w) => { if (alive.current) setWork(w); });
    if (alive.current) await save(s);
  });

  const kind = text.trim() ? detectText(text) : null;
  return (
    <Modal title="Add a song" onClose={close} wide>
      <div className="seg wide" role="group" aria-label="How">
        {([['file', 'From a file'], ['paste', 'Paste a tab'], ['record', 'Record it']] as const).filter(([k]) => k !== 'record' || !nomic || tab === 'record').map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setErr(''); }} disabled={!!work || !!rec}>{l}</button>)}
      </div>
      <div className="two"><label className="field">Title<input id="add-title" value={title} onChange={(e) => setTitle(e.target.value)} /></label><label className="field">Artist<input id="add-artist" value={artist} onChange={(e) => setArtist(e.target.value)} /></label></div>

      {tab === 'file' && (work ? <div className="work" role="status"><p>{work.label}</p><div className="bar"><i style={{ width: `${work.progress * 100}%` }} /></div><p className="small">This runs on your own computer. The song is never uploaded.</p></div> : <>
        <label className={`drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void take(f); }}>
          <input type="file" className="sr" onChange={(e) => { const f = e.target.files?.[0]; if (f) void take(f); e.target.value = ''; }} />
          <b>Drop a song here, or click to choose</b><span>An MP3, WAV, M4A or other sound file. The app works out the chords.</span><span>Got the tab already? Guitar Pro, MusicXML, MIDI and text tab work too.</span>
        </label>
        <p className="small">Songs you add stay on your computer. They’re never uploaded.</p>
        {midi && <div className="row end"><label className="field">Which part should become your guitar?<select id="midi-part" value={part} onChange={(e) => setPart(+e.target.value)}>{midi.parts.map((x) => <option key={x.index} value={x.index}>{x.name || `Part ${x.index + 1}`} ({x.notes} notes)</option>)}</select></label><button className="btn" onClick={() => attempt(() => save(songFromMidi(midi.data, part, title || 'MIDI song')))}>Make the tab</button></div>}
      </>)}

      {tab === 'paste' && <>
        <label className="field">Six-line tab, or lyrics with chords above them<textarea id="add-text" rows={11} spellCheck={false} value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} placeholder={'e|-----------0-----|\nB|---------1---1---|\nG|-------0-------0-|\nD|-----2-----------|\nA|---3-------------|\nE|-----------------|'} /></label>
        <div className="row end"><label className="field short">Beats a minute<input id="add-bpm" type="number" min="40" max="240" value={bpm} onChange={(e) => setBpm(+e.target.value)} /></label>
          <button className="btn" disabled={!text.trim()} onClick={() => attempt(() => save(songFromText(text, title.trim() || 'Pasted song', artist.trim(), Math.max(40, Math.min(240, bpm || 90)))))}>Make it playable</button>
          <span className="small">{kind === 'tab' ? 'Looks like tab. Written tab has no exact rhythm, so timing is a best guess from the spacing.' : kind === 'chords' ? 'Looks like chords. You’ll strum one chord per bar.' : kind === 'abc' ? 'Looks like ABC notation.' : ''}</span></div>
      </>}

      {tab === 'record' && (work
        ? <div className="work" role="status"><p>{work.label}</p><div className="bar"><i style={{ width: `${work.progress * 100}%` }} /></div><p className="small">This runs on your own computer, using its graphics chip if it can.</p></div>
        : <>
          {!clip && <div className="recorder"><button className={`rec${rec ? ' on' : ''}`} onClick={() => (rec ? rec.stop() : record())}><Icon n={rec ? 'pause' : 'mic'} size={36} /></button><p>{rec ? `Recording, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}. Press to stop.` : 'Record yourself, or hold your phone up to the mic while a song plays.'}</p></div>}
          {clip && <><audio controls src={clip.url} /><div className="choose">
            <button onClick={() => listen('chords')}><b>Find the chords</b><span>Best for full songs with a band and singing</span></button>
            <button onClick={() => listen('notes')}><b>Write every note as tab</b><span>Best for one guitar on its own. Expect to fix a few notes by ear.</span></button></div>
            <button className="link" onClick={() => setClip(null)}>Use a different recording</button></>}
        </>)}
      {err && <p className="err" role="alert">{err}</p>}
    </Modal>
  );
}
