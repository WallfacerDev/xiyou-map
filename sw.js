const SCOPE = new URL(self.registration.scope);
const SHELL_VERSION = "20271229i";
const CHAPTER_VERSION = "6df84e425bf5a850";
const SHELL_PREFIX = "xiyou-map-shell:" + SCOPE.pathname + ":";
const SHELL = SHELL_PREFIX + SHELL_VERSION;
const CHAPTERS_PREFIX = "xiyou-map-chapters:" + SCOPE.pathname;
// 拆分版本号时正文未变，沿用发布前已下载的正文。
const CHAPTERS = CHAPTERS_PREFIX + ":" + (CHAPTER_VERSION === "6df84e425bf5a850" ? "20271227h" : CHAPTER_VERSION);
// 旧版正文仅用于断网回退。只有当前版本下载成功才计入预缓存。
const FALLBACK = CHAPTERS_PREFIX;
const LEGACY = "xiyou-map-v20261222";
const PRECACHE = [
  "./index.html",
  "./licenses.html",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-512-maskable.png",
  "./css/style.css?v=20271229i",
  "./js/canon.js?v=20271229h",
  "./js/ordeals.js?v=20271229h",
  "./js/data.js?v=20271229c",
  "./js/guide.js?v=20271229h",
  "./js/guide-extra.js?v=20270103a",
  "./js/guide-plus.js?v=20271229i",
  "./js/academy.js?v=20271229c",
  "./js/bestiary.js?v=20270103a",
  "./js/relations.js?v=20270103a",
  "./js/quizbank.js?v=20271229h",
  "./js/pinyin-map.js?v=20261222",
  "./js/progress.js?v=20261223g",
  "./js/reader.js?v=20271229f",
  "./js/app.js?v=20271229i",
  "./js/quest.js?v=20271229d",
  "./js/relgraph.js?v=20261223g",
  "./js/dex.js?v=20271229i",
  "./js/study.js?v=20271229i",
  "./text/index.json",
];
const SHELL_URLS = new Set(PRECACHE.map((file) => new URL(file, SCOPE).href));
const INDEX_URL = new URL("index.html", SCOPE).href;
const CHAPTER_URLS = chapterFiles().map((file) => new URL(file, SCOPE).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) =>
      cache.addAll(PRECACHE.map((file) => new Request(new URL(file, SCOPE), { cache: "reload" })))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});

let warming;
self.addEventListener("message", (event) => {
  if (event.data !== "cache-chapters") return;
  warming ||= cacheChapters().finally(() => { warming = null; });
  event.waitUntil(warming);
});

async function activate() {
  const keys = await caches.keys();
  if (keys.includes(LEGACY)) {
    const old = await caches.open(LEGACY);
    const chapters = await caches.open(FALLBACK);
    for (const request of await old.keys()) {
      const url = new URL(request.url);
      if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) continue;
      const relative = url.pathname.slice(SCOPE.pathname.length);
      if (!isChapter(relative) && !isShellPath(relative)) continue;
      if (isChapter(relative) && !(await chapters.match(request))) {
        await chapters.put(request, await old.match(request));
      }
      await old.delete(request);
    }
    if (!(await old.keys()).length) await caches.delete(LEGACY);
  }
  await migrateChapterCache(keys);
  // 新 worker 可能在 activate 之前就收到正文下载消息。
  await clearChapterFallback(await caches.open(CHAPTERS));
  await Promise.all(keys.filter((key) => key.startsWith(SHELL_PREFIX) && key !== SHELL)
    .map((key) => caches.delete(key)));
  await self.clients.claim();
}

function chapterFiles() {
  const files = [];
  for (const dir of ["chapters", "chapters-orig"]) {
    for (let n = 1; n <= 100; n++) {
      files.push("./text/" + dir + "/" + String(n).padStart(3, "0") + ".txt");
    }
  }
  return files;
}

async function migrateChapterCache(keys) {
  const fallback = await caches.open(FALLBACK);
  for (const key of keys) {
    if (!key.startsWith(CHAPTERS_PREFIX + ":") || key === CHAPTERS) continue;
    const old = await caches.open(key);
    for (const request of await old.keys()) {
      const response = await old.match(request);
      if (response) await fallback.put(request, response);
    }
    await caches.delete(key);
  }
}

async function cacheChapters() {
  const cache = await caches.open(CHAPTERS);
  const saved = new Set((await cache.keys()).map((request) => request.url));
  const missing = CHAPTER_URLS.filter((url) => !saved.has(url));
  let count = CHAPTER_URLS.length - missing.length;
  await reportChapterCache(count, missing.length === 0);
  for (let i = 0; i < missing.length; i += 8) {
    const batch = missing.slice(i, i + 8);
    await Promise.all(batch.map((url) => downloadChapter(new Request(url, { cache: "reload" }), cache)));
    const cached = await Promise.all(batch.map((url) => cache.match(url)));
    count += cached.filter(Boolean).length;
    await reportChapterCache(count, i + batch.length === missing.length);
  }
  await clearChapterFallback(cache);
}

async function reportChapterCache(count, done) {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of clients) {
    if (client.url.startsWith(SCOPE.href)) {
      client.postMessage({ type: "chapter-cache", count, total: CHAPTER_URLS.length, done });
    }
  }
}

async function clearChapterFallback(cache) {
  const saved = new Set((await cache.keys()).map((request) => request.url));
  if (CHAPTER_URLS.every((url) => saved.has(url))) await caches.delete(FALLBACK);
}

function isShellPath(relative) {
  return relative === "" || PRECACHE.some((file) => file.slice(2).split("?")[0] === relative);
}

function isChapter(relative) {
  return /^text\/chapters(?:-orig)?\/\d{3}\.txt$/.test(relative);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const relative = url.pathname.slice(SCOPE.pathname.length);
  if (isChapter(relative)) {
    event.respondWith(fetchChapter(request));
  } else if (request.mode === "navigate" && (relative === "" || relative === "index.html")) {
    event.respondWith(fetchShell(INDEX_URL));
  } else if (SHELL_URLS.has(url.href)) {
    event.respondWith(fetchShell(request));
  }
});

async function fetchShell(request) {
  const cache = await caches.open(SHELL);
  return (await cache.match(request)) || fetch(request);
}

async function fetchChapter(request) {
  const cache = await caches.open(CHAPTERS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await downloadChapter(request, cache);
  if (response?.ok) return response;
  const fallback = await caches.match(request, { cacheName: FALLBACK });
  return fallback || response || Response.error();
}

async function downloadChapter(request, cache) {
  try {
    const response = await fetch(request, { cache: "reload" });
    if (response.ok) {
      try {
        await cache.put(request, response.clone());
      } catch (_) {
        // 当前正文仍可阅读，缺失的缓存由下次预缓存补齐。
      }
    }
    return response;
  } catch (_) {
    return null;
  }
}
