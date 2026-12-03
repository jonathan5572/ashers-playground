import type { Game } from '../types';
import { scene } from '../scene';
import { el, pick, burst } from '../util';
import { sfx, tone, PENTA, speak } from '../audio';

// ---------- the parts ----------
const SKIN = ['#f8d9c0', '#eebf98', '#d79c6f', '#b5764a', '#8a5330', '#5e3820'];
const HAIRC = ['#2d2420', '#6b4226', '#e8c36a', '#c4552d', '#b9b4ad', '#55a6e8', '#f28cc0', '#6cc070'];
const CLOTH = ['#ef6461', '#f6a04d', '#f7d046', '#6cc070', '#55a6e8', '#a17be0', '#f28cc0', '#ffffff', '#4a4a5a', '#8a5a3b'];

const HAIR = ['none', 'short', 'curly', 'long', 'pigtails', 'spiky', 'bun', 'swoop'] as const;
const EYES = ['round', 'happy', 'big', 'wink', 'sleepy', 'stars'] as const;
const MOUTH = ['smile', 'grin', 'oh', 'tongue', 'cheeky'] as const;
const TOP = ['tee', 'long', 'stripes', 'star', 'dress', 'overalls'] as const;
const BOTTOM = ['pants', 'shorts', 'skirt', 'spots'] as const;
const SHOES = ['sneakers', 'boots', 'bare', 'flippers'] as const;
const HAT = ['none', 'cap', 'crown', 'party', 'flower', 'beanie', 'chef', 'bunny'] as const;
const EXTRA = ['none', 'glasses', 'shades', 'mustache', 'bowtie', 'cape', 'freckles'] as const;

export type Person = {
  skin: string; hair: typeof HAIR[number]; hairC: string; eyes: typeof EYES[number]; mouth: typeof MOUTH[number];
  top: typeof TOP[number]; topC: string; bottom: typeof BOTTOM[number]; bottomC: string;
  shoes: typeof SHOES[number]; shoesC: string; hat: typeof HAT[number]; hatC: string; extra: typeof EXTRA[number];
};

export function randomPerson(): Person {
  return {
    skin: pick(SKIN), hair: pick(HAIR), hairC: pick(HAIRC), eyes: pick(EYES), mouth: pick(MOUTH),
    top: pick(TOP), topC: pick(CLOTH), bottom: pick(BOTTOM), bottomC: pick(CLOTH), shoes: pick(SHOES), shoesC: pick(CLOTH),
    hat: Math.random() < 0.5 ? 'none' : pick(HAT), hatC: pick(CLOTH), extra: Math.random() < 0.5 ? 'none' : pick(EXTRA),
  };
}

const INK = '#3b302a';

function shade(hex: string, k = 0.82) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`;
}

function hairBack(p: Person) {
  const c = p.hairC;
  switch (p.hair) {
    case 'long': return `<path d="M50 80 Q50 36 100 36 Q150 36 150 80 L156 168 Q100 182 44 168Z" fill="${c}"/>`;
    case 'curly': return Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (1.02 + i * 0.08);
      return `<circle cx="${100 + Math.cos(a) * 52}" cy="${92 + Math.sin(a) * 54}" r="17" fill="${c}"/>`;
    }).join('') + `<circle cx="48" cy="112" r="15" fill="${c}"/><circle cx="152" cy="112" r="15" fill="${c}"/>`;
    case 'pigtails': return `<circle cx="42" cy="98" r="20" fill="${c}"/><circle cx="158" cy="98" r="20" fill="${c}"/>
      <rect x="52" y="88" width="10" height="16" rx="4" fill="#f28cc0"/><rect x="138" y="88" width="10" height="16" rx="4" fill="#f28cc0"/>`;
    case 'bun': return `<circle cx="100" cy="36" r="22" fill="${c}"/>`;
    default: return '';
  }
}

function hairFront(p: Person) {
  const c = p.hairC;
  const cap = `<path d="M51 92 Q48 40 100 40 Q152 40 149 92 Q142 64 100 62 Q58 64 51 92Z" fill="${c}"/>`;
  switch (p.hair) {
    case 'short': case 'long': case 'pigtails': case 'bun': return cap;
    case 'curly': return `<path d="M54 86 Q56 46 100 44 Q144 46 146 86 Q130 66 100 66 Q70 66 54 86Z" fill="${c}"/>`;
    case 'spiky': return `<path d="M52 92 L50 60 L64 66 L66 38 L82 56 L92 30 L104 54 L118 32 L124 58 L140 42 L138 66 L152 62 L148 92 Q140 66 100 64 Q60 66 52 92Z" fill="${c}"/>`;
    case 'swoop': return `<path d="M51 94 Q46 40 104 40 Q152 42 150 88 Q140 58 112 60 Q86 62 70 82 Q60 90 51 94Z" fill="${c}"/>`;
    default: return '';
  }
}

function eyes(p: Person) {
  const L = 82, R = 118, Y = 90;
  const dot = (x: number) => `<circle cx="${x}" cy="${Y}" r="7" fill="${INK}"/><circle cx="${x + 2.5}" cy="${Y - 2.5}" r="2.4" fill="#fff"/>`;
  const arc = (x: number) => `<path d="M${x - 8} ${Y + 2} Q${x} ${Y - 8} ${x + 8} ${Y + 2}" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  switch (p.eyes) {
    case 'round': return dot(L) + dot(R);
    case 'happy': return arc(L) + arc(R);
    case 'big': return [L, R].map(x => `<circle cx="${x}" cy="${Y}" r="12" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${x + 1}" cy="${Y + 1}" r="7.5" fill="${INK}"/><circle cx="${x + 4}" cy="${Y - 2}" r="2.6" fill="#fff"/>`).join('');
    case 'wink': return dot(L) + arc(R);
    case 'sleepy': return [L, R].map(x => `<path d="M${x - 8} ${Y} Q${x} ${Y + 7} ${x + 8} ${Y}" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`).join('');
    case 'stars': return [L, R].map(x => `<path transform="translate(${x} ${Y}) scale(.5)" d="M0 -20 6 -6 20 -6 9 3 13 18 0 9 -13 18 -9 3 -20 -6 -6 -6Z" fill="#f6a04d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`).join('');
  }
}

function mouth(p: Person) {
  switch (p.mouth) {
    case 'smile': return `<path d="M86 110 Q100 123 114 110" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
    case 'grin': return `<path d="M83 107 Q100 108 117 107 Q114 128 100 128 Q86 128 83 107Z" fill="#8c2f39"/><path d="M86 108 H114 V113 Q100 115 86 113Z" fill="#fff"/><ellipse cx="100" cy="123" rx="7" ry="3.5" fill="#f28c9c"/>`;
    case 'oh': return `<ellipse cx="100" cy="116" rx="7" ry="9" fill="#8c2f39"/>`;
    case 'tongue': return `<path d="M86 110 Q100 123 114 110" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M96 116 Q96 128 102 128 Q108 128 107 115Z" fill="#f28c9c"/>`;
    case 'cheeky': return `<path d="M88 114 Q104 118 114 106" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  }
}

function hat(p: Person) {
  const c = p.hatC;
  switch (p.hat) {
    case 'cap': return `<path d="M52 76 Q52 34 100 34 Q148 34 148 76Z" fill="${c}"/><path d="M120 72 Q160 66 172 76 Q150 84 118 80Z" fill="${shade(c)}"/><circle cx="100" cy="35" r="5" fill="${shade(c)}"/>`;
    case 'crown': return `<path d="M60 66 L58 26 L78 46 L100 18 L122 46 L142 26 L140 66Z" fill="#f7d046" stroke="#e0a92b" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="52" r="6" fill="#ef6461"/><circle cx="76" cy="56" r="4" fill="#55a6e8"/><circle cx="124" cy="56" r="4" fill="#6cc070"/>`;
    case 'party': return `<path d="M70 58 L100 -6 L130 58Z" fill="${c}"/><circle cx="92" cy="36" r="4" fill="#fff"/><circle cx="106" cy="20" r="4" fill="#fff"/><circle cx="110" cy="46" r="4" fill="#fff"/><circle cx="100" cy="-8" r="9" fill="#f7d046"/>`;
    case 'flower': return `<g transform="translate(140 56)">${[0, 72, 144, 216, 288].map(a => `<circle cx="${Math.cos(a * Math.PI / 180) * 11}" cy="${Math.sin(a * Math.PI / 180) * 11}" r="9" fill="${c}"/>`).join('')}<circle r="7" fill="#f7d046"/></g>`;
    case 'beanie': return `<path d="M50 78 Q50 30 100 30 Q150 30 150 78Z" fill="${c}"/><rect x="46" y="66" width="108" height="18" rx="9" fill="${shade(c)}"/><circle cx="100" cy="26" r="12" fill="${shade(c, 1.15)}"/>`;
    case 'chef': return `<rect x="66" y="44" width="68" height="28" fill="#fff" stroke="#ddd" stroke-width="2"/><circle cx="74" cy="34" r="18" fill="#fff"/><circle cx="100" cy="24" r="22" fill="#fff"/><circle cx="126" cy="34" r="18" fill="#fff"/>`;
    case 'bunny': return `<ellipse cx="78" cy="22" rx="12" ry="32" fill="#fff" stroke="#e9dcd2" stroke-width="2"/><ellipse cx="78" cy="24" rx="5" ry="22" fill="#f6b8c8"/><ellipse cx="122" cy="22" rx="12" ry="32" fill="#fff" stroke="#e9dcd2" stroke-width="2"/><ellipse cx="122" cy="24" rx="5" ry="22" fill="#f6b8c8"/><path d="M56 60 Q100 30 144 60" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    default: return '';
  }
}

function extra(p: Person, layer: 'back' | 'face' | 'body') {
  if (layer === 'back') return p.extra === 'cape' ? `<path d="M64 146 L136 146 L158 292 Q100 304 42 292Z" fill="#ef6461"/>` : '';
  if (layer === 'body') return p.extra === 'bowtie' ? `<path d="M100 146 L84 136 L84 156Z M100 146 L116 136 L116 156Z" fill="#ef6461"/><circle cx="100" cy="146" r="5" fill="#d94f4c"/>` : '';
  switch (p.extra) {
    case 'glasses': return `<g fill="none" stroke="${INK}" stroke-width="3.5"><circle cx="82" cy="90" r="14"/><circle cx="118" cy="90" r="14"/><path d="M96 90 H104 M68 88 L54 84 M132 88 L146 84"/></g>`;
    case 'shades': return `<path d="M64 80 H96 Q96 102 80 102 Q64 102 64 80Z M104 80 H136 Q136 102 120 102 Q104 102 104 80Z" fill="#2b2b38"/><path d="M96 84 H104 M64 82 L52 80 M136 82 L148 80" stroke="#2b2b38" stroke-width="4"/>`;
    case 'mustache': return `<path d="M100 104 Q88 96 78 104 Q72 112 84 110 Q94 108 100 106 Q106 108 116 110 Q128 112 122 104 Q112 96 100 104Z" fill="${p.hairC === '#e8c36a' ? '#b0864a' : p.hairC}"/>`;
    case 'freckles': return [74, 80, 86, 114, 120, 126].map((x, i) => `<circle cx="${x}" cy="${104 + (i % 2) * 3}" r="1.8" fill="#a0603a"/>`).join('');
    default: return '';
  }
}

function body(p: Person) {
  const s = p.skin, t = p.topC, b = p.bottomC, sh = p.shoesC;
  const out: string[] = [];
  // legs
  const legSkin = p.bottom === 'shorts' || p.bottom === 'skirt' || p.top === 'dress';
  out.push(`<rect x="74" y="222" width="22" height="78" rx="10" fill="${legSkin ? s : b}"/><rect x="104" y="222" width="22" height="78" rx="10" fill="${legSkin ? s : b}"/>`);
  if (p.top !== 'dress') {
    if (p.bottom === 'shorts') out.push(`<path d="M66 214 H134 V252 H104 L100 236 L96 252 H66Z" fill="${b}"/>`);
    else if (p.bottom === 'skirt') out.push(`<path d="M68 214 H132 L144 262 H56Z" fill="${b}"/>`);
    else if (p.bottom === 'spots') out.push(`<rect x="72" y="214" width="56" height="16" fill="${b}"/>` + [[84, 240], [116, 252], [82, 270], [114, 282], [86, 292]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff" opacity=".7"/>`).join(''));
    else out.push(`<rect x="70" y="214" width="60" height="20" fill="${b}"/>`);
  }
  // shoes
  if (p.shoes === 'sneakers') out.push(`<path d="M68 300 H98 Q104 300 104 310 V314 H62 Q60 300 68 300Z" fill="${sh}"/><path d="M102 300 H132 Q140 300 138 314 H96 V310 Q96 300 102 300Z" fill="${sh}"/><rect x="60" y="311" width="46" height="5" rx="2" fill="#fff"/><rect x="94" y="311" width="46" height="5" rx="2" fill="#fff"/>`);
  else if (p.shoes === 'boots') out.push(`<path d="M72 282 H98 V314 H62 Q60 302 72 300Z" fill="${sh}"/><path d="M102 282 H128 V300 Q140 302 138 314 H102Z" fill="${sh}"/>`);
  else if (p.shoes === 'flippers') out.push(`<path d="M86 298 L60 322 Q80 330 98 322 L96 298Z" fill="${sh}"/><path d="M114 298 L140 322 Q120 330 102 322 L104 298Z" fill="${sh}"/>`);
  else out.push(`<ellipse cx="82" cy="305" rx="15" ry="9" fill="${s}"/><ellipse cx="118" cy="305" rx="15" ry="9" fill="${s}"/>`);
  // arms (sleeve then hand)
  const longSleeve = p.top === 'long';
  const arm = (x1: number, x2: number) => `<path d="M${x1} 152 L${x2} 214" stroke="${s}" stroke-width="20" stroke-linecap="round"/>` +
    `<path d="M${x1} 152 L${x1 + (x2 - x1) * (longSleeve ? 0.95 : 0.4)} ${152 + 62 * (longSleeve ? 0.95 : 0.4)}" stroke="${p.top === 'overalls' ? '#fff' : t}" stroke-width="22" stroke-linecap="round"/>` +
    `<circle cx="${x2}" cy="216" r="12" fill="${s}"/>`;
  out.push(`<g class="arm-l">${arm(66, 46)}</g><g class="arm-r">${arm(134, 154)}</g>`);
  // torso
  if (p.top === 'dress') {
    out.push(`<path d="M70 140 H130 L150 262 H50Z" fill="${t}"/><path d="M58 236 H142" stroke="#fff" stroke-width="5" opacity=".6"/>`);
  } else if (p.top === 'overalls') {
    out.push(`<rect x="64" y="138" width="72" height="84" rx="20" fill="#fff"/><path d="M72 172 H128 V222 H72Z" fill="${t}"/><path d="M74 140 L80 176 M126 140 L120 176" stroke="${t}" stroke-width="9" stroke-linecap="round"/><circle cx="82" cy="180" r="4" fill="#f7d046"/><circle cx="118" cy="180" r="4" fill="#f7d046"/>`);
  } else {
    out.push(`<rect x="64" y="138" width="72" height="84" rx="20" fill="${t}"/>`);
    if (p.top === 'stripes') out.push(`<g clip-path="url(#torso)">${[156, 176, 196, 216].map(y => `<rect x="60" y="${y}" width="80" height="9" fill="#fff" opacity=".75"/>`).join('')}</g>`);
    if (p.top === 'star') out.push(`<path transform="translate(100 180) scale(.9)" d="M0 -20 6 -6 20 -6 9 3 13 18 0 9 -13 18 -9 3 -20 -6 -6 -6Z" fill="${t === '#f7d046' ? '#fff' : '#f7d046'}"/>`);
  }
  return out.join('');
}

export function personSVG(p: Person, viewBox = '0 -20 200 350', cls = '') {
  return `<svg class="${cls}" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="torso"><rect x="64" y="138" width="72" height="84" rx="20"/></clipPath></defs>
  ${extra(p, 'back')}
  ${hairBack(p)}
  <g class="body">${body(p)}${extra(p, 'body')}</g>
  <rect x="88" y="126" width="24" height="18" fill="${shade(p.skin, 0.92)}"/>
  <g class="head">
    <circle cx="50" cy="96" r="11" fill="${p.skin}"/><circle cx="150" cy="96" r="11" fill="${p.skin}"/>
    <circle cx="100" cy="92" r="50" fill="${p.skin}"/>
    <circle cx="70" cy="108" r="8" fill="#f28c9c" opacity=".45"/><circle cx="130" cy="108" r="8" fill="#f28c9c" opacity=".45"/>
    ${eyes(p)}${mouth(p)}${extra(p, 'face')}${hairFront(p)}${hat(p)}
  </g></svg>`;
}

// ---------- the builder screen ----------
type Cat = {
  icon: string; view: string;
  rows: { key: keyof Person; options: readonly string[]; color?: boolean }[];
};
const CATS: Cat[] = [
  { icon: '🖐️', view: '20 20 160 150', rows: [{ key: 'skin', options: SKIN, color: true }] },
  { icon: '💇', view: '20 -10 160 150', rows: [{ key: 'hair', options: HAIR }, { key: 'hairC', options: HAIRC, color: true }] },
  { icon: '👀', view: '50 60 100 75', rows: [{ key: 'eyes', options: EYES }, { key: 'mouth', options: MOUTH }] },
  { icon: '👕', view: '30 125 140 145', rows: [{ key: 'top', options: TOP }, { key: 'topC', options: CLOTH, color: true }] },
  { icon: '👖', view: '40 205 120 120', rows: [{ key: 'bottom', options: BOTTOM }, { key: 'bottomC', options: CLOTH, color: true }] },
  { icon: '👟', view: '50 270 100 60', rows: [{ key: 'shoes', options: SHOES }, { key: 'shoesC', options: CLOTH, color: true }] },
  { icon: '🎩', view: '20 -25 160 140', rows: [{ key: 'hat', options: HAT }, { key: 'hatC', options: CLOTH, color: true }] },
  { icon: '✨', view: '30 30 140 260', rows: [{ key: 'extra', options: EXTRA }] },
];

const css = `
.pb { position:absolute; inset:0; display:grid; grid-template-columns: 42% 1fr; background:#f4e7d0; }
.pb-stage { position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; padding: calc(var(--safe-t) + 76px) 8px calc(var(--safe-b) + 8px); }
.pb-me { flex:1; min-height:0; width:100%; position:relative; }
.pb-me svg { position:absolute; inset:0; width:100%; height:100%; filter: drop-shadow(0 10px 0 #0001); }
.pb-me.jump svg { animation: pb-jump .6s ease; }
.pb-me svg .arm-r { transform-origin: 134px 152px; }
.pb-me.jump svg .arm-r { animation: pb-wave .6s ease; }
@keyframes pb-jump { 0%,100% { transform: translateY(0) } 35% { transform: translateY(-9%) scale(1.03) } }
@keyframes pb-wave { 0%,100% { transform: rotate(0) } 30% { transform: rotate(-120deg) } 60% { transform: rotate(-90deg) } 80% { transform: rotate(-125deg) } }
.pb-actions { position:absolute; right:10px; bottom:calc(var(--safe-b) + 84px); display:flex; flex-direction:column; gap:12px; z-index:2; }
.pb-act { width:64px; height:64px; border-radius:50%; background:#fff; font-size:34px; display:grid; place-items:center; box-shadow:var(--shadow); }
.pb-act:active { transform: scale(.9); }
.pb-friends { display:flex; gap:6px; margin-top:8px; height:64px; flex:0 0 auto; align-self:stretch; margin-right:80px; overflow-x:auto; touch-action: pan-x; max-width:100%; }
.pb-friend { flex:0 0 auto; width:46px; height:64px; background:#fff8; border-radius:12px; }
.pb-friend svg { width:100%; height:100%; }
.pb-panel { display:flex; flex-direction:column; padding: calc(var(--safe-t) + 84px) calc(var(--safe-r) + 14px) calc(var(--safe-b) + 12px) 6px; min-height:0; }
.pb-tabs { display:flex; gap:8px; flex-wrap:wrap; }
.pb-tab { width:clamp(46px,7.5vmin,68px); height:clamp(46px,7.5vmin,68px); border-radius:18px; background:#fff8; font-size:clamp(24px,4vmin,36px); display:grid; place-items:center; }
.pb-tab.sel { background:#fff; box-shadow: var(--shadow); transform: translateY(-3px); }
.pb-opts { flex:1; min-height:0; overflow-y:auto; touch-action: pan-y; margin-top:12px; display:flex; flex-direction:column; gap:12px; }
.pb-row { display:flex; flex-wrap:wrap; gap:clamp(8px,1.4vmin,14px); }
.pb-o { width:clamp(64px,12vmin,110px); aspect-ratio:1; border-radius:22px; background:#fff; box-shadow: 0 4px 0 #0001; overflow:hidden; }
.pb-o svg { width:100%; height:100%; }
.pb-o.sel { box-shadow: 0 0 0 5px #f6a04d; }
.pb-c { width:clamp(46px,8vmin,70px); aspect-ratio:1; border-radius:50%; box-shadow: inset 0 -5px 0 #0002, 0 3px 0 #0001; }
.pb-c.sel { box-shadow: 0 0 0 5px #fff, 0 0 0 9px #f6a04d; }
@media (orientation: portrait) {
  .pb { grid-template-columns: 1fr; grid-template-rows: 50% 1fr; }
  .pb-friends { height:54px; } .pb-friend { width:38px; height:54px; }
  .pb-actions { bottom: 72px; } .pb-act { width:56px; height:56px; font-size:28px; }
  .pb-stage { padding-top: calc(var(--safe-t) + 70px); }
  .pb-panel { padding: 6px 14px calc(var(--safe-b) + 12px); }
}
`;

const SAVE_KEY = 'ap-people';
export function loadFriends(): Person[] {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); } catch { return []; }
}
const HELLOS = ['Hi!', 'Hello!', 'Hooray!', 'Yay!', 'Hi there!', 'Wheee!'];

export const people: Game = {
  id: 'people',
  name: 'Character builder',
  guide: 'Tap the picture buttons on the right to change skin, hair, face, clothes, shoes, hats and extras. The dice makes a surprise person, the heart saves them as a friend (they appear in the row below and in Make my friend move). Tap the person to make them wave. Teaches: choices, describing people, creativity.',
  icon: '🧑',
  color: '#f6a04d',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'pb', stage);
    root.style.background = 'transparent'; scene(stage, 'room');
    const left = el('div', 'pb-stage', root);
    const me = el('div', 'pb-me', left);
    const actions = el('div', 'pb-actions', left);
    const friendsRow = el('div', 'pb-friends', left);
    const panel = el('div', 'pb-panel', root);
    const tabs = el('div', 'pb-tabs', panel);
    const opts = el('div', 'pb-opts', panel);
    let p = randomPerson();
    let cat = 0, changes = 0;
    let friends: Person[] = [];
    try { friends = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); } catch { friends = []; }

    const drawMe = () => { me.innerHTML = personSVG(p); };
    const jump = () => { me.classList.remove('jump'); void me.offsetWidth; me.classList.add('jump'); };

    function drawOpts() {
      opts.innerHTML = '';
      const c = CATS[cat];
      c.rows.forEach(row => {
        const r = el('div', 'pb-row', opts);
        row.options.forEach((o, i) => {
          const sel = p[row.key] === o;
          if (row.color) {
            const b = el('button', 'pb-c' + (sel ? ' sel' : ''), r);
            b.style.background = o;
            b.addEventListener('click', () => choose(row.key, o, i));
          } else {
            const preview = { ...p, [row.key]: o } as Person;
            const b = el('button', 'pb-o' + (sel ? ' sel' : ''), r, personSVG(preview, c.view));
            b.addEventListener('click', () => choose(row.key, o, i));
          }
        });
      });
    }
    function choose(key: keyof Person, val: string, i: number) {
      (p as any)[key] = val;
      tone(PENTA[(i + cat) % PENTA.length], 0.3, 'triangle', 0.22);
      drawMe(); drawOpts(); jump();
      changes++;
      if (changes % 12 === 0) api.reward();
    }
    CATS.forEach((c, i) => {
      const t = el('button', 'pb-tab' + (i === 0 ? ' sel' : ''), tabs, c.icon);
      t.addEventListener('click', () => {
        cat = i; sfx.tap();
        tabs.querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
        t.classList.add('sel');
        drawOpts();
      });
    });

    const dice = el('button', 'pb-act', actions, '🎲');
    dice.addEventListener('click', () => { p = randomPerson(); sfx.whoosh(); drawMe(); drawOpts(); jump(); });
    const save = el('button', 'pb-act', actions, '❤️');
    save.addEventListener('click', () => {
      friends.unshift({ ...p });
      friends = friends.slice(0, 16);
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(friends)); } catch { /* */ }
      const r = save.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, ['#ef6461', '#f28cc0', '#fff']);
      sfx.sparkle(); drawFriends(); jump();
      api.reward();
    });
    function drawFriends() {
      friendsRow.innerHTML = '';
      friends.forEach(f => {
        const b = el('button', 'pb-friend', friendsRow, personSVG(f));
        b.addEventListener('click', () => { p = { ...f }; sfx.boing(); drawMe(); drawOpts(); jump(); });
      });
    }
    me.addEventListener('click', () => { jump(); sfx.boing(); speak(pick(HELLOS)); });

    drawMe(); drawOpts(); drawFriends();
    return () => {};
  },
};
