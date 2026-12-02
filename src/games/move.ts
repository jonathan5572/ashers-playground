import type { Game } from '../types';
import { el, randi, burst, wait } from '../util';
import { sfx, tone, PENTA, speak } from '../audio';
import { personSVG, randomPerson, loadFriends, type Person } from './people';

// Picture-block coding: line up blocks, press play, the friend does them in order.
type BlockId = 'right' | 'left' | 'jump' | 'grow' | 'shrink' | 'spin' | 'wave' | 'sing';
const ICON = (d: string, bg: string) => `<svg viewBox="0 0 48 48"><rect x="2" y="2" width="44" height="44" rx="12" fill="${bg}"/>${d}</svg>`;
const W = 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
const BLOCKS: { id: BlockId; svg: string }[] = [
  { id: 'right', svg: ICON(`<path d="M12 24h22M26 15l9 9-9 9" ${W}/>`, '#55a6e8') },
  { id: 'left', svg: ICON(`<path d="M36 24H14M22 15l-9 9 9 9" ${W}/>`, '#55a6e8') },
  { id: 'jump', svg: ICON(`<path d="M10 36 Q24 0 38 36" ${W}/><path d="M33 30l5 6 3-7" ${W}/>`, '#6cc070') },
  { id: 'spin', svg: ICON(`<path d="M34 16a12 12 0 1 0 3 12" ${W}/><path d="M36 9v8h-8" ${W}/>`, '#a17be0') },
  { id: 'grow', svg: ICON(`<path d="M24 12v24M12 24h24" ${W}/>`, '#f6a04d') },
  { id: 'shrink', svg: ICON(`<path d="M14 24h20" ${W}/>`, '#f6a04d') },
  { id: 'wave', svg: ICON(`<path d="M17 34V18a3 3 0 0 1 6 0v8m0-10a3 3 0 0 1 6 0v10m0-8a3 3 0 0 1 6 0v12c0 6-5 10-10 10s-9-3-11-8l-3-6a3 3 0 0 1 5-3l2 3" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`, '#f28cc0') },
  { id: 'sing', svg: ICON(`<path d="M20 34V14l14-4v20" ${W}/><circle cx="16" cy="34" r="5" fill="#fff"/><circle cx="30" cy="30" r="5" fill="#fff"/>`, '#ef6461') },
];
const svgOf = (id: BlockId) => BLOCKS.find(b => b.id === id)!.svg;

const COLS = 6;
const MAX = 8;

const css = `
.mv { position:absolute; inset:0; background: linear-gradient(#d9f1fb 0 62%, #8fcf7e 62%); }
.mv-world { position:absolute; left:0; right:0; top:calc(var(--safe-t) + 70px); height:48%; }
.mv-col { position:absolute; bottom:-6px; width:calc(100% / ${COLS}); height:12px; display:flex; justify-content:center; }
.mv-col i { width:36px; height:12px; border-radius:50%; background:#0001; }
.mv-star { position:absolute; bottom:6%; width:calc(100% / ${COLS}); text-align:center; font-size:clamp(40px,8vmin,72px); transition: left .3s; animation: mv-twinkle 1.6s ease-in-out infinite; }
@keyframes mv-twinkle { 50% { transform: scale(1.15) rotate(8deg); } }
.mv-me { position:absolute; bottom:0; width:calc(100% / ${COLS}); height:88%; transition: left .6s cubic-bezier(.4,1.3,.6,1); }
.mv-body { position:absolute; inset:0; transform-origin: 50% 100%; transition: transform .5s cubic-bezier(.3,1.5,.5,1); }
.mv-body svg { width:100%; height:100%; }
.mv-body .arm-r { transform-origin: 134px 152px; }
.mv-body.waving .arm-r { animation: mv-wave .7s ease 2; }
@keyframes mv-wave { 0%,100% { transform: rotate(0) } 30% { transform: rotate(-130deg) } 60% { transform: rotate(-95deg) } 85% { transform: rotate(-130deg) } }
.mv-friends { position:absolute; left:calc(var(--safe-l) + 90px); right:calc(var(--safe-r) + 80px); top:calc(var(--safe-t) + 12px); height:60px; display:flex; gap:6px; overflow-x:auto; touch-action:pan-x; }
.mv-f { flex:0 0 auto; width:44px; height:60px; border-radius:12px; background:#fff8; }
.mv-f.sel { background:#fff; box-shadow: 0 0 0 3px #f6a04d; }
.mv-f svg { width:100%; height:100%; }
.mv-code { position:absolute; left:calc(var(--safe-l) + 12px); right:calc(var(--safe-r) + 12px); bottom:calc(var(--safe-b) + 96px); height:84px; display:flex; align-items:center; gap:8px; }
.mv-play { flex:0 0 auto; width:80px; height:80px; border-radius:50%; background:#6cc070; box-shadow: inset 0 -6px 0 #0002, 0 5px 0 #0002; display:grid; place-items:center; }
.mv-play svg { width:40px; height:40px; }
.mv-play.running { background:#f7d046; }
.mv-strip { flex:1; height:76px; background:#ffffffaa; border-radius:22px; display:flex; align-items:center; gap:6px; padding:0 8px; overflow-x:auto; touch-action:pan-x; }
.mv-slot { flex:0 0 auto; width:60px; height:60px; border-radius:14px; border:3px dashed #0002; }
.mv-blk { flex:0 0 auto; width:60px; height:60px; transition: transform .15s; }
.mv-blk svg { width:100%; height:100%; filter: drop-shadow(0 3px 0 #0002); }
.mv-blk.now { transform: translateY(-10px) scale(1.12); }
.mv-pal { position:absolute; left:calc(var(--safe-l) + 12px); right:calc(var(--safe-r) + 12px); bottom:calc(var(--safe-b) + 12px); height:76px; display:flex; justify-content:center; gap:clamp(4px,1.2vw,12px); }
.mv-pal .mv-blk { width:clamp(44px,8.5vw,72px); height:clamp(44px,8.5vw,72px); }
.mv-pal .mv-blk:active { transform: scale(.9); }
`;

export const move: Game = {
  id: 'move',
  name: 'Make my friend move',
  guide: 'Tap the picture blocks at the bottom to line them up (walk right, walk left, jump, spin, grow, shrink, wave, sing), then press the green play button. The friend acts them out in order. Land on the star to win it. Tap a block in the row to remove it. Friends saved in the Character builder show at the top. Teaches: early coding, sequencing, counting steps.',
  icon: '🤸',
  color: '#a17be0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'mv', stage);
    const world = el('div', 'mv-world', root);
    for (let i = 0; i < COLS; i++) { const c = el('div', 'mv-col', world, '<i></i>'); c.style.left = i * 100 / COLS + '%'; }
    const star = el('div', 'mv-star', world, '⭐');
    const me = el('div', 'mv-me', world);
    const body = el('div', 'mv-body', me);
    const friendsRow = el('div', 'mv-friends', root);
    const code = el('div', 'mv-code', root);
    const play = el('button', 'mv-play', code, '<svg viewBox="0 0 40 40"><path d="M12 6 34 20 12 34Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>');
    const strip = el('div', 'mv-strip', code);
    const pal = el('div', 'mv-pal', root);

    let alive = true, running = false;
    let col = 0, size = 1, spin = 0, starCol = 2, wins = 0;
    let program: BlockId[] = [];
    const friends = loadFriends();
    const people: Person[] = friends.length ? friends : [randomPerson(), randomPerson(), randomPerson()];
    let who = 0;

    const place = () => { me.style.left = col * 100 / COLS + '%'; body.style.transform = `scale(${size}) rotate(${spin}deg)`; };
    const drawMe = () => { body.innerHTML = personSVG(people[who]); };
    function newStar() {
      let c = col;
      // further away as he gets better
      const reach = Math.min(COLS - 1, 1 + Math.floor(wins / 2));
      for (let k = 0; k < 10 && c === col; k++) c = Math.max(0, Math.min(COLS - 1, col + randi(-reach, reach)));
      starCol = c;
      star.style.left = c * 100 / COLS + '%';
      star.style.display = '';
    }
    function drawStrip(active = -1) {
      strip.innerHTML = '';
      program.forEach((id, i) => {
        const b = el('button', 'mv-blk' + (i === active ? ' now' : ''), strip, svgOf(id));
        b.addEventListener('click', () => { if (running) return; program.splice(i, 1); sfx.whoosh(); drawStrip(); });
      });
      for (let i = program.length; i < Math.max(4, program.length + 1) && i < MAX; i++) el('div', 'mv-slot', strip);
    }
    function drawFriends() {
      friendsRow.innerHTML = '';
      people.forEach((p, i) => {
        const b = el('button', 'mv-f' + (i === who ? ' sel' : ''), friendsRow, personSVG(p));
        b.addEventListener('click', () => { who = i; sfx.boing(); drawMe(); drawFriends(); });
      });
    }
    BLOCKS.forEach((b, i) => {
      const n = el('button', 'mv-blk', pal, b.svg);
      n.addEventListener('click', () => {
        if (running || program.length >= MAX) return;
        program.push(b.id); tone(PENTA[i + 1], 0.2, 'triangle', 0.2);
        drawStrip();
        strip.scrollLeft = strip.scrollWidth;
      });
    });

    async function run(id: BlockId) {
      switch (id) {
        case 'right': case 'left': {
          const nc = col + (id === 'right' ? 1 : -1);
          if (nc < 0 || nc >= COLS) { sfx.boing(); body.animate([{ transform: body.style.transform }, { transform: `${body.style.transform} translateX(${id === 'right' ? 12 : -12}px)` }, { transform: body.style.transform }], { duration: 300 }); await wait(400); return; }
          col = nc; place(); tone(PENTA[3], 0.15, 'sine', 0.15); tone(PENTA[4], 0.15, 'sine', 0.15, 0.2);
          body.animate([{ translate: '0 0' }, { translate: '0 -6%' }, { translate: '0 0' }, { translate: '0 -6%' }, { translate: '0 0' }], { duration: 600 });
          await wait(700); return;
        }
        case 'jump':
          sfx.boing();
          await me.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-45%)', offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 650, easing: 'ease-in-out' }).finished;
          return;
        case 'spin': spin += 360; place(); sfx.whoosh(); await wait(600); return;
        case 'grow': size = Math.min(1.5, size + 0.25); place(); tone(PENTA[2], 0.15, 'sine', 0.2); tone(PENTA[6], 0.3, 'sine', 0.2, 0.12); await wait(550); return;
        case 'shrink': size = Math.max(0.5, size - 0.25); place(); tone(PENTA[6], 0.15, 'sine', 0.2); tone(PENTA[2], 0.3, 'sine', 0.2, 0.12); await wait(550); return;
        case 'wave': body.classList.add('waving'); speak('Hi!'); await wait(1400); body.classList.remove('waving'); return;
        case 'sing': [0, 2, 4, 7].forEach((n, k) => tone(PENTA[n], 0.3, 'triangle', 0.22, k * 0.18)); await me.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 800 }).finished; return;
      }
    }

    play.addEventListener('click', async () => {
      if (running) return;
      if (!program.length) { sfx.nope(); pal.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-8px)' }, { transform: 'translateY(0)' }], { duration: 300 }); return; }
      running = true; play.classList.add('running');
      for (let i = 0; i < program.length && alive; i++) { drawStrip(i); await run(program[i]); }
      if (!alive) return;
      drawStrip(); running = false; play.classList.remove('running');
      if (col === starCol) {
        const r = star.getBoundingClientRect();
        star.style.display = 'none';
        wins++; api.reward(r.left + r.width / 2, r.top + r.height / 2);
        setTimeout(() => { if (alive) newStar(); }, 1600);
      }
    });

    drawMe(); drawFriends(); place(); newStar(); drawStrip();
    return () => { alive = false; };
  },
};
