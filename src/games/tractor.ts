import type { Game } from '../types';
import { rand, pick, buzz, shade } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// Drive the tractor with a finger. Animals that it passes start following in a line;
// drive into the pen and they go home. Bring everybody home before the sun sets.
type Animal = { e: string; x: number; y: number; vx: number; vy: number; state: 'wander' | 'follow' | 'home'; idx: number; t: number; hop: number };
const KINDS = ['🐄', '🐑', '🐖', '🐔', '🐐', '🦆'];
const SOUND: Record<string, [number, number]> = { '🐄': [180, 120], '🐑': [420, 360], '🐖': [300, 220], '🐔': [900, 700], '🐐': [500, 380], '🦆': [600, 450] };

export const tractor: Game = {
  id: 'tractor',
  name: 'Tractor round-up',
  guide: 'Animals have wandered out of the pen. Press and drag a finger to drive the little tractor; it drives toward the finger. Drive close to an animal and it starts following the tractor in a line. Drive into the fenced pen with the open gate and the followers go inside. When everyone is home it is a party, and the next round has more animals. There is no timer and no way to lose. Teaches: steering, planning a route, counting.',
  icon: '🚜',
  color: '#6cc070',
  start(stage, api) {
    let level = 0;
    try { level = Number(localStorage.getItem('ap-lvl-tractor') || 0); } catch { /* */ }
    let W = 0, H = 0, U = 1;
    const tr = { x: 0, y: 0, a: 0, v: 0 };
    let aim: { x: number; y: number } | null = null, trail: { x: number; y: number }[] = [];
    let animals: Animal[] = [], party = 0, followers = 0, touched = false;
    const deco: { x: number; y: number; k: number }[] = [];
    const puffs: { x: number; y: number; r: number; a: number }[] = [];
    const hearts: { x: number; y: number; t: number }[] = [];
    let pen = { x: 0, y: 0, w: 0, h: 0 };

    function layout(w: number, h: number) {
      W = w; H = h; U = Math.min(w, h) / 600;
      pen = { x: w - Math.max(200, w * 0.24) - 20, y: 80, w: Math.max(200, w * 0.24), h: Math.max(170, h * 0.3) };
      deco.length = 0;
      for (let i = 0; i < 18; i++) {
        const x = rand(30, w - 30), y = rand(90, h - 30);
        if (x > pen.x - 40 && y < pen.y + pen.h + 40) continue;
        if (Math.hypot(x - w * 0.14, y - h * 0.82) < 130 * U) continue;
        deco.push({ x, y, k: i % 3 });
      }
    }
    function round() {
      const n = Math.min(8, 3 + level);
      animals = Array.from({ length: n }, (_, i) => ({
        e: level < 1 ? '🐄' : pick(KINDS.slice(0, Math.min(KINDS.length, 2 + level))),
        x: rand(60, W * 0.6), y: rand(140, H - 60), vx: 0, vy: 0, state: 'wander' as const, idx: i, t: rand(0, 5), hop: 0,
      }));
      tr.x = W * 0.3; tr.y = H * 0.55; tr.a = 0; trail = []; followers = 0;
    }

    let first = true;
    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (first || w !== W || h !== H) { layout(w, h); if (first) { round(); setTimeout(() => speak('Bring the animals home!'), 600); } first = false; }
      const sun = Math.min(1, party / 3);
      // grass, mowed stripes, a little pond and some trees
      ctx.fillStyle = '#9fd67f'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#95cf75'; for (let x = -h; x < w; x += 90) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 45, h); ctx.lineTo(x + 45 + h, 0); ctx.lineTo(x + h, 0); ctx.fill(); }
      ctx.fillStyle = '#5fb6e0'; ctx.beginPath(); ctx.ellipse(w * 0.14, h * 0.82, 90 * U, 50 * U, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8fd0f0'; ctx.beginPath(); ctx.ellipse(w * 0.14 - 20 * U, h * 0.82 - 12 * U, 40 * U, 16 * U, 0, 0, 7); ctx.fill();
      for (const d of deco) {
        if (d.k === 0) { ctx.fillStyle = '#00000020'; ctx.beginPath(); ctx.ellipse(d.x + 8, d.y + 10, 36 * U, 18 * U, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4f9a54'; ctx.beginPath(); ctx.arc(d.x, d.y, 32 * U, 0, 7); ctx.fill(); ctx.fillStyle = '#6cc070'; ctx.beginPath(); ctx.arc(d.x - 10 * U, d.y - 10 * U, 16 * U, 0, 7); ctx.fill(); }
        else if (d.k === 1) { ctx.fillStyle = '#e8c870'; roundRect(ctx, d.x - 26 * U, d.y - 18 * U, 52 * U, 36 * U, 10 * U); ctx.fill(); ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(d.x - 20 * U, d.y); ctx.lineTo(d.x + 20 * U, d.y); ctx.stroke(); }
        else { ctx.fillStyle = ['#ef6461', '#f7d046', '#fff'][Math.floor(d.x) % 3]; for (let a = 0; a < 5; a++) { ctx.beginPath(); ctx.arc(d.x + Math.cos(a * 1.26) * 6, d.y + Math.sin(a * 1.26) * 6, 5, 0, 7); ctx.fill(); } }
      }
      // the pen: dirt floor, barn, fence with an open gate at the bottom-left corner
      ctx.fillStyle = '#d9b98a'; roundRect(ctx, pen.x, pen.y, pen.w, pen.h, 18); ctx.fill();
      ctx.fillStyle = '#c99b6b'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(pen.x + 30 + (k * 53) % (pen.w - 60), pen.y + 40 + (k * 37) % (pen.h - 60), 5, 0, 7); ctx.fill(); }
      const bx = pen.x + pen.w - 70 * U, by = pen.y + 8;
      ctx.fillStyle = '#c84b3c'; roundRect(ctx, bx - 40 * U, by + 30 * U, 100 * U, 70 * U, 6); ctx.fill();
      ctx.fillStyle = '#a63a2e'; ctx.beginPath(); ctx.moveTo(bx - 50 * U, by + 34 * U); ctx.lineTo(bx + 10 * U, by - 4 * U); ctx.lineTo(bx + 70 * U, by + 34 * U); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(bx - 6 * U, by + 56 * U, 32 * U, 44 * U); ctx.strokeStyle = '#c84b3c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx - 6 * U, by + 56 * U); ctx.lineTo(bx + 26 * U, by + 100 * U); ctx.moveTo(bx + 26 * U, by + 56 * U); ctx.lineTo(bx - 6 * U, by + 100 * U); ctx.stroke();
      const gate = Math.min(pen.w, pen.h) * 0.45;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pen.x + gate, pen.y + pen.h); ctx.lineTo(pen.x + pen.w, pen.y + pen.h); ctx.lineTo(pen.x + pen.w, pen.y); ctx.lineTo(pen.x, pen.y); ctx.lineTo(pen.x, pen.y + pen.h - gate); ctx.stroke();
      ctx.strokeStyle = '#a06c48'; ctx.lineWidth = 3; ctx.stroke();
      // a flag that waves at the gate
      ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.moveTo(pen.x + gate, pen.y + pen.h); ctx.lineTo(pen.x + gate, pen.y + pen.h - 50); ctx.lineTo(pen.x + gate + 28 + Math.sin(t * 6) * 4, pen.y + pen.h - 42); ctx.lineTo(pen.x + gate, pen.y + pen.h - 34); ctx.fill();

      // drive toward the finger
      if (aim) {
        const dx = aim.x - tr.x, dy = aim.y - tr.y, d = Math.hypot(dx, dy);
        if (d > 20) {
          const want = Math.atan2(dy, dx);
          let da = want - tr.a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          tr.a += Math.max(-1, Math.min(1, da)) * dt * 4;
          tr.v = Math.min(260 * U + 60, tr.v + dt * 500);
        } else tr.v *= 0.85;
      } else tr.v *= 0.9;
      tr.x = Math.max(30, Math.min(w - 30, tr.x + Math.cos(tr.a) * tr.v * dt));
      tr.y = Math.max(90, Math.min(h - 30, tr.y + Math.sin(tr.a) * tr.v * dt));
      if (tr.v > 20) {
        const last = trail[0];
        if (!last || Math.hypot(last.x - tr.x, last.y - tr.y) > 6) { trail.unshift({ x: tr.x, y: tr.y }); if (trail.length > 400) trail.pop(); }
        if (Math.random() < 0.3) puffs.push({ x: tr.x - Math.cos(tr.a) * 20 * U, y: tr.y - Math.sin(tr.a) * 20 * U - 18 * U, r: 6, a: 0.6 });
        if (Math.random() < 0.06) tone(rand(70, 90), 0.1, 'triangle', 0.05);
      }
      const inPen = (x: number, y: number) => x > pen.x + 10 && x < pen.x + pen.w - 10 && y > pen.y + 10 && y < pen.y + pen.h - 10;

      // animals
      for (const an of animals) {
        an.t += dt;
        if (an.state === 'wander') {
          if (Math.random() < dt * 0.6) { const a = rand(0, 7); an.vx = Math.cos(a) * 30 * U; an.vy = Math.sin(a) * 30 * U; }
          an.x = Math.max(40, Math.min(pen.x - 40 > 200 ? w - 40 : w - 40, an.x + an.vx * dt)); an.y = Math.max(110, Math.min(h - 40, an.y + an.vy * dt));
          if (inPen(an.x, an.y)) { an.x = pen.x - 30; }
          if (Math.hypot(an.x - tr.x, an.y - tr.y) < 80 * U + 30) {
            an.state = 'follow'; an.idx = followers++; an.hop = 1;
            const [a, b] = SOUND[an.e] || [300, 200]; slide(a, b, 0.4, 'triangle', 0.18); buzz(10);
          }
        } else if (an.state === 'follow') {
          const p = trail[Math.min(trail.length - 1, 10 + an.idx * 9)];
          if (p) { an.x += (p.x - an.x) * Math.min(1, dt * 6); an.y += (p.y - an.y) * Math.min(1, dt * 6); }
          if (inPen(tr.x, tr.y)) {
            an.state = 'home'; an.vx = 0; an.vy = 0; an.hop = 1;
            an.x = rand(pen.x + 40, pen.x + pen.w - 120 * U); an.y = rand(pen.y + 50, pen.y + pen.h - 30);
            hearts.push({ x: an.x, y: an.y - 30, t: 0 });
            tone(PENTA[(animals.filter(a => a.state === 'home').length % 7) + 3], 0.3, 'triangle', 0.22);
          }
        } else {
          if (Math.random() < dt * 0.4) { an.vx = rand(-15, 15) * U; an.vy = rand(-10, 10) * U; }
          an.x = Math.max(pen.x + 30, Math.min(pen.x + pen.w - 110 * U, an.x + an.vx * dt)); an.y = Math.max(pen.y + 40, Math.min(pen.y + pen.h - 25, an.y + an.vy * dt));
        }
        an.hop = Math.max(0, an.hop - dt * 2);
      }
      if (animals.every(a => a.state !== 'follow')) followers = 0;
      if (animals.length && animals.every(a => a.state === 'home') && party === 0) {
        party = 0.001; speak('Everybody is home!'); api.reward();
        level++; try { localStorage.setItem('ap-lvl-tractor', String(level)); } catch { /* */ }
      }
      if (party > 0) { party += dt; if (party > 4) { party = 0; round(); } }

      // draw animals (sorted by y), tractor, puffs and hearts
      const things: { y: number; draw: () => void }[] = animals.map(an => ({
        y: an.y, draw: () => {
          const bob = Math.abs(Math.sin(an.t * (an.state === 'follow' ? 10 : 3))) * (an.state === 'follow' ? 6 : 2) + an.hop * 20 + (party > 0 ? Math.abs(Math.sin(party * 8 + an.idx)) * 14 : 0);
          ctx.fillStyle = '#00000025'; ctx.beginPath(); ctx.ellipse(an.x, an.y + 16 * U, 22 * U, 8 * U, 0, 0, 7); ctx.fill();
          ctx.font = `${52 * U + 6}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
          ctx.save(); ctx.translate(an.x, an.y - bob); if ((an.state === 'follow' ? Math.cos(tr.a) : an.vx) > 0) ctx.scale(-1, 1); ctx.fillText(an.e, 0, 0); ctx.restore();
        },
      }));
      things.push({ y: tr.y, draw: () => drawTractor(ctx, tr.x, tr.y, tr.a, U, t, tr.v) });
      things.sort((a, b) => a.y - b.y).forEach(d => d.draw());
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.y -= 30 * dt; p.r += 14 * dt; p.a -= dt; if (p.a <= 0) { puffs.splice(i, 1); continue; } ctx.fillStyle = `rgba(255,255,255,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      for (let i = hearts.length - 1; i >= 0; i--) { const p = hearts[i]; p.t += dt; if (p.t > 1.2) { hearts.splice(i, 1); continue; } ctx.globalAlpha = 1 - p.t / 1.2; ctx.fillStyle = '#000'; ctx.font = `${30 * U + 8}px system-ui`; ctx.fillText('❤️', p.x, p.y - p.t * 50); ctx.globalAlpha = 1; }
      // count of animals still out
      const out = animals.filter(a => a.state !== 'home').length;
      ctx.font = `bold ${Math.max(26, 36 * U)}px system-ui`; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#3f7a35'; ctx.fillStyle = '#fff';
      const label = `${animals[0]?.e ?? ''} ${animals.length - out} / ${animals.length}`;
      ctx.strokeText(label, w / 2, 44); ctx.fillText(label, w / 2, 44);
      if (party > 0) { ctx.fillStyle = `rgba(255,180,90,${sun * 0.25})`; ctx.fillRect(0, 0, w, h); }
      if (!touched) { ctx.fillStyle = '#000'; ctx.font = `${60 * U}px system-ui`; const k = (t * 0.5) % 1; ctx.fillText('👆', tr.x + 60 * U + k * 120 * U, tr.y + 50 * U); }
    });

    let pid = -1;
    const at = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); aim = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.canvas.addEventListener('pointerdown', e => { pid = e.pointerId; cv.canvas.setPointerCapture(pid); at(e); touched = true; sfx.tap(); });
    cv.canvas.addEventListener('pointermove', e => { if (e.pointerId === pid) at(e); });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) { pid = -1; aim = null; } };
    cv.canvas.addEventListener('pointerup', up); cv.canvas.addEventListener('pointercancel', up);
    return () => cv.stop();
  },
};

function drawTractor(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, U: number, t: number, v: number) {
  const s = U * 1.1 + 0.2;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#00000028'; ctx.beginPath(); ctx.ellipse(4, 26 * s, 50 * s, 14 * s, 0, 0, 7); ctx.fill();
  ctx.rotate(a); ctx.scale(s, s);
  const shake = v > 20 ? Math.sin(t * 40) * 0.8 : 0;
  ctx.translate(0, shake);
  // big back wheels, small front wheels (seen from above)
  ctx.fillStyle = '#2b2420';
  roundRect(ctx, -34, -34, 30, 14, 5); ctx.fill(); roundRect(ctx, -34, 20, 30, 14, 5); ctx.fill();
  roundRect(ctx, 16, -26, 18, 9, 4); ctx.fill(); roundRect(ctx, 16, 17, 18, 9, 4); ctx.fill();
  ctx.fillStyle = '#4a3f35'; for (let k = -30; k < -6; k += 6) { ctx.fillRect(k, -34, 2, 14); ctx.fillRect(k, 20, 2, 14); }
  // body and bonnet
  const g = ctx.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, shade('#6cc070', 1.25)); g.addColorStop(1, shade('#6cc070', 0.8));
  ctx.fillStyle = g; roundRect(ctx, -30, -20, 72, 40, 12); ctx.fill();
  ctx.strokeStyle = '#3f8a45'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#4f9a54'; for (let k = 0; k < 3; k++) ctx.fillRect(14 + k * 8, -14, 4, 28);
  // cab roof and the exhaust
  ctx.fillStyle = '#f7d046'; roundRect(ctx, -28, -18, 30, 36, 8); ctx.fill();
  ctx.fillStyle = '#fff6'; roundRect(ctx, -24, -14, 10, 28, 4); ctx.fill();
  ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.arc(8, -12, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(42, -12, 4, 0, 7); ctx.arc(42, 12, 4, 0, 7); ctx.fill();
  ctx.restore();
}
