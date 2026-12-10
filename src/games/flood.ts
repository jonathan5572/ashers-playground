import type { Game } from '../types';
import { el, COLORS, shade, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, slide } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON, paintDots } from './kit';

// Paint flood: the paint blob starts in the corner. Tap a colour and the blob turns that colour,
// swallowing every square of that colour it touches. Keep going until the whole board is one colour.
// The mechanic is "Flood" from Simon Tatham's Portable Puzzle Collection (MIT licence); our own code.
const SIZES = [[4, 3], [5, 3], [5, 3], [6, 3], [6, 4], [7, 4], [8, 4], [8, 5], [9, 5], [10, 5]];
const INK = [COLORS[0].hex, COLORS[2].hex, COLORS[4].hex, COLORS[3].hex, COLORS[5].hex];

export const flood: Game = {
  id: 'flood',
  name: 'Paint flood',
  guide: 'The paint blob with the face starts in one corner. Tap any square: the blob turns into that colour and swallows every square of that colour it is touching, so it grows. Keep picking colours until the whole board is one colour. There is no limit on turns, so he cannot lose. Boards grow from 4 by 4 with three colours to 10 by 10 with five. The circle-arrow button gives a new board. Based on the open source puzzle "Flood" (Simon Tatham, MIT licence). Teaches: colours, planning, seeing what touches what.',
  icon: '🖌️',
  color: '#f28cc0',
  start(stage, api) {
    el('style', '', stage, KIT_CSS);
    const dots = el('div', 'kb-dots', stage);
    const again = el('button', 'kb-b kb-again', stage, ICON.again);
    let lvl = getLvl('flood'), alive = true, won = false, bw = 0, bh = 0, n = 4, restarts = 0, now = 0;
    let grid: number[] = [], at: number[] = [], geo = { C: 50, ox: 0, oy: 0 };
    const blob = () => {
      const k = grid[0], seen = new Set([0]), q = [0], dist = new Map([[0, 0]]);
      while (q.length) {
        const i = q.shift()!, x = i % n, y = Math.floor(i / n);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, j = ny * n + nx;
          if (nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(j) && grid[j] === k) { seen.add(j); dist.set(j, dist.get(i)! + 1); q.push(j); }
        }
      }
      return dist;
    };
    function build(w: number, h: number) {
      bw = w; bh = h; won = false;
      const [size, kn] = SIZES[Math.min(lvl, SIZES.length - 1)];
      n = size; paintDots(dots, lvl);
      do { grid = Array.from({ length: n * n }, () => Math.floor(Math.random() * kn)); } while (blob().size > n * n / 3);
      at = new Array(n * n).fill(-9);
    }
    const cv = setupCanvas(stage, (ctx, w, h, _dt, t) => {
      if (w !== bw || h !== bh) build(w, h);
      now = t;
      ctx.fillStyle = '#f6ecd8'; ctx.fillRect(0, 0, w, h);
      const C = Math.min((w - 36) / n, (h - 84 - 40) / n, 110), ox = (w - C * n) / 2, oy = 84 + (h - 84 - 20 - C * n) / 2;
      geo = { C, ox, oy };
      ctx.fillStyle = '#00000018'; roundRect(ctx, ox - 10, oy - 4, C * n + 20, C * n + 22, 22); ctx.fill();
      ctx.fillStyle = '#fff'; roundRect(ctx, ox - 10, oy - 10, C * n + 20, C * n + 20, 22); ctx.fill();
      const inBlob = blob();
      for (let i = 0; i < grid.length; i++) {
        const x = ox + (i % n) * C, y = oy + Math.floor(i / n) * C, mine = inBlob.has(i), col = INK[grid[i]];
        const age = t - at[i], pulse = age > 0 && age < 0.35 ? Math.sin(age / 0.35 * Math.PI) * 0.18 : 0;
        const show = age < 0 ? INK[(at as any).old?.[i] ?? grid[i]] : col;
        const g = mine ? -0.5 : C * 0.07, s = C - g * 2;
        ctx.fillStyle = shade(show, 0.84); roundRect(ctx, x + g - s * pulse / 2, y + g - s * pulse / 2, s * (1 + pulse), s * (1 + pulse), mine ? 0 : C * 0.2); ctx.fill();
        ctx.fillStyle = show; roundRect(ctx, x + g - s * pulse / 2, y + g - s * pulse / 2, s * (1 + pulse), s * (1 + pulse) - (mine ? 0 : C * 0.07), mine ? 0 : C * 0.2); ctx.fill();
      }
      // the blob's face in the corner
      const fx = ox + C / 2, fy = oy + C / 2 + Math.sin(t * 3) * C * 0.02;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx - C * 0.17, fy - C * 0.08, C * 0.12, 0, Math.PI * 2); ctx.arc(fx + C * 0.17, fy - C * 0.08, C * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2f28'; ctx.beginPath(); ctx.arc(fx - C * 0.15, fy - C * 0.06, C * 0.055, 0, Math.PI * 2); ctx.arc(fx + C * 0.19, fy - C * 0.06, C * 0.055, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2f28'; ctx.lineWidth = Math.max(2, C * 0.05); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(fx, fy + C * 0.1, C * 0.16, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    });
    const c = cv.canvas;
    c.addEventListener('pointerdown', e => {
      if (won) return;
      const r = c.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - geo.ox) / geo.C), y = Math.floor((e.clientY - r.top - geo.oy) / geo.C);
      if (x < 0 || y < 0 || x >= n || y >= n) return;
      const k = grid[y * n + x];
      if (k === grid[0]) { sfx.tap(); return; }
      const before = blob(), old = grid.slice();
      before.forEach((d, i) => { grid[i] = k; at[i] = now + d * 0.045; });
      (at as any).old = old;
      const after = blob();
      after.forEach((_, i) => { if (!before.has(i)) at[i] = now + 0.05 * before.size ** 0.5; });
      slide(260, 420 + (after.size - before.size) * 40, 0.3, 'sine', 0.2); buzz(10);
      if (after.size === n * n) {
        won = true; restarts = 0;
        setTimeout(() => { if (alive) api.reward(); }, 500);
        lvl++; setLvl('flood', lvl);
        setTimeout(() => { if (alive) build(bw, bh); }, 2800);
      }
    });
    again.addEventListener('click', () => {
      if (won) return;
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('flood', lvl); restarts = 0; }
      sfx.whoosh(); build(bw, bh);
    });
    return () => { alive = false; cv.stop(); };
  },
};
