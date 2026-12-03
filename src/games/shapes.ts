import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, makeDraggable, hit, burst, COLORS } from '../util';
import { sfx } from '../audio';

const SHAPES: Record<string, string> = {
  circle: '<circle cx="50" cy="50" r="42"/>',
  square: '<rect x="10" y="10" width="80" height="80" rx="10"/>',
  triangle: '<path d="M50 8 L93 88 H7 Z" stroke-linejoin="round"/>',
  star: '<path d="M50 5 61 37 95 37 68 58 78 92 50 72 22 92 32 58 5 37 39 37Z"/>',
  heart: '<path d="M50 88C20 66 5 50 5 31 5 16 17 6 30 6c9 0 16 5 20 12 4-7 11-12 20-12 13 0 25 10 25 25 0 19-15 35-45 57Z"/>',
  diamond: '<path d="M50 4 94 50 50 96 6 50Z"/>',
  moon: '<path d="M64 6a46 46 0 1 0 30 70A38 38 0 0 1 64 6Z"/>',
};

const css = `
.sh { position:absolute; inset:0; background:#efe1c6; display:flex; flex-direction:column; }
.sh-board { margin: calc(var(--safe-t) + 86px) auto 0; background:#c99b6b; border-radius:36px; padding:clamp(14px,3vmin,30px); display:flex; gap:clamp(14px,3vmin,30px);
  box-shadow: inset 0 -12px 0 #0002, 0 8px 0 #0001; }
.sh-hole { width:clamp(90px,17vmin,170px); aspect-ratio:1; display:grid; place-items:center; }
.sh-hole svg { width:100%; height:100%; fill:#5b4330; opacity:.75; }
.sh-hole.filled svg { opacity:1; }
.sh-pieces { flex:1; display:flex; align-items:center; justify-content:center; gap:clamp(18px,4vmin,40px); flex-wrap:wrap; padding-bottom:calc(var(--safe-b) + 10px); }
.sh-piece { width:clamp(90px,17vmin,170px); aspect-ratio:1; animation: sh-in .5s cubic-bezier(.3,1.5,.5,1) both; }
.sh-piece svg { width:100%; height:100%; filter: drop-shadow(0 6px 0 #0002); overflow:visible; }
@keyframes sh-in { from { transform: scale(0) rotate(-40deg) } to { transform: none } }
`;

export const shapes: Game = {
  id: 'shapes',
  name: 'Shape sorter',
  guide: 'Drag each colored shape into the hole with the same shape. Teaches: shape recognition.',
  icon: '🔺',
  color: '#a17be0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'sh', stage);
    root.style.background = 'transparent'; scene(stage, 'playroom');
    let level = 0, alive = true;
    const svg = (name: string, fill = '') => `<svg viewBox="0 0 100 100" ${fill ? `fill="${fill}"` : ''}>${SHAPES[name]}</svg>`;

    function round() {
      if (!alive) return;
      root.innerHTML = '';
      const n = Math.min(4, 2 + Math.floor(level / 2));
      const names = shuffle(Object.keys(SHAPES)).slice(0, n);
      const board = el('div', 'sh-board', root);
      const holes = names.map(name => ({ name, el: el('div', 'sh-hole', board, svg(name)) }));
      const piecesRow = el('div', 'sh-pieces', root);
      const cols = shuffle([...COLORS]);
      let left = n;
      shuffle(names).forEach((name, i) => {
        const p = el('div', 'sh-piece', piecesRow, svg(name, cols[i].hex));
        p.style.animationDelay = i * 90 + 'ms';
        makeDraggable(p, {
          onStart: () => sfx.tap(),
          onDrop: (x, y) => {
            const hole = holes.find(h => hit(h.el, x, y, 30));
            if (!hole) return false;
            if (hole.name !== name) { sfx.nope(); return false; }
            hole.el.innerHTML = svg(name, cols[i].hex);
            hole.el.classList.add('filled');
            hole.el.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 400 });
            p.style.visibility = 'hidden';
            p.style.transform = '';
            sfx.boing();
            burst(x, y, [cols[i].hex, '#fff']);
            left--;
            if (left === 0) { api.reward(); level++; setTimeout(round, 1800); }
            return true;
          },
        });
      });
    }
    round();
    return () => { alive = false; };
  },
};
