export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randi = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, cls = '', parent?: HTMLElement, html?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}

export const COLORS = [
  { name: 'red', hex: '#ef6461' },
  { name: 'orange', hex: '#f6a04d' },
  { name: 'yellow', hex: '#f7d046' },
  { name: 'green', hex: '#6cc070' },
  { name: 'blue', hex: '#55a6e8' },
  { name: 'purple', hex: '#a17be0' },
  { name: 'pink', hex: '#f28cc0' },
] as const;

/** Lighten (k > 1) or darken (k < 1) a #rrggbb color. */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Little burst of confetti (dots, stars and squares) that pops out, spins and falls. */
export function burst(x: number, y: number, colors: string[] = COLORS.map(c => c.hex), n = 14) {
  const layer = document.getElementById('fx')!;
  for (let i = 0; i < n; i++) {
    const d = el('div', 'fx-dot', layer);
    const size = rand(12, 24), kind = i % 3;
    d.style.width = d.style.height = size + 'px';
    d.style.left = x - size / 2 + 'px';
    d.style.top = y - size / 2 + 'px';
    d.style.background = pick(colors);
    if (kind === 1) { d.style.borderRadius = '0'; d.style.clipPath = 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)'; d.style.width = d.style.height = size * 1.4 + 'px'; }
    if (kind === 2) { d.style.borderRadius = '4px'; d.style.height = size * 0.6 + 'px'; }
    const ang = rand(0, Math.PI * 2), dist = rand(60, 160), spin = rand(-540, 540);
    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
    d.animate(
      [
        { transform: 'translate(0,0) scale(.3) rotate(0)', opacity: 1 },
        { transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) scale(1.1) rotate(${spin * 0.6}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy + 90}px) scale(.6) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: rand(800, 1300), easing: 'cubic-bezier(.2,.7,.4,1)' },
    ).onfinish = () => d.remove();
  }
}

/** A little buzz on phones and tablets that support it (Android). */
export function buzz(pattern: number | number[] = 12) {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}

/** Big celebration across the screen. */
export function celebrate() {
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = 0; i < 5; i++) setTimeout(() => burst(rand(w * 0.15, w * 0.85), rand(h * 0.2, h * 0.7), undefined, 18), i * 150);
}

/**
 * Simple drag helper with pointer events. onDrop returns true to accept,
 * false to make the item glide back home.
 */
export function makeDraggable(
  node: HTMLElement,
  opts: { onStart?: () => void; onDrop: (x: number, y: number) => boolean; onMove?: (x: number, y: number) => void },
) {
  let sx = 0, sy = 0, dragging = false, id = -1;
  node.style.touchAction = 'none';
  // iPhone: claim the touch so Safari (or a page around us) never turns it into a scroll
  node.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  node.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  node.addEventListener('pointerdown', e => {
    if (dragging) return;
    dragging = true; id = e.pointerId;
    sx = e.clientX; sy = e.clientY;
    node.setPointerCapture(e.pointerId);
    // a finished pop-in animation keeps holding the transform, so drop it before moving
    node.style.animation = 'none';
    node.classList.add('dragging');
    opts.onStart?.();
  });
  node.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== id) return;
    node.style.transform = `translate(${e.clientX - sx}px, ${e.clientY - sy}px) scale(1.12)`;
    opts.onMove?.(e.clientX, e.clientY);
  });
  const end = (e: PointerEvent) => {
    if (!dragging || e.pointerId !== id) return;
    dragging = false;
    node.classList.remove('dragging');
    const ok = opts.onDrop(e.clientX, e.clientY);
    if (!ok) {
      node.animate(
        [{ transform: node.style.transform }, { transform: 'translate(0,0) scale(1)' }],
        { duration: 350, easing: 'cubic-bezier(.3,1.4,.5,1)' },
      );
      node.style.transform = '';
    }
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}

export function hit(node: Element, x: number, y: number, pad = 20) {
  const r = node.getBoundingClientRect();
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

export const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
