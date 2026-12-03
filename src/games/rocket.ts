import type { Game } from '../types';
import { el, rand, COLORS, burst } from '../util';
import { setupCanvas, cloud } from './canvas';
import { sfx, tone, slide, speak, PENTA } from '../audio';

// Tap the rocket's parts to change them, pick a planet to fly to, steer through space catching stars, land.
type Build = { nose: number; noseC: number; body: number; fins: number; finC: number; pilot: number };
const PILOTS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🐧'];
const NOSES = 4, FINS = 3;
type Planet = { id: string; name: string; c: string; c2: string; ring?: boolean };
const PLANETS: Planet[] = [
  { id: 'moon', name: 'the Moon', c: '#dcdcd6', c2: '#b9b9b0' },
  { id: 'mars', name: 'Mars', c: '#e0704f', c2: '#b8513a' },
  { id: 'saturn', name: 'Saturn', c: '#ecc77e', c2: '#cfa255', ring: true },
];

function rocketSVG(b: Build, flame = false, ns = false) {
  const bc = COLORS[b.body % COLORS.length].hex, nc = COLORS[b.noseC % COLORS.length].hex, fc = COLORS[b.finC % COLORS.length].hex;
  const nose = [
    `<path d="M25 62 Q50 -4 75 62Z" fill="${nc}"/>`,
    `<path d="M25 62 L50 4 L75 62Z" fill="${nc}" stroke="${nc}" stroke-width="4" stroke-linejoin="round"/>`,
    `<path d="M25 62 A25 25 0 0 1 75 62Z" fill="${nc}"/><path d="M50 37V16" stroke="#4a3f35" stroke-width="3"/><circle cx="50" cy="14" r="6" fill="#f7d046"/>`,
    `<path d="M25 62 Q50 10 75 62Z" fill="${nc}"/><path d="M50 4l4 9 10 1-7.5 6.5 2.5 10-9-5.5-9 5.5 2.5-10L36 14l10-1z" fill="#f7d046"/>`,
  ][b.nose % NOSES];
  const fins = [
    `<path d="M25 112 L4 162 L25 150Z M75 112 L96 162 L75 150Z" fill="${fc}" stroke="${fc}" stroke-width="4" stroke-linejoin="round"/>`,
    `<path d="M25 100 Q-6 140 6 168 L25 150Z M75 100 Q106 140 94 168 L75 150Z" fill="${fc}"/>`,
    `<rect x="6" y="104" width="19" height="58" rx="9" fill="${fc}"/><rect x="75" y="104" width="19" height="58" rx="9" fill="${fc}"/><path d="M8 162h15l3 8H5zM77 162h15l3 8H74z" fill="#6b7280"/>`,
  ][b.fins % FINS];
  const fire = flame ? `<path d="M34 168 Q50 230 66 168Z" fill="#f6a04d"/><path d="M41 168 Q50 205 59 168Z" fill="#f7d046"/>` : '';
  const body = `<rect x="25" y="58" width="50" height="96" rx="12" fill="${bc}"/><rect x="25" y="128" width="50" height="7" fill="#ffffff66"/><rect x="31" y="64" width="7" height="54" rx="3.5" fill="#ffffff44"/>`;
  const win = `<circle cx="50" cy="93" r="17" fill="#cfeefc" stroke="#fff" stroke-width="5"/><text x="50" y="94" font-size="21" text-anchor="middle" dominant-baseline="central">${PILOTS[b.pilot % PILOTS.length]}</text>`;
  const engine = `<path d="M36 152 H64 L69 170 H31Z" fill="#6b7280"/>`;
  return `<svg ${ns ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}viewBox="-4 -2 108 ${flame ? 236 : 176}">${fire}<g data-part="fins">${fins}</g><g data-part="engine">${engine}</g><g data-part="body">${body}</g><g data-part="nose">${nose}</g><g data-part="pilot">${win}</g></svg>`;
}

function planetSVG(p: Planet) {
  const marks = p.id === 'moon' ? '<circle cx="38" cy="40" r="7" fill="#c4c4bc"/><circle cx="62" cy="58" r="10" fill="#c4c4bc"/><circle cx="44" cy="66" r="5" fill="#c4c4bc"/>'
    : p.id === 'mars' ? '<path d="M28 44 Q50 36 72 46" stroke="#c45a40" stroke-width="5" fill="none"/><circle cx="60" cy="62" r="6" fill="#c45a40"/>'
    : '<path d="M24 44 Q50 38 76 44M22 56 Q50 50 78 56" stroke="#dcae66" stroke-width="5" fill="none"/>';
  const ring = p.ring ? '<ellipse cx="50" cy="52" rx="46" ry="11" fill="none" stroke="#b98b4a" stroke-width="6" transform="rotate(-14 50 52)"/>' : '';
  return `<svg viewBox="0 0 100 100"><circle cx="50" cy="52" r="30" fill="${p.c}"/>${marks}${ring}</svg>`;
}

const css = `
.rk { position:absolute; inset:0; display:flex; align-items:stretch; background: linear-gradient(#bfe6f8, #fdf1d8); padding: calc(var(--safe-t) + 72px) 14px calc(var(--safe-b) + 14px); gap:2vmin; }
.rk-pad { flex:1.3; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; min-height:0; position:relative; }
.rk-ship { flex:1; min-height:0; width:100%; display:flex; justify-content:center; align-items:flex-end; transition: transform .2s; }
.rk-ship svg { height:100%; max-width:100%; overflow:visible; }
.rk-ship [data-part] { cursor:pointer; transform-box: fill-box; transform-origin: center; }
.rk-ship [data-part].boop { animation: rk-boop .35s cubic-bezier(.3,1.6,.5,1); }
@keyframes rk-boop { 40% { transform: scale(1.15); } }
.rk-ground { width:70%; height:18px; background:#9aa7b8; border-radius:9px; flex:0 0 auto; }
.rk-hint { position:absolute; font-size:clamp(40px,7vmin,64px); pointer-events:none; animation: rk-hint 1.2s ease-in-out infinite; }
@keyframes rk-hint { 50% { transform: translate(-8px,-10px); } }
.rk-go { flex:1; display:flex; justify-content:center; align-items:center; gap:2vmin; flex-wrap:wrap; align-content:center; }
.rk-p { width:clamp(96px,22vmin,190px); aspect-ratio:1; border-radius:50%; background:#ffffffaa; box-shadow: 0 6px 0 #0001; display:grid; place-items:center; position:relative; animation: rk-float 3s ease-in-out infinite; }
.rk-p:nth-child(2) { animation-delay:-1s; } .rk-p:nth-child(3) { animation-delay:-2s; }
@keyframes rk-float { 50% { transform: translateY(-8px); } }
.rk-p svg { width:92%; height:92%; }
.rk-p b { position:absolute; right:-4px; bottom:-4px; font-size:clamp(24px,4.5vmin,40px); }
.rk-fly { position:absolute; inset:0; z-index:4; touch-action:none; }
@media (orientation: portrait) { .rk { flex-direction:column; } .rk-go { flex:0 0 auto; } .rk-p { width:clamp(80px,26vw,150px); } }
`;

export const rocket: Game = {
  id: 'rocket',
  name: 'Rocket trip',
  guide: 'Tap any part of the rocket to change it: the nose, the body color, the fins, the pilot in the window, or the engine for a puff of fire. Then tap a planet (Moon, Mars or Saturn) to launch there after a spoken countdown. While flying, he slides a finger left and right to steer and catch stars. The rocket lands on the planet and the pilot hops out to say hello. Teaches: making choices, steering, counting stars.',
  icon: '🚀',
  color: '#2c3a66',
  start(stage, api) {
    el('style', '', stage, css);
    const root = el('div', 'rk', stage);
    const pad = el('div', 'rk-pad', root);
    const ship = el('div', 'rk-ship', pad);
    el('div', 'rk-ground', pad);
    const hint = el('div', 'rk-hint', pad, '👆');
    const go = el('div', 'rk-go', root);
    const b: Build = { nose: 0, noseC: 0, body: 4, fins: 0, finC: 3, pilot: 0 };
    let flying = false, alive = true, stopFly: (() => void) | null = null, taps = 0;

    const draw = (boop?: string) => {
      ship.innerHTML = rocketSVG(b);
      if (boop) ship.querySelector(`[data-part="${boop}"]`)?.classList.add('boop');
    };
    const placeHint = () => {
      const r = pad.getBoundingClientRect(), s = ship.querySelector('svg')?.getBoundingClientRect();
      if (!s) return;
      hint.style.left = (s.left - r.left + s.width * 0.55) + 'px'; hint.style.top = (s.top - r.top + s.height * 0.12) + 'px';
    };
    ship.addEventListener('click', e => {
      if (flying) return;
      const part = (e.target as Element).closest('[data-part]')?.getAttribute('data-part');
      if (!part) return;
      if (part === 'nose') { b.nose++; if (b.nose % NOSES === 0) b.noseC++; }
      else if (part === 'body') b.body++;
      else if (part === 'fins') { b.fins++; b.finC++; }
      else if (part === 'pilot') { b.pilot++; speak('Hello!'); }
      if (part === 'engine') {
        slide(90, 240, 0.5, 'sawtooth', 0.06);
        ship.innerHTML = rocketSVG(b, true);
        setTimeout(() => { if (!flying) draw(); }, 450);
      } else { tone(PENTA[(taps % 6) + 3], 0.2, 'triangle', 0.2); draw(part); }
      burst(e.clientX, e.clientY, undefined, 6);
      if (++taps >= 2) hint.remove();
    });
    PLANETS.forEach(p => {
      const bt = el('button', 'rk-p', go, planetSVG(p) + '<b>🚀</b>');
      bt.setAttribute('aria-label', p.name);
      bt.addEventListener('click', () => launch(p));
    });
    draw();
    requestAnimationFrame(placeHint);
    window.addEventListener('resize', placeHint);

    async function launch(dest: Planet) {
      if (flying) return;
      flying = true; hint.remove(); sfx.tap();
      for (const n of [3, 2, 1]) {
        speak(String(n)); tone(PENTA[3 + (3 - n)], 0.2, 'square', 0.06);
        ship.style.transform = `translateX(${n % 2 ? 3 : -3}px)`;
        await new Promise(r => setTimeout(r, 900)); if (!alive) return;
      }
      ship.style.transform = '';
      speak('Blast off!');
      fly(dest);
    }

    function fly(dest: Planet) {
      const layer = el('div', 'rk-fly', root);
      const img = new Image();
      img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(rocketSVG(b, true, true));
      const pilot = PILOTS[b.pilot % PILOTS.length];
      const TRAVEL = 22; // seconds of flying before landing starts
      let t = 0, rx = 0.5, aim = 0.5, caught = 0, phase: 'fly' | 'land' | 'here' = 'fly', landT = 0, spawn = 0, said = false, finished = false;
      const starsBg = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.8, 2.2), z: rand(0.3, 1) }));
      const clouds = Array.from({ length: 6 }, () => ({ x: Math.random(), y: rand(0.1, 1.2), s: rand(0.9, 1.6) }));
      const pickups: { x: number; y: number; big: boolean; got: number; wob: number }[] = [];
      slide(80, 260, 2.5, 'sawtooth', 0.05);
      const cv = setupCanvas(layer, (ctx, w, h, dt) => {
        t += dt;
        const u = Math.min(w, h) / 600;
        const space = Math.min(1, t / 5);
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, mix('#bfe6f8', '#0b1030', space)); g.addColorStop(1, mix('#fdf1d8', '#232a5a', space));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const speed = phase === 'fly' ? Math.min(1, t / 2) : phase === 'land' ? Math.max(0, 1 - landT) : 0;
        // background stars stream past
        ctx.fillStyle = `rgba(255,255,255,${space})`;
        starsBg.forEach(s => { s.y += dt * 0.25 * s.z * speed; if (s.y > 1) { s.y -= 1; s.x = Math.random(); } ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 7); ctx.fill(); });
        // a few clouds whoosh past at the start
        ctx.fillStyle = '#ffffffdd';
        clouds.forEach(c => { c.y += dt * 0.5 * speed; if (c.y < 1.4) cloud(ctx, c.x * w - 60, c.y * h - 200, c.s * 1.4); });

        // the planet grows into view, then fills the bottom of the screen for landing
        const surface = h * 0.8;
        if (t > TRAVEL - 5) {
          const k = Math.min(1, (t - (TRAVEL - 5)) / 8);
          const e = k * k * (3 - 2 * k);
          const pr = 50 * u + e * Math.max(w, h) * 0.9;
          const pcy = (1 - e) * (h * 0.14) + e * (surface + pr);
          drawPlanet(ctx, dest, w / 2, pcy, pr);
        }

        // stars to catch while flying
        if (phase === 'fly' && t > 2.5 && t < TRAVEL - 3) {
          spawn -= dt;
          if (spawn <= 0) { spawn = rand(0.45, 0.8); pickups.push({ x: rand(0.1, 0.9), y: -0.05, big: Math.random() < 0.12, got: -1, wob: rand(0, 6) }); }
        }
        const shipY = h * 0.72;
        const rh = Math.min(h * 0.3, 300 * u), rw = rh * 108 / 236;
        for (let i = pickups.length - 1; i >= 0; i--) {
          const p = pickups[i];
          if (p.got < 0) {
            p.y += dt * 0.22 * Math.max(speed, 0.3);
            const px = p.x * w, py = p.y * h;
            if (Math.abs(px - rx * w) < rw * 0.8 && Math.abs(py - (shipY - rh * 0.35)) < rh * 0.45) {
              p.got = 0; caught += p.big ? 3 : 1;
              tone(PENTA[(caught % 7) + 3], 0.25, 'sine', 0.2); if (p.big) sfx.sparkle();
            }
          } else p.got += dt;
          if (p.y > 1.1 || p.got > 0.5) { pickups.splice(i, 1); continue; }
          const k = p.got < 0 ? 1 : 1 + p.got * 3;
          ctx.globalAlpha = p.got < 0 ? 1 : Math.max(0, 1 - p.got * 2);
          starPath(ctx, p.x * w + Math.sin(t * 2 + p.wob) * 8, p.y * h, (p.big ? 40 : 26) * u * k, t * (p.big ? 1.5 : 0.6) + p.wob);
          ctx.fillStyle = p.big ? '#ffd23f' : '#f7d046'; ctx.fill();
          ctx.strokeStyle = '#fff6'; ctx.lineWidth = 3; ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (phase === 'fly' && t > TRAVEL) { phase = 'land'; aim = 0.5; slide(300, 120, 2, 'sine', 0.08); }
        if (phase === 'land') { landT += dt / 3; if (landT >= 1) { phase = 'here'; landT = 0; tone(160, 0.3, 'sine', 0.3); } }
        // the rocket follows the finger sideways, and settles onto the planet when landing
        rx += (aim - rx) * Math.min(1, dt * 6);
        const ry = phase === 'fly' ? shipY + Math.sin(t * 3) * 4 : phase === 'land' ? shipY + (surface - shipY) * landT : surface;
        ctx.save(); ctx.translate(rx * w, ry); ctx.rotate((aim - rx) * 0.8);
        if (img.complete) {
          // the engine's bottom is at ry; once landed the flame is clipped away
          if (phase === 'here') { ctx.beginPath(); ctx.rect(-rw, -rh * 1.2, rw * 2, rh * 1.2); ctx.clip(); }
          ctx.drawImage(img, -rw / 2, -rh * 0.74, rw, rh);
        }
        ctx.restore();
        // star counter
        ctx.font = `bold ${44 * u}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff'; ctx.fillText(`⭐ ${caught}`, w / 2, 44);

        if (phase === 'here') {
          landT += dt;
          // the pilot hops out and waves, a flag pops up
          const hop = Math.min(1, landT * 1.5);
          const jx = rx * w + rw * 1.0 * hop, jy = surface - 40 * u - Math.sin(hop * Math.PI) * 90 * u - (hop >= 1 ? Math.abs(Math.sin(landT * 5)) * 16 * u : 0);
          ctx.font = `${90 * u}px system-ui`; ctx.fillText(pilot, jx, jy);
          if (landT > 0.6) { ctx.font = `${80 * u}px system-ui`; ctx.fillText('🚩', rx * w - rw * 1.1, surface - 40 * u); }
          if (!said && landT > 0.8) {
            said = true;
            speak(`We landed on ${dest.name}!`);
            const r = cv.canvas.getBoundingClientRect();
            api.reward(r.left + jx, r.top + jy);
          }
          if (landT > 7) done();
        }
      });
      const steer = (e: PointerEvent) => { if (phase === 'fly') { const r = cv.canvas.getBoundingClientRect(); aim = Math.min(0.92, Math.max(0.08, (e.clientX - r.left) / r.width)); } };
      layer.addEventListener('pointerdown', e => { steer(e); if (phase === 'here' && landT > 3) done(); });
      layer.addEventListener('pointermove', steer);
      function done() {
        if (finished) return; finished = true;
        cv.stop(); layer.remove(); flying = false; stopFly = null; draw(); sfx.whoosh();
      }
      stopFly = () => cv.stop();
    }

    return () => { alive = false; stopFly?.(); window.removeEventListener('resize', placeHint); };
  },
};

function drawPlanet(ctx: CanvasRenderingContext2D, p: Planet, x: number, y: number, r: number) {
  const ring = (from: number, to: number) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25); ctx.strokeStyle = '#b98b4a'; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.6, r * 0.38, 0, from, to); ctx.stroke(); ctx.restore();
  };
  if (p.ring) ring(Math.PI, Math.PI * 2);
  ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = p.c2;
  const spots = p.id === 'moon' ? [[-0.4, -0.5, 0.16], [0.3, -0.7, 0.1], [0.5, -0.3, 0.2], [-0.1, -0.88, 0.07], [-0.6, -0.15, 0.1]]
    : p.id === 'mars' ? [[-0.3, -0.6, 0.18], [0.4, -0.5, 0.12], [0.1, -0.88, 0.06]] : [];
  spots.forEach(([dx, dy, s]) => { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, s * r, 0, 7); ctx.fill(); });
  if (p.id === 'saturn') {
    ctx.strokeStyle = p.c2; ctx.lineWidth = r * 0.06;
    [-0.6, -0.3].forEach(k => { ctx.beginPath(); ctx.ellipse(x, y + k * r, r * Math.sqrt(1 - k * k) * 0.98, r * 0.1, 0, 0, Math.PI); ctx.stroke(); });
    ring(0, Math.PI);
  }
}

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.48 : r, an = a + i * Math.PI / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
  }
  ctx.closePath();
}

function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const f = (s: number) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
}
