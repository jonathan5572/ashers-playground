// Painted backdrops shared by the games, so every screen has depth and a place to be.
// Pure SVG drawn in code; scales to fill any screen, anchored to the bottom.
import { el } from './util';

export type SceneKind = 'meadow' | 'room' | 'kitchen' | 'sea' | 'workshop' | 'playroom' | 'beach';

const css = `
.scene { position:absolute; inset:0; z-index:-1; pointer-events:none; overflow:hidden; }
.scene svg { position:absolute; inset:0; width:100%; height:100%; }
.scene .drift { animation: sc-drift 60s linear infinite; }
.scene .drift.b { animation-duration: 90s; animation-delay: -40s; }
.scene .sway { transform-box: fill-box; transform-origin: 50% 100%; animation: sc-sway 4s ease-in-out infinite; }
.scene .sway.b { animation-delay: -2s; animation-duration: 5s; }
.scene .glow { transform-box: fill-box; transform-origin: center; animation: sc-glow 5s ease-in-out infinite; }
.scene .bob { animation: sc-bob 6s ease-in-out infinite; }
.scene .twinkle { animation: sc-twinkle 3s ease-in-out infinite; }
@keyframes sc-drift { from { transform: translateX(-30%); } to { transform: translateX(110%); } }
@keyframes sc-sway { 0%,100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes sc-glow { 0%,100% { transform: scale(1); opacity:.5; } 50% { transform: scale(1.12); opacity:.25; } }
@keyframes sc-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
@keyframes sc-twinkle { 0%,100% { opacity:.2; } 50% { opacity:.9; } }
`;
let styled = false;

const cloud = (x: number, y: number, s: number, cls = 'drift') =>
  `<g class="${cls}"><g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="18" rx="120" ry="22" fill="#000" opacity=".04"/><path d="M-90 10a40 40 0 0 1 40-40a55 55 0 0 1 100-10a42 42 0 0 1 60 40Z" fill="#fff"/><path d="M-90 10H110a40 40 0 0 1-10 8H-80a30 30 0 0 1-10-8Z" fill="#e6f0f7"/></g></g>`;

function grassTufts(y: number, n: number, col: string) {
  let s = '';
  for (let i = 0; i < n; i++) { const x = (i * 337) % 1600; s += `<path d="M${x} ${y + (i % 3) * 30}q6-26 10 0q4-30 10 0q6-22 10 0" fill="${col}"/>`; }
  return s;
}
function flowers(y: number, n: number) {
  const cols = ['#ef6461', '#f7d046', '#ffffff', '#f28cc0', '#a17be0'];
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (i * 211 + 60) % 1600, yy = y + (i * 47) % 120, c = cols[i % cols.length];
    s += `<g class="sway${i % 2 ? ' b' : ''}"><path d="M${x} ${yy}v22" stroke="#4f9a54" stroke-width="4"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${x + Math.cos(a * Math.PI / 180) * 7}" cy="${yy + Math.sin(a * Math.PI / 180) * 7}" r="6" fill="${c}"/>`).join('')}<circle cx="${x}" cy="${yy}" r="5" fill="#f6a04d"/></g>`;
  }
  return s;
}

const DEFS = `<defs>
<linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc8f0"/><stop offset=".7" stop-color="#cdeefa"/><stop offset="1" stop-color="#f6f9ef"/></linearGradient>
<radialGradient id="sc-sun"><stop offset="0" stop-color="#fff6c2"/><stop offset=".5" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffd23f"/></radialGradient>
<linearGradient id="sc-h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9e29a"/><stop offset="1" stop-color="#8fca78"/></linearGradient>
<linearGradient id="sc-h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd67f"/><stop offset="1" stop-color="#6fb85e"/></linearGradient>
<linearGradient id="sc-h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86c96a"/><stop offset="1" stop-color="#5aa64e"/></linearGradient>
<linearGradient id="sc-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9d2"/><stop offset="1" stop-color="#f3d9bb"/></linearGradient>
<linearGradient id="sc-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a877"/><stop offset="1" stop-color="#b98455"/></linearGradient>
<linearGradient id="sc-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd0ea"/><stop offset=".6" stop-color="#2f9fcf"/><stop offset="1" stop-color="#1f7fb0"/></linearGradient>
<linearGradient id="sc-ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="sc-sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dfa6"/><stop offset="1" stop-color="#e8c47e"/></linearGradient>
<pattern id="sc-paper" width="80" height="80" patternUnits="userSpaceOnUse"><circle cx="20" cy="20" r="5" fill="#f0cfa8"/><circle cx="60" cy="60" r="5" fill="#f0cfa8"/></pattern>
<pattern id="sc-tile" width="90" height="90" patternUnits="userSpaceOnUse"><rect width="90" height="90" fill="#e8f4f1"/><rect x="3" y="3" width="84" height="84" rx="8" fill="#f7fcfb"/></pattern>
<pattern id="sc-peg" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#d9b48a"/><circle cx="30" cy="30" r="5" fill="#b98f63"/></pattern>
</defs>`;

function room(floorTop = 760, extra = '') {
  // a window with sky, curtains, a picture, a rug and floorboards
  let boards = '';
  for (let i = 0; i < 12; i++) boards += `<path d="M${i * 140 - 40} ${floorTop}L${i * 160 - 200} 1000" stroke="#a87445" stroke-width="3" opacity=".5"/>`;
  return `<rect width="1600" height="${floorTop}" fill="url(#sc-wall)"/><rect width="1600" height="${floorTop}" fill="url(#sc-paper)" opacity=".7"/>
  <g transform="translate(1080 150)"><rect x="-14" y="-14" width="328" height="288" rx="18" fill="#fff"/><rect width="300" height="260" rx="10" fill="url(#sc-sky)"/>${cloud(80, 90, .6, '')}<circle cx="230" cy="70" r="34" fill="url(#sc-sun)"/><path d="M0 200q80-50 150-10t150-10v80H0Z" fill="#8fca78"/><path d="M150 0v260M0 130h300" stroke="#fff" stroke-width="12"/>
  <path d="M-40 -30q60 150 20 330h-40V-30Z" fill="#ef8a6a"/><path d="M340 -30q-60 150-20 330h40V-30Z" fill="#ef8a6a"/><rect x="-60" y="-44" width="420" height="20" rx="10" fill="#a06c48"/></g>
  <g transform="translate(240 170)"><rect width="200" height="150" rx="10" fill="#c99b6b"/><rect x="14" y="14" width="172" height="122" rx="6" fill="#bfe6f8"/><path d="M14 136l60-60 40 40 30-30 42 50Z" fill="#6cc070"/><circle cx="150" cy="44" r="16" fill="#f7d046"/></g>
  ${extra}
  <rect y="${floorTop}" width="1600" height="${1000 - floorTop}" fill="url(#sc-floor)"/>${boards}
  <rect y="${floorTop - 18}" width="1600" height="22" fill="#fff" opacity=".85"/><rect y="${floorTop + 2}" width="1600" height="10" fill="#000" opacity=".08"/>`;
}

const SCENES: Record<SceneKind, () => string> = {
  meadow: () => `<rect width="1600" height="1000" fill="url(#sc-sky)"/>
    <circle class="glow" cx="1360" cy="170" r="140" fill="#fff3b0"/><circle cx="1360" cy="170" r="80" fill="url(#sc-sun)"/>
    ${cloud(200, 180, 1)}${cloud(700, 110, .8, 'drift b')}${cloud(1100, 260, .6)}
    <path d="M-50 640Q300 470 700 600T1650 560V1000H-50Z" fill="url(#sc-h1)"/>
    <path d="M-50 720Q400 590 900 700T1650 680V1000H-50Z" fill="url(#sc-h2)"/>
    <g transform="translate(1250 600)"><rect x="-10" y="0" width="20" height="70" fill="#8a5a3b"/><circle cx="0" cy="-20" r="55" fill="#4f9a54"/><circle cx="-30" cy="0" r="36" fill="#5aa64e"/><circle cx="30" cy="5" r="36" fill="#5aa64e"/><circle cx="-14" cy="-36" r="18" fill="#6cc070"/></g>
    <g transform="translate(260 640)"><rect x="-8" y="0" width="16" height="56" fill="#8a5a3b"/><circle cx="0" cy="-16" r="42" fill="#4f9a54"/><circle cx="-10" cy="-30" r="14" fill="#6cc070"/><circle cx="12" cy="-10" r="6" fill="#ef6461"/><circle cx="-18" cy="0" r="6" fill="#ef6461"/></g>
    <path d="M-50 800Q500 720 1000 790T1650 770V1000H-50Z" fill="url(#sc-h3)"/>
    ${grassTufts(820, 18, '#4f9a54')}${flowers(830, 14)}`,
  room: () => room(),
  playroom: () => room(760, `<g transform="translate(40 520)"><rect width="260" height="240" rx="12" fill="#a06c48"/><rect x="14" y="14" width="232" height="100" rx="6" fill="#8a5a3b"/><rect x="14" y="126" width="232" height="100" rx="6" fill="#8a5a3b"/><rect x="30" y="50" width="40" height="64" rx="6" fill="#ef6461"/><rect x="76" y="64" width="30" height="50" rx="6" fill="#55a6e8"/><circle cx="160" cy="88" r="26" fill="#f7d046"/><rect x="30" y="170" width="80" height="56" rx="8" fill="#6cc070"/><path d="M150 226l30-60 30 60Z" fill="#a17be0"/></g>`),
  kitchen: () => `<rect width="1600" height="1000" fill="url(#sc-tile)"/>
    <g transform="translate(160 120)"><rect width="420" height="24" rx="8" fill="#a06c48"/><rect x="20" y="-90" width="60" height="90" rx="12" fill="#f6a04d" opacity=".9"/><rect x="100" y="-70" width="50" height="70" rx="10" fill="#6cc070" opacity=".9"/><rect x="170" y="-100" width="70" height="100" rx="14" fill="#ef6461" opacity=".9"/><circle cx="300" cy="-40" r="40" fill="#fff"/><circle cx="300" cy="-40" r="28" fill="#f7d046"/></g>
    <g transform="translate(1080 130)"><rect x="-14" y="-14" width="328" height="248" rx="18" fill="#fff"/><rect width="300" height="220" rx="10" fill="url(#sc-sky)"/>${cloud(90, 80, .55, '')}<path d="M150 0v220" stroke="#fff" stroke-width="12"/></g>
    <rect y="640" width="1600" height="360" fill="#e0b88a"/><rect y="640" width="1600" height="34" fill="#c99b6b"/><rect y="630" width="1600" height="16" rx="6" fill="#f3e2cb"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${60 + i * 260}" y="700" width="230" height="260" rx="16" fill="#eccba3"/><rect x="${155 + i * 260}" y="730" width="40" height="12" rx="6" fill="#a06c48"/>`).join('')}`,
  sea: () => `<rect width="1600" height="1000" fill="url(#sc-sea)"/>
    ${[200, 520, 900, 1250].map((x, i) => `<path class="twinkle" style="animation-delay:-${i}s" d="M${x} 0l${80 + i * 10} 0l${160} 900l-120 0Z" fill="url(#sc-ray)"/>`).join('')}
    <path d="M-50 860Q400 800 800 850T1650 840V1000H-50Z" fill="url(#sc-sand)"/>
    ${[120, 380, 1180, 1460].map((x, i) => `<path class="sway${i % 2 ? ' b' : ''}" d="M${x} 880q-30-80 0-160q30-80 0-160" stroke="#3fae7a" stroke-width="18" fill="none" stroke-linecap="round"/>`).join('')}
    <circle cx="600" cy="900" r="16" fill="#f28cc0"/><path d="M980 910l20-30 20 30Z" fill="#f6a04d"/><circle cx="1320" cy="905" r="12" fill="#fff" opacity=".8"/>
    ${[300, 700, 1100, 1400].map((x, i) => `<circle class="bob" style="animation-delay:-${i * 1.5}s" cx="${x}" cy="${200 + i * 90}" r="${10 + i * 3}" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/>`).join('')}`,
  workshop: () => `<rect width="1600" height="1000" fill="url(#sc-peg)"/>
    <g opacity=".85"><path d="M200 160h40v120h-40z" fill="#9aa7b8"/><circle cx="220" cy="140" r="30" fill="none" stroke="#9aa7b8" stroke-width="14"/><path d="M1300 150l60 0l-10 140h-40z" fill="#ef6461"/><rect x="1310" y="120" width="40" height="40" rx="6" fill="#6b7280"/><circle cx="420" cy="220" r="50" fill="#f7d046"/><circle cx="420" cy="220" r="18" fill="#d9b48a"/></g>
    <rect y="720" width="1600" height="280" fill="#8a5a3b"/><rect y="700" width="1600" height="40" rx="8" fill="#a06c48"/><rect y="736" width="1600" height="10" fill="#000" opacity=".12"/>`,
  beach: () => `<rect width="1600" height="1000" fill="url(#sc-sky)"/><circle class="glow" cx="1300" cy="180" r="130" fill="#fff3b0"/><circle cx="1300" cy="180" r="70" fill="url(#sc-sun)"/>${cloud(300, 160, .9)}${cloud(900, 120, .7, 'drift b')}
    <path d="M-50 560Q800 520 1650 560V760H-50Z" fill="#4fb5e0"/><path d="M-50 600Q800 570 1650 600" stroke="#fff" stroke-width="6" opacity=".5" fill="none"/>
    <path d="M-50 700Q500 640 1000 700T1650 690V1000H-50Z" fill="url(#sc-sand)"/>`,
};

/** Put a painted backdrop behind a game's content. Returns the backdrop element. */
export function scene(parent: HTMLElement, kind: SceneKind) {
  if (!styled) { styled = true; el('style', '', document.head, css); }
  const wrap = el('div', 'scene');
  parent.style.isolation = 'isolate';
  parent.style.background = 'transparent';
  wrap.innerHTML = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">${DEFS}${SCENES[kind]()}</svg>`;
  parent.prepend(wrap);
  return wrap;
}
