/** The moving strings. Notes slide in and you play them as they reach the line. Every part of it can be restyled. */
import { useEffect, useRef, type MutableRefObject } from 'react';
import { calm } from '../lib/apply.ts';
import type { Judge } from '../lib/judge.ts';
import { contrast, mix, readable, rgb, type Look } from '../lib/look.ts';
import { noteName } from '../lib/music.ts';
import type { Player } from '../lib/player.ts';

type Spark = { x: number; y: number; at: number; color: string; good: boolean; seed: number };
/** The parts of the player this needs, so the Customize screen can show a pretend song. */
export type Feed = Pick<Player, 'groups' | 'bars' | 'time' | 'tuning' | 'loop' | 'playing' | 'waiting' | 'cursor' | 'holding' | 'speed' | 'beatSeconds'>;

const rgba = (h: string, a: number) => `rgba(${rgb(h).join(',')},${a})`;
/** Draws the outline of one note, centred on x, y. */
export function noteShape(g: CanvasRenderingContext2D, shape: string, x: number, y: number, w: number, h: number) {
  const a = w / 2, b = h / 2;
  g.beginPath();
  if (shape === 'pill') g.roundRect(x - a, y - b, w, h, b);
  else if (shape === 'round') { const r = Math.max(b * 1.06, w * 0.46); g.ellipse(x, y, r, b * 1.06, 0, 0, 7); }
  else if (shape === 'pick') { const p = a * 1.12; g.moveTo(x - p * 0.55, y - b * 1.02); g.quadraticCurveTo(x, y - b * 1.24, x + p * 0.55, y - b * 1.02); g.quadraticCurveTo(x + p * 1.16, y - b * 0.86, x + p * 0.86, y - b * 0.06); g.quadraticCurveTo(x + p * 0.44, y + b * 0.98, x, y + b * 1.2); g.quadraticCurveTo(x - p * 0.44, y + b * 0.98, x - p * 0.86, y - b * 0.06); g.quadraticCurveTo(x - p * 1.16, y - b * 0.86, x - p * 0.55, y - b * 1.02); }
  else if (shape === 'gem') { const c = b * 0.62; g.moveTo(x - a + c, y - b); g.lineTo(x + a - c, y - b); g.lineTo(x + a + c * 0.3, y); g.lineTo(x + a - c, y + b); g.lineTo(x - a + c, y + b); g.lineTo(x - a - c * 0.3, y); }
  else g.roundRect(x - a, y - b, w, h, Math.min(10, b * 0.5));
  g.closePath();
}

const TRICKS = { h: 'hammer', p: 'pull', s: 'slide', v: 'wobble', m: 'mute', b: 'bend' };

export function Highway({ player, judge, mic, look }: { player: Feed; judge: MutableRefObject<Judge | null>; mic: boolean; look: Look }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ mic, look, player });
  live.current = { mic, look, player };
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!;
    let raf = 0, w = 0, h = 0;
    const fit = new ResizeObserver(() => {
      const d = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * d; cv.height = h * d;
      g.setTransform(d, 0, 0, d, 0, 0);
    });
    fit.observe(cv);
    const shake = Array(9).fill(0), sparks: Spark[] = [], seen = new Set<number>();
    let lastTime = 0, base = 190, forGroups: unknown = null, still = calm();

    // Space notes so the fastest passage still has room for its numbers.
    const spacing = (p: Feed) => {
      const gaps = p.groups.slice(1).map((x, i) => x.t - p.groups[i].t).filter((x) => x > 0.03).sort((a, b) => a - b);
      base = Math.max(130, Math.min(420, 44 / (gaps[Math.floor(gaps.length * 0.08)] ?? 0.5)));
      forGroups = p.groups; still = calm();
    };
    /** A finished note picture for each color, shape and size, so the glossy shading is only painted once. */
    const made = new Map<string, HTMLCanvasElement>();
    const stamp = (shape: string, color: string, bw: number, bh: number) => {
      const key = `${shape}${color}${Math.round(bw)}x${Math.round(bh)}`;
      let c = made.get(key);
      if (c) return c;
      if (made.size > 240) made.clear();
      const pad = 16, k = 2; c = document.createElement('canvas'); c.width = (bw * 1.3 + pad * 2) * k; c.height = (bh * 1.3 + pad * 2) * k;
      const q = c.getContext('2d')!, x = c.width / k / 2, y = c.height / k / 2; q.scale(k, k);
      q.save(); q.shadowColor = 'rgba(0,0,0,.55)'; q.shadowBlur = 7; q.shadowOffsetY = 5 * k; noteShape(q, shape, x, y, bw, bh); q.fillStyle = color; q.fill(); q.restore();
      const f = q.createLinearGradient(0, y - bh * 0.6, 0, y + bh * 0.6); f.addColorStop(0, mix(color, '#ffffff', 0.42)); f.addColorStop(0.42, color); f.addColorStop(1, mix(color, '#000000', 0.34)); q.fillStyle = f; noteShape(q, shape, x, y, bw, bh); q.fill();
      q.save(); noteShape(q, shape, x, y, bw, bh); q.clip();
      if (shape === 'gem') { q.fillStyle = 'rgba(255,255,255,.3)'; q.beginPath(); q.moveTo(x - bw, y - bh); q.lineTo(x + bw * 0.1, y - bh); q.lineTo(x - bw * 0.22, y); q.lineTo(x - bw, y); q.fill(); q.fillStyle = 'rgba(0,0,0,.16)'; q.beginPath(); q.moveTo(x + bw, y); q.lineTo(x + bw * 0.2, y); q.lineTo(x, y + bh); q.lineTo(x + bw, y + bh); q.fill(); }
      else { const s = q.createLinearGradient(0, y - bh * 0.6, 0, y); s.addColorStop(0, 'rgba(255,255,255,.55)'); s.addColorStop(1, 'rgba(255,255,255,.06)'); q.fillStyle = s; q.beginPath(); q.ellipse(x, y - bh * 0.42, bw * 0.62, bh * 0.36, 0, 0, 7); q.fill(); }
      q.restore();
      q.strokeStyle = mix(color, '#ffffff', 0.55); q.lineWidth = 1.4; noteShape(q, shape, x, y, bw - 1.4, bh - 1.4); q.stroke();
      made.set(key, c); return c;
    };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!w) return;
      const { player: p, look: l, mic: hears } = live.current, o = l.notes, colors = [o.s1, o.s2, o.s3, o.s4, o.s5, o.s6];
      if (forGroups !== p.groups) spacing(p);
      const n = p.tuning.length, t = p.time, pps = base * (o.speed / 100), dir = o.reverse ? -1 : 1, font = `"${l.theme.body}", "Archivo Variable", sans-serif`, pale = readable('#eef7ec', l.stage.color);
      if (t < lastTime - 0.2) seen.clear();
      lastTime = t;
      const top = Math.max(o.chords ? 92 : 46, h * (o.chords ? 0.21 : 0.12)), bottom = h - Math.max(26, h * 0.09), gap = (bottom - top) / (n - 1);
      const hitX = o.reverse ? w - Math.max(74, (w * o.line) / 100) : Math.max(74, (w * o.line) / 100);
      const X = (time: number) => hitX + (time - t) * pps * dir;
      const Y = (s: number) => top + (o.flip ? n - s : s - 1) * gap;
      const bh = Math.min(38, gap * 0.8) * (o.size / 100), gone = (x: number) => (o.reverse ? x < -60 : x > w + 60);
      const reach = (o.reverse ? hitX : w - hitX) / pps;
      g.clearRect(0, 0, w, h);

      const span = (a: number, b: number): [number, number] => [Math.min(a, b), Math.abs(b - a)];
      if (p.loop && p.bars[p.loop[1]]) {
        const a = X(p.bars[p.loop[0]].start), b = X(p.bars[p.loop[1]].end);
        g.fillStyle = rgba(l.theme.sun, 0.11); g.fillRect(...span(a, b).flatMap((v, i) => (i ? [v, h] : [v, 0])) as [number, number, number, number]);
        g.fillStyle = l.theme.sun; g.fillRect(a - 2, 0, 3, h); g.fillRect(b - 1, 0, 3, h);
      }
      for (let i = 0; i < p.bars.length; i++) {
        const b = p.bars[i];
        if (b.start - t > reach + 1) break;
        if (b.end < t - 3) continue;
        const x = X(b.start) - 14 * dir;
        g.fillStyle = rgba(pale, 0.3); g.fillRect(x, top, 2, bottom - top);
        g.font = `650 13px ${font}`; g.textAlign = 'center'; g.fillStyle = rgba(pale, 0.62); g.fillText(String(i + 1), x + 1, bottom + 20);
      }
      // Strings: wound ones get a twist, all of them ring when you hit them.
      for (let s = 1; s <= n; s++) {
        const y = Y(s), amp = (shake[s] *= still ? 0 : 0.93), color = colors[(s - 1) % 6], thick = 1.3 + s * 0.45;
        const path = (dy: number) => { g.beginPath(); g.moveTo(0, y + dy); if (amp > 0.2) for (let x = 0; x <= w; x += 12) g.lineTo(x, y + dy + Math.sin((x / w) * Math.PI * 3) * amp * Math.sin(now * 0.09 + s)); else g.lineTo(w, y + dy); };
        g.lineWidth = thick + 1.6; g.strokeStyle = 'rgba(0,0,0,.45)'; path(1.6); g.stroke();
        g.globalAlpha = 0.55 + Math.min(0.45, amp * 0.1); g.strokeStyle = color; g.lineWidth = thick; path(0); g.stroke();
        g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = Math.max(0.6, thick * 0.26); if (s > 3) g.setLineDash([2, 1.6]); path(-thick * 0.22); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
      // The line where you play.
      const y0 = top - gap * 0.55, y1 = bottom + gap * 0.55, pulse = still || !p.playing ? 0 : Math.max(0, 1 - (((t / p.beatSeconds) % 1) + 1) % 1 * 2.4);
      const f = g.createLinearGradient(hitX - 34, 0, hitX + 34, 0); f.addColorStop(0, rgba(l.theme.sun, 0)); f.addColorStop(0.5, rgba(l.theme.sun, 0.24 + pulse * 0.26)); f.addColorStop(1, rgba(l.theme.sun, 0));
      g.fillStyle = f; g.fillRect(hitX - 34, y0, 68, y1 - y0); g.fillStyle = pale; g.fillRect(hitX - 1.5, y0, 3, y1 - y0);
      for (let s = 1; s <= n; s++) { g.strokeStyle = rgba(colors[(s - 1) % 6], 0.9); g.lineWidth = 2.4; g.fillStyle = rgba(l.stage.color, 0.72); g.beginPath(); g.arc(hitX, Y(s), Math.max(8, bh * 0.36), 0, 7); g.fill(); g.stroke(); }

      const verdict = judge.current?.verdict, chordTags: [string, number][] = [];
      const from = p.groups.findIndex((x) => x.t + x.dur > t - (o.reverse ? w - hitX : hitX) / pps - 0.4);
      if (from >= 0) for (let i = from; i < p.groups.length; i++) {
        const G = p.groups[i], x = X(G.t);
        if (gone(x) && G.t > t) break;
        const v = verdict?.[i] ?? null, passed = t >= G.t - 0.01, done = v === 'hit' || (!hears && !p.waiting && passed);
        if ((v === 'hit' || (done && p.playing && t - G.t < 0.15)) && !seen.has(i)) {
          seen.add(i);
          for (const q of G.notes) { shake[q.string] = 6; sparks.push({ x: hitX, y: Y(q.string), at: now, color: colors[(q.string - 1) % 6], good: v === 'hit', seed: i * 7 + q.string }); }
        }
        const here = p.waiting && p.cursor === i && p.holding;
        for (const q of G.notes) {
          const y = Y(q.string), color = v === 'miss' ? '#7d8b91' : colors[(q.string - 1) % 6];
          const text = o.label === 'none' ? '' : o.label === 'finger' ? (q.fret ? String(q.finger || '') : '0') : o.label === 'name' ? noteName(q.midi) : String(q.fret);
          const cw = Math.max(bh, (16 + text.length * 11) * (o.size / 100)), alpha = v === 'miss' ? 0.3 : v === 'hit' || (done && t > G.t + 0.1) ? 0.35 : 1, tail = G.dur * pps - 10;
          if (o.tail && tail > cw * 0.9) { const [a, b] = span(x, x + tail * dir), gr = g.createLinearGradient(x, 0, x + tail * dir, 0); gr.addColorStop(0, rgba(color, 0.62)); gr.addColorStop(1, rgba(color, 0.1)); g.globalAlpha = alpha; g.fillStyle = gr; g.beginPath(); g.roundRect(a, y - bh * 0.17, b, bh * 0.34, bh * 0.17); g.fill(); }
          g.globalAlpha = alpha;
          if (here) { g.strokeStyle = '#fff'; g.lineWidth = 3; const r = 6 + (still ? 0 : Math.sin(now * 0.008) * 2.5); noteShape(g, o.shape === 'bare' ? 'round' : o.shape, x, y, cw + r * 2, bh + r * 2); g.stroke(); }
          if (o.shape !== 'bare') { const c = stamp(o.shape, color, cw, bh); g.drawImage(c, x - c.width / 4, y - c.height / 4, c.width / 2, c.height / 2); }
          g.font = `800 ${Math.round(bh * (o.shape === 'bare' ? 0.94 : text.length > 1 && o.shape !== 'tile' ? 0.54 : 0.64))}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          if (o.shape === 'bare') { g.lineWidth = 7; g.strokeStyle = l.stage.color; g.lineJoin = 'round'; g.strokeText(text, x, y + 1); g.fillStyle = color; } else g.fillStyle = contrast(color, '#0b1214') >= 4 ? '#0b1214' : '#ffffff';
          g.fillText(text, x, y + (o.shape === 'pick' ? -bh * 0.06 : 1)); g.textBaseline = 'alphabetic';
          if (q.trick) {
            const tag = q.trick === 'b' ? (q.bend === 1 ? 'bend ½' : q.bend === 2 ? 'bend' : `bend ${(q.bend ?? 2) / 2}`) : TRICKS[q.trick]; g.font = `750 13px ${font}`;
            const tw = g.measureText(tag).width + 10, ty = y - bh / 2 - 15;
            g.fillStyle = rgba(l.stage.color, 0.86); g.beginPath(); g.roundRect(x - tw / 2, ty, tw, 17, 5); g.fill(); g.fillStyle = pale; g.fillText(tag, x, ty + 13);
          }
          g.globalAlpha = 1;
        }
        if (G.chord && o.chords) chordTags.push([G.chord, x]);
      }
      for (const [name, x] of chordTags) {
        g.font = `800 17px ${font}`; g.textAlign = 'left';
        const tw = g.measureText(name).width + 20, a = o.reverse ? x + 14 - tw : x - 14;
        // Fade out before sliding under the live score in the corner.
        const edge = o.hud ? (o.reverse ? 250 - a : a + tw - (w - 250)) : 0; g.globalAlpha = hears || p.waiting ? Math.max(0, Math.min(1, 1 - edge / 60)) : 1;
        g.fillStyle = l.theme.sun; g.beginPath(); g.roundRect(a, top - gap * 0.5 - 34, tw, 27, 7); g.fill();
        g.fillStyle = readable('#12231f', l.theme.sun); g.fillText(name, a + 10, top - gap * 0.5 - 14.5); g.globalAlpha = 1;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i], life = o.burst === 'sparks' || o.burst === 'fire' ? 560 : 440, a = (now - s.at) / life;
        if (a >= 1 || still || o.burst === 'none') { sparks.splice(i, 1); continue; }
        const big = s.good ? 1 : 0.6;
        if (o.burst === 'rings') { g.globalAlpha = 1 - a; g.strokeStyle = s.good ? '#fff' : s.color; g.lineWidth = s.good ? 5 * (1 - a) : 2; g.beginPath(); g.arc(s.x, s.y, 14 + a * 48 * big, 0, 7); g.stroke(); }
        else if (o.burst === 'notes') { g.globalAlpha = 1 - a; g.fillStyle = s.color; g.font = `700 ${22 + 10 * big}px serif`; g.textAlign = 'center'; g.fillText(s.seed % 2 ? '♪' : '♫', s.x + Math.sin(s.seed + a * 5) * 20, s.y - a * 90 * big); }
        else { const m = Math.round(12 * big); g.globalCompositeOperation = 'lighter'; for (let k = 0; k < m; k++) { const r = Math.abs(Math.sin((s.seed + k) * 12.9898) * 43758.5453) % 1, an = o.burst === 'fire' ? -Math.PI / 2 + (r - 0.5) * 1.1 : (k / m) * 6.283 + r, d = (26 + r * 64) * big * (1 - (1 - a) ** 2), px = s.x + Math.cos(an) * d, py = s.y + Math.sin(an) * d + (o.burst === 'sparks' ? a * a * 46 : 0), z = (o.burst === 'fire' ? 11 : 4.5) * (1 - a) * (0.5 + r); g.globalAlpha = (1 - a) * (o.burst === 'fire' ? 0.55 : 1); g.fillStyle = o.burst === 'fire' ? (r > 0.6 ? '#ffe28a' : r > 0.25 ? '#ff9a2e' : '#ff4a1a') : r > 0.6 ? '#fff' : s.color; g.beginPath(); g.arc(px, py, Math.max(0.3, z), 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; }
        g.globalAlpha = 1;
      }
      // String names, on top of everything that slides under them.
      const nx = o.reverse ? w : 0, fade = g.createLinearGradient(nx, 0, nx + 66 * dir, 0); fade.addColorStop(0, l.stage.color); fade.addColorStop(0.55, rgba(l.stage.color, 0.85)); fade.addColorStop(1, rgba(l.stage.color, 0));
      g.fillStyle = fade; g.fillRect(o.reverse ? w - 66 : 0, y0, 66, y1 - y0);
      g.font = `800 17px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      p.tuning.forEach((m, i) => { g.fillStyle = colors[i % 6]; g.fillText(i === 0 ? noteName(m).toLowerCase() : noteName(m), nx + 24 * dir, Y(i + 1)); });
      g.textBaseline = 'alphabetic';
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); fit.disconnect(); };
  }, [judge]);
  const tilt = look.notes.tilt;
  return <canvas ref={ref} className="highway" style={tilt ? { transform: `perspective(900px) rotateX(${tilt * 0.55}deg) rotateY(${(look.notes.reverse ? 1 : -1) * tilt * 0.62}deg) scale(${1 + tilt / 260})`, transformOrigin: `${look.notes.reverse ? 100 - look.notes.line : look.notes.line}% 50%` } : undefined} aria-label="Moving tab: notes slide towards the play line" />;
}

/** Venue picture, haze and moving lights behind the notes. */
export function Venue({ look, scene, beat, on }: { look: Look; scene: string; beat: number; on: boolean }) {
  const s = look.stage;
  return (
    <div className={`venue${s.sway && on ? ' sway' : ''}`} aria-hidden="true" style={{ '--beat': `${beat}s`, '--power': s.lights / 100 } as React.CSSProperties}>
      {scene && <div className="venue-pic" style={{ backgroundImage: `url("${scene}")`, filter: s.blur ? `blur(${s.blur}px)` : undefined, inset: `${-s.blur * 2}px` }} />}
      {scene && <div className="venue-dim" style={{ opacity: s.dim / 100 }} />}
      {s.lights > 0 && <div className="beams"><i /><i /><i /><i /></div>}
      {s.haze > 0 && <div className="haze" style={{ opacity: s.haze / 100 }} />}
    </div>
  );
}
