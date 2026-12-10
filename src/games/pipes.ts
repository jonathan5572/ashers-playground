import type { Game } from '../types';
import { scene } from '../scene';
import { el, pick, burst, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, PENTA } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON, paintDots } from './kit';

// Turn the pipe pieces so the water reaches every flower.
// The mechanic is the classic "Net" puzzle from Simon Tatham's Portable Puzzle Collection (MIT licence);
// this is our own code and art. Every puzzle is made fresh, so they never run out.
const N = 1, E = 2, S = 4, W = 8;
const DIRS: [number, number, number, number][] = [[N, 0, -1, S], [E, 1, 0, W], [S, 0, 1, N], [W, -1, 0, E]];
const rot = (m: number, k: number) => { for (let i = 0; i < (k & 3); i++) m = ((m << 1) & 15) | (m >> 3); return m; };
const SIZES = [[3, 2], [3, 3], [3, 3], [4, 3], [4, 3], [4, 3], [4, 4], [4, 4], [4, 4], [5, 4], [5, 4], [5, 5]];
const BLOOMS = ['🌸', '🌻', '🌷', '🌼', '🌺'];

interface Cell { mask: number; turns: number; ang: number; bloom: string; joy: number }

export const pipes: Game = {
  id: 'pipes',
  name: 'Water pipes',
  guide: 'Tap a pipe piece to turn it. Water starts at the blue tap and flows through every piece that is joined up; blue pipes have water, grey ones are dry. Join them all so every little sprout gets water and blooms. Nothing can go wrong, he just keeps turning pieces. Boards grow from 6 pieces to 25. The circle-arrow button gives a new board; pressing it three times makes them easier. Based on the open source puzzle "Net" (Simon Tatham, MIT licence). Teaches: logic, cause and effect, thinking about how parts connect.',
  icon: '🚰',
  color: '#4fb5e0',
  start(stage, api) {
    scene(stage, 'meadow');
    el('style', '', stage, KIT_CSS + `.pp-again { position:absolute; right:calc(var(--safe-r) + 14px); bottom:calc(var(--safe-b) + 14px); z-index:3; }`);
    const dots = el('div', 'kb-dots', stage);
    const again = el('button', 'kb-b pp-again', stage, ICON.again);
    let lvl = getLvl('pipes'), alive = true, won = false, restarts = 0;
    let cols = 3, rows = 2, cells: Cell[] = [], src = 0, wet = new Set<number>(), bw = 0, bh = 0;

    function flood() {
      wet = new Set([src]);
      const q = [src];
      while (q.length) {
        const i = q.pop()!, x = i % cols, y = Math.floor(i / cols), m = rot(cells[i].mask, cells[i].turns);
        for (const [bit, dx, dy, opp] of DIRS) {
          const nx = x + dx, ny = y + dy, j = ny * cols + nx;
          if (!(m & bit) || nx < 0 || ny < 0 || nx >= cols || ny >= rows || wet.has(j)) continue;
          if (rot(cells[j].mask, cells[j].turns) & opp) { wet.add(j); q.push(j); }
        }
      }
    }

    function build(w: number, h: number) {
      bw = w; bh = h; won = false;
      [cols, rows] = SIZES[Math.min(lvl, SIZES.length - 1)];
      if (h > w) [cols, rows] = [rows, cols];
      paintDots(dots, lvl);
      const n = cols * rows;
      cells = Array.from({ length: n }, () => ({ mask: 0, turns: 0, ang: 0, bloom: pick(BLOOMS), joy: 0 }));
      // grow a random tree of pipes from the tap, so there is exactly one way for water to reach everything
      src = Math.floor(Math.random() * n);
      const inTree = new Set([src]);
      let edge: number[] = [src], cap = 3;
      while (inTree.size < n) {
        if (!edge.length) { edge = [...inTree]; cap = 4; }
        const i = edge[Math.floor(Math.random() * edge.length)], x = i % cols, y = Math.floor(i / cols);
        const free = DIRS.filter(([, dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !inTree.has(ny * cols + nx); })
          // a piece with all four arms looks the same however it is turned, so keep to three
          .filter(() => [1, 2, 4, 8].filter(b => cells[i].mask & b).length < cap);
        if (!free.length) { edge.splice(edge.indexOf(i), 1); continue; }
        const [bit, dx, dy, opp] = pick(free), j = (y + dy) * cols + x + dx;
        cells[i].mask |= bit; cells[j].mask |= opp; inTree.add(j); edge.push(j);
      }
      // mix it up; the first boards only have a few pieces turned
      const share = lvl < 2 ? 0.5 : 1;
      do {
        cells.forEach(c => { c.turns = Math.random() < share ? 1 + Math.floor(Math.random() * 3) : 0; c.ang = c.turns * Math.PI / 2; });
        flood();
      } while (wet.size === n);
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== bw || h !== bh) build(w, h);
      ctx.clearRect(0, 0, w, h);
      const top = 84, C = Math.min((w - 36) / cols, (h - top - 30) / rows, 170), ox = (w - C * cols) / 2, oy = top + (h - top - C * rows) / 2 - 6;
      (cv as any).geo = { C, ox, oy };
      ctx.fillStyle = '#00000022'; roundRect(ctx, ox - 12, oy - 6, C * cols + 24, C * rows + 26, 26); ctx.fill();
      ctx.fillStyle = '#8a6a4a'; roundRect(ctx, ox - 12, oy - 12, C * cols + 24, C * rows + 24, 26); ctx.fill();
      cells.forEach((c, i) => {
        const x = ox + (i % cols) * C, y = oy + Math.floor(i / cols) * C, cx = x + C / 2, cy = y + C / 2, isWet = wet.has(i);
        c.ang += (c.turns * Math.PI / 2 - c.ang) * Math.min(1, dt * 16);
        c.joy = Math.max(0, c.joy - dt * 2);
        ctx.fillStyle = (i % cols + Math.floor(i / cols)) % 2 ? '#a9825e' : '#b38c66';
        roundRect(ctx, x + 3, y + 3, C - 6, C - 6, C * 0.16); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(c.ang);
        const arms = DIRS.filter(([b]) => c.mask & b);
        const line = (width: number, col: string, dash?: number[]) => {
          ctx.lineWidth = width; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.setLineDash(dash || []); ctx.lineDashOffset = -t * C * 0.5;
          ctx.beginPath();
          for (const [, dx, dy] of arms) { ctx.moveTo(0, 0); ctx.lineTo(dx * C / 2, dy * C / 2); }
          ctx.stroke(); ctx.setLineDash([]);
        };
        ctx.save(); ctx.beginPath(); ctx.rect(-C / 2, -C / 2, C, C); ctx.clip();
        line(C * 0.34, isWet ? '#1f7fb0' : '#6b7280');
        line(C * 0.24, isWet ? '#4fb5e0' : '#c3ccd6');
        if (isWet) line(C * 0.06, '#ffffff90', [C * 0.08, C * 0.22]);
        ctx.restore(); ctx.restore();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (i === src) {
          ctx.fillStyle = '#1f7fb0'; ctx.beginPath(); ctx.arc(cx, cy, C * 0.3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7fd0f0'; ctx.beginPath(); ctx.arc(cx, cy, C * 0.24, 0, Math.PI * 2); ctx.fill();
          ctx.font = `${C * 0.3}px serif`; ctx.fillText('💧', cx, cy + C * 0.02 + Math.sin(t * 3) * C * 0.015);
        } else if (arms.length === 1) {
          ctx.fillStyle = '#5b422c'; ctx.beginPath(); ctx.arc(cx, cy, C * 0.27, 0, Math.PI * 2); ctx.fill();
          const s = isWet ? 0.44 + c.joy * 0.16 + (won ? Math.sin(t * 6 + i) * 0.04 : 0) : 0.3;
          ctx.font = `${C * s}px serif`; ctx.fillText(isWet ? c.bloom : '🌱', cx, cy);
        }
      });
    });
    const c = cv.canvas;
    c.addEventListener('pointerdown', e => {
      if (won) return;
      const geo = (cv as any).geo; if (!geo) return;
      const r = c.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - geo.ox) / geo.C), y = Math.floor((e.clientY - r.top - geo.oy) / geo.C);
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      const i = y * cols + x, before = new Set(wet);
      cells[i].turns++;
      flood(); buzz(8);
      let fresh = 0;
      wet.forEach(j => { if (!before.has(j)) { fresh++; cells[j].joy = 1; } });
      if (fresh) slide(300, 620 + fresh * 60, 0.3, 'sine', 0.2); else tone(PENTA[(cells[i].turns) % 5], 0.1, 'triangle', 0.14);
      if (wet.size === cells.length) {
        won = true; restarts = 0;
        cells.forEach((cc, j) => { if (j !== src) setTimeout(() => { if (alive) { cc.joy = 1; sfx.plink(j); burst(r.left + geo.ox + (j % cols + 0.5) * geo.C, r.top + geo.oy + (Math.floor(j / cols) + 0.5) * geo.C, undefined, 4); } }, 80 * j); });
        setTimeout(() => { if (alive) api.reward(); }, 80 * cells.length + 200);
        lvl++; setLvl('pipes', lvl);
        setTimeout(() => { if (alive) build(bw, bh); }, 80 * cells.length + 2800);
      }
    });
    again.addEventListener('click', () => {
      if (won) return;
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('pipes', lvl); restarts = 0; }
      sfx.whoosh(); build(bw, bh);
    });
    return () => { alive = false; cv.stop(); };
  },
};
