import type { Game } from '../types';
import { el, rand, pick, COLORS } from '../util';
import { setupCanvas, roundRect, cloud } from './canvas';
import { sfx, tone, slide, PENTA } from '../audio';

// Build a house in four jobs: dig, pour, walls, roof. The glowing machine is next.
type Stage = 0 | 1 | 2 | 3 | 4; // dig, pour, walls, roof, done
const WALLS = 6;

const css = `
.cn-bar { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 12px); display:flex; justify-content:center; gap:clamp(12px,3vw,30px); z-index:3; }
.cn-b { width:clamp(80px,14vmin,118px); aspect-ratio:1; border-radius:28px; background:#ffffffcc; display:grid; place-items:center; transition: transform .15s, opacity .2s; opacity:.55; }
.cn-b svg { width:84%; height:84%; }
.cn-b.next { opacity:1; background:#fff; animation: cn-glow 1.3s ease-in-out infinite; }
@keyframes cn-glow { 50% { transform: translateY(-6px) scale(1.06); box-shadow: 0 0 0 8px #f7d04688; } }
`;

const DIGGER = '<svg viewBox="0 0 80 60"><rect x="6" y="40" width="40" height="12" rx="6" fill="#4a3f35"/><circle cx="14" cy="46" r="4" fill="#9aa7b8"/><circle cx="38" cy="46" r="4" fill="#9aa7b8"/><rect x="8" y="22" width="34" height="18" rx="4" fill="#f7c234"/><rect x="24" y="10" width="16" height="16" rx="3" fill="#f7c234"/><rect x="27" y="13" width="10" height="9" rx="2" fill="#cfeefc"/><path d="M40 26 60 12 72 30" stroke="#e0a92b" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 30h12l-4 12H66z" fill="#8a7a6a"/></svg>';
const DUMPER = '<svg viewBox="0 0 80 60"><path d="M6 18h40l-4 20H6z" fill="#ef6461"/><rect x="46" y="20" width="24" height="18" rx="4" fill="#f7c234"/><rect x="56" y="23" width="10" height="8" rx="2" fill="#cfeefc"/><rect x="4" y="36" width="68" height="8" rx="3" fill="#4a3f35"/><circle cx="16" cy="46" r="7" fill="#4a3f35"/><circle cx="16" cy="46" r="3" fill="#9aa7b8"/><circle cx="58" cy="46" r="7" fill="#4a3f35"/><circle cx="58" cy="46" r="3" fill="#9aa7b8"/></svg>';
const CRANE = '<svg viewBox="0 0 80 60"><rect x="14" y="6" width="6" height="46" fill="#f7c234"/><rect x="14" y="6" width="56" height="5" fill="#f7c234"/><path d="M58 11v16" stroke="#4a3f35" stroke-width="2"/><rect x="51" y="27" width="14" height="10" rx="2" fill="#ef6461"/><rect x="6" y="50" width="24" height="6" rx="2" fill="#4a3f35"/></svg>';
const ROOF = '<svg viewBox="0 0 80 60"><path d="M8 40 40 10 72 40Z" fill="#a0523c"/><rect x="18" y="40" width="44" height="14" fill="#f2d4a0"/></svg>';

export const construction: Game = {
  id: 'construction',
  name: 'Building site',
  guide: 'Build a house in four jobs. The glowing machine button at the bottom is the one to use next: digger (tap the dirt pile to scoop it away), dump truck (tap to pour the floor), crane (tap to lift each wall block into place), then the roof. Wrong buttons just wiggle. When the house is done the lights come on and a new site starts. Teaches: steps in order, how big jobs are made of small ones.',
  icon: '🚧',
  color: '#f7c234',
  start(stage, api) {
    el('style', '', stage, css);
    let st: Stage = 0, dirt = 1, floor = 0, walls = 0, roof = 0, houseColor = pick(COLORS).hex, lightsOn = 0, sites = 0;
    let busy = 0; // seconds the current machine is still animating
    let act: { kind: 'dig' | 'pour' | 'lift' | 'roof'; t: number } | null = null;
    const puffs: { x: number; y: number; r: number; a: number }[] = [];
    const bits: { x: number; y: number; vx: number; vy: number; c: string; life: number }[] = [];

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      const u = Math.min(w / 900, h / 600);
      const g = h * 0.7;
      const hx = w * 0.5, hw = 300 * u; // the plot for the house
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, g);
      sky.addColorStop(0, lightsOn > 0 ? '#2c3a66' : '#9fd8f5'); sky.addColorStop(1, lightsOn > 0 ? '#6a5a8a' : '#e9f6fb');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffffcc'; cloud(ctx, w * 0.12, h * 0.15, 1.1 * u * 1.4); cloud(ctx, w * 0.7, h * 0.1, 1.4 * u * 1.4);
      // ground
      ctx.fillStyle = '#8fc77c'; ctx.fillRect(0, g, w, h - g);
      ctx.fillStyle = '#b48a5a'; ctx.fillRect(0, g + 6 * u, w, h - g);
      // the hole, which gets dug as the pile grows next to it
      const holeD = 60 * u * (1 - dirt);
      ctx.fillStyle = '#7a5636'; ctx.fillRect(hx - hw / 2, g, hw, holeD);
      // floor pours into the hole
      if (floor > 0) { ctx.fillStyle = '#bfbfbf'; ctx.fillRect(hx - hw / 2, g + holeD - holeD * floor, hw, holeD * floor + 2); }
      // dirt pile, left of the plot, shrinks as the digger takes scoops
      ctx.fillStyle = '#9b6b43';
      const pileH = 90 * u * dirt;
      ctx.beginPath(); ctx.moveTo(hx - hw / 2 - 10 * u, g); ctx.quadraticCurveTo(hx - hw / 2 + 60 * u, g - pileH * 2, hx + hw / 2 + 10 * u, g); ctx.fill();
      // walls built from blocks, two rows of three
      const bw = hw / 3, bh = 56 * u;
      for (let i = 0; i < walls; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        const x = hx - hw / 2 + c * bw, y = g - (r + 1) * bh;
        ctx.fillStyle = houseColor; roundRect(ctx, x + 2, y + 2, bw - 4, bh - 4, 6 * u); ctx.fill();
        ctx.fillStyle = '#ffffff33'; ctx.fillRect(x + 2, y + 2, bw - 4, 6 * u);
        // windows and door
        if ((r === 1 && c !== 1) || (r === 0 && c === 0)) { ctx.fillStyle = lightsOn > 0 ? '#ffe27a' : '#cfeefc'; roundRect(ctx, x + bw * 0.3, y + bh * 0.25, bw * 0.4, bh * 0.5, 4 * u); ctx.fill(); }
        if (r === 0 && c === 1) { ctx.fillStyle = '#6b4a35'; roundRect(ctx, x + bw * 0.32, y + bh * 0.2, bw * 0.36, bh * 0.8, 5 * u); ctx.fill(); }
      }
      if (roof > 0) {
        const top = g - 2 * bh;
        const k = Math.min(1, roof);
        ctx.save(); ctx.translate(0, -(1 - k) * 200 * u);
        ctx.fillStyle = '#a0523c'; ctx.beginPath(); ctx.moveTo(hx - hw / 2 - 24 * u, top); ctx.lineTo(hx, top - 110 * u); ctx.lineTo(hx + hw / 2 + 24 * u, top); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff22'; ctx.fillRect(hx + hw * 0.15, top - 90 * u, 22 * u, 50 * u);
        ctx.restore();
      }

      // machines
      busy = Math.max(0, busy - dt);
      if (act) {
        act.t += dt;
        const k = Math.min(1, act.t / 1.2);
        if (act.kind === 'dig') drawDigger(ctx, hx - hw / 2 - 200 * u + Math.sin(k * Math.PI) * 60 * u, g, u, Math.sin(k * Math.PI));
        if (act.kind === 'pour') drawDumper(ctx, hx - hw / 2 - 190 * u + Math.min(1, k * 2) * 90 * u, g, u, Math.max(0, Math.sin((k - 0.3) / 0.7 * Math.PI)));
        if (act.kind === 'lift' || act.kind === 'roof') drawCrane(ctx, hx + hw / 2 + 120 * u, g, u, k, act.kind, walls, hx, hw, bh, houseColor);
        if (act.t > 1.3) act = null;
      } else {
        // parked machines
        drawDigger(ctx, 80 * u, g, u * 0.8, 0);
        drawDumper(ctx, 200 * u, g, u * 0.8, 0);
        drawCrane(ctx, w - 70 * u, g, u * 0.9, 0, 'idle', 0, 0, 0, 0, '');
      }
      // dust and gravel bits
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 600 * u * dt; b.life -= dt;
        if (b.life <= 0) { bits.splice(i, 1); continue; }
        ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, 4 * u, 0, 7); ctx.fill();
      }
      puffs.forEach(p => { p.y -= 20 * dt; p.r += 20 * dt; p.a -= dt * 0.6; ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.a)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });
      for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].a <= 0) puffs.splice(i, 1);

      if (st === 4) {
        lightsOn += dt;
        if (lightsOn > 4) { // new site
          st = 0; dirt = 1; floor = 0; walls = 0; roof = 0; lightsOn = 0; houseColor = pick(COLORS).hex; refresh();
        }
      }
      void t;
    });

    const bar = el('div', 'cn-bar', stage);
    const btns = [DIGGER, DUMPER, CRANE, ROOF].map((svg, i) => {
      const b = el('button', 'cn-b', bar, svg);
      b.addEventListener('click', () => use(i));
      return b;
    });
    function refresh() { btns.forEach((b, i) => b.classList.toggle('next', i === st)); }
    refresh();

    function use(i: number) {
      if (busy > 0) return;
      if (i !== st) {
        sfx.nope();
        btns[i].animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 300 });
        return;
      }
      const { w, h } = cv.size();
      const u = Math.min(w / 900, h / 600), g = h * 0.7, hx = w * 0.5, hw = 300 * u;
      busy = 1.25;
      if (st === 0) {
        act = { kind: 'dig', t: 0 };
        slide(120, 80, 0.6, 'sawtooth', 0.05);
        setTimeout(() => {
          dirt = Math.max(0, dirt - 0.25); tone(PENTA[4 - Math.round(dirt * 4)], 0.2, 'triangle', 0.2);
          for (let k = 0; k < 10; k++) bits.push({ x: hx - hw / 2 + rand(0, 60) * u, y: g - 20 * u, vx: rand(-200, -40) * u, vy: rand(-300, -100) * u, c: '#9b6b43', life: 1 });
          if (dirt <= 0) { st = 1; refresh(); }
        }, 600);
      } else if (st === 1) {
        act = { kind: 'pour', t: 0 };
        slide(90, 140, 0.8, 'sawtooth', 0.04);
        setTimeout(() => {
          floor = Math.min(1, floor + 0.34); tone(PENTA[2 + Math.round(floor * 3)], 0.25, 'triangle', 0.2);
          for (let k = 0; k < 14; k++) bits.push({ x: hx - hw / 2 + rand(-10, 30) * u, y: g - 40 * u, vx: rand(20, 160) * u, vy: rand(-100, 0) * u, c: '#a8a8a8', life: 0.8 });
          if (floor >= 1) { st = 2; refresh(); }
        }, 700);
      } else if (st === 2) {
        act = { kind: 'lift', t: 0 };
        slide(200, 300, 1, 'triangle', 0.06);
        setTimeout(() => {
          walls++; tone(PENTA[walls + 1], 0.25, 'triangle', 0.22);
          if (walls >= WALLS) { st = 3; refresh(); }
        }, 1150);
      } else if (st === 3) {
        act = { kind: 'roof', t: 0 };
        roof = 0.001;
        const grow = setInterval(() => { roof = Math.min(1, roof + 0.05); if (roof >= 1) clearInterval(grow); }, 40);
        setTimeout(() => {
          st = 4; refresh(); sites++;
          for (let k = 0; k < 8; k++) puffs.push({ x: hx + rand(-hw / 2, hw / 2), y: g - rand(0, 100) * u, r: 10, a: 0.8 });
          const r = cv.canvas.getBoundingClientRect();
          api.reward(r.left + hx, r.top + g - 120 * u);
        }, 1200);
      }
    }
    return () => cv.stop();
  },
};

function drawDigger(ctx: CanvasRenderingContext2D, x: number, g: number, u: number, arm: number) {
  ctx.save(); ctx.translate(x, g); ctx.scale(u * 1.6, u * 1.6);
  ctx.fillStyle = '#4a3f35'; roundRect(ctx, -40, -22, 80, 22, 11); ctx.fill();
  ctx.fillStyle = '#9aa7b8'; [-26, 0, 26].forEach(cx => { ctx.beginPath(); ctx.arc(cx, -11, 6, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#f7c234'; roundRect(ctx, -36, -56, 64, 34, 6); ctx.fill();
  roundRect(ctx, -6, -86, 34, 34, 6); ctx.fill();
  ctx.fillStyle = '#cfeefc'; roundRect(ctx, 0, -80, 22, 18, 3); ctx.fill();
  // arm reaches forward as it digs
  const a1 = -0.9 + arm * 0.7;
  ctx.strokeStyle = '#e0a92b'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  const ex = 26 + Math.cos(a1) * 60, ey = -50 + Math.sin(a1) * 60;
  ctx.beginPath(); ctx.moveTo(26, -50); ctx.lineTo(ex, ey); ctx.lineTo(ex + 30, ey + 30 + arm * 20); ctx.stroke();
  ctx.fillStyle = '#8a7a6a'; ctx.beginPath(); ctx.moveTo(ex + 22, ey + 40 + arm * 20); ctx.lineTo(ex + 50, ey + 40 + arm * 20); ctx.lineTo(ex + 40, ey + 62 + arm * 20); ctx.lineTo(ex + 24, ey + 62 + arm * 20); ctx.fill();
  ctx.restore();
}

function drawDumper(ctx: CanvasRenderingContext2D, x: number, g: number, u: number, tip: number) {
  ctx.save(); ctx.translate(x, g); ctx.scale(u * 1.6, u * 1.6);
  ctx.fillStyle = '#4a3f35'; roundRect(ctx, -50, -26, 110, 12, 4); ctx.fill();
  [-30, 40].forEach(cx => { ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(cx, -12, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#9aa7b8'; ctx.beginPath(); ctx.arc(cx, -12, 5, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#f7c234'; roundRect(ctx, 20, -64, 40, 40, 6); ctx.fill();
  ctx.fillStyle = '#cfeefc'; roundRect(ctx, 34, -58, 20, 14, 3); ctx.fill();
  // the tipper bed rotates up at the back to pour
  ctx.save(); ctx.translate(-50, -28); ctx.rotate(-tip * 0.6);
  ctx.fillStyle = '#ef6461'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(66, 0); ctx.lineTo(70, -38); ctx.lineTo(-4, -38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8a8a8'; ctx.beginPath(); ctx.ellipse(33, -38, 34, 10, 0, Math.PI, 0); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawCrane(ctx: CanvasRenderingContext2D, x: number, g: number, u: number, k: number, kind: string, walls: number, hx: number, hw: number, bh: number, color: string) {
  const H = 330 * u, arm = 300 * u;
  ctx.fillStyle = '#f7c234';
  ctx.fillRect(x - 8 * u, g - H, 16 * u, H);
  ctx.strokeStyle = '#e0a92b'; ctx.lineWidth = 2;
  for (let y = g - H; y < g; y += 24 * u) { ctx.beginPath(); ctx.moveTo(x - 8 * u, y); ctx.lineTo(x + 8 * u, y + 24 * u); ctx.stroke(); }
  ctx.fillStyle = '#f7c234'; ctx.fillRect(x - arm, g - H, arm + 50 * u, 12 * u);
  ctx.fillStyle = '#4a3f35'; ctx.fillRect(x + 20 * u, g - H + 12 * u, 30 * u, 30 * u);
  ctx.fillStyle = '#ef6461'; roundRect(ctx, x - 22 * u, g - H - 30 * u, 44 * u, 30 * u, 5 * u); ctx.fill();
  if (kind === 'idle') return;
  // where the next block goes
  const bw = hw / 3;
  const i = walls, r = Math.floor(i / 3), c = i % 3;
  const tx = kind === 'roof' ? hx : hx - hw / 2 + c * bw + bw / 2;
  const ty = kind === 'roof' ? g - 2 * bh - 60 * u : g - (r + 1) * bh;
  // trolley moves along the arm, then the hook lowers
  const kx = Math.min(1, k * 1.8), ky = Math.max(0, (k - 0.5) * 2);
  const trolley = x - 40 * u + (tx - (x - 40 * u)) * kx;
  const hookY = g - H + 12 * u + (ty - (g - H + 12 * u)) * ky;
  ctx.strokeStyle = '#4a3f35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(trolley, g - H + 12 * u); ctx.lineTo(trolley, hookY); ctx.stroke();
  if (kind === 'lift' && k < 0.95) { ctx.fillStyle = color; roundRect(ctx, trolley - bw / 2 + 2, hookY, bw - 4, bh - 4, 6 * u); ctx.fill(); }
}
