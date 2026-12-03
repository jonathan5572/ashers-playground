import type { Game } from '../types';
import { rand, buzz, shade } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';
import Matter from 'matter-js';

// Puff fling: pull back the fluffy puff in the tree-branch slingshot and let go.
// Little friends are stuck in bubbles on block towers; knock the bubbles down or
// bump them and they pop, and the friend flies home. Unlimited puffs, endless levels.
type Kind = 'plank' | 'post' | 'cube' | 'stone';
const FRIENDS = ['#f7d046', '#f28cc0', '#6cc070', '#55a6e8', '#f59a3c', '#a17be0'];
const PUFFS = ['#ef6461', '#f59a3c', '#55a6e8', '#a17be0', '#f28cc0'];

function seeded(n: number) {
  let s = (n * 9973 + 12345) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const fling: Game = {
  id: 'fling',
  name: 'Puff fling',
  guide: 'A slingshot game with endless levels. Pull back the fluffy puff in the tree-branch slingshot (on the left) and let go; the dotted line shows where it will fly. Little friends are stuck in bubbles on towers of blocks; bump a bubble or knock it to the ground and it pops, and the friend flies away happy. Free all the friends to finish the level. Puffs never run out and there is no way to lose; the arrow button skips to the next level and the circle arrow rebuilds the level. Levels get bigger with more towers, stone blocks and friends. Teaches: aiming, force and angle, cause and effect, patience.',
  icon: '🎯',
  color: '#ef6461',
  start(stage, api) {
    const { Engine, Bodies, Body, Composite, Events } = Matter;
    const engine = Engine.create(); const world = engine.world;
    engine.gravity.y = 1;
    let W = 0, H = 0, U = 1, groundY = 0, first = true;
    let level = 0;
    try { level = Number(localStorage.getItem('ap-lvl-fling') || 0); } catch { /* */ }
    let blocks: { b: Matter.Body; kind: Kind; w: number; h: number }[] = [];
    let bubbles: { b: Matter.Body; col: string; popped: boolean; age: number }[] = [];
    let puffs: { b: Matter.Body; col: string; still: number }[] = [];
    const freed: { x: number; y: number; col: string; t: number }[] = [];
    const pops: { x: number; y: number; t: number }[] = [];
    let aim: { x: number; y: number } | null = null, nextCol = 0, done = 0, touched = false, ground: Matter.Body | null = null;
    const sling = () => ({ x: Math.max(190 * U, W * 0.17), y: groundY - 150 * U });

    function build() {
      Composite.clear(world, false);
      blocks = []; bubbles = []; puffs = []; freed.length = 0; done = 0;
      ground = Bodies.rectangle(W / 2, groundY + 200, W * 4, 400, { isStatic: true, label: 'ground', friction: 0.9 });
      Composite.add(world, ground);
      const r = seeded(level);
      const n = level;
      const towers = Math.min(3, 1 + Math.floor(n / 5) + (r() < 0.3 && n > 2 ? 1 : 0));
      const friends = Math.min(6, 1 + Math.floor(n / 3));
      const left = W * 0.5, right = W - 70 * U, span = right - left;
      const spots: { x: number; y: number }[] = [];
      for (let k = 0; k < towers; k++) {
        const cx = towers === 1 ? left + span * (0.4 + r() * 0.3) : left + span * (k + 0.5) / towers;
        const maxF = Math.max(1, Math.min(3, Math.floor((groundY - 160 * U) / (145 * U))));
        const floors = Math.max(1, Math.min(maxF, 1 + Math.floor(r() * (1 + n / 5))));
        const wid = Math.min((90 + r() * 60) * U, span / towers - 80 * U);
        let y = groundY;
        const stone = n > 12 && r() < 0.35;
        for (let f = 0; f < floors; f++) {
          const ph = (90 + r() * 30) * U, pw = 22 * U;
          add(stone ? 'stone' : 'post', cx - wid / 2, y - ph / 2, pw, ph);
          add(stone ? 'stone' : 'post', cx + wid / 2, y - ph / 2, pw, ph);
          spots.push({ x: cx, y: y - 30 * U });
          y -= ph;
          add('plank', cx, y - 11 * U, wid + 50 * U, 22 * U);
          y -= 22 * U;
          if (f === floors - 1) spots.push({ x: cx, y: y - 30 * U });
          // narrower floors going up
        }
        if (r() < 0.5) { add('cube', cx - wid / 4, y - 27 * U, 54 * U, 54 * U); add('cube', cx + wid / 4, y - 27 * U, 54 * U, 54 * U); spots.pop(); spots.push({ x: cx, y: y - 84 * U }); }
      }
      // put friends in bubbles on the spots, top spots first
      const order = spots.sort((a, b) => a.y - b.y);
      for (let i = 0; i < Math.min(friends, order.length); i++) {
        const s = order[i];
        const b = Bodies.circle(s.x, s.y, 28 * U, { label: 'bubble', density: 0.0006, restitution: 0.3, friction: 0.4 });
        bubbles.push({ b, col: FRIENDS[(i + level) % FRIENDS.length], popped: false, age: 0 });
        Composite.add(world, b);
      }
      function add(kind: Kind, x: number, y: number, w: number, h: number) {
        const b = Bodies.rectangle(x, y, w, h, { label: 'block', density: kind === 'stone' ? 0.004 : 0.0015, friction: 0.7, frictionStatic: 1, restitution: 0.05, chamfer: { radius: 4 * U } });
        blocks.push({ b, kind, w, h }); Composite.add(world, b);
      }
      // let the towers settle quietly before play
      for (let i = 0; i < 90; i++) Engine.update(engine, 1000 / 60);
      for (const bb of bubbles) bb.age = 0;
    }

    function pop(bb: typeof bubbles[0]) {
      if (bb.popped) return;
      bb.popped = true; Composite.remove(world, bb.b);
      pops.push({ x: bb.b.position.x, y: bb.b.position.y, t: 0 });
      freed.push({ x: bb.b.position.x, y: bb.b.position.y, col: bb.col, t: 0 });
      sfx.pop(); tone(PENTA[5 + (bubbles.filter(b => b.popped).length % 5)], 0.3, 'triangle', 0.2, 0.08); buzz(15);
      if (bubbles.every(b => b.popped) && !done) {
        done = 0.001; speak(pick2(['Everybody is free!', 'Hooray!', 'You did it!']));
        setTimeout(() => api.reward(W * 0.7, H * 0.4), 300);
      }
    }
    const pick2 = (a: string[]) => a[Math.floor(Math.random() * a.length)];

    Events.on(engine, 'collisionStart', ev => {
      for (const pr of ev.pairs) {
        const A = pr.bodyA, B = pr.bodyB;
        const rel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
        for (const [x, o] of [[A, B], [B, A]] as const) {
          if (x.label !== 'bubble') continue;
          const bb = bubbles.find(q => q.b === x);
          if (!bb || bb.age < 0.5) continue;
          if (o.label === 'ground' || o.label === 'puff' || rel > 2.2) pop(bb);
        }
        if ((A.label === 'block' || B.label === 'block') && rel > 3) tone(rand(140, 260), 0.07, 'triangle', Math.min(0.15, rel * 0.015));
      }
    });

    function launch(vx: number, vy: number) {
      const s = sling();
      const col = PUFFS[nextCol++ % PUFFS.length];
      const b = Bodies.circle(s.x, s.y, 24 * U, { label: 'puff', density: 0.006, restitution: 0.35, friction: 0.5, frictionAir: 0 });
      Body.setVelocity(b, { x: vx, y: vy });
      Composite.add(world, b); puffs.push({ b, col, still: 0 });
      if (puffs.length > 4) { Composite.remove(world, puffs[0].b); puffs.shift(); }
      slide(250, 900, 0.3, 'sine', 0.2); buzz(20);
    }
    const maxPull = () => 140 * U;
    const vFor = (dx: number, dy: number) => {
      const k = Math.sqrt(1.15 * W * 0.28) / maxPull();
      return { x: -dx * k, y: -dy * k };
    };

    let acc = 0;
    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (first || w !== W || h !== H) {
        W = w; H = h; U = Math.min(w, h) / 650; groundY = h - 70 * U; build();
        if (first) setTimeout(() => speak('Pull back the puff and let go!'), 600);
        first = false;
      }
      acc += dt; let steps = 0;
      while (acc > 1 / 60 && steps < 4) { Engine.update(engine, 1000 / 60); acc -= 1 / 60; steps++; }
      for (const bb of bubbles) bb.age += dt;
      for (const bb of bubbles) if (!bb.popped && (bb.b.position.y > h + 100 || bb.b.position.x < -100 || bb.b.position.x > w + 100)) pop(bb);
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.still = p.b.speed < 0.3 ? p.still + dt : 0; if (p.still > 2 || p.b.position.x > w + 200 || p.b.position.y > h + 200) { Composite.remove(world, p.b); puffs.splice(i, 1); } }
      if (done) { done += dt; if (done > 3) { level++; try { localStorage.setItem('ap-lvl-fling', String(level)); } catch { /* */ } build(); } }

      // sky, far hills, ground
      const sky = ctx.createLinearGradient(0, 0, 0, groundY); sky.addColorStop(0, '#7cc8f0'); sky.addColorStop(1, '#e4f6fb');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffffd0'; for (let i = 0; i < 4; i++) { const cx = ((i * 0.31 + t * 0.006) % 1.2) * w - 0.1 * w, cy = 70 * U + (i % 2) * 50 * U; ctx.beginPath(); ctx.arc(cx, cy, 30 * U, 0, 7); ctx.arc(cx + 34 * U, cy - 12 * U, 38 * U, 0, 7); ctx.arc(cx + 70 * U, cy, 28 * U, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#b9e29a'; ctx.beginPath(); ctx.moveTo(0, groundY); for (let x = 0; x <= w; x += 30) ctx.lineTo(x, groundY - 70 * U - Math.sin(x * 0.005 + 2) * 40 * U); ctx.lineTo(w, groundY); ctx.fill();
      ctx.fillStyle = '#8fca78'; ctx.fillRect(0, groundY, w, h - groundY);
      ctx.fillStyle = '#7bbb66'; ctx.fillRect(0, groundY, w, 10 * U);
      ctx.fillStyle = '#9fd67f'; for (let x = 0; x < w; x += 26) { ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x + 6, groundY - 12 * U); ctx.lineTo(x + 12, groundY); ctx.fill(); }

      // blocks
      for (const k of blocks) {
        const b = k.b; ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
        const base = k.kind === 'stone' ? '#a8b0ba' : k.kind === 'cube' ? '#e7a85a' : k.kind === 'plank' ? '#d99a5b' : '#c98a4e';
        const g = ctx.createLinearGradient(0, -k.h / 2, 0, k.h / 2); g.addColorStop(0, shade(base, 1.18)); g.addColorStop(1, shade(base, 0.85));
        ctx.fillStyle = g; roundRect(ctx, -k.w / 2, -k.h / 2, k.w, k.h, 5 * U); ctx.fill();
        ctx.strokeStyle = shade(base, 0.65); ctx.lineWidth = 2.5; ctx.stroke();
        if (k.kind === 'plank' || k.kind === 'post') { ctx.strokeStyle = shade(base, 0.78); ctx.lineWidth = 1.5; ctx.beginPath(); if (k.w > k.h) { ctx.moveTo(-k.w / 2 + 8, -2); ctx.lineTo(k.w / 2 - 8, -2); } else { ctx.moveTo(-2, -k.h / 2 + 8); ctx.lineTo(-2, k.h / 2 - 8); } ctx.stroke(); }
        if (k.kind === 'cube') { ctx.fillStyle = '#fff8'; ctx.beginPath(); ctx.arc(0, 0, k.w * 0.18, 0, 7); ctx.fill(); }
        if (k.kind === 'stone') { ctx.fillStyle = shade(base, 0.85); ctx.beginPath(); ctx.arc(-k.w * 0.15, -k.h * 0.2, 4 * U, 0, 7); ctx.arc(k.w * 0.1, k.h * 0.25, 3 * U, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      // friends in bubbles
      for (const bb of bubbles) {
        if (bb.popped) continue;
        const p = bb.b.position, r = 28 * U;
        drawFriend(ctx, p.x, p.y + 2 * U, r * 0.7, bb.col, t, false);
        const g = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, 2, p.x, p.y, r); g.addColorStop(0, '#ffffffb0'); g.addColorStop(0.6, '#bfe8ff30'); g.addColorStop(1, '#9fd8ff90');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffffffc0'; ctx.lineWidth = 2; ctx.stroke();
      }

      // the slingshot (back arm, band, puff, front arm)
      const s = sling();
      const pull = aim ? clampPull(aim.x - s.x, aim.y - s.y) : { x: 0, y: 0 };
      const pouch = { x: s.x + pull.x, y: s.y + pull.y };
      ctx.strokeStyle = '#7d5236'; ctx.lineCap = 'round';
      ctx.lineWidth = 18 * U; ctx.beginPath(); ctx.moveTo(s.x, groundY); ctx.lineTo(s.x, s.y + 60 * U); ctx.stroke();
      ctx.lineWidth = 13 * U; ctx.beginPath(); ctx.moveTo(s.x, s.y + 64 * U); ctx.quadraticCurveTo(s.x + 6 * U, s.y + 20 * U, s.x + 26 * U, s.y - 14 * U); ctx.stroke();
      ctx.strokeStyle = '#a0522d'; ctx.lineWidth = 6 * U; ctx.beginPath(); ctx.moveTo(s.x + 26 * U, s.y - 12 * U); ctx.lineTo(pouch.x, pouch.y); ctx.stroke();
      // trajectory dots
      if (aim && Math.hypot(pull.x, pull.y) > 20 * U) {
        const v = vFor(pull.x, pull.y); let x = s.x, y = s.y, vx = v.x, vy = v.y;
        ctx.fillStyle = '#ffffffd0';
        for (let i = 1; i < 60; i++) { x += vx; y += vy; vy += 0.278; if (i % 4 === 0) { ctx.beginPath(); ctx.arc(x, y, Math.max(2, 6 * U - i * 0.06), 0, 7); ctx.fill(); } if (y > groundY) break; }
      }
      const pc = PUFFS[nextCol % PUFFS.length];
      drawPuff(ctx, pouch.x, pouch.y, 24 * U, pc, t, !!aim);
      ctx.strokeStyle = '#a0522d'; ctx.lineWidth = 6 * U; ctx.beginPath(); ctx.moveTo(pouch.x, pouch.y); ctx.lineTo(s.x - 22 * U, s.y - 12 * U); ctx.stroke();
      ctx.strokeStyle = '#7d5236'; ctx.lineWidth = 13 * U; ctx.beginPath(); ctx.moveTo(s.x, s.y + 64 * U); ctx.quadraticCurveTo(s.x - 6 * U, s.y + 20 * U, s.x - 22 * U, s.y - 14 * U); ctx.stroke();
      ctx.fillStyle = '#6cc070'; ctx.beginPath(); ctx.ellipse(s.x - 26 * U, s.y - 18 * U, 10 * U, 6 * U, -0.6, 0, 7); ctx.fill();

      // flying puffs
      for (const p of puffs) { ctx.save(); ctx.translate(p.b.position.x, p.b.position.y); ctx.rotate(p.b.angle); drawPuff(ctx, 0, 0, 24 * U, p.col, t, true); ctx.restore(); }
      // pops and freed friends floating home
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 0.4) { pops.splice(i, 1); continue; } ctx.strokeStyle = `rgba(255,255,255,${1 - p.t / 0.4})`; ctx.lineWidth = 3; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r1 = 30 * U + p.t * 120 * U; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * r1 * 0.7, p.y + Math.sin(a) * r1 * 0.7); ctx.lineTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1); ctx.stroke(); } }
      for (let i = freed.length - 1; i >= 0; i--) {
        const f = freed[i]; f.t += dt; if (f.t > 3) { freed.splice(i, 1); continue; }
        const x = f.x + Math.sin(f.t * 4) * 20 * U + f.t * 30 * U, y = f.y - f.t * 110 * U - Math.min(1, f.t) * 20 * U;
        ctx.globalAlpha = Math.min(1, 3 - f.t); drawFriend(ctx, x, y, 22 * U, f.col, t, true);
        ctx.fillStyle = '#000'; ctx.font = `${22 * U + 6}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('❤️', x + 26 * U, y - 26 * U - f.t * 10); ctx.globalAlpha = 1;
      }
      // level number and friends left
      const left = bubbles.filter(b => !b.popped).length;
      ctx.font = `bold ${Math.max(24, 32 * U)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 6; ctx.strokeStyle = '#2f6f9a'; ctx.fillStyle = '#fff';
      const label = `${level + 1}`; ctx.strokeText(label, w / 2 - 70 * U, 44); ctx.fillText(label, w / 2 - 70 * U, 44);
      for (let i = 0; i < bubbles.length; i++) { const x = w / 2 - 20 * U + i * 40 * U; drawFriend(ctx, x, 44, 14 * U, bubbles[i].col, t, false); if (!bubbles[i].popped) { ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, 44, 18 * U, 0, 7); ctx.stroke(); } }
      void left;
      if (!touched) { const k = (t * 0.6) % 1; ctx.fillStyle = '#000'; ctx.font = `${56 * U}px system-ui`; ctx.fillText('👆', s.x - k * 100 * U + 10 * U, s.y + k * 50 * U + 30 * U); }
    });

    function clampPull(dx: number, dy: number) {
      const d = Math.hypot(dx, dy), m = maxPull();
      if (dx > 10 * U) dx = 10 * U; // only pull backwards
      return d > m ? { x: dx / d * m, y: dy / d * m } : { x: dx, y: dy };
    }

    let pid = -1;
    const pos = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.canvas.addEventListener('pointerdown', e => {
      const q = pos(e), s = sling();
      if (q.x > W * 0.45 && Math.hypot(q.x - s.x, q.y - s.y) > 160 * U) return;
      pid = e.pointerId; cv.canvas.setPointerCapture(pid); touched = true;
      aim = { x: Math.min(q.x, s.x), y: q.y }; tone(300, 0.1, 'triangle', 0.15);
    });
    let lastTick = 0;
    cv.canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== pid || !aim) return; aim = pos(e);
      const s = sling(), p = clampPull(aim.x - s.x, aim.y - s.y), d = Math.hypot(p.x, p.y);
      if (Math.abs(d - lastTick) > 25 * U) { lastTick = d; tone(200 + d / U * 3, 0.05, 'triangle', 0.08); }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid || !aim) return; pid = -1;
      const s = sling(), p = clampPull(aim.x - s.x, aim.y - s.y); aim = null; lastTick = 0;
      if (Math.hypot(p.x, p.y) > 20 * U) { const v = vFor(p.x, p.y); launch(v.x, v.y); }
    };
    cv.canvas.addEventListener('pointerup', up); cv.canvas.addEventListener('pointercancel', up);

    // skip and rebuild buttons
    const mk = (html: string, right: number, fn: () => void) => {
      const b = document.createElement('button'); b.innerHTML = html;
      const sz = innerHeight < 500 ? 50 : 62;
      b.style.cssText = `position:absolute;left:calc(var(--safe-l) + ${right}px);top:calc(var(--safe-t) + 12px);width:${sz}px;height:${sz}px;border-radius:50%;border:none;background:#fff;font-size:32px;display:grid;place-items:center;box-shadow:0 5px 0 #0000001c,0 10px 16px #4a3f3522;z-index:2;`;
      b.addEventListener('click', fn); stage.appendChild(b); return b;
    };
    const again = mk('↻', innerHeight < 500 ? 84 : 96, () => { sfx.whoosh(); build(); });
    const skip = mk('⏭️', innerHeight < 500 ? 144 : 168, () => { sfx.whoosh(); level++; try { localStorage.setItem('ap-lvl-fling', String(level)); } catch { /* */ } build(); });
    again.style.fontWeight = '900'; again.style.color = '#4a3f35';
    return () => { cv.stop(); Events.off(engine, 'collisionStart'); Composite.clear(world, false); Engine.clear(engine); again.remove(); skip.remove(); };
  },
};

function drawPuff(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, t: number, scared: boolean) {
  // a fluffy pom-pom: a ring of soft bumps around a round body, with a happy face
  ctx.fillStyle = shade(col, 0.85);
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + t * 0.2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * 0.32, 0, 7); ctx.fill(); }
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r); g.addColorStop(0, shade(col, 1.3)); g.addColorStop(1, col);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.12, r * 0.22, 0, 7); ctx.arc(x + r * 0.28, y - r * 0.12, r * 0.22, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2420'; ctx.beginPath(); ctx.arc(x - r * 0.24, y - r * 0.1, r * 0.11, 0, 7); ctx.arc(x + r * 0.32, y - r * 0.1, r * 0.11, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b2420'; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.beginPath();
  if (scared) ctx.arc(x, y + r * 0.3, r * 0.14, 0, 7); else ctx.arc(x, y + r * 0.18, r * 0.22, 0.3, Math.PI - 0.3);
  ctx.stroke();
}

function drawFriend(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, t: number, flying: boolean) {
  // a round little critter with ears, tiny wings when it flies home
  if (flying) { ctx.fillStyle = '#ffffffd0'; const f = Math.sin(t * 25) * 0.5; ctx.beginPath(); ctx.ellipse(x - r * 0.95, y - r * 0.2, r * 0.55, r * 0.3, -0.5 + f, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + r * 0.95, y - r * 0.2, r * 0.55, r * 0.3, 0.5 - f, 0, 7); ctx.fill(); }
  ctx.fillStyle = shade(col, 0.85); ctx.beginPath(); ctx.arc(x - r * 0.6, y - r * 0.75, r * 0.3, 0, 7); ctx.arc(x + r * 0.6, y - r * 0.75, r * 0.3, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, col);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2420'; ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.1, r * 0.12, 0, 7); ctx.arc(x + r * 0.32, y - r * 0.1, r * 0.12, 0, 7); ctx.fill();
  ctx.fillStyle = '#f28c9c80'; ctx.beginPath(); ctx.arc(x - r * 0.55, y + r * 0.2, r * 0.16, 0, 7); ctx.arc(x + r * 0.55, y + r * 0.2, r * 0.16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b2420'; ctx.lineWidth = Math.max(1.2, r * 0.08); ctx.beginPath(); ctx.arc(x, y + r * 0.12, r * 0.2, 0.3, Math.PI - 0.3); ctx.stroke();
}
