// 这个文件在 build 时会被填上版本号和文件清单 (见 vite.config.ts), 然后变成 dist/sw.js。
// 作用: 把整个 app 存进手机, 没有网络也能打开; 有新版本时自动换上。
// 成绩 (data/) 不经过这里: app 自己下载最新的, 并存一份在手机里。

const VERSION = '__VERSION__';
const FILES = __FILES__;
const PREFIX = 'kaicai-';
const CACHE = PREFIX + VERSION;
// 文件都是固定的, 所以不理会网址后面的 ?xxx, 也不理会服务器的 Vary 标头
// (不然 <script crossorigin> 的请求会对不上存好的那一份, 离线时就打不开)
const MATCH = { ignoreSearch: true, ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // 全部下载成功才算安装好; 少一个文件就整个作废, 继续用旧版本
      await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  if (new URL(request.url).pathname.includes('/data/')) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached =
        request.mode === 'navigate'
          ? await cache.match('./index.html', MATCH)
          : await cache.match(request, MATCH);
      return cached || fetch(request);
    })(),
  );
});
