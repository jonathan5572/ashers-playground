import type { Game } from '../types';
import { el, buzz } from '../util';
import { tone, sfx, PENTA } from '../audio';
import { load, store, KIT_CSS, ICON } from './kit';

// Song maker: paint dots on a grid and a light sweeps across, playing them over and over.
// The idea comes from Song Maker in Chrome Music Lab (Google Creative Lab, Apache-2.0 licence);
// this is our own small version. Every note is from a five-note scale, so anything he paints sounds nice.
const COLS = 12, ROWS = 8;
const ROW_COLORS = ['#ef6461', '#f6a04d', '#f7d046', '#6cc070', '#4fc3c8', '#55a6e8', '#a17be0', '#f28cc0'];
const VOICES: { icon: string; type: OscillatorType; vol: number; dur: number }[] = [
  { icon: '🔔', type: 'sine', vol: 0.3, dur: 0.6 },
  { icon: '🎺', type: 'triangle', vol: 0.26, dur: 0.32 },
  { icon: '🤖', type: 'square', vol: 0.07, dur: 0.2 },
];

const css = KIT_CSS + `
.sm { position:absolute; inset:0; background: linear-gradient(#2b2a4c, #3d2f5e); display:flex; flex-direction:column; padding: calc(var(--safe-t) + 84px) calc(var(--safe-r) + 12px) calc(var(--safe-b) + clamp(66px, 12vmin, 96px)) calc(var(--safe-l) + 12px); }
.sm-grid { flex:1; min-height:0; display:grid; grid-template-columns: repeat(${COLS}, 1fr); grid-template-rows: repeat(${ROWS}, 1fr); gap: clamp(3px, .8vmin, 7px); touch-action:none; max-width: 1100px; width:100%; margin:0 auto; }
.sm-c { border-radius: 28%; background: var(--k); opacity:.17; transition: opacity .12s, transform .12s, box-shadow .12s; }
.sm-c.alt { opacity:.27; }
.sm-c.now { opacity:.5; }
.sm-c.on { opacity:1; box-shadow: 0 0 14px var(--k), inset 0 -4px 0 #0002, inset 0 3px 0 #fff5; }
.sm-c.on.now { transform: scale(1.18); filter: brightness(1.25); }
`;

export const songs: Game = {
  id: 'songs',
  name: 'Song maker',
  guide: 'Tap or drag on the grid to paint music dots (tap a dot again to rub it out). A light sweeps across and plays every dot it touches, round and round: higher rows are higher notes. Buttons: play or pause, turtle or rabbit for slow or fast, the bell changes the instrument, the dice makes a surprise tune, the bin clears everything. His song is saved for next time. The idea is from Chrome Music Lab Song Maker (open source, Apache-2.0). Teaches: rhythm, high and low, patterns, cause and effect.',
  icon: '🎼',
  color: '#a17be0',
  start(stage) {
    el('style', '', stage, css);
    const root = el('div', 'sm', stage);
    const grid = el('div', 'sm-grid', root);
    const bar = el('div', 'kb', stage);
    // song[c] is a bit mask of the rows that are on in column c (row 0 = lowest note)
    let song: number[] = load<number[]>('ap-song', []);
    if (!Array.isArray(song) || song.length !== COLS) song = [1, 0, 4, 0, 16, 0, 4, 0, 8, 0, 32, 0];
    const cells: HTMLElement[][] = [];
    for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
      const d = el('div', 'sm-c' + (Math.floor(c / 4) % 2 ? ' alt' : ''), grid);
      d.style.setProperty('--k', ROW_COLORS[r]); d.dataset.c = String(c); d.dataset.r = String(r);
      (cells[c] ||= [])[r] = d;
      if (song[c] & (1 << r)) d.classList.add('on');
    }
    let voice = 0, playing = true, fast = false, step = -1, acc = 0, last = performance.now(), raf = 0, alive = true;
    const note = (r: number) => { const v = VOICES[voice]; tone(PENTA[r], v.dur, v.type, v.vol); };
    const set = (c: number, r: number, on: boolean) => {
      if (!!(song[c] & (1 << r)) === on) return;
      song[c] = on ? song[c] | (1 << r) : song[c] & ~(1 << r);
      cells[c][r].classList.toggle('on', on);
      if (on) { note(r); buzz(6); }
      store('ap-song', song);
    };
    const repaint = () => { for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) cells[c][r].classList.toggle('on', !!(song[c] & (1 << r))); store('ap-song', song); };

    // painting with a finger: the first cell touched decides whether this stroke adds or rubs out
    let mode: boolean | null = null, pid = -1;
    const cellAt = (e: PointerEvent) => {
      const t = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      return t && t.classList.contains('sm-c') ? { c: Number(t.dataset.c), r: Number(t.dataset.r) } : null;
    };
    grid.addEventListener('pointerdown', e => {
      const k = cellAt(e); if (!k || mode !== null) return;
      pid = e.pointerId; mode = !(song[k.c] & (1 << k.r)); set(k.c, k.r, mode);
    });
    grid.addEventListener('pointermove', e => { if (mode === null || e.pointerId !== pid) return; const k = cellAt(e); if (k) set(k.c, k.r, mode); });
    const up = (e: PointerEvent) => { if (e.pointerId === pid) { mode = null; pid = -1; } };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);

    const playB = el('button', 'kb-b', bar, ICON.pause);
    playB.addEventListener('click', () => { playing = !playing; playB.innerHTML = playing ? ICON.pause : ICON.play; sfx.tap(); });
    const speedB = el('button', 'kb-b', bar, '🐢');
    speedB.addEventListener('click', () => { fast = !fast; speedB.textContent = fast ? '🐇' : '🐢'; sfx.tap(); });
    const voiceB = el('button', 'kb-b', bar, VOICES[0].icon);
    voiceB.addEventListener('click', () => { voice = (voice + 1) % VOICES.length; voiceB.textContent = VOICES[voice].icon; note(4); });
    el('span', 'kb-gap', bar);
    const dice = el('button', 'kb-b', bar, '🎲');
    dice.addEventListener('click', () => {
      // a wandering tune: each step moves a little up or down from the last note, with a few rests and a low note on the beat
      let r = 2 + Math.floor(Math.random() * 4);
      song = Array.from({ length: COLS }, (_, c) => {
        r = Math.max(0, Math.min(ROWS - 1, r + Math.floor(Math.random() * 5) - 2));
        return (Math.random() < 0.22 ? 0 : 1 << r) | (c % 4 === 0 && r > 2 && Math.random() < 0.7 ? 1 << (r - 2 - (r > 4 ? 1 : 0)) : 0);
      });
      repaint(); sfx.sparkle();
    });
    const bin = el('button', 'kb-b', bar, ICON.trash);
    bin.addEventListener('click', () => { song = new Array(COLS).fill(0); repaint(); sfx.whoosh(); });

    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (playing) {
        acc += dt;
        const len = fast ? 0.24 : 0.4;
        if (acc >= len) {
          acc %= len;
          if (step >= 0) cells[step].forEach(d => d.classList.remove('now'));
          step = (step + 1) % COLS;
          cells[step].forEach((d, r) => { d.classList.add('now'); if (song[step] & (1 << r)) note(r); });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  },
};
