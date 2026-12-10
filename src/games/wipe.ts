import type { Game } from '../types';
import { el, burst, buzz } from '../util';
import { setupCanvas } from './canvas';
import { slide, sfx } from '../audio';
import { KIT_CSS, ICON } from './kit';
import { PICS, paintPic } from './jigsaw';

// Wipe and see: the picture is hidden under frost, mud, fog or soap. Rub it away with a finger.
// The idea is the "erase" activity in GCompris; only the idea is used, with our own code and pictures.
const COVERS = [
  { a: '#e8f6ff', b: '#bfe3f7', dot: '#ffffff', mark: '❄️' },
  { a: '#9b6b43', b: '#7a5130', dot: '#b98455', mark: '' },
  { a: '#cfd6dd', b: '#aeb8c2', dot: '#e4e9ee', mark: '☁️' },
  { a: '#fdf3ff', b: '#e6d3f7', dot: '#ffffff', mark: '' },
];

export const wipe: Game = {
  id: 'wipe',
  name: 'Wipe and see',
  guide: 'A picture is hidden under frost, mud, fog or soap bubbles. Rub the screen with a finger to wipe it clean and see what is underneath. When nearly all of it is clean the rest clears by itself and a new hidden picture arrives. The circle-arrow button skips to a new picture. The idea comes from the erase activity in GCompris. Teaches: finger control, curiosity, naming what he finds (a nice one to talk about together).',
  icon: '🧽',
  color: '#4fc3c8',
  start(stage, api) {
    el('style', '', stage, KIT_CSS);
    const again = el('button', 'kb-b kb-again', stage, ICON.again);
    let pic: HTMLCanvasElement | null = null, cover: HTMLCanvasElement | null = null, cc: CanvasRenderingContext2D | null = null;
    let bw = 0, bh = 0, idx = Math.floor(Math.random() * PICS.length), cov = Math.floor(Math.random() * COVERS.length), done = 0, alive = true, fade = 1;
    const GX = 20, GY = 14; let clean = new Uint8Array(GX * GY), count = 0, lastSq = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function build(w: number, h: number) {
      bw = w; bh = h; done = 0; fade = 1; clean = new Uint8Array(GX * GY); count = 0;
      pic = document.createElement('canvas'); pic.width = w * dpr; pic.height = h * dpr;
      const pc = pic.getContext('2d')!; pc.scale(dpr, dpr);
      // keep the picture's 4:3 shape, centred, and fill the edges with its own sky and ground
      const ph = Math.max(h, w * 0.75), pw = ph / 0.75;
      pc.translate((w - pw) / 2, (h - ph) / 2); paintPic(pc, pw, ph, PICS[idx % PICS.length]);
      cover = document.createElement('canvas'); cover.width = w * dpr; cover.height = h * dpr;
      cc = cover.getContext('2d')!; cc.scale(dpr, dpr);
      const k = COVERS[cov % COVERS.length], g = cc.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, k.a); g.addColorStop(1, k.b); cc.fillStyle = g; cc.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = ((i * 0.618) % 1) * w, y = ((i * 0.377) % 1) * h, r = 10 + (i % 7) * 7;
        cc.globalAlpha = 0.5; cc.fillStyle = k.dot; cc.beginPath(); cc.arc(x, y, r, 0, Math.PI * 2); cc.fill();
        if (k.mark && i % 6 === 0) { cc.globalAlpha = 0.8; cc.font = `${30 + (i % 4) * 12}px serif`; cc.textAlign = 'center'; cc.fillText(k.mark, x, y); }
      }
      cc.globalAlpha = 1;
    }
    function rub(x: number, y: number, px: number, py: number) {
      if (!cc || done) return;
      const R = Math.max(34, Math.min(bw, bh) * 0.075);
      cc.globalCompositeOperation = 'destination-out'; cc.lineCap = 'round'; cc.lineWidth = R * 2;
      cc.beginPath(); cc.moveTo(px, py); cc.lineTo(x, y); cc.stroke();
      cc.globalCompositeOperation = 'source-over';
      const cw = bw / GX, ch = bh / GY;
      for (let gy = Math.max(0, Math.floor((y - R) / ch)); gy <= Math.min(GY - 1, Math.floor((y + R) / ch)); gy++)
        for (let gx = Math.max(0, Math.floor((x - R) / cw)); gx <= Math.min(GX - 1, Math.floor((x + R) / cw)); gx++)
          if (!clean[gy * GX + gx] && Math.hypot((gx + 0.5) * cw - x, (gy + 0.5) * ch - y) < R) { clean[gy * GX + gx] = 1; count++; }
      const now = performance.now();
      if (now - lastSq > 140) { lastSq = now; slide(500 + Math.random() * 300, 700 + Math.random() * 400, 0.1, 'sine', 0.05); }
      if (count > GX * GY * 0.8) {
        done = now / 1000; sfx.sparkle(); buzz(20);
        setTimeout(() => { if (alive) api.reward(); }, 500);
        setTimeout(() => { if (alive) { idx++; cov++; build(bw, bh); } }, 3800);
      }
    }
    const cv = setupCanvas(stage, (ctx, w, h, dt) => {
      if (w !== bw || h !== bh) build(w, h);
      if (pic) ctx.drawImage(pic, 0, 0, w, h);
      if (done) fade = Math.max(0, fade - dt * 1.6);
      if (cover && fade > 0) { ctx.globalAlpha = fade; ctx.drawImage(cover, 0, 0, w, h); ctx.globalAlpha = 1; }
    });
    const c = cv.canvas;
    let pid = -1, lx = 0, ly = 0;
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', e => { if (pid !== -1) return; pid = e.pointerId; c.setPointerCapture(pid); [lx, ly] = pos(e); rub(lx, ly, lx, ly); });
    c.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const [x, y] = pos(e); rub(x, y, lx, ly); lx = x; ly = y;
      if (Math.random() < 0.06) burst(e.clientX, e.clientY, ['#fff', '#cfeefc'], 2);
    });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) pid = -1; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    again.addEventListener('click', () => { if (done) return; idx++; cov++; sfx.whoosh(); build(bw, bh); });
    return () => { alive = false; cv.stop(); };
  },
};
