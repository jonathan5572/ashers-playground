import type { Game } from '../types';
import { el, COLORS, burst, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide } from '../audio';
import { getLvl, setLvl, KIT_CSS, paintDots } from './kit';
import Matter from 'matter-js';

// Bowling, seen from above. Swipe (or tap where you want it to go) and the ball rolls up the lane.
// Bumpers on both sides mean the ball always stays on the lane. Physics by matter.js (MIT licence),
// which the app already uses; our own code and drawing.
interface Pin { body: Matter.Body; hx: number; hy: number; down: number; x: number; y: number }
const RACKS: [number, number][][] = [
  [[0, 0], [-0.5, 1], [0.5, 1]],
  [[0, 0], [-0.5, 1], [0.5, 1], [-1, 2], [0, 2], [1, 2]],
  [[0, 0], [-0.5, 1], [0.5, 1], [-1, 2], [0, 2], [1, 2], [-1.5, 3], [-0.5, 3], [0.5, 3], [1.5, 3]],
  [[-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [-1, 1], [1, 1], [0, 2], [-2, 2], [2, 2], [-1, 3], [1, 3], [0, 4]],
  [[-1.5, 0], [1.5, 0], [-1.5, 1.2], [1.5, 1.2], [-1.5, 2.4], [1.5, 2.4], [0, 1.2], [0, 3.4]],
];

export const bowling: Game = {
  id: 'bowling',
  name: 'Bowling',
  guide: 'Swipe a finger up the lane (or just tap where the ball should go) and the ball rolls and knocks the pins over. Bumpers along both sides keep the ball on the lane, so every throw hits something. He gets as many throws as he needs; when all the pins are down there is a celebration and a new set of pins, starting with 3 and growing to 10 and some funny shapes. Uses the open source physics library matter.js (MIT). Teaches: aiming, cause and effect, a first feel for angles.',
  icon: '🎳',
  color: '#55a6e8',
  start(stage, api) {
    el('style', '', stage, KIT_CSS);
    const dots = el('div', 'kb-dots', stage);
    const { Engine, Bodies, Body, Composite } = Matter;
    const engine = Engine.create({ gravity: { x: 0, y: 0 } });
    let lvl = getLvl('bowling'), alive = true, bw = 0, bh = 0, x0 = 0, y0 = 0, lw = 0, lh = 0, pr = 10, br = 20;
    let ball: Matter.Body | null = null, pins: Pin[] = [], rolling = 0, wait = false, spin = 0, ballCol: string = COLORS[4].hex;
    const home = () => ({ x: x0 + lw / 2, y: y0 + lh - br - 26 });

    function rack() {
      pins.forEach(p => Composite.remove(engine.world, p.body)); pins = [];
      paintDots(dots, lvl);
      const shape = RACKS[lvl < 3 ? lvl : 2 + (lvl - 2) % (RACKS.length - 2)];
      shape.forEach(([c, r]) => {
        const x = x0 + lw / 2 + c * pr * 2.7, y = y0 + lh * 0.36 - r * pr * 2.4;
        const body = Bodies.circle(x, y, pr, { frictionAir: 0.05, restitution: 0.7, density: 0.0012 });
        Composite.add(engine.world, body); pins.push({ body, hx: x, hy: y, down: 0, x, y });
      });
      wait = false;
    }
    function resetBall() {
      if (!ball) return;
      const h = home(); Body.setPosition(ball, h); Body.setVelocity(ball, { x: 0, y: 0 }); rolling = 0;
      ballCol = COLORS[Math.floor(Math.random() * COLORS.length)].hex;
    }
    function build(w: number, h: number) {
      bw = w; bh = h;
      Composite.clear(engine.world, false); pins = [];
      lh = h - 84 - 14; lw = Math.min(w * 0.88, lh * 0.66, 540); x0 = (w - lw) / 2; y0 = 84;
      pr = lw * 0.052; br = lw * 0.085;
      const wall = (x: number, y: number, ww: number, hh: number) => Bodies.rectangle(x, y, ww, hh, { isStatic: true, restitution: 0.9 });
      Composite.add(engine.world, [wall(x0 - 30, y0 + lh / 2, 60, lh * 3), wall(x0 + lw + 30, y0 + lh / 2, 60, lh * 3), wall(x0 + lw / 2, y0 - 30, lw * 2, 60)]);
      ball = Bodies.circle(0, 0, br, { frictionAir: 0.007, restitution: 0.5, density: 0.006 });
      Composite.add(engine.world, ball); resetBall(); rack();
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== bw || h !== bh) build(w, h);
      Engine.update(engine, 1000 / 60);
      ctx.fillStyle = '#2f3b5c'; ctx.fillRect(0, 0, w, h);
      // lane
      const g = ctx.createLinearGradient(x0, 0, x0 + lw, 0); g.addColorStop(0, '#e9c48d'); g.addColorStop(0.5, '#f5d9a8'); g.addColorStop(1, '#e9c48d');
      ctx.fillStyle = g; roundRect(ctx, x0, y0, lw, lh + 40, 18); ctx.fill();
      ctx.strokeStyle = '#d6ad74'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 1; i < 7; i++) { ctx.moveTo(x0 + lw * i / 7, y0); ctx.lineTo(x0 + lw * i / 7, y0 + lh + 40); }
      ctx.stroke();
      ctx.fillStyle = '#c9925a';
      for (let i = -2; i <= 2; i++) { const ax = x0 + lw / 2 + i * lw * 0.15, ay = y0 + lh * 0.66 + Math.abs(i) * lw * 0.05; ctx.beginPath(); ctx.moveTo(ax, ay - 12); ctx.lineTo(ax + 8, ay + 8); ctx.lineTo(ax - 8, ay + 8); ctx.fill(); }
      // bumpers
      for (const bx of [x0 - 16, x0 + lw]) { ctx.fillStyle = '#ef6461'; roundRect(ctx, bx, y0 - 4, 16, lh + 50, 8); ctx.fill(); ctx.fillStyle = '#ffffff55'; roundRect(ctx, bx + 3, y0, 4, lh + 40, 2); ctx.fill(); }
      // pins
      let standing = 0;
      pins.forEach((p, i) => {
        if (!p.down) {
          p.x = p.body.position.x; p.y = p.body.position.y;
          if (Math.hypot(p.x - p.hx, p.y - p.hy) > pr * 1.1) {
            p.down = t; Composite.remove(engine.world, p.body);
            tone(300 + (i % 5) * 70, 0.18, 'triangle', 0.22); buzz(10);
            const r = cv.canvas.getBoundingClientRect(); burst(r.left + p.x, r.top + p.y, ['#fff', '#ef6461'], 5);
          } else standing++;
        }
        const age = p.down ? t - p.down : 0; if (age > 0.6) return;
        const s = 1 - age / 0.6;
        ctx.globalAlpha = s;
        ctx.fillStyle = '#00000030'; ctx.beginPath(); ctx.arc(p.x + 3, p.y + 5, pr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, pr * (1 + age), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ef6461'; ctx.lineWidth = pr * 0.28; ctx.beginPath(); ctx.arc(p.x, p.y, pr * 0.55 * (1 + age), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      });
      // ball
      if (ball) {
        const { x, y } = ball.position, sp = Math.hypot(ball.velocity.x, ball.velocity.y);
        spin += sp * 0.03;
        const idle = !rolling && !wait ? Math.sin(t * 4) * 3 : 0;
        ctx.fillStyle = '#00000035'; ctx.beginPath(); ctx.arc(x + 4, y + 7, br, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ballCol; ctx.beginPath(); ctx.arc(x, y + idle, br, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff55'; ctx.beginPath(); ctx.arc(x - br * 0.35, y + idle - br * 0.4, br * 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#00000066';
        for (let k = 0; k < 3; k++) { const a = spin + k * 0.9; ctx.beginPath(); ctx.arc(x + Math.cos(a) * br * 0.42, y + idle + Math.sin(a) * br * 0.42, br * 0.13, 0, Math.PI * 2); ctx.fill(); }
        if (rolling) {
          rolling += dt;
          if ((sp < 0.35 && rolling > 0.4) || rolling > 5 || y > y0 + lh + br * 2) {
            if (!standing && !wait) {
              wait = true; sfx.sparkle();
              setTimeout(() => { if (alive) api.reward(); }, 200);
              lvl++; setLvl('bowling', lvl);
              setTimeout(() => { if (alive) { resetBall(); rack(); } }, 2400);
              rolling = 0; Body.setVelocity(ball, { x: 0, y: 0 });
            } else if (!wait) {
              // the pins that are still up stay where they ended, and the ball comes back
              pins.forEach(p => { if (!p.down) { p.hx = p.body.position.x; p.hy = p.body.position.y; Body.setVelocity(p.body, { x: 0, y: 0 }); } });
              resetBall(); sfx.whoosh();
            }
          }
        }
      }
    });
    const c = cv.canvas;
    let pid = -1, sx = 0, sy = 0;
    c.addEventListener('pointerdown', e => { if (pid !== -1 || rolling || wait) return; pid = e.pointerId; c.setPointerCapture(pid); sx = e.clientX; sy = e.clientY; });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid) return; pid = -1;
      if (!ball || rolling || wait) return;
      const r = c.getBoundingClientRect();
      let dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 24) { dx = e.clientX - r.left - ball.position.x; dy = e.clientY - r.top - ball.position.y; }
      if (dy > -10) { dx = dx * 0.3; dy = -100; }
      const L = Math.hypot(dx, dy), ax = Math.max(-0.6, Math.min(0.6, dx / L)), speed = Math.max(11, lh * 0.024);
      Body.setVelocity(ball, { x: ax * speed, y: -Math.sqrt(1 - ax * ax) * speed });
      rolling = 0.001; slide(180, 90, 0.7, 'triangle', 0.15); buzz(8);
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    return () => { alive = false; cv.stop(); };
  },
};
