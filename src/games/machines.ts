import type { Game, GameApi } from '../types';
import { el, rand, pick, COLORS, burst } from '../util';
import { setupCanvas, roundRect, cloud } from './canvas';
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

const TAB_ICONS = [
  // gears
  '<svg viewBox="0 0 44 44"><g fill="#f6a04d">' + gearPath(15, 16, 9, 12, 3.4) + '</g><circle cx="15" cy="16" r="4" fill="#fff"/><g fill="#55a6e8">' + gearPath(30, 30, 7, 10, 3.4) + '</g><circle cx="30" cy="30" r="3" fill="#fff"/></svg>',
  // boat and lock
  '<svg viewBox="0 0 44 44"><rect x="2" y="28" width="40" height="12" fill="#4aa3e8"/><path d="M10 26h24l-4 7H14z" fill="#ef6461"/><rect x="20" y="12" width="3" height="14" fill="#8a5a3b"/><path d="M23 13l9 9h-9z" fill="#f7d046"/></svg>',
  // sun, cloud, rain
  '<svg viewBox="0 0 44 44"><circle cx="12" cy="12" r="7" fill="#f7d046"/><circle cx="24" cy="22" r="7" fill="#cfd8e3"/><circle cx="32" cy="20" r="8" fill="#dfe6ee"/><path d="M22 32l-2 5M29 32l-2 5M36 32l-2 5" stroke="#4aa3e8" stroke-width="3" stroke-linecap="round"/></svg>',
];

export const machines: Game = {
  id: 'machines',
  icon: '⚙️',
  color: '#9aa7b8',
  start(stage, api) {
    el('style', '', stage, css);
    const tabs = el('div', 'mc-tabs', stage);
    const holder = el('div', 'mc-scene', stage);
    let stop: (() => void) | null = null;
    const scenes = [gears, lock, waterCycle];
    const open = (i: number) => {
      stop?.(); holder.innerHTML = '';
      tabs.querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
      tabs.children[i].classList.add('sel');
      stop = scenes[i](holder, api);
    };
    TAB_ICONS.forEach((ic, i) => el('button', 'mc-tab', tabs, ic).addEventListener('click', () => { sfx.tap(); open(i); }));
    open(0);
    return () => stop?.();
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
    ctx.fillStyle = '#e7eef4'; ctx.fillRect(0, 0, w, h);
    // pegboard dots
    ctx.fillStyle = '#d3dde6';
    for (let x = U / 2; x < w; x += U) for (let y = U * 2; y < h - U * 3; y += U) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#d8cbb8'; roundRect(ctx, 0, h - U * 3.4, w, U * 3.4, 0); ctx.fill();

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

// ---------------------------------------------------------------- canal lock
function lock(holder: HTMLElement, api: GameApi) {
  const btns = el('div', 'mc-btns', holder);
  const gateIcon = (side: 'l' | 'r') => `<svg viewBox="0 0 60 60"><rect x="${side === 'l' ? 8 : 40}" y="8" width="12" height="44" rx="3" fill="#8a5a3b"/><path d="${side === 'l' ? 'M26 30h24M42 22l8 8-8 8' : 'M34 30H10M18 22l-8 8 8 8'}" stroke="#55a6e8" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const tapIcon = '<svg viewBox="0 0 60 60"><path d="M30 6 Q46 28 42 36 A12 12 0 0 1 18 36 Q14 28 30 6Z" fill="#4aa3e8"/><path d="M24 30v10M30 24v18M36 30v10" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/></svg>';
  const bL = el('button', 'mc-b', btns, gateIcon('l'));
  const bW = el('button', 'mc-b', btns, tapIcon);
  const bR = el('button', 'mc-b', btns, gateIcon('r'));

  // water levels as fractions of the scene height (bigger = higher)
  const LOW = 0.3, HIGH = 0.55;
  let chamber = LOW, target = LOW;
  let gateL = 0, gateR = 0, wantL = 0, wantR = 0; // 0 closed, 1 open
  type Boat = { x: number; dir: 1 | -1; color: string; stage: 'waiting' | 'in' | 'leaving' };
  let boat: Boat = newBoat(1);
  let boats = 0;
  function newBoat(dir: 1 | -1): Boat { return { x: dir === 1 ? -0.12 : 1.12, dir, color: pick(COLORS).hex, stage: 'waiting' }; }

  const cv = setupCanvas(holder, (ctx, w, h, dt, t) => {
    const ground = h * 0.78;
    const L0 = w * 0.36, L1 = w * 0.64; // chamber walls
    const lvl = (f: number) => ground - f * h * 0.6;
    chamber += (target - chamber) * Math.min(1, dt * 0.6);
    if (Math.abs(target - chamber) < 0.002) chamber = target;
    gateL += (wantL - gateL) * Math.min(1, dt * 3);
    gateR += (wantR - gateR) * Math.min(1, dt * 3);

    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#bfe6f8'); sky.addColorStop(1, '#eaf7fc');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; cloud(ctx, w * 0.15, h * 0.2, 1); cloud(ctx, w * 0.7, h * 0.14, 1.3);
    // land: low on the left, high on the right
    ctx.fillStyle = '#86c77c';
    ctx.beginPath(); ctx.moveTo(0, lvl(LOW) - 10); ctx.lineTo(L0, lvl(LOW) - 10); ctx.lineTo(L0, lvl(HIGH) - 10); ctx.lineTo(w, lvl(HIGH) - 10); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    // water
    ctx.fillStyle = '#4aa3e8';
    ctx.fillRect(0, lvl(LOW), L0, ground - lvl(LOW));
    ctx.fillRect(L1, lvl(HIGH), w - L1, ground - lvl(HIGH));
    ctx.fillStyle = '#5bb0ee'; ctx.fillRect(L0, lvl(chamber), L1 - L0, ground - lvl(chamber));
    // ripples
    ctx.fillStyle = '#ffffff66';
    for (let x = (t * 30) % 40; x < w; x += 40) {
      const y = x < L0 ? lvl(LOW) : x < L1 ? lvl(chamber) : lvl(HIGH);
      ctx.fillRect(x, y + 6, 16, 3);
    }
    // canal bed and chamber walls
    ctx.fillStyle = '#9a8a7a'; ctx.fillRect(0, ground, w, h - ground);
    ctx.fillStyle = '#b3a38f';
    ctx.fillRect(L0 - 10, lvl(HIGH) - 20, 10, ground - lvl(HIGH) + 20);
    ctx.fillRect(L1, lvl(HIGH) - 20, 10, ground - lvl(HIGH) + 20);
    // gates slide up to open
    const gate = (x: number, open: number, top: number) => {
      const gh = ground - top + 10;
      ctx.fillStyle = '#8a5a3b'; roundRect(ctx, x - 7, top - open * gh * 0.95 - 10, 14, gh, 4); ctx.fill();
      ctx.fillStyle = '#6b4226'; ctx.fillRect(x - 7, top - open * gh * 0.95 + gh * 0.3, 14, 4);
    };
    gate(L0, gateL, lvl(Math.max(chamber, LOW)) - 6);
    gate(L1, gateR, lvl(HIGH) - 6);

    // the boat
    const bx = boat.x * w;
    const waterAt = bx < L0 ? LOW : bx < L1 ? chamber : HIGH;
    const by = lvl(waterAt);
    const levelsLeft = Math.abs(chamber - LOW) < 0.01, levelsRight = Math.abs(chamber - HIGH) < 0.01;
    const sp = 0.09 * dt * boat.dir;
    const centre = 0.5;
    if (boat.stage === 'waiting') {
      const gateOpen = boat.dir === 1 ? gateL > 0.9 && levelsLeft : gateR > 0.9 && levelsRight;
      const stopAt = boat.dir === 1 ? 0.24 : 0.76;
      if (gateOpen) { boat.x += sp; if ((boat.x - centre) * boat.dir >= 0) { boat.stage = 'in'; boat.x = centre; sfx.boing(); } }
      else if ((stopAt - boat.x) * boat.dir > 0) boat.x += sp;
    } else if (boat.stage === 'in') {
      const gateOpen = boat.dir === 1 ? gateR > 0.9 && levelsRight : gateL > 0.9 && levelsLeft;
      if (gateOpen) { boat.stage = 'leaving'; sfx.whoosh(); }
    } else {
      boat.x += sp * 1.3;
      if (boat.x > 1.15 || boat.x < -0.15) {
        boats++;
        api.reward();
        boat = newBoat(boats % 2 ? -1 : 1);
      }
    }
    // draw boat
    const s = Math.min(w, h) / 600;
    ctx.save(); ctx.translate(bx, by + Math.sin(t * 2) * 2); ctx.scale(boat.dir * s, s);
    ctx.fillStyle = boat.color; ctx.beginPath(); ctx.moveTo(-60, -6); ctx.lineTo(60, -6); ctx.lineTo(42, 18); ctx.lineTo(-44, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; roundRect(ctx, -30, -40, 46, 34, 8); ctx.fill();
    ctx.fillStyle = '#9fd6f5'; for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(-18 + k * 20, -24, 6, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#4a3f35'; ctx.fillRect(22, -52, 10, 46);
    ctx.restore();

    // hints: glow the button that helps next
    let hint: HTMLElement | null = null;
    const enter = boat.dir === 1 ? 'L' : 'R';
    const exit = boat.dir === 1 ? 'R' : 'L';
    const needLevel = (side: string) => side === 'L' ? LOW : HIGH;
    if (boat.stage === 'waiting') {
      const open = enter === 'L' ? wantL : wantR;
      const other = enter === 'L' ? wantR : wantL;
      if (other) hint = enter === 'L' ? bR : bL;
      else if (Math.abs(target - needLevel(enter)) > 0.01) hint = bW;
      else if (!open) hint = enter === 'L' ? bL : bR;
    } else if (boat.stage === 'in') {
      const back = enter === 'L' ? wantL : wantR;
      if (back) hint = enter === 'L' ? bL : bR;
      else if (Math.abs(target - needLevel(exit)) > 0.01) hint = bW;
      else hint = exit === 'L' ? bL : bR;
    }
    [bL, bW, bR].forEach(b => b.classList.toggle('hint', b === hint));
  });

  const nope = (b: HTMLElement) => { sfx.nope(); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); };
  bL.addEventListener('click', () => {
    if (!wantL && Math.abs(chamber - LOW) > 0.01) return nope(bL); // water would rush out
    wantL = wantL ? 0 : 1; slide(180, 120, 0.4, 'triangle', 0.15);
  });
  bR.addEventListener('click', () => {
    if (!wantR && Math.abs(chamber - HIGH) > 0.01) return nope(bR);
    wantR = wantR ? 0 : 1; slide(180, 120, 0.4, 'triangle', 0.15);
  });
  bW.addEventListener('click', () => {
    if (wantL || wantR) return nope(bW); // close the gates first
    target = target === LOW ? HIGH : LOW;
    if (target === HIGH) slide(200, 500, 1.2, 'sine', 0.1); else slide(500, 200, 1.2, 'sine', 0.1);
  });
  return () => cv.stop();
}

// ---------------------------------------------------------------- water cycle
function waterCycle(holder: HTMLElement, api: GameApi) {
  let cloudSize = 0.15, heat = 0, raining = 0, tank = 0, wheel = 0, bloom = 0, rewarded = false;
  const vapor: { x: number; y: number; a: number }[] = [];
  const drops: { x: number; y: number; v: number }[] = [];
  let sunPos = { x: 0, y: 0, r: 0 }, cloudPos = { x: 0, y: 0, r: 0 };

  const cv = setupCanvas(holder, (ctx, w, h, dt, t) => {
    const u = Math.min(w, h) / 600;
    const seaTop = h * 0.74, seaRight = w * 0.42;
    heat = Math.max(0, heat - dt * 0.35);
    // sky gets warmer when the sun shines
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, heat > 0 ? '#9fd8f5' : '#b9e2f6'); sky.addColorStop(1, '#fdf1d8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    // sun
    sunPos = { x: w * 0.14, y: h * 0.2, r: 48 * u * (1 + heat * 0.25) };
    ctx.save(); ctx.translate(sunPos.x, sunPos.y); ctx.rotate(t * 0.3);
    ctx.fillStyle = '#ffd95e';
    for (let k = 0; k < 10; k++) { ctx.rotate(Math.PI / 5); ctx.beginPath(); ctx.ellipse(0, -sunPos.r * 1.35, 8 * u, 16 * u * (1 + heat), 0, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, sunPos.r, 0, 7); ctx.fill();
    ctx.restore();

    // mountain with a lake tank on the right
    ctx.fillStyle = '#8fb58a';
    ctx.beginPath(); ctx.moveTo(w * 0.38, seaTop + 4); ctx.lineTo(w * 0.72, h * 0.3); ctx.lineTo(w * 1.05, seaTop + 4); ctx.lineTo(w * 1.05, h); ctx.lineTo(w * 0.38, h); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(w * 0.66, h * 0.375); ctx.lineTo(w * 0.72, h * 0.3); ctx.lineTo(w * 0.78, h * 0.375); ctx.quadraticCurveTo(w * 0.72, h * 0.4, w * 0.66, h * 0.375); ctx.fill();
    // sea
    ctx.fillStyle = '#4aa3e8'; ctx.fillRect(0, seaTop, seaRight + 30 * u, h - seaTop);
    ctx.fillStyle = '#ffffff55'; for (let x = (t * 20) % 50; x < seaRight; x += 50) ctx.fillRect(x, seaTop + 10, 20, 3);
    // tank
    const tx = w * 0.66, ty = h * 0.55, tw = w * 0.2, th = h * 0.22;
    ctx.fillStyle = '#ffffffaa'; roundRect(ctx, tx, ty, tw, th, 14 * u); ctx.fill();
    ctx.fillStyle = '#4aa3e8'; roundRect(ctx, tx + 4, ty + th - (th - 8) * tank - 4, tw - 8, (th - 8) * tank, 10 * u); ctx.fill();
    ctx.strokeStyle = '#7a8a9a'; ctx.lineWidth = 4; roundRect(ctx, tx, ty, tw, th, 14 * u); ctx.stroke();
    // water wheel next to the tank turns when water flows out
    const wx = tx - 40 * u, wy = ty + th - 10 * u;
    if (tank > 0.98) wheel += dt * 3;
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(wheel);
    ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 6 * u;
    for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -36 * u); ctx.stroke(); ctx.fillStyle = '#a06c48'; ctx.fillRect(-10 * u, -42 * u, 20 * u, 12 * u); }
    ctx.restore();
    if (tank > 0.98) { ctx.fillStyle = '#4aa3e8'; ctx.fillRect(tx - 4, ty + th - 22 * u, -30 * u, 8 * u); }
    // flowers grow when the wheel is turning
    if (tank > 0.98) bloom = Math.min(1, bloom + dt * 0.4);
    for (let k = 0; k < 6; k++) {
      const fx = w * 0.5 + k * w * 0.075, fy = h * 0.9;
      const hgt = (14 + bloom * 40) * u;
      ctx.strokeStyle = '#4f9a54'; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - hgt); ctx.stroke();
      if (bloom > 0.3) { ctx.fillStyle = COLORS[k % COLORS.length].hex; ctx.beginPath(); ctx.arc(fx, fy - hgt, 10 * u * bloom, 0, 7); ctx.fill(); ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.arc(fx, fy - hgt, 4 * u * bloom, 0, 7); ctx.fill(); }
    }
    if (bloom >= 1 && !rewarded) {
      rewarded = true; api.reward();
      setTimeout(() => { tank = 0; bloom = 0; rewarded = false; }, 4000);
    }

    // vapor rises from the warm sea into the cloud
    if (heat > 0 && Math.random() < dt * 14) vapor.push({ x: rand(20, seaRight), y: seaTop, a: 1 });
    const cx = w * 0.55, cy = h * 0.2;
    vapor.forEach(v => { v.y -= 70 * u * dt; v.x += (cx - v.x) * dt * 0.4; if (v.y < cy + 20) { v.a = 0; cloudSize = Math.min(1, cloudSize + 0.012); } });
    for (let i = vapor.length - 1; i >= 0; i--) if (vapor[i].a <= 0) vapor.splice(i, 1);
    ctx.fillStyle = '#ffffffcc';
    vapor.forEach(v => { ctx.beginPath(); ctx.arc(v.x + Math.sin(v.y / 20) * 6, v.y, 5 * u, 0, 7); ctx.fill(); });

    // the cloud drifts over the mountain while it rains
    const cs = 0.6 + cloudSize * 1.6;
    const cloudX = cx + (raining > 0 ? w * 0.18 : 0);
    cloudPos.x = cloudPos.x ? cloudPos.x + (cloudX - cloudPos.x) * Math.min(1, dt * 1.2) : cloudX;
    cloudPos.y = cy; cloudPos.r = 60 * cs * u;
    const grey = Math.round(255 - cloudSize * 70);
    ctx.fillStyle = `rgb(${grey},${grey + 5},${grey + 12})`;
    cloud(ctx, cloudPos.x - 28 * cs * u, cloudPos.y, cs * u * 1.4);
    if (cloudSize > 0.6 && raining <= 0) { ctx.fillStyle = '#4aa3e8'; ctx.font = `${28 * u}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('💧', cloudPos.x + Math.sin(t * 4) * 4, cloudPos.y + 50 * cs * u); }

    // rain
    if (raining > 0) {
      raining -= dt; cloudSize = Math.max(0.15, cloudSize - dt * 0.18);
      for (let k = 0; k < 3; k++) drops.push({ x: cloudPos.x + rand(-50, 50) * cs * u, y: cloudPos.y + 30 * u, v: rand(250, 350) });
    }
    ctx.strokeStyle = '#4aa3e8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.y += d.v * u * dt;
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + 10 * u); ctx.stroke();
      if (d.y > ty) { drops.splice(i, 1); tank = Math.min(1, tank + 0.0035); if (Math.random() < 0.05) tone(PENTA[5 + (Math.random() * 5 | 0)], 0.1, 'sine', 0.05); }
    }
  });

  cv.canvas.addEventListener('pointerdown', e => {
    const r = cv.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (Math.hypot(x - sunPos.x, y - sunPos.y) < sunPos.r * 1.6) { heat = Math.min(3, heat + 1.4); slide(300, 600, 0.5, 'sine', 0.15); return; }
    if (Math.hypot(x - cloudPos.x, y - cloudPos.y) < cloudPos.r * 1.3) {
      if (cloudSize > 0.4) { raining = 2.5 + cloudSize * 2; sfx.whoosh(); }
      else { sfx.boing(); }
      return;
    }
    sfx.tap();
  });
  return () => cv.stop();
}
