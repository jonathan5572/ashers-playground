import type { Game } from './types';
import { el, rand, makeDraggable } from './util';
import { sfx, tone, PENTA } from './audio';

export const ALL_STICKERS = [
  '🦊', '🐢', '🦒', '🐘', '🦁', '🐳', '🐙', '🦋', '🐞', '🦉', '🐧', '🦕', '🦖', '🐝', '🦜', '🐸',
  '🚂', '✈️', '🚀', '🚁', '⛵', '🚒', '🚜', '🚌', '🌈', '⭐', '🌙', '☀️', '🌻', '🍓', '🍉', '🧁',
  '🎈', '🪁', '🎨', '🥁', '🐬', '🦔', '🐿️', '🦦',
];

const KEY = 'ap-stickers';
const PLACED_KEY = 'ap-sticker-scene';

export function getStickers(): string[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

/** Adds a new sticker (one he doesn't have yet when possible). Returns it. */
export function earnSticker(): string {
  const have = getStickers();
  const missing = ALL_STICKERS.filter(s => !have.includes(s));
  const s = missing.length ? missing[Math.floor(Math.random() * missing.length)] : ALL_STICKERS[Math.floor(Math.random() * ALL_STICKERS.length)];
  if (!have.includes(s)) have.push(s);
  try { localStorage.setItem(KEY, JSON.stringify(have)); } catch { /* ignore */ }
  return s;
}

/** Show the new sticker flying into the corner. */
export function showStickerEarned(s: string) {
  const layer = document.getElementById('fx')!;
  const d = el('div', 'sticker-earned', layer, s);
  sfx.sparkle();
  d.animate(
    [
      { transform: 'translate(-50%,-50%) scale(0) rotate(-30deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.3) rotate(8deg)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 0, left: '92%', top: '8%' },
    ],
    { duration: 2200, easing: 'ease-in-out' },
  ).onfinish = () => d.remove();
}

type Placed = { s: string; x: number; y: number; r: number };

/** Sticker book: drag stickers from the tray onto the page. */
export const stickerBook: Game = {
  id: 'stickers',
  icon: '📒',
  color: '#f7d046',
  start(stage) {
    stage.classList.add('stickerbook');
    const page = el('div', 'sb-page', stage);
    const tray = el('div', 'sb-tray', stage);
    let placed: Placed[] = [];
    try { placed = JSON.parse(localStorage.getItem(PLACED_KEY) || '[]'); } catch { placed = []; }
    const save = () => { try { localStorage.setItem(PLACED_KEY, JSON.stringify(placed)); } catch { /* */ } };

    const have = getStickers();
    if (!have.length) {
      el('div', 'sb-empty', page, '⭐');
    }

    function renderPlaced(p: Placed) {
      const n = el('div', 'sb-placed', page, p.s);
      n.style.left = p.x * 100 + '%';
      n.style.top = p.y * 100 + '%';
      n.style.setProperty('--r', p.r + 'deg');
      n.addEventListener('pointerdown', () => {
        tone(PENTA[Math.floor(Math.random() * PENTA.length)], 0.3);
        n.animate([{ transform: 'translate(-50%,-50%) rotate(var(--r)) scale(1)' }, { transform: 'translate(-50%,-50%) rotate(var(--r)) scale(1.35)' }, { transform: 'translate(-50%,-50%) rotate(var(--r)) scale(1)' }], { duration: 350 });
      });
    }
    placed.forEach(renderPlaced);

    // tray, with the locked ones shown as soft shadows so he sees there is more to find
    const { ALL } = { ALL: ALL_STICKERS };
    ALL.forEach(s => {
      const owned = have.includes(s);
      const slot = el('div', 'sb-slot' + (owned ? '' : ' locked'), tray);
      if (!owned) { slot.textContent = s; return; }
      const item = el('div', 'sb-item', slot, s);
      makeDraggable(item, {
        onStart: () => sfx.tap(),
        onDrop: (x, y) => {
          const r = page.getBoundingClientRect();
          if (x > r.left && x < r.right && y > r.top && y < r.bottom) {
            const p = { s, x: (x - r.left) / r.width, y: (y - r.top) / r.height, r: rand(-15, 15) };
            placed.push(p);
            if (placed.length > 80) { placed.shift(); page.querySelector('.sb-placed')?.remove(); }
            save();
            renderPlaced(p);
            sfx.boing();
            item.style.transform = '';
            return true;
          }
          return false;
        },
      });
    });
    return () => {};
  },
};
