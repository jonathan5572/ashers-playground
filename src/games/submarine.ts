import type { Game } from '../types';
import { el, pick, rand, shuffle, burst, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { getLvl, setLvl, KIT_CSS, paintDots } from './kit';

// Little submarine: it swims to wherever the finger is. Find all the treasure on the sea bed.
// Each dive goes deeper and darker, and the submarine's lamp lights the way.
// The idea is the submarine activity in GCompris; only the idea is used, with our own code and drawing.
const LOOT = ['💎', '👑', '🐚', '⭐', '🔑', '🏺', '🪙', '💍', '⚓'];
const FISH = ['🐟', '🐠', '🐡', '🐙', '🦑', '🐢', '🦀', '🐬'];
interface T { x: number; y: number; e: string; got: number; ph: number }
interface F { x: number; y: number; e: string; v: number; s: number }
interface Bub { x: number; y: number; r: number }

export const submarine: Game = {
  id: 'submarine',
  name: 'Submarine',
  guide: 'Touch or drag anywhere and the little yellow submarine swims there. Bump into the treasures to collect them; the row at the top shows what is still to find. When he has them all there is a celebration and the submarine dives deeper, where it is darker and the lamp on the front lights the way. Fish swim past and dart away when he gets close. Nothing can hurt the submarine. The idea comes from the submarine activity in GCompris. Teaches: steering, searching, light and dark.',
  icon: '🤿',
  color: '#2f9fcf',
  start(stage, api) {
    el('style', '', stage, KIT_CSS);
    const dots = el('div', 'kb-dots', stage); dots.style.top = 'calc(var(--safe-t) + 12px)';
    let lvl = getLvl('submarine'), alive = true, bw = 0, bh = 0, won = 0;
    const sub = { x: 0, y: 0, tx: 0, ty: 0, face: 1, tilt: 0 };
    let loot: T[] = [], fish: F[] = [], bubs: Bub[] = [], dark: HTMLCanvasElement | null = null, prop = 0;

    function build(w: number, h: number, keep = false) {
      bw = w; bh = h; won = 0;
      paintDots(dots, lvl);
      if (!keep) { sub.x = sub.tx = w / 2; sub.y = sub.ty = h * 0.35; }
      const n = Math.min(4 + Math.floor(lvl / 2), 8), pool = shuffle(LOOT);
      loot = [];
      for (let i = 0; i < n; i++) {
        let x = 0, y = 0, tries = 0;
        do { x = rand(50, w - 50); y = i % 3 === 2 ? rand(150, h * 0.6) : rand(h * 0.62, h - 60); } while (++tries < 40 && (loot.some(l => Math.hypot(l.x - x, l.y - y) < 90) || Math.hypot(sub.x - x, sub.y - y) < 130));
        loot.push({ x, y, e: pool[i % pool.length], got: 0, ph: rand(0, 6) });
      }
      fish = Array.from({ length: 5 }, () => ({ x: rand(0, w), y: rand(130, h - 120), e: pick(FISH), v: rand(18, 45) * (Math.random() < 0.5 ? -1 : 1), s: rand(0.7, 1.2) }));
      dark = document.createElement('canvas'); dark.width = Math.ceil(w / 4); dark.height = Math.ceil(h / 4);
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== bw || h !== bh) build(w, h);
      const depth = Math.min(lvl, 6) / 6, U = Math.max(0.7, Math.min(1.3, Math.min(w, h) / 600));
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, depth < 0.5 ? '#6fd0ea' : '#2f8fc0'); g.addColorStop(1, depth < 0.5 ? '#1f7fb0' : '#134f7c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // light rays, sand and weeds
      ctx.fillStyle = '#ffffff12';
      for (let i = 0; i < 5; i++) { const x = w * (0.1 + i * 0.2) + Math.sin(t * 0.4 + i) * 30; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x - 60, h); ctx.lineTo(x - 170, h); ctx.fill(); }
      ctx.fillStyle = '#e8c47e'; ctx.beginPath(); ctx.moveTo(0, h);
      for (let i = 0; i <= 10; i++) ctx.lineTo(w * i / 10, h - 38 - Math.sin(i * 1.3) * 14);
      ctx.lineTo(w, h); ctx.fill();
      ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = ((i * 0.618 + 0.07) % 1) * w, hh = 60 + (i % 4) * 28;
        ctx.strokeStyle = i % 2 ? '#3f9a5a' : '#57b56f'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, h - 30);
        ctx.quadraticCurveTo(x + Math.sin(t * 1.3 + i) * 22, h - 30 - hh / 2, x + Math.sin(t * 1.3 + i + 1) * 30, h - 30 - hh); ctx.stroke();
      }
      // fish
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      fish.forEach(f => {
        const near = Math.hypot(f.x - sub.x, f.y - sub.y) < 130;
        f.x += f.v * dt * (near ? 4 : 1); f.y += Math.sin(t * 2 + f.x * 0.01) * 12 * dt;
        if (f.x < -60) f.x = w + 50; if (f.x > w + 60) f.x = -50;
        ctx.save(); ctx.translate(f.x, f.y); if (f.v > 0) ctx.scale(-1, 1); ctx.font = `${44 * f.s * U}px serif`; ctx.fillText(f.e, 0, 0); ctx.restore();
      });
      // treasure
      loot.forEach(l => {
        if (l.got) { const a = t - l.got; if (a > 0.5) return; ctx.fillStyle = '#000'; ctx.globalAlpha = 1 - a * 2; ctx.font = `${50 * U * (1 + a * 2)}px serif`; ctx.fillText(l.e, l.x, l.y - a * 80); ctx.globalAlpha = 1; return; }
        const s = 46 * U * (1 + Math.sin(t * 3 + l.ph) * 0.06);
        ctx.fillStyle = `rgba(255,240,170,${0.25 + Math.sin(t * 3 + l.ph) * 0.1})`; ctx.beginPath(); ctx.arc(l.x, l.y, s * 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000'; ctx.font = `${s}px serif`; ctx.fillText(l.e, l.x, l.y);
        if (!won && Math.hypot(l.x - sub.x, l.y - sub.y) < 58 * U) {
          l.got = t; sfx.plink(loot.filter(q => q.got).length + 2); buzz(15);
          const r = cv.canvas.getBoundingClientRect(); burst(r.left + l.x, r.top + l.y, ['#f7d046', '#fff', '#8fd3f0'], 8);
          if (loot.every(q => q.got)) {
            won = t;
            setTimeout(() => { if (alive) api.reward(); }, 400);
            lvl++; setLvl('submarine', lvl);
            setTimeout(() => { if (alive) build(bw, bh, true); }, 2800);
          }
        }
      });
      // submarine swims toward the finger
      const dx = sub.tx - sub.x, dy = sub.ty - sub.y, d = Math.hypot(dx, dy);
      sub.x += dx * Math.min(1, dt * 2.6); sub.y += dy * Math.min(1, dt * 2.6);
      if (Math.abs(dx) > 6) sub.face = dx > 0 ? 1 : -1;
      sub.tilt += (Math.max(-0.3, Math.min(0.3, dy / 300)) - sub.tilt) * Math.min(1, dt * 5);
      prop += dt * (4 + d * 0.15);
      if (Math.random() < dt * (3 + d * 0.05)) bubs.push({ x: sub.x - sub.face * 52 * U, y: sub.y, r: rand(3, 8) });
      bubs = bubs.filter(b => b.y > -20);
      ctx.strokeStyle = '#ffffff99'; ctx.lineWidth = 2;
      bubs.forEach(b => { b.y -= (40 + b.r * 8) * dt; b.x += Math.sin(t * 5 + b.r) * 14 * dt; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); });
      const bob = Math.sin(t * 2) * 4;
      ctx.save(); ctx.translate(sub.x, sub.y + bob); ctx.scale(sub.face * U, U); ctx.rotate(sub.tilt);
      ctx.fillStyle = '#9aa7b8'; ctx.save(); ctx.translate(-56, 0); ctx.scale(1, Math.cos(prop)); roundRect(ctx, -5, -20, 10, 40, 5); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#e0a92b'; roundRect(ctx, -12, -44, 26, 24, 8); ctx.fill();
      ctx.fillStyle = '#9aa7b8'; roundRect(ctx, 0, -62, 7, 22, 3); ctx.fill(); roundRect(ctx, 0, -62, 20, 7, 3); ctx.fill();
      ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.ellipse(0, 0, 54, 32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0a92b'; ctx.beginPath(); ctx.ellipse(0, 8, 50, 22, 0, 0.1, Math.PI - 0.1); ctx.fill();
      ctx.fillStyle = '#ffffff66'; ctx.beginPath(); ctx.ellipse(-8, -18, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
      for (const wx of [-22, 6]) { ctx.fillStyle = '#4a6b8a'; ctx.beginPath(); ctx.arc(wx, -2, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#bfe6f8'; ctx.beginPath(); ctx.arc(wx, -2, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.arc(wx - 3, -5, 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#fff7c2'; ctx.beginPath(); ctx.arc(46, 4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // the deep is dark, and the lamp lights a patch of it
      if (depth > 0 && dark) {
        const dc = dark.getContext('2d')!, k = 0.25;
        dc.globalCompositeOperation = 'source-over'; dc.clearRect(0, 0, dark.width, dark.height);
        dc.fillStyle = `rgba(4,16,40,${0.2 + depth * 0.5})`; dc.fillRect(0, 0, dark.width, dark.height);
        dc.globalCompositeOperation = 'destination-out';
        const lx = (sub.x + sub.face * 70 * U) * k, ly = (sub.y + bob) * k, R = 210 * U * k;
        const rg = dc.createRadialGradient(lx, ly, R * 0.25, lx, ly, R); rg.addColorStop(0, '#000'); rg.addColorStop(1, '#0000');
        dc.fillStyle = rg; dc.beginPath(); dc.arc(lx, ly, R, 0, Math.PI * 2); dc.fill();
        // treasure twinkles a little even in the dark, so it can always be found
        loot.forEach(l => { if (!l.got) { const tr = 34 * U * k; const tg = dc.createRadialGradient(l.x * k, l.y * k, 0, l.x * k, l.y * k, tr); tg.addColorStop(0, `rgba(0,0,0,${0.5 + Math.sin(t * 3 + l.ph) * 0.3})`); tg.addColorStop(1, '#0000'); dc.fillStyle = tg; dc.beginPath(); dc.arc(l.x * k, l.y * k, tr, 0, Math.PI * 2); dc.fill(); } });
        ctx.drawImage(dark, 0, 0, w, h);
      }
      // what is still to find
      const S = Math.min(38, (w - 180) / loot.length), sx0 = w / 2 - (loot.length - 1) * S / 2;
      ctx.fillStyle = '#ffffff30'; roundRect(ctx, sx0 - S * 0.7, 34, (loot.length - 1) * S + S * 1.4, S * 1.25, S * 0.6); ctx.fill();
      ctx.fillStyle = '#000';
      loot.forEach((l, i) => { ctx.globalAlpha = l.got ? 1 : 0.28; ctx.font = `${S * 0.78}px serif`; ctx.fillText(l.e, sx0 + i * S, 34 + S * 0.66); });
      ctx.globalAlpha = 1;
    });
    const c = cv.canvas;
    const aim = (e: PointerEvent) => { const r = c.getBoundingClientRect(); sub.tx = e.clientX - r.left; sub.ty = Math.max(110, Math.min(bh - 50, e.clientY - r.top)); };
    let pid = -1;
    c.addEventListener('pointerdown', e => { if (pid !== -1) return; pid = e.pointerId; c.setPointerCapture(pid); aim(e); tone(PENTA[2], 0.15, 'sine', 0.1); });
    c.addEventListener('pointermove', e => { if (e.pointerId === pid) aim(e); });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) pid = -1; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    return () => { alive = false; cv.stop(); };
  },
};
