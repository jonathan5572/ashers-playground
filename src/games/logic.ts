import type { Game } from '../types';
import { scene } from '../scene';
import { el, pick, shuffle, burst, buzz } from '../util';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// Three small thinking puzzles, one clear idea each, picked with the buttons at the top:
//  🐰 draw a path for the bunny to the carrot around the rocks
//  shadow: which shadow belongs to the picture?
//  🔍 which one is different?
type Mode = 'path' | 'shadow' | 'odd';

const SHAPES = ['🐘', '🦒', '🐢', '🐇', '🦋', '🐳', '🚂', '🚗', '✈️', '🎸', '🍎', '🍌', '🌵', '⭐', '🐌', '🦕', '🐙', '🦀', '☂️', '🦆', '🐓', '🚁', '🦔', '🍐'];
const GROUPS: Record<string, string[]> = {
  animals: ['🐶', '🐱', '🐰', '🐻', '🐷', '🐮', '🐸', '🐵', '🦁', '🐯'],
  fruit: ['🍎', '🍌', '🍓', '🍇', '🍐', '🍊', '🍉', '🍒'],
  vehicles: ['🚗', '🚌', '🚒', '🚜', '🚂', '✈️', '🚀', '🚲'],
  sea: ['🐟', '🐙', '🦀', '🐳', '🐬', '🦈', '🐠', '🐚'],
  clothes: ['👕', '👖', '🧦', '🧢', '👟', '🧤', '👗', '🧣'],
};

const css = `
.lg { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; padding: calc(var(--safe-t) + 12px) 12px calc(var(--safe-b) + 12px); }
.lg-tabs { display:flex; gap:12px; z-index:2; }
.lg-tab { width:clamp(56px,10vmin,76px); height:clamp(56px,10vmin,76px); border-radius:50%; border:none; background:#ffffffc0; font-size:clamp(30px,5.5vmin,42px); display:grid; place-items:center; box-shadow: 0 5px 0 #0002; transition: transform .15s; }
.lg-tab.sel { background:#fff; transform: translateY(-4px) scale(1.1); box-shadow: 0 0 0 4px #f6a04d, 0 8px 0 #0002; }
.lg-tab .sh { filter: brightness(0); opacity:.55; }
.lg-board { flex:1; min-height:0; width:100%; display:grid; place-items:center; position:relative; }
/* path */
.lg-grid { display:grid; gap:6px; padding:12px; background:#7bbb66; border-radius:26px; box-shadow: inset 0 -8px 0 #0002, 0 12px 24px #0003; touch-action:none; position:relative; }
.lg-cell { border-radius:16px; background: linear-gradient(#b9e29a, #9fd67f); box-shadow: inset 0 -5px 0 #0001; display:grid; place-items:center; position:relative; transition: background .2s; }
.lg-cell.rock { background: linear-gradient(#a8c79a, #8fb880); }
.lg-cell.on { background: linear-gradient(#fff3b0, #f7d046); }
.lg-cell .e { font-size: 68%; line-height:1; filter: drop-shadow(0 4px 0 #0002); pointer-events:none; }
.lg-cell.wig { animation: lg-wig .35s; }
.lg-bunny { position:absolute; font-size:inherit; line-height:1; transform: translate(-50%,-55%); transition: left .22s ease, top .22s ease; pointer-events:none; filter: drop-shadow(0 5px 0 #0002); z-index:2; }
.lg-bunny.hop { animation: lg-hop .22s ease; }
@keyframes lg-hop { 50% { margin-top: -18%; } }
@keyframes lg-wig { 25% { transform: translateX(-6px) } 75% { transform: translateX(6px) } }
/* shadow and odd */
.lg-pic { font-size: clamp(90px, 26vmin, 200px); line-height:1; filter: drop-shadow(0 10px 0 #0002); touch-action:none; cursor:grab; animation: lg-float 2.4s ease-in-out infinite; }
@keyframes lg-float { 50% { transform: translateY(-8px) rotate(-3deg); } }
.lg-row { display:flex; gap: clamp(12px, 3vmin, 30px); }
.lg-card { width: clamp(90px, 21vmin, 170px); aspect-ratio:1; border-radius:28%; border:none; background: linear-gradient(#ffffff, #eef3f7); box-shadow: 0 8px 0 #0002, inset 0 -6px 0 #0001; display:grid; place-items:center; font-size: clamp(56px, 13vmin, 110px); line-height:1; transition: transform .2s; }
.lg-card .sh { filter: brightness(0); opacity:.35; transition: filter .4s, opacity .4s; }
.lg-card.yes { transform: scale(1.12); background: linear-gradient(#fff7d6, #ffe9a0); }
.lg-card.yes .sh { filter:none; opacity:1; }
.lg-card.no { animation: lg-wig .35s; }
.lg-card.hot { transform: scale(1.08); box-shadow: 0 0 0 6px #f6a04d, 0 8px 0 #0002; }
.lg-card .e { display:inline-block; }
.lg-card.yes .e { animation: lg-joy .6s ease 2; }
@keyframes lg-joy { 50% { transform: translateY(-14%) rotate(10deg) scale(1.1); } }
.lg-col { display:flex; flex-direction:column; align-items:center; justify-content:space-evenly; height:100%; width:100%; }
.lg-ghost { position:fixed; pointer-events:none; z-index:50; font-size: clamp(90px, 26vmin, 200px); line-height:1; transform: translate(-50%,-50%); }
.lg-hand { position:absolute; font-size:56px; pointer-events:none; z-index:5; animation: lg-point 1.6s ease-in-out infinite; }
@keyframes lg-point { 0%,100% { transform: translate(0,0) } 50% { transform: translate(10px,10px) } }
`;

export const logic: Game = {
  id: 'logic',
  name: 'Thinking puzzles',
  guide: 'Three little puzzles, picked with the buttons at the top. Bunny path (🐰): drag a finger from the bunny through the grass to the carrot, going around the rocks; the bunny hops along the path you draw (lifting the finger moves the bunny that far, so he can keep going). Shadows: drag the picture onto its matching shadow (or tap the shadow). Different one (🔍): four pictures, tap the one that does not belong (first rounds: three the same and one different; later: three animals and a fruit, and so on). Each puzzle gets a little harder as he goes; wrong tries just wiggle. Teaches: planning, visual matching, sorting and reasoning.',
  icon: '🧩',
  color: '#a17be0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'lg', stage);
    root.style.background = 'transparent'; scene(stage, 'meadow');
    const tabs = el('div', 'lg-tabs', root);
    const board = el('div', 'lg-board', root);
    const lv: Record<Mode, number> = { path: 0, shadow: 0, odd: 0 };
    try { Object.assign(lv, JSON.parse(localStorage.getItem('ap-lvl-logic') || '{}')); } catch { /* */ }
    const saveLv = () => { try { localStorage.setItem('ap-lvl-logic', JSON.stringify(lv)); } catch { /* */ } };
    let mode: Mode = 'path', alive = true;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(() => alive && fn(), ms)); };

    const TABS: [Mode, string][] = [['path', '🐰'], ['shadow', '<span class="sh">🐘</span>'], ['odd', '🔍']];
    const tabBtns = TABS.map(([m, icon]) => {
      const b = el('button', 'lg-tab', tabs, icon);
      b.addEventListener('click', () => { if (mode !== m) { mode = m; sfx.tap(); go(); } });
      return b;
    });
    function go() {
      tabBtns.forEach((b, i) => b.classList.toggle('sel', TABS[i][0] === mode));
      board.innerHTML = '';
      if (mode === 'path') pathRound(); else if (mode === 'shadow') shadowRound(); else oddRound();
    }
    function win(x: number, y: number) {
      lv[mode]++; saveLv(); api.reward(x, y);
      later(go, 2200);
    }

    // ---------- bunny path ----------
    function pathRound() {
      const n = lv.path;
      const landscape = board.clientWidth >= board.clientHeight;
      let C = Math.min(7, 4 + Math.floor(n / 2)), R = Math.min(5, 3 + Math.floor(n / 3));
      if (!landscape) [C, R] = [R, C];
      // a random winding path from the bunny to the carrot, rocks everywhere else (some)
      const start = { c: 0, r: Math.floor(Math.random() * R) };
      let route: { c: number; r: number }[] = [];
      for (let tries = 0; tries < 200; tries++) {
        const seen = new Set<string>([`${start.c},${start.r}`]); const path = [start];
        let cur = start;
        while (cur.c < C - 1 && path.length < C * R) {
          const opts = shuffle([[1, 0], [0, 1], [0, -1], [1, 0]]).map(([dc, dr]) => ({ c: cur.c + dc, r: cur.r + dr }))
            .filter(p => p.c >= 0 && p.c < C && p.r >= 0 && p.r < R && !seen.has(`${p.c},${p.r}`));
          if (!opts.length) break;
          cur = opts[0]; seen.add(`${cur.c},${cur.r}`); path.push(cur);
        }
        if (cur.c === C - 1) { route = path; if (path.length >= C + Math.min(n, 4)) break; }
      }
      const goal = route[route.length - 1];
      const onRoute = new Set(route.map(p => `${p.c},${p.r}`));
      const rocks = new Set<string>();
      const density = Math.min(0.75, 0.35 + n * 0.05);
      for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) if (!onRoute.has(`${c},${r}`) && Math.random() < density) rocks.add(`${c},${r}`);

      const grid = el('div', 'lg-grid', board);
      const size = Math.floor(Math.min((board.clientWidth - 40) / C, (board.clientHeight - 40) / R, 140)) - 6;
      grid.style.gridTemplateColumns = `repeat(${C}, ${size}px)`; grid.style.gridAutoRows = size + 'px'; grid.style.fontSize = size + 'px';
      const cells: HTMLElement[][] = [];
      for (let r = 0; r < R; r++) { cells[r] = []; for (let c = 0; c < C; c++) {
        const k = `${c},${r}`;
        const d = el('div', 'lg-cell' + (rocks.has(k) ? ' rock' : ''), grid, rocks.has(k) ? `<span class="e">${(c * 7 + r * 3) % 3 ? '🪨' : '🌳'}</span>` : c === goal.c && r === goal.r ? '<span class="e">🥕</span>' : '');
        cells[r][c] = d;
      } }
      const bunny = el('div', 'lg-bunny', grid, '🐰'); bunny.style.fontSize = size * 0.7 + 'px';
      let at = { ...start };
      const place = () => { bunny.style.left = 12 + at.c * (size + 6) + size / 2 + 'px'; bunny.style.top = 12 + at.r * (size + 6) + size / 2 + 'px'; };
      place();
      speak('Help the bunny get to the carrot!');
      let hand: HTMLElement | null = el('div', 'lg-hand', grid, '👆'); hand.style.left = 12 + size * 0.5 + 'px'; hand.style.top = 12 + at.r * (size + 6) + size * 0.6 + 'px';

      let trail: { c: number; r: number }[] = [], drawing = false, busy = false;
      const cellAt = (e: PointerEvent) => {
        const b = grid.getBoundingClientRect();
        const c = Math.floor((e.clientX - b.left - 12 + 3) / (size + 6)), r = Math.floor((e.clientY - b.top - 12 + 3) / (size + 6));
        return c >= 0 && c < C && r >= 0 && r < R ? { c, r } : null;
      };
      const clear = () => { trail.forEach(p => cells[p.r][p.c].classList.remove('on')); trail = []; };
      function extend(p: { c: number; r: number }) {
        const last = trail[trail.length - 1] ?? at;
        if (p.c === last.c && p.r === last.r) return;
        // stepping back along the trail undoes it
        const back = trail.length > 1 ? trail[trail.length - 2] : at;
        if (trail.length && p.c === back.c && p.r === back.r) { const q = trail.pop()!; cells[q.r][q.c].classList.remove('on'); return; }
        if (Math.abs(p.c - last.c) + Math.abs(p.r - last.r) !== 1) return;
        if (rocks.has(`${p.c},${p.r}`)) { const d = cells[p.r][p.c]; d.classList.remove('wig'); void d.offsetWidth; d.classList.add('wig'); sfx.nope(); buzz(15); return; }
        if (trail.some(q => q.c === p.c && q.r === p.r) || (p.c === at.c && p.r === at.r)) return;
        trail.push(p); cells[p.r][p.c].classList.add('on'); tone(PENTA[Math.min(10, trail.length + 1)], 0.15, 'triangle', 0.15);
      }
      async function hopAlong() {
        busy = true; const steps = trail.slice(); clear();
        for (const p of steps) {
          if (!alive) return;
          at = p; place(); bunny.classList.remove('hop'); void bunny.offsetWidth; bunny.classList.add('hop'); sfx.boing();
          cells[p.r][p.c].classList.add('on');
          await new Promise(r => setTimeout(r, 240));
        }
        steps.forEach(p => cells[p.r][p.c].classList.remove('on'));
        busy = false;
        if (at.c === goal.c && at.r === goal.r) {
          cells[goal.r][goal.c].innerHTML = ''; slide(300, 900, 0.3, 'triangle', 0.25);
          speak('Yum! Carrot!'); const b = bunny.getBoundingClientRect(); win(b.left + b.width / 2, b.top);
        }
      }
      grid.addEventListener('pointerdown', e => {
        if (busy) return; const p = cellAt(e); if (!p) return;
        if (hand) { hand.remove(); hand = null; }
        grid.setPointerCapture(e.pointerId); drawing = true; clear();
        if (!(p.c === at.c && p.r === at.r)) extend(p);
      });
      grid.addEventListener('pointermove', e => { if (!drawing) return; const p = cellAt(e); if (p) extend(p); });
      const up = () => { if (!drawing) return; drawing = false; if (trail.length) hopAlong(); };
      grid.addEventListener('pointerup', up); grid.addEventListener('pointercancel', up);
    }

    // ---------- shadows ----------
    function shadowRound() {
      const n = Math.min(5, 3 + Math.floor(lv.shadow / 3));
      const opts = shuffle(SHAPES).slice(0, n), ans = pick(opts);
      const col = el('div', 'lg-col', board);
      const pic = el('div', 'lg-pic', col, ans);
      const row = el('div', 'lg-row', col);
      const cards = opts.map(o => { const b = el('button', 'lg-card', row, `<span class="sh">${o}</span>`); (b as any).v = o; return b; });
      speak('Which shadow is it?');
      let done = false;
      const tryCard = (b: HTMLElement) => {
        if (done) return;
        if ((b as any).v === ans) {
          done = true; b.classList.add('yes'); pic.style.visibility = 'hidden'; sfx.yay(); buzz(20);
          const r = b.getBoundingClientRect(); win(r.left + r.width / 2, r.top + r.height / 2);
        } else { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx.nope(); }
      };
      cards.forEach(b => b.addEventListener('click', () => tryCard(b)));
      // drag the picture onto a shadow
      let ghost: HTMLElement | null = null;
      const over = (x: number, y: number) => cards.find(b => { const r = b.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; });
      pic.addEventListener('pointerdown', e => {
        if (done) return; pic.setPointerCapture(e.pointerId);
        ghost = el('div', 'lg-ghost', document.body, ans); ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; pic.style.opacity = '.25'; sfx.tap();
      });
      pic.addEventListener('pointermove', e => {
        if (!ghost) return; ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
        const o = over(e.clientX, e.clientY); cards.forEach(b => b.classList.toggle('hot', b === o));
      });
      const drop = (e: PointerEvent) => {
        if (!ghost) return; ghost.remove(); ghost = null; pic.style.opacity = '';
        cards.forEach(b => b.classList.remove('hot'));
        const o = over(e.clientX, e.clientY); if (o) tryCard(o);
      };
      pic.addEventListener('pointerup', drop); pic.addEventListener('pointercancel', drop);
      timers.push(window.setTimeout(() => { if (ghost) ghost.remove(); }, 600000));
    }

    // ---------- the different one ----------
    function oddRound() {
      const n = lv.odd;
      const keys = shuffle(Object.keys(GROUPS));
      const main = GROUPS[keys[0]], other = GROUPS[keys[1]];
      let items: string[];
      if (n < 3) { const a = pick(main); items = [a, a, a]; }
      else items = shuffle(main).slice(0, 3);
      const odd = pick(other);
      items = shuffle([...items, odd]);
      const col = el('div', 'lg-col', board);
      const row = el('div', 'lg-row', col);
      speak('Which one is different?');
      let done = false;
      items.forEach((it, i) => {
        const b = el('button', 'lg-card', row, `<span class="e">${it}</span>`);
        b.style.animation = `lg-float 2.4s ease-in-out ${i * -0.6}s infinite`;
        b.addEventListener('click', () => {
          if (done) return;
          b.style.animation = '';
          if (it === odd) {
            done = true; b.classList.add('yes'); sfx.yay(); buzz(20);
            const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2); win(r.left + r.width / 2, r.top + r.height / 2);
          } else { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx.nope(); }
        });
      });
    }

    requestAnimationFrame(() => alive && go());
    return () => { alive = false; timers.forEach(clearTimeout); document.querySelectorAll('.lg-ghost').forEach(g => g.remove()); };
  },
};
