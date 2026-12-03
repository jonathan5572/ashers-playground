import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, pick, randi, makeDraggable, hit, burst } from '../util';
import { sfx, tone, PENTA, speak } from '../audio';

// Each animal walks along its path to its home, but the river has gaps.
// Drag a bridge of the right length into each gap, then the animal walks home.
const PAIRS: [string, string][] = [['🐶', '🏠'], ['🐰', '🥕'], ['🐝', '🌻'], ['🐿️', '🌰'], ['🐭', '🧀'], ['🐵', '🍌'], ['🐼', '🎋'], ['🐦', '🪺'], ['🐻', '🍯'], ['🐷', '🍎']];
const CELLS = 8;

const css = `
.rs { position:absolute; inset:0; background:#9fd08a; display:flex; flex-direction:column; padding: calc(var(--safe-t) + 80px) 12px calc(var(--safe-b) + 12px); gap:10px; }
.rs-lanes { flex:1; display:flex; flex-direction:column; justify-content:space-evenly; }
.rs-lane { position:relative; display:flex; align-items:center; }
.rs-cell { flex:1; aspect-ratio:1; max-height:var(--cs); display:grid; place-items:center; }
.rs-cell.path { background:#e9d3a5; }
.rs-cell.gap { background: repeating-linear-gradient(0deg,#4aa3e8 0 8px,#62b2ec 8px 16px); }
.rs-cell.gap.target { box-shadow: inset 0 0 0 4px #fff8; }
.rs-cell.bridge { background: repeating-linear-gradient(90deg,#a06c48 0 10px,#8a5a3b 10px 12px); }
.rs-cell:first-child { border-radius:14px 0 0 14px; } .rs-cell:last-child { border-radius:0 14px 14px 0; }
.rs-who, .rs-home { position:absolute; top:50%; transform:translate(-50%,-50%); font-size:calc(var(--cs) * .7); transition: left 0.35s linear; pointer-events:none; }
.rs-home { font-size:calc(var(--cs) * .8); }
.rs-tray { display:flex; justify-content:center; gap:16px; flex-wrap:wrap; min-height:calc(var(--cs) + 10px); }
.rs-br { height:var(--cs); border-radius:10px; background: repeating-linear-gradient(90deg,#a06c48 0 10px,#8a5a3b 10px 12px); box-shadow: 0 5px 0 #0002; }
`;

export const rescue: Game = {
  id: 'rescue',
  name: 'Animal rescue',
  guide: 'Each animal wants to get to its home at the end of its path (dog to house, bunny to carrot and so on), but the river has gaps. Drag a wooden bridge of the right length (one or two squares) into each gap. When a path is complete, the animal walks home. More animals and gaps come as he gets better. Teaches: measuring and matching lengths, planning.',
  icon: '🐾',
  color: '#6cc070',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'rs', stage);
    root.style.background = 'transparent'; scene(stage, 'meadow');
    let level = 0, alive = true;
    try { level = Number(localStorage.getItem('ap-lvl-rescue') || 0); } catch { /* */ }

    function round() {
      if (!alive) return;
      root.innerHTML = '';
      const nLanes = Math.min(3, 1 + Math.floor(level / 2));
      const maxGaps = Math.min(3, 1 + Math.floor(level / 3));
      const cs = Math.min((root.clientWidth - 30) / CELLS, (root.clientHeight - 140) / (nLanes * 1.6 + 1.2), 110);
      root.style.setProperty('--cs', cs + 'px');
      const lanesEl = el('div', 'rs-lanes', root);
      const tray = el('div', 'rs-tray', root);
      const pairs = shuffle(PAIRS).slice(0, nLanes);
      type Gap = { lane: number; start: number; len: number; filled: boolean; cells: HTMLElement[] };
      const gaps: Gap[] = [];
      const lanes = pairs.map(([who, home], li) => {
        const lane = el('div', 'rs-lane', lanesEl);
        lane.style.width = cs * CELLS + 'px'; lane.style.margin = '0 auto';
        const cells = Array.from({ length: CELLS }, () => el('div', 'rs-cell path', lane));
        // make 1 to maxGaps gaps of length 1 or 2, never at the ends, never touching
        const count = randi(1, maxGaps);
        let pos = 1;
        for (let k = 0; k < count; k++) {
          const len = level >= 2 && Math.random() < 0.5 ? 2 : 1;
          const start = pos + randi(0, 1);
          if (start + len > CELLS - 2) break;
          const gcells = cells.slice(start, start + len);
          gcells.forEach(c => { c.classList.remove('path'); c.classList.add('gap'); });
          gaps.push({ lane: li, start, len, filled: false, cells: gcells });
          pos = start + len + 1;
        }
        const whoEl = el('div', 'rs-who', lane, who);
        whoEl.style.left = cs * 0.5 + 'px';
        const homeEl = el('div', 'rs-home', lane, home);
        homeEl.style.left = cs * (CELLS - 0.5) + 'px';
        return { whoEl, home: homeEl, done: false };
      });
      // the bridges: one for each gap, plus a spare of another length later on
      const pieces = gaps.map(g => g.len);
      if (level >= 3) pieces.push(pick([1, 2]));
      let finished = 0;
      shuffle(pieces).forEach(len => {
        const b = el('div', 'rs-br', tray);
        b.style.width = cs * len - 6 + 'px';
        makeDraggable(b, {
          onStart: () => { sfx.tap(); gaps.forEach(g => g.cells.forEach(c => c.classList.toggle('target', !g.filled))); },
          onDrop: (x, y) => {
            gaps.forEach(g => g.cells.forEach(c => c.classList.remove('target')));
            const g = gaps.find(g => !g.filled && g.cells.some(c => hit(c, x, y, 16)));
            if (!g) return false;
            if (g.len !== len) { sfx.nope(); g.cells.forEach(c => c.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 250 })); return false; }
            g.filled = true;
            g.cells.forEach(c => { c.classList.remove('gap'); c.classList.add('bridge'); });
            b.style.visibility = 'hidden'; b.style.transform = '';
            tone(PENTA[3 + len], 0.3, 'triangle', 0.25);
            burst(x, y, ['#a06c48', '#fff'], 8);
            // if this lane is complete, walk home
            const li = g.lane;
            if (gaps.filter(q => q.lane === li).every(q => q.filled)) walk(li);
            return true;
          },
        });
      });
      async function walk(li: number) {
        const L = lanes[li];
        for (let c = 1; c < CELLS; c++) {
          if (!alive) return;
          L.whoEl.style.left = cs * (c + 0.5) + 'px';
          tone(PENTA[c % PENTA.length], 0.12, 'sine', 0.12);
          await new Promise(r => setTimeout(r, 350));
        }
        L.home.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.4)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 500 });
        sfx.yay();
        finished++;
        if (finished === lanes.length) {
          speak('Home!');
          api.reward();
          level++;
          try { localStorage.setItem('ap-lvl-rescue', String(level)); } catch { /* */ }
          setTimeout(round, 2200);
        }
      }
    }
    requestAnimationFrame(round);
    return () => { alive = false; };
  },
};
