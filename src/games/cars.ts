// The car he builds in the garage. Shared by the garage (side view) and the racing game (top-down view).
import { roundRect } from './canvas';
import { shade } from '../util';

export type CarSpec = { body: number; color: string; wheels: number; spoiler: number; driver: string; stickers: { e: string; x: number; y: number }[] };
export const BODY_COLORS = ['#ef6461', '#f6a04d', '#f7d046', '#6cc070', '#55a6e8', '#a17be0', '#f28cc0', '#2b2f3a', '#ffffff'];
export const DRIVERS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🐯', '🐨'];

export function loadCar(): CarSpec {
  try { const s = JSON.parse(localStorage.getItem('ap-car') || ''); if (s && typeof s.body === 'number') return s; } catch { /* */ }
  return { body: 0, color: '#ef6461', wheels: 0, spoiler: 0, driver: '🐶', stickers: [] };
}
export function saveCar(c: CarSpec) { try { localStorage.setItem('ap-car', JSON.stringify(c)); } catch { /* */ } }

/** Top-down car pointing along +x, centered at 0,0, about `L` long. */
export function drawCarTop(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, L: number, c: { color: string; body?: number; driver?: string; spoiler?: number }, lift = 0) {
  const W = L * (c.body === 1 ? 0.6 : c.body === 2 ? 0.5 : 0.55);
  ctx.save(); ctx.translate(x, y);
  // shadow grows apart from the car when it jumps
  ctx.fillStyle = `rgba(0,0,0,${0.22 - lift * 0.1})`;
  ctx.save(); ctx.rotate(ang); roundRect(ctx, -L / 2 + 4 + lift * 14, -W / 2 + 6 + lift * 18, L, W, W * 0.35); ctx.fill(); ctx.restore();
  ctx.rotate(ang); ctx.scale(1 + lift * 0.35, 1 + lift * 0.35);
  // wheels
  ctx.fillStyle = '#2b2420';
  for (const [wx, wy] of [[-L * 0.3, -W / 2], [L * 0.28, -W / 2], [-L * 0.3, W / 2], [L * 0.28, W / 2]]) { roundRect(ctx, wx - L * 0.1, wy - W * 0.12, L * 0.2, W * 0.24, 3); ctx.fill(); }
  // body with light from the top
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
  g.addColorStop(0, shade(c.color, 1.25)); g.addColorStop(0.5, c.color); g.addColorStop(1, shade(c.color, 0.8));
  ctx.fillStyle = g; roundRect(ctx, -L / 2, -W / 2, L, W, W * 0.38); ctx.fill();
  ctx.strokeStyle = shade(c.color, 0.65); ctx.lineWidth = 2; ctx.stroke();
  if (c.body === 2) { ctx.fillStyle = '#fff'; ctx.fillRect(-L / 2 + 4, -W * 0.08, L - 8, W * 0.16); }
  // windscreen and roof
  ctx.fillStyle = '#bfe8fb'; roundRect(ctx, L * 0.05, -W * 0.36, L * 0.18, W * 0.72, 5); ctx.fill();
  ctx.fillStyle = shade(c.color, 1.1); roundRect(ctx, -L * 0.22, -W * 0.34, L * 0.28, W * 0.68, 6); ctx.fill();
  if (c.spoiler) { ctx.fillStyle = '#2b2f3a'; roundRect(ctx, -L / 2 - 4, -W * 0.48, L * 0.1, W * 0.96, 3); ctx.fill(); }
  // headlights
  ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(L / 2 - 4, -W * 0.3, W * 0.09, 0, 7); ctx.arc(L / 2 - 4, W * 0.3, W * 0.09, 0, 7); ctx.fill();
  if (c.driver) {
    ctx.rotate(-ang);
    ctx.font = `${W * 0.62}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(c.driver, 0, 0);
  }
  ctx.restore();
}
