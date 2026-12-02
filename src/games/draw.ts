import type { Game } from '../types';
import { el, COLORS, rand } from '../util';
import { sfx, tone, PENTA } from '../audio';

const STAMPS = ['⭐', '❤️', '🌸', '🐾', '🦋', '🐟', '🚗', '🌈'];

const css = `
.dr { position:absolute; inset:0; background:#e9dcc3; }
.dr-paper { position:absolute; left:calc(var(--safe-l) + 104px); right:calc(var(--safe-r) + 16px); top:calc(var(--safe-t) + 88px); bottom:calc(var(--safe-b) + 104px);
  background:#fffdf8; border-radius:26px; box-shadow: 0 8px 0 #0001; overflow:hidden; }
.dr-paper canvas { position:absolute; inset:0; width:100%; height:100%; touch-action:none; }
.dr-colors { position:absolute; left:calc(var(--safe-l) + 14px); top:calc(var(--safe-t) + 88px); bottom:calc(var(--safe-b) + 104px); width:76px;
  display:flex; flex-direction:column; justify-content:space-around; align-items:center; }
.dr-c { width:58px; height:58px; border-radius:50%; box-shadow: inset 0 -6px 0 #0002, 0 4px 0 #0001; transition: transform .15s; }
.dr-c.sel { transform: scale(1.22); box-shadow: 0 0 0 5px #fff, inset 0 -6px 0 #0002; }
.dr-c.rainbow { background: conic-gradient(#ef6461,#f6a04d,#f7d046,#6cc070,#55a6e8,#a17be0,#f28cc0,#ef6461); }
.dr-stamps { position:absolute; left:calc(var(--safe-l) + 104px); right:calc(var(--safe-r) + 16px); bottom:calc(var(--safe-b) + 14px); height:78px;
  display:flex; justify-content:space-around; align-items:center; gap:4px; }
.dr-s { font-size:clamp(24px,5.5vw,44px); flex:0 1 70px; height:70px; min-width:0; display:grid; place-items:center; border-radius:20px; background:#fff8; transition: transform .15s; }
.dr-s.sel { background:#fff; transform: scale(1.15); box-shadow: 0 4px 0 #0001; }
.dr-clear { position:absolute; left:calc(var(--safe-l) + 14px); bottom:calc(var(--safe-b) + 18px); width:70px; height:70px; border-radius:50%; background:#fff;
  display:grid; place-items:center; box-shadow: 0 6px 0 #0002; }
.dr-clear svg { width:40px; height:40px; }
`;

export const draw: Game = {
  id: 'draw',
  icon: '🖍️',
  color: '#f6a04d',
  start(stage) {
    el('style', '', stage, css);
    const root = el('div', 'dr', stage);
    const paper = el('div', 'dr-paper', root);
    const c = el('canvas', '', paper);
    const ctx = c.getContext('2d')!;
    let dpr = 1;
    const resize = () => {
      const snap = c.width ? ctx.getImageData(0, 0, c.width, c.height) : null;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = paper.clientWidth * dpr; c.height = paper.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (snap) ctx.putImageData(snap, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let mode: { kind: 'color'; hex: string | 'rainbow' } | { kind: 'stamp'; s: string } = { kind: 'color', hex: COLORS[4].hex };
    const colorRow = el('div', 'dr-colors', root);
    const stampRow = el('div', 'dr-stamps', root);
    const selectOnly = (node: HTMLElement) => {
      root.querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
      node.classList.add('sel');
    };
    [...COLORS.map(x => x.hex), 'rainbow'].forEach((hex, i) => {
      const b = el('button', 'dr-c' + (hex === 'rainbow' ? ' rainbow' : ''), colorRow);
      if (hex !== 'rainbow') b.style.background = hex;
      if (i === 4) b.classList.add('sel');
      b.addEventListener('pointerdown', () => { mode = { kind: 'color', hex }; selectOnly(b); sfx.plink(i); });
    });
    STAMPS.forEach((s, i) => {
      const b = el('button', 'dr-s', stampRow, s);
      b.addEventListener('pointerdown', () => { mode = { kind: 'stamp', s }; selectOnly(b); sfx.plink(i + 3); });
    });
    const clear = el('button', 'dr-clear', root, '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="2.2" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>');
    clear.addEventListener('click', () => {
      sfx.whoosh();
      paper.animate([{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], { duration: 400 });
      setTimeout(() => ctx.clearRect(0, 0, c.width, c.height), 200);
    });

    let hue = 0, n = 0;
    const strokes = new Map<number, { x: number; y: number }>();
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const strokeColor = () => {
      if (mode.kind !== 'color') return '#000';
      if (mode.hex === 'rainbow') { hue = (hue + 4) % 360; return `hsl(${hue} 80% 62%)`; }
      return mode.hex;
    };
    c.addEventListener('pointerdown', e => {
      const p = pos(e);
      if (mode.kind === 'stamp') {
        const size = rand(56, 84);
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(rand(-0.3, 0.3));
        ctx.font = `${size}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(mode.s, 0, 0);
        ctx.restore();
        tone(PENTA[n++ % PENTA.length], 0.25, 'triangle', 0.2);
        return;
      }
      c.setPointerCapture(e.pointerId);
      strokes.set(e.pointerId, p);
      ctx.fillStyle = strokeColor();
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
    });
    c.addEventListener('pointermove', e => {
      const last = strokes.get(e.pointerId);
      if (!last) return;
      const p = pos(e);
      ctx.strokeStyle = strokeColor();
      ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      strokes.set(e.pointerId, p);
    });
    const end = (e: PointerEvent) => strokes.delete(e.pointerId);
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    return () => window.removeEventListener('resize', resize);
  },
};
