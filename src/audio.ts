// Soft synthesized sounds. No audio files, so everything works offline.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('ap-muted') === '1';

export function isMuted() { return muted; }
export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem('ap-muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (master) master.gain.value = m ? 0 : 0.5;
}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    // gentle compressor keeps volume calm
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function now() { return ctx!.currentTime; }

export function tone(freq: number, dur = 0.35, type: OscillatorType = 'sine', vol = 0.35, delay = 0) {
  if (!ctx || !master || muted) return;
  const t = now() + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function slide(f1: number, f2: number, dur = 0.25, type: OscillatorType = 'sine', vol = 0.3, delay = 0) {
  if (!ctx || !master || muted) return;
  const t = now() + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Pentatonic scale so every combination sounds nice
export const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  pop() { slide(500 + Math.random() * 300, 1200 + Math.random() * 400, 0.12, 'sine', 0.3); },
  tap() { tone(660, 0.12, 'triangle', 0.2); },
  boing() { slide(220, 520, 0.3, 'triangle', 0.25); },
  nope() { slide(330, 260, 0.25, 'sine', 0.15); },
  plink(i: number) { tone(PENTA[((i % PENTA.length) + PENTA.length) % PENTA.length], 0.5, 'sine', 0.3); },
  yay() {
    [0, 2, 4, 5, 7].forEach((n, i) => tone(PENTA[n] , 0.4, 'triangle', 0.22, i * 0.09));
  },
  whoosh() { slide(200, 900, 0.35, 'sine', 0.12); },
  toot() {
    tone(392, 0.35, 'square', 0.08); tone(494, 0.35, 'square', 0.06);
    tone(392, 0.45, 'square', 0.08, 0.4); tone(494, 0.45, 'square', 0.06, 0.4);
  },
  chug(i: number) { tone(i % 2 ? 90 : 110, 0.08, 'triangle', 0.08); },
  drum(f = 120) { slide(f * 1.6, f * 0.6, 0.25, 'sine', 0.45); },
  sparkle() { [0, 1, 2].forEach(i => tone(1046 + i * 300, 0.25, 'sine', 0.08, i * 0.06)); },
};
