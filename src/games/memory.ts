import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, burst } from '../util';
import { sfx, tone, PENTA } from '../audio';

const FACES = ['🐶', '🐱', '🐸', '🦊', '🐼', '🐵', '🐙', '🦁', '🐢', '🐝', '🦄', '🐳', '🍓', '🍌', '🚗', '🚀'];
const LEVELS = [[2, 3], [2, 4], [3, 4], [4, 4]]; // rows, cols

const css = `
.mm { position:absolute; inset:0; background:#e3eef6; display:grid; place-items:center; padding: calc(var(--safe-t) + 80px) 16px calc(var(--safe-b) + 16px); }
.mm-grid { display:grid; gap:clamp(10px,2vmin,18px); }
.mm-card { perspective: 600px; }
.mm-in { width:100%; height:100%; position:relative; transition: transform .4s cubic-bezier(.3,1.3,.5,1); transform-style: preserve-3d; }
.mm-card.up .mm-in { transform: rotateY(180deg); }
.mm-face, .mm-back { position:absolute; inset:0; border-radius:22%; backface-visibility:hidden; -webkit-backface-visibility:hidden; display:grid; place-items:center; box-shadow: 0 6px 0 #0002; }
.mm-back { background: radial-gradient(circle at 30% 30%, #ffffff55 0 12%, transparent 13%), radial-gradient(circle at 70% 70%, #ffffff55 0 12%, transparent 13%), #55a6e8; }
.mm-face { background:#fff; transform: rotateY(180deg); font-size: 260%; }
.mm-card.done .mm-face { background:#fff7d6; }
`;

export const memory: Game = {
  id: 'memory',
  name: 'Memory match',
  guide: 'Tap two cards to flip them. If they match they stay up; if not they flip back. Find all the pairs; it grows from 3 to 8 pairs. Teaches: memory and concentration.',
  icon: '🃏',
  color: '#55a6e8',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'mm', stage);
    root.style.background = 'transparent'; scene(stage, 'playroom');
    let level = 0, alive = true;

    function round() {
      if (!alive) return;
      root.innerHTML = '';
      const [rows, cols] = LEVELS[Math.min(level, LEVELS.length - 1)];
      const landscape = root.clientWidth > root.clientHeight;
      const [R, C] = landscape ? [rows, cols] : [cols, rows];
      const pairs = rows * cols / 2;
      const faces = shuffle(FACES).slice(0, pairs);
      const deck = shuffle([...faces, ...faces]);
      const grid = el('div', 'mm-grid', root);
      const W = root.clientWidth - 32, H = root.clientHeight - 100;
      const size = Math.min(W / C, H / R, 170) - 14;
      grid.style.gridTemplateColumns = `repeat(${C}, ${size}px)`;
      grid.style.gridAutoRows = size + 'px';
      grid.style.fontSize = size / 6 + 'px';
      let open: HTMLElement[] = [], busy = false, found = 0;
      deck.forEach((f, i) => {
        const card = el('button', 'mm-card', grid, `<div class="mm-in"><div class="mm-back"></div><div class="mm-face">${f}</div></div>`);
        card.dataset.f = f;
        card.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 400, delay: i * 40, fill: 'backwards', easing: 'cubic-bezier(.3,1.5,.5,1)' });
        card.addEventListener('click', () => {
          if (busy || card.classList.contains('up')) return;
          card.classList.add('up');
          tone(PENTA[open.length ? 5 : 3], 0.25, 'triangle', 0.2);
          open.push(card);
          if (open.length < 2) return;
          const [a, b] = open;
          open = [];
          if (a.dataset.f === b.dataset.f) {
            setTimeout(() => {
              a.classList.add('done'); b.classList.add('done');
              sfx.sparkle();
              [a, b].forEach(n => { const r = n.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, undefined, 8); });
              found++;
              if (found === pairs) { api.reward(); level++; setTimeout(round, 2000); }
            }, 350);
          } else {
            busy = true;
            setTimeout(() => { a.classList.remove('up'); b.classList.remove('up'); busy = false; sfx.whoosh(); }, 1100);
          }
        });
      });
    }
    requestAnimationFrame(round);
    return () => { alive = false; };
  },
};
