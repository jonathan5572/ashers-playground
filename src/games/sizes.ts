import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, pick, makeDraggable, hit, burst } from '../util';
import { sfx, tone, PENTA, speak } from '../audio';

const THINGS = ['🐻', '🐘', '🌳', '🏠', '🐟', '🎈', '🍎', '⭐', '🐢', '🚌'];

const css = `
.sz { position:absolute; inset:0; background:#e4f2e4; display:flex; flex-direction:column; justify-content:space-evenly; align-items:center; padding: calc(var(--safe-t) + 76px) 12px calc(var(--safe-b) + 12px); }
.sz-shelf { display:flex; align-items:flex-end; gap:clamp(10px,2.5vmin,28px); padding:0 18px 12px; border-bottom: 10px solid #b9875a; border-radius:4px; }
.sz-slot { display:grid; place-items:center; border:4px dashed #8ab88a; border-radius:24px; }
.sz-slot.full { border-color: transparent; }
.sz-tray { display:flex; align-items:flex-end; gap:clamp(10px,2.5vmin,28px); }
.sz-it { display:grid; place-items:center; line-height:1; }
.sz-arrow { font-size:28px; color:#8ab88a; letter-spacing:6px; }
`;

export const sizes: Game = {
  id: 'sizes',
  name: 'Big and small',
  guide: 'Drag the things onto the shelf in size order. Rounds take turns between smallest first and biggest first; a voice says which, and the dots under the shelf show it. It gets harder: more things, then different things in one row, then plain same-size slots so the outline no longer helps. Teaches: comparing sizes, ordering.',
  icon: '🪜',
  color: '#9fd08a',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'sz', stage);
    root.style.background = 'transparent'; scene(stage, 'meadow');
    let level = 0, alive = true, flip = Math.random() < 0.5;
    try { level = Number(localStorage.getItem('ap-lvl-sizes') || 0); } catch { /* */ }
    const saveLevel = () => { try { localStorage.setItem('ap-lvl-sizes', String(level)); } catch { /* */ } };

    function round() {
      if (!alive) return;
      root.innerHTML = '';
      // gets harder: more things, then mixed things, then plain slots, then biggest first
      const n = Math.min(6, 3 + Math.floor(level / 2));
      const mixed = level >= 4;
      const plain = level >= 6;
      const reverse = flip = !flip; // take turns: small to big, then big to small
      const things = mixed ? shuffle(THINGS).slice(0, n) : new Array(n).fill(pick(THINGS));
      const maxS = Math.min(150, (root.clientWidth - 60) / n * 0.8, root.clientHeight * 0.26);
      const sizes = Array.from({ length: n }, (_, i) => maxS * (0.4 + 0.6 * i / (n - 1)));
      if (reverse) sizes.reverse();
      const shelf = el('div', 'sz-shelf', root);
      const slots = sizes.map(s => {
        const sl = el('div', 'sz-slot', shelf);
        sl.style.width = sl.style.height = (plain ? maxS : s) + 'px';
        return sl;
      });
      // a growing (or shrinking) row of dots shows the direction, and a voice says it
      const arrow = el('div', 'sz-arrow', root, reverse ? '⬤ ● • ➜' : '• ● ⬤ ➜');
      arrow.style.fontSize = '34px';
      speak(reverse ? 'Biggest first!' : 'Smallest first!');
      let wrong = 0;
      const tray = el('div', 'sz-tray', root);
      let left = n;
      shuffle(sizes.map((s, i) => ({ s, i }))).forEach(({ s, i }) => {
        const it = el('div', 'sz-it', tray, things[i]);
        it.style.width = it.style.height = s + 'px';
        it.style.fontSize = s * 0.82 + 'px';
        makeDraggable(it, {
          onStart: () => tone(PENTA[i + 2], 0.15, 'sine', 0.15),
          onDrop: (x, y) => {
            const target = slots.findIndex(sl => hit(sl, x, y, 10));
            if (target < 0) return false;
            if (target !== i || slots[target].classList.contains('full')) { sfx.nope(); wrong++; return false; }
            const sl = slots[target];
            sl.classList.add('full');
            it.style.transform = '';
            sl.appendChild(it);
            it.style.pointerEvents = 'none';
            it.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 300 });
            tone(PENTA[i * 2], 0.4, 'triangle', 0.25);
            burst(x, y, undefined, 8);
            left--;
            if (left === 0) {
              slots.forEach((s2, k) => setTimeout(() => { s2.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-16px)' }, { transform: 'translateY(0)' }], { duration: 300 }); tone(PENTA[k * 2], 0.25, 'sine', 0.2); }, k * 180));
              api.reward(); if (wrong < n) level++; else if (wrong > n * 2) level = Math.max(0, level - 1); saveLevel(); setTimeout(round, 2400);
            }
            return true;
          },
        });
      });
    }
    requestAnimationFrame(round);
    return () => { alive = false; };
  },
};
