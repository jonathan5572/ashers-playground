import type { Game } from '../types';
import { el } from '../util';
import { sfx, tone, PENTA } from '../audio';

// A falling sand sandbox. Every cell is one material; simple rules make it flow.
const EMPTY = 0, SAND = 1, WATER = 2, WALL = 3, SEED = 4, PLANT = 5, FLOWER = 6, SNOW = 7, CLOUD = 8;
type Tool = { id: number | 'erase'; icon: string; color?: string };
const TOOLS: Tool[] = [
  { id: SAND, icon: '<svg viewBox="0 0 40 40"><path d="M6 32 Q20 6 34 32Z" fill="#e9c46a"/><circle cx="16" cy="26" r="2" fill="#c9a24a"/><circle cx="24" cy="22" r="2" fill="#c9a24a"/></svg>' },
  { id: WATER, icon: '<svg viewBox="0 0 40 40"><path d="M20 4 Q34 22 30 28 A10 10 0 0 1 10 28 Q6 22 20 4Z" fill="#4aa3e8"/><ellipse cx="16" cy="26" rx="3" ry="5" fill="#fff8"/></svg>' },
  { id: WALL, icon: '<svg viewBox="0 0 40 40"><rect x="4" y="8" width="15" height="10" rx="2" fill="#9a8a7a"/><rect x="21" y="8" width="15" height="10" rx="2" fill="#8a7a6a"/><rect x="10" y="20" width="15" height="10" rx="2" fill="#8a7a6a"/><rect x="4" y="20" width="5" height="10" rx="2" fill="#9a8a7a"/><rect x="27" y="20" width="9" height="10" rx="2" fill="#9a8a7a"/></svg>' },
  { id: SEED, icon: '<svg viewBox="0 0 40 40"><path d="M20 34 V18" stroke="#4f9a54" stroke-width="4" stroke-linecap="round"/><path d="M20 20 Q8 18 8 8 Q18 8 20 20Z M20 22 Q32 20 32 10 Q22 10 20 22Z" fill="#6cc070"/></svg>' },
  { id: SNOW, icon: '<svg viewBox="0 0 40 40" stroke="#9fd0f7" stroke-width="3.5" stroke-linecap="round"><path d="M20 4v32M6 12l28 16M6 28l28-16"/></svg>' },
  { id: CLOUD, icon: '<svg viewBox="0 0 40 40"><circle cx="14" cy="22" r="8" fill="#cfd8e3"/><circle cx="22" cy="17" r="10" fill="#dfe6ee"/><circle cx="29" cy="23" r="7" fill="#cfd8e3"/><path d="M14 32l-2 4M22 32l-2 4M30 32l-2 4" stroke="#4aa3e8" stroke-width="3" stroke-linecap="round"/></svg>' },
  { id: 'erase', icon: '<svg viewBox="0 0 40 40"><rect x="8" y="12" width="24" height="16" rx="4" fill="#f28cc0" transform="rotate(-25 20 20)"/><rect x="8" y="12" width="10" height="16" rx="3" fill="#fff" transform="rotate(-25 20 20)"/></svg>' },
];

const css = `
.sd { position:absolute; inset:0; background:#2c3446; }
.sd canvas { position:absolute; left:0; right:0; top:0; bottom:calc(var(--safe-b) + 96px); width:100%; height:calc(100% - var(--safe-b) - 96px); image-rendering: pixelated; touch-action:none; }
.sd-tools { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 12px); height:76px; display:flex; justify-content:center; gap:clamp(6px,1.6vw,16px); padding:0 10px; }
.sd-t { flex:0 1 72px; height:72px; border-radius:22px; background:#ffffff22; display:grid; place-items:center; transition: transform .15s; }
.sd-t svg { width:70%; height:70%; }
.sd-t.sel { background:#fff; transform: translateY(-6px) scale(1.05); }
`;

export const sand: Game = {
  id: 'sand',
  name: 'Sand and water',
  guide: 'Pick a material at the bottom and draw with a finger: sand, water, bricks, seeds, snow, rain clouds, or the eraser. Seeds grow into plants when water touches them. The red button clears everything. Teaches: how materials behave, cause and effect.',
  icon: '⏳',
  color: '#e9c46a',
  start(stage) {
    el('style', '', stage, css);
    const root = el('div', 'sd', stage);
    const cv = el('canvas', '', root);
    const ctx = cv.getContext('2d')!;
    const toolsRow = el('div', 'sd-tools', root);
    let tool: Tool = TOOLS[0];
    const clearBtn = () => {
      const b = el('button', 'sd-t', toolsRow, '<svg viewBox="0 0 40 40"><path d="M10 26a10 10 0 1 0 3-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M9 8v8h8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      b.style.background = '#ef6461';
      b.addEventListener('pointerdown', () => {
        sfx.whoosh();
        cv.animate([{ opacity: 1 }, { opacity: 0.1 }, { opacity: 1 }], { duration: 500 });
        setTimeout(() => grid.fill(EMPTY), 250);
      });
    };
    TOOLS.forEach((t, i) => {
      const b = el('button', 'sd-t' + (i === 0 ? ' sel' : ''), toolsRow, t.icon);
      b.addEventListener('pointerdown', () => {
        tool = t; sfx.plink(i);
        toolsRow.querySelectorAll('.sel').forEach(n => n.classList.remove('sel')); b.classList.add('sel');
      });
    });

    clearBtn();
    // grid size: about 7 css pixels per cell
    const CELL = 7;
    let GW = 0, GH = 0;
    let grid = new Uint8Array(0), shadeArr = new Uint8Array(0), moved = new Uint8Array(0);
    let img: ImageData;
    function setup() {
      const w = root.clientWidth, h = cv.clientHeight;
      const ngw = Math.max(40, Math.floor(w / CELL)), ngh = Math.max(40, Math.floor(h / CELL));
      const ng = new Uint8Array(ngw * ngh), ns = new Uint8Array(ngw * ngh);
      // keep what was there when the screen turns
      for (let y = 0; y < Math.min(GH, ngh); y++) for (let x = 0; x < Math.min(GW, ngw); x++) {
        ng[(ngh - 1 - y) * ngw + x] = grid[(GH - 1 - y) * GW + x]; ns[(ngh - 1 - y) * ngw + x] = shadeArr[(GH - 1 - y) * GW + x];
      }
      GW = ngw; GH = ngh; grid = ng; shadeArr = ns; moved = new Uint8Array(GW * GH);
      cv.width = GW; cv.height = GH;
      img = ctx.createImageData(GW, GH);
    }
    setup();
    // a little starting scene: a sand hill with a pond
    for (let x = 0; x < GW; x++) {
      const hill = Math.floor(GH * 0.12 + Math.sin(x / GW * Math.PI) * GH * 0.1);
      for (let y = GH - hill; y < GH; y++) { grid[y * GW + x] = SAND; shadeArr[y * GW + x] = Math.random() * 255; }
    }

    const PAL: Record<number, [number, number, number][]> = {
      [SAND]: [[233, 196, 106], [222, 182, 92], [240, 208, 125]],
      [WATER]: [[74, 163, 232], [64, 150, 222], [90, 175, 238]],
      [WALL]: [[154, 138, 122], [138, 122, 106], [146, 130, 114]],
      [SEED]: [[140, 100, 60], [140, 100, 60], [140, 100, 60]],
      [PLANT]: [[108, 192, 112], [79, 154, 84], [95, 175, 98]],
      [FLOWER]: [[242, 140, 192], [247, 208, 70], [239, 100, 97]],
      [SNOW]: [[245, 250, 255], [232, 242, 252], [255, 255, 255]],
      [CLOUD]: [[210, 218, 228], [222, 228, 236], [200, 210, 222]],
    };
    const BG: [number, number, number] = [44, 52, 70];

    const get = (x: number, y: number) => (x < 0 || x >= GW || y < 0 || y >= GH) ? WALL : grid[y * GW + x];
    function swap(a: number, b: number) {
      const t = grid[a]; grid[a] = grid[b]; grid[b] = t;
      const s = shadeArr[a]; shadeArr[a] = shadeArr[b]; shadeArr[b] = s;
      moved[b] = 1;
    }
    function set(i: number, v: number) { grid[i] = v; shadeArr[i] = Math.random() * 255; moved[i] = 1; }

    function step() {
      moved.fill(0);
      const flip = Math.random() < 0.5;
      for (let y = GH - 1; y >= 0; y--) {
        for (let k = 0; k < GW; k++) {
          const x = flip ? k : GW - 1 - k;
          const i = y * GW + x;
          if (moved[i]) continue;
          const m = grid[i];
          if (m === EMPTY || m === WALL || m === PLANT || m === FLOWER) {
            // plants grow when water touches them
            if (m === PLANT && Math.random() < 0.08) {
              const nx = x + (Math.random() * 3 | 0) - 1, ny = y - 1;
              if (get(nx, ny) === WATER) { set(ny * GW + nx, Math.random() < 0.06 ? FLOWER : PLANT); }
              else if (get(x, y + 1) === WATER) set((y + 1) * GW + x, PLANT);
            }
            continue;
          }
          if (m === CLOUD) {
            // clouds drift and rain
            if (Math.random() < 0.03 && get(x, y + 1) === EMPTY) set((y + 1) * GW + x, WATER);
            if (Math.random() < 0.004) set(i, EMPTY);
            continue;
          }
          const below = get(x, y + 1);
          const dir = Math.random() < 0.5 ? -1 : 1;
          if (m === SAND || m === SEED || m === SNOW) {
            if (m === SNOW && Math.random() < 0.5) continue; // snow floats down slowly
            if (below === EMPTY || (below === WATER && Math.random() < 0.6)) { swap(i, (y + 1) * GW + x); continue; }
            if (m === SEED && (below === SAND || below === PLANT) ) {
              // seeds sprout into a plant when they land
              set(i, PLANT); continue;
            }
            if (m === SNOW && below === WATER) { set(i, WATER); continue; }
            const d1 = get(x + dir, y + 1), d2 = get(x - dir, y + 1);
            if (d1 === EMPTY || d1 === WATER) { swap(i, (y + 1) * GW + x + dir); continue; }
            if (d2 === EMPTY || d2 === WATER) { swap(i, (y + 1) * GW + x - dir); continue; }
          } else if (m === WATER) {
            if (below === EMPTY) { swap(i, (y + 1) * GW + x); continue; }
            const d1 = get(x + dir, y + 1);
            if (d1 === EMPTY) { swap(i, (y + 1) * GW + x + dir); continue; }
            // spread sideways a couple of cells
            for (let s = 1; s <= 3; s++) {
              const sx = x + dir * s;
              if (get(sx, y) !== EMPTY) break;
              if (s === 3 || get(sx, y + 1) === EMPTY) { swap(i, y * GW + sx); break; }
            }
          }
        }
      }
    }

    function render() {
      const d = img.data;
      for (let i = 0; i < grid.length; i++) {
        const m = grid[i];
        const c = m === EMPTY ? BG : PAL[m][shadeArr[i] % 3];
        d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }

    // painting with a finger
    const pointers = new Map<number, { x: number; y: number }>();
    let notes = 0;
    function paint(px: number, py: number) {
      const r = cv.getBoundingClientRect();
      const gx = Math.floor((px - r.left) / r.width * GW), gy = Math.floor((py - r.top) / r.height * GH);
      const rad = tool.id === WALL || tool.id === 'erase' ? 3 : 2;
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (dx * dx + dy * dy > rad * rad) continue;
        const x = gx + dx, y = gy + dy;
        if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
        const i = y * GW + x;
        if (tool.id === 'erase') { grid[i] = EMPTY; continue; }
        if (grid[i] !== EMPTY && tool.id !== WALL) continue;
        // sprinkle, so sand and water pour like from a cup
        if (tool.id !== WALL && Math.random() < 0.55) continue;
        grid[i] = tool.id as number; shadeArr[i] = Math.random() * 255;
      }
    }
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tone(PENTA[(notes++ % 5) + 2], 0.2, 'sine', 0.12);
    });
    cv.addEventListener('pointermove', e => { if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    const end = (e: PointerEvent) => pointers.delete(e.pointerId);
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    let raf = 0, alive = true, t = 0;
    const loop = () => {
      if (!alive) return;
      pointers.forEach(p => paint(p.x, p.y));
      step();
      render();
      if (pointers.size && ++t % 14 === 0) tone(PENTA[(notes++ % 6) + 3], 0.08, 'sine', 0.04);
      raf = requestAnimationFrame(loop);
    };
    loop();
    const onResize = () => setup();
    window.addEventListener('resize', onResize);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  },
};
