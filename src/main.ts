import './style.css';
import type { Game, GameApi } from './types';
import { el, celebrate, burst, buzz } from './util';
import { unlockAudio, sfx, isMuted, setMuted } from './audio';
import { bubbles } from './games/bubbles';
import { colorSort } from './games/colors';
import { shapes } from './games/shapes';
import { draw } from './games/draw';
import { coloring } from './games/coloring';
import { racing } from './games/racing';
import { garage } from './games/garage';
import { tractor } from './games/tractor';
import { marbles } from './games/marbles';
import { fishing } from './games/fishing';
import { dollhouse } from './games/dollhouse';
import { garden } from './games/garden';
import { logic } from './games/logic';
import { fling } from './games/fling';
import { music } from './games/music';
import { plane } from './games/plane';
import { people } from './games/people';
import { memory } from './games/memory';
import { pattern } from './games/pattern';
import { sizes } from './games/sizes';
import { sand } from './games/sand';
import { tracks } from './games/tracks';
import { parking } from './games/parking';
import { kitchen } from './games/kitchen';
import { hide } from './games/hide';
import { tower } from './games/tower';
import { rocket } from './games/rocket';
import { machines } from './games/machines';
import { jigsaw } from './games/jigsaw';
import { pipes } from './games/pipes';
import { rings } from './games/rings';
import { songs } from './games/songs';
import { spiro } from './games/spiro';
import { lights } from './games/lights';
import { balloons } from './games/balloons';
import { untangle } from './games/untangle';
import { flood } from './games/flood';
import { scales } from './games/scales';
import { wipe } from './games/wipe';
import { spot } from './games/spot';
import { bowling } from './games/bowling';
import { submarine } from './games/submarine';

const GAMES: Game[] = [bowling, submarine, balloons, spot, scales, untangle, flood, wipe, jigsaw, pipes, rings, songs, spiro, lights, fling, racing, garage, tractor, marbles, fishing, dollhouse, garden, people, coloring, tracks, parking, rocket, tower, kitchen, hide, sand, draw, machines, bubbles, plane, colorSort, shapes, logic, music, memory, pattern, sizes];

// short names shown under each home tile
const LABELS: Record<string, string> = {
  racing: 'Racing', garage: 'Garage', tractor: 'Tractor', marbles: 'Marbles', fishing: 'Fishing', dollhouse: 'Doll house', garden: 'Garden', logic: 'Puzzles', fling: 'Puff fling', people: 'Friends', coloring: 'Coloring', tracks: 'Trains', parking: 'Red car', construction: 'Digger', rocket: 'Rocket',
  tower: 'Tower', rescue: 'Rescue', kitchen: 'Kitchen', hide: 'Hide & seek', sand: 'Sand', draw: 'Painting', machines: 'Gears',
  puzzles: 'Puzzles', bubbles: 'Bubbles', plane: 'Plane', colors: 'Colors', shapes: 'Shapes', music: 'Music', memory: 'Memory',
  pattern: 'Patterns', sizes: 'Big & small',
  balloons: 'Balloons', untangle: 'Untangle', flood: 'Paint flood', scales: 'Scales', wipe: 'Wipe', spot: 'Spot it', bowling: 'Bowling', submarine: 'Submarine',
  jigsaw: 'Jigsaw', pipes: 'Pipes', rings: 'Rings', songs: 'Song maker', spiro: 'Spin art', lights: 'Lights',
};

const app = document.getElementById('app')!;
el('div', '', document.body).id = 'fx';

let cleanup: (() => void) | null = null;
let fitHome: (() => void) | null = null;
window.addEventListener('resize', () => { if (app.className === 'home') fitHome?.(); });

const api: GameApi = {
  reward(x, y) {
    if (x !== undefined && y !== undefined) burst(x, y);
    celebrate();
    sfx.yay();
    buzz([30, 60, 30]);
  },
  open(id) {
    const g = GAMES.find(x => x.id === id);
    if (g) startGame(g);
  },
};

function topBar(parent: HTMLElement, inGame: boolean) {
  const bar = el('div', 'topbar', parent);
  if (inGame) {
    const home = el('button', 'round-btn home-btn', bar, '<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>');
    home.setAttribute('aria-label', 'Home');
    home.addEventListener('click', () => { sfx.whoosh(); showHome(); });
  } else {
    const adults = el('button', 'adults-btn', bar, '<svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="3"/><circle cx="16" cy="7" r="3"/><path d="M2 20c0-4 3-7 6-7s6 3 6 7zM12 20c0-3 2-6 4-6 3 0 6 3 6 6z"/></svg><span>Adults</span>');
    adults.addEventListener('click', showGuide);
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

function showGuide() {
  sfx.tap();
  const ov = el('div', 'guide', document.body);
  const box = el('div', 'guide-box', ov);
  const close = el('button', 'guide-close', box, '✕');
  close.setAttribute('aria-label', 'Close');
  el('h1', '', box, "Asher's Playground: guide for grown-ups");
  el('p', 'guide-intro', box, 'Everything works offline once installed. No ads, no links, no internet use, no microphone. Nothing can be lost or failed: wrong moves just bounce back. Progress and saved friends stay on this device.');
  const tips = el('ul', 'guide-tips', box);
  [
    'The house button (top left in a game) goes back to this home screen. The speaker button (top right) mutes all sounds and voices.',
    'To stop him leaving the app on Android: Settings, Security, turn on App pinning (or Screen pinning), then pin this app from the recent apps view. On iPhone or iPad: Settings, Accessibility, Guided Access.',
    'The Android back gesture returns to this home screen instead of closing the app.',
    'Games that get harder remember his level on this device, and ease off if he struggles.',
  ].forEach(t => el('li', '', tips, t));
  GAMES.forEach(g => {
    const row = el('div', 'guide-row', box);
    const ic = el('div', 'guide-ic', row, g.icon);
    ic.style.background = g.color;
    const txt = el('div', '', row);
    el('h2', '', txt, g.name);
    el('p', '', txt, g.guide);
  });
  const shut = () => ov.remove();
  close.addEventListener('click', shut);
  ov.addEventListener('click', e => { if (e.target === ov) shut(); });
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
  // a bouncy title, each letter its own color
  const title = el('h1', 'home-title', app);
  const cols = ['#ef6461', '#f6a04d', '#e0b52b', '#6cc070', '#55a6e8', '#a17be0', '#f28cc0'];
  let ci = 0;
  "Asher's Playground".split('').forEach((ch, i) => {
    const sp = el('span', ch === ' ' ? 'sp' : '', title, ch === ' ' ? '&nbsp;' : ch);
    if (ch !== ' ' && ch !== "'") { sp.style.color = cols[ci++ % cols.length]; }
    sp.style.animationDelay = (i * 0.08) + 's';
  });
  const grid = el('div', 'home-grid', app);
  // pick the number of columns that gives the biggest tiles while every game still fits on one screen
  fitHome = () => {
    const W = app.clientWidth - 32, narrow = app.clientWidth < 620;
    title.style.marginTop = narrow ? 'calc(var(--safe-t) + 84px)' : '';
    const H = app.clientHeight - title.offsetHeight - (narrow ? 146 : 76), n = GAMES.length;
    let best = 4, size = 0;
    for (let c = 3; c <= 12; c++) {
      const rows = Math.ceil(n / c), gap = Math.min(W / c, H / rows) * 0.16;
      const t = Math.min((W - gap * (c - 1)) / c, (H - gap * (rows - 1)) / rows);
      if (t > size) { size = t; best = c; }
    }
    size = Math.min(size, 170);
    const gap = size * 0.16;
    grid.style.gridTemplateColumns = `repeat(${best}, ${size}px)`;
    grid.style.gap = gap + 'px';
    grid.style.width = 'auto'; grid.style.padding = '18px 0 0';
    grid.style.setProperty('--t', size + 'px');
  };
  fitHome();
  GAMES.forEach((g, i) => {
    const t = el('button', 'tile', grid);
    t.style.setProperty('--c', g.color);
    t.style.animationDelay = i * 25 + 'ms';
    el('span', 'tile-icon', t, g.icon);
    el('span', 'tile-name', t, LABELS[g.id] || g.name);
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
  if (!(e.target instanceof Element && e.target.closest('.guide-box, .sb-tray, .pb-opts, .pb-friends, .dr-bottom, .gr-side, .gd-bar'))) e.preventDefault();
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
