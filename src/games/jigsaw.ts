import type { Game } from '../types';
import { el, rand, shuffle, burst, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON, paintDots } from './kit';

// Jigsaw puzzles with real knobbly pieces. The pictures are painted in code, so there is an endless supply.
// A faint copy of the picture sits on the board so he can see where each piece lives.
type Item = [string, number, number, number]; // emoji, x, y (0..1), size (part of height)
export interface Pic { sky: [string, string]; ground?: [string, number]; hills?: string; items: Item[] }
export const PICS: Pic[] = [
  { sky: ['#8fd3f0', '#e6f7fd'], ground: ['#7bc46a', 0.66], hills: '#a5db8c', items: [['☀️', .86, .16, .2], ['☁️', .3, .14, .18], ['🌳', .1, .5, .38], ['🚜', .38, .64, .42], ['🐄', .76, .72, .26], ['🐓', .56, .88, .14]] },
  { sky: ['#9ad8f5', '#eefaff'], ground: ['#3fa7d6', 0.55], items: [['☀️', .14, .16, .18], ['☁️', .7, .14, .2], ['🏝️', .86, .48, .22], ['⛵', .4, .42, .46], ['🐳', .72, .8, .3], ['🐟', .2, .84, .16]] },
  { sky: ['#1d2a5b', '#4a3a86'], items: [['🌙', .14, .2, .2], ['⭐', .32, .12, .08], ['⭐', .62, .1, .07], ['⭐', .9, .52, .08], ['⭐', .1, .52, .07], ['🪐', .8, .26, .28], ['🌍', .16, .8, .24], ['🛸', .78, .78, .2], ['🚀', .44, .52, .5]] },
  { sky: ['#bfe6a8', '#eef8d8'], ground: ['#5aa64e', 0.76], hills: '#8fca78', items: [['🌴', .12, .46, .52], ['🌴', .9, .5, .46], ['🦜', .72, .2, .18], ['🐒', .3, .24, .2], ['🦁', .5, .64, .46], ['🌺', .28, .9, .12]] },
  { sky: ['#ffd39a', '#fff3da'], ground: ['#c9a26b', 0.72], hills: '#e0bd84', items: [['☀️', .2, .15, .16], ['🌋', .84, .46, .42], ['🌴', .1, .52, .4], ['🦕', .44, .56, .56], ['🦖', .76, .82, .24], ['🥚', .16, .88, .12]] },
  { sky: ['#43b3df', '#1b6fa3'], ground: ['#f1d79a', 0.84], items: [['🐟', .76, .18, .16], ['🐠', .28, .32, .3], ['🐙', .7, .54, .4], ['🐢', .24, .7, .24], ['🐚', .52, .92, .12], ['🦀', .86, .9, .14]] },
  { sky: ['#a9dcf5', '#f1faff'], ground: ['#9aa7b8', 0.76], items: [['☁️', .2, .14, .2], ['🚁', .56, .18, .22], ['🏠', .14, .52, .36], ['🏢', .82, .42, .5], ['🚦', .6, .6, .2], ['🚒', .38, .74, .42]] },
  { sky: ['#9ad8f5', '#fdf3d7'], ground: ['#7bc46a', 0.88], hills: '#a5db8c', items: [['🌈', .64, .32, .5], ['✈️', .2, .14, .2], ['🎈', .3, .44, .32], ['🪁', .84, .62, .24], ['🐦', .52, .66, .14], ['🏡', .5, .86, .22]] },
];
const SIZES = [[2, 2], [3, 2], [3, 2], [3, 3], [3, 3], [4, 3], [4, 3], [4, 3], [4, 4], [4, 4], [5, 4]];

export function paintPic(c: CanvasRenderingContext2D, W: number, H: number, p: Pic) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.sky[0]); g.addColorStop(1, p.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (p.ground) {
    const gy = p.ground[1] * H;
    if (p.hills) {
      c.fillStyle = p.hills;
      c.beginPath(); c.ellipse(W * 0.25, gy + H * 0.06, W * 0.4, H * 0.16, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(W * 0.8, gy + H * 0.08, W * 0.36, H * 0.2, 0, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = p.ground[0];
    c.beginPath(); c.moveTo(0, gy);
    for (let i = 0; i <= 8; i++) c.lineTo(W * i / 8, gy + Math.sin(i * 1.7) * H * 0.012);
    c.lineTo(W, H); c.lineTo(0, H); c.fill();
    // little marks so plain ground pieces still look different from each other
    c.fillStyle = '#ffffff40';
    for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(((i * 0.618) % 1) * W, gy + (((i * 0.37) % 1) * 0.9 + 0.08) * (H - gy), H * (0.008 + (i % 3) * 0.006), 0, Math.PI * 2); c.fill(); }
  }
  c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [e, x, y, s] of p.items) { c.font = `${s * H}px serif`; c.fillText(e, x * W, y * H); }
}

interface Piece { c: number; r: number; x: number; y: number; hx: number; hy: number; placed: boolean; img: HTMLCanvasElement; pop: number }

const css = KIT_CSS + `
.jg-again { position:absolute; right:calc(var(--safe-r) + 14px); bottom:calc(var(--safe-b) + 14px); z-index:3; }
`;

export const jigsaw: Game = {
  id: 'jigsaw',
  name: 'Jigsaw puzzles',
  guide: 'Drag each piece onto the board; it clicks into place when it is close to the right spot (pieces never need turning). A faint copy of the picture shows where things go. Starts with 4 big pieces and slowly grows to 20; a new picture every time. The circle-arrow button gives a new puzzle; pressing it three times makes the puzzles easier. Based on the classic jigsaw (open source examples: Headbreaker, ISC licence), with our own code and pictures. Teaches: spatial reasoning, patience, part and whole.',
  icon: '🧩',
  color: '#55a6e8',
  start(stage, api) {
    el('style', '', stage, css);
    let lvl = getLvl('jigsaw'), picIdx = Math.floor(rand(0, PICS.length)), alive = true;
    let pieces: Piece[] = [], pic: HTMLCanvasElement | null = null;
    let bx = 0, by = 0, bw = 0, bh = 0, cw = 0, ch = 0, cols = 2, rows = 2, builtW = 0, builtH = 0, done = 0;
    let held: Piece | null = null, ox = 0, oy = 0, pid = -1;
    const dots = el('div', 'kb-dots', stage);
    const again = el('button', 'kb-b jg-again', stage, ICON.again);

    function edge(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sign: number, m: number) {
      if (!sign) { c.lineTo(x1, y1); return; }
      const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = uy * sign, ny = -ux * sign;
      const P = (t: number, o: number): [number, number] => [x0 + ux * (L / 2 + t * m) + nx * o * m, y0 + uy * (L / 2 + t * m) + ny * o * m];
      c.lineTo(...P(-0.13, 0));
      c.bezierCurveTo(...P(-0.05, 0.05), ...P(-0.24, 0.23), ...P(0, 0.25));
      c.bezierCurveTo(...P(0.24, 0.23), ...P(0.05, 0.05), ...P(0.13, 0));
      c.lineTo(x1, y1);
    }

    function build(w: number, h: number) {
      builtW = w; builtH = h; done = 0; held = null; pid = -1;
      [cols, rows] = SIZES[Math.min(lvl, SIZES.length - 1)];
      paintDots(dots, lvl);
      const top = 84, land = w > h;
      if (land) { bh = Math.min(h - top - 24, (w * 0.46) * 0.75); bw = bh / 0.75; bx = (w - bw) / 2; by = top + (h - top - bh) / 2 - 6; }
      else { bw = Math.min(w - 24, (h * 0.46) / 0.75); bh = bw * 0.75; bx = (w - bw) / 2; by = top + 8; }
      cw = bw / cols; ch = bh / rows;
      const dpr = Math.min(window.devicePixelRatio || 1, 2), m = Math.min(cw, ch), pad = Math.ceil(m * 0.3);
      pic = document.createElement('canvas'); pic.width = Math.round(bw * dpr); pic.height = Math.round(bh * dpr);
      const pc = pic.getContext('2d')!; pc.scale(dpr, dpr); paintPic(pc, bw, bh, PICS[picIdx % PICS.length]);
      // which way each knob points
      const V = Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, () => (Math.random() < 0.5 ? 1 : -1)));
      const Hh = Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, () => (Math.random() < 0.5 ? 1 : -1)));
      pieces = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const img = document.createElement('canvas'); img.width = Math.round((cw + pad * 2) * dpr); img.height = Math.round((ch + pad * 2) * dpr);
        const g = img.getContext('2d')!; g.scale(dpr, dpr); g.translate(pad, pad);
        g.beginPath(); g.moveTo(0, 0);
        edge(g, 0, 0, cw, 0, r === 0 ? 0 : -Hh[r - 1][c], m);
        edge(g, cw, 0, cw, ch, c === cols - 1 ? 0 : V[r][c], m);
        edge(g, cw, ch, 0, ch, r === rows - 1 ? 0 : Hh[r][c], m);
        edge(g, 0, ch, 0, 0, c === 0 ? 0 : -V[r][c - 1], m);
        g.closePath();
        g.save(); g.clip(); g.drawImage(pic, -c * cw, -r * ch, bw, bh); g.restore();
        g.lineWidth = 2.5; g.strokeStyle = '#ffffffd0'; g.stroke();
        g.lineWidth = 1; g.strokeStyle = '#00000050'; g.stroke();
        pieces.push({ c, r, x: 0, y: 0, hx: bx + c * cw, hy: by + r * ch, placed: false, img, pop: 0 });
      }
      // scatter the loose pieces beside (or under) the board
      const order = shuffle(pieces);
      order.forEach((p, i) => {
        if (land) {
          const left = i % 2 === 0, x0 = left ? 8 : bx + bw + pad, x1 = left ? bx - pad - cw : w - cw - 8;
          const per = Math.ceil(order.length / 2), k = Math.floor(i / 2), span = h - top - ch - 12;
          p.x = rand(Math.min(x0, x1), Math.max(x0, x1)); p.y = top + (per > 1 ? span * k / (per - 1) : span / 2) + rand(-8, 8);
        } else {
          const y0 = Math.min(by + bh + pad, h - ch - 12);
          p.x = 8 + (w - cw - 16) * (order.length > 1 ? i / (order.length - 1) : 0.5) + rand(-6, 6); p.y = rand(y0, h - ch - 12);
        }
        p.x = Math.max(4, Math.min(w - cw - 4, p.x)); p.y = Math.max(top - 10, Math.min(h - ch - 4, p.y));
      });
      pieces = order;
      (pieces as any).pad = pad;
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== builtW || h !== builtH) build(w, h);
      if (!pic) return;
      const pad = (pieces as any).pad as number;
      ctx.fillStyle = '#efe2c8'; ctx.fillRect(0, 0, w, h);
      // board tray
      ctx.fillStyle = '#00000018'; roundRect(ctx, bx - 10, by - 4, bw + 20, bh + 22, 22); ctx.fill();
      ctx.fillStyle = '#fffaf0'; roundRect(ctx, bx - 10, by - 10, bw + 20, bh + 20, 22); ctx.fill();
      ctx.globalAlpha = done ? 1 : 0.2; ctx.drawImage(pic, bx, by, bw, bh); ctx.globalAlpha = 1;
      if (!done) {
        ctx.strokeStyle = '#4a3f3522'; ctx.lineWidth = 2; ctx.beginPath();
        for (let c = 1; c < cols; c++) { ctx.moveTo(bx + c * cw, by); ctx.lineTo(bx + c * cw, by + bh); }
        for (let r = 1; r < rows; r++) { ctx.moveTo(bx, by + r * ch); ctx.lineTo(bx + bw, by + r * ch); }
        ctx.stroke();
        const draw = (p: Piece) => {
          p.pop = Math.max(0, p.pop - dt * 3);
          const lift = p === held ? 1.06 : 1 + p.pop * 0.12, W2 = (cw + pad * 2) * lift, H2 = (ch + pad * 2) * lift;
          if (!p.placed) { ctx.shadowColor = '#00000040'; ctx.shadowBlur = p === held ? 22 : 8; ctx.shadowOffsetY = p === held ? 12 : 4; }
          ctx.drawImage(p.img, p.x + cw / 2 - W2 / 2, p.y + ch / 2 - H2 / 2, W2, H2);
          ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        };
        pieces.filter(p => p.placed).forEach(draw);
        pieces.filter(p => !p.placed && p !== held).forEach(draw);
        if (held) draw(held);
      } else {
        // a soft shine sweeps over the finished picture
        const k = ((t - done) * 0.9) % 2;
        ctx.save(); roundRect(ctx, bx, by, bw, bh, 4); ctx.clip();
        const g = ctx.createLinearGradient(bx + (k - 0.4) * bw, 0, bx + k * bw, 0);
        g.addColorStop(0, '#fff0'); g.addColorStop(0.5, '#fff7'); g.addColorStop(1, '#fff0');
        ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh); ctx.restore();
      }
    });
    const c = cv.canvas;
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.addEventListener('pointerdown', e => {
      if (held || done) return;
      const { x, y } = pos(e);
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        if (!p.placed && x > p.x - 10 && x < p.x + cw + 10 && y > p.y - 10 && y < p.y + ch + 10) {
          held = p; pid = e.pointerId; ox = x - p.x; oy = y - p.y; c.setPointerCapture(pid);
          pieces.splice(i, 1); pieces.push(p);
          tone(PENTA[4], 0.1, 'triangle', 0.14); buzz(8);
          break;
        }
      }
    });
    c.addEventListener('pointermove', e => {
      if (!held || e.pointerId !== pid) return;
      const { x, y } = pos(e); held.x = x - ox; held.y = y - oy;
    });
    const up = (e: PointerEvent) => {
      if (!held || e.pointerId !== pid) return;
      const p = held; held = null; pid = -1;
      const { w, h } = cv.size();
      if (Math.hypot(p.x - p.hx, p.y - p.hy) < Math.min(cw, ch) * 0.42) {
        p.x = p.hx; p.y = p.hy; p.placed = true; p.pop = 1;
        sfx.plink(pieces.filter(q => q.placed).length); buzz(15);
        const r = c.getBoundingClientRect(); burst(r.left + p.hx + cw / 2, r.top + p.hy + ch / 2, undefined, 6);
        if (pieces.every(q => q.placed)) {
          done = performance.now() / 1000;
          api.reward();
          lvl++; setLvl('jigsaw', lvl); picIdx++; restarts = 0;
          setTimeout(() => { if (alive) build(w, h); }, 3200);
        }
      } else {
        p.x = Math.max(4, Math.min(w - cw - 4, p.x)); p.y = Math.max(70, Math.min(h - ch - 4, p.y));
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    let restarts = 0;
    again.addEventListener('click', () => {
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('jigsaw', lvl); restarts = 0; }
      picIdx++; sfx.whoosh();
      const { w, h } = cv.size(); build(w, h);
    });
    return () => { alive = false; cv.stop(); };
  },
};
