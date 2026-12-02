import type { Game } from '../types';
import { el, COLORS, burst } from '../util';
import { tone, PENTA, speak } from '../audio';

const WORDS: [string, string, string][] = [
  ['A', 'apple', '🍎'], ['B', 'ball', '⚽'], ['C', 'cat', '🐱'], ['D', 'dog', '🐶'], ['E', 'egg', '🥚'], ['F', 'fish', '🐟'],
  ['G', 'giraffe', '🦒'], ['H', 'hat', '🎩'], ['I', 'igloo', '🛖'], ['J', 'jellyfish', '🪼'], ['K', 'kite', '🪁'], ['L', 'lion', '🦁'],
  ['M', 'moon', '🌙'], ['N', 'nest', '🪺'], ['O', 'octopus', '🐙'], ['P', 'pig', '🐷'], ['Q', 'queen', '👸'], ['R', 'rainbow', '🌈'],
  ['S', 'sun', '☀️'], ['T', 'train', '🚂'], ['U', 'umbrella', '☂️'], ['V', 'violin', '🎻'], ['W', 'whale', '🐳'], ['X', 'fox', '🦊'],
  ['Y', 'yo-yo', '🪀'], ['Z', 'zebra', '🦓'],
];

const css = `
.lt { position:absolute; inset:0; background:#fdf1e0; display:grid; grid-template-columns: 1fr 1fr; }
.lt-big { display:flex; flex-direction:column; align-items:center; justify-content:center; padding-top: calc(var(--safe-t) + 70px); }
.lt-letter { font-size:min(34vmin, 260px); font-weight:900; line-height:1; color:var(--c); text-shadow: 0 8px 0 #0001; }
.lt-letter small { font-size:60%; margin-left:.1em; }
.lt-pic { font-size:min(20vmin, 150px); line-height:1.1; }
.lt-grid { display:grid; grid-template-columns: repeat(6, 1fr); gap:10px; align-content:center; padding: calc(var(--safe-t) + 80px) calc(var(--safe-r) + 16px) calc(var(--safe-b) + 16px) 0; }
.lt-k { aspect-ratio:1; border-radius:30%; background:var(--c); color:#fff; font-weight:900; font-size:clamp(22px,4.6vmin,44px); display:grid; place-items:center; box-shadow: inset 0 -6px 0 #0002, 0 4px 0 #0001; }
.lt-k:active { transform: scale(.9); }
.lt-k.seen { outline: 4px solid #fff; }
@media (orientation: portrait) {
  .lt { grid-template-columns: 1fr; grid-template-rows: 44% 1fr; }
  .lt-grid { padding: 0 16px calc(var(--safe-b) + 16px); }
}
`;

export const letters: Game = {
  id: 'letters',
  icon: '🔤',
  color: '#f4b860',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'lt', stage);
    const big = el('div', 'lt-big', root);
    const grid = el('div', 'lt-grid', root);
    const seen = new Set<string>();
    function show(i: number) {
      const [L, word, pic] = WORDS[i];
      const c = COLORS[i % COLORS.length].hex;
      big.style.setProperty('--c', c);
      big.innerHTML = `<div class="lt-letter">${L}<small>${L.toLowerCase()}</small></div><div class="lt-pic">${pic}</div>`;
      big.querySelector('.lt-letter')!.animate([{ transform: 'scale(.3) rotate(-15deg)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' });
      big.querySelector('.lt-pic')!.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 200, fill: 'backwards' });
      tone(PENTA[i % PENTA.length], 0.35, 'triangle', 0.2);
      speak(L === 'X' ? `X. Fox ends with X!` : `${L}. ${L} is for ${word}!`, 150);
      if (!seen.has(L)) {
        seen.add(L);
        if (seen.size % 6 === 0) api.reward();
      }
    }
    WORDS.forEach(([L], i) => {
      const k = el('button', 'lt-k', grid, L);
      k.style.setProperty('--c', COLORS[i % COLORS.length].hex);
      k.addEventListener('click', () => {
        k.classList.add('seen');
        const r = k.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, [COLORS[i % COLORS.length].hex], 6);
        show(i);
      });
    });
    big.addEventListener('click', () => { const cur = big.querySelector('.lt-letter')?.textContent?.[0]; const i = WORDS.findIndex(w => w[0] === cur); if (i >= 0) show(i); });
    show(0);
    return () => {};
  },
};
