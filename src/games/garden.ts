import type { Game } from '../types';
import { el, rand, pick, buzz, shade } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// Plant seeds, water them, watch them grow. Flowers bring bees; tap a bee for honey.
// Carrots and strawberries can be picked into the basket.
type Kind = 'sun' | 'tulip' | 'daisy' | 'carrot' | 'berry';
type Plant = { x: number; kind: Kind; g: number; water: number; wob: number; done: boolean; pulled: number; bloomed: boolean };
type Bee = { x: number; y: number; vx: number; vy: number; tgt: number; stay: number; spin: number; ph: number };
const SEEDS: { k: Kind; icon: string; col: string }[] = [
  { k: 'sun', icon: '🌻', col: '#f7d046' }, { k: 'tulip', icon: '🌷', col: '#ef6461' }, { k: 'daisy', icon: '🌼', col: '#f28cc0' },
  { k: 'carrot', icon: '🥕', col: '#f59a3c' }, { k: 'berry', icon: '🍓', col: '#ef4f5f' },
];

const css = `
.gd-bar { position:absolute; left:50%; transform:translateX(-50%); bottom: calc(var(--safe-b) + 10px); display:flex; gap:10px; z-index:3; padding:8px 12px; background:#ffffffb0; border-radius:26px; box-shadow: 0 6px 18px #0002; }
.gd-b { width:clamp(54px,9vmin,76px); height:clamp(54px,9vmin,76px); border-radius:20px; border:none; background:#fff; font-size:clamp(30px,5.5vmin,44px); display:grid; place-items:center; box-shadow: 0 4px 0 #0002; transition: transform .15s; }
.gd-b.sel { transform: translateY(-8px) scale(1.08); box-shadow: 0 0 0 4px #6cc070, 0 8px 0 #0002; }
.gd-b:active { transform: scale(.9); }
`;

export const garden: Game = {
  id: 'garden',
  name: 'Garden',
  guide: 'Pick a seed at the bottom (sunflower, tulip, daisy, carrot or strawberry) and tap the brown soil to plant it. Pick the watering can and rub it over the plants to water them; they grow from a seed to a sprout, a bud and a flower. Tap the sun to make it shine (everything grows faster) or the cloud to make it rain on the whole garden. Flowers bring bees; tap a bee for a drop of honey in the jar. Ripe carrots and strawberries can be tapped to pick them into the basket. Teaches: how plants grow, patience, cause and effect.',
  icon: '🌻',
  color: '#8fca78',
  start(stage, api) {
    el('style', '', stage, css);
    let W = 0, H = 0, U = 1, soilY = 0, first = true;
    let tool: Kind | 'can' = 'sun';
    const plants: Plant[] = [], bees: Bee[] = [];
    const drops: { x: number; y: number; v: number }[] = [];
    const fly: { x: number; y: number; tx: number; ty: number; t: number; e: string }[] = [];
    const sparks: { x: number; y: number; t: number; e: string }[] = [];
    let honey = 0, basket = 0, blooms = 0, sunny = 0, rain = 0, bump = 0, said = 0;
    const can = { x: 0, y: 0, on: false };
    const sunPos = () => ({ x: W * 0.12, y: 80 * U + 20 }), cloudPos = () => ({ x: W * 0.62, y: 90 * U + 10 });
    const jar = () => ({ x: W - 70 * U - 20, y: soilY - 30 * U });
    const bask = () => ({ x: 70 * U + 10, y: soilY - 20 * U });

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (first || w !== W || h !== H) {
        const old = W; W = w; H = h; U = Math.min(w, h) / 650; soilY = h * 0.68;
        if (old) for (const p of plants) p.x = p.x / old * w;
        if (first) setTimeout(() => speak('Tap the dirt to plant a seed!'), 600);
        first = false;
      }
      bump = Math.max(0, bump - dt * 3);
      sunny = Math.max(0, sunny - dt); rain = Math.max(0, rain - dt);

      // sky, hills, fence
      const sky = ctx.createLinearGradient(0, 0, 0, soilY); sky.addColorStop(0, sunny ? '#5cbff0' : '#7cc8f0'); sky.addColorStop(1, '#e4f6fb');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, soilY);
      ctx.fillStyle = '#b9e29a'; ctx.beginPath(); ctx.moveTo(0, soilY); for (let x = 0; x <= w; x += 30) ctx.lineTo(x, soilY - 90 * U - Math.sin(x * 0.004) * 40 * U); ctx.lineTo(w, soilY); ctx.fill();
      ctx.fillStyle = '#fff'; for (let x = 10; x < w; x += 46 * U) { roundRect(ctx, x, soilY - 70 * U, 22 * U, 70 * U, 6); ctx.fill(); }
      ctx.fillRect(0, soilY - 52 * U, w, 9 * U); ctx.fillRect(0, soilY - 26 * U, w, 9 * U);

      // sun (tap it) with rays that spin, and a cloud (tap it for rain)
      const s = sunPos(), sr = 44 * U * (1 + (sunny ? 0.15 * Math.sin(t * 8) : 0));
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(t * 0.3);
      ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); ctx.beginPath(); ctx.moveTo(sr * 1.1, -8 * U); ctx.lineTo(sr * 1.6, 0); ctx.lineTo(sr * 1.1, 8 * U); ctx.fill(); }
      ctx.restore();
      const sg = ctx.createRadialGradient(s.x - 10, s.y - 10, 4, s.x, s.y, sr); sg.addColorStop(0, '#fff6c2'); sg.addColorStop(1, '#ffd23f');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(s.x, s.y, sr, 0, 7); ctx.fill();
      ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(s.x - 13 * U, s.y - 6 * U, 4 * U, 0, 7); ctx.arc(s.x + 13 * U, s.y - 6 * U, 4 * U, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a3f35'; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.arc(s.x, s.y + 4 * U, 14 * U, 0.3, Math.PI - 0.3); ctx.stroke();
      const c = cloudPos(), cs = U * (1 + (rain ? 0.05 * Math.sin(t * 10) : 0));
      ctx.fillStyle = rain ? '#c9d6e0' : '#fff';
      ctx.beginPath(); ctx.arc(c.x - 50 * cs, c.y + 10 * cs, 34 * cs, 0, 7); ctx.arc(c.x, c.y - 10 * cs, 48 * cs, 0, 7); ctx.arc(c.x + 52 * cs, c.y + 8 * cs, 36 * cs, 0, 7); ctx.rect(c.x - 50 * cs, c.y + 10 * cs, 102 * cs, 34 * cs); ctx.fill();
      ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(c.x - 14 * cs, c.y + 8 * cs, 4 * cs, 0, 7); ctx.arc(c.x + 14 * cs, c.y + 8 * cs, 4 * cs, 0, 7); ctx.fill();

      // soil bed
      ctx.fillStyle = '#7bbb66'; ctx.fillRect(0, soilY - 6 * U, w, 12 * U);
      const sl = ctx.createLinearGradient(0, soilY, 0, h); sl.addColorStop(0, '#9a6a45'); sl.addColorStop(1, '#6e4a30');
      ctx.fillStyle = sl; ctx.fillRect(0, soilY, w, h - soilY);
      ctx.fillStyle = '#5e3d27'; for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc((i * 97) % w, soilY + 20 + (i * 53) % (h - soilY - 30), 3 * U, 0, 7); ctx.fill(); }

      // the jar and the basket
      const j = jar(), b = bask();
      ctx.fillStyle = '#ffffffd0'; roundRect(ctx, j.x - 32 * U, j.y - 50 * U, 64 * U, 72 * U, 14 * U); ctx.fill();
      const hf = Math.min(1, honey / 20);
      ctx.fillStyle = '#f6a823'; roundRect(ctx, j.x - 28 * U, j.y + 18 * U - 64 * U * hf, 56 * U, 64 * U * hf + 0.1, 10 * U); ctx.fill();
      ctx.fillStyle = '#c8952a'; roundRect(ctx, j.x - 36 * U, j.y - 60 * U, 72 * U, 14 * U, 5); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; roundRect(ctx, j.x - 32 * U, j.y - 50 * U, 64 * U, 72 * U, 14 * U); ctx.stroke();
      ctx.fillStyle = '#000'; ctx.font = `${26 * U + 4}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐝', j.x, j.y - 14 * U);
      ctx.fillStyle = '#c8955a'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 54 * U, 30 * U, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = '#a0703a'; ctx.lineWidth = 6 * U; ctx.beginPath(); ctx.ellipse(b.x, b.y - 4 * U, 46 * U, 46 * U, 0, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#000'; ctx.font = `${22 * U + 6}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < Math.min(basket, 6); i++) ctx.fillText(i % 2 ? '🍓' : '🥕', b.x - 30 * U + (i % 3) * 30 * U, b.y - 6 * U - Math.floor(i / 3) * 14 * U);

      // rain and the watering can
      if (rain && Math.random() < dt * 40) drops.push({ x: c.x + rand(-60, 60) * U + (Math.random() < 0.5 ? 0 : rand(-w, w)), y: c.y + 30 * U, v: rand(400, 600) });
      if (rain) for (const p of plants) p.water = 1;
      if (can.on && tool === 'can') {
        if (Math.random() < dt * 30) drops.push({ x: can.x + 34 * U + rand(-10, 10) * U, y: can.y + 10 * U, v: rand(200, 300) });
        for (const p of plants) if (Math.abs(p.x - can.x - 30 * U) < 60 * U && p.water < 1) { p.water = 1; if (Math.random() < 0.4) tone(rand(900, 1300), 0.05, 'sine', 0.06); }
      }
      ctx.strokeStyle = '#6fb7e8'; ctx.lineWidth = 3 * U; ctx.lineCap = 'round';
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.y += d.v * dt; if (d.y > soilY + 10) { drops.splice(i, 1); continue; } ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + 10 * U); ctx.stroke(); }

      // grow and draw plants
      blooms = 0;
      for (let i = plants.length - 1; i >= 0; i--) {
        const p = plants[i]; p.wob = Math.max(0, p.wob - dt * 2);
        if (p.water > 0 && p.g < 1) { p.g = Math.min(1, p.g + dt * 0.09 * (sunny ? 3 : 1)); p.water = Math.max(0, p.water - dt * 0.07); }
        if (p.g >= 1 && !p.bloomed) {
          p.bloomed = true; p.wob = 1; tone(PENTA[5 + (i % 5)], 0.5, 'triangle', 0.22); sparks.push({ x: p.x, y: soilY - plantH(p), t: 0, e: '✨' });
          const flowersNow = plants.filter(q => q.bloomed && isFlower(q.kind)).length;
          if (isFlower(p.kind) && flowersNow % 4 === 0) setTimeout(() => api.reward(p.x, soilY - 100), 300);
          if (isFlower(p.kind) && flowersNow === 1) speak('A flower! Here come the bees!');
          if (!isFlower(p.kind) && said < 2) { said++; speak('Tap it to pick it!'); }
        }
        if (p.pulled) { p.pulled += dt; if (p.pulled > 0.5) { plants.splice(i, 1); continue; } }
        if (p.bloomed && isFlower(p.kind)) blooms++;
        drawPlant(ctx, p, t);
      }
      // bees: one comes for every two flowers
      const wantBees = blooms ? Math.min(6, 1 + Math.floor(blooms / 2)) : 0;
      if (bees.length < wantBees && Math.random() < dt) bees.push({ x: rand(0, 1) < 0.5 ? -30 : w + 30, y: rand(80, soilY - 200 * U), vx: 0, vy: 0, tgt: -1, stay: 0, spin: 0, ph: rand(0, 7) });
      const fl = plants.filter(p => p.bloomed && isFlower(p.kind));
      for (const be of bees) {
        be.ph += dt * 30; be.spin = Math.max(0, be.spin - dt * 2);
        const f = fl[be.tgt];
        if (!f) be.tgt = fl.length ? Math.floor(rand(0, fl.length)) : -1;
        const tx = f ? f.x : w / 2 + Math.sin(t + be.ph) * w * 0.3, ty = f ? soilY - plantH(f) - 22 * U : 140 * U;
        const dx = tx - be.x, dy = ty - be.y, d = Math.hypot(dx, dy);
        if (d < 12 * U && f) { be.stay += dt; be.vx *= 0.8; be.vy *= 0.8; if (be.stay > 1.6) { be.stay = 0; be.tgt = Math.floor(rand(0, fl.length)); if (Math.random() < 0.3) sparks.push({ x: be.x, y: be.y - 10, t: 0, e: '💛' }); } }
        else { be.vx += (dx / (d || 1) * 160 * U - be.vx) * dt * 2; be.vy += (dy / (d || 1) * 160 * U - be.vy) * dt * 2; }
        be.x += be.vx * dt; be.y += be.vy * dt + Math.sin(be.ph * 0.15) * 0.8;
        drawBee(ctx, be.x, be.y, U, be.ph, be.vx < 0 ? -1 : 1, be.spin);
      }
      if (Math.random() < dt * 0.6 && bees.length) tone(rand(180, 220), 0.25, 'sawtooth', 0.015);

      // things flying to the jar and basket, sparkles
      for (let i = fly.length - 1; i >= 0; i--) {
        const f = fly[i]; f.t += dt / 0.8; const k = Math.min(1, f.t);
        const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 120 * U;
        ctx.fillStyle = '#000'; ctx.font = `${34 * U + 8}px system-ui`; ctx.fillText(f.e, x, y);
        if (k >= 1) { fly.splice(i, 1); bump = 1; if (f.e === '🍯') { honey++; tone(PENTA[(honey % 6) + 4], 0.25, 'triangle', 0.2); if (honey % 10 === 0) api.reward(f.tx, f.ty); } else { basket++; sfx.plink(basket % 8 + 2); if (basket % 6 === 0) api.reward(f.tx, f.ty); } }
      }
      for (let i = sparks.length - 1; i >= 0; i--) { const s2 = sparks[i]; s2.t += dt; if (s2.t > 1) { sparks.splice(i, 1); continue; } ctx.globalAlpha = 1 - s2.t; ctx.fillStyle = '#000'; ctx.font = `${30 * U + 6}px system-ui`; ctx.fillText(s2.e, s2.x, s2.y - s2.t * 50); ctx.globalAlpha = 1; }

      // the watering can follows the finger
      if (tool === 'can' && can.on) drawCan(ctx, can.x, can.y, U);
      // counters
      const label = `🍯 ${honey}   🧺 ${basket}`;
      ctx.save(); ctx.translate(w / 2, 44); ctx.scale(1 + bump * 0.2, 1 + bump * 0.2);
      ctx.font = `bold ${Math.max(24, 32 * U)}px system-ui`; ctx.lineWidth = 6; ctx.strokeStyle = '#3f7a35'; ctx.fillStyle = '#fff';
      ctx.strokeText(label, 0, 0); ctx.fillText(label, 0, 0); ctx.restore();
      // a hint: point at the soil until something is planted, then at the can
      if (!plants.length) { ctx.fillStyle = '#000'; ctx.font = `${56 * U}px system-ui`; ctx.fillText('👇', w / 2, soilY + 30 * U + Math.sin(t * 5) * 10); }
      else if (plants.every(p => p.g === 0 && !p.water) && tool !== 'can') { ctx.fillStyle = '#000'; ctx.font = `${56 * U}px system-ui`; const r = canBtn.getBoundingClientRect(), cr = cv.canvas.getBoundingClientRect(); ctx.fillText('👇', r.left - cr.left + r.width / 2, r.top - cr.top - 40 + Math.sin(t * 5) * 10); }
    });

    const isFlower = (k: Kind) => k === 'sun' || k === 'tulip' || k === 'daisy';
    function plantH(p: Plant) { const full = p.kind === 'sun' ? 230 : p.kind === 'carrot' ? 60 : p.kind === 'berry' ? 70 : 150; return Math.max(8, full * U * Math.min(1, p.g * 1.15)); }

    function drawPlant(ctx: CanvasRenderingContext2D, p: Plant, t: number) {
      const x = p.x, base = soilY + 8 * U, hgt = plantH(p);
      const sway = Math.sin(t * 1.6 + x) * 3 * U + Math.sin(p.wob * 20) * p.wob * 10 * U;
      const lift = p.pulled ? -p.pulled * 300 * U : 0;
      ctx.save(); ctx.translate(0, lift);
      // mound and wet patch
      ctx.fillStyle = p.water > 0 ? '#5e3d27' : '#8a5e3e'; ctx.beginPath(); ctx.ellipse(x, base, 30 * U, 10 * U, 0, Math.PI, 0); ctx.fill();
      if (p.g < 0.08) { ctx.fillStyle = '#e8c47e'; ctx.beginPath(); ctx.ellipse(x, base - 6 * U, 6 * U, 4 * U, 0, 0, 7); ctx.fill(); }
      else {
        const topX = x + sway, topY = base - hgt;
        ctx.strokeStyle = '#4f9a54'; ctx.lineWidth = (p.kind === 'sun' ? 9 : 6) * U; ctx.lineCap = 'round';
        if (p.kind === 'carrot' || p.kind === 'berry') {
          // a leafy bush
          for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + k * 10 * U, base - hgt * 0.6, topX + k * 16 * U, topY + Math.abs(k) * 8 * U); ctx.stroke(); }
          ctx.fillStyle = '#6cc070';
          for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(topX + k * 16 * U, topY + Math.abs(k) * 8 * U, 10 * U, 6 * U, k * 0.4, 0, 7); ctx.fill(); }
          if (p.kind === 'carrot' && p.g > 0.6) { const r = (p.g - 0.6) / 0.4; ctx.fillStyle = '#f59a3c'; ctx.beginPath(); ctx.moveTo(x - 16 * U * r, base - 4 * U); ctx.lineTo(x + 16 * U * r, base - 4 * U); ctx.lineTo(x, base + (p.pulled ? 70 : 20) * U * r); ctx.fill(); ctx.strokeStyle = '#d97a1c'; ctx.lineWidth = 2; for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - 10 * U * r + k * 2, base + k * 8 * U * r); ctx.lineTo(x + 6 * U * r, base + k * 8 * U * r); ctx.stroke(); } }
          if (p.kind === 'berry' && p.g > 0.5) {
            for (let k = 0; k < 3; k++) {
              const bx = topX + (k - 1) * 22 * U, by = topY + 22 * U + (k % 2) * 10 * U;
              if (p.g < 1) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 6 * U, 0, 7); ctx.fill(); ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.arc(bx, by, 2.5 * U, 0, 7); ctx.fill(); }
              else { ctx.fillStyle = '#ef4f5f'; ctx.beginPath(); ctx.moveTo(bx - 9 * U, by - 6 * U); ctx.quadraticCurveTo(bx, by - 10 * U, bx + 9 * U, by - 6 * U); ctx.quadraticCurveTo(bx + 6 * U, by + 10 * U, bx, by + 12 * U); ctx.quadraticCurveTo(bx - 6 * U, by + 10 * U, bx - 9 * U, by - 6 * U); ctx.fill(); ctx.fillStyle = '#ffe27a'; for (let d = 0; d < 3; d++) { ctx.beginPath(); ctx.arc(bx - 3 * U + d * 3 * U, by + d % 2 * 4 * U, 1.2 * U, 0, 7); ctx.fill(); } }
            }
          }
        } else {
          ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x - sway, base - hgt * 0.5, topX, topY); ctx.stroke();
          ctx.fillStyle = '#6cc070';
          const lf = Math.min(1, p.g * 2);
          ctx.beginPath(); ctx.ellipse(x - 14 * U, base - hgt * 0.35, 16 * U * lf, 7 * U * lf, -0.5, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x + 14 * U, base - hgt * 0.55, 16 * U * lf, 7 * U * lf, 0.5, 0, 7); ctx.fill();
          const col = SEEDS.find(s => s.k === p.kind)!.col;
          if (p.g < 0.55) { /* sprout: just leaves */ }
          else if (p.g < 1) { ctx.fillStyle = '#5aa64e'; ctx.beginPath(); ctx.ellipse(topX, topY, 10 * U, 15 * U, 0, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(topX, topY - 8 * U, 6 * U, 7 * U * (p.g - 0.5) * 2, 0, 0, 7); ctx.fill(); }
          else {
            const sc = 1 + Math.sin(p.wob * 12) * p.wob * 0.2;
            ctx.save(); ctx.translate(topX, topY); ctx.scale(sc, sc);
            if (p.kind === 'sun') {
              ctx.fillStyle = '#f7c62f'; for (let k = 0; k < 14; k++) { ctx.save(); ctx.rotate(k * Math.PI / 7 + t * 0.1); ctx.beginPath(); ctx.ellipse(0, -34 * U, 9 * U, 18 * U, 0, 0, 7); ctx.fill(); ctx.restore(); }
              const g = ctx.createRadialGradient(-6, -6, 2, 0, 0, 24 * U); g.addColorStop(0, '#a06c48'); g.addColorStop(1, '#5e3d27');
              ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 24 * U, 0, 7); ctx.fill();
              ctx.fillStyle = '#3b2a1e'; ctx.beginPath(); ctx.arc(-8 * U, -4 * U, 3 * U, 0, 7); ctx.arc(8 * U, -4 * U, 3 * U, 0, 7); ctx.fill();
              ctx.strokeStyle = '#3b2a1e'; ctx.lineWidth = 2.5 * U; ctx.beginPath(); ctx.arc(0, 2 * U, 9 * U, 0.3, Math.PI - 0.3); ctx.stroke();
            } else if (p.kind === 'tulip') {
              ctx.fillStyle = shade(col, 0.85); ctx.beginPath(); ctx.moveTo(-20 * U, -26 * U); ctx.lineTo(-8 * U, -10 * U); ctx.lineTo(0, -30 * U); ctx.lineTo(8 * U, -10 * U); ctx.lineTo(20 * U, -26 * U); ctx.quadraticCurveTo(24 * U, 14 * U, 0, 14 * U); ctx.quadraticCurveTo(-24 * U, 14 * U, -20 * U, -26 * U); ctx.fill();
              ctx.fillStyle = '#ffffff50'; ctx.beginPath(); ctx.ellipse(-8 * U, -4 * U, 4 * U, 10 * U, 0.2, 0, 7); ctx.fill();
            } else {
              ctx.fillStyle = col; for (let k = 0; k < 10; k++) { ctx.save(); ctx.rotate(k * Math.PI / 5); ctx.beginPath(); ctx.ellipse(0, -18 * U, 7 * U, 13 * U, 0, 0, 7); ctx.fill(); ctx.restore(); }
              ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.arc(0, 0, 11 * U, 0, 7); ctx.fill();
            }
            ctx.restore();
          }
        }
      }
      // a thirsty drop over plants that need water
      if (p.water <= 0 && p.g < 1) { ctx.fillStyle = '#4fa3e0'; const dy = base - hgt - 40 * U + Math.sin(t * 4 + x) * 5; ctx.beginPath(); ctx.moveTo(x, dy - 14 * U); ctx.quadraticCurveTo(x + 10 * U, dy, x, dy + 6 * U); ctx.quadraticCurveTo(x - 10 * U, dy, x, dy - 14 * U); ctx.fill(); }
      ctx.restore();
    }

    // tools
    const bar = el('div', 'gd-bar', stage);
    const btns: HTMLButtonElement[] = [];
    for (const s of SEEDS) {
      const b = el('button', 'gd-b', bar, s.icon); btns.push(b);
      b.addEventListener('click', () => { tool = s.k; sel(); sfx.tap(); });
    }
    const canBtn = el('button', 'gd-b', bar, '🚿'); btns.push(canBtn);
    canBtn.addEventListener('click', () => { tool = 'can'; sel(); sfx.tap(); speak('Water the plants!'); });
    const sel = () => btns.forEach((b, i) => b.classList.toggle('sel', i < SEEDS.length ? SEEDS[i].k === tool : tool === 'can'));
    sel();

    let pid = -1;
    const pos = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.canvas.addEventListener('pointerdown', e => {
      const q = pos(e);
      const s = sunPos(), c = cloudPos();
      if (Math.hypot(q.x - s.x, q.y - s.y) < 70 * U) { sunny = 8; [0, 2, 4, 7].forEach((n, i) => tone(PENTA[n + 3], 0.3, 'sine', 0.18, i * 0.08)); buzz(10); return; }
      if (Math.hypot(q.x - c.x, q.y - c.y) < 90 * U) { rain = 4; slide(900, 300, 1.2, 'sine', 0.06); buzz(10); return; }
      for (const be of bees) if (Math.hypot(q.x - be.x, q.y - be.y) < 50 * U) {
        be.spin = 1; slide(200, 420, 0.3, 'sawtooth', 0.06); buzz(10);
        const j = jar(); fly.push({ x: be.x, y: be.y, tx: j.x, ty: j.y - 20 * U, t: 0, e: '🍯' }); return;
      }
      // pick a ripe carrot or strawberry
      for (const p of plants) if (p.g >= 1 && !isFlower(p.kind) && !p.pulled && Math.abs(q.x - p.x) < 50 * U && q.y > soilY - plantH(p) - 50 * U && q.y < soilY + 80 * U) {
        const b = bask(); slide(300, 700, 0.2, 'triangle', 0.2); buzz(15);
        if (p.kind === 'carrot') { p.pulled = 0.001; fly.push({ x: p.x, y: soilY, tx: b.x, ty: b.y - 20 * U, t: 0, e: '🥕' }); }
        else { p.g = 0.6; p.bloomed = false; p.water = 0; fly.push({ x: p.x, y: soilY - plantH(p), tx: b.x, ty: b.y - 20 * U, t: 0, e: '🍓' }); }
        return;
      }
      if (tool === 'can') { pid = e.pointerId; cv.canvas.setPointerCapture(pid); can.on = true; can.x = q.x - 30 * U; can.y = q.y - 60 * U; slide(400, 600, 0.2, 'sine', 0.1); return; }
      // plant a seed in the soil
      if (q.y > soilY - 30 * U && q.y < H - 90) {
        const x = Math.max(40, Math.min(W - 40, q.x));
        const near = plants.find(p => Math.abs(p.x - x) < 46 * U && !p.pulled);
        if (near) { near.wob = 1; sfx.boing(); return; }
        if (x < bask().x + 60 * U || x > jar().x - 50 * U) return;
        plants.push({ x, kind: tool, g: 0, water: 0, wob: 1, done: false, pulled: 0, bloomed: false });
        slide(300, 180, 0.15, 'triangle', 0.2); buzz(8);
        if (plants.length === 1) setTimeout(() => speak('Now water it with the watering can!'), 400);
      }
    });
    cv.canvas.addEventListener('pointermove', e => { if (e.pointerId === pid) { const q = pos(e); can.x = q.x - 30 * U; can.y = q.y - 60 * U; } });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) { pid = -1; can.on = false; } };
    cv.canvas.addEventListener('pointerup', up); cv.canvas.addEventListener('pointercancel', up);
    void pick;
    return () => cv.stop();
  },
};

function drawBee(ctx: CanvasRenderingContext2D, x: number, y: number, U: number, ph: number, dir: number, spin: number) {
  const s = U * 1.1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin * Math.PI * 2); ctx.scale(dir * s, s);
  ctx.fillStyle = '#ffffffb0'; const f = Math.sin(ph) * 0.5;
  ctx.beginPath(); ctx.ellipse(-4, -14, 9, 14, -0.4 + f, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(6, -14, 8, 12, 0.4 - f, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7c62f'; ctx.beginPath(); ctx.ellipse(0, 0, 19, 13, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 19, 13, 0, 0, 7); ctx.clip(); ctx.fillStyle = '#3b2a1e'; ctx.fillRect(-8, -14, 6, 28); ctx.fillRect(2, -14, 6, 28); ctx.restore();
  ctx.fillStyle = '#3b2a1e'; ctx.beginPath(); ctx.moveTo(-19, 0); ctx.lineTo(-26, -2); ctx.lineTo(-19, 4); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(12, -3, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(13, -3, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

function drawCan(ctx: CanvasRenderingContext2D, x: number, y: number, U: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(U, U); ctx.rotate(0.3);
  ctx.fillStyle = '#4fa3e0'; roundRect(ctx, -34, -24, 56, 46, 10); ctx.fill();
  ctx.strokeStyle = '#3a85c0'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(-6, -26, 18, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#4fa3e0'; ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(56, -24); ctx.lineTo(60, -16); ctx.lineTo(22, 10); ctx.fill();
  ctx.fillStyle = '#3a85c0'; ctx.beginPath(); ctx.ellipse(60, -20, 6, 10, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff50'; roundRect(ctx, -28, -18, 10, 34, 5); ctx.fill();
  ctx.restore();
}
