import type { Game } from '../types';
import { el, COLORS, rand, pick } from '../util';
import { tone, sfx, PENTA } from '../audio';

const css = `
.mu { position:absolute; inset:0; background:#2f3a5a; overflow:hidden; }
.mu-bars { position:absolute; left:calc(var(--safe-l) + 16px); right:calc(var(--safe-r) + 16px); top:calc(var(--safe-t) + 90px); bottom:calc(var(--safe-b) + 30%);
  display:flex; gap:clamp(6px,1.4vw,16px); align-items:center; touch-action:none; }
.mu-bar { flex:1; border-radius:18px; box-shadow: inset 0 -10px 0 #0003, 0 6px 0 #0003; transition: transform .08s, filter .08s; position:relative; }
.mu-bar::before, .mu-bar::after { content:''; position:absolute; left:50%; width:14px; height:14px; margin-left:-7px; border-radius:50%; background:#fff8; }
.mu-bar::before { top:10px; } .mu-bar::after { bottom:16px; }
.mu-bar.hit { transform: scale(.94); filter: brightness(1.25); }
.mu-drums { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 14px); height:calc(30% - 40px); display:flex; justify-content:center; gap:clamp(16px,4vw,40px); align-items:center; }
.mu-drum { width:min(150px, 19vw); max-height:100%; aspect-ratio:1; border-radius:50%; box-shadow: inset 0 -12px 0 #0003, 0 8px 0 #0003; display:grid; place-items:center; font-size:clamp(34px,7vmin,64px); transition: transform .08s; }
.mu-drum.hit { transform: scale(.9); }
.mu-note { position:absolute; font-size:42px; pointer-events:none; color:#fff; }
`;

export const music: Game = {
  id: 'music',
  icon: '🎵',
  color: '#55a6e8',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'mu', stage);
    const barsEl = el('div', 'mu-bars', root);
    const colors = [...COLORS.map(c => c.hex), '#ef6461'];
    const bars = colors.map((hex, i) => {
      const b = el('div', 'mu-bar', barsEl);
      b.style.background = hex;
      b.style.height = 100 - i * 6 + '%';
      return b;
    });
    let plays = 0;
    const floatNote = (x: number, y: number, color: string) => {
      const n = el('div', 'mu-note', root, pick(['♪', '♫', '♩', '●', '★']));
      n.style.color = color;
      const r = root.getBoundingClientRect();
      n.style.left = x - r.left - 14 + 'px'; n.style.top = y - r.top - 30 + 'px';
      n.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 1 }, { transform: `translate(${rand(-40, 40)}px,-160px) scale(1.3)`, opacity: 0 }], { duration: 1200, easing: 'ease-out' }).onfinish = () => n.remove();
    };
    const play = (i: number, x: number, y: number) => {
      const b = bars[i];
      tone(PENTA[i + 1], 0.8, 'sine', 0.3);
      tone(PENTA[i + 1] * 2, 0.4, 'sine', 0.06);
      b.classList.add('hit');
      setTimeout(() => b.classList.remove('hit'), 110);
      floatNote(x, y, colors[i]);
      plays++;
      if (plays % 60 === 0) api.reward();
    };
    // slide a finger across the bars to play them all
    const lastBar = new Map<number, number>();
    const barAt = (x: number, y: number) => bars.findIndex(b => { const r = b.getBoundingClientRect(); return x >= r.left - 4 && x <= r.right + 4 && y >= r.top && y <= r.bottom; });
    barsEl.addEventListener('pointerdown', e => {
      barsEl.setPointerCapture(e.pointerId);
      const i = barAt(e.clientX, e.clientY);
      lastBar.set(e.pointerId, i);
      if (i >= 0) play(i, e.clientX, e.clientY);
    });
    barsEl.addEventListener('pointermove', e => {
      if (!lastBar.has(e.pointerId)) return;
      const i = barAt(e.clientX, e.clientY);
      if (i >= 0 && i !== lastBar.get(e.pointerId)) play(i, e.clientX, e.clientY);
      lastBar.set(e.pointerId, i);
    });
    const end = (e: PointerEvent) => lastBar.delete(e.pointerId);
    barsEl.addEventListener('pointerup', end);
    barsEl.addEventListener('pointercancel', end);

    const drums: [string, string, () => void][] = [
      ['🥁', '#f6a04d', () => sfx.drum(90)],
      ['🔔', '#f7d046', () => { tone(1318, 0.9, 'sine', 0.15); tone(1975, 0.6, 'sine', 0.05); }],
      ['🫘', '#6cc070', () => { for (let k = 0; k < 6; k++) tone(rand(2500, 4000), 0.04, 'square', 0.02, k * 0.025); }],
      ['🐸', '#a17be0', () => sfx.boing()],
    ];
    const drumRow = el('div', 'mu-drums', root);
    drums.forEach(([icon, col, fn]) => {
      const d = el('button', 'mu-drum', drumRow, icon);
      d.style.background = col;
      d.addEventListener('pointerdown', e => {
        fn(); d.classList.add('hit'); setTimeout(() => d.classList.remove('hit'), 110);
        floatNote(e.clientX, e.clientY, col);
      });
    });
    return () => {};
  },
};
