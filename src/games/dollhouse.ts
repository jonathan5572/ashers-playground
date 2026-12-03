import type { Game } from '../types';
import { el, pick, buzz } from '../util';
import { sfx, tone, slide, speak, PENTA } from '../audio';
import { loadFriends, personSVG, randomPerson, type Person } from './people';

// A cut-away house with four rooms. Drag the friends he made in the character builder
// around the house, put them to bed, in the bath or on the sofa, and tap everything.
type Pose = '' | 'sleep' | 'bath' | 'sit';
type Item = { e: string; x: number; y: number; size: number; act: string; spot?: { x: number; y: number; pose: Pose }; room?: number; z?: number };
type Who = { p: Person; x: number; y: number; pose: Pose; node: HTMLElement; spot: Item | null; visitor: boolean };

// rooms in % of the house box: 0 bedroom, 1 bathroom, 2 living room, 3 kitchen
const ROOMS = [
  { x: 10, y: 22, w: 40, h: 30 }, { x: 50, y: 22, w: 40, h: 30 },
  { x: 10, y: 52, w: 40, h: 30 }, { x: 50, y: 52, w: 40, h: 30 },
];
const ITEMS: Item[] = [
  // bedroom
  { e: '🛏️', x: 23, y: 52, size: 17, act: 'bed', spot: { x: 30, y: 47, pose: 'sleep' } },
  { e: '🛏️', x: 40, y: 52, size: 13, act: 'bed', spot: { x: 45, y: 48.5, pose: 'sleep' } },
  { e: '🧸', x: 14, y: 52, size: 7, act: 'teddy' },
  { e: '💡', x: 30, y: 30, size: 6, act: 'lamp', room: 0 },
  // bathroom
  { e: '🛁', x: 63, y: 52, size: 17, act: 'bath', spot: { x: 63, y: 54, pose: 'bath' }, z: 4 },
  { e: '🚽', x: 82, y: 52, size: 11, act: 'toilet' },
  { e: '🦆', x: 73, y: 52, size: 5, act: 'duck' },
  { e: '💡', x: 70, y: 30, size: 6, act: 'lamp', room: 1 },
  // living room
  { e: '🛋️', x: 23, y: 82, size: 16, act: 'sofa', spot: { x: 23, y: 80, pose: 'sit' } },
  { e: '📺', x: 42, y: 74, size: 10, act: 'tv' },
  { e: '📻', x: 13, y: 82, size: 7, act: 'radio' },
  { e: '🪴', x: 46, y: 82, size: 7, act: 'plant' },
  { e: '💡', x: 30, y: 60, size: 6, act: 'lamp', room: 2 },
  // kitchen
  { e: '🪑', x: 62, y: 82, size: 11, act: 'chair', spot: { x: 63, y: 80, pose: 'sit' } },
  { e: '🎂', x: 73, y: 76, size: 8, act: 'cake' },
  { e: '🍳', x: 85, y: 72, size: 8, act: 'pan' },
  { e: '🍎', x: 55, y: 66, size: 5, act: 'apple' },
  { e: '💡', x: 70, y: 60, size: 6, act: 'lamp', room: 3 },
  // attic and garden
  { e: '🐦', x: 50, y: 17, size: 6, act: 'bird' },
  { e: '🚪', x: 5, y: 97, size: 13, act: 'door' },
  { e: '🐕', x: 94, y: 97, size: 9, act: 'dog' },
  { e: '📫', x: 80, y: 97, size: 8, act: 'mail' },
];

const css = `
.dh { position:absolute; inset:0; display:grid; place-items:center; padding: calc(var(--safe-t) + 70px) 12px calc(var(--safe-b) + 10px); overflow:hidden;
  background: linear-gradient(#8fd3f4, #d8f1fb 70%, #9fd67f 70%); transition: background 1s; }
.dh.night { background: linear-gradient(#1b2350, #34407a 70%, #3d6b45 70%); }
.dh-house { position:relative; aspect-ratio: 16/9; width: min(100%, calc((100dvh - 100px) * 16 / 9)); container-type: size; touch-action:none; }
.dh-house > svg { position:absolute; inset:0; width:100%; height:100%; }
.dh .win { fill:#bfe8fb; transition: fill 1s; } .dh.night .win { fill:#1d2a5a; }
.dh .moon { opacity:0; transition: opacity 1s; } .dh.night .moon { opacity:1; }
.dh-dark { position:absolute; background:#0b1440; opacity:0; transition: opacity .6s; pointer-events:none; z-index:6; }
.dh.night .dh-dark { opacity:.5; }
.dh.night .dh-dark.lit { opacity:0; }
.dh-glow { position:absolute; pointer-events:none; opacity:0; transition: opacity .6s; z-index:1; background: radial-gradient(circle at 50% 20%, #fff3b0aa, #fff3b000 70%); }
.dh-glow.lit { opacity:1; }
.dh-i { position:absolute; transform: translate(-50%, -100%); line-height:1; background:none; border:none; padding:0; z-index:2; filter: drop-shadow(0 .6cqh 0 #0002); cursor:pointer; }
.dh-i.boing { animation: dh-boing .5s ease; }
.dh-i.on { animation: dh-tv 1s steps(4) infinite; }
@keyframes dh-boing { 0%,100% { transform: translate(-50%,-100%) scale(1) } 30% { transform: translate(-50%,-100%) scale(1.25,.8) } 60% { transform: translate(-50%,-108%) scale(.9,1.15) } }
@keyframes dh-tv { 0% { filter: hue-rotate(0) brightness(1.3) } 100% { filter: hue-rotate(360deg) brightness(1.3) } }
.dh-p { position:absolute; height:24cqh; aspect-ratio: 200/350; transform: translate(-50%, -100%); z-index:3; transition: left .25s, top .25s; touch-action:none; }
.dh-p svg { width:100%; height:100%; display:block; filter: drop-shadow(0 .8cqh 0 #0002); animation: dh-idle 2.4s ease-in-out infinite; transform-origin: 50% 100%; }
.dh-p.drag { transition:none; z-index:9; } .dh-p.drag svg { animation: dh-wig .3s ease-in-out infinite; transform: scale(1.08); }
.dh-p.walk { transition: left 2s linear, top .25s; }
.dh-p.walk svg { animation: dh-walk .35s ease-in-out infinite; }
.dh-p.jump svg { animation: dh-jump .6s ease; }
.dh-p.sleep { transform: translate(-50%, -100%) rotate(-90deg); transform-origin: 50% 100%; z-index:3; }
.dh-p.sleep svg, .dh-p.bath svg, .dh-p.sit svg { animation:none; }
.dh-p.bath { z-index:2; }
.dh-p.sit svg { transform: scaleY(.84); }
@keyframes dh-idle { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.5%) } }
@keyframes dh-wig { 0%,100% { transform: scale(1.08) rotate(-4deg) } 50% { transform: scale(1.08) rotate(4deg) } }
@keyframes dh-walk { 0%,100% { transform: translateY(0) rotate(-3deg) } 50% { transform: translateY(-4%) rotate(3deg) } }
@keyframes dh-jump { 0%,100% { transform: translateY(0) } 40% { transform: translateY(-18%) } }
.dh-fx { position:absolute; pointer-events:none; z-index:10; transform: translate(-50%,-50%); animation: dh-fx 1.4s ease-out forwards; font-size:5cqh; }
@keyframes dh-fx { 0% { opacity:0; transform: translate(-50%,-50%) scale(.5) } 20% { opacity:1; transform: translate(-50%,-80%) scale(1.1) } 100% { opacity:0; transform: translate(-50%,-260%) scale(1) } }
.dh-btns { position:absolute; right: calc(var(--safe-r) + 12px); top: calc(var(--safe-t) + 80px); display:flex; flex-direction:column; gap:12px; z-index:12; }
.dh-btn { width:64px; height:64px; border-radius:50%; border:none; background:#fff; font-size:34px; display:grid; place-items:center; box-shadow: 0 5px 0 #0000001c, 0 10px 16px #4a3f3522; }
.dh-btn:active { transform: scale(.9); }
.dh-hint { position:absolute; z-index:11; pointer-events:none; font-size:7cqh; animation: dh-hint 2s ease-in-out infinite; }
@keyframes dh-hint { 0% { transform: translate(0,0) } 60% { transform: translate(-18cqh,-30cqh) } 100% { transform: translate(-18cqh,-30cqh); opacity:0 } }
@media (max-height: 500px) { .dh-btns { top: calc(var(--safe-t) + 70px); } .dh-btn { width:52px; height:52px; font-size:28px; } }
`;

const HOUSE = `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
<defs>
<pattern id="dh-dots" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cfe3f7"/><circle cx="10" cy="10" r="4" fill="#b7d3f0"/><circle cx="30" cy="30" r="4" fill="#b7d3f0"/></pattern>
<pattern id="dh-tile" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill="#c9eee4"/><rect x="2" y="2" width="40" height="40" rx="6" fill="#dff7f0"/></pattern>
<pattern id="dh-strp" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#fbe1c4"/><rect width="18" height="50" fill="#f6d2ad"/></pattern>
<pattern id="dh-chk" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#fff4c8"/><rect width="30" height="30" fill="#ffeaa0"/><rect x="30" y="30" width="30" height="30" fill="#ffeaa0"/></pattern>
<linearGradient id="dh-roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0604f"/><stop offset="1" stop-color="#b8402f"/></linearGradient>
</defs>
<!-- tree, bushes and lawn -->
<rect x="1470" y="470" width="40" height="280" rx="12" fill="#8a5a3c"/>
<circle cx="1490" cy="430" r="110" fill="#5aa64e"/><circle cx="1440" cy="470" r="70" fill="#6cc070"/><circle cx="1530" cy="380" r="60" fill="#7fcd72"/>
<circle cx="1450" cy="450" r="12" fill="#ef6461"/><circle cx="1530" cy="470" r="12" fill="#ef6461"/><circle cx="1500" cy="380" r="12" fill="#ef6461"/>
<rect x="0" y="738" width="1600" height="162" fill="#8fca78"/>
<rect x="0" y="738" width="1600" height="16" fill="#7bbb66"/>
<path d="M700 900 L760 738 H840 L900 900Z" fill="#e8d3a8"/>
<!-- the walls -->
<rect x="160" y="198" width="640" height="270" fill="url(#dh-dots)"/>
<rect x="800" y="198" width="640" height="270" fill="url(#dh-tile)"/>
<rect x="160" y="468" width="640" height="270" fill="url(#dh-strp)"/>
<rect x="800" y="468" width="640" height="270" fill="url(#dh-chk)"/>
<!-- windows -->
<g><rect x="560" y="250" width="150" height="120" rx="10" class="win"/><circle cx="660" cy="290" r="22" fill="#fff6c2" class="moon"/><rect x="560" y="250" width="150" height="120" rx="10" fill="none" stroke="#fff" stroke-width="12"/><path d="M635 250V370M560 310H710" stroke="#fff" stroke-width="8"/><path d="M548 244h174" stroke="#ef6461" stroke-width="12" stroke-linecap="round"/></g>
<g><rect x="1050" y="520" width="150" height="110" rx="10" class="win"/><rect x="1050" y="520" width="150" height="110" rx="10" fill="none" stroke="#fff" stroke-width="12"/><path d="M1125 520V630" stroke="#fff" stroke-width="8"/><path d="M1040 516h170" stroke="#6cc070" stroke-width="12" stroke-linecap="round"/></g>
<!-- a picture, a rug, a counter, a mirror -->
<rect x="250" y="520" width="110" height="80" rx="6" fill="#fff" stroke="#c9a46a" stroke-width="8"/><path d="M262 590l30-40 25 28 15-16 20 28Z" fill="#6cc070"/><circle cx="335" cy="545" r="9" fill="#f7d046"/>
<ellipse cx="400" cy="728" rx="230" ry="16" fill="#ef6461" opacity=".7"/>
<rect x="1240" y="640" width="200" height="98" fill="#c99b6b"/><rect x="1230" y="630" width="214" height="16" rx="5" fill="#a87a4c"/><circle cx="1290" cy="690" r="7" fill="#7d5236"/><circle cx="1390" cy="690" r="7" fill="#7d5236"/>
<ellipse cx="1300" cy="300" rx="50" ry="62" fill="#e8f8ff" stroke="#c9a46a" stroke-width="8"/>
<!-- floors and outer walls -->
<rect x="150" y="458" width="1300" height="22" fill="#a06c48"/>
<rect x="150" y="728" width="1300" height="22" fill="#8a5a3c"/>
<rect x="150" y="198" width="20" height="552" fill="#c47f55"/><rect x="1430" y="198" width="20" height="552" fill="#c47f55"/>
<rect x="792" y="198" width="16" height="140" fill="#c47f55"/><rect x="792" y="480" width="16" height="100" fill="#c47f55"/>
<!-- roof and attic -->
<path d="M110 215 L800 20 L1490 215 Z" fill="url(#dh-roof)"/>
<path d="M200 190 L800 52 L1400 190Z" fill="#f6d2ad"/>
<path d="M330 170H1270M470 135H1130M620 100H980" stroke="#e7bf96" stroke-width="6"/>
<rect x="110" y="196" width="1380" height="24" rx="10" fill="#9c3a2c"/>
<rect x="1150" y="40" width="60" height="110" fill="#a06c48"/><rect x="1140" y="30" width="80" height="22" rx="6" fill="#8a5a3c"/>
</svg>`;

export const dollhouse: Game = {
  id: 'dollhouse',
  name: 'Doll house',
  guide: 'A cut-away house with a bedroom, bathroom, living room and kitchen. The friends made in Friends (the character builder) live here; with none saved, three surprise friends move in. Drag a friend anywhere in the house. Drop a friend on a bed to sleep, in the bath for bubbles, on the sofa or chair to sit. Tap a friend to make them jump and say hi. Tap things: lamps switch room lights, the TV, radio, toilet, cake, frying pan, teddy, duck, bird, dog and mailbox all do something. The door rings the bell and a new visitor walks in. The sun/moon button turns night on and off; putting someone to bed at night is a little party. The person button opens Friends to make more. Teaches: pretend play, daily routines, storytelling.',
  icon: '🏠',
  color: '#f28cc0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'dh', stage);
    const house = el('div', 'dh-house', root, HOUSE);
    let night = false, interacted = false;
    const lit = [false, false, false, false];
    const darks = ROOMS.map(r => { const d = el('div', 'dh-dark', house); Object.assign(d.style, { left: r.x + '%', top: r.y + '%', width: r.w + '%', height: r.h + '%' }); return d; });
    const glows = ROOMS.map(r => { const d = el('div', 'dh-glow', house); Object.assign(d.style, { left: r.x + '%', top: r.y + '%', width: r.w + '%', height: r.h + '%' }); return d; });
    const fx = (e: string, x: number, y: number, delay = 0) => setTimeout(() => {
      const f = el('span', 'dh-fx', house, e); f.style.left = x + '%'; f.style.top = y + '%'; setTimeout(() => f.remove(), 1500);
    }, delay);

    // furniture
    const items = ITEMS.map(it => ({ ...it }));
    let cakeStep = 0;
    for (const it of items) {
      const b = el('button', 'dh-i', house, it.e);
      Object.assign(b.style, { left: it.x + '%', top: it.y + '%', fontSize: it.size + 'cqh', zIndex: String(it.z ?? 2) });
      b.addEventListener('click', () => {
        interacted = true; b.classList.remove('boing'); void b.offsetWidth; b.classList.add('boing'); buzz(8);
        act(it, b);
      });
    }
    function act(it: Item, b: HTMLElement) {
      const x = it.x, y = it.y - it.size * 0.9;
      switch (it.act) {
        case 'lamp': {
          const r = it.room!; lit[r] = !lit[r]; darks[r].classList.toggle('lit', lit[r]); glows[r].classList.toggle('lit', lit[r]);
          tone(lit[r] ? 880 : 440, 0.12, 'square', 0.08); break;
        }
        case 'teddy': slide(500, 900, 0.2, 'triangle', 0.2); fx('💗', x, y); break;
        case 'duck': slide(900, 600, 0.15, 'square', 0.08); slide(900, 600, 0.15, 'square', 0.08); fx('💛', x, y); break;
        case 'toilet': slide(800, 120, 0.9, 'sine', 0.15); fx('🌀', x, y); break;
        case 'bath': for (let i = 0; i < 5; i++) fx('🫧', x + (i - 2) * 3, y, i * 120); sfx.pop(); break;
        case 'bed': tone(330, 0.5, 'sine', 0.15); fx('💤', x, y); break;
        case 'sofa': case 'chair': sfx.boing(); break;
        case 'tv': b.classList.toggle('on'); if (b.classList.contains('on')) [0, 2, 4, 7].forEach((n, i) => tone(PENTA[n + 2], 0.18, 'square', 0.05, i * 0.1)); break;
        case 'radio': [0, 2, 4, 2, 5, 4].forEach((n, i) => tone(PENTA[n + 3], 0.3, 'triangle', 0.15, i * 0.22)); for (let i = 0; i < 4; i++) fx(pick(['🎵', '🎶']), x + (i % 2 ? 3 : -3), y, i * 300); break;
        case 'plant': fx('🌸', x, y); tone(PENTA[6], 0.4, 'sine', 0.15); break;
        case 'cake': {
          const steps = ['🎂', '🍰', '🍽️']; cakeStep = (cakeStep + 1) % 3; b.textContent = steps[cakeStep];
          if (cakeStep) { slide(300, 200, 0.1, 'square', 0.08); fx('😋', x, y); } else { sfx.sparkle(); fx('✨', x, y); }
          break;
        }
        case 'pan': for (let i = 0; i < 6; i++) tone(rand2(2000, 4000), 0.05, 'sawtooth', 0.02, i * 0.05); fx('♨️', x, y); fx('🍳', x + 2, y, 300); break;
        case 'apple': slide(400, 300, 0.1, 'square', 0.06); fx('🍏', x, y); break;
        case 'bird': [0, 0.12, 0.24].forEach(d => slide(1800, 2400, 0.08, 'sine', 0.1, d)); fx('🎵', x, y); break;
        case 'dog': slide(500, 300, 0.12, 'square', 0.1); slide(500, 300, 0.12, 'square', 0.1, 0.2); fx('🦴', x, y); break;
        case 'mail': sfx.sparkle(); fx('✉️', x, y); break;
        case 'door': doorbell(); break;
      }
    }
    const rand2 = (a: number, b: number) => a + Math.random() * (b - a);

    // the friends
    const people: Who[] = [];
    const saved = loadFriends().slice(-4);
    const start = saved.length >= 2 ? saved : [...saved, ...Array.from({ length: 3 - saved.length }, randomPerson)];
    function place(w: Who) { w.node.style.left = w.x + '%'; w.node.style.top = w.y + '%'; w.node.className = 'dh-p' + (w.pose ? ' ' + w.pose : ''); }
    function addPerson(p: Person, x: number, visitor: boolean) {
      const node = el('div', 'dh-p', house, personSVG(p));
      const w: Who = { p, x, y: 97, pose: '', node, spot: null, visitor };
      people.push(w); place(w); hookDrag(w); return w;
    }
    start.forEach((p, i) => addPerson(p, 22 + i * 14, false));

    function doorbell() {
      tone(659, 0.5, 'sine', 0.25); tone(523, 0.7, 'sine', 0.25, 0.45);
      fx('🔔', 5, 80);
      if (people.length >= 7) { const v = people.find(w => w.visitor && !w.pose) ?? null; if (!v) return; v.node.classList.add('walk'); v.node.style.left = '-10%'; setTimeout(() => v.node.remove(), 2100); people.splice(people.indexOf(v), 1); }
      setTimeout(() => {
        const w = addPerson(randomPerson(), 3, true);
        requestAnimationFrame(() => requestAnimationFrame(() => { w.node.classList.add('walk'); w.x = 14 + Math.random() * 40; w.node.style.left = w.x + '%'; }));
        setTimeout(() => { w.node.classList.remove('walk'); speak(pick(['Hello!', 'Knock knock!', 'Hi everybody!'])); }, 2100);
      }, 900);
    }

    function nearestSpot(x: number, y: number) {
      let best: Item | null = null, bd = 9;
      for (const it of items) {
        if (!it.spot) continue;
        const d = Math.hypot((it.x - x) * 0.6, it.y - it.size * 0.4 - y);
        if (d < bd && !people.some(w => w.spot === it)) { bd = d; best = it; }
      }
      return best;
    }
    function hookDrag(w: Who) {
      let sx = 0, sy = 0, moved = false, pid = -1;
      const pct = (e: PointerEvent) => { const r = house.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }; };
      w.node.addEventListener('pointerdown', e => {
        e.preventDefault(); pid = e.pointerId; w.node.setPointerCapture(pid); sx = e.clientX; sy = e.clientY; moved = false; interacted = true;
      });
      w.node.addEventListener('pointermove', e => {
        if (e.pointerId !== pid) return;
        if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
        if (!moved) { moved = true; w.pose = ''; w.spot = null; w.node.className = 'dh-p drag'; sfx.tap(); }
        const q = pct(e); w.x = Math.max(2, Math.min(98, q.x)); w.y = Math.max(20, Math.min(100, q.y + 10));
        w.node.style.left = w.x + '%'; w.node.style.top = w.y + '%';
      });
      const up = (e: PointerEvent) => {
        if (e.pointerId !== pid) return; pid = -1;
        if (!moved) {
          w.node.classList.remove('jump'); void w.node.offsetWidth; w.node.classList.add('jump');
          if (w.pose === 'sleep') { fx('💤', w.x - 6, w.y - 8); tone(300, 0.4, 'sine', 0.12); }
          else { speak(pick(['Hi!', 'Hello!', 'Yay!', 'Wheee!', 'Hooray!'])); sfx.boing(); }
          return;
        }
        const s = nearestSpot(w.x, w.y - 6);
        if (s && s.spot) {
          w.spot = s; w.pose = s.spot.pose; w.x = s.spot.x; w.y = s.spot.y;
          if (w.pose === 'sleep') { fx('💤', w.x - 6, w.y - 8); slide(400, 250, 0.6, 'sine', 0.15); if (night) goodnight(); }
          else if (w.pose === 'bath') { for (let i = 0; i < 4; i++) fx('🫧', w.x + (i - 1.5) * 3, w.y - 6, i * 150); sfx.pop(); }
          else sfx.boing();
        } else {
          // land on the floor below the finger
          const inside = w.x > 12 && w.x < 88;
          w.y = inside && w.y < 60 ? 52 : inside && w.y < 88 ? 82 : 97;
          if (inside && w.y < 97) w.x = Math.max(13, Math.min(87, w.x));
          tone(PENTA[w.y === 52 ? 7 : w.y === 82 ? 5 : 3], 0.2, 'triangle', 0.15);
        }
        place(w); buzz(10);
      };
      w.node.addEventListener('pointerup', up); w.node.addEventListener('pointercancel', up);
    }

    let lastParty = 0;
    function goodnight() {
      if (Date.now() - lastParty < 8000) return; lastParty = Date.now();
      setTimeout(() => { speak('Good night!'); api.reward(); }, 500);
    }

    // buttons: night and day, make a new friend
    const btns = el('div', 'dh-btns', root);
    const nb = el('button', 'dh-btn', btns, '🌙');
    nb.addEventListener('click', () => {
      night = !night; root.classList.toggle('night', night); nb.textContent = night ? '☀️' : '🌙';
      if (night) { slide(600, 300, 0.6, 'sine', 0.15); speak('Night time!'); } else { slide(300, 700, 0.5, 'sine', 0.15); speak('Good morning!'); people.forEach(w => { if (w.pose === 'sleep') { w.node.classList.remove('jump'); void w.node.offsetWidth; } }); }
      for (const w of people) if (w.pose === 'sleep' && !night) fx('☀️', w.x, w.y - 10);
    });
    const fb = el('button', 'dh-btn', btns, '🧑');
    fb.addEventListener('click', () => { sfx.whoosh(); api.open('people'); });

    // a hint hand dragging from a friend into the house until he touches something
    const hint = el('div', 'dh-hint', house, '👆');
    hint.style.left = '36%'; hint.style.top = '92%';
    const hintTimer = setInterval(() => { if (interacted) { hint.remove(); clearInterval(hintTimer); } }, 300);
    setTimeout(() => speak('Drag your friends into the house!'), 600);
    return () => { clearInterval(hintTimer); };
  },
};
