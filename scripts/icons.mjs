// Renders the app icon to PNGs with the preinstalled Chromium.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#fbf3e4"/>
<circle cx="256" cy="256" r="200" fill="#f7d046"/>
<circle cx="176" cy="196" r="70" fill="#ef6461"/>
<circle cx="336" cy="196" r="70" fill="#55a6e8"/>
<circle cx="256" cy="330" r="80" fill="#6cc070"/>
<circle cx="170" cy="186" r="14" fill="#fff8"/><circle cx="330" cy="186" r="14" fill="#fff8"/><circle cx="248" cy="316" r="16" fill="#fff8"/>
</svg>`;
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>html,body{margin:0}</style>${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}`);
  await p.screenshot({ path: 'public/' + name });
}
await b.close();
