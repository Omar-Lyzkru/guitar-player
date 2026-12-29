import { useEffect, useState } from 'react';
import { Modal, toast } from '../components/bits.tsx';
import { audio, click, setUiMuted } from '../lib/audio.ts';
import { exportBackup, importBackup } from '../lib/library.ts';
import { mic, micError, Mic } from '../lib/mic.ts';
import { getProgress, setProgress, setSettings, today, useProgress, type Progress } from '../lib/store.ts';

export function SettingsPanel({ close }: { close: () => void }) {
  const s = useProgress().settings;
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cal, setCal] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { Mic.devices().then(setMics).catch(() => {}); return () => mic.stop(); }, []);

  const calibrate = async () => {
    setErr('');
    try { await mic.start(s.micDevice); } catch (e) { setErr(micError(e)); return; }
    setMics(await Mic.devices());
    setCal('Listening for eight clicks…');
    const c = audio(), t0 = c.currentTime + 0.6, p0 = performance.now() + 600;
    const heard: number[] = [];
    let n = mic.frame.attacks;
    const off = mic.onFrame((f) => { if (f.attacks > n) { n = f.attacks; heard.push(f.attackAt); } });
    for (let i = 0; i < 8; i++) click(true, t0 + i * 0.6);
    setTimeout(() => {
      off(); mic.stop();
      const delays = Array.from({ length: 8 }, (_, i) => p0 + i * 600).flatMap((at) => { const h = heard.find((x) => x - at > 0 && x - at < 400); return h ? [h - at] : []; }).sort((a, b) => a - b);
      if (delays.length < 5) { setCal('Didn’t hear enough clicks. Turn the speakers up, or move the mic closer, and try again.'); return; }
      const ms = Math.round(delays[delays.length >> 1]);
      setSettings({ micLatency: ms });
      setCal(`Done. Sound takes ${ms} ms to get back in, and scoring now allows for it.`);
    }, 600 * 9 + 600);
  };
  const save = async () => {
    const url = URL.createObjectURL(await exportBackup(getProgress()));
    const a = Object.assign(document.createElement('a'), { href: url, download: `guitar-player-${today()}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const load = async (f: File) => { setErr(''); try { setProgress((await importBackup(f)) as Progress); toast('Backup loaded. Everything is back.'); close(); } catch (e) { setErr((e as Error).message); } };
  const Check = ({ k, label, note }: { k: 'leftHanded' | 'uiSound' | 'headphones'; label: string; note?: string }) => (
    <label className="check"><input type="checkbox" checked={s[k]} onChange={(e) => { setSettings({ [k]: e.target.checked }); if (k === 'uiSound') setUiMuted(!e.target.checked); }} /><span><b>{label}</b>{note && <span>{note}</span>}</span></label>
  );
  return (
    <Modal title="Settings" onClose={close}>
      <div className="settings">
        <label className="field">Microphone<select id="mic-device" value={s.micDevice} onChange={(e) => setSettings({ micDevice: e.target.value })}><option value="">Computer’s default</option>{mics.filter((m) => m.deviceId && m.deviceId !== 'default').map((m, i) => <option key={m.deviceId} value={m.deviceId}>{m.label || `Microphone ${i + 1}`}</option>)}</select></label>
        <div><div className="row end"><label className="field short">Mic delay (ms)<input id="mic-delay" type="number" min="0" max="500" value={s.micLatency} onChange={(e) => setSettings({ micLatency: Math.max(0, Math.min(500, +e.target.value || 0)) })} /></label><button className="btn" onClick={calibrate} disabled={cal.startsWith('Listening')}>Measure it</button></div>
          <p className="small" role="status">{cal || 'If good notes score as late or early, measure this. Use speakers, not headphones, while it runs.'}</p></div>
        <Check k="headphones" label="I use headphones" note="Keeps the app’s guitar playing while the mic listens" />
        <Check k="leftHanded" label="Left-handed neck" />
        <Check k="uiSound" label="Menu sounds" />
        <div><h3>Move to another computer</h3><p className="small">Songs and progress live in this browser. Save a backup here, then load it on the other machine.</p>
          <div className="row"><button className="btn" onClick={save}>Save a backup</button><label className="btn ghost">Load a backup<input type="file" accept=".json" className="sr" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} /></label></div></div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </Modal>
  );
}
