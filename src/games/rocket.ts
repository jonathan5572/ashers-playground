import type { Game } from '../types';
import { el, rand, COLORS, burst } from '../util';
import { setupCanvas, roundRect, cloud } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// Pick a nose, body, fins and engine, then launch. Bigger fuel tanks and engines fly further.
type Build = { nose: number; body: number; fins: number; engine: number; color: string };
const NOSES = 3, BODIES = 3, FINS = 3, ENGINES = 3;
// how high each part setup gets, as a list of places passed on the way up
const PLACES = [
  { at: 0.12, name: 'clouds', icon: '☁️' },
  { at: 0.28, name: 'plane', icon: '✈️' },
  { at: 0.45, name: 'space', icon: '🛰️' },
  { at: 0.62, name: 'moon', icon: '🌙' },
  { at: 0.8, name: 'Mars', icon: '🔴' },
  { at: 1, name: 'Saturn', icon: '🪐' },
];

function rocketSVG(b: Build, flame = false) {
  const c = b.color;
  const bodyH = [70, 95, 120][b.body], bodyW = [44, 50, 56][b.body];
  const top = 150 - bodyH;
  const x0 = 50 - bodyW / 2;
  const nose = [
    `<path d="M${x0} ${top} Q50 ${top - 60} ${x0 + bodyW} ${top}Z" fill="#ef6461"/>`,
    `<path d="M${x0} ${top} L50 ${top - 46} L${x0 + bodyW} ${top}Z" fill="#f7d046"/>`,
    `<path d="M${x0} ${top} A${bodyW / 2} ${bodyW / 2} 0 0 1 ${x0 + bodyW} ${top}Z" fill="#a17be0"/><circle cx="50" cy="${top - bodyW / 2 - 6}" r="5" fill="#f7d046"/>`,
  ][b.nose];
  const fins = [
    `<path d="M${x0} ${150 - 34} L${x0 - 20} 158 L${x0} 150Z M${x0 + bodyW} ${150 - 34} L${x0 + bodyW + 20} 158 L${x0 + bodyW} 150Z" fill="#55a6e8"/>`,
    `<path d="M${x0} ${150 - 50} Q${x0 - 34} 150 ${x0 - 22} 166 L${x0} 150Z M${x0 + bodyW} ${150 - 50} Q${x0 + bodyW + 34} 150 ${x0 + bodyW + 22} 166 L${x0 + bodyW} 150Z" fill="#6cc070"/>`,
    `<rect x="${x0 - 16}" y="${150 - 40}" width="16" height="46" rx="6" fill="#f6a04d"/><rect x="${x0 + bodyW}" y="${150 - 40}" width="16" height="46" rx="6" fill="#f6a04d"/>`,
  ][b.fins];
  const engW = [22, 30, 38][b.engine];
  const engine = `<path d="M${50 - engW / 2} 150 H${50 + engW / 2} L${50 + engW / 2 + 6} 166 H${50 - engW / 2 - 6}Z" fill="#6b7280"/>`;
  const fire = flame ? `<path d="M${50 - engW / 2} 166 Q50 ${210 + b.engine * 20} ${50 + engW / 2} 166Z" fill="#f6a04d"/><path d="M${50 - engW / 4} 166 Q50 ${190 + b.engine * 12} ${50 + engW / 4} 166Z" fill="#f7d046"/>` : '';
  const body = `<rect x="${x0}" y="${top}" width="${bodyW}" height="${bodyH}" rx="10" fill="${c}"/><circle cx="50" cy="${top + bodyH * 0.35}" r="${bodyW * 0.22}" fill="#cfeefc" stroke="#fff" stroke-width="4"/>` +
    (b.body > 0 ? `<rect x="${x0}" y="${top + bodyH * 0.7}" width="${bodyW}" height="6" fill="#fff8"/>` : '');
  return `<svg viewBox="0 -20 100 ${b.engine > 1 ? 260 : 240}">${fire}${fins}${engine}${body}${nose}</svg>`;
}

const css = `
.rk { position:absolute; inset:0; display:grid; grid-template-columns: 1fr 1.2fr; background: linear-gradient(#bfe6f8, #fdf1d8); padding: calc(var(--safe-t) + 76px) 14px calc(var(--safe-b) + 12px); gap:12px; }
.rk-pad { display:flex; flex-direction:column; align-items:center; justify-content:flex-end; position:relative; }
.rk-pad svg { height:100%; max-height:100%; }
.rk-ground { width:80%; height:16px; background:#9aa7b8; border-radius:8px; }
.rk-opts { display:flex; flex-direction:column; justify-content:center; gap:10px; min-height:0; }
.rk-row { display:flex; gap:8px; flex-wrap:wrap; }
.rk-o { width:clamp(52px,9vmin,80px); aspect-ratio:1; border-radius:18px; background:#fff; box-shadow: 0 4px 0 #0001; overflow:hidden; display:grid; place-items:center; }
.rk-o svg { width:100%; height:100%; }
.rk-o.sel { box-shadow: 0 0 0 4px #f6a04d; }
.rk-c { width:clamp(40px,7vmin,60px); aspect-ratio:1; border-radius:50%; }
.rk-c.sel { box-shadow: 0 0 0 4px #fff, 0 0 0 8px #f6a04d; }
.rk-go { align-self:flex-start; height:clamp(70px,12vmin,100px); padding:0 26px; border-radius:50px; background:#ef6461; box-shadow: inset 0 -6px 0 #0002, 0 5px 0 #0002; display:flex; align-items:center; gap:10px; font-size:clamp(36px,6vmin,54px); }
.rk-best { display:flex; gap:6px; font-size:28px; align-items:center; min-height:34px; }
.rk-best i { opacity:.25; font-style:normal; } .rk-best i.on { opacity:1; }
.rk-fly { position:absolute; inset:0; z-index:4; }
@media (orientation: portrait) { .rk { grid-template-columns: 1fr; grid-template-rows: 40% 1fr; } }
`;

export const rocket: Game = {
  id: 'rocket',
  name: 'Rocket builder',
  guide: 'Pick a nose, a body (bigger body = more fuel), fins (steadier) and an engine (bigger = more push), and a color. Press the red launch button for a countdown and lift off. The rocket flies up past clouds, planes, space, the moon, Mars and Saturn; how far it gets depends on the parts. The row of pictures shows the furthest places reached so far. Teaches: trying, comparing and improving designs.',
  icon: '🚀',
  color: '#2c3a66',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'rk', stage);
    const pad = el('div', 'rk-pad', root);
    const padRocket = el('div', '', pad);
    padRocket.style.flex = '1'; padRocket.style.minHeight = '0'; padRocket.style.display = 'flex'; padRocket.style.justifyContent = 'center';
    el('div', 'rk-ground', pad);
    const opts = el('div', 'rk-opts', root);
    let b: Build = { nose: 0, body: 0, fins: 0, engine: 0, color: COLORS[4].hex };
    let best = -1, flying = false, alive = true, stopFly: (() => void) | null = null;
    try { best = Number(localStorage.getItem('ap-rocket-best') ?? -1); } catch { /* */ }

    const draw = () => { padRocket.innerHTML = rocketSVG(b); };
    function drawOpts() {
      opts.innerHTML = '';
      const parts: [keyof Build, number][] = [['nose', NOSES], ['body', BODIES], ['fins', FINS], ['engine', ENGINES]];
      parts.forEach(([key, n]) => {
        const row = el('div', 'rk-row', opts);
        for (let i = 0; i < n; i++) {
          const preview = { ...b, [key]: i } as Build;
          const bt = el('button', 'rk-o' + (b[key] === i ? ' sel' : ''), row, rocketSVG(preview, key === 'engine'));
          bt.addEventListener('click', () => { (b as any)[key] = i; tone(PENTA[i * 2 + 2], 0.2, 'triangle', 0.2); draw(); drawOpts(); });
        }
      });
      const crow = el('div', 'rk-row', opts);
      COLORS.forEach(c => {
        const bt = el('button', 'rk-c' + (b.color === c.hex ? ' sel' : ''), crow);
        bt.style.background = c.hex;
        bt.addEventListener('click', () => { b.color = c.hex; sfx.tap(); draw(); drawOpts(); });
      });
      const go = el('button', 'rk-go', opts, '🚀');
      go.addEventListener('click', launch);
      const bestRow = el('div', 'rk-best', opts);
      PLACES.forEach((p, i) => el('i', i <= best ? 'on' : '', bestRow, p.icon));
    }

    async function launch() {
      if (flying) return;
      flying = true;
      // how far this rocket goes: fuel and engine matter most, fins keep it steady, a little luck
      const power = (b.body + 1) * 0.5 + (b.engine + 1) * 0.45 + (b.fins === 1 ? 0.25 : b.fins === 2 ? 0.15 : 0.1) + (b.nose === 0 ? 0.1 : 0.05);
      const reach = Math.min(1, Math.max(0.15, power / 3.2 + rand(-0.06, 0.06)));
      for (const n of [3, 2, 1]) { speak(String(n)); tone(PENTA[3], 0.2, 'square', 0.06); await new Promise(r => setTimeout(r, 900)); if (!alive) return; }
      speak('Blast off!');
      const fly = el('div', 'rk-fly', root);
      const svgImg = new Image();
      svgImg.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(rocketSVG(b, true).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
      let alt = 0, vel = 0, t0 = 0, passed = -1, phase: 'up' | 'coast' | 'down' = 'up';
      const stars = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), r: rand(1, 2.5) }));
      const clouds = Array.from({ length: 10 }, (_, i) => ({ x: Math.random(), a: 0.04 + i * 0.012, s: rand(0.8, 1.6) }));
      slide(80, 300, 2.5, 'sawtooth', 0.05);
      const cv = setupCanvas(fly, (ctx, w, h, dt) => {
        t0 += dt;
        // up with the engine, then coast, then float back down on a parachute
        if (phase === 'up') { vel = Math.min(0.35, vel + dt * 0.25); if (alt >= reach * 0.85) phase = 'coast'; }
        else if (phase === 'coast') { vel = Math.max(0, vel - dt * 0.25); if (vel === 0) { phase = 'down'; slide(500, 250, 1, 'sine', 0.1); } }
        else vel = -0.5;
        alt = Math.max(0, alt + vel * dt * 0.6);
        const sky = Math.min(1, alt / 0.45);
        const top = mix('#bfe6f8', '#0b1030', sky), bot = mix('#fdf1d8', '#1d2450', sky);
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bot);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const span = h * 6; // altitude 1 = this many pixels
        const camY = alt * span;
        if (sky > 0.3) { ctx.fillStyle = `rgba(255,255,255,${(sky - 0.3)})`; stars.forEach(s => { ctx.beginPath(); ctx.arc(s.x * w, ((s.y * h + camY * 0.05) % h), s.r, 0, 7); ctx.fill(); }); }
        ctx.fillStyle = '#ffffffcc';
        clouds.forEach(c => { const y = h * 0.8 - (c.a * span - camY); if (y > -80 && y < h + 80) cloud(ctx, c.x * w - 60, y, c.s); });
        // places along the way
        PLACES.forEach((p, i) => {
          const y = h * 0.8 - (p.at * span - camY);
          if (y > -80 && y < h + 80) {
            ctx.font = `${i >= 3 ? 90 : 56}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(p.icon, i % 2 ? w * 0.22 : w * 0.78, y);
          }
          if (alt >= p.at && passed < i) { passed = i; tone(PENTA[4 + i], 0.4, 'triangle', 0.22); }
        });
        // ground
        const gy = h * 0.8 + camY;
        if (gy < h + 40) { ctx.fillStyle = '#8fc77c'; ctx.fillRect(0, gy + 40, w, h); ctx.fillStyle = '#9aa7b8'; roundRect(ctx, w / 2 - 80, gy + 30, 160, 14, 6); ctx.fill(); }
        // the rocket stays near the middle of the screen
        const ry = Math.min(gy - 10, h * 0.5);
        const rh = Math.min(h * 0.32, 260), rw = rh * 100 / 260;
        ctx.save(); ctx.translate(w / 2, ry);
        if (phase === 'down') {
          ctx.rotate(Math.sin(t0 * 2) * 0.08);
          ctx.fillStyle = '#ef6461'; ctx.beginPath(); ctx.arc(0, -rh * 0.75, rw * 0.9, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = '#4a3f35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-rw * 0.9, -rh * 0.75); ctx.lineTo(0, -rh * 0.3); ctx.lineTo(rw * 0.9, -rh * 0.75); ctx.stroke();
        } else ctx.rotate(Math.sin(t0 * 20) * (b.fins === 0 ? 0.04 : 0.015));
        if (svgImg.complete) ctx.drawImage(svgImg, -rw / 2, -rh * 0.55, rw, rh);
        ctx.restore();
        if (phase === 'down' && alt <= 0) {
          cv.stop(); fly.remove(); flying = false;
          const newBest = passed > best;
          if (newBest) { best = passed; try { localStorage.setItem('ap-rocket-best', String(best)); } catch { /* */ } }
          if (passed >= 0) speak(`We reached the ${PLACES[passed].name}!`);
          if (newBest || passed >= 3) api.reward(); else sfx.yay();
          drawOpts();
        }
      });
      stopFly = () => cv.stop();
      void burst;
    }
    draw(); drawOpts();
    return () => { alive = false; stopFly?.(); };
  },
};

function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const f = (s: number) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
}
