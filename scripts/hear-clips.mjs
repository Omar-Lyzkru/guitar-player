/**
 * Plays saved "that was right" sounds back through the app's own ears, and prints what it heard.
 *   node scripts/hear-clips.mjs guitar-player-sounds-2026-01-31.json [folder for .wav files]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Judge } from '../src/lib/judge.ts';
import { frameOf } from '../src/lib/mic.ts';
import { noteName } from '../src/lib/music.ts';
import { Ear } from '../src/lib/pitch.ts';

const [file, out] = process.argv.slice(2);
const d = file ? JSON.parse(readFileSync(file, 'utf8')) : null;
if (d?.kind !== 'clips') { console.error('Give it a sounds file saved from Customize, Mic and backup.'); process.exit(1); }
if (out) mkdirSync(out, { recursive: true });
const name = (m) => noteName(m) + (Math.floor(m / 12) - 1);

d.clips.forEach((c, n) => {
  const b = Buffer.from(c.data, 'base64'), x = Float32Array.from({ length: b.length / 2 }, (_, i) => b.readInt16LE(i * 2) / 32768);
  const want = c.want.map((w) => `${name(w.midi)} (string ${w.string}, fret ${w.fret})`).join(' ');
  const ear = new Ear(), all = new Float32Array(8192 + x.length), step = Math.round(c.rate / 60), picks = [];
  all.set(x, 8192);
  // Judge the note again, all by itself.
  const j = new Judge([{ i: 0, t: c.due, dur: 0.5, tick: 0, bar: 0, notes: c.want.map((w) => ({ ...w, finger: 0 })) }]);
  let seen = 0;
  for (let end = 8192 + step; end <= all.length; end += step) {
    const now = ((end - 8192) / c.rate) * 1000, f = frameOf(ear, all.subarray(end - 8192, end), c.rate, now, 0.006);
    j.feed(now / 1000, 1, f);
    if (f.attacks > seen) { seen = f.attacks; picks.push({ at: f.attackAt, votes: {} }); }
    const p = picks.at(-1), age = p ? now - p.at : 0;
    if (p && age > 60 && age < 320) { const v = f.pitch?.clarity > 0.9 ? name(Math.round(f.pitch.midi)) : f.fresh[0] ? `${name(f.fresh[0].midi)}?` : ''; if (v) p.votes[v] = (p.votes[v] ?? 0) + 1; }
  }
  console.log(`\n${n + 1}. ${c.song}, wanted ${want} at ${c.due.toFixed(2)} s\n   the app said: ${c.said || 'missed'}\n   judged again: ${j.verdict[0] ?? 'nothing'}${j.slips[0] ? ` (${j.slips[0].kind})` : ''}, loudest ${Math.max(...x.map(Math.abs)).toFixed(3)}`);
  for (const p of picks) console.log(`   ${(p.at / 1000).toFixed(2)} s: ${Object.entries(p.votes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} x${v}`).join(', ') || 'no clear pitch'}`);
  if (out) {
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(c.rate, 24); h.writeUInt32LE(c.rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40);
    writeFileSync(`${out}/${n + 1}.wav`, Buffer.concat([h, b]));
  }
});
