import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, COLORS, makeDraggable, hit, burst , randi } from '../util';
import { sfx } from '../audio';

const css = `
.cs { position:absolute; inset:0; display:flex; flex-direction:column; justify-content:space-between; background:#f6ecd9; }
.cs-items { flex:1; position:relative; margin-top:calc(var(--safe-t) + 80px); }
.cs-blob { position:absolute; width:clamp(70px,13vmin,120px); height:clamp(70px,13vmin,120px); border-radius:46% 54% 50% 50% / 55% 50% 50% 45%;
  box-shadow: inset 0 -8px 0 rgba(0,0,0,.12), 0 6px 0 rgba(0,0,0,.1); display:grid; place-items:center; animation: cs-in .5s cubic-bezier(.3,1.5,.5,1) both; }
.cs-blob::before, .cs-blob::after { content:''; position:absolute; top:36%; width:13%; height:17%; background:#3b302a; border-radius:50%; }
.cs-blob::before { left:30%; } .cs-blob::after { right:30%; }
.cs-blob i { position:absolute; top:58%; left:50%; width:22%; height:11%; border:4px solid #3b302a; border-top:0; border-radius:0 0 30px 30px; transform:translateX(-50%); }
.cs-bins { display:flex; justify-content:center; gap:clamp(16px,4vw,48px); padding:0 16px calc(var(--safe-b) + 24px); }
.cs-bin { width:clamp(110px,20vmin,200px); height:clamp(90px,16vmin,160px); border-radius:18px 18px 46px 46px; position:relative;
  box-shadow: inset 0 14px 0 rgba(255,255,255,.35), 0 8px 0 rgba(0,0,0,.12); transition: transform .15s; }
.cs-bin.glow { transform: scale(1.08); }
.cs-bin .cs-fill { position:absolute; bottom:10px; left:0; right:0; display:flex; justify-content:center; gap:4px; flex-wrap:wrap; padding:0 10px; }
.cs-bin .cs-fill b { width:22px; height:22px; border-radius:50%; background:rgba(255,255,255,.55); }
@keyframes cs-in { from { transform: scale(0) } to { transform: scale(1) } }
`;

export const colorSort: Game = {
  id: 'colors',
  name: 'Color sort',
  guide: 'Drag each smiley blob into the bin of the same color. More colors and blobs over time. Teaches: color names and sorting.',
  icon: '🎨',
  color: '#f28cc0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'cs', stage);
    root.style.background = 'transparent'; scene(stage, 'meadow');
    const area = el('div', 'cs-items', root);
    const binsRow = el('div', 'cs-bins', root);
    let level = 0, alive = true;

    function round() {
      if (!alive) return;
      area.innerHTML = ''; binsRow.innerHTML = '';
      const nColors = Math.min(4, 2 + Math.floor(level / 2));
      const cols = shuffle([...COLORS]).slice(0, nColors);
      const bins = cols.map(c => {
        const b = el('div', 'cs-bin', binsRow);
        b.style.background = c.hex;
        el('div', 'cs-fill', b);
        return { el: b, c };
      });
      const count = Math.min(8, 3 + level);
      let left = count;
      const items = Array.from({ length: count }, (_, i) => cols[i % nColors]);
      const W = area.clientWidth, H = area.clientHeight;
      const size = Math.min(120, Math.max(70, Math.min(W, H + 200) * 0.13));
      // place on a loose grid so they never overlap
      const colsN = Math.max(3, Math.floor(W / (size * 1.5)));
      const slots = shuffle(Array.from({ length: colsN * 2 }, (_, i) => i)).slice(0, count);
      items.forEach((c, i) => {
        const n = el('div', 'cs-blob', area, '<i></i>');
        n.style.background = c.hex;
        n.style.animationDelay = i * 70 + 'ms';
        const s = slots[i];
        const cx = (s % colsN + 0.5) * (W / colsN) - size / 2 + randi(-12, 12);
        const cy = (Math.floor(s / colsN) + 0.5) * (H / 2) - size / 2 + randi(-12, 12);
        n.style.left = cx + 'px';
        n.style.top = cy + 'px';
        makeDraggable(n, {
          onStart: () => sfx.tap(),
          onMove: (x, y) => bins.forEach(b => b.el.classList.toggle('glow', hit(b.el, x, y))),
          onDrop: (x, y) => {
            bins.forEach(b => b.el.classList.remove('glow'));
            const bin = bins.find(b => hit(b.el, x, y));
            if (!bin) return false;
            if (bin.c !== c) { sfx.nope(); bin.el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return false; }
            sfx.plink(count - left + 2);
            burst(x, y, [c.hex, '#fff']);
            n.remove();
            el('b', '', bin.el.querySelector('.cs-fill') as HTMLElement);
            bin.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15,0.9)' }, { transform: 'scale(1)' }], { duration: 300 });
            left--;
            if (left === 0) {
              api.reward();
              level++;
              setTimeout(round, 1800);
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
