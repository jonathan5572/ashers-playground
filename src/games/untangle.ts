import type { Game } from '../types';
import { el, COLORS, shuffle, buzz } from '../util';
import { setupCanvas } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON, paintDots } from './kit';

// Untangle: the friends are holding strings that have got crossed. Drag the friends around
// until no strings cross. The mechanic is "Untangle" from Simon Tatham's Portable Puzzle
// Collection (MIT licence); our own code and drawing. Every tangle is made fresh.
interface P { x: number; y: number; hop: number }
const COUNTS = [4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10];
const cross = (a: P, b: P, c: P, d: P) => {
  const o = (p: P, q: P, r: P) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

export const untangle: Game = {
  id: 'untangle',
  name: 'Untangle',
  guide: 'The round friends are joined by strings, and some strings cross. Drag the friends around until no strings cross. Crossed strings are red and wavy, clear strings are green, and a friend smiles when all of its strings are clear. Starts with 4 friends and grows to 10. The circle-arrow button gives a new tangle; pressing it three times makes it easier. Based on the open source puzzle "Untangle" (Simon Tatham, MIT licence). Teaches: spatial thinking, trying things out, patience.',
  icon: '🧶',
  color: '#6cc070',
  start(stage, api) {
    el('style', '', stage, KIT_CSS);
    const dots = el('div', 'kb-dots', stage);
    const again = el('button', 'kb-b kb-again', stage, ICON.again);
    let lvl = getLvl('untangle'), alive = true, won = 0, bw = 0, bh = 0, restarts = 0;
    let pts: P[] = [], edges: [number, number][] = [], held = -1, pid = -1;
    const area = () => ({ x0: 50, y0: 110, x1: bw - 50, y1: bh - 60 });
    const crossed = () => edges.map(([a, b], i) => edges.some(([c, d], j) => i !== j && a !== c && a !== d && b !== c && b !== d && cross(pts[a], pts[b], pts[c], pts[d])));

    function build(w: number, h: number) {
      bw = w; bh = h; won = 0; held = -1; pid = -1;
      const n = COUNTS[Math.min(lvl, COUNTS.length - 1)];
      paintDots(dots, lvl);
      // a tidy drawing first (so we know one exists): scattered points joined to near neighbours without crossing
      let sol: P[] = [];
      while (sol.length < n) { const p = { x: Math.random(), y: Math.random(), hop: 0 }; if (sol.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 0.22) || Math.random() < 0.02) sol.push(p); }
      const pairs: [number, number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j, Math.hypot(sol[i].x - sol[j].x, sol[i].y - sol[j].y)]);
      pairs.sort((a, b) => a[2] - b[2]);
      edges = [];
      const root = sol.map((_, i) => i), find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]))), deg = new Array(n).fill(0);
      const ok = (a: number, b: number) => !edges.some(([c, d]) => a !== c && a !== d && b !== c && b !== d && cross(sol[a], sol[b], sol[c], sol[d]));
      for (const [a, b] of pairs) if (find(a) !== find(b) && ok(a, b)) { edges.push([a, b]); root[find(a)] = find(b); deg[a]++; deg[b]++; }
      for (const [a, b] of pairs) {
        if (edges.length >= n + Math.floor(n / 2)) break;
        if (deg[a] < 4 && deg[b] < 4 && !edges.some(([c, d]) => c === a && d === b) && ok(a, b)) { edges.push([a, b]); deg[a]++; deg[b]++; }
      }
      // now tangle it: stand everyone in a ring in a mixed-up order
      const A = area(), R = Math.min(A.x1 - A.x0, A.y1 - A.y0) * 0.42, cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2;
      for (let tries = 0; tries < 60; tries++) {
        const order = shuffle(sol.map((_, i) => i));
        pts = sol.map((_, i) => ({ x: cx + Math.cos(order[i] / n * Math.PI * 2) * Math.min((A.x1 - A.x0) * 0.46, R * 1.6), y: cy + Math.sin(order[i] / n * Math.PI * 2) * Math.min((A.y1 - A.y0) * 0.46, R * 1.6), hop: 0 }));
        if (crossed().filter(Boolean).length >= Math.min(2, n - 3)) break;
      }
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== bw || h !== bh) build(w, h);
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fdf6e3'); g.addColorStop(1, '#f3e2c0');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const bad = crossed(), R = Math.max(24, Math.min(w, h) * 0.055);
      ctx.lineCap = 'round';
      edges.forEach(([a, b], i) => {
        const p = pts[a], q = pts[b];
        ctx.lineWidth = bad[i] ? 7 : 8; ctx.strokeStyle = bad[i] ? '#ef6461' : '#6cc070';
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        if (bad[i]) {
          // a wavy, unhappy string
          const L = Math.hypot(q.x - p.x, q.y - p.y), nx = -(q.y - p.y) / L, ny = (q.x - p.x) / L, k = Math.max(4, Math.round(L / 26));
          for (let s = 1; s <= k; s++) { const f = s / k, wv = Math.sin(f * k * Math.PI + t * 6) * 5 * Math.sin(f * Math.PI); ctx.lineTo(p.x + (q.x - p.x) * f + nx * wv, p.y + (q.y - p.y) * f + ny * wv); }
        } else ctx.lineTo(q.x, q.y);
        ctx.stroke();
      });
      pts.forEach((p, i) => {
        p.hop = Math.max(0, p.hop - dt * 2);
        const happy = !edges.some(([a, b], k) => (a === i || b === i) && bad[k]), col = COLORS[i % COLORS.length].hex;
        const y = p.y - (won ? Math.abs(Math.sin((t - won) * 7 + i)) * 16 * Math.max(0, 1 - (t - won) / 2.2) : 0) - Math.sin(p.hop * Math.PI) * 10, r = R * (i === held ? 1.15 : 1);
        ctx.fillStyle = '#00000022'; ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.95, r * 0.8, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff55'; ctx.beginPath(); ctx.arc(p.x - r * 0.3, y - r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a2f28';
        ctx.beginPath(); ctx.arc(p.x - r * 0.3, y - r * 0.08, r * 0.1, 0, Math.PI * 2); ctx.arc(p.x + r * 0.3, y - r * 0.08, r * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3a2f28'; ctx.lineWidth = Math.max(2.5, r * 0.09); ctx.beginPath();
        if (happy) ctx.arc(p.x, y + r * 0.12, r * 0.36, 0.15 * Math.PI, 0.85 * Math.PI); else ctx.arc(p.x, y + r * 0.42, r * 0.14, 0, Math.PI * 2);
        ctx.stroke();
      });
    });
    const c = cv.canvas;
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.addEventListener('pointerdown', e => {
      if (held >= 0 || won) return;
      const { x, y } = pos(e);
      let best = -1, bd = 70;
      pts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } });
      if (best < 0) return;
      held = best; pid = e.pointerId; c.setPointerCapture(pid); tone(PENTA[best % 8], 0.12, 'triangle', 0.15); buzz(8);
    });
    c.addEventListener('pointermove', e => {
      if (held < 0 || e.pointerId !== pid) return;
      const { x, y } = pos(e), A = area();
      pts[held].x = Math.max(A.x0 - 20, Math.min(A.x1 + 20, x)); pts[held].y = Math.max(A.y0 - 10, Math.min(A.y1 + 20, y));
    });
    const up = (e: PointerEvent) => {
      if (held < 0 || e.pointerId !== pid) return;
      pts[held].hop = 1; held = -1; pid = -1;
      const left = crossed().filter(Boolean).length;
      if (left) { sfx.tap(); return; }
      won = performance.now() / 1000; restarts = 0;
      pts.forEach((_, i) => setTimeout(() => alive && sfx.plink(i), i * 70));
      setTimeout(() => { if (alive) api.reward(); }, 400);
      lvl++; setLvl('untangle', lvl);
      setTimeout(() => { if (alive) build(bw, bh); }, 3000);
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    again.addEventListener('click', () => {
      if (won) return;
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('untangle', lvl); restarts = 0; }
      sfx.whoosh(); build(bw, bh);
    });
    return () => { alive = false; cv.stop(); };
  },
};
