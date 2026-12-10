import type { Game } from '../types';
import { scene } from '../scene';
import { el, pick, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { getLvl, setLvl, KIT_CSS, paintDots } from './kit';

// Balance scales: animals sit on the left pan. Put animals on the right pan until the scales are level.
// A mouse is light, a rabbit is as heavy as two mice, a bear as heavy as three (the dots show it).
// The idea is the "scales" activity in GCompris; only the idea is used, with our own code and drawing.
const KIND = [{ e: '🐭', w: 1 }, { e: '🐰', w: 2 }, { e: '🐻', w: 3 }];
// left pan (kinds), animals offered at the bottom (kinds)
const LEVELS: [number[], number[]][] = [
  [[0], [0]], [[0, 0], [0]], [[1], [0, 1]], [[1], [0]], [[1, 0], [0, 1]], [[2], [0, 1]], [[2], [0]],
  [[2, 1], [0, 1]], [[2, 2], [1]], [[2, 2], [0, 2]], [[2, 1, 1], [0, 2]], [[2, 2, 1], [1, 2]], [[2, 2, 2], [0, 1]],
];

const css = KIT_CSS + `
.sc-t { width:clamp(64px,13vmin,100px); background:#fffaf0; border-radius:26%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; }
.sc-t b { line-height:1; }
.sc-t i { display:flex; gap:4px; height:10px; }
.sc-t i u { width:9px; height:9px; border-radius:50%; background:#f6a04d; }
`;

export const scales: Game = {
  id: 'scales',
  name: 'Balance scales',
  guide: 'Animals sit on the left pan and make it drop. Tap the animals at the bottom to put them on the right pan until both sides are level; tap the right pan to take the last animal off again. A mouse is light, a rabbit weighs the same as two mice, and a bear the same as three (the orange dots under each animal show this). Later he only gets some of the animals, so he has to swap a bear for three mice, and so on. He cannot lose. The idea comes from the scales activity in GCompris. Teaches: heavier and lighter, equal amounts, early adding.',
  icon: '⚖️',
  color: '#e0b52b',
  start(stage, api) {
    scene(stage, 'room');
    el('style', '', stage, css);
    const dots = el('div', 'kb-dots', stage);
    const bar = el('div', 'kb', stage);
    let lvl = getLvl('scales'), alive = true, won = 0, ang = 0, vel = 0, left: number[] = [], right: number[] = [], tray: number[] = [], level = 0;
    let geo = { px: 0, py: 0, L: 100, hang: 70 };
    const sum = (a: number[]) => a.reduce((s, k) => s + KIND[k].w, 0);

    function build() {
      won = 0; right = []; level = 0;
      paintDots(dots, lvl);
      if (lvl < LEVELS.length) [left, tray] = LEVELS[lvl];
      else { left = Array.from({ length: 2 + (lvl % 2) }, () => pick([0, 1, 2, 2])); tray = pick([[0, 1], [0, 2], [0, 1, 2]]); }
      bar.innerHTML = '';
      tray.forEach(k => {
        const b = el('button', 'kb-b sc-t', bar, `<b style="font-size:${22 + KIND[k].w * 9}px">${KIND[k].e}</b><i>${'<u></u>'.repeat(KIND[k].w)}</i>`);
        b.style.aspectRatio = '1'; b.style.borderRadius = '26%';
        b.addEventListener('click', () => {
          if (won || right.length >= 9) return;
          right.push(k); tone(PENTA[6 - KIND[k].w * 2], 0.25, 'triangle', 0.2); buzz(10); level = 0;
        });
      });
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      ctx.clearRect(0, 0, w, h);
      const top = 90, bot = bar.offsetHeight + 30, L = Math.min(w * 0.33, (h - top - bot) * 0.62, 300), px = w / 2, hang = L * 0.42, py = top + Math.max(40, (h - top - bot) * 0.2), baseY = Math.min(h - bot - 6, py + hang + L * 0.95);
      geo = { px, py, L, hang };
      const diff = sum(right) - sum(left), target = Math.max(-0.3, Math.min(0.3, diff * 0.1));
      // a springy beam that wobbles a little before settling
      vel += ((target - ang) * 40 - vel * 5) * dt; ang += vel * dt;
      if (!won && diff === 0 && right.length) {
        level += dt;
        if (level > 0.9) { won = t; sfx.sparkle(); setTimeout(() => { if (alive) api.reward(); }, 300); lvl++; setLvl('scales', lvl); setTimeout(() => { if (alive) build(); }, 3000); }
      }
      // stand
      ctx.fillStyle = '#8a5a3b'; roundRect(ctx, px - 9, py, 18, baseY - py, 8); ctx.fill();
      ctx.fillStyle = '#a06c48'; roundRect(ctx, px - L * 0.42, baseY - 14, L * 0.84, 22, 11); ctx.fill();
      const ex = Math.cos(ang) * L, ey = Math.sin(ang) * L;
      ctx.strokeStyle = '#a06c48'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - ex, py - ey); ctx.lineTo(px + ex, py + ey); ctx.stroke();
      ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.arc(px, py, 15, 0, Math.PI * 2); ctx.fill();
      if (won) { ctx.font = `${44 + Math.sin(t * 6) * 4}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⭐', px, py - 46); }
      const pan = (cx: number, cy: number, items: number[], col: string) => {
        const pw = L * 0.92, y = cy + hang;
        ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - pw / 2, y); ctx.moveTo(cx, cy); ctx.lineTo(cx + pw / 2, y); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - pw / 2 - 6, y); ctx.lineTo(cx + pw / 2 + 6, y); ctx.quadraticCurveTo(cx, y + L * 0.3, cx - pw / 2 - 6, y); ctx.fill();
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        const per = Math.min(items.length, 5), S = Math.min(L * 0.26, pw / Math.max(per, 3));
        items.forEach((k, i) => {
          const row = Math.floor(i / 5), n = Math.min(5, items.length - row * 5), ix = cx + ((i % 5) - (n - 1) / 2) * S * 0.98, s = S * (0.62 + KIND[k].w * 0.2);
          const jump = won ? Math.abs(Math.sin((t - won) * 7 + i)) * 10 : 0;
          ctx.font = `${s}px serif`; ctx.fillText(KIND[k].e, ix, y - 2 - row * S * 1.05 - jump);
        });
      };
      pan(px - ex, py - ey, left, '#55a6e8');
      pan(px + ex, py + ey, right, '#ef8a6a');
    });
    cv.canvas.addEventListener('pointerdown', e => {
      if (won || !right.length) return;
      const r = cv.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const cx = geo.px + Math.cos(ang) * geo.L, cy = geo.py + Math.sin(ang) * geo.L + geo.hang;
      if (Math.abs(x - cx) < geo.L * 0.6 && y > cy - geo.L * 0.8 && y < cy + geo.L * 0.45) { right.pop(); sfx.pop(); buzz(8); level = 0; }
    });
    build();
    return () => { alive = false; cv.stop(); };
  },
};
