import type { Game } from '../types';
import { scene } from '../scene';
import { el, rand, pick, buzz, shade, COLORS } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import Matter from 'matter-js';

// Marble run: drag ramps, bumpers, see-saws, spinners and cups onto the wall, then drop marbles from the tube.
type Kind = 'ramp' | 'short' | 'bumper' | 'seesaw' | 'spinner' | 'cup';
type Piece = { kind: Kind; x: number; y: number; a: number; bodies: Matter.Body[]; pin?: Matter.Constraint; got: number };
const ICON: Record<Kind, string> = {
  ramp: '<svg viewBox="0 0 48 48"><rect x="4" y="20" width="40" height="9" rx="4" fill="#e2a64e" transform="rotate(-18 24 24)"/></svg>',
  short: '<svg viewBox="0 0 48 48"><rect x="12" y="20" width="24" height="9" rx="4" fill="#55a6e8" transform="rotate(18 24 24)"/></svg>',
  bumper: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="14" fill="#ef6461"/><circle cx="24" cy="24" r="7" fill="#fff"/></svg>',
  seesaw: '<svg viewBox="0 0 48 48"><rect x="4" y="18" width="40" height="7" rx="3" fill="#a17be0"/><path d="M24 25 16 40H32Z" fill="#6b7280"/></svg>',
  spinner: '<svg viewBox="0 0 48 48"><g fill="#6cc070"><rect x="6" y="21" width="36" height="6" rx="3"/><rect x="21" y="6" width="6" height="36" rx="3"/></g><circle cx="24" cy="24" r="5" fill="#4a3f35"/></svg>',
  cup: '<svg viewBox="0 0 48 48"><path d="M8 12v22q0 8 8 8h16q8 0 8-8V12" fill="none" stroke="#f7d046" stroke-width="6" stroke-linecap="round"/></svg>',
};
const PIECE_COL: Record<Kind, string> = { ramp: '#e2a64e', short: '#55a6e8', bumper: '#ef6461', seesaw: '#a17be0', spinner: '#6cc070', cup: '#f7d046' };

const css = `
.mr-pal { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 10px); display:flex; justify-content:center; gap:clamp(6px,1.6vw,14px); z-index:3; }
.mr-b { width:clamp(56px,10vmin,82px); aspect-ratio:1; border-radius:20px; background:#fff; display:grid; place-items:center; box-shadow: 0 6px 0 #0000001a, 0 10px 18px #4a3f3522; touch-action:none; }
.mr-b svg { width:84%; height:84%; }
.mr-b.drop { background:#ef6461; font-size:clamp(28px,5vmin,40px); }
.mr-b.clear { background:#9aa7b8; }
.mr-ghost { position:fixed; z-index:60; width:90px; height:90px; transform:translate(-50%,-50%) scale(1.2); pointer-events:none; filter: drop-shadow(0 10px 8px #0004); }
.mr-ghost svg { width:100%; height:100%; }
.mr-pop { position:absolute; z-index:4; display:flex; gap:10px; transform:translate(-50%,-100%) scale(0); transition: transform .2s cubic-bezier(.3,1.6,.5,1); pointer-events:none; }
.mr-pop.on { transform:translate(-50%,-100%) scale(1); pointer-events:auto; }
.mr-pop button { width:58px; height:58px; border-radius:50%; display:grid; place-items:center; box-shadow: 0 5px 0 #0002, 0 8px 14px #0003; }
.mr-pop svg { width:30px; height:30px; }
`;

export const marbles: Game = {
  id: 'marbles',
  name: 'Marble run',
  guide: 'Build a marble run on the wall. Drag pieces from the bottom onto the wall: long and short ramps, a red bumper that bounces, a see-saw that tips, a green spinner that turns, and a yellow cup to catch marbles. Drag a placed piece to move it; tap it for buttons to turn it (blue) or remove it (red X). The red marble button drops marbles from the tube at the top. Marbles that land in a cup ring a bell and are counted. Teaches: cause and effect, gravity, building and testing ideas.',
  icon: '🔮',
  color: '#a17be0',
  start(stage, api) {
    el('style', '', stage, css);
    scene(stage, 'workshop');
    const { Engine, Bodies, Body, Composite, Constraint, Query, Events } = Matter;
    const engine = Engine.create({ gravity: { x: 0, y: 1 } });
    const world = engine.world;
    let W = 0, H = 0, U = 1, caught = 0, built = false;
    const pieces: Piece[] = [];
    const marbleCol = new Map<number, string>();
    const sparkles: { x: number; y: number; t: number }[] = [];

    function make(kind: Kind, x: number, y: number, a: number): Piece {
      const o = { friction: 0.02, restitution: 0.3 };
      const p: Piece = { kind, x, y, a, bodies: [], got: 0 };
      if (kind === 'ramp' || kind === 'short') {
        p.bodies = [Bodies.rectangle(x, y, (kind === 'ramp' ? 230 : 130) * U, 16 * U, { ...o, isStatic: true, angle: a, chamfer: { radius: 7 * U } })];
      } else if (kind === 'bumper') {
        p.bodies = [Bodies.circle(x, y, 28 * U, { isStatic: true, restitution: 1.25 })];
      } else if (kind === 'seesaw') {
        const b = Bodies.rectangle(x, y, 200 * U, 14 * U, { ...o, density: 0.004, angle: a, chamfer: { radius: 6 * U } });
        p.bodies = [b]; p.pin = Constraint.create({ bodyA: b, pointB: { x, y }, length: 0, stiffness: 1 });
      } else if (kind === 'spinner') {
        const h1 = Bodies.rectangle(x, y, 150 * U, 14 * U, o), h2 = Bodies.rectangle(x, y, 14 * U, 150 * U, o);
        const b = Body.create({ parts: [h1, h2], frictionAir: 0.02, density: 0.002 });
        Body.setAngle(b, a);
        p.bodies = [b]; p.pin = Constraint.create({ bodyA: b, pointB: { x, y }, length: 0, stiffness: 1 });
      } else {
        const wl = 14 * U, cw = 110 * U, ch = 80 * U;
        const parts = [Bodies.rectangle(x - cw / 2, y, wl, ch, o), Bodies.rectangle(x + cw / 2, y, wl, ch, o), Bodies.rectangle(x, y + ch / 2, cw + wl, wl, o)];
        const b = Body.create({ parts, isStatic: true });
        Body.setAngle(b, a);
        p.bodies = [b];
      }
      Composite.add(world, p.bodies);
      if (p.pin) Composite.add(world, p.pin);
      pieces.push(p);
      return p;
    }
    function remove(p: Piece) {
      Composite.remove(world, p.bodies); if (p.pin) Composite.remove(world, p.pin);
      pieces.splice(pieces.indexOf(p), 1);
    }
    function moveTo(p: Piece, x: number, y: number) {
      p.x = x; p.y = y;
      for (const b of p.bodies) { Body.setPosition(b, { x, y }); Body.setVelocity(b, { x: 0, y: 0 }); Body.setAngularVelocity(b, 0); }
      if (p.pin) p.pin.pointB = { x, y };
    }
    function turn(p: Piece) {
      p.a += Math.PI / 8;
      for (const b of p.bodies) { Body.setAngle(b, p.a); Body.setAngularVelocity(b, 0); }
    }
    function sample() {
      // a starter run: zig-zag ramps down to a cup
      const tx = tubeX();
      make('ramp', tx + 95 * U, H * 0.3, 0.3);
      make('ramp', tx + 150 * U, H * 0.5, -0.3);
      make('short', tx + 268 * U, H * 0.5 - 95 * U, Math.PI / 2);
      make('cup', tx - 45 * U, H * 0.72, 0);
      make('bumper', tx + 360 * U, H * 0.62, 0);
    }
    const tubeX = () => W * 0.18;
    function drop() {
      if (Composite.allBodies(world).filter(b => b.label === 'marble').length > 40) return;
      const m = Bodies.circle(tubeX() + rand(-4, 4), 90, 15 * U, { label: 'marble', restitution: 0.45, friction: 0.005, frictionAir: 0.002, density: 0.003 });
      marbleCol.set(m.id, pick(COLORS).hex);
      Composite.add(world, m);
      tone(PENTA[Math.floor(rand(4, 9))], 0.12, 'sine', 0.15); buzz(8);
    }

    // bounces and landings make little sounds
    Events.on(engine, 'collisionStart', ev => {
      for (const pr of ev.pairs) {
        const m = pr.bodyA.label === 'marble' ? pr.bodyA : pr.bodyB.label === 'marble' ? pr.bodyB : null;
        if (!m) continue;
        const other = m === pr.bodyA ? pr.bodyB : pr.bodyA;
        const sp = m.speed;
        if (other.restitution > 1) { tone(PENTA[Math.floor(rand(5, 10))], 0.15, 'triangle', 0.2); }
        else if (sp > 3) tone(rand(500, 900), 0.05, 'sine', Math.min(0.12, sp * 0.01));
      }
    });

    let started = false;
    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== W || h !== H) { W = w; H = h; U = Math.min(w, h) / 650; }
      if (!started) { started = true; if (!built) { built = true; sample(); } }
      Engine.update(engine, Math.min(dt, 1 / 30) * 1000);
      ctx.clearRect(0, 0, w, h);
      // marbles in a cup ring the bell; marbles that fall away disappear
      for (const b of Composite.allBodies(world)) {
        if (b.label !== 'marble') continue;
        if (b.position.y > h + 60 || b.position.x < -60 || b.position.x > w + 60) { Composite.remove(world, b); continue; }
        for (const p of pieces) if (p.kind === 'cup') {
          const c = p.bodies[0], bb = c.bounds;
          if (b.position.x > bb.min.x + 8 * U && b.position.x < bb.max.x - 8 * U && b.position.y > bb.min.y + 10 * U && b.position.y < bb.max.y && b.speed < 2.5 && !(b as any).inCup) {
            (b as any).inCup = true; caught++; p.got = 1;
            [0, 4, 7].forEach((n, k) => tone(PENTA[n + 3], 0.3, 'triangle', 0.2, k * 0.07));
            sparkles.push({ x: c.position.x, y: c.position.y - 40 * U, t: 0 });
            if (caught % 10 === 0) api.reward(c.position.x, c.position.y);
            setTimeout(() => Composite.remove(world, b), 900);
          }
        }
      }
      // the tube at the top left
      const tx = tubeX();
      ctx.fillStyle = '#00000022'; roundRect(ctx, tx - 26 * U + 6, 60, 52 * U, 70, 14); ctx.fill();
      const tg = ctx.createLinearGradient(tx - 26 * U, 0, tx + 26 * U, 0); tg.addColorStop(0, '#9aa7b8'); tg.addColorStop(0.4, '#e6ebf0'); tg.addColorStop(1, '#7b8594');
      ctx.fillStyle = tg; roundRect(ctx, tx - 26 * U, 54, 52 * U, 70, 14); ctx.fill();
      ctx.fillStyle = '#4a3f35'; roundRect(ctx, tx - 18 * U, 110, 36 * U, 14, 6); ctx.fill();
      // pieces
      for (const p of pieces) {
        const col = PIECE_COL[p.kind];
        p.got = Math.max(0, p.got - dt * 2);
        for (const b of p.bodies) {
          const parts = b.parts.length > 1 ? b.parts.slice(1) : [b];
          for (const q of parts) {
            ctx.beginPath();
            if (p.kind === 'bumper') ctx.arc(b.position.x, b.position.y, 28 * U * (1 + p.got * 0.2), 0, 7);
            else { q.vertices.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)); ctx.closePath(); }
            ctx.save(); ctx.shadowColor = '#0004'; ctx.shadowOffsetY = 6; ctx.shadowBlur = 8;
            const g = ctx.createLinearGradient(0, q.bounds.min.y, 0, q.bounds.max.y); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.85));
            ctx.fillStyle = g; ctx.fill(); ctx.restore();
            ctx.strokeStyle = shade(col, 0.65); ctx.lineWidth = 2.5; ctx.stroke();
          }
          if (p.kind === 'bumper') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.position.x, b.position.y, 12 * U, 0, 7); ctx.fill(); }
        }
        if (p.pin) { ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(p.x, p.y, 8 * U, 0, 7); ctx.fill(); ctx.fillStyle = '#c9d1db'; ctx.beginPath(); ctx.arc(p.x, p.y, 4 * U, 0, 7); ctx.fill(); }
        if (p.kind === 'seesaw') { ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.moveTo(p.x, p.y + 6 * U); ctx.lineTo(p.x - 18 * U, p.y + 40 * U); ctx.lineTo(p.x + 18 * U, p.y + 40 * U); ctx.fill(); }
      }
      if (popPiece) { ctx.strokeStyle = '#f7d046'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(popPiece.x, popPiece.y, 80 * U, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      // marbles: glassy with a highlight
      for (const b of Composite.allBodies(world)) {
        if (b.label !== 'marble') continue;
        const c = marbleCol.get(b.id) || '#55a6e8', r = 15 * U;
        const g = ctx.createRadialGradient(b.position.x - r * 0.35, b.position.y - r * 0.4, r * 0.1, b.position.x, b.position.y, r);
        g.addColorStop(0, '#fff'); g.addColorStop(0.3, shade(c, 1.2)); g.addColorStop(1, shade(c, 0.7));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.position.x, b.position.y, r, 0, 7); ctx.fill();
      }
      for (let i = sparkles.length - 1; i >= 0; i--) { const s = sparkles[i]; s.t += dt; if (s.t > 1) { sparkles.splice(i, 1); continue; } ctx.globalAlpha = 1 - s.t; ctx.fillStyle = '#000'; ctx.font = `${40 * U + 10}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('🔔', s.x, s.y - s.t * 50); ctx.globalAlpha = 1; }
      ctx.font = `bold ${Math.max(28, 40 * U)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 6; ctx.strokeStyle = '#8a5a3b'; ctx.fillStyle = '#fff';
      ctx.strokeText(`🔔 ${caught}`, w / 2, 44); ctx.fillText(`🔔 ${caught}`, w / 2, 44);
      void t;
    });

    // palette: drag pieces on; the red button drops marbles
    const pal = el('div', 'mr-pal', stage);
    const dropBtn = el('button', 'mr-b drop', pal, '🔮');
    let dropTimer = 0;
    dropBtn.addEventListener('pointerdown', () => { drop(); clearInterval(dropTimer); dropTimer = window.setInterval(drop, 260); });
    const stopDrop = () => clearInterval(dropTimer);
    dropBtn.addEventListener('pointerup', stopDrop); dropBtn.addEventListener('pointercancel', stopDrop); dropBtn.addEventListener('pointerleave', stopDrop);
    (['ramp', 'short', 'bumper', 'seesaw', 'spinner', 'cup'] as Kind[]).forEach((k, i) => {
      const b = el('button', 'mr-b', pal, ICON[k]);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); closePop(); sfx.plink(i);
        const g = el('div', 'mr-ghost', document.body, ICON[k]);
        const mv = (ev: PointerEvent) => { g.style.left = ev.clientX + 'px'; g.style.top = ev.clientY + 'px'; };
        mv(e); b.setPointerCapture(e.pointerId);
        const up = (ev: PointerEvent) => {
          b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up);
          g.remove();
          const r = cv.canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
          if (y < 70 || y > H - 110 || pieces.length >= 24) return;
          make(k, x, y, k === 'ramp' ? 0.25 : k === 'short' ? -0.25 : 0);
          tone(PENTA[i + 3], 0.2, 'triangle', 0.22); buzz(10);
        };
        b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      });
    });
    const clear = el('button', 'mr-b clear', pal, '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>');
    clear.addEventListener('click', () => { [...pieces].forEach(remove); for (const b of Composite.allBodies(world)) if (b.label === 'marble') Composite.remove(world, b); closePop(); sfx.whoosh(); });

    // tap a piece for turn / remove; drag a piece to move it
    const pop = el('div', 'mr-pop', stage);
    pop.innerHTML = '<button style="background:#55a6e8" class="rot"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M19 12a7 7 0 1 1-2-5"/><path d="M20 3v5h-5"/></svg></button><button style="background:#ef6461" class="del"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
    let popPiece: Piece | null = null;
    function openPop(p: Piece) { popPiece = p; pop.style.left = p.x + 'px'; pop.style.top = (p.y - 80 * U) + 'px'; pop.classList.add('on'); sfx.tap(); }
    function closePop() { popPiece = null; pop.classList.remove('on'); }
    pop.querySelector('.rot')!.addEventListener('click', () => { if (popPiece) { turn(popPiece); tone(PENTA[5], 0.12, 'triangle', 0.18); } });
    pop.querySelector('.del')!.addEventListener('click', () => { if (popPiece) { remove(popPiece); sfx.whoosh(); } closePop(); });

    let drag: { p: Piece; id: number; sx: number; sy: number; moved: boolean } | null = null;
    const pos = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.canvas.addEventListener('pointerdown', e => {
      const q = pos(e);
      const hitP = pieces.find(p => Query.point(p.bodies, q).length > 0 || Math.hypot(p.x - q.x, p.y - q.y) < 34 * U);
      if (!hitP) { closePop(); if (q.y < 160 && Math.abs(q.x - tubeX()) < 60) drop(); return; }
      drag = { p: hitP, id: e.pointerId, sx: q.x, sy: q.y, moved: false };
      cv.canvas.setPointerCapture(e.pointerId);
    });
    cv.canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const q = pos(e);
      if (!drag.moved && Math.hypot(q.x - drag.sx, q.y - drag.sy) < 10) return;
      if (!drag.moved) { drag.moved = true; closePop(); }
      moveTo(drag.p, Math.max(20, Math.min(W - 20, q.x)), Math.max(80, Math.min(H - 110, q.y)));
    });
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) { if (popPiece === drag.p) closePop(); else openPop(drag.p); }
      else tone(PENTA[3], 0.1, 'triangle', 0.15);
      drag = null;
    };
    cv.canvas.addEventListener('pointerup', up); cv.canvas.addEventListener('pointercancel', up);
    return () => { cv.stop(); clearInterval(dropTimer); Engine.clear(engine); };
  },
};
