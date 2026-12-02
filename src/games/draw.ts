import type { Game } from '../types';
import { el, rand, pick } from '../util';
import { sfx, tone, PENTA } from '../audio';

// Paint pots. Mixing works like real paint: red + yellow = orange, and so on.
const POTS = [
  { id: 'red', hex: '#e8453c' }, { id: 'yellow', hex: '#f7d046' }, { id: 'blue', hex: '#3d8fe0' },
  { id: 'white', hex: '#ffffff' }, { id: 'black', hex: '#3b302a' },
];
const MIXES: Record<string, string> = {
  'red+yellow': '#f6923a', 'blue+yellow': '#5cb85c', 'blue+red': '#8e5bd0',
  'red+white': '#f6a0b4', 'white+yellow': '#fbe99a', 'blue+white': '#9fd0f7',
  'black+red': '#8b2a2a', 'black+yellow': '#8a8a3a', 'black+blue': '#1f3d6b', 'black+white': '#9a9a9a',
};
function mixColors(ids: string[]): string {
  const uniq = [...new Set(ids)].sort();
  if (uniq.length === 1) return POTS.find(p => p.id === uniq[0])!.hex;
  const key = uniq.join('+');
  if (MIXES[key]) return MIXES[key];
  // three or more: average them, which makes a soft brown or gray, like real paint
  const hs = ids.map(id => POTS.find(p => p.id === id)!.hex);
  const avg = [0, 1, 2].map(k => Math.round(hs.reduce((s, h) => s + parseInt(h.slice(1 + k * 2, 3 + k * 2), 16), 0) / hs.length * 0.85));
  return '#' + avg.map(v => v.toString(16).padStart(2, '0')).join('');
}

type Brush = 'paint' | 'rainbow' | 'grass' | 'bricks' | 'sparkle' | 'bubbles';
type Sym = 'none' | 'mirror' | 'kaleido';
const BRUSHES: { id: Brush; icon: string }[] = [
  { id: 'paint', icon: '🖌️' }, { id: 'rainbow', icon: '🌈' }, { id: 'grass', icon: '🌱' },
  { id: 'bricks', icon: '🧱' }, { id: 'sparkle', icon: '✨' }, { id: 'bubbles', icon: '🫧' },
];
const STAMPS = ['⭐', '❤️', '🌸', '🐾', '🦋', '🐟', '🚗', '🦕'];

const css = `
.dr { position:absolute; inset:0; background:#e9dcc3; }
.dr-paper { position:absolute; left:calc(var(--safe-l) + 108px); right:calc(var(--safe-r) + 16px); top:calc(var(--safe-t) + 88px); bottom:calc(var(--safe-b) + 100px);
  background:#fffdf8; border-radius:26px; box-shadow: 0 8px 0 #0001; overflow:hidden; }
.dr-paper canvas { position:absolute; inset:0; width:100%; height:100%; touch-action:none; }
.dr-side { position:absolute; left:calc(var(--safe-l) + 12px); top:calc(var(--safe-t) + 88px); bottom:calc(var(--safe-b) + 100px); width:84px;
  display:flex; flex-direction:column; justify-content:space-between; align-items:center; gap:6px; padding-top:8px; }
.dr-pot { width:52px; height:52px; border-radius:50%; box-shadow: inset 0 -6px 0 #0002, 0 3px 0 #0001; transition: transform .15s; flex:0 0 auto; }
.dr-pot.white { box-shadow: inset 0 -6px 0 #0001, 0 0 0 2px #ddd; }
.dr-bowl { width:76px; height:60px; border-radius:10px 10px 38px 38px; background:#fff; box-shadow: 0 4px 0 #0002; position:relative; overflow:hidden; flex:0 0 auto; }
.dr-bowl i { position:absolute; left:6px; right:6px; bottom:6px; top:14px; border-radius:6px 6px 30px 30px; background:var(--m, #f3ede2); transition: background .3s; }
.dr-bowl.sel, .dr-pot.sel { transform: scale(1.15); box-shadow: 0 0 0 5px #fff, 0 0 0 9px #f6a04d; }
.dr-bottom { position:absolute; left:calc(var(--safe-l) + 108px); right:calc(var(--safe-r) + 16px); bottom:calc(var(--safe-b) + 12px); height:78px;
  display:flex; gap:8px; align-items:center; overflow-x:auto; touch-action:pan-x; padding:0 4px; }
.dr-b { flex:0 0 auto; font-size:36px; width:64px; height:64px; display:grid; place-items:center; border-radius:20px; background:#fff8; transition: transform .15s; }
.dr-b.sel { background:#fff; transform: scale(1.12); box-shadow: 0 4px 0 #0001; }
.dr-b svg { width:44px; height:44px; }
.dr-sep { flex:0 0 3px; height:46px; background:#0001; border-radius:2px; }
.dr-clear { position:absolute; left:calc(var(--safe-l) + 16px); bottom:calc(var(--safe-b) + 16px); width:70px; height:70px; border-radius:50%; background:#fff;
  display:grid; place-items:center; box-shadow: 0 6px 0 #0002; }
.dr-clear svg { width:40px; height:40px; }
.dr-guide { position:absolute; inset:0; pointer-events:none; }
`;

export const draw: Game = {
  id: 'draw',
  name: 'Painting',
  guide: 'Draw on the paper. Left side: paint pots. To mix colors, tap the bowl at the top, then tap two or more pots (red and yellow make orange); tap the bowl again to empty it. Bottom row: brushes (paint, rainbow, grass, bricks, sparkles, bubbles), then normal, mirror and kaleidoscope modes, then stamps. The circle-arrow button gives a fresh page. Teaches: color mixing, symmetry, creativity.',
  icon: '🖍️',
  color: '#f6a04d',
  start(stage) {
    el('style', '', stage, css);
    const root = el('div', 'dr', stage);
    const paper = el('div', 'dr-paper', root);
    const c = el('canvas', '', paper);
    const guide = el('canvas', 'dr-guide', paper);
    const ctx = c.getContext('2d')!;
    const gctx = guide.getContext('2d')!;
    let dpr = 1, W = 0, H = 0;
    const resize = () => {
      const snap = c.width ? ctx.getImageData(0, 0, c.width, c.height) : null;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = paper.clientWidth; H = paper.clientHeight;
      for (const cv of [c, guide]) { cv.width = W * dpr; cv.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (snap) ctx.putImageData(snap, 0, 0);
      drawGuide();
    };

    let color = POTS[2].hex;
    let brush: Brush = 'paint';
    let stamp: string | null = null;
    let sym: Sym = 'none';
    let bowl: string[] = [];
    let hue = 0, n = 0;

    function drawGuide() {
      gctx.clearRect(0, 0, W, H);
      if (sym === 'none') return;
      gctx.strokeStyle = '#0000001a'; gctx.lineWidth = 2; gctx.setLineDash([8, 10]);
      const k = sym === 'mirror' ? 2 : 8;
      for (let i = 0; i < k / 2 + (sym === 'mirror' ? 0 : 0); i++) {
        const a = sym === 'mirror' ? Math.PI / 2 : i * Math.PI / (k / 2);
        const r = Math.hypot(W, H);
        gctx.beginPath(); gctx.moveTo(W / 2 - Math.cos(a) * r, H / 2 - Math.sin(a) * r); gctx.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); gctx.stroke();
      }
      gctx.setLineDash([]);
    }

    // where the symmetry copies of a point go
    function copies(x: number, y: number): [number, number][] {
      if (sym === 'mirror') return [[x, y], [W - x, y]];
      if (sym === 'kaleido') {
        const cx = W / 2, cy = H / 2, dx = x - cx, dy = y - cy, out: [number, number][] = [];
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3, co = Math.cos(a), si = Math.sin(a);
          out.push([cx + dx * co - dy * si, cy + dx * si + dy * co]);
          out.push([cx + dx * co + dy * si, cy + dx * si - dy * co]); // reflected too, so it looks like a real kaleidoscope
        }
        return out;
      }
      return [[x, y]];
    }

    // ---------- side: paint pots and the mixing bowl ----------
    const side = el('div', 'dr-side', root);
    const selectSide = (node: HTMLElement) => { side.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); node.classList.add('sel'); };
    const bowlEl = el('button', 'dr-bowl', side, '<i></i>');
    POTS.forEach((p, i) => {
      const b = el('button', 'dr-pot' + (p.id === 'white' ? ' white' : '') + (i === 2 ? ' sel' : ''), side);
      b.style.background = p.hex;
      b.addEventListener('pointerdown', () => {
        // a pot pours into the bowl if the bowl is picked, else it is the brush color
        if (bowlEl.classList.contains('sel') && bowl.length < 4) {
          bowl.push(p.id);
          const m = mixColors(bowl);
          bowlEl.style.setProperty('--m', m);
          color = m;
          tone(PENTA[bowl.length + 2], 0.3, 'sine', 0.25);
          bowlEl.animate([{ transform: 'scale(1.15) rotate(-6deg)' }, { transform: 'scale(1.2) rotate(6deg)' }, { transform: 'scale(1.15)' }], { duration: 300 });
          return;
        }
        color = p.hex; stamp = null; if (brush === 'rainbow') brush = 'paint';
        selectSide(b); refreshBottom(); sfx.plink(i);
      });
    });
    bowlEl.addEventListener('pointerdown', () => {
      if (bowlEl.classList.contains('sel') && bowl.length) {
        // tap the bowl again to empty it and start a new mix
        bowl = []; bowlEl.style.removeProperty('--m'); sfx.whoosh(); return;
      }
      selectSide(bowlEl); stamp = null;
      if (bowl.length) color = mixColors(bowl);
      sfx.tap(); refreshBottom();
    });

    // ---------- bottom: brushes, mirror modes, stamps ----------
    const bottom = el('div', 'dr-bottom', root);
    const bottomBtns: { node: HTMLElement; isSel: () => boolean }[] = [];
    const refreshBottom = () => bottomBtns.forEach(b => b.node.classList.toggle('sel', b.isSel()));
    BRUSHES.forEach((b, i) => {
      const node = el('button', 'dr-b', bottom, b.icon);
      node.addEventListener('pointerdown', () => { brush = b.id; stamp = null; sfx.plink(i + 2); refreshBottom(); });
      bottomBtns.push({ node, isSel: () => !stamp && brush === b.id });
    });
    el('div', 'dr-sep', bottom);
    const symIcons: Record<Sym, string> = {
      none: '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="9" fill="#f6a04d"/></svg>',
      mirror: '<svg viewBox="0 0 44 44"><path d="M22 4v36" stroke="#999" stroke-width="2" stroke-dasharray="4 4"/><path d="M18 12 6 22l12 10z" fill="#55a6e8"/><path d="M26 12l12 10-12 10z" fill="#55a6e8"/></svg>',
      kaleido: '<svg viewBox="0 0 44 44">' + Array.from({ length: 6 }, (_, k) => `<ellipse cx="22" cy="10" rx="5" ry="9" fill="${['#ef6461', '#f6a04d', '#f7d046', '#6cc070', '#55a6e8', '#a17be0'][k]}" transform="rotate(${k * 60} 22 22)"/>`).join('') + '</svg>',
    };
    (['none', 'mirror', 'kaleido'] as Sym[]).forEach(s => {
      const node = el('button', 'dr-b', bottom, symIcons[s]);
      node.addEventListener('pointerdown', () => { sym = s; sfx.sparkle(); drawGuide(); refreshBottom(); });
      bottomBtns.push({ node, isSel: () => sym === s });
    });
    el('div', 'dr-sep', bottom);
    STAMPS.forEach((s, i) => {
      const node = el('button', 'dr-b', bottom, s);
      node.addEventListener('pointerdown', () => { stamp = s; sfx.plink(i + 3); refreshBottom(); });
      bottomBtns.push({ node, isSel: () => stamp === s });
    });
    refreshBottom();

    const clear = el('button', 'dr-clear', root, '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="2.2" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>');
    clear.addEventListener('click', () => {
      sfx.whoosh();
      paper.animate([{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], { duration: 400 });
      setTimeout(() => ctx.clearRect(0, 0, W, H), 200);
    });
    resize();
    window.addEventListener('resize', resize);

    // ---------- painting ----------
    const strokes = new Map<number, { x: number; y: number; d: number }>();
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    function stampAt(x: number, y: number, s: string) {
      const size = rand(56, 84), rot = rand(-0.3, 0.3);
      copies(x, y).forEach(([px, py]) => {
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
        ctx.font = `${size}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s, 0, 0); ctx.restore();
      });
    }

    // draw one piece of stroke from a to b, for every symmetry copy
    function segment(ax: number, ay: number, bx: number, by: number, dist: number) {
      const A = copies(ax, ay), B = copies(bx, by);
      const col = brush === 'rainbow' ? `hsl(${(hue = (hue + 3) % 360)} 80% 62%)` : color;
      for (let i = 0; i < A.length; i++) {
        const [x1, y1] = A[i], [x2, y2] = B[i];
        if (brush === 'paint' || brush === 'rainbow') {
          ctx.strokeStyle = col; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        } else if (brush === 'grass') {
          if (Math.random() < 0.7) {
            const greens = ['#4f9a54', '#6cc070', '#3f8a46', '#86d17e'];
            for (let k = 0; k < 2; k++) {
              const gx = x2 + rand(-8, 8), h = rand(18, 40), lean = rand(-10, 10);
              ctx.strokeStyle = pick(greens); ctx.lineWidth = rand(3, 5); ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(gx, y2 + 6); ctx.quadraticCurveTo(gx + lean * 0.3, y2 - h * 0.6, gx + lean, y2 - h); ctx.stroke();
            }
            if (Math.random() < 0.05) { ctx.fillStyle = pick(['#f28cc0', '#f7d046', '#fff']); ctx.beginPath(); ctx.arc(x2 + rand(-6, 6), y2 - rand(20, 40), 4, 0, 7); ctx.fill(); }
          }
        } else if (brush === 'bricks') {
          // bricks snap to a wall grid so they line up neatly
          const bw = 44, bh = 22;
          const row = Math.floor(y2 / bh), off = row % 2 ? bw / 2 : 0;
          const col2 = Math.floor((x2 - off) / bw);
          const bx2 = col2 * bw + off, by2 = row * bh;
          ctx.fillStyle = color === '#ffffff' ? '#eee' : color;
          ctx.fillRect(bx2 + 1.5, by2 + 1.5, bw - 3, bh - 3);
          ctx.fillStyle = '#ffffff33'; ctx.fillRect(bx2 + 1.5, by2 + 1.5, bw - 3, 4);
        } else if (brush === 'sparkle') {
          if (Math.random() < 0.5) {
            ctx.fillStyle = `hsl(${rand(0, 360)} 90% 65%)`;
            const sx = x2 + rand(-14, 14), sy = y2 + rand(-14, 14), r = rand(4, 10);
            ctx.beginPath();
            for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.35 : r; ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
            ctx.closePath(); ctx.fill();
          }
        } else if (brush === 'bubbles') {
          if (Math.random() < 0.35) {
            const r = rand(6, 18);
            ctx.strokeStyle = color; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(x2 + rand(-10, 10), y2 + rand(-10, 10), r, 0, 7); ctx.stroke();
          }
        }
      }
      // gentle sound while painting
      if (dist > 60) { tone(PENTA[n++ % PENTA.length], 0.15, 'sine', 0.05); }
    }

    c.addEventListener('pointerdown', e => {
      const p = pos(e);
      if (stamp) { stampAt(p.x, p.y, stamp); tone(PENTA[n++ % PENTA.length], 0.25, 'triangle', 0.2); return; }
      c.setPointerCapture(e.pointerId);
      strokes.set(e.pointerId, { ...p, d: 0 });
      segment(p.x, p.y, p.x + 0.1, p.y + 0.1, 0);
    });
    c.addEventListener('pointermove', e => {
      const last = strokes.get(e.pointerId);
      if (!last) return;
      const p = pos(e);
      let d = last.d + Math.hypot(p.x - last.x, p.y - last.y);
      // fill in long jumps so textured brushes stay even
      const steps = Math.max(1, Math.floor(Math.hypot(p.x - last.x, p.y - last.y) / 8));
      let px = last.x, py = last.y;
      for (let k = 1; k <= steps; k++) {
        const nx = last.x + (p.x - last.x) * k / steps, ny = last.y + (p.y - last.y) * k / steps;
        segment(px, py, nx, ny, d > 60 ? d : 0);
        if (d > 60) d = 0;
        px = nx; py = ny;
      }
      strokes.set(e.pointerId, { ...p, d });
    });
    const end = (e: PointerEvent) => strokes.delete(e.pointerId);
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    return () => window.removeEventListener('resize', resize);
  },
};
