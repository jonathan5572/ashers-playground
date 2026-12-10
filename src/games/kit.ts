// Small shared pieces for the round 7 games: saved levels and a bottom button bar.
export function getLvl(key: string): number {
  try { return Math.max(0, Math.floor(Number(localStorage.getItem('ap-lvl-' + key) || 0))) || 0; } catch { return 0; }
}
export function setLvl(key: string, v: number) {
  try { localStorage.setItem('ap-lvl-' + key, String(Math.max(0, v))); } catch { /* ignore */ }
}
export function load<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) as T : fallback; } catch { return fallback; }
}
export function store(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ }
}

export const KIT_CSS = `
.kb { position:absolute; left:0; right:0; bottom:calc(var(--safe-b) + 10px); display:flex; justify-content:center; align-items:center; flex-wrap:wrap; gap:clamp(6px,1.5vmin,14px); padding:0 10px; z-index:3; pointer-events:none; }
.kb > * { pointer-events:auto; }
.kb-b { width:clamp(46px,9vmin,72px); aspect-ratio:1; border-radius:50%; background:#fff; box-shadow: 0 5px 0 #0003; display:grid; place-items:center; font-size:clamp(22px,4.6vmin,36px); line-height:1; flex:none; }
.kb-b svg { width:58%; height:58%; }
.kb-b.sel { box-shadow: 0 0 0 4px #fff, 0 0 0 8px #f6a04d, 0 5px 0 #0003; transform: translateY(-4px); }
.kb-b.pot { border:4px solid #fff; }
.kb-gap { width:clamp(4px,2vmin,18px); flex:none; }
.kb-dots { position:absolute; top:calc(var(--safe-t) + 34px); left:0; right:0; display:flex; justify-content:center; gap:8px; z-index:3; pointer-events:none; }
.kb-dots i { width:14px; height:14px; border-radius:50%; background:#ffffff88; box-shadow: inset 0 0 0 2px #0001; }
.kb-dots i.on { background:#f6a04d; }
.kb-again { position:absolute; right:calc(var(--safe-r) + 14px); bottom:calc(var(--safe-b) + 14px); z-index:3; }
`;

export const ICON = {
  again: '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="2.4" stroke-linecap="round"><path d="M5 12a7 7 0 1 0 2-5"/><path d="M4 3v5h5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="#4a3f35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#4a3f35"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="#4a3f35"/></svg>',
};

/** Five little dots that fill up as the levels go by. */
export function paintDots(node: HTMLElement, lvl: number) {
  node.innerHTML = '';
  for (let k = 0; k < 5; k++) { const i = document.createElement('i'); if (k <= lvl % 5) i.className = 'on'; node.appendChild(i); }
}
