import type { Game } from '../types';
import { setupCanvas, roundRect, cloud } from './canvas';
import { sfx, tone, PENTA, speak } from '../audio';
import { rand, pick, COLORS } from '../util';

type Thing = { kind: 'star' | 'balloon' | 'bird'; x: number; y: number; c: string; got?: number; wob: number };

/** Endless sky: drag anywhere to steer the plane, fly through stars and balloons. */
export const plane: Game = {
  id: 'plane',
  name: 'Plane',
  guide: 'Hold and drag up or down to steer the plane through stars and balloons. The number at the top counts everything caught, with a cheer every 20. Nothing can go wrong. Teaches: steering and hand-eye coordination; calm play.',
  icon: '✈️',
  color: '#8fd3f0',
  start(stage, api) {
    let py = 0.45, target = 0.45, worldX = 0, spawn = 0, got = 0, note = 0;
    const things: Thing[] = [];
    const clouds = Array.from({ length: 9 }, () => ({ x: rand(0, 1600), y: rand(0.05, 0.75), s: rand(0.7, 1.8), d: rand(0.3, 1) }));
    const trail: { x: number; y: number; a: number }[] = [];

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      const u = Math.max(0.7, Math.min(1.5, Math.min(w, h * 1.4) / 800));
      const speed = 160 * u;
      worldX += speed * dt;
      py += (target - py) * Math.min(1, dt * 3);
      const px = w * 0.28, pyy = py * h;
      const tilt = (target - py) * 1.2;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#7cc3ec'); sky.addColorStop(1, '#fde8d0');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

      // far clouds
      clouds.forEach(c => {
        let x = (c.x - worldX * c.d * 0.5) % (w + 400); if (x < -300) x += w + 400;
        ctx.fillStyle = `rgba(255,255,255,${0.5 + c.d * 0.4})`;
        cloud(ctx, x - 100, c.y * h, c.s * u);
      });
      // sea and islands far below
      const seaY = h * 0.9;
      ctx.fillStyle = '#6fb8e0'; ctx.fillRect(0, seaY, w, h - seaY);
      ctx.fillStyle = '#ffffff55';
      for (let x = -(worldX * 0.6 % 60); x < w; x += 60) ctx.fillRect(x, seaY + 12, 26, 3);
      const islandGap = 700 * u;
      for (let i = Math.floor(worldX * 0.6 / islandGap) - 1; i < Math.floor(worldX * 0.6 / islandGap) + 3; i++) {
        const ix = i * islandGap - worldX * 0.6 + (Math.abs(Math.sin(i * 7.3)) * 300 * u);
        ctx.fillStyle = '#f3d9a4'; ctx.beginPath(); ctx.ellipse(ix, seaY + 4, 90 * u, 16 * u, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#6cc070'; ctx.beginPath(); ctx.ellipse(ix, seaY - 6 * u, 60 * u, 18 * u, 0, Math.PI, 0); ctx.fill();
      }

      // spawn stars, balloons, friendly birds
      spawn -= dt;
      if (spawn <= 0) {
        spawn = rand(0.7, 1.4);
        const r = Math.random();
        things.push({ kind: r < 0.6 ? 'star' : r < 0.85 ? 'balloon' : 'bird', x: w + 60, y: rand(0.12, 0.78) * h, c: pick(COLORS).hex, wob: rand(0, 6) });
      }
      for (let i = things.length - 1; i >= 0; i--) {
        const o = things[i];
        o.x -= (o.kind === 'bird' ? speed * 0.6 : speed) * dt;
        const y = o.y + Math.sin(t * 2 + o.wob) * 10 * u;
        if (o.x < -80) { things.splice(i, 1); continue; }
        if (o.got !== undefined) {
          o.got += dt;
          if (o.got > 0.6) { things.splice(i, 1); continue; }
        } else if (Math.hypot(o.x - px, y - pyy) < 70 * u) {
          o.got = 0;
          if (o.kind === 'bird') { sfx.boing(); }
          else {
            tone(PENTA[note++ % PENTA.length], 0.4, 'triangle', 0.25);
            got++; bump = 1;
            if (got % 20 === 0) { api.reward(); speak(String(got)); }
          }
        }
        const k = o.got === undefined ? 1 : 1 + o.got * 2;
        ctx.save(); ctx.translate(o.x, y); ctx.scale(k, k);
        ctx.globalAlpha = o.got === undefined ? 1 : Math.max(0, 1 - o.got / 0.6);
        if (o.kind === 'star') star(ctx, 0, 0, 26 * u, '#f7d046');
        else if (o.kind === 'balloon') {
          ctx.strokeStyle = '#4a3f3588'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 30 * u); ctx.quadraticCurveTo(8, 50 * u, 0, 70 * u); ctx.stroke();
          ctx.fillStyle = o.c; ctx.beginPath(); ctx.ellipse(0, 0, 24 * u, 30 * u, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff8'; ctx.beginPath(); ctx.ellipse(-8 * u, -10 * u, 6 * u, 9 * u, -0.4, 0, 7); ctx.fill();
        } else {
          ctx.scale(-1, 1);
          ctx.font = `${44 * u}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐦', 0, 0);
        }
        ctx.restore();
      }

      // trail of little puffs
      trail.push({ x: px - 70 * u, y: pyy + 4 * u, a: 0.7 });
      trail.forEach(p => { p.x -= speed * dt; p.a -= dt * 0.9; });
      while (trail.length && trail[0].a <= 0) trail.shift();
      trail.forEach(p => { ctx.fillStyle = `rgba(255,255,255,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, 7 * u, 0, 7); ctx.fill(); });

      drawPlane(ctx, px, pyy, u, tilt, t);
      // how many he has caught
      bump = Math.max(0, bump - dt * 4);
      ctx.save(); ctx.translate(w / 2, 46); ctx.scale(1 + bump * 0.4, 1 + bump * 0.4);
      ctx.font = `bold ${Math.max(30, 40 * u)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = '#2f7fb8'; ctx.fillStyle = '#fff';
      ctx.strokeText(`⭐ ${got}`, 0, 0); ctx.fillText(`⭐ ${got}`, 0, 0);
      ctx.restore();
    });
    let bump = 0;

    const steer = (e: PointerEvent) => {
      const r = cv.canvas.getBoundingClientRect();
      target = Math.max(0.12, Math.min(0.8, (e.clientY - r.top) / r.height));
    };
    let held = false;
    cv.canvas.addEventListener('pointerdown', e => { held = true; steer(e); sfx.whoosh(); });
    cv.canvas.addEventListener('pointermove', e => { if (held) steer(e); });
    cv.canvas.addEventListener('pointerup', () => { held = false; });
    cv.canvas.addEventListener('pointercancel', () => { held = false; });
    return () => cv.stop();
  },
};

function drawPlane(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, tilt: number, t: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3) * 3 * u);
  ctx.rotate(Math.max(-0.35, Math.min(0.35, tilt)));
  ctx.scale(u, u);
  ctx.fillStyle = '#d94f4c'; // tail
  ctx.beginPath(); ctx.moveTo(-62, -4); ctx.lineTo(-78, -40); ctx.lineTo(-56, -40); ctx.lineTo(-36, -6); ctx.fill();
  ctx.fillStyle = '#fffaf0'; // body
  roundRect(ctx, -72, -18, 140, 38, 19); ctx.fill();
  ctx.fillStyle = '#55a6e8'; // nose
  ctx.beginPath(); ctx.arc(62, 1, 19, -Math.PI / 2, Math.PI / 2); ctx.fill();
  ctx.fillStyle = '#ef6461'; // wing
  roundRect(ctx, -18, 2, 52, 16, 8); ctx.fill();
  ctx.fillStyle = '#9fd6f5'; // windows
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-40 + i * 22, -5, 6, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#4a3f35'; ctx.lineWidth = 4; // propeller
  const p = Math.sin(t * 40) * 22;
  ctx.beginPath(); ctx.moveTo(82, 1 - p); ctx.lineTo(82, 1 + p); ctx.stroke();
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  ctx.fillStyle = c;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e9b52c'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
}
