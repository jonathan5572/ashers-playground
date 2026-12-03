import type { Game } from '../types';
import { el, rand, burst, buzz } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';
import { loadCar, drawCarTop } from './cars';

// Draw a road with a finger and race on it. His car (from the garage) and two friendly racers drive by themselves;
// tap a car to boost it, drive over stars, fly off the ramps.
type Pt = { x: number; y: number };
type Racer = { s: number; speed: number; boost: number; lane: number; color: string; driver: string; body: number; spoiler: number; me: boolean; jump: number; dir: number };

const css = `
.rc-bar { position:absolute; right:calc(var(--safe-r) + 14px); bottom:calc(var(--safe-b) + 14px); display:flex; gap:12px; z-index:3; }
.rc-b { width:clamp(64px,11vmin,90px); aspect-ratio:1; border-radius:24px; background:#fff; display:grid; place-items:center; font-size:clamp(32px,6vmin,48px); box-shadow: 0 6px 0 #0000001a, 0 10px 18px #4a3f3522; }
.rc-b.go { background:#ef6461; }
`;

export const racing: Game = {
  id: 'racing',
  name: 'Road racing',
  guide: 'Draw a road anywhere on the grass with one finger; join the end back to the start to make a loop. His car (the one built in the Car garage) and two friendly racers drive along it by themselves. Tap a car, or the fire button, to make it zoom. Driving over stars collects them; yellow ramps make the cars jump. The loop button brings back a ready-made track. Nobody loses: it is about drawing roads and watching them race. Teaches: drawing paths, cause and effect, counting stars.',
  icon: '🏎️',
  color: '#6cc070',
  start(stage, api) {
    el('style', '', stage, css);
    let path: Pt[] = [], closed = true, total = 0, draft: Pt[] | null = null;
    const cum: number[] = [];
    const me = loadCar();
    const racers: Racer[] = [];
    let stars: { s: number; got: number }[] = [], ramps: number[] = [], caught = 0, W = 0, H = 0, R = 60;
    const deco: { x: number; y: number; k: number; t: number }[] = [];
    const puffs: { x: number; y: number; r: number; a: number; c: string }[] = [];

    function resample(pts: Pt[], step: number) {
      const out: Pt[] = [pts[0]];
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        let a = out[out.length - 1]; const b = pts[i];
        let d = Math.hypot(b.x - a.x, b.y - a.y);
        while (acc + d >= step) {
          const k = (step - acc) / d;
          const p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
          out.push(p); a = p; d = Math.hypot(b.x - a.x, b.y - a.y); acc = 0;
        }
        acc += d;
      }
      return out;
    }
    function smooth(pts: Pt[], loops: number, wrap: boolean) {
      let p = pts;
      for (let n = 0; n < loops; n++) {
        p = p.map((q, i) => {
          if (!wrap && (i === 0 || i === p.length - 1)) return q;
          const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
          return { x: (a.x + q.x * 2 + b.x) / 4, y: (a.y + q.y * 2 + b.y) / 4 };
        });
      }
      return p;
    }
    function setPath(pts: Pt[], loop: boolean) {
      closed = loop;
      path = smooth(resample(pts, 10), 6, loop);
      cum.length = 0; total = 0;
      for (let i = 0; i < path.length; i++) {
        if (i) total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
        cum.push(total);
      }
      if (loop) total += Math.hypot(path[0].x - path[path.length - 1].x, path[0].y - path[path.length - 1].y);
      // stars spread along the road, and a couple of ramps
      const n = Math.max(4, Math.floor(total / 220));
      stars = Array.from({ length: n }, (_, i) => ({ s: (i + 0.5) / n * total, got: -1 }));
      ramps = total > 900 ? [total * 0.3, total * 0.72] : [total * 0.5];
      racers.forEach((r, i) => { r.s = (total * 0.12 * i) % total; r.dir = 1; });
    }
    function at(s: number) {
      // position and direction at distance s along the road
      if (!path.length) return { x: 0, y: 0, a: 0 };
      s = closed ? ((s % total) + total) % total : Math.max(0, Math.min(cum[cum.length - 1], s));
      let lo = 0, hi = cum.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= s) lo = m; else hi = m - 1; }
      const a = path[lo], b = path[(lo + 1) % path.length];
      const seg = (cum[lo + 1] ?? total) - cum[lo] || 1;
      const k = Math.min(1, (s - cum[lo]) / seg);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    function readyTrack(w: number, h: number) {
      const cx = w / 2, cy = h * 0.55, rx = w * 0.36, ry = h * 0.3;
      const pts = Array.from({ length: 80 }, (_, i) => { const t = i / 80 * Math.PI * 2; return { x: cx + Math.cos(t) * rx * (1 + 0.12 * Math.sin(t * 2)), y: cy + Math.sin(t) * ry }; });
      setPath(pts, true);
    }

    racers.push({ s: 0, speed: 190, boost: 0, lane: -0.22, color: me.color, driver: me.driver, body: me.body, spoiler: me.spoiler, me: true, jump: 0, dir: 1 });
    racers.push({ s: 0, speed: 170, boost: 0, lane: 0.22, color: '#55a6e8', driver: '🐻', body: 0, spoiler: 0, me: false, jump: 0, dir: 1 });
    racers.push({ s: 0, speed: 155, boost: 0, lane: -0.05, color: '#f7d046', driver: '🐰', body: 2, spoiler: 1, me: false, jump: 0, dir: 1 });

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (w !== W || h !== H) {
        W = w; H = h; R = Math.max(46, Math.min(w, h) * 0.085);
        deco.length = 0;
        for (let i = 0; i < 26; i++) deco.push({ x: rand(0, w), y: rand(70, h), k: i % 4, t: rand(0, 6) });
        readyTrack(w, h);
      }
      // grass with stripes and little things growing
      ctx.fillStyle = '#8fd07a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#84c76f'; for (let y = 0; y < h; y += 80) ctx.fillRect(0, y, w, 40);
      for (const d of deco) {
        if (d.k === 0) { ctx.fillStyle = '#4f9a54'; ctx.beginPath(); ctx.arc(d.x, d.y, 20, 0, 7); ctx.arc(d.x + 16, d.y + 6, 16, 0, 7); ctx.fill(); ctx.fillStyle = '#6cc070'; ctx.beginPath(); ctx.arc(d.x - 4, d.y - 6, 8, 0, 7); ctx.fill(); }
        else if (d.k === 1) { const c = ['#ef6461', '#f7d046', '#fff', '#f28cc0'][Math.floor(d.t) % 4]; ctx.fillStyle = c; for (let a = 0; a < 5; a++) { ctx.beginPath(); ctx.arc(d.x + Math.cos(a * 1.26) * 5, d.y + Math.sin(a * 1.26) * 5, 4, 0, 7); ctx.fill(); } ctx.fillStyle = '#f6a04d'; ctx.beginPath(); ctx.arc(d.x, d.y, 3, 0, 7); ctx.fill(); }
        else if (d.k === 2) { ctx.fillStyle = '#6fb85e'; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.quadraticCurveTo(d.x + 3, d.y - 14, d.x + 6, d.y); ctx.quadraticCurveTo(d.x + 9, d.y - 16, d.x + 12, d.y); ctx.fill(); }
      }
      // the road: shadow, curb, asphalt, then a dashed middle line
      const drawRoad = (pts: Pt[], loop: boolean, alpha = 1) => {
        if (pts.length < 2) return;
        ctx.globalAlpha = alpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const trace = () => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); if (loop) ctx.closePath(); };
        trace(); ctx.strokeStyle = '#00000022'; ctx.lineWidth = R * 2 + 26; ctx.save(); ctx.translate(0, 8); ctx.stroke(); ctx.restore();
        trace(); ctx.strokeStyle = '#fff'; ctx.lineWidth = R * 2 + 18; ctx.stroke();
        trace(); ctx.strokeStyle = '#ef6461'; ctx.lineWidth = R * 2 + 18; ctx.setLineDash([22, 22]); ctx.stroke(); ctx.setLineDash([]);
        trace(); ctx.strokeStyle = '#6d7684'; ctx.lineWidth = R * 2; ctx.stroke();
        trace(); ctx.strokeStyle = '#7d8796'; ctx.lineWidth = R * 1.6; ctx.stroke();
        trace(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.setLineDash([24, 26]); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      };
      drawRoad(path, closed);
      if (draft) drawRoad(draft, false, 0.75);
      if (!draft && path.length) {
        // start line
        const p = at(0);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + Math.PI / 2);
        for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#fff' : '#2b2420'; ctx.fillRect(-R + i * R / 4, -10 + j * 10, R / 4, 10); }
        ctx.restore();
        // ramps
        for (const s of ramps) {
          const q = at(s);
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
          ctx.fillStyle = '#00000030'; roundRect(ctx, -R * 0.4 + 4, -R * 0.8 + 6, R * 0.8, R * 1.6, 8); ctx.fill();
          const g = ctx.createLinearGradient(-R * 0.4, 0, R * 0.4, 0); g.addColorStop(0, '#e0a92b'); g.addColorStop(1, '#ffe27a');
          ctx.fillStyle = g; roundRect(ctx, -R * 0.4, -R * 0.8, R * 0.8, R * 1.6, 8); ctx.fill();
          ctx.strokeStyle = '#2b2420'; ctx.lineWidth = 6;
          for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(-R * 0.3, k * R * 0.3); ctx.lineTo(R * 0.3, k * R * 0.3 - R * 0.15); ctx.stroke(); }
          ctx.restore();
        }
        // stars on the road
        for (const st of stars) {
          if (st.got >= 1) continue;
          const q = at(st.s);
          const k = st.got < 0 ? 1 + Math.sin(t * 4 + st.s) * 0.08 : 1 + st.got * 2;
          ctx.globalAlpha = st.got < 0 ? 1 : 1 - st.got;
          star(ctx, q.x, q.y - (st.got > 0 ? st.got * 60 : 0), R * 0.42 * k, t * 0.8 + st.s);
          ctx.globalAlpha = 1;
          if (st.got >= 0) st.got += dt * 2;
        }
      }
      // move and draw the racers
      const end = closed ? total : cum[cum.length - 1];
      for (const r of racers) {
        if (!path.length || draft) break;
        r.boost = Math.max(0, r.boost - dt);
        const v = r.speed * (r.boost > 0 ? 2.3 : 1) * dt;
        const before = r.s;
        r.s += v * r.dir;
        if (closed) r.s = (r.s + total) % total;
        else if (r.s > end) { r.s = end; r.dir = -1; } else if (r.s < 0) { r.s = 0; r.dir = 1; }
        // jumping over ramps
        for (const rs of ramps) if ((before - rs) * (r.s - rs) < 0 && Math.abs(before - r.s) < 200) { r.jump = 0.001; if (r.me) slide(300, 700, 0.3, 'sine', 0.12); }
        if (r.jump > 0) { r.jump += dt * 1.6; if (r.jump >= 1) { r.jump = 0; if (r.me) { tone(140, 0.15, 'sine', 0.25); buzz(15); } } }
        // collect stars (his car)
        if (r.me) for (const st of stars) if (st.got < 0 && Math.abs(((st.s - r.s + total * 1.5) % total) - total / 2) < R * 0.6) {
          st.got = 0; caught++;
          tone(PENTA[(caught % 7) + 3], 0.25, 'sine', 0.2); buzz(10);
          if (stars.every(q => q.got >= 0)) { speak('All the stars!'); api.reward(); setTimeout(() => stars.forEach(q => { q.got = -1; }), 2500); }
        }
        if (r.boost > 0 && Math.random() < 0.6) { const q = at(r.s - 30 * r.dir); puffs.push({ x: q.x + rand(-6, 6), y: q.y + rand(-6, 6), r: 8, a: 0.9, c: Math.random() < 0.5 ? '#f6a04d' : '#f7d046' }); }
        else if (Math.random() < 0.08) { const q = at(r.s - 30 * r.dir); puffs.push({ x: q.x, y: q.y, r: 6, a: 0.4, c: '#ffffff' }); }
      }
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.r += dt * 30; p.a -= dt * 1.2; if (p.a <= 0) { puffs.splice(i, 1); continue; } ctx.fillStyle = p.c; ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (path.length && !draft) {
        const order = [...racers].sort((a, b) => a.jump - b.jump);
        for (const r of order) {
          const q = at(r.s);
          const nx = -Math.sin(q.a), ny = Math.cos(q.a);
          const lift = r.jump > 0 ? Math.sin(r.jump * Math.PI) : 0;
          drawCarTop(ctx, q.x + nx * r.lane * R * 2, q.y + ny * r.lane * R * 2, q.a + (r.dir < 0 ? Math.PI : 0), R * 1.05, r, lift);
          if (r.me) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(q.x + nx * r.lane * R * 2 - 8, q.y + ny * r.lane * R * 2 - R * 0.95 - lift * 30); ctx.lineTo(q.x + nx * r.lane * R * 2 + 8, q.y + ny * r.lane * R * 2 - R * 0.95 - lift * 30); ctx.lineTo(q.x + nx * r.lane * R * 2, q.y + ny * r.lane * R * 2 - R * 0.75 - lift * 30); ctx.fill(); }
        }
      }
      // star counter
      ctx.font = `bold ${Math.max(26, R * 0.6)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#4a3f3580'; ctx.lineWidth = 5; ctx.strokeText(`⭐ ${caught}`, w / 2, 40); ctx.fillText(`⭐ ${caught}`, w / 2, 40);
      if (!touched && path.length && !draft) {
        ctx.font = `${R}px system-ui`;
        const k = (t * 0.4) % 1, hx = w * 0.15 + k * w * 0.25, hy = h * 0.85 - Math.sin(k * Math.PI) * h * 0.15;
        ctx.fillText('👆', hx, hy);
      }
    });

    function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.48 : r, an = a + i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
      ctx.closePath(); ctx.fillStyle = '#f7d046'; ctx.fill(); ctx.strokeStyle = '#e0a92b'; ctx.lineWidth = 3; ctx.stroke();
    }

    // touch: tap a car to boost it, or drag on the grass to draw a new road
    let touched = false, pid = -1, downAt: Pt | null = null;
    const pos = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.canvas.addEventListener('pointerdown', e => {
      touched = true;
      const p = pos(e);
      for (const r of racers) {
        const q = at(r.s);
        if (Math.hypot(q.x - p.x, q.y - p.y) < R * 1.2) { boost(r, e.clientX, e.clientY); return; }
      }
      pid = e.pointerId; cv.canvas.setPointerCapture(pid); downAt = p;
    });
    cv.canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== pid || !downAt) return;
      const p = pos(e);
      if (!draft) { if (Math.hypot(p.x - downAt.x, p.y - downAt.y) < 20) return; draft = [downAt]; slide(200, 400, 0.2, 'sine', 0.08); }
      const last = draft[draft.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) > 6) {
        draft.push({ x: Math.max(R, Math.min(W - R, p.x)), y: Math.max(R + 60, Math.min(H - R, p.y)) });
        if (draft.length % 8 === 0) tone(PENTA[(draft.length / 8) % 8 + 2], 0.08, 'sine', 0.06);
      }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1; downAt = null;
      if (!draft) return;
      const d = draft; draft = null;
      let len = 0; for (let i = 1; i < d.length; i++) len += Math.hypot(d[i].x - d[i - 1].x, d[i].y - d[i - 1].y);
      if (len < 250) { sfx.nope(); return; }
      const loop = Math.hypot(d[0].x - d[d.length - 1].x, d[0].y - d[d.length - 1].y) < R * 2.2;
      setPath(d, loop);
      sfx.yay(); speak(loop ? 'Ready, steady, go!' : 'Go!');
    };
    cv.canvas.addEventListener('pointerup', up);
    cv.canvas.addEventListener('pointercancel', up);

    function boost(r: Racer, x: number, y: number) {
      r.boost = 2; sfx.whoosh(); buzz(20);
      burst(x, y, ['#f6a04d', '#f7d046', '#ef6461'], 10);
    }
    const bar = el('div', 'rc-bar', stage);
    const loopBtn = el('button', 'rc-b', bar, '<svg viewBox="0 0 48 48" width="70%" height="70%"><ellipse cx="24" cy="24" rx="18" ry="13" fill="none" stroke="#6d7684" stroke-width="9"/><ellipse cx="24" cy="24" rx="18" ry="13" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/></svg>');
    loopBtn.addEventListener('click', () => { readyTrack(W, H); sfx.tap(); });
    const go = el('button', 'rc-b go', bar, '🔥');
    go.addEventListener('click', e => boost(racers[0], e.clientX, e.clientY));
    return () => cv.stop();
  },
};
