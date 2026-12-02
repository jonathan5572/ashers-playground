import type { Game, GameApi } from '../types';
import { el, shuffle, pick, randi, burst, makeDraggable, COLORS, wait } from '../util';
import { sfx, tone, PENTA } from '../audio';

// Four thinking puzzles. Each remembers how hard it should be and gets
// harder after a win, a little easier after a struggle.
function getLevel(id: string) { try { return Number(localStorage.getItem('ap-lvl-' + id) || 0); } catch { return 0; } }
function setLevel(id: string, v: number) { try { localStorage.setItem('ap-lvl-' + id, String(Math.max(0, Math.min(12, v)))); } catch { /* */ } }

const css = `
.pz-tabs { position:absolute; z-index:5; top:calc(var(--safe-t) + 10px); left:50%; transform:translateX(-50%); display:flex; gap:10px; }
.pz-tab { width:64px; height:64px; border-radius:20px; background:#ffffffaa; display:grid; place-items:center; font-size:34px; }
.pz-tab.sel { background:#fff; box-shadow: var(--shadow); }
.pz-scene { position:absolute; inset:0; overflow:hidden; }
.pz-wrap { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:space-evenly; padding: calc(var(--safe-t) + 84px) 12px calc(var(--safe-b) + 14px); }
.pz-choices { display:flex; gap:clamp(12px,3vmin,28px); flex-wrap:wrap; justify-content:center; }
.pz-c { width:clamp(72px,13vmin,120px); aspect-ratio:1; border-radius:26px; background:#fff; box-shadow: var(--shadow); display:grid; place-items:center; font-size:clamp(40px,8vmin,76px); }
.pz-c svg { width:72%; height:72%; }
.pz-c:active { transform: scale(.92); }
@media (max-width: 600px) { .pz-tabs { top: calc(var(--safe-t) + 80px); } .pz-tab { width:54px; height:54px; font-size:28px; } .pz-wrap { padding-top: calc(var(--safe-t) + 146px); } }
/* memory train */
.mt-track { position:relative; width:100%; display:flex; justify-content:center; }
.mt-train { display:flex; align-items:flex-end; gap:8px; }
.mt-wagon { position:relative; width:var(--wg); height:calc(var(--wg) * .8); border-radius:14px 14px 8px 8px; display:grid; place-items:center; font-size:calc(var(--wg) * .55); box-shadow: inset 0 -8px 0 #0002; }
.mt-wagon::after { content:''; position:absolute; bottom:-14px; left:14%; width:22%; aspect-ratio:1; border-radius:50%; background:#4a3f35; box-shadow: calc(var(--wg) * .42) 0 0 #4a3f35; }
.mt-cover { position:absolute; inset:-4px; border-radius:16px 16px 8px 8px; background: repeating-linear-gradient(45deg,#c9a46d 0 10px,#b8915a 10px 20px); transform-origin: top; transition: transform .45s cubic-bezier(.3,1.4,.5,1); }
.mt-cover.up { transform: scaleY(0); }
.mt-wagon.ask .mt-cover { background: #f7d046; }
.mt-wagon.ask .mt-cover::after { content:'?'; position:absolute; inset:0; display:grid; place-items:center; font-weight:900; color:#fff; font-size:calc(var(--wg) * .5); }
.mt-engine { width:calc(var(--wg) * 1.1); height:calc(var(--wg) * 1.0); }
.mt-rail { position:absolute; left:0; right:0; bottom:-20px; height:6px; background:#8a7a6a; border-radius:3px; }
/* tangram */
.tg-board { position:relative; background:#fff8; border-radius:24px; }
.tg-board svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
.tg-tray { display:flex; gap:clamp(10px,2.5vmin,24px); flex-wrap:wrap; justify-content:center; align-items:center; }
.tg-piece { touch-action:none; }
.tg-piece svg { display:block; overflow:visible; }
/* sudoku */
.sk-grid { display:grid; gap:8px; }
.sk-cell { background:#fff; border-radius:18px; display:grid; place-items:center; box-shadow: 0 4px 0 #0001; }
.sk-cell svg { width:72%; height:72%; }
.sk-cell.empty { background:#fffaf0; border:4px dashed #d9c9a8; }
.sk-cell.sel { border-color:#f6a04d; background:#fff3dd; animation: sk-pulse 1.1s ease-in-out infinite; }
@keyframes sk-pulse { 50% { transform: scale(1.05); } }
/* maze */
.mz-board { position:relative; background:#fffaf0; border-radius:18px; box-shadow: var(--shadow); }
.mz-board svg { position:absolute; inset:0; width:100%; height:100%; }
.mz-who { position:absolute; display:grid; place-items:center; transition: left .25s ease, top .25s ease; }
.mz-pad { display:grid; grid-template-columns: repeat(3, auto); gap:8px; }
.mz-pad button { width:clamp(64px,11vmin,96px); aspect-ratio:1; border-radius:22px; background:#55a6e8; box-shadow: inset 0 -6px 0 #0002, 0 4px 0 #0002; display:grid; place-items:center; }
.mz-pad button svg { width:60%; height:60%; }
.mz-pad .go { background:#6cc070; }
.mz-plan { display:flex; gap:6px; min-height:52px; align-items:center; background:#ffffffaa; border-radius:16px; padding:4px 10px; max-width:100%; overflow-x:auto; }
.mz-plan i { width:40px; height:40px; border-radius:10px; background:#55a6e8; display:grid; place-items:center; }
.mz-plan i svg { width:70%; height:70%; }
.mz-plan i.now { background:#f7d046; }
.mz-row { display:flex; gap:16px; align-items:center; flex-wrap:wrap; justify-content:center; }
`;

const SHAPE_SVG: Record<string, (c: string) => string> = {
  circle: c => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="${c}"/></svg>`,
  square: c => `<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="12" fill="${c}"/></svg>`,
  triangle: c => `<svg viewBox="0 0 100 100"><path d="M50 8 94 88H6Z" fill="${c}" stroke="${c}" stroke-width="6" stroke-linejoin="round"/></svg>`,
  star: c => `<svg viewBox="0 0 100 100"><path d="M50 5 61 37 95 37 68 58 78 92 50 72 22 92 32 58 5 37 39 37Z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/></svg>`,
};
const ARROW = (rot: number) => `<svg viewBox="0 0 40 40"><path d="M8 20h22M21 11l9 9-9 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${rot} 20 20)"/></svg>`;

export const puzzles: Game = {
  id: 'puzzles',
  name: 'Puzzles',
  guide: 'Four puzzles, chosen with the buttons at the top. Memory train: watch the animals, they get covered, then pick who was in the ? wagon. Tangram: drag the colored shapes onto the picture. Shape sudoku: tap an empty square, then pick a shape so no row or column has the same shape twice. Mouse maze: use the arrows to bring the mouse to the cheese; later levels make you plan all the arrows first, then press go. Each puzzle gets harder after wins and easier after struggles. Teaches: memory, logic, shapes, planning.',
  icon: '🧩',
  color: '#ef8a6a',
  start(stage, api) {
    el('style', '', stage, css);
    stage.style.background = '#f1ece4';
    const tabs = el('div', 'pz-tabs', stage);
    const holder = el('div', 'pz-scene', stage);
    let stop: (() => void) | null = null;
    const list: [string, (h: HTMLElement, a: GameApi) => () => void][] = [['🚂', memoryTrain], ['🏠', tangram], ['🔷', sudoku], ['🐭', maze]];
    const open = (i: number) => {
      stop?.(); holder.innerHTML = '';
      tabs.querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
      tabs.children[i].classList.add('sel');
      stop = list[i][1](holder, api);
    };
    list.forEach(([ic], i) => el('button', 'pz-tab', tabs, ic).addEventListener('click', () => { sfx.tap(); open(i); }));
    open(0);
    return () => stop?.();
  },
};

// ---------------------------------------------------------------- memory train
const RIDERS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐸', '🐷', '🐮', '🐵', '🐔', '🦁', '🐯', '🐨'];
function memoryTrain(holder: HTMLElement, api: GameApi) {
  const wrap = el('div', 'pz-wrap', holder);
  let alive = true;
  async function round() {
    if (!alive) return;
    wrap.innerHTML = '';
    let level = getLevel('train');
    const n = Math.min(6, 2 + Math.floor(level / 2));
    const riders = shuffle(RIDERS).slice(0, n);
    const track = el('div', 'mt-track', wrap);
    const wg = Math.min(130, (holder.clientWidth - 60) / (n + 1.3) - 10);
    track.style.setProperty('--wg', wg + 'px');
    const train = el('div', 'mt-train', track);
    el('div', 'mt-rail', track);
    const wagons = riders.map((r, i) => {
      const w = el('div', 'mt-wagon', train, `${r}<div class="mt-cover up"></div>`);
      w.style.background = COLORS[i % COLORS.length].hex;
      return w;
    });
    el('div', 'mt-engine', train, `<svg viewBox="0 0 110 100"><rect x="4" y="30" width="62" height="56" rx="10" fill="#ef6461"/><rect x="50" y="10" width="50" height="76" rx="10" fill="#d94f4c"/><rect x="60" y="20" width="30" height="24" rx="6" fill="#cfeefc"/><rect x="14" y="10" width="16" height="24" rx="4" fill="#4a3f35"/><circle cx="24" cy="92" r="9" fill="#4a3f35"/><circle cx="78" cy="92" r="9" fill="#4a3f35"/></svg>`);
    const choices = el('div', 'pz-choices', wrap);
    train.animate([{ transform: `translateX(-${holder.clientWidth}px)` }, { transform: 'translateX(0)' }], { duration: 1400, easing: 'cubic-bezier(.2,.8,.3,1)' });
    riders.forEach((_, i) => setTimeout(() => tone(PENTA[i + 2], 0.25, 'triangle', 0.2), 1400 + i * 300));
    // look time grows with the number of wagons
    await wait(1600 + n * 900);
    if (!alive) return;
    sfx.whoosh();
    wagons.forEach(w => w.querySelector('.mt-cover')!.classList.remove('up'));
    await wait(700);
    if (!alive) return;
    const ask = randi(0, n - 1);
    wagons[ask].classList.add('ask');
    const answer = riders[ask];
    const others = shuffle(RIDERS.filter(r => r !== answer)).slice(0, Math.min(3, 1 + Math.ceil(level / 2)));
    // some of the wrong choices are other riders, which makes it a real memory test
    const opts = shuffle([answer, ...others]);
    let misses = 0;
    opts.forEach(o => {
      const b = el('button', 'pz-c', choices, o);
      b.addEventListener('click', () => {
        if (o === answer) {
          wagons.forEach(w => w.querySelector('.mt-cover')!.classList.add('up'));
          wagons[ask].classList.remove('ask');
          const r = wagons[ask].getBoundingClientRect();
          api.reward(r.left + r.width / 2, r.top + r.height / 2);
          if (misses === 0) setLevel('train', level + 1);
          choices.style.pointerEvents = 'none';
          setTimeout(round, 2600);
        } else {
          misses++; sfx.nope();
          b.style.opacity = '.3'; b.style.pointerEvents = 'none';
          if (misses === 2) { setLevel('train', level - 1); level = Math.max(0, level - 1); }
        }
      });
    });
  }
  round();
  return () => { alive = false; };
}

// ---------------------------------------------------------------- tangram
type PieceT = 'rect' | 'roof' | 'triL' | 'triR' | 'circ' | 'semi';
type Piece = { t: PieceT; x: number; y: number; w: number; h: number };
const FIGURES: Piece[][] = [
  // house
  [{ t: 'rect', x: 1, y: 2, w: 2, h: 1.6 }, { t: 'roof', x: 0.6, y: 0.8, w: 2.8, h: 1.2 }],
  // tree
  [{ t: 'roof', x: 0.8, y: 0.4, w: 2.4, h: 2 }, { t: 'rect', x: 1.7, y: 2.4, w: 0.6, h: 1.2 }],
  // cat face
  [{ t: 'circ', x: 0.9, y: 1.2, w: 2.2, h: 2.2 }, { t: 'roof', x: 0.9, y: 0.5, w: 0.9, h: 1 }, { t: 'roof', x: 2.2, y: 0.5, w: 0.9, h: 1 }],
  // boat
  [{ t: 'semi', x: 0.4, y: 2.6, w: 3.2, h: 1 }, { t: 'triL', x: 2.05, y: 0.4, w: 1.3, h: 2.1 }, { t: 'triR', x: 0.75, y: 1, w: 1.2, h: 1.5 }],
  // rocket
  [{ t: 'rect', x: 1.5, y: 1.2, w: 1, h: 2 }, { t: 'roof', x: 1.5, y: 0.2, w: 1, h: 1 }, { t: 'triR', x: 0.7, y: 2.4, w: 0.8, h: 1 }, { t: 'triL', x: 2.5, y: 2.4, w: 0.8, h: 1 }],
  // car
  [{ t: 'rect', x: 0.4, y: 1.8, w: 3.2, h: 1 }, { t: 'rect', x: 1.1, y: 1, w: 1.8, h: 0.8 }, { t: 'circ', x: 0.8, y: 2.5, w: 0.9, h: 0.9 }, { t: 'circ', x: 2.3, y: 2.5, w: 0.9, h: 0.9 }],
  // snowman
  [{ t: 'circ', x: 0.9, y: 1.9, w: 2.2, h: 2 }, { t: 'circ', x: 1.3, y: 0.8, w: 1.4, h: 1.3 }, { t: 'rect', x: 1.35, y: 0.25, w: 1.3, h: 0.6 }],
  // fish
  [{ t: 'circ', x: 0.4, y: 1.2, w: 2.4, h: 1.6 }, { t: 'triL', x: 2.6, y: 1.2, w: 1, h: 0.8 }, { t: 'triL', x: 2.6, y: 2, w: 1, h: 0.8 }, { t: 'roof', x: 1.1, y: 0.7, w: 1, h: 0.6 }],
];
function pieceShape(p: Piece, S: number, fill: string, extra = '') {
  const x = p.x * S, y = p.y * S, w = p.w * S, h = p.h * S;
  switch (p.t) {
    case 'rect': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${S * 0.08}" fill="${fill}" ${extra}/>`;
    case 'roof': return `<path d="M${x} ${y + h}L${x + w / 2} ${y}L${x + w} ${y + h}Z" fill="${fill}" ${extra}/>`;
    case 'triL': return `<path d="M${x} ${y}L${x} ${y + h}L${x + w} ${y + h}Z" fill="${fill}" ${extra}/>`;
    case 'triR': return `<path d="M${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z" fill="${fill}" ${extra}/>`;
    case 'circ': return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" ${extra}/>`;
    case 'semi': return `<path d="M${x} ${y}H${x + w}A${w / 2} ${h} 0 0 1 ${x} ${y}Z" fill="${fill}" ${extra}/>`;
  }
}
function tangram(holder: HTMLElement, api: GameApi) {
  const wrap = el('div', 'pz-wrap', holder);
  let alive = true;
  function round() {
    if (!alive) return;
    wrap.innerHTML = '';
    const level = getLevel('tangram');
    const pool = FIGURES.filter(f => f.length <= 2 + Math.floor(level / 2));
    const fig = pick(pool.length ? pool : FIGURES);
    const landscape = holder.clientWidth > holder.clientHeight;
    const S = Math.min(landscape ? holder.clientHeight * 0.13 : holder.clientWidth * 0.17, 110);
    const board = el('div', 'tg-board', wrap);
    board.style.width = board.style.height = S * 4 + 'px';
    // higher levels show only the outside shape, not where each piece goes
    const outlines = level < 4;
    const silhouette = fig.map(p => pieceShape(p, S, '#cbbfae')).join('');
    const lines = outlines ? fig.map(p => pieceShape(p, S, 'none', `stroke="#a8998a" stroke-width="3" stroke-dasharray="7 6"`)).join('') : '';
    board.innerHTML = `<svg viewBox="0 0 ${S * 4} ${S * 4}">${silhouette}${lines}<g class="placed"></g></svg>`;
    const placedG = board.querySelector('.placed')!;
    const tray = el('div', 'tg-tray', wrap);
    const filled = new Array(fig.length).fill(false);
    let misses = 0;
    shuffle(fig.map((p, i) => ({ p, i }))).forEach(({ p }, k) => {
      const color = COLORS[(k * 2) % COLORS.length].hex;
      const node = el('div', 'tg-piece', tray, `<svg width="${p.w * S}" height="${p.h * S}" viewBox="${p.x * S} ${p.y * S} ${p.w * S} ${p.h * S}">${pieceShape(p, S, color)}</svg>`);
      makeDraggable(node, {
        onStart: () => sfx.tap(),
        onDrop: () => {
          const r = node.getBoundingClientRect(), b = board.getBoundingClientRect();
          // where the piece's top-left landed, in board units
          const ux = (r.left - b.left) / S, uy = (r.top - b.top) / S;
          // any empty slot of the same kind and size close enough counts
          const slot = fig.findIndex((q, j) => !filled[j] && q.t === p.t && Math.abs(q.w - p.w) < 0.01 && Math.abs(q.h - p.h) < 0.01 && Math.hypot(q.x - ux, q.y - uy) < 0.9);
          if (slot < 0) { if (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) { misses++; sfx.nope(); } return false; }
          filled[slot] = true;
          placedG.insertAdjacentHTML('beforeend', pieceShape(fig[slot], S, color));
          node.style.visibility = 'hidden'; node.style.transform = '';
          tone(PENTA[3 + slot], 0.3, 'triangle', 0.25);
          if (filled.every(Boolean)) {
            const bb = board.getBoundingClientRect();
            api.reward(bb.left + bb.width / 2, bb.top + bb.height / 2);
            setLevel('tangram', misses > 3 ? level : level + 1);
            setTimeout(round, 2400);
          }
          return true;
        },
      });
    });
  }
  requestAnimationFrame(round);
  return () => { alive = false; };
}

// ---------------------------------------------------------------- shape sudoku
function sudoku(holder: HTMLElement, api: GameApi) {
  const wrap = el('div', 'pz-wrap', holder);
  let alive = true;
  const SHAPES = ['circle', 'square', 'triangle', 'star'];
  const COLS4 = [COLORS[0].hex, COLORS[4].hex, COLORS[3].hex, COLORS[2].hex];
  function round() {
    if (!alive) return;
    wrap.innerHTML = '';
    const level = getLevel('sudoku');
    const N = level < 4 ? 3 : 4;
    const blanks = N === 3 ? Math.min(6, 2 + level) : Math.min(10, 4 + (level - 4) * 2);
    // a random Latin square: every row and column has each shape once
    const base = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => (r + c) % N));
    const rows = shuffle([...Array(N).keys()]), cols = shuffle([...Array(N).keys()]), sym = shuffle([...Array(N).keys()]);
    const sol = rows.map(r => cols.map(c => sym[base[r][c]]));
    const hide = new Set(shuffle([...Array(N * N).keys()]).slice(0, blanks));
    const size = Math.min(holder.clientWidth * 0.8, holder.clientHeight * 0.5) / N - 8;
    const grid = el('div', 'sk-grid', wrap);
    grid.style.gridTemplateColumns = `repeat(${N}, ${size}px)`;
    grid.style.gridAutoRows = size + 'px';
    const cells: HTMLElement[] = [];
    let sel = -1, misses = 0, left = hide.size;
    for (let i = 0; i < N * N; i++) {
      const v = sol[Math.floor(i / N)][i % N];
      const c = el('button', 'sk-cell' + (hide.has(i) ? ' empty' : ''), grid, hide.has(i) ? '' : SHAPE_SVG[SHAPES[v]](COLS4[v]));
      cells.push(c);
      if (hide.has(i)) c.addEventListener('click', () => select(i));
    }
    const choose = (i: number) => { sel = i; cells.forEach((c, k) => c.classList.toggle('sel', k === i)); };
    const select = (i: number) => { if (hide.has(i)) { choose(i); sfx.tap(); } };
    const firstEmpty = () => [...hide][0] ?? -1;
    choose(firstEmpty());
    const choices = el('div', 'pz-choices', wrap);
    for (let v = 0; v < N; v++) {
      const b = el('button', 'pz-c', choices, SHAPE_SVG[SHAPES[v]](COLS4[v]));
      b.addEventListener('click', () => {
        if (sel < 0) return;
        const want = sol[Math.floor(sel / N)][sel % N];
        if (v !== want) {
          misses++; sfx.nope();
          // show which row and column already have that shape
          cells.forEach((c, k) => {
            const r = Math.floor(k / N), cc = k % N;
            if ((r === Math.floor(sel / N) || cc === sel % N) && !hide.has(k) && sol[r][cc] === v) c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 400 });
          });
          return;
        }
        const c = cells[sel];
        c.classList.remove('empty', 'sel');
        c.innerHTML = SHAPE_SVG[SHAPES[v]](COLS4[v]);
        c.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 350 });
        tone(PENTA[v * 2 + 1], 0.3, 'triangle', 0.25);
        hide.delete(sel); left--;
        if (left === 0) {
          sel = -1;
          const g = grid.getBoundingClientRect();
          api.reward(g.left + g.width / 2, g.top + g.height / 2);
          setLevel('sudoku', misses > 3 ? level - 1 : level + 1);
          setTimeout(round, 2200);
        } else choose(firstEmpty());
      });
    }
  }
  requestAnimationFrame(round);
  return () => { alive = false; };
}

// ---------------------------------------------------------------- arrow maze
function maze(holder: HTMLElement, api: GameApi) {
  const wrap = el('div', 'pz-wrap', holder);
  let alive = true;
  function round() {
    if (!alive) return;
    wrap.innerHTML = '';
    const level = getLevel('maze');
    const N = Math.min(7, 3 + Math.floor(level / 2));
    const plan = level >= 4; // plan the whole path first, then press go
    // carve a maze with a random walk; walls[y][x] = [top, right, bottom, left]
    const walls = Array.from({ length: N }, () => Array.from({ length: N }, () => [1, 1, 1, 1]));
    const seen = Array.from({ length: N }, () => new Array(N).fill(false));
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    const stack: [number, number][] = [[0, 0]]; seen[0][0] = true;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const dirs = shuffle([0, 1, 2, 3]).filter(d => { const nx = x + DX[d], ny = y + DY[d]; return nx >= 0 && ny >= 0 && nx < N && ny < N && !seen[ny][nx]; });
      if (!dirs.length) { stack.pop(); continue; }
      const d = dirs[0], nx = x + DX[d], ny = y + DY[d];
      walls[y][x][d] = 0; walls[ny][nx][(d + 2) % 4] = 0; seen[ny][nx] = true; stack.push([nx, ny]);
    }
    // knock out a few extra walls on small mazes so there's more than one way
    if (N <= 4) for (let k = 0; k < N; k++) { const x = randi(0, N - 2), y = randi(0, N - 1); walls[y][x][1] = 0; walls[y][x + 1][3] = 0; }
    const size = Math.min(holder.clientWidth * 0.86, holder.clientHeight * (holder.clientWidth > holder.clientHeight ? 0.62 : 0.5));
    const cell = size / N;
    const board = el('div', 'mz-board', wrap);
    board.style.width = board.style.height = size + 'px';
    let lines = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [t, r, b, l] = walls[y][x], X = x * cell, Y = y * cell;
      if (t) lines += `M${X} ${Y}h${cell}`; if (l) lines += `M${X} ${Y}v${cell}`;
      if (r && x === N - 1) lines += `M${X + cell} ${Y}v${cell}`; if (b && y === N - 1) lines += `M${X} ${Y + cell}h${cell}`;
    }
    board.innerHTML = `<svg viewBox="-4 -4 ${size + 8} ${size + 8}"><path d="${lines}" stroke="#8a5a3b" stroke-width="6" stroke-linecap="round" fill="none"/></svg>`;
    const goal = el('div', 'mz-who', board, '🧀');
    const who = el('div', 'mz-who', board, '🐭');
    [goal, who].forEach(n => { n.style.width = n.style.height = cell + 'px'; n.style.fontSize = cell * 0.62 + 'px'; });
    const gx = N - 1, gy = N - 1;
    goal.style.left = gx * cell + 'px'; goal.style.top = gy * cell + 'px';
    let px = 0, py = 0, bumps = 0, busy = false;
    const put = () => { who.style.left = px * cell + 'px'; who.style.top = py * cell + 'px'; };
    put();
    const row = el('div', 'mz-row', wrap);
    const pad = el('div', 'mz-pad', row);
    const planEl = plan ? el('div', 'mz-plan', row) : null;
    const queue: number[] = [];
    const tryMove = (d: number) => {
      if (walls[py][px][d]) {
        bumps++; sfx.nope();
        who.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${DX[d] * 8}px, ${DY[d] * 8}px)` }, { transform: 'translate(0,0)' }], { duration: 250 });
        return false;
      }
      px += DX[d]; py += DY[d]; put(); tone(PENTA[(px + py) % PENTA.length], 0.15, 'sine', 0.2);
      if (px === gx && py === gy) win();
      return true;
    };
    function win() {
      busy = true;
      const r = goal.getBoundingClientRect();
      api.reward(r.left + r.width / 2, r.top + r.height / 2);
      setLevel('maze', bumps > N * 2 ? level : level + 1);
      setTimeout(round, 2200);
    }
    const drawPlan = (now = -1) => { if (planEl) planEl.innerHTML = queue.map((d, i) => `<i class="${i === now ? 'now' : ''}">${ARROW([-90, 0, 90, 180][d])}</i>`).join(''); };
    // arrow pad: up / left right / down, plus go and undo when planning
    const btn = (d: number | 'go' | 'undo') => {
      const b = el('button', d === 'go' ? 'go' : '', pad,
        d === 'go' ? '<svg viewBox="0 0 40 40"><path d="M12 6 34 20 12 34Z" fill="#fff"/></svg>' : d === 'undo' ? '<svg viewBox="0 0 40 40"><path d="M14 14 6 22l8 8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 22h16a9 9 0 0 0 0-18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>' : ARROW([-90, 0, 90, 180][d]));
      if (d === 'undo') b.style.background = '#c9b6d6';
      b.addEventListener('click', async () => {
        if (busy) return;
        if (d === 'undo') { queue.pop(); drawPlan(); sfx.whoosh(); return; }
        if (d === 'go') {
          if (!queue.length) return;
          busy = true;
          for (let i = 0; i < queue.length && alive; i++) {
            drawPlan(i);
            await wait(320);
            if (!tryMove(queue[i])) break;
            if (px === gx && py === gy) return;
          }
          await wait(400);
          if (!alive) return;
          // didn't make it: back to the start to try a new plan
          px = 0; py = 0; put(); queue.length = 0; drawPlan(); busy = false;
          return;
        }
        if (plan) { if (queue.length < 16) { queue.push(d); drawPlan(); tone(PENTA[d + 2], 0.12, 'triangle', 0.15); } }
        else tryMove(d);
      });
    };
    const blank = () => el('div', '', pad);
    if (plan) { btn('undo'); btn(0); btn('go'); } else { blank(); btn(0); blank(); }
    btn(3); blank(); btn(1);
    blank(); btn(2); blank();
  }
  requestAnimationFrame(round);
  return () => { alive = false; };
}
