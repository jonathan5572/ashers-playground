import type { Game } from '../types';
import { scene } from '../scene';
import { el, COLORS, pick, burst, shade } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA, slide } from '../audio';
import Matter from 'matter-js';

// Stack wobbly blocks as high as the star. Tap a shape to get a block, drag it, let go to drop.
type Shape = 'square' | 'long' | 'tall' | 'tri' | 'ball' | 'arch';
const SHAPES: { s: Shape; svg: string }[] = [
  { s: 'square', svg: '<rect x="10" y="10" width="40" height="40" rx="5" fill="#ef6461"/>' },
  { s: 'long', svg: '<rect x="4" y="22" width="52" height="16" rx="4" fill="#55a6e8"/>' },
  { s: 'tall', svg: '<rect x="22" y="4" width="16" height="52" rx="4" fill="#6cc070"/>' },
  { s: 'tri', svg: '<path d="M30 8 54 50H6Z" fill="#f7d046" stroke="#f7d046" stroke-width="4" stroke-linejoin="round"/>' },
  { s: 'arch', svg: '<path d="M4 50V20h52v30H42a12 12 0 0 0-24 0Z" fill="#a17be0"/>' },
  { s: 'ball', svg: '<circle cx="30" cy="30" r="20" fill="#f6a04d"/>' },
];

const css = `
.tw-bar { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 10px); display:flex; justify-content:center; gap:clamp(6px,1.6vw,14px); z-index:3; }
.tw-b { width:clamp(58px,10vmin,84px); aspect-ratio:1; border-radius:20px; background:#ffffffcc; display:grid; place-items:center; }
.tw-b svg { width:80%; height:80%; }
.tw-b:active { transform: scale(.9); }
.tw-b.clear { background:#ef6461; }
`;

export const tower: Game = {
  id: 'tower',
  name: 'Block tower',
  guide: 'Tap a block shape at the bottom; it appears at the top. Drag it where you want and let go to drop it. Blocks are wobbly and can fall, which is part of the fun. Reach the star line to win; the star moves higher each time. The red button clears the table. Teaches: balance, gravity, shapes, patience.',
  icon: '🧱',
  color: '#55a6e8',
  start(stage, api) {
    scene(stage, 'playroom');
    el('style', '', stage, css);
    const { Engine, Bodies, Body, Composite, Query } = Matter;
    const engine = Engine.create({ gravity: { x: 0, y: 1 } });
    const world = engine.world;
    let W = 0, H = 0, U = 1, ground: Matter.Body | null = null;
    let starLevel = 0, starY = 0, celebrate = 0;
    const colors = new Map<number, string>();
    const shapes = new Map<number, Shape>();
    let held: Matter.Body | null = null, holdX = 0, holdY = 0;

    function build(w: number, h: number) {
      W = w; H = h; U = Math.min(w, h) / 600;
      if (ground) Composite.remove(world, ground);
      ground = Bodies.rectangle(w / 2, h - 110 - 20, Math.min(w * 0.7, 700), 40, { isStatic: true, friction: 1 });
      Composite.add(world, ground);
      setStar();
    }
    function setStar() { starY = H - 130 - (140 + starLevel * 70) * U; if (starY < 120) starY = 120; }

    function make(s: Shape, x: number, y: number) {
      const u = U * 1.1, o = { friction: 0.9, frictionStatic: 1, restitution: 0.05, density: 0.002 };
      let b: Matter.Body;
      if (s === 'square') b = Bodies.rectangle(x, y, 70 * u, 70 * u, { ...o, chamfer: { radius: 6 } });
      else if (s === 'long') b = Bodies.rectangle(x, y, 150 * u, 34 * u, { ...o, chamfer: { radius: 6 } });
      else if (s === 'tall') b = Bodies.rectangle(x, y, 34 * u, 110 * u, { ...o, chamfer: { radius: 6 } });
      else if (s === 'tri') b = Bodies.polygon(x, y, 3, 46 * u, o);
      else if (s === 'ball') b = Bodies.circle(x, y, 32 * u, { ...o, friction: 0.5 });
      else {
        // an arch made of two legs and a top joined together
        const top = Bodies.rectangle(x, y - 22 * u, 120 * u, 26 * u, o);
        const l = Bodies.rectangle(x - 45 * u, y + 14 * u, 30 * u, 48 * u, o);
        const r = Bodies.rectangle(x + 45 * u, y + 14 * u, 30 * u, 48 * u, o);
        b = Body.create({ parts: [top, l, r], ...o });
      }
      if (s === 'tri') Body.setAngle(b, -Math.PI / 2);
      colors.set(b.id, pick(COLORS).hex);
      shapes.set(b.id, s);
      Composite.add(world, b);
      return b;
    }

    let first = true;
    const cv = setupCanvas(stage, (ctx, w, h, dt) => {
      if (first || w !== W || h !== H) { build(w, h); first = false; }
      // a held block floats where the finger is
      if (held) {
        Body.setVelocity(held, { x: (holdX - held.position.x) * 0.3, y: (holdY - held.position.y) * 0.3 });
        Body.setAngularVelocity(held, held.angularVelocity * 0.8);
        Body.setPosition(held, { x: held.position.x + (holdX - held.position.x) * 0.35, y: held.position.y + (holdY - held.position.y) * 0.35 });
      }
      Engine.update(engine, Math.min(dt, 1 / 30) * 1000);
      // remove blocks that fell off the screen
      for (const b of Composite.allBodies(world)) if (!b.isStatic && b.position.y > h + 200) { Composite.remove(world, b); }

      ctx.clearRect(0, 0, w, h);
      // star line
      ctx.strokeStyle = '#f7d046'; ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
      ctx.beginPath(); ctx.moveTo(0, starY); ctx.lineTo(w, starY); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = `${46 * U}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⭐', w - 50 * U, starY - 4);
      // table
      if (ground) {
        const gw = Math.min(w * 0.7, 700);
        ctx.fillStyle = '#c99b6b'; roundRect(ctx, w / 2 - gw / 2, h - 150, gw, 40, 10); ctx.fill();
        ctx.fillStyle = '#a07a4a'; ctx.fillRect(w / 2 - gw / 2 + 20, h - 110, 20, 60); ctx.fillRect(w / 2 + gw / 2 - 40, h - 110, 20, 60);
      }
      // blocks
      let topY = Infinity;
      for (const b of Composite.allBodies(world)) {
        if (b.isStatic) continue;
        const c = colors.get(b.id) || '#ccc';
        const parts = b.parts.length > 1 ? b.parts.slice(1) : [b];
        for (const p of parts) {
          ctx.beginPath();
          if (shapes.get(b.id) === 'ball') { ctx.arc(b.position.x, b.position.y, (b as any).circleRadius, 0, 7); }
          else { p.vertices.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)); ctx.closePath(); }
          // soft shadow, a light-from-above gradient and a darker outline give each block some weight
          ctx.save(); ctx.shadowColor = '#0003'; ctx.shadowOffsetY = 6; ctx.shadowBlur = 8;
          const gr = ctx.createLinearGradient(0, p.bounds.min.y, 0, p.bounds.max.y);
          gr.addColorStop(0, shade(c, 1.18)); gr.addColorStop(1, shade(c, 0.88));
          ctx.fillStyle = gr; ctx.fill(); ctx.restore();
          ctx.strokeStyle = shade(c, 0.72); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
        }
        ctx.fillStyle = '#ffffff44'; ctx.beginPath(); ctx.arc(b.position.x - 6 * U, b.position.y - 6 * U, 6 * U, 0, 7); ctx.fill();
        // only blocks that are resting count for the star
        if (b !== held && b.speed < 0.25 && Math.abs(b.angularVelocity) < 0.02) topY = Math.min(topY, b.bounds.min.y);
      }
      if (topY < starY && celebrate <= 0) {
        celebrate = 3;
        const r = cv.canvas.getBoundingClientRect();
        api.reward(r.left + w - 50 * U, r.top + starY);
        starLevel++; setStar();
      }
      celebrate = Math.max(0, celebrate - dt);
    });

    const bar = el('div', 'tw-bar', stage);
    SHAPES.forEach((sh, i) => {
      const b = el('button', 'tw-b', bar, `<svg viewBox="0 0 60 60">${sh.svg}</svg>`);
      b.addEventListener('click', () => {
        if (Composite.allBodies(world).length > 40) return;
        const blk = make(sh.s, W / 2, 110);
        held = blk; holdX = W / 2; holdY = 110;
        tone(PENTA[i + 2], 0.2, 'triangle', 0.2);
      });
    });
    const clear = el('button', 'tw-b clear', bar, '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>');
    clear.addEventListener('click', () => {
      for (const b of Composite.allBodies(world)) if (!b.isStatic) Composite.remove(world, b);
      held = null; starLevel = 0; setStar(); sfx.whoosh();
    });

    let pid = -1;
    const pos = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.canvas.addEventListener('pointerdown', e => {
      const p = pos(e);
      // grab a block under the finger, or keep holding the new one
      const hitB = Query.point(Composite.allBodies(world).filter(b => !b.isStatic), p);
      if (hitB.length) held = (hitB[0].parent || hitB[0]);
      if (!held) return;
      pid = e.pointerId; cv.canvas.setPointerCapture(pid);
      holdX = p.x; holdY = Math.min(p.y, H - 170);
    });
    cv.canvas.addEventListener('pointermove', e => { if (e.pointerId !== pid || !held) return; const p = pos(e); holdX = p.x; holdY = Math.min(p.y, H - 170); });
    const drop = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      if (held) { Body.setVelocity(held, { x: 0, y: 0 }); held = null; slide(500, 300, 0.2, 'sine', 0.1); }
    };
    cv.canvas.addEventListener('pointerup', drop);
    cv.canvas.addEventListener('pointercancel', drop);
    void burst;
    return () => { cv.stop(); Engine.clear(engine); };
  },
};
