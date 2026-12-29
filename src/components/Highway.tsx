/** The moving strings. Notes slide in from the right; play them as they reach the line. */
import { useEffect, useRef, type MutableRefObject } from 'react';
import type { Player } from '../lib/player.ts';
import type { Judge } from '../lib/judge.ts';
import { noteName, STRING_COLORS } from '../lib/music.ts';

type Spark = { x: number; y: number; at: number; color: string; good: boolean };

export function Highway({ player, judge, mic }: { player: Player; judge: MutableRefObject<Judge | null>; mic: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const micRef = useRef(mic);
  micRef.current = mic;
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!;
    let raf = 0, w = 0, h = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fit = new ResizeObserver(() => {
      const d = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * d; cv.height = h * d;
      g.setTransform(d, 0, 0, d, 0, 0);
    });
    fit.observe(cv);
    const shake = Array(8).fill(0);
    const sparks: Spark[] = [];
    const seen = new Set<number>();
    let lastTime = 0;

    // Space notes so the fastest passage still has room for its numbers.
    let pps = 190, forGroups: unknown = null;
    const spacing = () => {
      const gaps = player.groups.slice(1).map((x, i) => x.t - player.groups[i].t).filter((x) => x > 0.03).sort((a, b) => a - b);
      const tight = gaps[Math.floor(gaps.length * 0.08)] ?? 0.5;
      pps = Math.max(130, Math.min(420, 44 / tight));
      forGroups = player.groups;
    };
    const chip = (x: number, y: number, cw: number, ch: number, r: number) => { g.beginPath(); g.roundRect(x, y, cw, ch, r); };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!w) return;
      if (forGroups !== player.groups) spacing();
      const n = player.tuning.length, t = player.time;
      if (t < lastTime - 0.2) seen.clear();
      lastTime = t;
      const top = Math.max(84, h * 0.2), bottom = h - Math.max(26, h * 0.09);
      const gap = (bottom - top) / (n - 1);
      const hitX = Math.max(70, w * 0.2);
      const X = (time: number) => hitX + (time - t) * pps;
      const Y = (s: number) => top + (s - 1) * gap;
      const bh = Math.min(38, gap * 0.8);
      g.clearRect(0, 0, w, h);

      if (player.loop) {
        const a = X(player.bars[player.loop[0]].start), b = X(player.bars[player.loop[1]].end);
        g.fillStyle = 'rgba(255,185,48,.10)'; g.fillRect(a, 0, b - a, h);
        g.fillStyle = '#ffb930'; g.fillRect(a - 2, 0, 3, h); g.fillRect(b - 1, 0, 3, h);
      }
      for (let i = 0; i < player.bars.length; i++) {
        const b = player.bars[i], x = X(b.start);
        if (x > w) break;
        if (X(b.end) < 0) continue;
        g.fillStyle = 'rgba(238,247,236,.30)'; g.fillRect(x - 14, top, 2, bottom - top);
        g.font = '600 13px "Archivo Variable", sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(238,247,236,.55)';
        g.fillText(String(i + 1), x - 14, bottom + 20);
      }
      for (let s = 1; s <= n; s++) {
        const y = Y(s), amp = (shake[s] *= calm ? 0 : 0.93), color = STRING_COLORS[(s - 1) % 6];
        g.strokeStyle = color; g.globalAlpha = 0.38 + Math.min(0.6, amp * 0.12); g.lineWidth = 1.2 + s * 0.42;
        g.beginPath(); g.moveTo(0, y);
        if (amp > 0.2) for (let x = 0; x <= w; x += 12) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 3) * amp * Math.sin(now * 0.09 + s));
        else g.lineTo(w, y);
        g.stroke(); g.globalAlpha = 1;
      }
      // The line where you play.
      g.fillStyle = 'rgba(238,247,236,.14)'; g.fillRect(hitX - 20, top - gap * 0.55, 40, bottom - top + gap * 1.1);
      g.fillStyle = '#eef7ec'; g.fillRect(hitX - 1.5, top - gap * 0.55, 3, bottom - top + gap * 1.1);

      const verdict = judge.current?.verdict;
      const from = player.groups.findIndex((x) => X(x.t + x.dur) > -60);
      if (from >= 0) for (let i = from; i < player.groups.length; i++) {
        const G = player.groups[i], x = X(G.t);
        if (x > w + 40) break;
        const v = verdict?.[i] ?? null;
        const passed = t >= G.t - 0.01;
        const done = v === 'hit' || (!micRef.current && !player.waiting && passed);
        if ((v === 'hit' || (done && player.playing && t - G.t < 0.15)) && !seen.has(i)) {
          seen.add(i);
          for (const q of G.notes) { shake[q.string] = 6; sparks.push({ x: hitX, y: Y(q.string), at: now, color: STRING_COLORS[(q.string - 1) % 6], good: v === 'hit' }); }
        }
        const holdingHere = player.waiting && player.cursor === i && player.holding;
        for (const q of G.notes) {
          const y = Y(q.string), color = STRING_COLORS[(q.string - 1) % 6];
          const label = String(q.fret), cw = Math.max(bh, 16 + label.length * 11);
          const alpha = v === 'miss' ? 0.28 : v === 'hit' || (done && t > G.t + 0.1) ? 0.35 : 1;
          const tail = G.dur * pps - 10;
          if (tail > cw * 0.9) { g.globalAlpha = alpha * 0.32; g.fillStyle = color; chip(x, y - bh * 0.16, tail, bh * 0.32, bh * 0.16); g.fill(); }
          g.globalAlpha = alpha;
          if (holdingHere) { g.strokeStyle = '#fff'; g.lineWidth = 3; const p = 5 + (calm ? 0 : Math.sin(now * 0.008) * 2.5); chip(x - cw / 2 - p, y - bh / 2 - p, cw + p * 2, bh + p * 2, 13); g.stroke(); }
          g.fillStyle = v === 'miss' ? '#7d8b91' : color; chip(x - cw / 2, y - bh / 2, cw, bh, 9); g.fill();
          g.fillStyle = 'rgba(0,0,0,.18)'; chip(x - cw / 2, y + bh * 0.22, cw, bh * 0.28, [0, 0, 9, 9] as unknown as number); g.fill();
          g.fillStyle = '#0f1a1d'; g.font = `800 ${Math.round(bh * 0.62)}px "Archivo Variable", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label, x, y + 1);
          g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
        }
        if (G.chord && x > -40) {
          g.font = '800 17px "Archivo Variable", sans-serif'; g.textAlign = 'left';
          const tw = g.measureText(G.chord).width;
          g.fillStyle = '#ffb930'; chip(x - 14, top - gap * 0.5 - 32, tw + 20, 26, 7); g.fill();
          g.fillStyle = '#12231f'; g.fillText(G.chord, x - 4, top - gap * 0.5 - 13);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i], a = (now - s.at) / 420;
        if (a >= 1 || calm) { sparks.splice(i, 1); continue; }
        g.globalAlpha = 1 - a; g.strokeStyle = s.good ? '#fff' : s.color; g.lineWidth = s.good ? 5 * (1 - a) : 2;
        g.beginPath(); g.arc(s.x, s.y, 14 + a * (s.good ? 44 : 22), 0, 7); g.stroke(); g.globalAlpha = 1;
      }
      // String names, on top of everything that slides under them.
      const fade = g.createLinearGradient(0, 0, 62, 0);
      fade.addColorStop(0, '#0f1a1d'); fade.addColorStop(0.6, 'rgba(15,26,29,.85)'); fade.addColorStop(1, 'rgba(15,26,29,0)');
      g.fillStyle = fade; g.fillRect(0, top - gap * 0.55, 62, bottom - top + gap * 1.1);
      g.font = '800 17px "Archivo Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      player.tuning.forEach((m, i) => { g.fillStyle = STRING_COLORS[i % 6]; g.fillText(i === 0 ? noteName(m).toLowerCase() : noteName(m), 24, Y(i + 1)); });
      g.textBaseline = 'alphabetic';
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); fit.disconnect(); };
  }, [player, judge]);
  return <canvas ref={ref} className="highway" aria-label="Moving tab: notes slide towards the play line" />;
}
