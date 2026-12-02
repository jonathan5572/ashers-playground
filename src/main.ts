import './style.css';
import type { Game, GameApi } from './types';
import { el, celebrate, burst } from './util';
import { unlockAudio, sfx, isMuted, setMuted } from './audio';
import { earnSticker, showStickerEarned, stickerBook } from './stickers';
import { bubbles } from './games/bubbles';
import { colorSort } from './games/colors';
import { counting } from './games/counting';
import { shapes } from './games/shapes';
import { draw } from './games/draw';
import { music } from './games/music';
import { train } from './games/train';
import { plane } from './games/plane';
import { people } from './games/people';
import { memory } from './games/memory';
import { pattern } from './games/pattern';
import { letters } from './games/letters';
import { sizes } from './games/sizes';
import { sand } from './games/sand';
import { move } from './games/move';
import { machines } from './games/machines';
import { puzzles } from './games/puzzles';

const GAMES: Game[] = [train, people, move, sand, draw, machines, puzzles, bubbles, plane, colorSort, counting, shapes, music, memory, pattern, letters, sizes, stickerBook];

const app = document.getElementById('app')!;
el('div', '', document.body).id = 'fx';

let cleanup: (() => void) | null = null;
let roundsSinceSticker = 0;

const api: GameApi = {
  reward(x, y) {
    if (x !== undefined && y !== undefined) burst(x, y);
    celebrate();
    sfx.yay();
    roundsSinceSticker++;
    if (roundsSinceSticker >= 2) {
      roundsSinceSticker = 0;
      setTimeout(() => showStickerEarned(earnSticker()), 700);
    }
  },
};

function topBar(parent: HTMLElement, inGame: boolean) {
  const bar = el('div', 'topbar', parent);
  if (inGame) {
    const home = el('button', 'round-btn home-btn', bar, '<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>');
    home.setAttribute('aria-label', 'Home');
    home.addEventListener('click', () => { sfx.whoosh(); showHome(); });
  } else {
    el('div', 'spacer', bar);
  }
  const mute = el('button', 'round-btn mute-btn', bar);
  const paint = () => {
    mute.innerHTML = isMuted()
      ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m16 9 5 6m0-6-5 6" stroke-width="2.2" stroke="currentColor" fill="none" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round"/></svg>';
    mute.classList.toggle('off', isMuted());
  };
  paint();
  mute.setAttribute('aria-label', 'Sound');
  mute.addEventListener('click', () => { setMuted(!isMuted()); paint(); sfx.tap(); });
}

function clear() {
  cleanup?.();
  cleanup = null;
  app.innerHTML = '';
  app.className = '';
}

function showHome() {
  clear();
  app.className = 'home';
  topBar(app, false);
  const grid = el('div', 'home-grid', app);
  GAMES.forEach((g, i) => {
    const t = el('button', 'tile', grid);
    t.style.setProperty('--c', g.color);
    t.style.animationDelay = i * 40 + 'ms';
    el('span', 'tile-icon', t, g.icon);
    t.addEventListener('click', () => {
      sfx.plink(i);
      startGame(g);
    });
  });
}

function startGame(g: Game) {
  clear();
  app.className = 'game game-' + g.id;
  const stage = el('div', 'stage', app);
  topBar(app, true);
  cleanup = g.start(stage, api);
}

// First touch anywhere wakes up audio (needed on iPhone)
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('touchend', unlockAudio, { capture: true });

// Stop pinch zoom, double tap zoom, long press menus
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
// No page scrolling or rubber-banding anywhere, except the few strips that are meant to scroll
document.addEventListener('touchmove', e => {
  if (!(e.target instanceof Element && e.target.closest('.sb-tray, .pb-opts, .pb-friends, .dr-bottom, .mv-friends, .mv-strip, .mz-plan'))) e.preventDefault();
}, { passive: false });

// Android back gesture goes home instead of closing the app
history.pushState({ ap: 1 }, '');
window.addEventListener('popstate', () => {
  history.pushState({ ap: 1 }, '');
  showHome();
});

showHome();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
