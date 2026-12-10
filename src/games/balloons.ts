import type { Game } from '../types';
import { scene } from '../scene';
import { el, COLORS, shade, burst, buzz } from '../util';
import { setupCanvas } from './canvas';
import { sfx, slide } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON, paintDots } from './kit';

// Balloon bunches: tap two or more balloons of the same colour that touch, and they all pop.
// The rest float up to fill the gap. The mechanic is "Same Game" from Simon Tatham's
// Portable Puzzle Collection (MIT licence); our own code and drawing.
interface B { k: number; x: number; y: number; wob: number; ph: number; fly: number }
const SIZES = [[5, 4, 3], [6, 4, 3], [6, 5, 3], [7, 5, 4], [8, 5, 4], [8, 6, 4], [9, 6, 5]];
const INK = [COLORS[0].hex, COLORS[4].hex, COLORS[2].hex, COLORS[3].hex, COLORS[5].hex];

export const balloons: Game = {
  id: 'balloons',
  name: 'Balloon bunches',
  guide: 'Tap a balloon that is touching another of the same colour: the whole bunch pops, and the balloons below float up to fill the space. A balloon on its own just wobbles. When no bunches are left, the last balloons fly away and a new sky of balloons arrives, a little bigger each time. He cannot lose. The circle-arrow button gives a new sky. Based on the open source puzzle "Same Game" (Simon Tatham, MIT licence). Teaches: colour matching, spotting groups, thinking about what happens next.',
  icon: '🎈',
  color: '#ef6461',
  start(stage, api) {
    scene(stage, 'meadow');
    el('style', '', stage, KIT_CSS);
    const dots = el('div', 'kb-dots', stage);
    const again = el('button', 'kb-b kb-again', stage, ICON.again);
    let lvl = getLvl('balloons'), alive = true, over = false, bw = 0, bh = 0, rowsN = 4, C = 60, top0 = 0;
    let colsArr: B[][] = [], gone: B[] = [];

    function build(w: number, h: number) {
      bw = w; bh = h; over = false; gone = [];
      let [cn, rn, kn] = SIZES[Math.min(lvl, SIZES.length - 1)];
      if (h > w) [cn, rn] = [rn, cn];
      rowsN = rn; paintDots(dots, lvl);
      C = Math.min((w - 24) / cn, (h - 84 - 40) / rn, 120); top0 = 84 + (h - 84 - 30 - C * rn) / 2;
      colsArr = Array.from({ length: cn }, (_, ci) => Array.from({ length: rn }, (_, ri) => ({ k: Math.floor(Math.random() * kn), x: w / 2 + (ci - cn / 2 + 0.5) * C, y: h + 60 + ri * 50 + Math.random() * 80, wob: 0, ph: Math.random() * 6, fly: 0 })));
    }
    const group = (ci: number, ri: number) => {
      const k = colsArr[ci][ri].k, seen = new Set([ci + ',' + ri]), q: [number, number][] = [[ci, ri]];
      while (q.length) {
        const [c, r] = q.pop()!;
        for (const [nc, nr] of [[c, r - 1], [c, r + 1], [c - 1, r], [c + 1, r]]) {
          if (colsArr[nc]?.[nr]?.k === k && !seen.has(nc + ',' + nr)) { seen.add(nc + ',' + nr); q.push([nc, nr]); }
        }
      }
      return [...seen].map(s => s.split(',').map(Number) as [number, number]);
    };
    const anyGroup = () => colsArr.some((col, ci) => col.some((_, ri) => group(ci, ri).length > 1));

    function balloon(ctx: CanvasRenderingContext2D, b: B, t: number) {
      const R = C * 0.4, col = INK[b.k], x = b.x + Math.sin(b.wob * 20) * b.wob * 8, y = b.y + Math.sin(t * 2 + b.ph) * 2.5;
      ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + R); ctx.quadraticCurveTo(x + 5, y + R * 1.3, x - 2, y + R * 1.55); ctx.stroke();
      ctx.fillStyle = shade(col, 0.8); ctx.beginPath(); ctx.moveTo(x - R * 0.14, y + R * 1.12); ctx.lineTo(x + R * 0.14, y + R * 1.12); ctx.lineTo(x, y + R * 0.9); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, R * 0.88, R, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(col, 0.86); ctx.beginPath(); ctx.ellipse(x + R * 0.12, y + R * 0.14, R * 0.74, R * 0.84, 0, 0.2, Math.PI * 0.9); ctx.fill();
      ctx.fillStyle = '#ffffff99'; ctx.beginPath(); ctx.ellipse(x - R * 0.34, y - R * 0.42, R * 0.16, R * 0.26, -0.5, 0, Math.PI * 2); ctx.fill();
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== bw || h !== bh) build(w, h);
      ctx.clearRect(0, 0, w, h);
      const cn = colsArr.length;
      colsArr.forEach((col, ci) => col.forEach((b, ri) => {
        const tx = w / 2 + (ci - cn / 2 + 0.5) * C, ty = top0 + (ri + 0.5) * C;
        b.x += (tx - b.x) * Math.min(1, dt * 9); b.y += (ty - b.y) * Math.min(1, dt * 7);
        b.wob = Math.max(0, b.wob - dt * 2.5);
        balloon(ctx, b, t);
      }));
      gone = gone.filter(b => b.y > -100);
      gone.forEach(b => { b.fly += dt * 500; b.y -= b.fly * dt; b.x += Math.sin(t * 3 + b.ph) * 40 * dt; balloon(ctx, b, t); });
    });
    const c = cv.canvas;
    c.addEventListener('pointerdown', e => {
      if (over) return;
      const r = c.getBoundingClientRect(), cn = colsArr.length;
      const ci = Math.floor((e.clientX - r.left - (bw / 2 - cn * C / 2)) / C), ri = Math.floor((e.clientY - r.top - top0) / C);
      const b = colsArr[ci]?.[ri]; if (!b) return;
      const g = group(ci, ri);
      if (g.length < 2) { b.wob = 1; sfx.boing(); return; }
      g.forEach(([gc, gr], i) => { const p = colsArr[gc][gr]; setTimeout(() => { if (alive) { sfx.pop(); burst(r.left + p.x, r.top + p.y, [INK[p.k], '#fff'], 6); } }, i * 45); });
      buzz(12);
      const dead = new Set(g.map(([gc, gr]) => colsArr[gc][gr]));
      colsArr = colsArr.map(col => col.filter(x => !dead.has(x))).filter(col => col.length);
      if (!anyGroup()) {
        over = true;
        gone = colsArr.flat(); colsArr = [];
        slide(400, 900, 0.5, 'sine', 0.15);
        setTimeout(() => { if (alive) api.reward(); }, 500);
        lvl++; setLvl('balloons', lvl);
        setTimeout(() => { if (alive) build(bw, bh); }, 2600);
      }
    });
    let restarts = 0;
    again.addEventListener('click', () => {
      if (over) return;
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('balloons', lvl); restarts = 0; }
      sfx.whoosh(); build(bw, bh);
    });
    void rowsN;
    return () => { alive = false; cv.stop(); };
  },
};
