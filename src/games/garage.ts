import type { Game } from '../types';
import { scene } from '../scene';
import { el, burst, buzz, rand, shade } from '../util';
import { sfx, tone, slide, speak, PENTA } from '../audio';
import { loadCar, saveCar, BODY_COLORS, DRIVERS, type CarSpec } from './cars';

// Build a car in the garage: body, color, wheels, spoiler, driver, stickers. Wash off the mud. Then race it.
const STICKERS = ['⭐', '⚡', '🔥', '❤️', '🌈', '🐾', '🏁', '🌟', '🍀', '🦖'];

const BODIES = [
  // family car
  { d: 'M36 150 Q34 108 78 100 L128 94 L168 52 Q178 42 198 42 H268 Q290 42 302 56 L334 94 Q370 100 372 130 V150Z', win: 'M140 92 L176 56 H222 V92Z M232 56 H268 Q282 56 290 66 L314 92 H232Z', wheels: [108, 300] },
  // pickup truck
  { d: 'M28 152 V92 H206 V58 Q206 46 220 46 H292 Q308 46 318 60 L346 96 Q374 102 374 128 V152Z', win: 'M220 58 H288 Q298 58 304 68 L326 96 H220Z', wheels: [96, 306] },
  // racer
  { d: 'M24 148 Q24 122 66 116 L170 102 Q204 70 244 70 Q284 70 302 100 L360 110 Q380 118 378 140 V150 H24Z', win: 'M196 100 Q214 80 244 80 Q270 80 284 100Z', wheels: [104, 312] },
];

function carSVG(c: CarSpec, opts: { flame?: boolean } = {}) {
  const b = BODIES[c.body % BODIES.length];
  const col = c.color, dark = shade(col, 0.7), light = shade(col, 1.3);
  const wr = c.wheels === 2 ? 44 : 34;
  const wheel = (x: number) => {
    const y = 152;
    const hub = c.wheels === 1 ? `<path d="M${x} ${y - 16}l4.7 9.5 10.5 1.5-7.6 7.4 1.8 10.4-9.4-4.9-9.4 4.9 1.8-10.4-7.6-7.4 10.5-1.5z" fill="#f7d046"/>` : `<circle cx="${x}" cy="${y}" r="${wr * 0.42}" fill="#c9d1db"/><circle cx="${x}" cy="${y}" r="${wr * 0.16}" fill="#7b8594"/>`;
    return `<g class="wheel" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${wr}" fill="#2b2420"/><circle cx="${x}" cy="${y}" r="${wr - 7}" fill="#3d3530"/>${hub}</g>`;
  };
  const spoiler = c.spoiler ? `<path d="M30 112 L20 76 H70 L58 112Z" fill="${dark}"/><rect x="12" y="70" width="66" height="12" rx="6" fill="#2b2f3a"/>` : '';
  const stickers = c.stickers.map(s => `<text x="${s.x}" y="${s.y}" font-size="34" text-anchor="middle" dominant-baseline="central">${s.e}</text>`).join('');
  const flame = opts.flame ? `<path d="M30 132 Q-30 140 -50 130 Q-20 122 30 120Z" fill="#f6a04d"/><path d="M30 130 Q0 132 -16 128 Q0 124 30 122Z" fill="#f7d046"/>` : '';
  return `<svg viewBox="-60 0 460 210" class="car-svg"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${col}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <ellipse cx="200" cy="190" rx="190" ry="12" fill="#0002"/>${flame}${spoiler}
    <path d="${b.d}" fill="url(#cg)" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${b.win}" fill="#bfe8fb" stroke="${dark}" stroke-width="3"/>
    <path d="M60 122 H350" stroke="#fff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
    <circle cx="362" cy="122" r="8" fill="#fff6b0"/><rect x="30" y="118" width="12" height="16" rx="4" fill="#ef6461"/>
    <text class="drv" x="${c.body === 1 ? 262 : c.body === 2 ? 240 : 200}" y="${c.body === 2 ? 92 : 76}" font-size="40" text-anchor="middle" dominant-baseline="central">${c.driver}</text>
    ${stickers}${wheel(b.wheels[0])}${wheel(b.wheels[1])}</svg>`;
}

const css = `
.gr { position:absolute; inset:0; display:grid; grid-template-columns: 1fr auto; gap:12px; padding: calc(var(--safe-t) + 74px) calc(var(--safe-r) + 12px) calc(var(--safe-b) + 12px) calc(var(--safe-l) + 12px); }
.gr-stage { position:relative; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; min-width:0; }
.gr-car { position:relative; width:min(100%, 760px); aspect-ratio: 460/210; touch-action:none; }
.gr-car svg { width:100%; height:100%; overflow:visible; }
.gr-car .wheel { transition: transform .6s; }
.gr-car.spin .wheel { animation: gr-spin .5s linear infinite; }
@keyframes gr-spin { to { transform: rotate(360deg); } }
.gr-car canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
.gr-lift { width:min(80%, 600px); height:22px; border-radius:11px; background: linear-gradient(#9aa7b8, #6b7280); box-shadow: 0 6px 0 #0002; margin-top:-6px; }
.gr-side { display:flex; flex-direction:column; gap:10px; justify-content:center; background:#fffaf0e6; border-radius:24px; padding:12px; box-shadow: 0 10px 20px #4a3f3533; max-height:100%; overflow-y:auto; touch-action:pan-y; }
.gr-row { display:flex; gap:8px; flex-wrap:wrap; max-width: calc(clamp(44px,7.4vmin,64px) * 5 + 32px); }
.gr-o { width:clamp(44px,7.4vmin,64px); aspect-ratio:1; border-radius:16px; background:#efe3cc; display:grid; place-items:center; font-size:clamp(24px,4.4vmin,36px); }
.gr-o svg { width:90%; height:90%; }
.gr-o.sel { background:#fff; box-shadow: 0 0 0 4px #4a3f35; }
.gr-c { border-radius:50%; box-shadow: inset 0 -5px 0 #0002; }
.gr-st { touch-action:none; }
.gr-acts { display:flex; gap:12px; margin-top:14px; }
.gr-big { height:clamp(64px,11vmin,90px); padding:0 22px; border-radius:45px; display:flex; align-items:center; gap:8px; font-size:clamp(32px,6vmin,48px); box-shadow: inset 0 -6px 0 #0002, 0 6px 0 #0002, 0 12px 16px #0002; }
.gr-big.wash { background:#55a6e8; } .gr-big.race { background:#6cc070; }
.gr-drag { position:fixed; z-index:60; font-size:56px; transform:translate(-50%,-50%) scale(1.2); pointer-events:none; filter: drop-shadow(0 8px 6px #0004); }
@media (orientation: portrait) { .gr { grid-template-columns: 1fr; grid-template-rows: 1fr auto; } .gr-row { max-width:none; } .gr-side { flex-direction:row; flex-wrap:wrap; justify-content:center; } }
`;

export const garage: Game = {
  id: 'garage',
  name: 'Car garage',
  guide: 'Build a car on the lift. On the side: pick the car shape (family car, pickup, racer), the paint color, the wheels, a spoiler, and the driver. Drag stickers from the bottom row onto the car; tap a sticker on the car to peel it off. The blue sponge button splashes mud on the car; he rubs it clean with a finger until it sparkles. The green flag button saves the car and takes it straight to Road racing, where it races. Teaches: choices, design, care and cleaning.',
  icon: '🚙',
  color: '#55a6e8',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'gr', stage);
    scene(stage, 'workshop');
    const st = el('div', 'gr-stage', root);
    const carBox = el('div', 'gr-car', st);
    el('div', 'gr-lift', st);
    const acts = el('div', 'gr-acts', st);
    const side = el('div', 'gr-side', root);
    const car = loadCar();
    let mud: HTMLCanvasElement | null = null, washing = false, scrub = 0;

    const draw = () => { carBox.querySelector('svg')?.remove(); carBox.insertAdjacentHTML('afterbegin', carSVG(car)); saveCar(car); };
    const wiggle = () => carBox.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px) rotate(-1deg)' }, { transform: 'translateY(0)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.5,1)' });

    function rows() {
      side.innerHTML = '';
      const row = () => el('div', 'gr-row', side);
      const opt = (r: HTMLElement, html: string, sel: boolean, on: () => void) => {
        const b = el('button', 'gr-o' + (sel ? ' sel' : ''), r, html);
        b.addEventListener('click', () => { on(); draw(); rows(); wiggle(); tone(PENTA[Math.floor(rand(2, 9))], 0.18, 'triangle', 0.2); });
        return b;
      };
      const r1 = row();
      BODIES.forEach((_, i) => opt(r1, carSVG({ ...car, body: i, stickers: [], driver: '' }), car.body === i, () => { car.body = i; }));
      const r2 = row();
      BODY_COLORS.forEach(c => { const b = opt(r2, '', car.color === c, () => { car.color = c; }); b.classList.add('gr-c'); b.style.background = c; });
      const r3 = row();
      [0, 1, 2].forEach(i => opt(r3, `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="${i === 2 ? 19 : 15}" fill="#2b2420"/>${i === 1 ? '<path d="M20 10l3 6.5 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1z" fill="#f7d046"/>' : '<circle cx="20" cy="20" r="7" fill="#c9d1db"/>'}</svg>`, car.wheels === i, () => { car.wheels = i; }));
      opt(r3, '<svg viewBox="0 0 40 40"><path d="M10 30 6 14H30L26 30Z" fill="#6b7280"/><rect x="2" y="10" width="36" height="7" rx="3" fill="#2b2f3a"/></svg>', !!car.spoiler, () => { car.spoiler = car.spoiler ? 0 : 1; });
      const r4 = row();
      DRIVERS.slice(0, 5).forEach(d => opt(r4, d, car.driver === d, () => { car.driver = d; speak('Vroom!'); }));
      const r5 = row();
      STICKERS.forEach(s => {
        const b = el('button', 'gr-o gr-st', r5, s);
        b.addEventListener('pointerdown', e => dragSticker(e, s, b));
      });
    }

    // stickers: drag onto the car, tap one on the car to peel it off
    function dragSticker(e: PointerEvent, s: string, from: HTMLElement) {
      e.preventDefault();
      const d = el('div', 'gr-drag', document.body, s);
      const move = (ev: PointerEvent) => { d.style.left = ev.clientX + 'px'; d.style.top = ev.clientY + 'px'; };
      move(e); from.setPointerCapture(e.pointerId); sfx.tap();
      const up = (ev: PointerEvent) => {
        from.removeEventListener('pointermove', move); from.removeEventListener('pointerup', up); from.removeEventListener('pointercancel', up);
        d.remove();
        const p = toCar(ev.clientX, ev.clientY);
        if (p.x > 20 && p.x < 380 && p.y > 50 && p.y < 160 && car.stickers.length < 12) {
          car.stickers.push({ e: s, x: Math.round(p.x), y: Math.round(p.y) });
          draw(); burst(ev.clientX, ev.clientY, undefined, 8); slide(500, 900, 0.15, 'sine', 0.15); buzz(10);
        }
      };
      from.addEventListener('pointermove', move); from.addEventListener('pointerup', up); from.addEventListener('pointercancel', up);
    }
    function toCar(cx: number, cy: number) {
      const r = carBox.getBoundingClientRect();
      return { x: -60 + (cx - r.left) / r.width * 460, y: (cy - r.top) / r.height * 210 };
    }
    carBox.addEventListener('pointerdown', e => {
      if (washing) { scrubAt(e); return; }
      const p = toCar(e.clientX, e.clientY);
      const i = car.stickers.findIndex(s => Math.hypot(s.x - p.x, s.y - p.y) < 24);
      if (i >= 0) { car.stickers.splice(i, 1); draw(); sfx.whoosh(); return; }
      // tap the car: it honks and bounces
      tone(392, 0.25, 'square', 0.06); tone(494, 0.25, 'square', 0.05); wiggle();
    });
    carBox.addEventListener('pointermove', e => { if (washing && e.buttons) scrubAt(e); });

    // washing: mud splats on a canvas over the car; rubbing clears them
    function startWash() {
      if (washing) return;
      washing = true; scrub = 0;
      mud = el('canvas', '', carBox); mud.width = 460; mud.height = 210;
      const m = mud.getContext('2d')!;
      for (let i = 0; i < 26; i++) {
        const x = rand(40, 420), y = rand(60, 170), r = rand(14, 32);
        m.fillStyle = i % 3 ? '#8a5a3b' : '#6e4a2e';
        m.beginPath(); m.arc(x, y, r, 0, 7); m.fill();
        for (let k = 0; k < 4; k++) { m.beginPath(); m.arc(x + rand(-r, r) * 1.2, y + rand(-r, r) * 1.2, rand(4, 9), 0, 7); m.fill(); }
      }
      slide(300, 120, 0.4, 'sawtooth', 0.06); speak('Oh no, mud! Rub it clean!');
    }
    function scrubAt(e: PointerEvent) {
      if (!mud) return;
      const r = carBox.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * 460, y = (e.clientY - r.top) / r.height * 210;
      const m = mud.getContext('2d')!;
      m.globalCompositeOperation = 'destination-out';
      m.beginPath(); m.arc(x, y, 34, 0, 7); m.fill();
      m.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.35) { burst(e.clientX, e.clientY, ['#ffffff', '#cfeefc', '#bfe8fb'], 4); tone(rand(900, 1400), 0.06, 'sine', 0.05); }
      if (++scrub % 12 === 0) {
        const d = m.getImageData(0, 0, 460, 210).data;
        let left = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 30) left++;
        if (left < 120) finishWash();
      }
    }
    function finishWash() {
      mud?.remove(); mud = null; washing = false;
      const r = carBox.getBoundingClientRect();
      for (let k = 0; k < 6; k++) setTimeout(() => burst(r.left + rand(0.1, 0.9) * r.width, r.top + rand(0.2, 0.7) * r.height, ['#ffffff', '#f7d046'], 8), k * 120);
      sfx.sparkle(); speak('Sparkly clean!'); api.reward();
    }

    const wash = el('button', 'gr-big wash', acts, '🧽');
    wash.addEventListener('click', startWash);
    const race = el('button', 'gr-big race', acts, '🏁');
    race.addEventListener('click', () => {
      saveCar(car);
      carBox.classList.add('spin'); slide(120, 500, 0.8, 'sawtooth', 0.06);
      carBox.insertAdjacentHTML('afterbegin', carSVG(car, { flame: true })); carBox.querySelectorAll('svg')[1]?.remove();
      carBox.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-20px)' }, { transform: 'translateX(140vw)' }], { duration: 1000, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' });
      setTimeout(() => api.open('racing'), 1000);
    });
    draw(); rows();
    return () => { saveCar(car); };
  },
};
