import type { Game } from '../types';
import { el, pick, shuffle, rand, burst, buzz } from '../util';
import { sfx } from '../audio';
import { getLvl, setLvl, KIT_CSS, ICON } from './kit';

// Spot the difference: two pictures that are nearly the same. Tap the things that are different.
// The idea is the "photo hunter" activity in GCompris; only the idea is used, with our own code.
const POOL = ['🐶', '🐱', '🐰', '🐻', '🐸', '🦁', '🐷', '🐮', '🐵', '🦊', '🐢', '🦋', '🐞', '🐝', '🌷', '🌻', '🌳', '🍎', '🍓', '🍌', '⭐', '🌙', '☀️', '☁️', '🎈', '⚽', '🚗', '🚀', '🏠', '🎁', '🍄', '🐟', '🦆', '🚲', '☂️', '🧸'];
const SKIES = [['#bfe6f8', '#e9f8d8'], ['#ffe3b8', '#ffd0d8'], ['#d9d3f7', '#f7e3f3'], ['#c8efe4', '#f3f7c8'], ['#cfe4ff', '#fff3d6']];
const COUNTS = [2, 3, 3, 4, 4, 5];
type Kind = 'swap' | 'gone' | 'small';

const css = KIT_CSS + `
.sd { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; gap:14px; padding: calc(var(--safe-t) + 84px) 12px calc(var(--safe-b) + 16px); background:#f6ecd8; }
@media (orientation: portrait) { .sd { flex-direction:column; } }
.sd-p { position:relative; border-radius:22px; overflow:hidden; box-shadow: 0 8px 0 #0002, inset 0 0 0 6px #fff; flex:none; }
.sd-i { position:absolute; transform: translate(-50%,-50%); line-height:1; display:grid; place-items:center; }
.sd-i.hint { animation: sd-hint 1s ease-in-out 3; }
@keyframes sd-hint { 50% { transform: translate(-50%,-50%) scale(1.25) rotate(8deg); } }
.sd-ring { position:absolute; border:6px solid #f6a04d; border-radius:50%; transform: translate(-50%,-50%); pointer-events:none; animation: sd-ring .45s cubic-bezier(.3,1.6,.5,1) both; box-shadow: 0 0 0 3px #fff8; }
@keyframes sd-ring { from { transform: translate(-50%,-50%) scale(2); opacity:0; } }
.sd-stars { position:absolute; top:calc(var(--safe-t) + 24px); left:0; right:0; display:flex; justify-content:center; gap:6px; font-size:30px; z-index:3; pointer-events:none; }
.sd-stars span { filter: grayscale(1) opacity(.35); transition: filter .3s, transform .3s; }
.sd-stars span.on { filter:none; transform: scale(1.2); }
`;

export const spot: Game = {
  id: 'spot',
  name: 'Spot the difference',
  guide: 'Two pictures that are almost the same. Tap the things that are different (on either picture): something has changed into something else, gone missing, or shrunk. Each one he finds gets a ring and lights a star at the top. If he is stuck for a while, one of the differences wiggles as a hint. Starts with 2 differences and grows to 5. The circle-arrow button gives new pictures. The idea comes from the photo hunter activity in GCompris. Teaches: careful looking, comparing, concentration.',
  icon: '👀',
  color: '#f6a04d',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'sd', stage);
    const stars = el('div', 'sd-stars', stage);
    const again = el('button', 'kb-b kb-again', stage, ICON.again);
    let lvl = getLvl('spot'), alive = true, busy = false, hintT = 0, restarts = 0;
    let found = new Set<number>(), diffs = new Map<number, Kind>(), panels: HTMLElement[] = [];

    function build() {
      root.innerHTML = ''; stars.innerHTML = ''; found = new Set(); diffs = new Map(); busy = false;
      const D = COUNTS[Math.min(lvl, COUNTS.length - 1)];
      const W = root.clientWidth - 24, H = root.clientHeight - 100 - 16, land = W > H;
      const pw = Math.floor(land ? Math.min((W - 14) / 2, H / 0.75) : Math.min(W, ((H - 14) / 2) / 0.75)), ph = Math.floor(pw * 0.75);
      const sky = pick(SKIES), bag = shuffle(POOL), slots = shuffle([...Array(12).keys()]).slice(0, 9);
      const items = slots.map((s, i) => ({ s, e: bag[i], x: ((s % 4) + 0.5 + rand(-0.14, 0.14)) / 4, y: (Math.floor(s / 4) + 0.5 + rand(-0.1, 0.1)) / 3, z: rand(0.85, 1.1) }));
      shuffle(items.map((_, i) => i)).slice(0, D).forEach((i, k) => diffs.set(i, (['swap', 'gone', 'small'] as Kind[])[k % 3]));
      for (let k = 0; k < D; k++) el('span', '', stars, '⭐');
      panels = [0, 1].map(side => {
        const p = el('div', 'sd-p', root);
        p.style.width = pw + 'px'; p.style.height = ph + 'px'; p.style.background = `linear-gradient(${sky[0]}, ${sky[1]})`;
        items.forEach((it, i) => {
          const kind = side === 1 ? diffs.get(i) : undefined;
          const d = el('div', 'sd-i', p, kind === 'gone' ? '' : kind === 'swap' ? bag[20 + i] : it.e);
          const size = ph * 0.24 * it.z;
          d.style.left = it.x * 100 + '%'; d.style.top = it.y * 100 + '%'; d.style.width = d.style.height = size * 1.25 + 'px';
          d.style.fontSize = size * (kind === 'small' ? 0.5 : 1) + 'px';
          d.dataset.i = String(i);
        });
        p.addEventListener('pointerdown', e => {
          if (busy) return;
          const t = (e.target as HTMLElement).closest('.sd-i') as HTMLElement | null, i = t ? Number(t.dataset.i) : -1;
          if (i < 0 || !diffs.has(i) || found.has(i)) { sfx.tap(); return; }
          found.add(i); hintT = 0; sfx.sparkle(); buzz(15); burst(e.clientX, e.clientY, undefined, 8);
          panels.forEach(q => { const r = el('div', 'sd-ring', q); r.style.left = items[i].x * 100 + '%'; r.style.top = items[i].y * 100 + '%'; r.style.width = r.style.height = ph * 0.34 + 'px'; });
          stars.children[found.size - 1]?.classList.add('on');
          if (found.size === diffs.size) {
            busy = true; restarts = 0;
            setTimeout(() => { if (alive) api.reward(); }, 500);
            lvl++; setLvl('spot', lvl);
            setTimeout(() => { if (alive) build(); }, 3000);
          }
        });
        return p;
      });
    }
    // a gentle hint when nothing has been found for a while
    const timer = window.setInterval(() => {
      if (busy || ++hintT < 14) return;
      hintT = 6;
      const left = [...diffs.keys()].filter(i => !found.has(i)); if (!left.length) return;
      const i = pick(left);
      panels.forEach(p => { const d = p.querySelector(`[data-i="${i}"]`) as HTMLElement; d.classList.remove('hint'); void d.offsetWidth; d.classList.add('hint'); });
    }, 1000);
    again.addEventListener('click', () => {
      if (busy) return;
      if (++restarts >= 3 && lvl > 0) { lvl--; setLvl('spot', lvl); restarts = 0; }
      sfx.whoosh(); build();
    });
    const onResize = () => { if (!busy) build(); };
    window.addEventListener('resize', onResize);
    requestAnimationFrame(build);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('resize', onResize); };
  },
};
