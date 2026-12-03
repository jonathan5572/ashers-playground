import type { Game } from '../types';
import { el, burst } from '../util';
import { sfx, tone, slide, PENTA } from '../audio';

// A coloring book: turn the pages, pick a paint pot, color with a crayon or tap to fill.
// All pages are our own simple line drawings, 1000 x 750.
const P = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 750"><g fill="none" stroke="#2b2420" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const petals = (cx: number, cy: number, n: number, rx: number, ry: number, d: number) =>
  Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${cy - d}" rx="${rx}" ry="${ry}" transform="rotate(${i * 360 / n} ${cx} ${cy})"/>`).join('');
const rays = (cx: number, cy: number, r1: number, r2: number, n = 8) =>
  Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n; return `<path d="M${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}L${cx + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}"/>`; }).join('');

const PAGES = [
  // house with sun and cloud
  P(`<path d="M0 640H1000"/><rect x="310" y="350" width="380" height="290"/><path d="M280 355 500 170 720 355Z"/><rect x="450" y="500" width="100" height="140" rx="10"/><rect x="345" y="400" width="80" height="70"/><rect x="575" y="400" width="80" height="70"/><path d="M385 400V470M345 435H425M615 400V470M575 435H655"/><rect x="600" y="210" width="50" height="90"/>
     <circle cx="150" cy="140" r="65"/>${rays(150, 140, 85, 125)}<path d="M720 150a45 45 0 0 1 80-30a55 55 0 0 1 100 20a40 40 0 0 1 0 80H730a40 40 0 0 1-10-70Z"/><path d="M80 640c0-60 60-60 60 0M880 640c0-70 70-70 70 0"/>`),
  // car
  P(`<path d="M0 620H1000"/><path d="M130 520V440Q130 410 165 405L300 395 380 290Q395 270 425 270H640Q670 270 690 295L770 395 850 410Q880 418 880 450V520Q880 545 855 545H155Q130 545 130 520Z"/><path d="M330 395 405 300H520V395ZM560 300H640Q655 300 665 315L725 395H560Z"/><circle cx="290" cy="545" r="70"/><circle cx="290" cy="545" r="28"/><circle cx="720" cy="545" r="70"/><circle cx="720" cy="545" r="28"/><path d="M845 450h30M140 455h25"/>`),
  // fish
  P(`<ellipse cx="460" cy="380" rx="260" ry="170"/><path d="M710 380 900 230V530Z"/><circle cx="330" cy="340" r="34"/><circle cx="320" cy="335" r="10"/><path d="M290 450q30 20 60 0"/><path d="M430 215Q520 120 610 230"/><path d="M450 300q40 80 0 160M540 300q40 80 0 160"/><circle cx="160" cy="200" r="30"/><circle cx="110" cy="110" r="20"/><circle cx="200" cy="80" r="14"/><path d="M0 700q60-40 120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0"/>`),
  // cat
  P(`<circle cx="500" cy="400" r="230"/><path d="M320 260 300 90 450 180M680 260 700 90 550 180"/><path d="M335 220 325 140 400 190M665 220 675 140 600 190"/><ellipse cx="410" cy="370" rx="40" ry="55"/><ellipse cx="590" cy="370" rx="40" ry="55"/><path d="M470 450H530L500 485Z"/><path d="M500 485q-30 50-70 25M500 485q30 50 70 25"/><path d="M380 470H220M385 500 230 530M620 470H780M615 500 770 530"/><circle cx="420" cy="355" r="12"/><circle cx="600" cy="355" r="12"/>`),
  // dinosaur
  P(`<path d="M0 660H1000"/><path d="M220 470Q230 320 420 320Q560 320 610 380L700 300Q720 180 790 160Q860 150 870 210Q875 260 820 270L760 280 690 470Q650 520 560 530L540 640H480L470 535H360L350 640H290L285 520Q200 520 120 600Q90 620 100 580Q140 500 220 470Z"/><circle cx="815" cy="205" r="12"/><path d="M840 240q-20 15-40 5"/><path d="M330 320 360 260 400 318M420 318 460 250 500 325M520 333 560 270 585 360"/><circle cx="430" cy="420" r="30"/><circle cx="520" cy="450" r="22"/><circle cx="340" cy="440" r="20"/>`),
  // flower and bee
  P(`<path d="M0 680H1000"/><path d="M500 360V680"/><path d="M500 560Q400 470 340 520Q420 600 500 590M500 620Q600 540 660 590Q580 660 500 650"/>${petals(500, 260, 8, 50, 85, 120)}<circle cx="500" cy="260" r="70"/>
     <ellipse cx="800" cy="200" rx="60" ry="42"/><path d="M780 160v80M820 162v76"/><ellipse cx="785" cy="140" rx="30" ry="45" transform="rotate(-25 785 140)"/><ellipse cx="830" cy="140" rx="30" ry="45" transform="rotate(25 830 140)"/><circle cx="745" cy="190" r="8"/><path d="M180 680q-10-80 30-120M230 680q0-60 40-80"/>`),
  // rocket and planet
  P(`<path d="M500 80Q620 200 610 420H390Q380 200 500 80Z"/><circle cx="500" cy="260" r="50"/><path d="M390 330 300 460 390 440ZM610 330 700 460 610 440Z"/><path d="M420 420H580L560 470H440Z"/><path d="M450 480Q500 620 550 480Z"/><path d="M390 400H610"/>
     <circle cx="160" cy="560" r="90"/><ellipse cx="160" cy="560" rx="160" ry="35" transform="rotate(-15 160 560)"/><path d="M820 120l15 35 38 3-29 24 9 37-33-20-33 20 9-37-29-24 38-3z"/><path d="M850 520l10 24 26 2-20 17 6 25-22-13-22 13 6-25-20-17 26-2z"/><path d="M180 140l10 24 26 2-20 17 6 25-22-13-22 13 6-25-20-17 26-2z"/>`),
  // butterfly
  P(`<path d="M500 230Q400 60 230 120Q130 170 200 300Q260 380 480 360Z"/><path d="M500 230Q600 60 770 120Q870 170 800 300Q740 380 520 360Z"/><path d="M480 380Q300 380 260 500Q250 600 350 600Q440 590 490 430Z"/><path d="M520 380Q700 380 740 500Q750 600 650 600Q560 590 510 430Z"/><ellipse cx="500" cy="380" rx="28" ry="190"/><path d="M490 200Q450 110 400 90M510 200Q550 110 600 90"/><circle cx="300" cy="220" r="40"/><circle cx="700" cy="220" r="40"/><circle cx="350" cy="510" r="30"/><circle cx="650" cy="510" r="30"/>`),
  // train
  P(`<path d="M0 640H1000"/><rect x="460" y="360" width="400" height="200" rx="12"/><rect x="640" y="230" width="220" height="140" rx="10"/><rect x="680" y="260" width="140" height="80" rx="8"/><rect x="500" y="250" width="70" height="110"/><path d="M480 250H590"/><path d="M860 470 930 560H860Z"/><circle cx="560" cy="580" r="55"/><circle cx="760" cy="580" r="55"/><circle cx="560" cy="580" r="18"/><circle cx="760" cy="580" r="18"/>
     <rect x="100" y="420" width="320" height="140" rx="12"/><circle cx="180" cy="590" r="40"/><circle cx="340" cy="590" r="40"/><path d="M420 500H460"/><circle cx="530" cy="190" r="35"/><circle cx="480" cy="120" r="45"/><circle cx="400" cy="60" r="38"/>`),
  // ice cream
  P(`<path d="M360 430 500 720 640 430Z"/><path d="M390 490 600 610M425 565 560 640M610 490 400 610M575 565 440 640"/><circle cx="430" cy="380" r="95"/><circle cx="570" cy="380" r="95"/><circle cx="500" cy="250" r="100"/><path d="M500 150q-10-50 30-70"/><circle cx="535" cy="85" r="30"/><path d="M440 230l10 10M540 210l10 10M480 300l10 10"/>`),
  // tree and bird
  P(`<path d="M0 670H1000"/><path d="M440 670V430H560V670"/><path d="M500 430 420 360M520 450 600 380"/><circle cx="380" cy="300" r="120"/><circle cx="620" cy="300" r="120"/><circle cx="500" cy="200" r="140"/><circle cx="430" cy="250" r="20"/><circle cx="580" cy="230" r="20"/><circle cx="520" cy="330" r="20"/><circle cx="650" cy="340" r="20"/>
     <ellipse cx="820" cy="560" rx="70" ry="50"/><circle cx="880" cy="500" r="40"/><path d="M915 495 950 505 915 515"/><circle cx="890" cy="490" r="7"/><path d="M790 545q30-40 60 0"/><path d="M820 610v60M845 605v65"/><path d="M80 670q20-60 60-80q-10 40 10 80"/>`),
  // boat on the sea
  P(`<path d="M150 470H850L760 600H240Z"/><path d="M490 470V100"/><path d="M490 120 760 440H490Z"/><path d="M470 160 250 440H470Z"/><path d="M490 100 580 120 490 140"/><circle cx="320" cy="530" r="22"/><circle cx="500" cy="530" r="22"/><circle cx="680" cy="530" r="22"/><path d="M0 620q50-30 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0M0 690q50-30 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0"/><circle cx="860" cy="130" r="60"/><path d="M80 160q30-30 60 0q30-30 60 0"/>`),
];

const PAINTS = ['#ef6461', '#f6a04d', '#f7d046', '#6cc070', '#2f9e6a', '#55a6e8', '#2f5fb3', '#a17be0', '#f28cc0', '#9a6b43', '#2b2420', '#ffffff'];
type Tool = 'crayon' | 'fill' | 'erase';
const TOOL_SVG: Record<Tool, string> = {
  crayon: '<svg viewBox="0 0 48 48"><path d="M10 38 30 8 40 14 20 44 8 46Z" fill="var(--pc)" stroke="#4a3f35" stroke-width="2.5" stroke-linejoin="round"/><path d="M10 38 20 44" stroke="#4a3f35" stroke-width="2.5"/><path d="M26 14 36 20" stroke="#fff8" stroke-width="3"/></svg>',
  fill: '<svg viewBox="0 0 48 48"><path d="M8 20 22 6 38 22 24 36Z" fill="#fff" stroke="#4a3f35" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 20 24 36 38 22Z" fill="var(--pc)"/><path d="M40 28q4 8 0 10q-4-2 0-10Z" fill="var(--pc)" stroke="#4a3f35" stroke-width="2"/></svg>',
  erase: '<svg viewBox="0 0 48 48"><rect x="10" y="14" width="28" height="20" rx="5" fill="#f28cc0" transform="rotate(-25 24 24)"/><rect x="10" y="14" width="11" height="20" rx="4" fill="#fff" transform="rotate(-25 24 24)"/></svg>',
};

const css = `
.cb { position:absolute; inset:0; background:#e9dcc3; display:flex; align-items:center; justify-content:center; gap:14px; padding: calc(var(--safe-t) + 74px) calc(var(--safe-r) + 12px) calc(var(--safe-b) + 12px) calc(var(--safe-l) + 12px); }
.cb-book { position:relative; flex:1; height:100%; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; }
.cb-page { position:relative; background:#fff; border-radius:14px; box-shadow: 0 8px 0 #0001, -8px 0 0 #f4ecdd inset; touch-action:none; overflow:hidden; }
.cb-page canvas { position:absolute; inset:0; width:100%; height:100%; }
.cb-page canvas.art { pointer-events:none; }
.cb-page.turn-l { animation: cb-l .35s ease; } .cb-page.turn-r { animation: cb-r .35s ease; }
@keyframes cb-l { 0% { transform: translateX(0); opacity:1 } 45% { transform: translateX(-30%) rotateY(30deg); opacity:0 } 55% { transform: translateX(30%); opacity:0 } 100% { transform: none; opacity:1 } }
@keyframes cb-r { 0% { transform: translateX(0); opacity:1 } 45% { transform: translateX(30%) rotateY(-30deg); opacity:0 } 55% { transform: translateX(-30%); opacity:0 } 100% { transform: none; opacity:1 } }
.cb-nav { display:flex; align-items:center; gap:14px; }
.cb-arrow { width:64px; height:56px; border-radius:28px; background:#fff; box-shadow: var(--shadow); display:grid; place-items:center; }
.cb-arrow svg { width:30px; height:30px; }
.cb-arrow:active { transform: scale(.9); }
.cb-dots { display:flex; gap:7px; }
.cb-dots i { width:12px; height:12px; border-radius:50%; background:#0002; }
.cb-dots i.on { background:#4a3f35; }
.cb-side { flex:0 0 auto; display:grid; grid-template-columns: repeat(2, auto); gap:9px; align-content:center; background:#fffaf0; padding:12px; border-radius:24px; box-shadow: var(--shadow); max-height:100%; }
.cb-c { width:clamp(40px,7vmin,60px); aspect-ratio:1; border-radius:50%; box-shadow: inset 0 -5px 0 #0002, 0 0 0 2px #0001; transition: transform .12s; }
.cb-c.sel { transform: scale(1.12); box-shadow: inset 0 -5px 0 #0002, 0 0 0 4px #fff, 0 0 0 7px #4a3f35; }
.cb-t { width:clamp(40px,7vmin,60px); aspect-ratio:1; border-radius:16px; background:#efe3cc; display:grid; place-items:center; }
.cb-t svg { width:86%; height:86%; }
.cb-t.sel { background:#fff; box-shadow: 0 0 0 4px #4a3f35; }
.cb-t.clear { background:#ef6461; }
.cb-gap { grid-column: 1 / -1; height:2px; background:#0001; margin:2px 0; }
@media (orientation: landscape) and (max-height: 520px) { .cb-side { grid-template-columns: repeat(4, auto); gap:6px; padding:8px; } .cb-c, .cb-t { width:38px; } .cb { padding-top: calc(var(--safe-t) + 12px); padding-left: calc(var(--safe-l) + 84px); } }
@media (orientation: portrait) { .cb { flex-direction:column; } .cb-side { grid-template-columns: repeat(8, auto); } .cb-gap { display:none; } }
`;

const W = 1000, H = 750;

export const coloring: Game = {
  id: 'coloring',
  name: 'Coloring book',
  guide: 'A book of 12 pictures to color. Swipe across the page edge, or tap the arrows under it, to turn pages. Tap a paint pot on the side to pick a color. Tools: crayon (draw with a finger, the black lines always stay on top so it looks neat), paint bucket (tap a shape to fill it) and eraser. The red button clears this page. Coloring is saved on this device, page by page. Teaches: colors, hand control, staying in the lines.',
  icon: '📖',
  color: '#f28cc0',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'cb', stage);
    const book = el('div', 'cb-book', root);
    const page = el('div', 'cb-page', book);
    const paint = el('canvas', '', page); paint.width = W; paint.height = H;
    const art = el('canvas', 'art', page); art.width = W; art.height = H;
    const pctx = paint.getContext('2d', { willReadFrequently: true })!;
    const actx = art.getContext('2d', { willReadFrequently: true })!;
    const nav = el('div', 'cb-nav', book);
    const prev = el('button', 'cb-arrow', nav, '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 8 12l7 7"/></svg>');
    const dots = el('div', 'cb-dots', nav);
    const next = el('button', 'cb-arrow', nav, '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>');
    PAGES.forEach(() => el('i', '', dots));
    const side = el('div', 'cb-side', root);

    let idx = 0, color = PAINTS[0], tool: Tool = 'crayon', wall: Uint8Array = new Uint8Array(W * H), alive = true, strokes = 0;
    try { idx = Math.min(PAGES.length - 1, Number(localStorage.getItem('ap-color-page') || 0)); } catch { /* */ }

    // size the page to fit, keeping its 4:3 shape
    const fit = () => {
      const r = book.getBoundingClientRect();
      const aw = r.width, ah = r.height - 76;
      const s = Math.min(aw / W, ah / H);
      page.style.width = W * s + 'px'; page.style.height = H * s + 'px';
    };

    // colors and tools
    const pots = PAINTS.map(c => {
      const b = el('button', 'cb-c', side); b.style.background = c;
      b.addEventListener('click', () => { color = c; paintSel(); tone(PENTA[PAINTS.indexOf(c) % PENTA.length], 0.18, 'sine', 0.22); if (tool === 'erase') { tool = 'crayon'; toolSel(); } });
      return b;
    });
    el('div', 'cb-gap', side);
    const toolBtns = (['crayon', 'fill', 'erase'] as Tool[]).map(t => {
      const b = el('button', 'cb-t', side, TOOL_SVG[t]);
      b.addEventListener('click', () => { tool = t; toolSel(); sfx.tap(); });
      return [t, b] as const;
    });
    const clear = el('button', 'cb-t clear', side, '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>');
    clear.addEventListener('click', () => { pctx.clearRect(0, 0, W, H); save(); sfx.whoosh(); });
    function paintSel() { pots.forEach((p, i) => p.classList.toggle('sel', PAINTS[i] === color)); side.style.setProperty('--pc', color); }
    function toolSel() { toolBtns.forEach(([t, b]) => b.classList.toggle('sel', t === tool)); }
    paintSel(); toolSel();

    // pages
    function save() { try { localStorage.setItem('ap-color-' + idx, paint.toDataURL('image/png')); localStorage.setItem('ap-color-page', String(idx)); } catch { /* full or blocked: coloring just isn't kept */ } }
    function show(i: number, dir = 0) {
      idx = (i + PAGES.length) % PAGES.length;
      dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === idx));
      if (dir) { page.classList.remove('turn-l', 'turn-r'); void page.offsetWidth; page.classList.add(dir > 0 ? 'turn-l' : 'turn-r'); }
      const load = () => {
        pctx.clearRect(0, 0, W, H); actx.clearRect(0, 0, W, H);
        const img = new Image();
        img.onload = () => {
          if (!alive) return;
          actx.drawImage(img, 0, 0, W, H);
          const d = actx.getImageData(0, 0, W, H).data;
          wall = new Uint8Array(W * H);
          for (let k = 0; k < W * H; k++) wall[k] = d[k * 4 + 3] > 90 ? 1 : 0;
        };
        img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(PAGES[idx]);
        let saved: string | null = null;
        try { saved = localStorage.getItem('ap-color-' + idx); } catch { /* */ }
        if (saved) { const s = new Image(); const want = idx; s.onload = () => { if (want === idx) pctx.drawImage(s, 0, 0); }; s.src = saved; }
        try { localStorage.setItem('ap-color-page', String(idx)); } catch { /* */ }
      };
      if (dir) setTimeout(load, 160); else load();
    }
    const turn = (d: number) => { save(); show(idx + d, d); slide(d > 0 ? 500 : 700, d > 0 ? 700 : 500, 0.2, 'sine', 0.12); };
    prev.addEventListener('click', () => turn(-1));
    next.addEventListener('click', () => turn(1));

    // swipe to turn: anywhere around the page, or along the very edge of the page
    let sw: { id: number; x: number; y: number } | null = null;
    root.addEventListener('pointerdown', e => { if (e.target === root || e.target === book) sw = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    root.addEventListener('pointerup', e => {
      if (!sw || sw.id !== e.pointerId) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    });

    // drawing on the page
    const pt = (e: PointerEvent) => { const r = paint.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    let pid = -1, last = { x: 0, y: 0 }, edge: { x: number; t: number } | null = null, moved = 0, downE: PointerEvent | null = null;
    paint.addEventListener('pointerdown', e => {
      const p = pt(e);
      // a touch that starts on the outer edge of the page may be a page swipe
      edge = (p.x < 60 || p.x > W - 60) ? { x: e.clientX, t: performance.now() } : null;
      pid = e.pointerId; paint.setPointerCapture(pid); last = p; moved = 0; downE = e;
      if (tool === 'fill') { if (!edge) { fill(Math.floor(p.x), Math.floor(p.y), e); pid = -1; } return; }
      if (!edge) dot(p);
    });
    paint.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const p = pt(e);
      if (edge) {
        if (Math.abs(e.clientX - edge.x) > 60) { const d = e.clientX < edge.x ? 1 : -1; edge = null; pid = -1; turn(d); return; }
        if (performance.now() - edge.t < 160 || tool === 'fill') return;
        edge = null; dot(last);
      }
      if (tool === 'fill') return;
      line(last, p); moved += Math.hypot(p.x - last.x, p.y - last.y); last = p;
      if (moved > 400) { moved = 0; tone(PENTA[(strokes++ % 6) + 3], 0.12, 'sine', 0.06); }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      if (edge && tool !== 'fill') dot(last);
      if (edge && tool === 'fill' && downE) fill(Math.floor(last.x), Math.floor(last.y), downE);
      pid = -1; edge = null; save();
    };
    paint.addEventListener('pointerup', end);
    paint.addEventListener('pointercancel', end);

    function setBrush() {
      pctx.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
      pctx.strokeStyle = pctx.fillStyle = color; pctx.lineWidth = tool === 'erase' ? 60 : 30; pctx.lineCap = 'round'; pctx.lineJoin = 'round';
    }
    function dot(p: { x: number; y: number }) { setBrush(); pctx.beginPath(); pctx.arc(p.x, p.y, pctx.lineWidth / 2, 0, 7); pctx.fill(); pctx.globalCompositeOperation = 'source-over'; }
    function line(a: { x: number; y: number }, b: { x: number; y: number }) { setBrush(); pctx.beginPath(); pctx.moveTo(a.x, a.y); pctx.lineTo(b.x, b.y); pctx.stroke(); pctx.globalCompositeOperation = 'source-over'; }

    // paint bucket: fill the shape under the finger, stopping at the black lines
    function fill(x: number, y: number, e: PointerEvent) {
      if (x < 0 || y < 0 || x >= W || y >= H || wall[y * W + x]) { sfx.nope(); return; }
      const img = pctx.getImageData(0, 0, W, H), d = img.data;
      const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
      const seen = new Uint8Array(W * H);
      const stack = [y * W + x];
      seen[y * W + x] = 1;
      const set = (k: number) => { d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = 255; };
      let count = 0;
      while (stack.length) {
        const k = stack.pop()!;
        set(k); count++;
        const kx = k % W;
        const nb = [kx > 0 ? k - 1 : -1, kx < W - 1 ? k + 1 : -1, k - W, k + W];
        for (const n of nb) {
          if (n < 0 || n >= W * H || seen[n]) continue;
          seen[n] = 1;
          if (wall[n]) set(n); // color just under the line too, so no white halo
          else stack.push(n);
        }
      }
      pctx.putImageData(img, 0, 0);
      burst(e.clientX, e.clientY, [color], 10);
      slide(300, 800, 0.25, 'sine', 0.15);
      save();
      // a little cheer for filling lots of the page
      if (count > W * H * 0.3) api.reward();
    }

    show(idx);
    requestAnimationFrame(fit);
    window.addEventListener('resize', fit);
    return () => { alive = false; save(); window.removeEventListener('resize', fit); };
  },
};
