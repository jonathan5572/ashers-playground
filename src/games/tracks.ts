import type { Game } from '../types';
import { el, COLORS, burst } from '../util';
import { setupCanvas, roundRect } from './canvas';
import { sfx, tone, PENTA } from '../audio';

// Build a railway on a grid: straights, curves and switches. Put trains on it and watch them go.
type Kind = 'straight' | 'curve' | 'switch';
type Piece = { kind: Kind; rot: number; state: number };
type Train = { x: number; y: number; inE: number; outE: number; t: number; color: string; trail: { x: number; y: number }[]; boost: number };
type Tool = Kind | 'train' | 'erase';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // N E S W

function edgesOf(p: Piece): number[] {
  const r = p.rot % 4;
  if (p.kind === 'straight') return r % 2 === 0 ? [0, 2] : [1, 3];
  if (p.kind === 'curve') return [(2 + r) % 4, (1 + r) % 4];
  return [(2 + r) % 4, r, (1 + r) % 4]; // entry, straight exit, branch exit
}
// which edge a train leaves by, if it comes in on edge `inE`
function route(p: Piece, inE: number): number {
  const e = edgesOf(p);
  if (p.kind !== 'switch') return e[0] === inE ? e[1] : e[1] === inE ? e[0] : -1;
  const [entry, str, br] = e;
  if (inE === entry) return p.state ? br : str;
  if (inE === str || inE === br) return entry;
  return -1;
}
// all the paths a piece draws, as pairs of edges
function paths(p: Piece): [number, number][] {
  const e = edgesOf(p);
  if (p.kind !== 'switch') return [[e[0], e[1]]];
  return p.state ? [[e[0], e[1]], [e[0], e[2]]] : [[e[0], e[2]], [e[0], e[1]]]; // active one last
}

const ICON: Record<Tool, string> = {
  straight: '<svg viewBox="0 0 48 48"><path d="M24 4v40" stroke="#8a5a3b" stroke-width="18" stroke-dasharray="4 5"/><path d="M24 4v40" stroke="#8d97a5" stroke-width="12"/><path d="M24 4v40" stroke="#fff" stroke-width="6"/></svg>',
  curve: '<svg viewBox="0 0 48 48"><path d="M24 46Q24 24 46 24" fill="none" stroke="#8a5a3b" stroke-width="18" stroke-dasharray="4 5"/><path d="M24 46Q24 24 46 24" fill="none" stroke="#8d97a5" stroke-width="12"/><path d="M24 46Q24 24 46 24" fill="none" stroke="#fff" stroke-width="6"/></svg>',
  switch: '<svg viewBox="0 0 48 48"><g fill="none"><path d="M24 46V2M24 46Q24 24 46 24" stroke="#8a5a3b" stroke-width="18" stroke-dasharray="4 5"/><path d="M24 46V2M24 46Q24 24 46 24" stroke="#8d97a5" stroke-width="12"/><path d="M24 46V2M24 46Q24 24 46 24" stroke="#fff" stroke-width="6"/></g><circle cx="12" cy="38" r="7" fill="#f7d046" stroke="#e0a92b" stroke-width="2"/></svg>',
  train: '<svg viewBox="0 0 48 48"><rect x="6" y="16" width="26" height="20" rx="5" fill="#ef6461"/><rect x="26" y="8" width="16" height="28" rx="5" fill="#d94f4c"/><rect x="29" y="12" width="10" height="9" rx="2" fill="#cfeefc"/><rect x="10" y="8" width="6" height="10" rx="2" fill="#4a3f35"/><circle cx="14" cy="38" r="5" fill="#4a3f35"/><circle cx="34" cy="38" r="5" fill="#4a3f35"/></svg>',
  erase: '<svg viewBox="0 0 48 48"><rect x="10" y="14" width="28" height="20" rx="5" fill="#f28cc0" transform="rotate(-25 24 24)"/><rect x="10" y="14" width="11" height="20" rx="4" fill="#fff" transform="rotate(-25 24 24)"/></svg>',
};

const css = `
.tk-pal { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 10px); height:84px; display:flex; justify-content:center; gap:clamp(8px,2vw,18px); z-index:3; }
.tk-b { width:clamp(62px,11vmin,84px); height:clamp(62px,11vmin,84px); border-radius:22px; background:#ffffffaa; display:grid; place-items:center; transition: transform .15s; }
.tk-b svg { width:74%; height:74%; }
.tk-b.sel { background:#fff; transform: translateY(-6px); box-shadow: var(--shadow); }
`;

export const tracks: Game = {
  id: 'tracks',
  name: 'Train tracks',
  guide: 'Pick a piece at the bottom (straight, curve, switch) and tap the grass to lay it; pieces turn to join up on their own. Tap a piece again with the same tool to turn it. Tap a switch to flip which way trains go (the yellow knob shows it). Pick the train and tap a track to add a train (up to 4). Tap a train to make it toot and hurry. Teaches: planning, cause and effect, spatial thinking.',
  icon: '🛤️',
  color: '#c99b6b',
  start(stage, api) {
    el('style', '', stage, css);
    let COLS = 8, ROWS = 6, S = 80, ox = 0, oy = 0;
    let grid: (Piece | null)[] = [];
    const trains: Train[] = [];
    let tool: Tool = 'straight';
    let placedCount = 0, built = false;

    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= COLS || y >= ROWS) ? null : grid[y * COLS + x];
    const edgePt = (x: number, y: number, e: number) => ({ x: ox + (x + 0.5 + DX[e] * 0.5) * S, y: oy + (y + 0.5 + DY[e] * 0.5) * S });
    const centre = (x: number, y: number) => ({ x: ox + (x + 0.5) * S, y: oy + (y + 0.5) * S });
    function pathPt(x: number, y: number, a: number, b: number, t: number) {
      const A = edgePt(x, y, a), B = edgePt(x, y, b), C = centre(x, y);
      const u = 1 - t;
      return { x: u * u * A.x + 2 * u * t * C.x + t * t * B.x, y: u * u * A.y + 2 * u * t * C.y + t * t * B.y };
    }

    // pick the turn that joins up with the most neighbours, so pieces "just fit"
    function bestRot(x: number, y: number, kind: Kind, start = 0) {
      let best = start, score = -1;
      for (let k = 0; k < 4; k++) {
        const r = (start + k) % 4;
        const p: Piece = { kind, rot: r, state: 0 };
        let sc = 0;
        for (const e of edgesOf(p)) {
          const n = at(x + DX[e], y + DY[e]);
          if (n && edgesOf(n).includes((e + 2) % 4)) sc += 2;
          else if (!n && x + DX[e] >= 0 && y + DY[e] >= 0 && x + DX[e] < COLS && y + DY[e] < ROWS) sc += 0;
          else if (!n) sc -= 1;
        }
        if (sc > score) { score = sc; best = r; }
      }
      return best;
    }

    function setup(w: number, h: number) {
      const avail = h - 110;
      S = Math.floor(Math.min(110, Math.max(56, Math.min(w / 7, avail / 6))));
      const nc = Math.floor(w / S), nr = Math.floor((avail - 70) / S);
      const ng: (Piece | null)[] = new Array(nc * nr).fill(null);
      if (built) for (let y = 0; y < Math.min(ROWS, nr); y++) for (let x = 0; x < Math.min(COLS, nc); x++) ng[y * nc + x] = grid[y * COLS + x];
      COLS = nc; ROWS = nr; grid = ng;
      ox = (w - COLS * S) / 2; oy = 74 + (avail - 70 - ROWS * S) / 2;
      if (!built) {
        built = true;
        // a starter loop with one switch and a little siding
        const L = Math.max(0, Math.floor((COLS - 6) / 2)), T = Math.max(0, Math.floor((ROWS - 5) / 2));
        const R = L + Math.min(5, COLS - 1), B = T + Math.min(3, ROWS - 2);
        const put = (x: number, y: number, kind: Kind, rot: number) => { if (x < COLS && y < ROWS) grid[y * COLS + x] = { kind, rot, state: 0 }; };
        for (let x = L + 1; x < R; x++) { put(x, T, 'straight', 1); put(x, B, 'straight', 1); }
        for (let y = T + 1; y < B; y++) { put(L, y, 'straight', 0); put(R, y, 'straight', 0); }
        put(L, T, 'curve', 0); put(R, T, 'curve', 1); put(R, B, 'curve', 2); put(L, B, 'curve', 3);
        const sx = Math.floor((L + R) / 2);
        put(sx, B, 'switch', 1);
        if (B + 1 < ROWS) put(sx, B + 1, 'straight', 0);
        addTrain(L + 1, T);
      }
    }

    function addTrain(x: number, y: number) {
      const p = at(x, y);
      if (!p || trains.length >= 4) return false;
      const inE = edgesOf(p)[0], outE = route(p, inE);
      const c = COLORS[[0, 4, 3, 5][trains.length]].hex;
      trains.push({ x, y, inE, outE, t: 0.5, color: c, trail: [], boost: 0 });
      return true;
    }

    let first = true;
    const cv = setupCanvas(stage, (ctx, w, h, dt, t) => {
      if (first) { setup(w, h); first = false; }
      ctx.fillStyle = '#a7d78f'; ctx.fillRect(0, 0, w, h);
      // little grass tufts
      ctx.fillStyle = '#95cc7c';
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const c = centre(x, y); ctx.beginPath(); ctx.arc(c.x - S * 0.32, c.y - S * 0.32, 2.5, 0, 7); ctx.fill(); }
      // tracks: ties, then rails, then grass between rails
      const layers: [string, number, number[]][] = [['#8a5a3b', 0.44, [S * 0.07, S * 0.09]], ['#8d97a5', 0.3, []], ['#a7d78f', 0.18, []]];
      for (const [col, wid, dash] of layers) {
        ctx.strokeStyle = col; ctx.lineWidth = S * wid; ctx.setLineDash(dash); ctx.lineCap = 'butt';
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const p = at(x, y); if (!p) continue;
          paths(p).forEach(([a, b], i) => {
            const A = edgePt(x, y, a), B = edgePt(x, y, b), C = centre(x, y);
            ctx.globalAlpha = p.kind === 'switch' && i === 0 && col !== '#a7d78f' ? 0.45 : 1;
            ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.quadraticCurveTo(C.x, C.y, B.x, B.y); ctx.stroke();
          });
        }
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // switch levers show which way it is set
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const p = at(x, y); if (!p || p.kind !== 'switch') continue;
        const [entry, str, br] = edgesOf(p);
        const ex = edgePt(x, y, entry), go = edgePt(x, y, p.state ? br : str);
        const c = centre(x, y);
        const lx = c.x + (ex.x - c.x) * 0.5 + (c.x - go.x) * 0.45, ly = c.y + (ex.y - c.y) * 0.5 + (c.y - go.y) * 0.45;
        ctx.fillStyle = p.state ? '#f7d046' : '#ffffff'; ctx.strokeStyle = '#4a3f35'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(lx, ly, S * 0.13, 0, 7); ctx.fill(); ctx.stroke();
      }

      // move trains
      for (const tr of trains) {
        tr.boost = Math.max(0, tr.boost - dt);
        tr.t += dt * (tr.boost > 0 ? 2.4 : 1.1);
        while (tr.t >= 1) {
          tr.t -= 1;
          const nx = tr.x + DX[tr.outE], ny = tr.y + DY[tr.outE], nin = (tr.outE + 2) % 4;
          const np = at(nx, ny);
          const nout = np ? route(np, nin) : -1;
          if (nout >= 0) { tr.x = nx; tr.y = ny; tr.inE = nin; tr.outE = nout; }
          else {
            // end of the line: gently turn around
            const p = at(tr.x, tr.y);
            const back = p ? route(p, tr.outE) : -1;
            if (!p || back < 0) { tr.t = 0.5; break; }
            [tr.inE, tr.outE] = [tr.outE, back];
            tone(330, 0.2, 'triangle', 0.12);
          }
        }
        const p = at(tr.x, tr.y);
        if (!p) continue;
        const pt = pathPt(tr.x, tr.y, tr.inE, tr.outE, tr.t);
        const last = tr.trail[tr.trail.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 2) tr.trail.push(pt);
        if (tr.trail.length > 200) tr.trail.shift();
      }
      // draw trains: two wagons following the engine's trail
      for (const tr of trains) {
        const pts = sampleTrail(tr.trail, [0, S * 0.62, S * 1.18]);
        pts.slice(1).reverse().forEach(([x, y, a]) => car(ctx, x, y, a, S, tr.color, false, t));
        if (pts[0]) car(ctx, pts[0][0], pts[0][1], pts[0][2], S, tr.color, true, t);
      }
    });

    function sampleTrail(trail: { x: number; y: number }[], dists: number[]) {
      const out: [number, number, number][] = [];
      if (trail.length < 2) return out;
      let acc = 0, di = 0;
      for (let i = trail.length - 1; i > 0 && di < dists.length; i--) {
        const a = trail[i], b = trail[i - 1];
        const seg = Math.hypot(a.x - b.x, a.y - b.y);
        while (di < dists.length && acc + seg >= dists[di]) {
          const k = (dists[di] - acc) / (seg || 1);
          out.push([a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, Math.atan2(a.y - b.y, a.x - b.x)]);
          di++;
        }
        acc += seg;
      }
      return out;
    }

    function car(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, S: number, color: string, engine: boolean, t: number) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const L = S * (engine ? 0.56 : 0.48), W = S * 0.36;
      ctx.fillStyle = '#0002'; roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 8); ctx.fill();
      ctx.fillStyle = color; roundRect(ctx, -L / 2, -W / 2, L, W, 8); ctx.fill();
      if (engine) {
        ctx.fillStyle = '#4a3f35'; roundRect(ctx, -L / 2, -W / 2, L * 0.36, W, 6); ctx.fill();
        ctx.fillStyle = '#4a3f35'; ctx.beginPath(); ctx.arc(L * 0.18, 0, W * 0.2, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(L / 2 - 4, 0, W * 0.13, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.arc(L * 0.18 - 4 - (t * 30 % 12), Math.sin(t * 9) * 3, W * 0.16, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff66'; roundRect(ctx, -L / 2 + 5, -W / 2 + 5, L - 10, W - 10, 5); ctx.fill();
      }
      ctx.restore();
    }

    // palette
    const pal = el('div', 'tk-pal', stage);
    const tools: Tool[] = ['straight', 'curve', 'switch', 'train', 'erase'];
    tools.forEach((tl, i) => {
      const b = el('button', 'tk-b' + (i === 0 ? ' sel' : ''), pal, ICON[tl]);
      b.addEventListener('click', () => {
        tool = tl; sfx.plink(i);
        pal.querySelectorAll('.sel').forEach(n => n.classList.remove('sel')); b.classList.add('sel');
      });
    });

    cv.canvas.addEventListener('pointerdown', e => {
      const r = cv.canvas.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      // tap a train: it toots and hurries
      for (const tr of trains) {
        const p = tr.trail[tr.trail.length - 1];
        if (p && Math.hypot(px - p.x, py - p.y) < S * 0.45) { tr.boost = 2; sfx.toot(); return; }
      }
      const gx = Math.floor((px - ox) / S), gy = Math.floor((py - oy) / S);
      if (gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS) return;
      const i = gy * COLS + gx, cur = grid[i];
      const occupied = trains.some(tr => tr.x === gx && tr.y === gy);
      if (tool === 'train') {
        if (cur && addTrain(gx, gy)) { sfx.toot(); burst(e.clientX, e.clientY, undefined, 8); }
        else if (cur && cur.kind === 'switch') { cur.state ^= 1; tone(cur.state ? 660 : 520, 0.15, 'square', 0.06); }
        else sfx.nope();
        return;
      }
      if (tool === 'erase') {
        if (cur) {
          grid[i] = null; sfx.whoosh();
          for (let k = trains.length - 1; k >= 0; k--) if (trains[k].x === gx && trains[k].y === gy) trains.splice(k, 1);
        }
        return;
      }
      // a switch flips when tapped with any tool but the switch tool
      if (cur && cur.kind === 'switch' && tool !== 'switch') { cur.state ^= 1; tone(cur.state ? 660 : 520, 0.15, 'square', 0.06); return; }
      if (cur && cur.kind === tool) {
        if (occupied && cur.kind !== 'switch') { sfx.nope(); return; }
        cur.rot = (cur.rot + 1) % 4; tone(PENTA[cur.rot + 2], 0.15, 'triangle', 0.18);
        if (occupied) fixTrains();
        return;
      }
      if (occupied) { sfx.nope(); return; }
      grid[i] = { kind: tool, rot: bestRot(gx, gy, tool), state: 0 };
      tone(PENTA[(placedCount++ % 5) + 2], 0.2, 'triangle', 0.22);
      if (placedCount % 15 === 0) api.reward();
    });

    // if a piece under a train turned, put the train back onto a valid path
    function fixTrains() {
      for (const tr of trains) {
        const p = at(tr.x, tr.y); if (!p) continue;
        if (route(p, tr.inE) < 0) { tr.inE = edgesOf(p)[0]; }
        tr.outE = route(p, tr.inE);
      }
    }

    const onResize = () => { const s = cv.size(); setup(s.w, s.h); };
    window.addEventListener('resize', onResize);
    return () => { cv.stop(); window.removeEventListener('resize', onResize); };
  },
};
