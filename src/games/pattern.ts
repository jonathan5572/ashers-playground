import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, pick, COLORS, burst } from '../util';
import { sfx, tone, PENTA } from '../audio';

const RULES = ['AB', 'AB', 'ABC', 'AAB', 'ABB', 'AABB', 'ABC', 'ABCD'];
const SETS: string[][] = [
  COLORS.map(c => 'c:' + c.hex),
  ['🍎', '🍌', '🍇', '🍊', '🍓'],
  ['🐶', '🐱', '🐰', '🐸', '🐻'],
  ['⭐', '❤️', '🌙', '☀️', '☁️'],
  ['🚗', '🚂', '✈️', '🚀', '⛵'],
];

const css = `
.pt { position:absolute; inset:0; background:#f2e9f7; display:flex; flex-direction:column; align-items:center; justify-content:space-evenly; padding: calc(var(--safe-t) + 80px) 12px calc(var(--safe-b) + 16px); }
.pt-line { position:relative; display:flex; gap:clamp(6px,1.4vmin,14px); align-items:center; padding:10px 16px; flex-wrap:nowrap; }
.pt-line::before { content:''; position:absolute; left:0; right:0; top:50%; height:6px; margin-top:-3px; background:#c9b6d6; border-radius:3px; }
.pt-i { position:relative; width:var(--s); height:var(--s); display:grid; place-items:center; font-size:calc(var(--s) * .72); }
.pt-i .bead { width:100%; height:100%; border-radius:50%; box-shadow: inset 0 -6px 0 #0002, inset 6px 6px 0 #fff5; }
.pt-i.q { border:4px dashed #a17be0; border-radius:50%; background:#fff8; }
.pt-i.q.next { animation: pt-pulse 1.2s ease-in-out infinite; }
.pt-choices { display:flex; gap:clamp(16px,4vmin,40px); }
.pt-c { width:clamp(84px,15vmin,140px); aspect-ratio:1; border-radius:28px; background:#fff; box-shadow: var(--shadow); display:grid; place-items:center; font-size:clamp(50px,9vmin,90px); }
.pt-c .bead { width:70%; height:70%; border-radius:50%; box-shadow: inset 0 -6px 0 #0002, inset 6px 6px 0 #fff5; }
@keyframes pt-pulse { 50% { transform: scale(1.1); } }
`;

function item(token: string) {
  return token.startsWith('c:') ? `<div class="bead" style="background:${token.slice(2)}"></div>` : token;
}

export const pattern: Game = {
  id: 'pattern',
  name: 'Finish the pattern',
  guide: 'Look at the pattern on the string (like red, blue, red, blue) and tap what comes next to fill the dashed circles. Patterns get longer and trickier. Teaches: patterns, early maths.',
  icon: '📿',
  color: '#a17be0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'pt', stage);
    root.style.background = 'transparent'; scene(stage, 'room');
    let level = 0, alive = true;

    function round() {
      if (!alive) return;
      root.innerHTML = '';
      const rule = RULES[Math.min(level, RULES.length - 1)];
      const letters = [...new Set(rule.split(''))];
      const set = pick(SETS);
      const pickd = shuffle(set).slice(0, letters.length);
      const map = Object.fromEntries(letters.map((l, i) => [l, pickd[i]]));
      const total = Math.max(8, rule.length * 2 + Math.min(2, rule.length));
      const seq = Array.from({ length: total }, (_, i) => map[rule[i % rule.length]]);
      const blanks = level < 2 ? 1 : level < 5 ? 2 : 3;
      const line = el('div', 'pt-line', root);
      const s = Math.min(110, (root.clientWidth - 40) / total - 10);
      line.style.setProperty('--s', s + 'px');
      const slots = seq.map((t, i) => {
        const n = el('div', 'pt-i' + (i >= total - blanks ? ' q' : ''), line, i >= total - blanks ? '' : item(t));
        return n;
      });
      let at = total - blanks;
      slots[at].classList.add('next');
      const choicesRow = el('div', 'pt-choices', root);
      const opts = shuffle([...new Set([...pickd, ...shuffle(set.filter(x => !pickd.includes(x))).slice(0, Math.max(0, 3 - pickd.length))])]).slice(0, Math.max(3, pickd.length));
      opts.forEach(o => {
        const b = el('button', 'pt-c', choicesRow, item(o));
        b.addEventListener('click', () => {
          if (at >= total) return;
          if (o !== seq[at]) {
            sfx.nope();
            b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(0)' }], { duration: 350 });
            return;
          }
          const slot = slots[at];
          slot.classList.remove('q', 'next');
          slot.innerHTML = item(o);
          slot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 400 });
          tone(PENTA[at % PENTA.length], 0.3, 'triangle', 0.25);
          const r = slot.getBoundingClientRect();
          burst(r.left + r.width / 2, r.top + r.height / 2, undefined, 8);
          at++;
          if (at < total) slots[at].classList.add('next');
          else {
            // play the whole pattern as a little tune
            seq.forEach((t, i) => setTimeout(() => {
              slots[i].animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], { duration: 300 });
              tone(PENTA[pickd.indexOf(t) * 2 % PENTA.length], 0.25, 'sine', 0.2);
            }, i * 160));
            setTimeout(() => api.reward(), seq.length * 160);
            level++;
            setTimeout(round, seq.length * 160 + 2000);
          }
        });
      });
    }
    requestAnimationFrame(round);
    return () => { alive = false; };
  },
};
