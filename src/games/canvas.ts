/** Full-stage canvas with DPR scaling and a frame loop. */
export function setupCanvas(stage: HTMLElement, frame: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) => void) {
  const c = document.createElement('canvas');
  stage.appendChild(c);
  const ctx = c.getContext('2d')!;
  let w = 0, h = 0, raf = 0, last = performance.now(), alive = true;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = stage.clientWidth; h = stage.clientHeight;
    c.width = w * dpr; c.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);
  const loop = (t: number) => {
    if (!alive) return;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    frame(ctx, w, h, dt, t / 1000);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    canvas: c,
    size: () => ({ w, h }),
    stop() { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); },
  };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y - 12 * s, 28 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 22 * s, 0, Math.PI * 2);
  ctx.rect(x, y - 4 * s, 56 * s, 26 * s);
  ctx.fill();
}
