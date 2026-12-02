import type { Game } from '../types';
import { el, COLORS, burst } from '../util';
import { sfx, tone, slide, PENTA } from '../audio';

// Slide the cars out of the way to get the red car out of the parking lot.
// Levels were made by a computer search and checked to be solvable, easiest first.
// Each car is [row, col, length, horizontal].
const LEVELS: number[][][] = [[[2,0,2,1],[4,5,2,0],[4,1,2,1],[5,0,2,1],[3,4,3,0],[1,1,3,1],[3,1,2,1],[0,4,2,0]],[[2,1,2,1],[4,3,2,0],[0,2,3,1],[0,0,3,0],[3,2,2,0],[3,3,3,1],[5,1,2,1],[1,3,2,1],[5,4,2,1],[3,1,2,0],[4,0,2,0]],[[2,2,2,1],[1,4,2,1],[3,0,2,0],[3,3,2,0],[1,0,3,1],[3,5,2,0],[4,2,2,0]],[[2,0,2,1],[0,1,2,1],[3,5,2,0],[1,3,2,0],[1,0,2,1]],[[2,2,2,1],[3,2,2,0],[1,5,2,0]],[[2,0,2,1],[3,0,3,1],[1,2,2,1],[2,4,2,0],[0,3,2,1]],[[2,0,2,1],[4,3,3,1],[0,4,2,0],[1,2,2,0],[1,3,2,0],[5,3,2,1]],[[2,0,2,1],[2,3,2,0],[5,0,2,1],[3,1,2,1],[1,2,2,1],[1,5,3,0],[3,4,2,0],[0,4,2,0]],[[2,1,2,1],[5,0,3,1],[4,2,3,1],[2,5,2,0],[1,0,2,0],[0,4,2,1],[1,3,2,0]],[[2,0,2,1],[0,4,3,0],[3,3,2,1],[4,3,2,1],[0,1,2,0],[3,0,2,0],[1,2,2,1]],[[2,1,2,1],[1,2,2,1],[2,0,2,0],[2,4,2,0],[2,5,2,0],[3,2,2,0],[1,0,2,1],[4,1,2,0],[2,3,3,0],[0,2,3,1]],[[2,1,2,1],[2,3,2,0],[3,0,2,1],[0,5,2,0],[1,0,2,0],[5,0,2,1],[2,4,3,0],[4,2,2,1],[0,3,2,1],[1,1,2,1],[0,0,2,1]],[[2,2,2,1],[1,1,3,0],[1,4,2,0],[0,4,2,1],[5,3,2,1],[4,2,2,1],[3,4,2,1],[5,1,2,1],[1,0,3,0],[0,2,2,0],[4,4,2,1]],[[2,0,2,1],[3,4,2,1],[4,4,2,0],[0,1,2,1],[3,0,3,0],[4,2,2,0],[2,2,2,0],[1,3,3,1],[4,1,2,0],[2,3,2,0],[1,1,2,1]],[[2,1,2,1],[0,0,2,0],[4,3,2,0],[2,0,2,0],[1,1,2,1],[2,5,3,0],[2,4,3,0],[0,4,2,1],[1,3,2,0],[4,1,2,0],[0,2,2,1],[3,2,2,1]],[[2,1,2,1],[1,5,2,0],[0,4,2,1],[1,3,3,0],[0,1,2,1],[3,5,3,0],[4,2,2,1],[4,4,2,0],[0,0,3,0],[5,1,3,1],[3,0,2,0]],[[2,0,2,1],[4,3,2,1],[3,2,3,1],[4,0,2,1],[0,1,2,0],[0,4,2,1],[2,5,2,0],[0,2,2,0],[0,3,3,0]],[[2,1,2,1],[5,4,2,1],[5,0,2,1],[1,3,2,0],[1,4,2,0],[0,1,2,1],[1,1,2,1],[3,4,2,1],[0,3,2,1],[3,1,3,1]],[[2,0,2,1],[3,5,2,0],[1,0,2,1],[0,2,3,0],[1,3,2,0],[4,0,2,1],[3,4,2,0],[0,3,3,1],[3,1,2,1],[1,5,2,0],[5,1,3,1],[3,3,2,0]],[[2,1,2,1],[0,4,3,0],[3,2,3,1],[1,5,2,0],[5,3,3,1],[4,2,3,1],[4,0,2,0],[1,3,2,0],[2,0,2,0]],[[2,0,2,1],[0,3,3,1],[5,0,3,1],[2,5,2,0],[4,3,2,0],[1,3,2,0],[1,2,3,0]],[[2,1,2,1],[2,4,2,0],[3,2,2,1],[4,3,2,1],[0,4,2,0],[5,3,2,1],[0,2,2,0],[4,2,2,0],[1,0,2,1],[4,5,2,0],[2,5,2,0]],[[2,2,2,1],[3,0,2,0],[3,3,2,0],[0,0,2,0],[5,1,2,1],[0,5,3,0],[0,3,2,1],[5,4,2,1],[4,4,2,1],[3,4,2,1]],[[2,1,2,1],[2,3,2,0],[1,5,2,0],[0,1,2,0],[4,1,2,1],[0,2,2,1],[0,0,3,0],[5,1,3,1],[4,3,2,1],[0,4,2,1],[3,4,2,1],[1,2,2,1]],[[2,1,2,1],[1,4,2,0],[0,0,2,1],[1,5,2,0],[4,4,2,0],[0,4,2,1],[5,0,2,1],[3,5,2,0],[2,3,2,0],[0,2,2,0],[1,0,2,1],[2,0,3,0]],[[2,0,2,1],[1,4,2,0],[2,2,2,0],[1,5,2,0],[0,1,3,1],[3,3,2,1],[3,5,3,0],[4,1,3,1],[4,0,2,0]],[[2,0,2,1],[0,2,3,0],[2,4,2,0],[4,4,2,0],[3,1,2,1],[5,0,2,1],[5,2,2,1],[0,4,2,1],[4,5,2,0],[0,3,2,0]],[[2,1,2,1],[1,3,2,1],[0,0,3,0],[0,1,2,1],[4,2,2,1],[3,2,2,1],[1,5,3,0],[4,1,2,0],[3,0,2,1],[4,4,2,0],[2,4,2,0],[0,4,2,1]],[[2,1,2,1],[1,0,3,1],[4,3,3,1],[0,0,2,1],[5,1,3,1],[0,3,3,1],[3,0,3,0],[3,2,2,0],[2,4,2,0],[1,5,2,0],[3,1,2,0]],[[2,1,2,1],[3,2,2,1],[0,1,2,1],[3,5,3,0],[1,5,2,0],[3,0,2,1],[4,2,2,0],[2,4,3,0],[1,3,2,0],[5,3,2,1],[1,0,3,1]],[[2,0,2,1],[4,1,3,1],[4,5,2,0],[1,0,2,1],[2,3,2,0],[0,2,3,0],[1,4,2,0],[1,5,2,0]],[[2,0,2,1],[4,0,2,1],[1,2,2,1],[2,2,2,0],[5,1,3,1],[0,5,3,0],[0,0,2,0],[4,3,3,1],[0,4,2,0],[5,4,2,1],[3,3,3,1]],[[2,0,2,1],[5,3,3,1],[3,2,2,0],[1,2,2,0],[2,3,2,0],[0,0,3,1],[4,1,2,0],[1,3,3,1],[2,5,2,0],[4,3,2,1]],[[2,1,2,1],[4,0,2,1],[5,1,3,1],[3,4,2,1],[0,0,2,0],[0,2,2,0],[3,2,2,0],[1,4,2,0],[5,4,2,1],[0,4,2,1]],[[2,2,2,1],[4,2,2,0],[2,0,2,0],[0,5,2,0],[5,3,2,1],[1,2,2,1],[0,0,2,1],[1,4,3,0],[0,2,2,1],[4,4,2,1],[3,1,2,0],[3,3,2,0]],[[2,0,2,1],[1,3,3,0],[0,2,2,0],[0,4,2,0],[4,2,2,1],[5,2,3,1],[4,1,2,0],[2,4,2,0]],[[2,0,2,1],[3,3,2,0],[2,4,3,0],[0,5,2,0],[0,2,3,0],[3,5,2,0],[0,3,2,1],[3,0,2,0],[4,1,2,1],[5,0,2,1],[0,1,2,0]],[[2,0,2,1],[1,0,2,1],[1,4,2,0],[4,5,2,0],[0,5,2,0],[4,3,2,1],[3,2,2,1],[4,2,2,0],[0,2,3,1],[4,1,2,0],[0,0,2,1],[1,2,2,1]],[[2,1,2,1],[2,4,2,0],[4,3,2,0],[1,5,3,0],[4,0,2,0],[0,2,2,0],[2,3,2,0],[0,4,2,1],[4,2,2,0],[4,4,2,1],[3,0,2,1],[0,1,2,0]],[[2,2,2,1],[1,1,3,0],[4,5,2,0],[3,0,2,0],[4,3,2,1],[0,2,2,1],[5,2,2,1],[5,0,2,1],[0,5,2,0],[1,4,3,0],[3,2,2,0]],[[2,2,2,1],[4,4,2,1],[1,0,3,1],[1,4,2,0],[0,5,3,0],[5,1,2,1],[4,3,2,0],[2,0,3,0],[0,3,2,1],[2,1,3,0],[5,4,2,1]],[[2,2,2,1],[1,1,2,0],[1,4,2,1],[3,0,2,1],[0,2,2,0],[4,5,2,0],[4,0,2,1],[5,2,2,1],[4,2,3,1],[2,4,2,0],[2,5,2,0]],[[2,0,2,1],[2,4,3,0],[3,1,2,0],[0,3,2,0],[1,5,2,0],[0,0,2,0],[3,2,2,0],[3,3,2,0],[0,1,2,1],[3,5,2,0],[0,4,2,0],[1,2,2,0]],[[2,1,2,1],[0,0,2,1],[2,3,3,0],[4,4,2,1],[0,2,2,0],[0,4,3,0],[3,1,2,0],[1,5,2,0]],[[2,0,2,1],[2,5,2,0],[0,1,2,1],[0,3,3,1],[4,3,2,1],[5,2,2,1],[1,2,3,0],[4,5,2,0],[2,3,2,0],[1,4,2,1],[3,0,2,0],[5,0,2,1]],[[2,1,2,1],[3,1,2,1],[0,4,3,0],[4,4,2,1],[1,5,2,0],[3,4,2,1],[0,3,2,0],[4,2,2,0],[5,4,2,1],[4,1,2,0],[1,0,2,0],[2,3,2,0]],[[2,2,2,1],[4,1,2,0],[4,2,2,0],[0,5,3,0],[4,3,3,1],[0,3,2,1],[1,4,3,0],[0,0,3,0],[1,1,2,0],[3,0,2,1]],[[2,0,2,1],[2,4,2,0],[1,3,3,1],[4,5,2,0],[2,3,2,0],[0,0,2,0],[3,1,2,0],[5,3,2,1],[0,2,3,1],[2,5,2,0],[4,2,3,1],[1,2,2,0]],[[2,0,2,1],[0,4,2,0],[1,5,3,0],[5,2,3,1],[0,2,2,1],[4,4,2,1],[3,3,2,0],[1,1,3,1],[4,1,2,0],[2,2,2,0],[0,0,2,1],[3,0,2,0]],[[2,0,2,1],[2,3,2,0],[0,2,3,0],[0,0,2,0],[1,3,2,1],[0,1,2,0],[4,1,2,1],[3,0,2,1],[0,3,2,1],[1,5,2,0],[4,0,2,0],[3,5,2,0]],[[2,0,2,1],[4,2,2,1],[1,3,3,0],[0,3,2,1],[1,5,3,0],[3,1,2,0],[0,1,2,1],[3,4,2,0],[2,2,2,0],[3,0,2,0],[5,1,3,1]],[[2,1,2,1],[4,3,2,0],[5,0,2,1],[2,3,2,0],[3,0,2,1],[0,3,2,1],[3,2,2,0],[4,4,2,1],[1,1,3,1],[0,0,2,0],[0,5,3,0]],[[2,2,2,1],[3,4,2,1],[1,5,2,0],[0,1,2,1],[4,5,2,0],[0,4,3,0],[5,1,3,1],[1,0,2,0],[4,3,2,1],[2,1,2,0],[1,1,3,1],[3,2,2,0]]];
const N = 6;

const css = `
.pk { position:absolute; inset:0; background:#c9d7c0; display:flex; align-items:center; justify-content:center; gap:24px; padding: calc(var(--safe-t) + 76px) 16px calc(var(--safe-b) + 16px); }
.pk-lot { position:relative; background:#6b7280; border-radius:22px; box-shadow: 0 10px 0 #0002, inset 0 0 0 8px #565d68; }
.pk-lot::before { content:''; position:absolute; inset:8px; background-image: linear-gradient(#ffffff22 2px, transparent 2px), linear-gradient(90deg, #ffffff22 2px, transparent 2px); background-size: var(--c) var(--c); background-position: -1px -1px; border-radius:14px; }
.pk-exit { position:absolute; right:-14px; width:22px; background:#6b7280; }
.pk-exit::after { content:''; position:absolute; right:-36px; top:50%; margin-top:-16px; border:16px solid transparent; border-left:22px solid #f7d046; }
.pk-car { position:absolute; border-radius:16px; touch-action:none; box-shadow: inset 0 -6px 0 #0002, 0 5px 0 #0003; transition: box-shadow .15s; }
.pk-car.grab { box-shadow: inset 0 -6px 0 #0002, 0 10px 0 #0003; z-index:3; }
.pk-car .win { position:absolute; background:#cfeefc; border-radius:6px; }
.pk-car .roof { position:absolute; background:#ffffff33; border-radius:10px; }
.pk-side { display:flex; flex-direction:column; gap:16px; align-items:center; }
.pk-btn { width:72px; height:72px; border-radius:50%; background:#fff; box-shadow: var(--shadow); display:grid; place-items:center; }
.pk-btn svg { width:40px; height:40px; }
.pk-dots { display:flex; flex-direction:column; gap:6px; }
.pk-dots i { width:14px; height:14px; border-radius:50%; background:#fff8; }
.pk-dots i.on { background:#f6a04d; }
@media (orientation: portrait) { .pk { flex-direction:column; } .pk-side { flex-direction:row; } .pk-dots { flex-direction:row; } }
`;

export const parking: Game = {
  id: 'parking',
  name: 'Red car out',
  guide: 'Slide the cars along their lanes (sideways cars slide sideways, up-and-down cars slide up and down) to clear a path, then slide the red car out through the yellow arrow. The puzzles get harder each time. The circle-arrow button restarts; restarting three times goes back to an easier puzzle. Teaches: planning ahead, problem solving.',
  icon: '🚗',
  color: '#ef6461',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'pk', stage);
    const lot = el('div', 'pk-lot', root);
    const side = el('div', 'pk-side', root);
    const again = el('button', 'pk-btn', side, '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="2.4" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>');
    const dots = el('div', 'pk-dots', side);
    let idx = 0, alive = true;
    try { idx = Math.min(LEVELS.length - 1, Number(localStorage.getItem('ap-lvl-parking') || 0)); } catch { /* */ }
    const save = () => { try { localStorage.setItem('ap-lvl-parking', String(idx)); } catch { /* */ } };

    function load() {
      if (!alive) return;
      lot.innerHTML = '';
      dots.innerHTML = '';
      for (let k = 0; k < 5; k++) el('i', k <= idx % 5 ? 'on' : '', dots);
      const cs = getComputedStyle(root);
      const aw = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const ah = root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const portrait = ah > aw;
      // leave room for the exit arrow and the side buttons
      const size = Math.min(portrait ? aw - 50 : ah, portrait ? ah - 110 : aw - 180, 620);
      const C = (size - 16) / N, P = 8;
      lot.style.width = lot.style.height = size + 'px';
      lot.style.setProperty('--c', C + 'px');
      const exit = el('div', 'pk-exit', lot);
      exit.style.top = P + 2 * C + 'px'; exit.style.height = C + 'px';
      const cars = LEVELS[idx].map(([r, c, L, h], i) => ({ r, c, L, h: !!h, red: i === 0, node: null as unknown as HTMLElement }));
      const occupied = (skip: number) => {
        const g: boolean[] = new Array(N * N).fill(false);
        cars.forEach((v, i) => { if (i === skip) return; for (let k = 0; k < v.L; k++) g[(v.r + (v.h ? 0 : k)) * N + v.c + (v.h ? k : 0)] = true; });
        return g;
      };
      const palette = [COLORS[1].hex, COLORS[2].hex, COLORS[3].hex, COLORS[4].hex, COLORS[5].hex, COLORS[6].hex, '#8fd3f0', '#c99b6b', '#9aa7b8'];
      let moves = 0;
      cars.forEach((v, i) => {
        const n = el('div', 'pk-car', lot);
        v.node = n;
        const w = (v.h ? v.L : 1) * C - 10, hgt = (v.h ? 1 : v.L) * C - 10;
        n.style.width = w + 'px'; n.style.height = hgt + 'px';
        n.style.background = v.red ? '#e8453c' : palette[i % palette.length];
        // windows and roof so it reads as a car from above
        const roof = el('div', 'roof', n);
        if (v.h) { roof.style.left = '22%'; roof.style.right = '22%'; roof.style.top = '18%'; roof.style.bottom = '18%'; }
        else { roof.style.top = '22%'; roof.style.bottom = '22%'; roof.style.left = '18%'; roof.style.right = '18%'; }
        const win = el('div', 'win', n);
        if (v.h) { win.style.right = '12%'; win.style.width = '10%'; win.style.top = '20%'; win.style.bottom = '20%'; }
        else { win.style.bottom = '12%'; win.style.height = '10%'; win.style.left = '20%'; win.style.right = '20%'; }
        if (v.red) n.insertAdjacentHTML('beforeend', `<div style="position:absolute;left:30%;top:50%;transform:translate(-50%,-50%);font-size:${C * 0.42}px">⭐</div>`);
        const put = (px: number) => {
          // px = offset in cells along the car's direction
          n.style.left = P + 5 + (v.c + (v.h ? px : 0)) * C + 'px';
          n.style.top = P + 5 + (v.r + (v.h ? 0 : px)) * C + 'px';
        };
        put(0);
        // dragging slides the car along its lane until it bumps something
        let start = 0, min = 0, max = 0, off = 0, id = -1;
        n.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
        n.addEventListener('pointerdown', e => {
          if (id !== -1) return;
          id = e.pointerId; n.setPointerCapture(id); n.classList.add('grab');
          start = v.h ? e.clientX : e.clientY; off = 0;
          const g = occupied(i);
          min = 0; max = 0;
          if (v.h) {
            while (v.c + min - 1 >= 0 && !g[v.r * N + v.c + min - 1]) min--;
            while (v.c + v.L + max < N && !g[v.r * N + v.c + v.L + max]) max++;
            if (v.red && v.c + v.L + max === N) max += 3; // the exit lets the red car drive out
          } else {
            while (v.r + min - 1 >= 0 && !g[(v.r + min - 1) * N + v.c]) min--;
            while (v.r + v.L + max < N && !g[(v.r + v.L + max) * N + v.c]) max++;
          }
          tone(PENTA[3], 0.08, 'triangle', 0.12);
        });
        n.addEventListener('pointermove', e => {
          if (e.pointerId !== id) return;
          off = Math.max(min, Math.min(max, ((v.h ? e.clientX : e.clientY) - start) / C));
          put(off);
        });
        const end = (e: PointerEvent) => {
          if (e.pointerId !== id) return;
          id = -1; n.classList.remove('grab');
          const steps = Math.round(off);
          if (v.red && v.c + steps + v.L > N - 0.5 + 0) {
            // out it goes
            v.c = N; n.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${C * 3}px)`, opacity: 0 }], { duration: 700, easing: 'ease-in', fill: 'forwards' });
            slide(300, 700, 0.6, 'triangle', 0.15);
            const r = lot.getBoundingClientRect();
            setTimeout(() => api.reward(r.right - 20, r.top + P + 2.5 * C), 300);
            idx = Math.min(LEVELS.length - 1, idx + 1); save();
            setTimeout(load, 2200);
            return;
          }
          if (steps !== 0) { if (v.h) v.c += steps; else v.r += steps; moves++; sfx.tap(); }
          put(0);
          n.animate([{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 160 });
        };
        n.addEventListener('pointerup', end);
        n.addEventListener('pointercancel', end);
      });
      void moves; void burst;
    }
    let restarts = 0, lastIdx = -1;
    again.addEventListener('click', () => {
      // restarting the same puzzle a few times steps back to an easier one
      restarts = idx === lastIdx ? restarts + 1 : 1; lastIdx = idx;
      if (restarts >= 3 && idx > 0) { idx--; save(); restarts = 0; }
      sfx.whoosh(); load();
    });
    requestAnimationFrame(load);
    return () => { alive = false; };
  },
};
