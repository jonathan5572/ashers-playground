import type { Game } from '../types';
import { scene } from '../scene';
import { el, COLORS, shade, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON, paintDots } from './kit';

// Ring stacker: move the whole stack of rings to the star peg, one ring at a time.
// A big ring never sits on a small one (it just hops back). This is the old Tower of Hanoi puzzle,
// found in many open source collections; our own code and drawing.
interface Ring { size: number; x: number; y: number; wig: number }
const COUNTS = [2, 3, 3, 4, 3, 4, 4, 5];

export const rings: Game = {
  id: 'rings',
  name: 'Ring stacker',
  guide: 'Move all the rings to the peg with the star. Drag the top ring of any peg to another peg. A big ring cannot sit on a smaller one; if he tries, it hops back. Starts with 2 rings, then 3, 4 and sometimes 5. The circle-arrow button starts again; pressing it three times makes it easier. This is the classic Tower of Hanoi puzzle. Teaches: planning ahead, big and small, patience.',
  icon: '🗼',
  color: '#f6a04d',
  start(stage, api) {
    scene(stage, 'playroom');
    el('style', '', stage, KIT_CSS + `.rg-again { position:absolute; right:calc(var(--safe-r) + 14px); bottom:calc(var(--safe-b) + 14px); z-index:3; }`);
    const dots = el('div', 'kb-dots', stage);
    const again = el('button', 'kb-b rg-again', stage, ICON.again);
    let lvl = getLvl('rings'), n = 2, alive = true, won = 0, restarts = 0, bw = 0, bh = 0;
    let pegs: Ring[][] = [[], [], []], held: Ring | null = null, from = 0, pid = -1;
    let px: number[] = [], baseY = 0, rh = 40, maxW = 200;

    const ringW = (s: number) => maxW * (0.38 + 0.62 * s / Math.max(n, 3));
    function layout(w: number, h: number) {
      bw = w; bh = h;
      baseY = h - Math.max(70, h * 0.14);
      rh = Math.min((baseY - 84 - 70) / 6.2, 58);
      maxW = Math.min(w * 0.29, 250);
      px = [w * 0.18, w * 0.5, w * 0.82];
    }
    function build(snap = true) {
      n = lvl < COUNTS.length ? COUNTS[lvl] : 4 + (lvl % 3 === 0 ? 1 : 0);
      won = 0; held = null; pid = -1;
      paintDots(dots, lvl);
      pegs = [[], [], []];
      for (let s = n; s >= 1; s--) pegs[0].push({ size: s, x: px[0], y: snap ? baseY - (n - s + 0.5) * rh : -60 - (n - s) * 40, wig: 0 });
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== bw || h !== bh) { const first = !bw; layout(w, h); if (first) build(false); }
      ctx.clearRect(0, 0, w, h);
      const pegH = rh * (Math.max(n, 3) + 1.3);
      // base and pegs
      ctx.fillStyle = '#00000025'; roundRect(ctx, w * 0.03, baseY + 6, w * 0.94, 30, 15); ctx.fill();
      ctx.fillStyle = '#b98455'; roundRect(ctx, w * 0.03, baseY, w * 0.94, 28, 14); ctx.fill();
      ctx.fillStyle = '#d9a877'; roundRect(ctx, w * 0.03, baseY, w * 0.94, 10, 5); ctx.fill();
      px.forEach((x, i) => {
        if (i === 2) {
          // faint picture of the finished stack, and a star on top
          for (let s = n; s >= 1; s--) { ctx.fillStyle = '#ffffff55'; roundRect(ctx, x - ringW(s) / 2, baseY - (n - s + 1) * rh + 3, ringW(s), rh - 6, rh * 0.45); ctx.fill(); }
        }
        ctx.fillStyle = '#a06c48'; roundRect(ctx, x - 9, baseY - pegH, 18, pegH + 4, 9); ctx.fill();
        ctx.fillStyle = '#c99b6b'; roundRect(ctx, x - 9, baseY - pegH, 7, pegH + 4, 4); ctx.fill();
        if (i === 2) {
          ctx.font = `${rh * (0.95 + Math.sin(t * 3) * 0.06)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('⭐', x, baseY - pegH - rh * 0.55);
        }
      });
      const drawRing = (r: Ring, lift = false) => {
        const rw = ringW(r.size), col = COLORS[(r.size - 1) % COLORS.length].hex;
        r.wig = Math.max(0, r.wig - dt * 2.5);
        const x = r.x + Math.sin(r.wig * 22) * r.wig * 12, jump = won ? Math.abs(Math.sin((t - won) * 7 + r.size)) * 14 * Math.max(0, 1 - (t - won) / 2.2) : 0;
        const y = r.y - jump;
        if (lift) { ctx.shadowColor = '#00000045'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 12; }
        ctx.fillStyle = shade(col, 0.78); roundRect(ctx, x - rw / 2, y - rh / 2 + 2, rw, rh - 4, rh * 0.45); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = col; roundRect(ctx, x - rw / 2, y - rh / 2 + 2, rw, rh - 11, rh * 0.4); ctx.fill();
        ctx.fillStyle = '#ffffff55'; roundRect(ctx, x - rw / 2 + rh * 0.3, y - rh / 2 + 7, rw - rh * 0.6, rh * 0.16, rh * 0.08); ctx.fill();
      };
      pegs.forEach((p, i) => p.forEach((r, k) => {
        if (r === held) return;
        const tx = px[i], ty = baseY - (k + 0.5) * rh;
        r.x += (tx - r.x) * Math.min(1, dt * 14); r.y += (ty - r.y) * Math.min(1, dt * 14);
        drawRing(r);
      }));
      if (held) drawRing(held, true);
    });
    const c = cv.canvas;
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const nearest = (x: number) => px.reduce((b, v, i) => (Math.abs(v - x) < Math.abs(px[b] - x) ? i : b), 0);
    c.addEventListener('pointerdown', e => {
      if (held || won) return;
      const { x, y } = pos(e), i = nearest(x), top = pegs[i][pegs[i].length - 1];
      if (!top) return;
      held = top; from = i; pid = e.pointerId; c.setPointerCapture(pid);
      held.x = x; held.y = y;
      tone(PENTA[top.size + 2], 0.12, 'triangle', 0.16); buzz(8);
    });
    c.addEventListener('pointermove', e => {
      if (!held || e.pointerId !== pid) return;
      const { x, y } = pos(e); held.x = x; held.y = y;
    });
    const up = (e: PointerEvent) => {
      if (!held || e.pointerId !== pid) return;
      const r = held, to = nearest(pos(e).x), top = pegs[to][pegs[to].length - 1];
      held = null; pid = -1;
      if (to === from) return;
      if (top && top.size < r.size) { r.wig = 1; sfx.nope(); buzz([20, 40, 20]); return; }
      pegs[from].pop(); pegs[to].push(r);
      sfx.plink(6 - r.size); buzz(12);
      if (pegs[2].length === n) {
        won = performance.now() / 1000; restarts = 0;
        setTimeout(() => { if (alive) api.reward(); }, 350);
        lvl++; setLvl('rings', lvl);
        setTimeout(() => { if (alive) build(false); }, 3000);
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    again.addEventListener('click', () => {
      if (won) return;
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('rings', lvl); restarts = 0; }
      sfx.whoosh(); build(false);
    });
    return () => { alive = false; cv.stop(); };
  },
};
