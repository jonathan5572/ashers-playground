import type { Game } from '../types';
import { el, COLORS, buzz } from '../util';
import { setupCanvas } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { KIT_CSS, ICON } from './kit';

// Spin art: a little wheel rolls around inside a big ring with a pen in it, and draws flower patterns.
// Moving a finger anywhere rolls the wheel; the play button lets it roll by itself.
// The classic spirograph toy (open source web versions exist, such as Inspirograph); our own code.
const TEETH = 96;
const WHEELS = [{ r: 32, d: 0.9 }, { r: 60, d: 0.8 }, { r: 40, d: 0.85 }, { r: 72, d: 0.7 }];
const INKS = ['rainbow', COLORS[0].hex, COLORS[2].hex, COLORS[3].hex, COLORS[4].hex, '#ffffff'];

export const spiro: Game = {
  id: 'spiro',
  name: 'Spin art',
  guide: 'Slide a finger round and round anywhere on the screen: a little wheel rolls inside the big ring and its pen draws a flower pattern. The play button makes the wheel roll by itself. The wheel buttons change the pattern (three, eight, twelve or four petals), the colour pots change the pen (the first one is rainbow), and the bin wipes the board. Patterns stack on top of each other. This is the classic spirograph toy. Teaches: patterns, circles, cause and effect; very calming.',
  icon: '🌀',
  color: '#3d3a6b',
  start(stage) {
    el('style', '', stage, KIT_CSS + `.sp-w svg { width:78%; height:78%; }`);
    const bar = el('div', 'kb', stage);
    let wheel = 0, ink = 0, auto = false, theta = 0, drawn = 0, last: [number, number] | null = null, beat = 0;
    let layer: HTMLCanvasElement | null = null, lc: CanvasRenderingContext2D | null = null, lw = 0, lh = 0;
    let cx = 0, cy = 0, R = 100;

    const pen = (th: number): [number, number, number, number, number] => {
      const k = R / TEETH, r = WHEELS[wheel].r * k, d = WHEELS[wheel].d * r, a = (R - r) / r * th;
      const wx = cx + (R - r) * Math.cos(th), wy = cy + (R - r) * Math.sin(th);
      return [wx + d * Math.cos(a), wy - d * Math.sin(a), wx, wy, a];
    };
    function advance(dth: number) {
      if (!lc) return;
      const target = theta + dth, steps = Math.max(1, Math.ceil(Math.abs(dth) / 0.03));
      for (let i = 1; i <= steps; i++) {
        const th = theta + (target - theta) * i / steps, [x, y] = pen(th);
        if (last) {
          const col = INKS[ink] === 'rainbow' ? `hsl(${(th * 14) % 360} 95% 68%)` : INKS[ink];
          lc.lineCap = 'round';
          lc.strokeStyle = col; lc.globalAlpha = 0.25; lc.lineWidth = Math.max(5, R * 0.03);
          lc.beginPath(); lc.moveTo(last[0], last[1]); lc.lineTo(x, y); lc.stroke();
          lc.globalAlpha = 1; lc.lineWidth = Math.max(2, R * 0.011);
          lc.beginPath(); lc.moveTo(last[0], last[1]); lc.lineTo(x, y); lc.stroke();
        }
        last = [x, y];
      }
      theta = target; drawn += Math.abs(dth);
      if (drawn - beat > Math.PI / 2) { beat = drawn; tone(PENTA[Math.floor(drawn / (Math.PI / 2)) % 8], 0.5, 'sine', 0.07); }
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      const top = 78, bot = bar.offsetHeight + 22;
      if (w !== lw || h !== lh) {
        lw = w; lh = h;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        layer = document.createElement('canvas'); layer.width = w * dpr; layer.height = h * dpr;
        lc = layer.getContext('2d')!; lc.scale(dpr, dpr);
        cx = w / 2; cy = top + (h - top - bot) / 2; R = Math.max(60, Math.min(w - 24, h - top - bot - 8) / 2);
        last = null;
      }
      if (auto) advance(dt * 2.6);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8);
      g.addColorStop(0, '#34315f'); g.addColorStop(1, '#1c1b38');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // the big toothed ring
      ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, R + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 6; ctx.setLineDash([3, (Math.PI * 2 * R) / TEETH - 3]);
      ctx.beginPath(); ctx.arc(cx, cy, R + 1, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (layer) ctx.drawImage(layer, 0, 0, w, h);
      // the rolling wheel and its pen
      const [px, py, wx, wy, a] = pen(theta), r = WHEELS[wheel].r * R / TEETH;
      ctx.fillStyle = '#ffffff14'; ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const b = -a + i * Math.PI / 3; ctx.moveTo(wx - Math.cos(b) * r, wy - Math.sin(b) * r); ctx.lineTo(wx + Math.cos(b) * r, wy + Math.sin(b) * r); }
      ctx.stroke();
      const pulse = 1 + Math.sin(t * 4) * 0.15;
      ctx.fillStyle = INKS[ink] === 'rainbow' ? `hsl(${(theta * 14) % 360} 95% 68%)` : INKS[ink];
      ctx.beginPath(); ctx.arc(px, py, Math.max(7, R * 0.035) * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    });
    const c = cv.canvas;
    let pid = -1, lx = 0, ly = 0;
    c.addEventListener('pointerdown', e => { if (pid !== -1) return; pid = e.pointerId; lx = e.clientX; ly = e.clientY; c.setPointerCapture(pid); });
    c.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const dist = Math.hypot(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
      advance(Math.min(0.5, dist / (R * 0.45)));
    });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) pid = -1; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);

    const playB = el('button', 'kb-b', bar, ICON.play);
    playB.addEventListener('click', () => { auto = !auto; playB.innerHTML = auto ? ICON.pause : ICON.play; sfx.tap(); });
    el('span', 'kb-gap', bar);
    const wheelBtns = WHEELS.map((wh, i) => {
      const rr = 6 + wh.r / 72 * 13;
      const b = el('button', 'kb-b sp-w' + (i === 0 ? ' sel' : ''), bar, `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="#c9c4e8" stroke-width="3" stroke-dasharray="2 3"/><circle cx="${24 + 21 - rr}" cy="24" r="${rr}" fill="#a17be0"/><circle cx="${24 + 21 - rr + rr * 0.5}" cy="24" r="2.6" fill="#fff"/></svg>`);
      b.addEventListener('click', () => { wheel = i; last = null; wheelBtns.forEach((x, j) => x.classList.toggle('sel', j === i)); sfx.plink(i + 2); buzz(8); });
      return b;
    });
    el('span', 'kb-gap', bar);
    const inkBtns = INKS.map((col, i) => {
      const b = el('button', 'kb-b pot' + (i === 0 ? ' sel' : ''), bar);
      b.style.background = col === 'rainbow' ? 'conic-gradient(#ef6461,#f7d046,#6cc070,#55a6e8,#a17be0,#f28cc0,#ef6461)' : col;
      b.addEventListener('click', () => { ink = i; inkBtns.forEach((x, j) => x.classList.toggle('sel', j === i)); sfx.plink(i); });
      return b;
    });
    el('span', 'kb-gap', bar);
    const bin = el('button', 'kb-b', bar, ICON.trash);
    bin.addEventListener('click', () => { lc?.clearRect(0, 0, lw, lh); last = null; sfx.whoosh(); });
    return () => cv.stop();
  },
};
