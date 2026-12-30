import { useEffect, useState } from 'react';
import { mic, micError } from '../lib/mic.ts';
import { getProgress } from '../lib/store.ts';

/** Mic on/off for a tool, turned off when you leave. */
export function useMic(auto = false) {
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const start = async () => { setErr(''); try { await mic.start(getProgress().settings.micDevice); setOn(true); return true; } catch (e) { setErr(micError(e)); return false; } };
  useEffect(() => { if (auto) void start(); return () => mic.stop(); }, []);
  return { on, err, start, stop: () => { mic.stop(); setOn(false); } };
}
