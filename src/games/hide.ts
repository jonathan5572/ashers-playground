import type { Game } from '../types';
import { shuffle, pick, rand } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA, speak, slide } from '../audio';

// The lights are off. Drag a finger to shine the torch, find the friends hiding, tap them.
const FRIENDS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🐧', '🦉', '🐢', '🦔'];
type Spot = { x: number; y: number; size: number; behind: string }; // x,y as fractions; which furniture covers its lower part
type Friend = { e: string; spot: Spot; found: number; wig: number };

export const hide: Game = {
  id: 'hide',
  name: 'Hide and seek',
  guide: 'The room is dark and friends are hiding behind the furniture, only peeking out a little. Press and drag a finger to move the torch light around. When he sees a friend, tap it and it jumps out and joins the row at the top. Find them all and the lights come on. More friends hide as he gets better. Teaches: searching carefully, attention, counting.',
  icon: '🔦',
  color: '#4a4f7a',
  start(stage, api) {
    let level = 0;
    try { level = Number(localStorage.getItem('ap-lvl-hide') || 0); } catch { /* */ }
    let friends: Friend[] = [], light = { x: 0.5, y: 0.5 }, lightsOn = 0, palette = 0;
    const dark = document.createElement('canvas');
    const dctx = dark.getContext('2d')!;
    const WALLS = [['#e8d8f0', '#c9a6d8'], ['#d8ecf0', '#9fc6d8'], ['#f0e6d0', '#d8b98a']];

    // furniture boxes in fractions of the room
    const F = {
      bed: { x: 0.05, y: 0.58, w: 0.32, h: 0.22 },
      couch: { x: 0.58, y: 0.6, w: 0.34, h: 0.18 },
      box: { x: 0.42, y: 0.68, w: 0.12, h: 0.12 },
      plant: { x: 0.9, y: 0.45, w: 0.08, h: 0.35 },
      curtain: { x: 0.38, y: 0.12, w: 0.06, h: 0.42 },
      table: { x: 0.2, y: 0.4, w: 0.14, h: 0.06 },
    };
    const SPOTS: Spot[] = [
      { x: 0.12, y: 0.57, size: 0.08, behind: 'bed' }, { x: 0.3, y: 0.57, size: 0.07, behind: 'bed' },
      { x: 0.65, y: 0.59, size: 0.08, behind: 'couch' }, { x: 0.85, y: 0.59, size: 0.07, behind: 'couch' },
      { x: 0.48, y: 0.67, size: 0.07, behind: 'box' }, { x: 0.94, y: 0.5, size: 0.06, behind: 'plant' },
      { x: 0.44, y: 0.3, size: 0.07, behind: 'curtain' }, { x: 0.27, y: 0.39, size: 0.06, behind: 'table' },
    ];

    function round() {
      const n = Math.min(SPOTS.length, 2 + level);
      const es = shuffle(FRIENDS);
      friends = shuffle(SPOTS).slice(0, n).map((s, i) => ({ e: es[i], spot: s, found: -1, wig: rand(0, 6) }));
      lightsOn = 0; palette = Math.floor(Math.random() * WALLS.length);
    }
    round();

    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      const top = 70, rw = w, rh = h - top;
      const X = (f: number) => f * rw, Y = (f: number) => top + f * rh;
      const S = Math.min(rw, rh * 1.5);
      // room
      const [wall, floor] = WALLS[palette];
      ctx.fillStyle = '#2b2440'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = wall; ctx.fillRect(0, top, w, rh * 0.62);
      ctx.fillStyle = floor; ctx.fillRect(0, Y(0.62), w, rh * 0.38);
      // window with the moon
      ctx.fillStyle = '#2c3a66'; roundRect(ctx, X(0.46), Y(0.12), X(0.18), rh * 0.26, 10); ctx.fill();
      ctx.fillStyle = '#f4f1e0'; ctx.beginPath(); ctx.arc(X(0.58), Y(0.2), S * 0.025, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; roundRect(ctx, X(0.46), Y(0.12), X(0.18), rh * 0.26, 10); ctx.stroke();
      // a picture frame
      ctx.fillStyle = '#c99b6b'; ctx.fillRect(X(0.72), Y(0.16), X(0.12), rh * 0.16);
      ctx.fillStyle = '#9fd08a'; ctx.fillRect(X(0.73), Y(0.18), X(0.1), rh * 0.12);

      // friends first, so the furniture hides their bottoms
      friends.forEach(f => {
        if (f.found >= 0) return;
        const peek = Math.sin(t * 1.5 + f.wig) * 0.012;
        ctx.font = `${f.spot.size * S}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(f.e, X(f.spot.x), Y(f.spot.y + peek) + 0.02 * rh);
      });
      // furniture
      const box = (k: keyof typeof F, col: string, r = 12) => { const b = F[k]; ctx.fillStyle = col; roundRect(ctx, X(b.x), Y(b.y), b.w * rw, b.h * rh, r); ctx.fill(); };
      box('bed', '#6c8fd0'); ctx.fillStyle = '#fff'; roundRect(ctx, X(0.07), Y(0.6), rw * 0.08, rh * 0.06, 10); ctx.fill();
      ctx.fillStyle = '#8a5a3b'; ctx.fillRect(X(0.05), Y(0.5), rw * 0.025, rh * 0.32);
      box('couch', '#ef8a6a', 18); ctx.fillStyle = '#d9735a'; roundRect(ctx, X(0.6), Y(0.66), rw * 0.3, rh * 0.06, 10); ctx.fill();
      box('box', '#c99b6b', 4); ctx.strokeStyle = '#a07a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(0.42), Y(0.72)); ctx.lineTo(X(0.54), Y(0.72)); ctx.stroke();
      ctx.fillStyle = '#c96d3a'; roundRect(ctx, X(0.905), Y(0.68), rw * 0.07, rh * 0.12, 6); ctx.fill();
      ctx.fillStyle = '#4f9a54'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(X(0.94 + (k - 2) * 0.012), Y(0.55 + Math.abs(k - 2) * 0.03), rw * 0.018, rh * 0.09, (k - 2) * 0.35, 0, 7); ctx.fill(); }
      box('curtain', '#f2c26b', 6); ctx.fillStyle = '#f2c26b'; roundRect(ctx, X(0.62), Y(0.12), rw * 0.05, rh * 0.42, 6); ctx.fill();
      box('table', '#a06c48', 4); ctx.fillStyle = '#a06c48'; ctx.fillRect(X(0.21), Y(0.46), rw * 0.015, rh * 0.16); ctx.fillRect(X(0.32), Y(0.46), rw * 0.015, rh * 0.16);
      ctx.fillStyle = '#f7d046'; ctx.beginPath(); ctx.arc(X(0.27), Y(0.37), S * 0.018, 0, 7); ctx.fill();

      // found friends line up at the top
      const found = friends.filter(f => f.found >= 0);
      found.forEach((f, i) => {
        f.found += dt;
        const k = Math.min(1, f.found * 2);
        const tx = 110 + i * 56, ty = 36;
        const sx = X(f.spot.x), sy = Y(f.spot.y);
        const x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - Math.sin(k * Math.PI) * 80;
        ctx.font = `${44 + (1 - k) * f.spot.size * S}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(f.e, x, y);
      });

      // darkness with a torch hole, fading away when all are found
      if (found.length === friends.length && friends.length) lightsOn = Math.min(1, lightsOn + dt);
      if (lightsOn < 1) {
        if (dark.width !== w || dark.height !== h) { dark.width = w; dark.height = h; }
        dctx.globalCompositeOperation = 'source-over';
        dctx.clearRect(0, 0, w, h);
        dctx.fillStyle = `rgba(12,10,30,${0.95 * (1 - lightsOn)})`;
        dctx.fillRect(0, top, w, h - top);
        dctx.globalCompositeOperation = 'destination-out';
        const R = S * 0.16;
        const lx = light.x * w, ly = light.y * h;
        const gr = dctx.createRadialGradient(lx, ly, R * 0.35, lx, ly, R);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = gr; dctx.beginPath(); dctx.arc(lx, ly, R, 0, 7); dctx.fill();
        ctx.drawImage(dark, 0, 0, w, h);
        // warm glow
        ctx.fillStyle = `rgba(255,240,180,${0.08 * (1 - lightsOn)})`; ctx.beginPath(); ctx.arc(lx, ly, R * 0.8, 0, 7); ctx.fill();
      }
      if (lightsOn >= 1 && !done) {
        done = true;
        speak('Found you!'); api.reward();
        level++;
        try { localStorage.setItem('ap-lvl-hide', String(level)); } catch { /* */ }
        setTimeout(() => { done = false; round(); }, 3000);
      }
    });
    let done = false;
    let held = false;
    const move = (e: PointerEvent) => { const r = cv.canvas.getBoundingClientRect(); light = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    cv.canvas.addEventListener('pointerdown', e => {
      held = true; move(e);
      const r = cv.canvas.getBoundingClientRect();
      const { w, h } = cv.size(), top = 70, rh = h - top, S = Math.min(w, rh * 1.5);
      const px = e.clientX - r.left, py = e.clientY - r.top;
      const f = friends.find(f => f.found < 0 && Math.hypot(px - f.spot.x * w, py - (top + f.spot.y * rh)) < f.spot.size * S * 0.8);
      if (f) {
        f.found = 0;
        [0, 4, 7].forEach((n, k) => tone(PENTA[n + 2], 0.2, 'triangle', 0.22, k * 0.08));
        speak(pick(['Found me!', 'Peekaboo!', 'Hee hee!']));
      } else slide(400, 600, 0.15, 'sine', 0.05);
    });
    cv.canvas.addEventListener('pointermove', e => { if (held) move(e); });
    cv.canvas.addEventListener('pointerup', () => { held = false; });
    cv.canvas.addEventListener('pointercancel', () => { held = false; });
    void sfx;
    return () => cv.stop();
  },
};
