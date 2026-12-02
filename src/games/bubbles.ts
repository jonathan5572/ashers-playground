import type { Game } from '../types';
import { setupCanvas } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { rand, pick, COLORS, burst } from '../util';

type Bubble = { x: number; y: number; r: number; vy: number; wob: number; c: string; inside?: string; popped?: number };

const CRITTERS = ['🐟', '🐠', '🦀', '🐌', '🐞', '⭐', '🐥', '🐸'];

export const bubbles: Game = {
  id: 'bubbles',
  name: 'Bubbles',
  guide: 'Tap bubbles to pop them. Some have a little critter inside that floats down. Teaches: hand-eye coordination; calm play.',
  icon: '🫧',
  color: '#8fd3f0',
  start(stage, api) {
    const list: Bubble[] = [];
    let spawn = 0, popCount = 0, note = 0;
    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      // calm sea gradient
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#d9f1fb'); g.addColorStop(1, '#8fd3f0');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // seaweed
      ctx.strokeStyle = '#6cc07088'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const bx = (i + 0.5) * w / 7;
        ctx.beginPath(); ctx.moveTo(bx, h);
        ctx.quadraticCurveTo(bx + Math.sin(t + i) * 30, h - 80, bx + Math.sin(t * 1.3 + i) * 20, h - 140 - (i % 3) * 30);
        ctx.stroke();
      }
      spawn -= dt;
      if (spawn <= 0 && list.length < 14) {
        spawn = rand(0.4, 0.9);
        const r = rand(36, 70) * Math.min(1.3, Math.max(0.8, Math.min(w, h) / 700));
        list.push({ x: rand(r, w - r), y: h + r, r, vy: rand(40, 85), wob: rand(0, 6), c: pick(COLORS).hex, inside: Math.random() < 0.3 ? pick(CRITTERS) : undefined });
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (b.popped !== undefined) {
          b.popped += dt;
          if (b.inside) {
            // the critter floats down gently after its bubble pops
            b.y += 60 * dt;
            ctx.globalAlpha = Math.max(0, 1 - b.popped / 1.5);
            ctx.font = `${b.r * 1.1}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(b.inside, b.x, b.y);
            ctx.globalAlpha = 1;
          }
          if (b.popped > 1.5) list.splice(i, 1);
          continue;
        }
        b.y -= b.vy * dt;
        const x = b.x + Math.sin(t * 1.5 + b.wob) * 12;
        if (b.y < -b.r) { list.splice(i, 1); continue; }
        ctx.fillStyle = b.c + '55';
        ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = b.c; ctx.stroke();
        ctx.fillStyle = '#ffffffcc';
        ctx.beginPath(); ctx.ellipse(x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.22, b.r * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
        if (b.inside) {
          ctx.font = `${b.r * 0.95}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(b.inside, x, b.y + 2);
        }
      }
    });
    const down = (e: PointerEvent) => {
      const r = cv.canvas.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (b.popped !== undefined) continue;
        const bx = b.x + Math.sin(performance.now() / 1000 * 1.5 + b.wob) * 12;
        if (Math.hypot(px - bx, py - b.y) < b.r + 18) {
          b.popped = 0; b.x = bx;
          sfx.pop();
          tone(PENTA[note++ % PENTA.length], 0.3, 'sine', 0.15, 0.05);
          burst(e.clientX, e.clientY, [b.c, '#ffffff'], 10);
          popCount++;
          if (popCount % 15 === 0) api.reward();
          return;
        }
      }
    };
    cv.canvas.addEventListener('pointerdown', down);
    return () => cv.stop();
  },
};
