import type { Game } from '../types';
import { scene } from '../scene';
import { setupCanvas } from './canvas';
import { sfx, tone, PENTA, speak } from '../audio';
import { rand, pick, COLORS, burst, buzz } from '../util';

type Bubble = { x: number; y: number; r: number; vy: number; wob: number; c: string; inside?: string; popped?: number };

const CRITTERS = ['🐟', '🐠', '🦀', '🐌', '🐞', '⭐', '🐥', '🐸'];

export const bubbles: Game = {
  id: 'bubbles',
  name: 'Bubbles',
  guide: 'Bubbles stream up quickly; tap to pop them. The number at the top counts every pop, and every 25 pops there is a celebration. Some bubbles have a little critter inside that floats down. Bubbles speed up a bit as he pops more. Teaches: hand-eye coordination, counting.',
  icon: '🫧',
  color: '#8fd3f0',
  start(stage, api) {
    scene(stage, 'sea');
    const list: Bubble[] = [];
    let spawn = 0, popCount = 0, note = 0;
    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      ctx.clearRect(0, 0, w, h);
      spawn -= dt;
      const fast = Math.min(1, popCount / 60); // a little quicker the more he pops
      if (spawn <= 0 && list.length < 24) {
        spawn = rand(0.14, 0.32) * (1 - fast * 0.3);
        const r = rand(36, 70) * Math.min(1.3, Math.max(0.8, Math.min(w, h) / 700));
        list.push({ x: rand(r, w - r), y: h + r, r, vy: rand(130, 240) * (1 + fast * 0.4), wob: rand(0, 6), c: pick(COLORS).hex, inside: Math.random() < 0.3 ? pick(CRITTERS) : undefined });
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
        const bg = ctx.createRadialGradient(x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.1, x, b.y, b.r);
        bg.addColorStop(0, '#ffffff66'); bg.addColorStop(0.7, b.c + '44'); bg.addColorStop(1, b.c + 'aa');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = b.c; ctx.stroke();
        ctx.fillStyle = '#ffffffcc';
        ctx.beginPath(); ctx.ellipse(x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.22, b.r * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
        if (b.inside) {
          ctx.font = `${b.r * 0.95}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(b.inside, x, b.y + 2);
        }
      }
      // pop counter
      shown += (popCount - shown) * Math.min(1, dt * 10);
      const k = 1 + Math.max(0, bump) * 0.4; bump -= dt * 4;
      ctx.save(); ctx.translate(w / 2, 46); ctx.scale(k, k);
      ctx.font = `bold ${Math.max(30, Math.min(w, h) * 0.06)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = '#1f7fb0'; ctx.fillStyle = '#fff';
      ctx.strokeText(`🫧 ${popCount}`, 0, 0); ctx.fillText(`🫧 ${popCount}`, 0, 0);
      ctx.restore();
    });
    let shown = 0, bump = 0;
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
          popCount++; bump = 1; buzz(8);
          if (popCount % 25 === 0) { api.reward(); speak(String(popCount)); }
          return;
        }
      }
    };
    cv.canvas.addEventListener('pointerdown', down);
    return () => cv.stop();
  },
};
