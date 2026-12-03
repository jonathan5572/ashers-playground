import type { Game } from '../types';
import { rand, pick, buzz, shade } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// Drag the hook through the pond. A fish that touches it bites, gets reeled up and jumps
// into the aquarium. Open the aquarium to watch your fish swim and feed them.
type Fish = { x: number; y: number; vx: number; len: number; c: number; pat: number; ph: number; state: 'swim' | 'hooked' | 'fly' | 'tank'; fx: number; fy: number; ft: number; tx: number; ty: number; flip: number };
const FISH_COLORS = [
  { hex: '#ef6461', name: 'red' }, { hex: '#f59a3c', name: 'orange' }, { hex: '#f7d046', name: 'yellow' },
  { hex: '#6cc070', name: 'green' }, { hex: '#4fa3e0', name: 'blue' }, { hex: '#a17be0', name: 'purple' }, { hex: '#f28cc0', name: 'pink' },
];
const SAVE = 'ap-fish';

export const fishing: Game = {
  id: 'fishing',
  name: 'Fishing pond',
  guide: 'Drag the hook through the water with a finger. When a fish swims into the hook it bites, the line reels it up and it jumps into the aquarium on the shore, and the fish is named out loud ("A big blue fish!"). The fish counter goes up and every 5 fish is a little party. Tap the fish tank button to see the aquarium full screen: the fish he caught swim there, tap the water to drop food and the fish race to eat it, tap a fish to make it flip. Tap the fishing rod to go back to the pond. Fish are saved on the device. Teaches: hand-eye control, colors, big and small, caring for pets.',
  icon: '🎣',
  color: '#4fa3e0',
  start(stage, api) {
    let W = 0, H = 0, U = 1, waterY = 0, first = true, touched = false;
    let mode: 'pond' | 'tank' = 'pond';
    let caught = 0, bump = 0;
    const tank = { x: 0, y: 0, w: 0, h: 0 };
    const rod = { x: 0, y: 0 };
    const hook = { x: 0, y: 0, tx: 0, ty: 0, fish: null as Fish | null, reel: 0 };
    let fish: Fish[] = [];
    let kept: { c: number; pat: number; len: number }[] = [];
    try { kept = JSON.parse(localStorage.getItem(SAVE) || '[]'); } catch { /* */ }
    let pets: Fish[] = [];
    const bubbles: { x: number; y: number; r: number; v: number }[] = [];
    const splash: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
    const food: { x: number; y: number; vy: number }[] = [];
    const weeds: { x: number; h: number; c: string }[] = [];

    const newFish = (onScreen: boolean): Fish => {
      const dir = Math.random() < 0.5 ? -1 : 1, big = Math.random();
      const len = (big < 0.4 ? 46 : big < 0.8 ? 70 : 100) * U;
      return { x: onScreen ? rand(W * 0.1, W * 0.9) : dir > 0 ? -len : W + len, y: rand(waterY + 70 * U, H - 60 * U), vx: dir * rand(40, 80) * U, len, c: Math.floor(rand(0, FISH_COLORS.length)), pat: Math.floor(rand(0, 3)), ph: rand(0, 7), state: 'swim', fx: 0, fy: 0, ft: 0, tx: 0, ty: 0, flip: 0 };
    };
    const makePets = () => {
      pets = kept.map(k => ({ ...newFish(true), c: k.c, pat: k.pat, len: k.len * 1.25, state: 'tank' as const, y: rand(H * 0.2, H * 0.75) }));
    };

    function layout(w: number, h: number) {
      W = w; H = h; U = Math.min(w, h) / 650;
      waterY = h * 0.3;
      rod.x = w * 0.16; rod.y = waterY - 120 * U;
      tank.w = Math.min(260 * U, w * 0.26); tank.h = tank.w * 0.62; tank.x = w - tank.w - 90; tank.y = waterY - tank.h - 6 * U;
      if (first) { hook.x = hook.tx = rod.x + 90 * U; hook.y = hook.ty = waterY + 120 * U; }
      weeds.length = 0;
      for (let i = 0; i < Math.ceil(w / 110); i++) weeds.push({ x: i * 110 + rand(0, 60), h: rand(60, 150) * U, c: pick(['#3f9a5a', '#56b06a', '#2f8a6a']) });
      fish = Array.from({ length: 6 }, () => newFish(true));
      makePets();
    }

    function save() {
      kept = kept.slice(-24);
      try { localStorage.setItem(SAVE, JSON.stringify(kept)); } catch { /* */ }
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (first || w !== W || h !== H) { layout(w, h); if (first) setTimeout(() => speak('Drag the hook to catch a fish!'), 600); first = false; }
      bump = Math.max(0, bump - dt * 3);
      if (mode === 'pond') pond(ctx, w, h, dt, t); else aquarium(ctx, w, h, dt, t);
    });

    function drawWater(ctx: CanvasRenderingContext2D, w: number, h: number, top: number, t: number) {
      const g = ctx.createLinearGradient(0, top, 0, h); g.addColorStop(0, '#6fd0ea'); g.addColorStop(0.5, '#3aa8d6'); g.addColorStop(1, '#1f7fb0');
      ctx.fillStyle = g; ctx.fillRect(0, top, w, h - top);
      // light rays
      ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) { const x = ((i * 0.23 + t * 0.01) % 1.2) * w - w * 0.1; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 60, top); ctx.lineTo(x + 180, h); ctx.lineTo(x + 80, h); ctx.fill(); }
      ctx.restore();
      // sandy bottom, pebbles and swaying weeds
      ctx.fillStyle = '#e8c47e'; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h - 34 * U - Math.sin(x * 0.01) * 10 * U); ctx.lineTo(w, h); ctx.fill();
      ctx.fillStyle = '#d4ad66'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.ellipse((i * 157) % w, h - 14 * U - (i % 3) * 6, 9 * U, 6 * U, 0, 0, 7); ctx.fill(); }
      for (const wd of weeds) {
        ctx.strokeStyle = wd.c; ctx.lineWidth = 9 * U; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(wd.x, h - 20 * U);
        for (let k = 1; k <= 6; k++) ctx.lineTo(wd.x + Math.sin(t * 1.5 + k * 0.7 + wd.x) * k * 3 * U, h - 20 * U - wd.h * k / 6);
        ctx.stroke();
      }
    }

    function pond(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) {
      // sky, sun, far hills and the grassy bank
      const sky = ctx.createLinearGradient(0, 0, 0, waterY); sky.addColorStop(0, '#7cc8f0'); sky.addColorStop(1, '#d8f1fb');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, waterY);
      ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(w * 0.36, waterY * 0.36, 30 * U, 0, 7); ctx.fill();
      ctx.fillStyle = '#9fd67f'; ctx.beginPath(); ctx.moveTo(0, waterY); for (let x = 0; x <= w; x += 30) ctx.lineTo(x, waterY - 26 * U - Math.sin(x * 0.006 + 1) * 18 * U); ctx.lineTo(w, waterY); ctx.fill();
      drawWater(ctx, w, h, waterY, t);
      // ripples on the surface
      ctx.strokeStyle = '#ffffff70'; ctx.lineWidth = 3;
      ctx.beginPath(); for (let x = 0; x <= w; x += 12) ctx.lineTo(x, waterY + Math.sin(x * 0.03 + t * 2) * 3); ctx.stroke();

      // the dock and the fisher bear
      ctx.fillStyle = '#a06c48'; roundRect(ctx, -10, waterY - 30 * U, rod.x + 30 * U, 22 * U, 6); ctx.fill();
      ctx.fillStyle = '#7d5236'; for (let k = 0; k < 3; k++) ctx.fillRect(10 + k * (rod.x / 3), waterY - 10 * U, 12 * U, 60 * U);
      ctx.fillStyle = '#000'; ctx.font = `${70 * U}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🐻', rod.x - 40 * U, waterY - 66 * U);
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 6 * U; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(rod.x - 20 * U, waterY - 50 * U); ctx.lineTo(rod.x, rod.y); ctx.stroke();
      ctx.fillStyle = '#ef6461'; ctx.beginPath(); ctx.arc(rod.x - 12 * U, waterY - 58 * U, 6 * U, 0, 7); ctx.fill();

      // the aquarium on the shore
      drawTank(ctx, t);

      // hook: follows the finger, reels up with a fish
      if (hook.fish) {
        hook.reel += dt;
        hook.x += (rod.x + 30 * U - hook.x) * Math.min(1, dt * 2.5);
        hook.y += (waterY - 30 * U - hook.y) * Math.min(1, dt * 2.5);
        if (Math.random() < dt * 14) tone(rand(600, 900), 0.03, 'square', 0.03);
        if (hook.y < waterY + 10 * U && hook.fish.state === 'hooked') {
          const f = hook.fish; f.state = 'fly'; f.fx = hook.x; f.fy = hook.y; f.ft = 0; f.tx = tank.x + rand(0.25, 0.75) * tank.w; f.ty = tank.y + tank.h * 0.55;
          for (let i = 0; i < 14; i++) splash.push({ x: hook.x, y: waterY, vx: rand(-160, 160), vy: rand(-320, -120), t: 0 });
          slide(300, 900, 0.35, 'sine', 0.2);
          hook.fish = null; hook.tx = hook.x; hook.ty = waterY + 100 * U;
        }
      } else {
        hook.x += (hook.tx - hook.x) * Math.min(1, dt * 10);
        hook.y += (hook.ty - hook.y) * Math.min(1, dt * 10);
      }
      // the line, with a bobber
      ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rod.x, rod.y); ctx.quadraticCurveTo((rod.x + hook.x) / 2, Math.max(rod.y, hook.y) - 20, hook.x, hook.y - 14 * U); ctx.stroke();
      const by = Math.min(hook.y - 30 * U, waterY) + Math.sin(t * 3) * 2;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hook.x, by, 9 * U, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#ef6461'; ctx.beginPath(); ctx.arc(hook.x, by, 9 * U, Math.PI, 7); ctx.fill();
      ctx.strokeStyle = '#c0c8d0'; ctx.lineWidth = 4 * U; ctx.beginPath(); ctx.moveTo(hook.x, hook.y - 14 * U); ctx.lineTo(hook.x, hook.y + 4 * U); ctx.arc(hook.x - 8 * U, hook.y + 4 * U, 8 * U, 0, Math.PI * 0.9); ctx.stroke();
      // a little worm on the hook
      if (!hook.fish) { ctx.strokeStyle = '#f28cc0'; ctx.lineWidth = 6 * U; ctx.beginPath(); ctx.moveTo(hook.x - 8 * U, hook.y + 12 * U); ctx.quadraticCurveTo(hook.x - 18 * U + Math.sin(t * 8) * 4, hook.y + 20 * U, hook.x - 14 * U, hook.y + 28 * U); ctx.stroke(); }

      // fish swim, bite, get reeled and fly into the tank
      for (let i = fish.length - 1; i >= 0; i--) {
        const f = fish[i];
        f.ph += dt * 6;
        if (f.state === 'swim') {
          f.x += f.vx * dt; f.y += Math.sin(f.ph * 0.3) * 10 * U * dt;
          f.y = Math.max(waterY + 50 * U, Math.min(h - 60 * U, f.y));
          // curious fish drift toward the hook
          const mx = f.x + Math.sign(f.vx) * f.len * 0.45, d = Math.hypot(hook.x - mx, hook.y + 10 * U - f.y);
          if (d < 200 * U && !hook.fish) { f.y += Math.sign(hook.y - f.y) * 20 * U * dt; if (Math.sign(hook.x - f.x) !== Math.sign(f.vx) && d > 60 * U && Math.random() < dt * 0.6) f.vx *= -1; }
          if (d < 34 * U + f.len * 0.15 && !hook.fish && hook.y > waterY + 20 * U) {
            f.state = 'hooked'; hook.fish = f; hook.reel = 0; touched = true;
            slide(500, 300, 0.15, 'triangle', 0.25); buzz(20);
          }
          if ((f.vx > 0 && f.x > w + f.len * 1.5) || (f.vx < 0 && f.x < -f.len * 1.5)) fish[i] = newFish(false);
        } else if (f.state === 'hooked') {
          f.x = hook.x; f.y = hook.y + f.len * 0.4;
        } else if (f.state === 'fly') {
          f.ft += dt / 0.9;
          const k = Math.min(1, f.ft);
          f.x = f.fx + (f.tx - f.fx) * k; f.y = f.fy + (f.ty - f.fy) * k - Math.sin(k * Math.PI) * 160 * U;
          if (k >= 1) {
            caught++; bump = 1;
            kept.push({ c: f.c, pat: f.pat, len: f.len / U }); save();
            for (let j = 0; j < 8; j++) splash.push({ x: f.x, y: tank.y + tank.h * 0.2, vx: rand(-90, 90), vy: rand(-200, -80), t: 0 });
            tone(PENTA[(caught % 6) + 4], 0.3, 'triangle', 0.25);
            const size = f.len < 55 * U ? 'little ' : f.len > 90 * U ? 'big ' : '';
            speak(`A ${size}${FISH_COLORS[f.c].name} fish!`);
            if (caught % 5 === 0) setTimeout(() => { api.reward(); speak(`${caught} fish!`, 1.2); }, 300);
            fish[i] = newFish(false);
          }
        }
      }
      // the fish that are already in the tank, small, as a preview
      for (const f of fish) drawFish(ctx, f.x, f.y, f.len, FISH_COLORS[f.c].hex, f.pat, f.state === 'hooked' ? 0 : Math.sign(f.vx) || 1, f.ph, f.state === 'hooked' ? 1 : f.state === 'fly' ? 2 : 0);

      // bubbles and splashes
      if (Math.random() < dt * 3) bubbles.push({ x: rand(0, w), y: h - 30, r: rand(3, 8) * U, v: rand(40, 90) });
      for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(b.y * 0.05) * 0.4; if (b.y < waterY) { bubbles.splice(i, 1); continue; } ctx.strokeStyle = '#ffffffa0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); }
      for (let i = splash.length - 1; i >= 0; i--) { const s = splash[i]; s.t += dt; s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.t > 0.8) { splash.splice(i, 1); continue; } ctx.fillStyle = `rgba(200,240,255,${1 - s.t / 0.8})`; ctx.beginPath(); ctx.arc(s.x, s.y, 5 * U, 0, 7); ctx.fill(); }

      counter(ctx, w, '🐟 ' + caught);
      if (!touched) { ctx.fillStyle = '#000'; ctx.font = `${60 * U}px system-ui`; const k = (t * 0.5) % 1; ctx.fillText('👆', hook.x + 40 * U + k * 160 * U, hook.y + 60 * U + k * 40 * U); }
      // a pointing hand at the tank once there are fish in it
      if (kept.length && caught > 0 && caught < 3) { ctx.font = `${40 * U}px system-ui`; ctx.fillStyle = '#000'; ctx.fillText('👇', tank.x + tank.w / 2, tank.y - 24 * U + Math.sin(t * 5) * 6); }
    }

    function drawTank(ctx: CanvasRenderingContext2D, t: number) {
      const { x, y, w, h } = tank;
      ctx.fillStyle = '#00000025'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 4, w * 0.55, 10 * U, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a5a3c'; roundRect(ctx, x - 8, y + h - 6, w + 16, 16 * U, 6); ctx.fill();
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#bfeaf7'); g.addColorStop(1, '#5cb8de');
      ctx.fillStyle = g; roundRect(ctx, x, y + 10 * U, w, h - 14 * U, 10); ctx.fill();
      ctx.fillStyle = '#e8c47e'; ctx.fillRect(x + 4, y + h - 22 * U, w - 8, 14 * U);
      ctx.save(); roundRect(ctx, x, y + 10 * U, w, h - 14 * U, 10); ctx.clip();
      const n = Math.min(kept.length, 10);
      for (let i = 0; i < n; i++) {
        const k = kept[kept.length - 1 - i], ph = t * (0.3 + i * 0.05) + i * 2;
        const fx = x + w / 2 + Math.sin(ph) * w * 0.35, fy = y + 30 * U + ((i * 37) % Math.max(1, h - 60 * U));
        drawFish(ctx, fx, fy, Math.min(40 * U, k.len * U * 0.45), FISH_COLORS[k.c].hex, k.pat, Math.cos(ph) > 0 ? 1 : -1, t * 6 + i, 0);
      }
      ctx.restore();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; roundRect(ctx, x, y + 10 * U, w, h - 14 * U, 10); ctx.stroke();
      ctx.fillStyle = '#ffffff60'; ctx.fillRect(x + 12, y + 18 * U, 8, h * 0.5);
      // a lid with a fish sign, tappable
      ctx.fillStyle = '#4fa3e0'; roundRect(ctx, x - 4, y, w + 8, 16 * U, 6); ctx.fill();
    }

    function counter(ctx: CanvasRenderingContext2D, w: number, label: string) {
      const s = 1 + bump * 0.3;
      ctx.save(); ctx.translate(w / 2, 44); ctx.scale(s, s);
      ctx.font = `bold ${Math.max(26, 36 * U)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 6; ctx.strokeStyle = '#1f6f9a'; ctx.fillStyle = '#fff';
      ctx.strokeText(label, 0, 0); ctx.fillText(label, 0, 0); ctx.restore();
    }

    function aquarium(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) {
      drawWater(ctx, w, h, 0, t);
      // a little castle and a treasure chest for decoration
      ctx.fillStyle = '#b8a48c'; const cx = w * 0.78, cy = h - 34 * U;
      ctx.fillRect(cx - 50 * U, cy - 90 * U, 100 * U, 90 * U); ctx.fillRect(cx - 70 * U, cy - 130 * U, 36 * U, 130 * U); ctx.fillRect(cx + 34 * U, cy - 130 * U, 36 * U, 130 * U);
      ctx.fillStyle = '#6b5a48'; ctx.beginPath(); ctx.arc(cx, cy - 20 * U, 22 * U, Math.PI, 0); ctx.fillRect(cx - 22 * U, cy - 20 * U, 44 * U, 20 * U); ctx.fill();
      ctx.fillStyle = '#c8952a'; roundRect(ctx, w * 0.2, cy - 40 * U, 70 * U, 40 * U, 6); ctx.fill(); ctx.fillStyle = '#f7d046'; ctx.fillRect(w * 0.2 + 30 * U, cy - 30 * U, 10 * U, 12 * U);
      if (!pets.length) {
        ctx.fillStyle = '#ffffffc0'; ctx.font = `${70 * U}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎣', w / 2, h / 2);
      }
      for (const p of pets) {
        p.ph += dt * 6; p.flip = Math.max(0, p.flip - dt * 1.5);
        // swim to the nearest food, else wander
        let tgt: { x: number; y: number } | null = null, best = 1e9;
        for (const f of food) { const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < best) { best = d; tgt = f; } }
        if (tgt) {
          const dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d * 160 * U - p.vx) * dt * 2; p.y += dy / d * 120 * U * dt;
          if (d < 24 * U) { food.splice(food.indexOf(tgt as typeof food[0]), 1); slide(400, 250, 0.1, 'sine', 0.2); bubbles.push({ x: p.x, y: p.y - 10, r: 6 * U, v: 60 }); }
        } else {
          if (Math.abs(p.vx) < 30 * U || Math.random() < dt * 0.15) p.vx = (Math.random() < 0.5 ? -1 : 1) * rand(40, 80) * U;
          p.y += Math.sin(p.ph * 0.2) * 12 * U * dt;
        }
        p.x += p.vx * dt;
        if (p.x < p.len) p.vx = Math.abs(p.vx); if (p.x > w - p.len) p.vx = -Math.abs(p.vx);
        p.y = Math.max(90, Math.min(h - 70 * U, p.y));
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.flip * Math.PI * 2 * Math.sign(p.vx || 1));
        drawFish(ctx, 0, 0, p.len, FISH_COLORS[p.c].hex, p.pat, Math.sign(p.vx) || 1, p.ph, 0);
        ctx.restore();
      }
      for (let i = food.length - 1; i >= 0; i--) { const f = food[i]; f.y += f.vy * dt; f.x += Math.sin(f.y * 0.04) * 0.5; if (f.y > h - 40 * U) { food.splice(i, 1); continue; } ctx.fillStyle = '#c8752a'; ctx.beginPath(); ctx.arc(f.x, f.y, 5 * U, 0, 7); ctx.fill(); }
      if (Math.random() < dt * 4) bubbles.push({ x: rand(0, w), y: h - 30, r: rand(3, 9) * U, v: rand(40, 90) });
      for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.v * dt; if (b.y < 0) { bubbles.splice(i, 1); continue; } ctx.strokeStyle = '#ffffffa0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); }
      // glass shine
      ctx.fillStyle = '#ffffff18'; ctx.beginPath(); ctx.moveTo(w * 0.05, 0); ctx.lineTo(w * 0.12, 0); ctx.lineTo(w * 0.02, h); ctx.lineTo(0, h); ctx.fill();
      counter(ctx, w, '🐠 ' + pets.length);
    }

    // a round button that switches between the pond and the aquarium
    const btn = document.createElement('button');
    btn.className = 'fi-btn';
    btn.style.cssText = 'position:absolute;right:16px;bottom:16px;width:84px;height:84px;border-radius:50%;border:none;background:radial-gradient(circle at 35% 30%,#fff,#d8f1fb);box-shadow:0 6px 0 #1f6f9a,0 10px 18px #0004;font-size:46px;z-index:2;cursor:pointer;';
    const setBtn = () => { btn.textContent = mode === 'pond' ? '🐠' : '🎣'; };
    setBtn();
    stage.appendChild(btn);
    const go = (m: 'pond' | 'tank') => {
      mode = m; setBtn(); sfx.whoosh(); food.length = 0; bubbles.length = 0;
      if (m === 'tank') { makePets(); speak(pets.length ? 'Tap the water to feed your fish!' : 'Catch some fish first!'); }
    };
    btn.addEventListener('click', () => go(mode === 'pond' ? 'tank' : 'pond'));

    let pid = -1;
    const pos = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const aim = (q: { x: number; y: number }) => { hook.tx = q.x; hook.ty = Math.max(waterY + 30 * U, Math.min(H - 40 * U, q.y)); };
    cv.canvas.addEventListener('pointerdown', e => {
      const q = pos(e);
      if (mode === 'tank') {
        const p = pets.find(p => Math.hypot(p.x - q.x, p.y - q.y) < p.len * 0.6);
        if (p) { p.flip = 1; slide(300, 800, 0.3, 'triangle', 0.2); buzz(10); for (let i = 0; i < 4; i++) bubbles.push({ x: p.x + rand(-10, 10), y: p.y - 10, r: rand(4, 9) * U, v: rand(60, 120) }); return; }
        for (let i = 0; i < 4; i++) food.push({ x: q.x + rand(-24, 24), y: Math.min(q.y, 60) + rand(-10, 10), vy: rand(40, 70) });
        sfx.plink(Math.floor(rand(3, 8))); return;
      }
      if (q.x > tank.x - 10 && q.x < tank.x + tank.w + 10 && q.y > tank.y - 10 && q.y < tank.y + tank.h + 10) { go('tank'); return; }
      if (hook.fish) return;
      pid = e.pointerId; cv.canvas.setPointerCapture(pid); touched = true; aim(q); sfx.tap();
    });
    cv.canvas.addEventListener('pointermove', e => { if (e.pointerId === pid && !hook.fish) aim(pos(e)); });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) pid = -1; };
    cv.canvas.addEventListener('pointerup', up); cv.canvas.addEventListener('pointercancel', up);
    return () => { cv.stop(); btn.remove(); };
  },
};

/** A friendly cartoon fish, facing right when dir is 1. wig: 0 swim, 1 hooked (wiggling, nose up), 2 flying. */
function drawFish(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, col: string, pat: number, dir: number, ph: number, wig: number) {
  const L = len, Hh = len * 0.36;
  ctx.save(); ctx.translate(x, y);
  if (wig === 1) ctx.rotate(-Math.PI / 2 + Math.sin(ph * 3) * 0.35);
  else if (wig === 2) ctx.rotate(Math.sin(ph * 2) * 0.6);
  ctx.scale(dir, 1);
  const tail = Math.sin(ph * (wig ? 3 : 1.4)) * 0.35;
  // shadow-ish outline color
  const dark = shade(col, 0.72);
  // tail
  ctx.save(); ctx.translate(-L * 0.42, 0); ctx.rotate(tail);
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-L * 0.25, -Hh * 1.1, -L * 0.3, -Hh * 0.9); ctx.quadraticCurveTo(-L * 0.18, 0, -L * 0.3, Hh * 0.9); ctx.quadraticCurveTo(-L * 0.25, Hh * 1.1, 0, 0); ctx.fill();
  ctx.restore();
  // top fin
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-L * 0.15, -Hh * 0.8); ctx.quadraticCurveTo(0, -Hh * 1.6, L * 0.15, -Hh * 0.85); ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, -Hh, 0, Hh); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, 0.85));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, L * 0.48, Hh, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, L * 0.48, Hh, 0, 0, 7); ctx.clip();
  if (pat === 1) { ctx.fillStyle = '#ffffffb0'; for (let k = -1; k <= 1; k++) ctx.fillRect(k * L * 0.18 - L * 0.04, -Hh, L * 0.07, Hh * 2); }
  else if (pat === 2) { ctx.fillStyle = shade(col, 0.75); for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(-L * 0.2 + (k % 3) * L * 0.14, (k < 3 ? -1 : 1) * Hh * 0.35, L * 0.045, 0, 7); ctx.fill(); } }
  ctx.fillStyle = '#ffffff40'; ctx.beginPath(); ctx.ellipse(L * 0.05, -Hh * 0.45, L * 0.28, Hh * 0.25, 0, 0, 7); ctx.fill();
  ctx.restore();
  // side fin
  ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(-L * 0.02, Hh * 0.25, L * 0.1, Hh * 0.3, 0.6 + Math.sin(ph) * 0.3, 0, 7); ctx.fill();
  // eye and smile
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.24, -Hh * 0.2, Hh * 0.32, 0, 7); ctx.fill();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(L * 0.27, -Hh * 0.18, Hh * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.29, -Hh * 0.25, Hh * 0.06, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2228'; ctx.lineWidth = Math.max(1.5, L * 0.025); ctx.lineCap = 'round';
  ctx.beginPath(); if (wig === 1) ctx.arc(L * 0.4, Hh * 0.15, Hh * 0.13, 0, 7); else ctx.arc(L * 0.36, Hh * 0.12, Hh * 0.18, 0.2, 1.6); ctx.stroke();
  ctx.restore();
}
