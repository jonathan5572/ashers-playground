import type { Game } from '../types';
import { rand, shuffle } from '../util';
import { setupCanvas, roundRect, cloud } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// A digger you drive with your finger: the bucket follows the finger, scoops dirt,
// and tips it into the dump truck. Buried treasures pop out as the hole gets deeper.
const TREASURE = ['🦴', '💎', '🪙', '⭐', '🐚', '🦖', '🥚', '👑', '🔑', '🐌'];
const NAMES: Record<string, string> = { '🦴': 'A bone!', '💎': 'A jewel!', '🪙': 'A coin!', '⭐': 'A star!', '🐚': 'A shell!', '🦖': 'A dinosaur!', '🥚': 'An egg!', '👑': 'A crown!', '🔑': 'A key!', '🐌': 'A snail!' };
const N = 140; // dirt columns

export const construction: Game = {
  id: 'construction',
  name: 'Digger',
  guide: 'He drives a digger with one finger: the bucket follows his finger. Push it down into the dirt to scoop, then lift it over the red dump truck and it tips the dirt in. When the truck is full it toots and drives off to empty, then comes back. Treasures (bones, jewels, coins, a dinosaur) are buried in the dirt and pop out when he digs deep enough. Find them all and the dirt refills with new treasures. Teaches: hand control, cause and effect, persistence.',
  icon: '🚜',
  color: '#f7c234',
  start(stage, api) {
    const depth = new Array(N).fill(0); // how deep each column is dug, in fractions of the dirt height
    let load = 0, truck = 0, truckX = 0, truckAway = 0, aim = { x: 0.3, y: 0.45 }, bucket = { x: 0.3, y: 0.45 };
    let touched = false, refill = 0, scoopSound = 0, round = 0;
    type T = { e: string; x: number; d: number; found: number };
    let treasures: T[] = [];
    const bits: { x: number; y: number; vx: number; vy: number; into: boolean }[] = [];
    const shelf: string[] = [];

    function bury() {
      const es = shuffle(TREASURE).slice(0, 4);
      const slots = shuffle([0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92]).slice(0, 4);
      treasures = es.map((e, i) => ({ e, x: slots[i], d: rand(0.25, 0.75), found: -1 }));
    }
    bury();
    setTimeout(() => { if (!touched) speak('Dig for treasure!'); }, 1200);

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      const gy = h * 0.6, bot = h * 0.95, dirtH = bot - gy;
      const z0 = w * 0.03, z1 = w * 0.47; // the dig zone
      const colX = (i: number) => z0 + (i + 0.5) / N * (z1 - z0);
      const colOf = (x: number) => Math.floor((x - z0) / (z1 - z0) * N);
      const surf = (i: number) => gy + depth[Math.max(0, Math.min(N - 1, i))] * dirtH;
      const sx = w * 0.6, sy = gy - Math.min(h * 0.17, w * 0.12); // the digger's shoulder
      const L = Math.max(w * 0.27, h * 0.25);
      const U = Math.min(w, h) / 600;
      const bw = Math.max(46, L * 0.24); // bucket width
      const truckHome = w * 0.84, bedW = Math.min(w * 0.2, 240 * U * 1.2), bedTop = gy - bedW * 0.55;
      if (!truckX) truckX = truckHome;

      // sky and hills
      const sky = ctx.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, '#9fd8f5'); sky.addColorStop(1, '#e9f6fb');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, gy);
      ctx.fillStyle = '#ffffffcc'; cloud(ctx, w * 0.1 + (t * 6) % (w * 0.3), h * 0.16, 1.3 * U * 1.4); cloud(ctx, w * 0.6, h * 0.1, 1.5 * U * 1.4);
      ctx.fillStyle = '#b5dc9f'; ctx.beginPath(); ctx.ellipse(w * 0.75, gy, w * 0.4, h * 0.12, 0, Math.PI, 0); ctx.fill();
      // ground outside the dig zone
      ctx.fillStyle = '#8fc77c'; ctx.fillRect(0, gy - 6, w, 12);
      ctx.fillStyle = '#c99b6b'; ctx.fillRect(0, gy, w, h - gy);
      ctx.fillStyle = '#b8875a'; ctx.fillRect(0, gy + dirtH * 0.5, w, h);

      // refilling with fresh dirt after a round
      if (refill > 0) { refill = Math.max(0, refill - dt); for (let i = 0; i < N; i++) depth[i] = Math.max(0, depth[i] - dt * 0.6); }

      // dug-out hole: draw the open air down to the surface
      ctx.fillStyle = '#6e4a2e';
      ctx.beginPath(); ctx.moveTo(z0, gy);
      for (let i = 0; i < N; i++) ctx.lineTo(colX(i), surf(i));
      ctx.lineTo(z1, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3c25';
      ctx.beginPath(); ctx.moveTo(z0, gy);
      for (let i = 0; i < N; i++) ctx.lineTo(colX(i), gy + (surf(i) - gy) * 0.35);
      ctx.lineTo(z1, gy); ctx.closePath(); ctx.fill();
      // pebbles in the dirt
      ctx.fillStyle = '#a77d55';
      for (let k = 0; k < 24; k++) { const px = z0 + ((k * 97) % 100) / 100 * (z1 - z0), py = gy + ((k * 53) % 100) / 100 * dirtH; if (py > surf(colOf(px)) + 6) { ctx.beginPath(); ctx.arc(px, py, 4 * U, 0, 7); ctx.fill(); } }

      // treasures peek out when the dirt above them is nearly gone, and pop when uncovered
      const ts = 54 * U * 1.2;
      treasures.forEach(tr => {
        const x = z0 + tr.x * (z1 - z0), y = gy + tr.d * dirtH;
        if (tr.found < 0) {
          const s = surf(colOf(x));
          if (s > y - ts * 0.9) {
            ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, s + ts * 0.25); ctx.clip();
            ctx.font = `${ts}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(tr.e, x, y + Math.sin(t * 6) * 2); ctx.restore();
          }
          if (s > y - ts * 0.1) {
            tr.found = 0; shelf.push(tr.e);
            [0, 2, 4, 7].forEach((n, k) => tone(PENTA[n + 2], 0.25, 'triangle', 0.22, k * 0.07));
            speak(NAMES[tr.e] || 'Treasure!');
            if (treasures.every(q => q.found >= 0)) setTimeout(() => {
              speak('You found them all!'); api.reward();
              setTimeout(() => { refill = 2; round++; bury(); }, 1500);
            }, 1200);
          }
        } else if (tr.found < 1) {
          tr.found += dt * 0.9;
          const k = tr.found, i = shelf.indexOf(tr.e);
          const tx = w * 0.5 - (shelf.length - 1) * 30 * U + i * 60 * U, ty = 40;
          ctx.font = `${ts * (1 + Math.sin(k * Math.PI) * 0.6)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(tr.e, x + (tx - x) * k, y + (ty - y) * k - Math.sin(k * Math.PI) * 120 * U);
        }
      });
      // twinkles show where something is buried
      treasures.forEach(tr => { if (tr.found < 0) {
        const x = z0 + tr.x * (z1 - z0), s = surf(colOf(x)), k = (Math.sin(t * 3 + tr.x * 20) + 1) / 2;
        ctx.fillStyle = `rgba(255,240,170,${0.35 + k * 0.6})`;
        for (const [ox, oy, r] of [[-14, -10, 5], [10, -18, 4], [2, -4, 3]]) { ctx.beginPath(); ctx.arc(x + ox * U, s + oy * U, r * U * (0.7 + k * 0.6), 0, 7); ctx.fill(); }
      } });
      // found treasures sit on a shelf at the top
      treasures.forEach(tr => { if (tr.found >= 1) {
        const i = shelf.indexOf(tr.e);
        ctx.font = `${44 * U * 1.2}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tr.e, w * 0.5 - (shelf.length - 1) * 30 * U + i * 60 * U, 40);
      } });
      if (refill > 0 && shelf.length) shelf.length = 0;

      // the dump truck: drives away when full, comes back empty
      if (truck >= 1 && truckAway === 0) { truckAway = 0.0001; sfx.toot(); api.reward(); }
      if (truckAway > 0) {
        truckAway += dt;
        if (truckAway < 2) truckX = truckHome + (truckAway / 2) ** 2 * w * 0.4;
        else if (truckAway < 2.2) { truck = 0; truckX = w * 1.3; }
        else if (truckAway < 4.2) truckX = w * 1.3 - (1 - (1 - (truckAway - 2.2) / 2) ** 2) * (w * 1.3 - truckHome);
        else { truckAway = 0; truckX = truckHome; }
      }
      drawTruck(ctx, truckX, gy, bedW, truck);

      // the bucket chases the finger, but can't reach further than the arm
      let tx = aim.x * w, ty = aim.y * h;
      const dx = tx - sx, dy = ty - sy, dist = Math.hypot(dx, dy), maxR = L * 1.95, minR = L * 0.45;
      if (dist > maxR) { tx = sx + dx / dist * maxR; ty = sy + dy / dist * maxR; }
      if (dist < minR) { tx = sx + dx / (dist || 1) * minR; ty = sy + dy / (dist || 1) * minR; }
      ty = Math.min(ty, bot - 4);
      // a full bucket rests on the dirt instead of digging
      const ci = colOf(tx);
      const inZone = tx > z0 && tx < z1;
      const ground = inZone ? surf(ci) : (tx > truckX - bedW * 0.55 && tx < truckX + bedW * 0.55 ? bedTop - 4 : gy);
      if (load >= 1 || !inZone) ty = Math.min(ty, ground);
      let bx = bucket.x * w, by = bucket.y * h;
      bx += (tx - bx) * Math.min(1, dt * 10); by += (ty - by) * Math.min(1, dt * 10);
      bucket = { x: bx / w, y: by / h };

      // dig: the bucket carves the dirt under it and fills up
      if (inZone && load < 1) {
        const r = Math.ceil(bw * 0.5 / ((z1 - z0) / N));
        let removed = 0;
        for (let i = ci - r; i <= ci + r; i++) {
          if (i < 0 || i >= N) continue;
          const lip = by + bw * 0.35 * (1 - ((i - ci) / r) ** 2);
          const want = Math.min(0.95, (lip - gy) / dirtH);
          if (want > depth[i]) { removed += want - depth[i]; depth[i] = want; }
        }
        if (removed > 0) {
          load = Math.min(1, load + removed * dirtH * ((z1 - z0) / N) / (bw * bw * 0.7));
          scoopSound -= dt;
          if (scoopSound <= 0) { scoopSound = 0.12; slide(140, 90, 0.12, 'sawtooth', 0.04); }
          if (load >= 1) tone(PENTA[5], 0.2, 'triangle', 0.2);
        }
        // soften steep walls a little so the hole looks like a hole
        for (let i = 1; i < N; i++) { const d = depth[i] - depth[i - 1]; if (Math.abs(d) > 0.06) { depth[i] -= d * 0.1; depth[i - 1] += d * 0.1; } }
      }
      // dump: over the truck bed, the bucket tips out
      const overBed = truckAway === 0 && Math.abs(bx - truckX) < bedW * 0.5 && by < bedTop + 10;
      if (load > 0 && (overBed || (!inZone && by < gy - bw && bx > z1 + bw))) {
        const out = Math.min(load, dt * 2.2);
        load -= out;
        for (let k = 0; k < out * 40; k++) bits.push({ x: bx + rand(-bw * 0.3, bw * 0.3), y: by + bw * 0.2, vx: rand(-30, 30), vy: rand(0, 60), into: overBed });
        if (Math.random() < 0.3) tone(rand(90, 140), 0.08, 'triangle', 0.1);
      }
      // falling dirt
      ctx.fillStyle = '#7a5636';
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        const floor = b.into ? bedTop + bedW * 0.25 - truck * bedW * 0.25 : gy;
        if (b.y > floor) { if (b.into) truck = Math.min(1, truck + 1 / 160); bits.splice(i, 1); continue; }
        ctx.beginPath(); ctx.arc(b.x, b.y, 5 * U, 0, 7); ctx.fill();
      }

      drawDigger(ctx, sx, sy, gy, L, bx, by, bw, load, U, t);

      // a finger hint until he starts
      if (!touched) {
        ctx.font = `${60 * U}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('👆', bx + 10 + Math.sin(t * 4) * 10, by + bw * 1.2 + Math.sin(t * 4) * 10);
      }
      void round;
    });

    let pid = -1;
    const at = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); aim = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    cv.canvas.addEventListener('pointerdown', e => { pid = e.pointerId; cv.canvas.setPointerCapture(pid); touched = true; at(e); });
    cv.canvas.addEventListener('pointermove', e => { if (e.pointerId === pid) at(e); });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) pid = -1; };
    cv.canvas.addEventListener('pointerup', up);
    cv.canvas.addEventListener('pointercancel', up);
    return () => cv.stop();
  },
};

function drawDigger(ctx: CanvasRenderingContext2D, sx: number, sy: number, gy: number, L: number, bx: number, by: number, bw: number, load: number, U: number, t: number) {
  // body on tracks, sitting on the ground under the shoulder
  const cw = Math.max(110, L * 0.75), ch = (gy - sy) * 0.55;
  ctx.fillStyle = '#4a3f35'; roundRect(ctx, sx - cw * 0.55, gy - ch * 0.42, cw * 1.1, ch * 0.42, ch * 0.21); ctx.fill();
  ctx.fillStyle = '#9aa7b8'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(sx - cw * 0.4 + k * cw * 0.27, gy - ch * 0.21, ch * 0.11, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f7c234'; roundRect(ctx, sx - cw * 0.45, gy - ch * 1.05, cw * 0.9, ch * 0.66, 10); ctx.fill();
  roundRect(ctx, sx - cw * 0.05, sy - ch * 0.1, cw * 0.5, (gy - ch * 1.0) - (sy - ch * 0.1), 10); ctx.fill();
  ctx.fillStyle = '#cfeefc'; roundRect(ctx, sx + cw * 0.04, sy, cw * 0.32, ch * 0.4, 6); ctx.fill();
  ctx.fillStyle = '#4a3f35'; ctx.fillRect(sx - cw * 0.35, gy - ch * 1.25, cw * 0.08, ch * 0.25);
  if (Math.sin(t * 3) > 0.6) { ctx.fillStyle = '#ffffff99'; ctx.beginPath(); ctx.arc(sx - cw * 0.31, gy - ch * 1.35 - (t * 40 % 20), 8, 0, 7); ctx.fill(); }

  // two-part arm reaching to the bucket (elbow bends upward)
  const dx = bx - sx, dy = (by - bw * 0.3) - sy, d = Math.min(Math.hypot(dx, dy), L * 1.98);
  const base = Math.atan2(dy, dx), a = Math.acos(Math.min(1, d / (2 * L)));
  // the elbow always bends upward, like a real digger
  const e1 = { x: sx + Math.cos(base + a) * L, y: sy + Math.sin(base + a) * L }, e2 = { x: sx + Math.cos(base - a) * L, y: sy + Math.sin(base - a) * L };
  const el = e1.y < e2.y ? e1 : e2;
  const ex = el.x, ey = el.y;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e0a92b'; ctx.lineWidth = Math.max(16, L * 0.12);
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = '#f7c234'; ctx.lineWidth = Math.max(12, L * 0.085);
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx, by - bw * 0.3); ctx.stroke();
  ctx.fillStyle = '#4a3f35'; [[sx, sy], [ex, ey]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, Math.max(6, L * 0.035), 0, 7); ctx.fill(); });
  // bucket: a scoop with teeth, dirt heaped inside
  ctx.save(); ctx.translate(bx, by);
  ctx.fillStyle = '#6b7280';
  ctx.beginPath(); ctx.moveTo(-bw * 0.5, -bw * 0.35); ctx.lineTo(bw * 0.5, -bw * 0.35); ctx.quadraticCurveTo(bw * 0.5, bw * 0.4, 0, bw * 0.4); ctx.quadraticCurveTo(-bw * 0.5, bw * 0.4, -bw * 0.5, -bw * 0.35); ctx.fill();
  ctx.fillStyle = '#4b5563'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * bw * 0.25 - 6, bw * 0.36); ctx.lineTo(k * bw * 0.25 + 6, bw * 0.36); ctx.lineTo(k * bw * 0.25, bw * 0.52); ctx.fill(); }
  if (load > 0.02) { ctx.fillStyle = '#7a5636'; ctx.beginPath(); ctx.ellipse(0, -bw * 0.35, bw * 0.48, bw * 0.3 * load, 0, Math.PI, 0); ctx.fill(); }
  ctx.restore();
  void U;
}

function drawTruck(ctx: CanvasRenderingContext2D, x: number, gy: number, bw: number, fill: number) {
  const s = bw / 160;
  ctx.save(); ctx.translate(x, gy);
  ctx.fillStyle = '#4a3f35'; roundRect(ctx, -90 * s, -36 * s, 190 * s, 16 * s, 5 * s); ctx.fill();
  [-50, 70].forEach(cx => { ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(cx * s, -16 * s, 18 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#9aa7b8'; ctx.beginPath(); ctx.arc(cx * s, -16 * s, 7 * s, 0, 7); ctx.fill(); });
  // cab on the right
  ctx.fillStyle = '#f7c234'; roundRect(ctx, 60 * s, -100 * s, 46 * s, 66 * s, 8 * s); ctx.fill();
  ctx.fillStyle = '#cfeefc'; roundRect(ctx, 72 * s, -92 * s, 28 * s, 22 * s, 4 * s); ctx.fill();
  // bed
  ctx.fillStyle = '#ef6461'; ctx.beginPath(); ctx.moveTo(-80 * s, -36 * s); ctx.lineTo(52 * s, -36 * s); ctx.lineTo(56 * s, -88 * s); ctx.lineTo(-84 * s, -88 * s); ctx.closePath(); ctx.fill();
  if (fill > 0) { ctx.fillStyle = '#7a5636'; ctx.beginPath(); ctx.ellipse(-14 * s, -88 * s, 68 * s, 40 * s * Math.min(1, fill), 0, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = '#ffffff44'; ctx.fillRect(-80 * s, -70 * s, 132 * s, 6 * s);
  ctx.restore();
}
