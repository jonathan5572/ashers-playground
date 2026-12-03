import type { Game } from '../types';
import { scene } from '../scene';
import { el, shuffle, pick, randi, burst, buzz } from '../util';
import { sfx, tone, PENTA, speak } from '../audio';

// A little kitchen: an animal shows an order card, he puts the right toppings on, then serves it.
const PIZZA = { base: 'pizza', toppings: ['🍅', '🍄', '🫑', '🧀', '🫒', '🍍'] };
const CAKE = { base: 'cake', toppings: ['🍓', '🫐', '🍒', '🕯️', '⭐', '🍫'] };
const CUSTOMERS = ['🐻', '🐰', '🦊', '🐼', '🐸', '🐷', '🐯', '🐨'];

const css = `
.kt { position:absolute; inset:0; background: linear-gradient(#fbeee0 0 64%, #e8c9a0 64%); display:grid; grid-template-columns: 30% 1fr; grid-template-rows: 1fr auto; padding: calc(var(--safe-t) + 76px) 14px calc(var(--safe-b) + 12px); gap:10px; }
.kt-left { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
.kt-who { font-size:clamp(60px,13vmin,120px); line-height:1; transition: transform .3s; }
.kt-card { background:#fff; border-radius:20px; padding:10px 14px; box-shadow: var(--shadow); display:flex; flex-direction:column; gap:6px; align-items:center; position:relative; }
.kt-card::before { content:''; position:absolute; top:-14px; left:50%; margin-left:-10px; border:10px solid transparent; border-bottom:6px solid #fff; border-top:0; }
.kt-line { display:flex; align-items:center; gap:4px; font-size:clamp(22px,4.6vmin,38px); line-height:1; flex-wrap:wrap; justify-content:center; }
.kt-line.ok { opacity:.4; }
.kt-plate { display:grid; place-items:center; }
.kt-food { position:relative; border-radius:50%; }
.kt-food.pizza { background: radial-gradient(circle, #e84a3c 0 60%, #f2c26b 61% 100%); box-shadow: 0 10px 0 #0001; }
.kt-food.cake { border-radius: 30px 30px 20px 20px; background: linear-gradient(#fff3f7 0 28%, #f6b8c8 28% 40%, #fff3f7 40% 70%, #f6b8c8 70% 82%, #f9dbe4 82%); box-shadow: 0 10px 0 #0001; }
.kt-fly { position:fixed; z-index:60; transform:translate(-50%,-60%) scale(1.15); pointer-events:none; line-height:1; filter: drop-shadow(0 10px 8px #0004); }
.kt-top { position:absolute; filter: drop-shadow(0 3px 2px #0003); transform:translate(-50%,-50%); font-size:var(--ts); line-height:1; }
.kt-bottom { grid-column: 1 / -1; display:flex; justify-content:center; gap:clamp(8px,2vw,16px); align-items:center; }
.kt-bin { width:clamp(62px,11vmin,96px); aspect-ratio:1; border-radius:24px; background:#fff; box-shadow: var(--shadow); font-size:clamp(34px,6.5vmin,58px); display:grid; place-items:center; }
.kt-bin:active { transform: scale(.9); }
.kt-serve { width:clamp(70px,12vmin,104px); aspect-ratio:1; border-radius:50%; background:#6cc070; box-shadow: inset 0 -6px 0 #0002, 0 5px 0 #0002; display:grid; place-items:center; margin-left:12px; }
.kt-serve svg { width:60%; height:60%; }
@media (orientation: portrait) { .kt { grid-template-columns: 1fr; grid-template-rows: auto 1fr auto; } .kt-left { flex-direction:row; } .kt-bottom { flex-wrap:wrap; } }
`;

export const kitchen: Game = {
  id: 'kitchen',
  name: 'Pizza and cake shop',
  guide: 'An animal shows an order card with pictures, for example 3 tomatoes and 2 mushrooms. He drags each topping from its box at the bottom and drops it onto the pizza or cake. Tap a topping on the food to take it off. Press the green tick to serve; if it does not match, the order card wiggles. Orders get bigger as he gets better. Teaches: counting, matching, following a picture recipe.',
  icon: '🍕',
  color: '#f6923a',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'kt', stage);
    root.style.background = 'transparent'; scene(stage, 'kitchen');
    const left = el('div', 'kt-left', root);
    const plateWrap = el('div', 'kt-plate', root);
    const bottom = el('div', 'kt-bottom', root);
    let level = 0, alive = true;
    try { level = Number(localStorage.getItem('ap-lvl-kitchen') || 0); } catch { /* */ }

    function round() {
      if (!alive) return;
      left.innerHTML = ''; plateWrap.innerHTML = ''; bottom.innerHTML = '';
      const menu = Math.random() < 0.5 ? PIZZA : CAKE;
      const kinds = Math.min(3, 1 + Math.floor(level / 2));
      const maxEach = Math.min(5, 2 + Math.floor(level / 2));
      const order = shuffle(menu.toppings).slice(0, kinds).map(t => ({ t, n: randi(1, maxEach) }));
      const who = el('div', 'kt-who', left, pick(CUSTOMERS));
      const card = el('div', 'kt-card', left);
      const lines = order.map(o => el('div', 'kt-line', card, o.t.repeat(o.n)));
      const size = Math.min(plateWrap.clientWidth * 0.9, plateWrap.clientHeight * 0.95, 420);
      const food = el('div', 'kt-food ' + menu.base, plateWrap);
      food.style.width = size + 'px'; food.style.height = (menu.base === 'cake' ? size * 0.7 : size) + 'px';
      food.style.setProperty('--ts', size * 0.13 + 'px');
      const on: { t: string; node: HTMLElement }[] = [];
      const check = () => order.forEach((o, i) => lines[i].classList.toggle('ok', on.filter(x => x.t === o.t).length === o.n));
      // bins show the order's toppings plus a couple of others
      const bins = shuffle([...new Set([...order.map(o => o.t), ...shuffle(menu.toppings).slice(0, 2)])]);
      bins.forEach((t, i) => {
        const b = el('button', 'kt-bin', bottom, t);
        b.style.touchAction = 'none';
        // drag a topping out of its bin and drop it onto the food
        b.addEventListener('pointerdown', e => {
          e.preventDefault();
          if (on.length >= 24) return;
          const fly = el('div', 'kt-fly', document.body, t);
          const fs = parseFloat(getComputedStyle(food).getPropertyValue('--ts')) || 48;
          fly.style.fontSize = fs * 1.2 + 'px';
          const move = (ev: PointerEvent) => { fly.style.left = ev.clientX + 'px'; fly.style.top = ev.clientY + 'px'; };
          move(e);
          tone(PENTA[(i + 2) % PENTA.length], 0.12, 'sine', 0.15);
          b.setPointerCapture(e.pointerId);
          const drop = (ev: PointerEvent) => {
            b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', drop); b.removeEventListener('pointercancel', drop);
            const r = food.getBoundingClientRect();
            const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
            const onFood = menu.base === 'pizza' ? Math.hypot(x - 0.5, y - 0.5) < 0.48 : x > 0.04 && x < 0.96 && y > 0.02 && y < 0.95;
            if (!onFood) {
              const br = b.getBoundingClientRect();
              fly.animate([{ left: ev.clientX + 'px', top: ev.clientY + 'px' }, { left: br.left + br.width / 2 + 'px', top: br.top + br.height / 2 + 'px', opacity: 0 }], { duration: 300, easing: 'ease-in' }).onfinish = () => fly.remove();
              return;
            }
            fly.remove();
            place(t, x, y, i);
          };
          b.addEventListener('pointermove', move); b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop);
        });
      });
      function place(t: string, x: number, y: number, i: number) {
        const n = el('div', 'kt-top', food, t);
        n.style.left = x * 100 + '%'; n.style.top = y * 100 + '%';
        n.animate([{ transform: 'translate(-50%,-50%) scale(1.5)' }, { transform: 'translate(-50%,-50%) scale(.85)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 300, easing: 'ease-out' });
        const item = { t, node: n };
        on.push(item);
        tone(PENTA[(on.length + i) % PENTA.length], 0.2, 'triangle', 0.2); buzz(8);
        n.addEventListener('pointerdown', () => { n.remove(); on.splice(on.indexOf(item), 1); sfx.whoosh(); check(); });
        check();
      }
      const serve = el('button', 'kt-serve', bottom, '<svg viewBox="0 0 40 40"><path d="M8 21l8 8 16-18" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      let tries = 0;
      serve.addEventListener('click', () => {
        const ok = order.every(o => on.filter(x => x.t === o.t).length === o.n) && on.every(x => order.some(o => o.t === x.t));
        if (!ok) {
          tries++;
          sfx.nope();
          // the customer points at the card
          card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 450 });
          who.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(0)' }], { duration: 450 });
          return;
        }
        serve.disabled = true;
        food.animate([{ transform: 'translateX(0)' }, { transform: `translateX(-${plateWrap.getBoundingClientRect().left - left.getBoundingClientRect().left}px) scale(.4)`, opacity: 0 }], { duration: 700, easing: 'ease-in', fill: 'forwards' });
        setTimeout(() => {
          who.style.transform = 'scale(1.2)';
          speak('Yum!');
          const r = who.getBoundingClientRect();
          burst(r.left + r.width / 2, r.top + r.height / 2);
          api.reward();
          if (tries < 2) level++;
          try { localStorage.setItem('ap-lvl-kitchen', String(level)); } catch { /* */ }
        }, 700);
        setTimeout(round, 2600);
      });
    }
    requestAnimationFrame(round);
    return () => { alive = false; };
  },
};
