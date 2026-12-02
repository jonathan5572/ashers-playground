// After vite build: write dist/sw.js that precaches every built file so the app works with no internet.
import { readdirSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
const dist = 'dist';
const files = [];
const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); });
walk(dist);
const list = files.map(f => relative(dist, f).split('\\').join('/')).filter(f => f !== 'sw.js');
const hash = createHash('sha1');
list.forEach(f => hash.update(f).update(readFileSync(join(dist, f))));
const version = hash.digest('hex').slice(0, 10);
const urls = ['./', ...list.map(f => './' + f)];
writeFileSync(join(dist, 'sw.js'), `// generated
const CACHE = 'ap-${version}';
const URLS = ${JSON.stringify(urls)};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(URLS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      if (e.request.mode === 'navigate') return caches.match('./index.html');
      return fetch(e.request);
    })
  );
});
`);
console.log('sw.js: cached', urls.length, 'files, version', version);
