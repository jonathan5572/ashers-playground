import type { Game } from '../types';
import { el, pick, rand, randi, shuffle, burst } from '../util';
import { tone, PENTA, isMuted } from '../audio';

const FRIENDS = ['🐥', '🐞', '🐢', '🐸', '🦔', '🐙', '🦋', '🐟', '🍓', '🍎', '🌼', '⭐'];

const css = `
.ct { position:absolute; inset:0; background: linear-gradient(#e6f4dc, #cfe8bf); }
.ct-field { position:absolute; inset: calc(var(--safe-t) + 84px) 0 22% 0; }
.ct-f { position:absolute; font-size:clamp(56px,11vmin,110px); transform:translate(-50%,-50%); transition: transform .2s; animation: ct-in .5s cubic-bezier(.3,1.5,.5,1) both; }
.ct-f.done { animation: ct-hop .45s ease; filter: drop-shadow(0 0 0 transparent); }
.ct-f .n { position:absolute; left:50%; top:-12%; transform:translateX(-50%); font-size:42%; font-weight:800; color:#fff; background:#4a3f35; border-radius:999px; min-width:1.5em; padding:0 .2em; text-align:center; animation: ct-in .3s both; }
.ct-dots { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 18px); height:18%; display:flex; align-items:center; justify-content:center; gap:clamp(6px,1.4vmin,14px); }
.ct-dot { width:clamp(26px,5vmin,48px); height:clamp(26px,5vmin,48px); border-radius:50%; background:#fff8; border:4px solid #fff; transition: background .2s, transform .2s; }
.ct-dot.on { background:#f6a04d; transform:scale(1.15); }
.ct-big { position:absolute; inset:0; display:grid; place-items:center; font-size:46vmin; font-weight:900; color:#f6a04d; text-shadow: 0 10px 0 #0002; pointer-events:none; }
@keyframes ct-in { from { transform: translate(-50%,-50%) scale(0) } to { transform: translate(-50%,-50%) scale(1) } }
@keyframes ct-hop { 0%,100% { transform: translate(-50%,-50%) } 40% { transform: translate(-50%,-80%) scale(1.15) } }
`;

let voice: SpeechSynthesisVoice | null | undefined;
function say(n: number) {
  if (isMuted() || !('speechSynthesis' in window)) return;
  try {
    if (voice === undefined) {
      const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en') && v.localService);
      voice = vs[0] ?? null;
    }
    if (!voice) return; // only use voices that live on the device (offline)
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(n));
    u.voice = voice; u.rate = 0.9; u.pitch = 1.2; u.volume = 0.8;
    speechSynthesis.speak(u);
  } catch { /* no voice is fine */ }
}

export const counting: Game = {
  id: 'counting',
  icon: '🔢',
  color: '#6cc070',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'ct', stage);
    const field = el('div', 'ct-field', root);
    const dots = el('div', 'ct-dots', root);
    let level = 0, alive = true, recent: number[] = [];
    if ('speechSynthesis' in window) speechSynthesis.getVoices();

    function round() {
      if (!alive) return;
      field.innerHTML = ''; dots.innerHTML = '';
      root.querySelector('.ct-big')?.remove();
      const max = Math.min(10, 3 + level);
      let n = randi(1, max);
      for (let tries = 0; recent.includes(n) && tries < 5; tries++) n = randi(1, max);
      recent = [n, ...recent].slice(0, 2);
      const friend = pick(FRIENDS);
      const dotEls = Array.from({ length: n }, () => el('div', 'ct-dot', dots));
      // spread on a grid
      const cols = n <= 3 ? n : n <= 6 ? 3 : 5;
      const rows = Math.ceil(n / cols);
      const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i)).slice(0, n);
      let counted = 0;
      cells.forEach((cell, i) => {
        const f = el('div', 'ct-f', field, friend);
        f.style.left = ((cell % cols) + 0.5) / cols * 80 + 10 + rand(-3, 3) + '%';
        f.style.top = (Math.floor(cell / cols) + 0.5) / rows * 100 + rand(-4, 4) + '%';
        f.style.animationDelay = i * 80 + 'ms';
        f.addEventListener('pointerdown', () => {
          if (f.classList.contains('done')) {
            f.animate([{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-50%) rotate(-12deg)' }, { transform: 'translate(-50%,-50%) rotate(10deg)' }, { transform: 'translate(-50%,-50%) rotate(0)' }], { duration: 350 });
            return;
          }
          counted++;
          f.classList.add('done');
          el('span', 'n', f, String(counted));
          dotEls[counted - 1].classList.add('on');
          tone(PENTA[counted - 1], 0.4, 'triangle', 0.25);
          say(counted);
          const r = f.getBoundingClientRect();
          burst(r.left + r.width / 2, r.top + r.height / 2, undefined, 8);
          if (counted === n) {
            setTimeout(() => {
              if (!alive) return;
              const big = el('div', 'ct-big', root, String(n));
              big.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
              say(n);
              api.reward();
              level++;
              setTimeout(round, 2400);
            }, 500);
          }
        });
      });
    }
    round();
    return () => { alive = false; try { speechSynthesis.cancel(); } catch { /* */ } };
  },
};
