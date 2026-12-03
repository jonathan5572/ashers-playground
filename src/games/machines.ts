import { scene } from '../scene';
import type { Game, GameApi } from '../types';
import { el, pick, COLORS, burst } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, PENTA } from '../audio';

const css = `
.mc-tabs { position:absolute; z-index:5; top:calc(var(--safe-t) + 10px); left:50%; transform:translateX(-50%); display:flex; gap:10px; }
.mc-tab { width:64px; height:64px; border-radius:20px; background:#ffffffaa; display:grid; place-items:center; }
.mc-tab svg { width:44px; height:44px; }
.mc-tab.sel { background:#fff; box-shadow: var(--shadow); transform: translateY(2px); }
.mc-scene { position:absolute; inset:0; }
.mc-btns { position:absolute; z-index:4; left:0; right:0; bottom:calc(var(--safe-b) + 16px); display:flex; justify-content:center; gap:clamp(14px,4vw,40px); }
.mc-b { width:clamp(76px,13vmin,110px); aspect-ratio:1; border-radius:28px; background:#fff; box-shadow: 0 6px 0 #0002; display:grid; place-items:center; transition: transform .15s; }
.mc-b svg { width:70%; height:70%; }
.mc-b.hint { animation: mc-hint 1.2s ease-in-out infinite; }
.mc-b:active { transform: scale(.92); }
@media (max-width: 600px) { .mc-tabs { top: calc(var(--safe-t) + 80px); } .mc-tab { width:54px; height:54px; } }
@keyframes mc-hint { 50% { box-shadow: 0 6px 0 #0002, 0 0 0 8px #f7d04699; transform: scale(1.06); } }
`;

export const machines: Game = {
  id: 'machines',
  name: 'Gears',
  guide: 'Drag each gear from the bottom onto the dashed circle that matches its size. When every circle is filled, the grey motor gear turns them all and the windmill spins. One spare gear does not fit anywhere. Tap a placed gear to take it off; tap the motor to give it a spin. Teaches: size matching, how gears pass on motion.',
  icon: '⚙️',
  color: '#9aa7b8',
  start(stage, api) {
    scene(stage, 'workshop');
    el('style', '', stage, css);
    return gears(stage, api);
  },
};

// ---------------------------------------------------------------- gears
function gearPath(cx: number, cy: number, rIn: number, rOut: number, toothW: number, rot = 0) {
  const n = Math.max(6, Math.round((2 * Math.PI * rOut) / (toothW * 2)));
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n * 0.5, a2 = a0 + Math.PI / n, a3 = a0 + Math.PI / n * 1.5;
    const P = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    d += (i ? 'L' : 'M') + P(a0, rIn) + 'L' + P(a1, rOut) + 'L' + P(a2, rOut) + 'L' + P(a3, rIn);
  }
  return `<path d="${d}Z"/>`;
}

function drawGear(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string, tooth: number) {
  const n = Math.round((2 * Math.PI * r) / (tooth * 2));
  const rIn = r - tooth * 0.9;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, step = Math.PI * 2 / n;
    ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    ctx.lineTo(Math.cos(a0 + step * 0.2) * r, Math.sin(a0 + step * 0.2) * r);
    ctx.lineTo(Math.cos(a0 + step * 0.5) * r, Math.sin(a0 + step * 0.5) * r);
    ctx.lineTo(Math.cos(a0 + step * 0.7) * rIn, Math.sin(a0 + step * 0.7) * rIn);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff55';
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(Math.cos(k * Math.PI / 2) * rIn * 0.55, Math.sin(k * Math.PI / 2) * rIn * 0.55, rIn * 0.17, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(0, 0, Math.max(5, r * 0.12), 0, 7); ctx.fill();
  ctx.restore();
}

function gears(holder: HTMLElement, api: GameApi) {
  // sizes are in "units" and scaled to the screen
  const SIZES = [1, 1.5, 2]; // small, medium, big
  let level = 0;
  type Peg = { x: number; y: number; need: number; got: number | null; color: string; rot: number };
  type Loose = { size: number; color: string; x: number; y: number; hx: number; hy: number; drag: boolean; placed: boolean };
  let pegs: Peg[] = [], loose: Loose[] = [];
  let motorRot = 0, spinning = 0, done = false, wheelRot = 0, U = 40, tooth = 8;
  const MOTOR = 1.5;

  function layout(w: number, h: number) {
    U = Math.min(w / 13, h / 10);
    tooth = U * 0.22;
  }
  function newLevel(w: number, h: number) {
    layout(w, h);
    const n = Math.min(4, 2 + Math.floor(level / 2));
    // lay the pegs out in a zig-zag line so each one meshes with the last, and keep it on screen
    let needs: number[] = [];
    for (let tries = 0; tries < 40; tries++) {
      needs = Array.from({ length: n }, () => pick(tries > 20 ? [1, 1.5] : SIZES));
      pegs = [];
      let px = U * 2.2, py = h * 0.42, pr = MOTOR;
      needs.forEach((s, i) => {
        const d = (pr + s) * U - tooth * 0.35;
        const ang = (i % 2 ? 0.5 : -0.5);
        px += Math.cos(ang) * d; py += Math.sin(ang) * d;
        pegs.push({ x: px, y: py, need: s, got: null, color: COLORS[(i + level) % COLORS.length].hex, rot: 0 });
        pr = s;
      });
      const ok = pegs.every(p => p.x + p.need * U < w - 10 && p.y - p.need * U - U * 1.3 > U * 1.6 && p.y + p.need * U < h - U * 3.5);
      if (ok) break;
    }
    // gear tray along the bottom, with one spare to think about
    const tray = [...needs, pick(SIZES)].sort(() => Math.random() - 0.5);
    const gap = w / (tray.length + 1);
    loose = tray.map((s, i) => ({ size: s, color: COLORS[(i * 2 + level) % COLORS.length].hex, x: gap * (i + 1), y: h - U * 1.9, hx: gap * (i + 1), hy: h - U * 1.9, drag: false, placed: false }));
    done = false;
  }

  let started = false;
  const cv = setupCanvas(holder, (ctx, w, h, dt, t) => {
    if (!started) { newLevel(w, h); started = true; }
    ctx.clearRect(0, 0, w, h);
    // a wooden tray for the loose gears
    const ty = h - U * 3.4;
    ctx.fillStyle = '#00000022'; roundRect(ctx, U * 0.5, ty + 8, w - U, U * 3.2, 26); ctx.fill();
    const tg = ctx.createLinearGradient(0, ty, 0, h); tg.addColorStop(0, '#e2b98a'); tg.addColorStop(1, '#c08f5e');
    ctx.fillStyle = tg; roundRect(ctx, U * 0.5, ty, w - U, U * 3.2, 26); ctx.fill();
    ctx.fillStyle = '#ffffff40'; roundRect(ctx, U * 0.5 + 12, ty + 8, w - U - 24, 10, 5); ctx.fill();

    // is the chain connected all the way?
    let chain = 0;
    for (const p of pegs) { if (p.got !== null) chain++; else break; }
    const allIn = chain === pegs.length;
    if (spinning > 0 || allIn) { spinning = Math.max(0, spinning - dt); }
    const speed = (spinning > 0 || allIn) ? 1.4 : 0;
    motorRot += speed * dt;
    // motor
    const mx = U * 2.2, my = h * 0.42;
    drawGear(ctx, mx, my, MOTOR * U, motorRot, '#9aa7b8', tooth);
    ctx.fillStyle = '#ef6461'; ctx.beginPath(); ctx.arc(mx + Math.cos(motorRot) * U * 0.9, my + Math.sin(motorRot) * U * 0.9, U * 0.22, 0, 7); ctx.fill();
    // driven gears
    let rot = motorRot, prevR = MOTOR;
    pegs.forEach((p, i) => {
      ctx.strokeStyle = '#7d8b99'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.need * U, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, 7); ctx.fill();
      if (p.got !== null) {
        const turns = i < chain;
        if (turns) { rot = -rot * prevR / p.need + Math.PI / Math.round((2 * Math.PI * p.need * U) / (tooth * 2)); prevR = p.need; p.rot = rot; }
        drawGear(ctx, p.x, p.y, p.got * U, p.rot, p.color, tooth);
      }
    });
    // the little windmill on the last gear spins when everything is linked
    const last = pegs[pegs.length - 1];
    if (last) {
      if (allIn) wheelRot = last.rot;
      ctx.save(); ctx.translate(last.x, last.y);
      ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -last.need * U - U * 0.6); ctx.stroke();
      ctx.translate(0, -last.need * U - U * 0.6); ctx.rotate(wheelRot * 2);
      for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = k % 2 ? '#f7d046' : '#ef6461'; ctx.beginPath(); ctx.ellipse(0, -U * 0.55, U * 0.2, U * 0.55, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
      ctx.restore();
      if (allIn && !done) {
        done = true;
        [0, 2, 4, 7].forEach((n, k) => tone(PENTA[n], 0.3, 'triangle', 0.2, k * 0.12));
        api.reward();
        level++;
        setTimeout(() => { started = false; }, 3500);
      }
    }
    // loose gears in the tray or being dragged
    loose.forEach(g => { if (!g.placed) drawGear(ctx, g.x, g.y, g.size * U, g.drag ? t * 0.5 : 0, g.color, tooth); });
    void t;
  });

  let dragging: Loose | null = null, ox = 0, oy = 0;
  const pt = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.canvas.addEventListener('pointerdown', e => {
    const p = pt(e);
    const g = [...loose].reverse().find(g => !g.placed && Math.hypot(p.x - g.x, p.y - g.y) < g.size * U + 10);
    if (g) { dragging = g; g.drag = true; ox = g.x - p.x; oy = g.y - p.y; cv.canvas.setPointerCapture(e.pointerId); sfx.tap(); return; }
    // tap a placed gear to take it back off
    const peg = pegs.find(pg => pg.got !== null && Math.hypot(p.x - pg.x, p.y - pg.y) < pg.got! * U);
    if (peg) {
      const back = loose.find(l => l.placed && l.size === peg.got);
      if (back) { back.placed = false; back.x = back.hx; back.y = back.hy; }
      peg.got = null; sfx.whoosh(); return;
    }
    // tap the motor to give it a spin
    if (Math.hypot(p.x - U * 2.2, p.y - cv.size().h * 0.42) < MOTOR * U + 10) { spinning = 2; slide(200, 400, 0.4, 'triangle', 0.15); }
  });
  cv.canvas.addEventListener('pointermove', e => { if (!dragging) return; const p = pt(e); dragging.x = p.x + ox; dragging.y = p.y + oy; });
  const end = () => {
    if (!dragging) return;
    const g = dragging; dragging = null; g.drag = false;
    const peg = pegs.find(pg => pg.got === null && Math.hypot(g.x - pg.x, g.y - pg.y) < pg.need * U + 20);
    if (peg && peg.need === g.size) {
      peg.got = g.size; g.placed = true;
      tone(PENTA[Math.round(6 - g.size * 2)], 0.3, 'triangle', 0.25);
      burst(cv.canvas.getBoundingClientRect().left + peg.x, cv.canvas.getBoundingClientRect().top + peg.y, [peg.color, '#fff'], 10);
    } else {
      if (peg) sfx.nope();
      g.x = g.hx; g.y = g.hy;
    }
  };
  cv.canvas.addEventListener('pointerup', end);
  cv.canvas.addEventListener('pointercancel', end);
  return () => cv.stop();
}

