import type { Game } from '../types';
import { el, COLORS, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { load, store, KIT_CSS, ICON } from './kit';

// Light board: a dark board full of holes. Touch to plug in glowing lights and make pictures.
// The butterfly button turns on a mirror, so everything he draws appears on both sides.
// Peg and grid painting toys are common in open source kids' collections (Sugarizer's Grid Paint and
// Reflection activities, Apache-2.0, were the inspiration); our own code.
const INKS = [COLORS[0].hex, COLORS[2].hex, COLORS[3].hex, COLORS[4].hex, COLORS[5].hex, COLORS[6].hex];

export const lights: Game = {
  id: 'lights',
  name: 'Light board',
  guide: 'Touch or drag on the dark board to plug in glowing lights. Pick a colour at the bottom; the rubber rubs lights out (touching a light with its own colour also turns it off). The butterfly turns the mirror on and off: with the mirror on, everything appears on both sides, which makes butterflies, faces and rockets easy. The bin clears the board. His picture is saved for next time. Teaches: symmetry, colours, making pictures from dots.',
  icon: '💡',
  color: '#2b2a4c',
  start(stage) {
    el('style', '', stage, KIT_CSS);
    const bar = el('div', 'kb', stage);
    let ink = 0, erase = false, mirror = true, cols = 0, rows = 0, C = 40, ox = 0, oy = 0, bw = 0, bh = 0;
    let grid: number[] = [];
    // one soft glowing dot per colour, drawn once
    const glow = INKS.map(col => {
      const s = document.createElement('canvas'); s.width = s.height = 96;
      const g = s.getContext('2d')!, rg = g.createRadialGradient(48, 48, 4, 48, 48, 48);
      rg.addColorStop(0, col + 'cc'); rg.addColorStop(0.45, col + '55'); rg.addColorStop(1, col + '00');
      g.fillStyle = rg; g.fillRect(0, 0, 96, 96);
      g.fillStyle = col; g.beginPath(); g.arc(48, 48, 21, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(41, 40, 7, 0, Math.PI * 2); g.fill();
      return s;
    });
    function layout(w: number, h: number) {
      bw = w; bh = h;
      const top = 84, bot = bar.offsetHeight + 24, aw = w - 28, ah = h - top - bot;
      C = Math.max(30, Math.min(56, Math.min(w, h) / 12));
      cols = Math.max(6, Math.floor(aw / C)); if (cols % 2) cols--;
      rows = Math.max(4, Math.floor(ah / C));
      C = Math.min(aw / cols, ah / rows);
      ox = (w - cols * C) / 2; oy = top + (ah - rows * C) / 2;
      const saved = load<{ c: number; r: number; g: number[] } | null>('ap-lights', null);
      grid = saved && saved.c === cols && saved.r === rows && saved.g.length === cols * rows ? saved.g : new Array(cols * rows).fill(0);
    }
    const save = () => store('ap-lights', { c: cols, r: rows, g: grid });

    const cv = setupCanvas(stage, (ctx, w, h, _dt, t) => {
      if (w !== bw || h !== bh) layout(w, h);
      ctx.fillStyle = '#22203d'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#00000040'; roundRect(ctx, ox - 12, oy - 6, cols * C + 24, rows * C + 26, 24); ctx.fill();
      ctx.fillStyle = '#14132a'; roundRect(ctx, ox - 12, oy - 12, cols * C + 24, rows * C + 24, 24); ctx.fill();
      if (mirror) {
        ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 3; ctx.setLineDash([6, 10]);
        ctx.beginPath(); ctx.moveTo(w / 2, oy - 4); ctx.lineTo(w / 2, oy + rows * C + 4); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.fillStyle = '#ffffff16';
      for (let i = 0; i < grid.length; i++) if (!grid[i]) { ctx.beginPath(); ctx.arc(ox + (i % cols + 0.5) * C, oy + (Math.floor(i / cols) + 0.5) * C, C * 0.14, 0, Math.PI * 2); ctx.fill(); }
      for (let i = 0; i < grid.length; i++) if (grid[i]) {
        const s = C * 1.9 * (1 + Math.sin(t * 2.4 + i * 1.7) * 0.05);
        ctx.drawImage(glow[grid[i] - 1], ox + (i % cols + 0.5) * C - s / 2, oy + (Math.floor(i / cols) + 0.5) * C - s / 2, s, s);
      }
    });
    const c = cv.canvas;
    let pid = -1, rub = false, lastCell = -1;
    const cellAt = (e: PointerEvent) => {
      const r = c.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - ox) / C), y = Math.floor((e.clientY - r.top - oy) / C);
      return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x;
    };
    const paint = (i: number) => {
      if (i < 0 || i === lastCell) return;
      lastCell = i;
      const v = rub ? 0 : ink + 1, x = i % cols, y = Math.floor(i / cols);
      const spots = mirror ? [i, y * cols + (cols - 1 - x)] : [i];
      let changed = false;
      spots.forEach(j => { if (grid[j] !== v) { grid[j] = v; changed = true; } });
      if (!changed) return;
      if (v) tone(PENTA[(rows - 1 - y) % PENTA.length], 0.35, 'sine', 0.16); else tone(200, 0.08, 'triangle', 0.08);
      buzz(6); save();
    };
    c.addEventListener('pointerdown', e => {
      if (pid !== -1) return;
      const i = cellAt(e); if (i < 0) return;
      pid = e.pointerId; c.setPointerCapture(pid); lastCell = -1;
      rub = erase || grid[i] === ink + 1;
      paint(i);
    });
    c.addEventListener('pointermove', e => { if (e.pointerId === pid) paint(cellAt(e)); });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) pid = -1; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);

    const btns: HTMLElement[] = [];
    const pickTool = (k: number) => { erase = k === INKS.length; if (!erase) ink = k; btns.forEach((b, j) => b.classList.toggle('sel', j === k)); };
    INKS.forEach((col, i) => {
      const b = el('button', 'kb-b pot' + (i === 0 ? ' sel' : ''), bar);
      b.style.background = col; btns.push(b);
      b.addEventListener('click', () => { pickTool(i); sfx.plink(i); });
    });
    const rubber = el('button', 'kb-b', bar, '<svg viewBox="0 0 24 24"><path d="M3 16 13 5l7 6-8 9H7z" fill="#f28cc0" stroke="#4a3f35" stroke-width="1.6" stroke-linejoin="round"/><path d="m8 10 7 6" stroke="#4a3f35" stroke-width="1.6"/></svg>');
    btns.push(rubber);
    rubber.addEventListener('click', () => { pickTool(INKS.length); sfx.tap(); });
    el('span', 'kb-gap', bar);
    const mir = el('button', 'kb-b sel', bar, '🦋');
    mir.addEventListener('click', () => { mirror = !mirror; mir.classList.toggle('sel', mirror); sfx.sparkle(); });
    const bin = el('button', 'kb-b', bar, ICON.trash);
    bin.addEventListener('click', () => { grid.fill(0); save(); sfx.whoosh(); });
    return () => cv.stop();
  },
};
