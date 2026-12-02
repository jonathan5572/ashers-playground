import type { Game } from '../types';
import { setupCanvas, roundRect, cloud } from './canvas';
import { sfx, tone, PENTA } from '../audio';
import { rand, pick, COLORS, burst } from '../util';

type Obj = {
  kind: 'tree' | 'house' | 'animal' | 'flower' | 'pond';
  x: number; // world x
  s: number; // scale
  c: string;
  e?: string; // emoji for animals
  t: number; // time since poked
  lit?: boolean;
  gone?: boolean;
};
type Rider = { e: string; seat: number; boardT: number; ride: number; fromX: number; fromY: number };
type Puff = { x: number; y: number; r: number; a: number };
type Flyer = { e: string; x: number; y: number; vx: number; vy: number; life: number };

const ANIMALS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🐷', '🐮', '🐵', '🐔', '🦆', '🐑'];

export const train: Game = {
  id: 'train',
  icon: '🚂',
  color: '#ef6461',
  start(stage, api) {
    let worldX = 0, speed = 90, boost = 0, nextSpawn = 0, chug = 0, chugT = 0, picked = 0;
    const objs: Obj[] = [];
    const riders: Rider[] = [];
    const puffs: Puff[] = [];
    const flyers: Flyer[] = [];
    const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 260 + rand(0, 120), y: rand(0.08, 0.3), s: rand(0.8, 1.5) }));
    const stars = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random() * 0.5, r: rand(1, 2.6) }));
    const wagonColors = [COLORS[4].hex, COLORS[2].hex, COLORS[3].hex];
    const SEATS = wagonColors.length * 2;
    let L = { ground: 0, unit: 1, trainX: 0, engineW: 0, wagonW: 0, gap: 0, wagonH: 0 };

    function spawn(w: number) {
      while (nextSpawn < worldX + w * 1.5) {
        const r = Math.random();
        const kind: Obj['kind'] = r < 0.3 ? 'tree' : r < 0.48 ? 'house' : r < 0.78 ? 'animal' : r < 0.92 ? 'flower' : 'pond';
        objs.push({ kind, x: nextSpawn, s: rand(0.85, 1.2), c: pick(COLORS).hex, e: kind === 'animal' ? pick(ANIMALS) : undefined, t: 99 });
        nextSpawn += rand(170, 320) * L.unit;
      }
    }

    // screen x of an object (objects sit on the near side, moving with the track)
    const sx = (o: Obj) => o.x - worldX;

    function seatPos(seat: number) {
      const wi = Math.floor(seat / 2), side = seat % 2;
      const wx = L.trainX - L.engineW / 2 - L.gap - (wi + 1) * (L.wagonW + L.gap) + L.wagonW / 2;
      return { x: wx + (side ? L.wagonW * 0.24 : -L.wagonW * 0.24), y: L.ground - L.wagonH - 26 * L.unit };
    }

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      const unit = Math.max(0.7, Math.min(1.6, Math.min(w, h * 1.4) / 800));
      L = { ground: h * 0.8, unit, trainX: w > h ? w * 0.62 : w * 0.78, engineW: 150 * unit, wagonW: 120 * unit, gap: 12 * unit, wagonH: 62 * unit };
      boost = Math.max(0, boost - dt);
      const v = speed * unit * (1 + (boost > 0 ? 1.6 : 0));
      worldX += v * dt;
      spawn(w);

      // day and night cycle, about two minutes long
      const day = (Math.sin((t + 30) * Math.PI * 2 / 120) + 1) / 2; // 1 = noon, 0 = night
      const sky = ctx.createLinearGradient(0, 0, 0, L.ground);
      sky.addColorStop(0, mix('#1d2450', '#8fd0f5', day));
      sky.addColorStop(1, mix('#4b3f75', '#e8f6fb', day));
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      if (day < 0.5) {
        ctx.fillStyle = `rgba(255,255,240,${(0.5 - day) * 2})`;
        stars.forEach(s => { ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 7); ctx.fill(); });
      }
      // sun and moon travel across the sky
      const arc = ((t + 30) * Math.PI * 2 / 120) % (Math.PI * 2);
      ctx.fillStyle = '#ffd95e'; ctx.beginPath(); ctx.arc(w * 0.5 - Math.cos(arc) * w * 0.4, h * 0.6 - day * h * 0.48, 40 * unit, 0, 7); ctx.fill();
      ctx.fillStyle = '#f4f1e0'; ctx.beginPath(); ctx.arc(w * 0.5 + Math.cos(arc) * w * 0.4, h * 0.6 - (1 - day) * h * 0.48, 30 * unit, 0, 7); ctx.fill();

      // clouds (slow parallax)
      ctx.fillStyle = `rgba(255,255,255,${0.55 + day * 0.4})`;
      clouds.forEach(c => {
        let x = (c.x - worldX * 0.15) % (w + 400);
        if (x < -200) x += w + 400;
        cloud(ctx, x - 100, c.y * h, c.s * unit);
      });

      // far and near hills
      hills(ctx, w, L.ground, worldX * 0.25, 90 * unit, 0.004 / unit, mix('#3c5a5a', '#a9d8a0', day));
      hills(ctx, w, L.ground, worldX * 0.5, 55 * unit, 0.007 / unit, mix('#35553e', '#87c77c', day));
      // ground
      ctx.fillStyle = mix('#2f4a33', '#7cc06e', day);
      ctx.fillRect(0, L.ground - 4, w, h - L.ground + 4);
      ctx.fillStyle = mix('#3c3a3a', '#b99a75', day);
      ctx.fillRect(0, L.ground + 8 * unit, w, 22 * unit);

      // objects behind the track
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i];
        o.t += dt;
        const x = sx(o);
        if (x < -300 * unit) { objs.splice(i, 1); continue; }
        if (x > w + 200 * unit) continue;
        drawObj(ctx, o, x, L.ground, unit, day);
      }

      // track
      ctx.fillStyle = mix('#5a4636', '#8a6a4e', day);
      const tieGap = 34 * unit;
      for (let x = -(worldX % tieGap); x < w; x += tieGap) ctx.fillRect(x, L.ground + 10 * unit, 14 * unit, 10 * unit);
      ctx.fillStyle = '#7d7d86';
      ctx.fillRect(0, L.ground + 8 * unit, w, 5 * unit);

      // train
      chugT += dt * (v / 90);
      if (chugT > 0.32) { chugT = 0; chug++; sfx.chug(chug); }
      const bob = Math.sin(t * 18 * (v / 90 / unit)) * 1.5 * unit;
      // riders sit in the wagons (drawn first so the wagon hides their legs)
      riders.forEach(r => {
        r.boardT = Math.min(1, r.boardT + dt * 1.6);
        r.ride += dt;
        const p = seatPos(r.seat);
        const k = easeOut(r.boardT);
        const x = r.fromX + (p.x - r.fromX) * k;
        const y = r.fromY + (p.y - r.fromY) * k - Math.sin(k * Math.PI) * 120 * unit + bob + Math.sin(r.ride * 6 + r.seat) * 2;
        ctx.font = `${46 * unit}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(r.e, x, y);
      });
      drawTrain(ctx, bob, t, day, v);

      // riders hop off after a while, waving goodbye
      for (let i = riders.length - 1; i >= 0; i--) {
        if (riders[i].ride > 35 + riders[i].seat * 3) {
          const p = seatPos(riders[i].seat);
          flyers.push({ e: riders[i].e, x: p.x, y: p.y, vx: -v - 40 * unit, vy: -260 * unit, life: 2 });
          riders.splice(i, 1);
        }
      }

      // foreground grass, moving a bit faster than the track
      const fg = 90 * unit;
      for (let i = Math.floor(worldX * 1.3 / fg) - 1; i < Math.floor(worldX * 1.3 / fg) + w / fg + 2; i++) {
        const x = i * fg - worldX * 1.3 + Math.abs(Math.sin(i * 12.9)) * 40 * unit;
        const y = L.ground + 50 * unit + Math.abs(Math.sin(i * 3.1)) * (h - L.ground - 70 * unit);
        ctx.fillStyle = mix('#284030', '#6aae5e', day);
        ctx.beginPath(); ctx.ellipse(x, y, 16 * unit, 7 * unit, 0, Math.PI, 0); ctx.fill();
        if (i % 5 === 0) { ctx.fillStyle = COLORS[Math.abs(i) % COLORS.length].hex; ctx.beginPath(); ctx.arc(x + 8 * unit, y - 10 * unit, 5 * unit, 0, 7); ctx.fill(); }
      }

      // smoke puffs
      if (Math.random() < dt * (boost > 0 ? 9 : 4)) puffs.push({ x: L.trainX + L.engineW * 0.28, y: L.ground - 128 * unit + bob, r: 10 * unit, a: 0.8 });
      puffs.forEach(p => { p.x -= (v * 0.8 + 20) * dt; p.y -= 30 * unit * dt; p.r += 18 * unit * dt; p.a -= dt * 0.35; });
      for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].a <= 0) puffs.splice(i, 1);
      puffs.forEach(p => { ctx.fillStyle = `rgba(255,255,255,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });

      // flying things (birds from trees, animals hopping off)
      while (flyers.length > 24) flyers.shift();
      for (let i = flyers.length - 1; i >= 0; i--) {
        const f = flyers[i];
        f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.e === '🐦' ? -20 : 520) * unit * dt; f.life -= dt;
        if (f.e !== '🐦' && f.y > L.ground - 20 * unit) { f.y = L.ground - 20 * unit; f.vy = -Math.abs(f.vy) * 0.4; }
        if (f.life <= 0 || f.x < -100) { flyers.splice(i, 1); continue; }
        ctx.font = `${40 * unit}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(f.e, f.x, f.y);
      }
    });

    function drawTrain(ctx: CanvasRenderingContext2D, bob: number, t: number, day: number, v: number) {
      const u = L.unit, g = L.ground;
      const ex = L.trainX - L.engineW / 2;
      // wagons
      wagonColors.forEach((c, i) => {
        const wx = ex - L.gap - (i + 1) * (L.wagonW + L.gap);
        ctx.fillStyle = '#555'; ctx.fillRect(wx + L.wagonW, g - 30 * u + bob, L.gap * 2, 6 * u);
        ctx.fillStyle = c;
        roundRect(ctx, wx, g - L.wagonH - 16 * u + bob, L.wagonW, L.wagonH, 12 * u); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.12)';
        roundRect(ctx, wx, g - 30 * u + bob, L.wagonW, 14 * u, 6 * u); ctx.fill();
        wheel(ctx, wx + L.wagonW * 0.25, g - 6 * u, 15 * u, t, v);
        wheel(ctx, wx + L.wagonW * 0.75, g - 6 * u, 15 * u, t, v);
      });
      // engine body, drawn mirrored so the chimney leads the way to the right
      ctx.save(); ctx.translate(2 * L.trainX, 0); ctx.scale(-1, 1);
      ctx.fillStyle = '#ef6461';
      roundRect(ctx, ex, g - 78 * u + bob, L.engineW * 0.62, 62 * u, 14 * u); ctx.fill(); // boiler
      ctx.fillStyle = '#d94f4c';
      roundRect(ctx, ex + L.engineW * 0.55, g - 120 * u + bob, L.engineW * 0.45, 104 * u, 14 * u); ctx.fill(); // cab
      ctx.fillStyle = mix('#ffe9a0', '#cfeefc', day);
      roundRect(ctx, ex + L.engineW * 0.64, g - 108 * u + bob, L.engineW * 0.27, 36 * u, 8 * u); ctx.fill(); // window
      ctx.fillStyle = '#4a3f35';
      roundRect(ctx, ex + L.engineW * 0.5, g - 132 * u + bob, L.engineW * 0.56, 16 * u, 8 * u); ctx.fill(); // roof
      ctx.fillStyle = '#4a3f35';
      roundRect(ctx, ex + L.engineW * 0.2, g - 118 * u + bob, 24 * u, 42 * u, 5 * u); ctx.fill(); // chimney
      ctx.fillStyle = '#f7d046';
      ctx.beginPath(); ctx.arc(ex + L.engineW * 0.42, g - 82 * u + bob, 12 * u, 0, 7); ctx.fill(); // dome
      // headlight at the front
      ctx.fillStyle = '#ffe58a';
      ctx.beginPath(); ctx.arc(ex + L.engineW * 0.08, g - 58 * u + bob, 9 * u, 0, 7); ctx.fill();
      wheel(ctx, ex + L.engineW * 0.18, g - 8 * u, 17 * u, t, -v);
      wheel(ctx, ex + L.engineW * 0.45, g - 8 * u, 17 * u, t, -v);
      wheel(ctx, ex + L.engineW * 0.78, g - 14 * u, 23 * u, t, -v);
      ctx.restore();
    }

    const down = (e: PointerEvent) => {
      const r = cv.canvas.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top, u = L.unit;
      // tap the engine: toot and go faster
      const ex = L.trainX - L.engineW / 2;
      if (px > ex - 10 && px < ex + L.engineW + 10 && py > L.ground - 150 * u && py < L.ground + 10) {
        sfx.toot(); boost = 2.5;
        for (let i = 0; i < 6; i++) puffs.push({ x: ex + L.engineW * 0.28 + rand(-10, 10), y: L.ground - 130 * u - i * 12, r: rand(10, 20) * u, a: 0.9 });
        return;
      }
      // tap a rider: they wiggle and sing
      for (const rd of riders) {
        const p = seatPos(rd.seat);
        if (Math.hypot(px - p.x, py - p.y) < 40 * u) { tone(PENTA[rd.seat + 3], 0.3, 'triangle', 0.25); rd.ride -= 3; burst(e.clientX, e.clientY, undefined, 6); return; }
      }
      // tap an object
      let best: Obj | null = null, bd = 1e9;
      objs.forEach(o => {
        const x = sx(o), y = L.ground - objHeight(o) * u * o.s / 2;
        const d = Math.hypot(px - x, (py - y) * 0.7);
        if (d < bd && d < Math.max(70, objHeight(o) * 0.8) * u) { bd = d; best = o; }
      });
      if (best) { poke(best as Obj, e); return; }
      // tap the sky: a little bird appears
      if (py < L.ground - 40) {
        flyers.push({ e: '🐦', x: px, y: py, vx: rand(-80, 80), vy: rand(-80, -40), life: 3 });
        tone(PENTA[7 + Math.floor(Math.random() * 3)], 0.15, 'sine', 0.15);
        tone(PENTA[8 + Math.floor(Math.random() * 3)], 0.15, 'sine', 0.12, 0.12);
      }
    };

    function poke(o: Obj, e: PointerEvent) {
      o.t = 0;
      const u = L.unit;
      if (o.kind === 'animal' && !o.gone) {
        const used = new Set(riders.map(r => r.seat));
        const free = Array.from({ length: SEATS }, (_, i) => i).filter(i => !used.has(i));
        if (free.length) {
          o.gone = true;
          riders.push({ e: o.e!, seat: free[0], boardT: 0, ride: 0, fromX: sx(o), fromY: L.ground - 30 * u });
          sfx.boing();
          picked++;
          if (picked % 5 === 0) api.reward();
        } else {
          sfx.plink(Math.floor(Math.random() * 8));
        }
      } else if (o.kind === 'tree') {
        sfx.whoosh();
        for (let i = 0; i < 3; i++) flyers.push({ e: '🐦', x: sx(o) + rand(-20, 20), y: L.ground - 130 * u * o.s, vx: rand(-60, 120), vy: rand(-140, -60), life: 3 });
      } else if (o.kind === 'house') {
        o.lit = !o.lit; tone(o.lit ? 784 : 523, 0.25, 'triangle', 0.2);
      } else if (o.kind === 'flower') {
        sfx.sparkle(); burst(e.clientX, e.clientY, [o.c, '#fff', '#f7d046'], 12);
      } else if (o.kind === 'pond') {
        tone(220, 0.3, 'sine', 0.25); tone(330, 0.3, 'sine', 0.2, 0.1);
        flyers.push({ e: '🐟', x: sx(o), y: L.ground - 10 * u, vx: rand(-40, 40), vy: -360 * u, life: 1.2 });
      }
    }

    cv.canvas.addEventListener('pointerdown', down);
    return () => cv.stop();
  },
};

function objHeight(o: Obj) {
  return o.kind === 'tree' ? 170 : o.kind === 'house' ? 130 : o.kind === 'animal' ? 60 : o.kind === 'flower' ? 50 : 40;
}

function drawObj(ctx: CanvasRenderingContext2D, o: Obj, x: number, g: number, u: number, day: number) {
  const s = o.s * u;
  const wig = o.t < 0.6 ? Math.sin(o.t * 30) * (0.6 - o.t) * 0.3 : 0;
  ctx.save();
  ctx.translate(x, g);
  ctx.rotate(wig);
  if (o.kind === 'tree') {
    ctx.fillStyle = '#8a5a3b'; roundRect(ctx, -10 * s, -90 * s, 20 * s, 90 * s, 6 * s); ctx.fill();
    ctx.fillStyle = mix('#2f6a3c', '#5bb366', day);
    ctx.beginPath(); ctx.arc(0, -120 * s, 52 * s, 0, 7); ctx.arc(-34 * s, -95 * s, 34 * s, 0, 7); ctx.arc(34 * s, -95 * s, 34 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ef6461';
    [[-20, -120], [18, -105], [0, -145], [-38, -92]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a * s, b * s, 6 * s, 0, 7); ctx.fill(); });
  } else if (o.kind === 'house') {
    ctx.fillStyle = mix('#8b7f9e', o.c, day);
    roundRect(ctx, -50 * s, -80 * s, 100 * s, 80 * s, 8 * s); ctx.fill();
    ctx.fillStyle = mix('#433a5c', '#8a5a3b', day);
    ctx.beginPath(); ctx.moveTo(-62 * s, -76 * s); ctx.lineTo(0, -130 * s); ctx.lineTo(62 * s, -76 * s); ctx.closePath(); ctx.fill();
    const lit = o.lit || day < 0.35;
    ctx.fillStyle = lit ? '#ffe27a' : '#cfeefc';
    roundRect(ctx, -34 * s, -62 * s, 24 * s, 24 * s, 4 * s); ctx.fill();
    roundRect(ctx, 10 * s, -62 * s, 24 * s, 24 * s, 4 * s); ctx.fill();
    ctx.fillStyle = '#6b4a35'; roundRect(ctx, -11 * s, -34 * s, 22 * s, 34 * s, 4 * s); ctx.fill();
  } else if (o.kind === 'animal' && !o.gone) {
    const hop = o.t < 0.5 ? -Math.sin(o.t / 0.5 * Math.PI) * 30 * s : 0;
    ctx.font = `${50 * s}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(o.e!, 0, -2 * s + hop + Math.sin(performance.now() / 300 + o.x) * 2);
  } else if (o.kind === 'flower') {
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = '#4f9a54'; ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.moveTo(i * 18 * s, 0); ctx.lineTo(i * 18 * s, -36 * s); ctx.stroke();
      ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(i * 18 * s, -40 * s, 11 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.arc(i * 18 * s, -40 * s, 4.5 * s, 0, 7); ctx.fill();
    }
  } else if (o.kind === 'pond') {
    ctx.fillStyle = mix('#2c4c7a', '#7cc3ec', day);
    ctx.beginPath(); ctx.ellipse(0, -6 * s, 70 * s, 14 * s, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function wheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, v: number) {
  ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9c0b5'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a3f35'; ctx.lineWidth = r * 0.18;
  const a = t * v / r;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); ctx.stroke();
}

function hills(ctx: CanvasRenderingContext2D, w: number, g: number, off: number, amp: number, freq: number, col: string) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(0, g);
  for (let x = 0; x <= w + 20; x += 20) {
    const wx = x + off;
    ctx.lineTo(x, g - amp * (0.6 + 0.4 * Math.sin(wx * freq) + 0.25 * Math.sin(wx * freq * 2.3 + 1)));
  }
  ctx.lineTo(w, g); ctx.closePath(); ctx.fill();
}

function easeOut(k: number) { return 1 - Math.pow(1 - k, 3); }

function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return `rgb(${r},${g},${bl})`;
}
