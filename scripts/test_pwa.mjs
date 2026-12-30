import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const scope = "https://example.test/xiyou-map/";
const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const chapter = new URL("text/chapters/027.txt", scope).href;
const traditional = new URL("text/chapters-orig/027.txt", scope).href;
const retained = new Map();
const chapterCache = (version) => `xiyou-map-chapters:/xiyou-map/:${version}`;
const fallback = "xiyou-map-chapters:/xiyou-map/";
const originalChapters = "6df84e425bf5a850";
const originalCache = chapterCache("20271227h");
const urlOf = (request) => typeof request === "string" ? request : request.url;
let network = "online";
let revision = "原正文";
const requests = [];

async function fetchAsset(request) {
  if (network === "offline") throw new TypeError("offline");
  const url = urlOf(request);
  requests.push(url);
  if (network === "partial" && url.includes("/text/chapters") && url !== chapter) {
    return new Response(null, { status: 503 });
  }
  return new Response(revision);
}

const caches = {
  keys: async () => [...retained.keys()],
  delete: async (name) => retained.delete(name),
  match: async (request, { cacheName }) => retained.get(cacheName)?.get(urlOf(request))?.clone(),
  async open(name) {
    if (!retained.has(name)) retained.set(name, new Map());
    const entries = retained.get(name);
    return {
      keys: async () => [...entries.keys()].map((url) => new Request(url)),
      match: async (request) => entries.get(urlOf(request))?.clone(),
      put: async (request, response) => { entries.set(urlOf(request), response.clone()); },
      async addAll(list) {
        for (const request of list) entries.set(request.url, await fetchAsset(request));
      }
    };
  }
};

async function install(shell, { chapters = originalChapters, warmBeforeActivation = false } = {}) {
  const listeners = {};
  const statuses = [];
  const self = {
    registration: { scope },
    clients: {
      claim: async () => {},
      matchAll: async () => [{ url: scope, postMessage: (status) => statuses.push({ ...status }) }]
    },
    skipWaiting: async () => {},
    addEventListener: (type, fn) => { listeners[type] = fn; }
  };
  const worker = source.replace(/const SHELL_VERSION = "[^"]+"/, `const SHELL_VERSION = "${shell}"`)
    .replace(/const CHAPTER_VERSION = "[^"]+"/, `const CHAPTER_VERSION = "${chapters}"`);
  vm.runInNewContext(worker,
    { self, caches, fetch: fetchAsset, Request, Response, URL, Set });
  const send = (type, fields = {}) => {
    let work;
    listeners[type]({ ...fields, waitUntil: (task) => { work = task; } });
    return work;
  };
  await send("install");
  if (warmBeforeActivation) await send("message", { data: "cache-chapters" });
  await send("activate");
  return {
    statuses,
    warm: () => send("message", { data: "cache-chapters" }),
    chapter(url) {
      let response;
      listeners.fetch({ request: new Request(url), respondWith: (task) => { response = task; } });
      return response;
    }
  };
}

network = "partial";
const first = await install("test-v1");
assert(!requests.some((url) => url.includes("/text/chapters")), "正文预缓存不阻塞 worker 激活");
await first.warm();
assert.equal(retained.get(originalCache).size, 1);
assert.deepEqual(first.statuses.at(-1), { type: "chapter-cache", count: 1, total: 200, done: true });
network = "offline";
assert.equal(await (await first.chapter(chapter)).text(), "原正文");
assert.equal((await first.chapter(traditional)).type, "error");
network = "online";
requests.length = 0;
await Promise.all([first.warm(), first.warm()]);
assert.equal(requests.length, 199, "重访或恢复联网时只补缺失回目");
assert.equal(retained.get(originalCache).size, 200);
network = "offline";
assert.equal(await (await first.chapter(traditional)).text(), "原正文");

network = "online";
const shellUpgrade = await install("test-shell");
requests.length = 0;
await shellUpgrade.warm();
assert.equal(requests.length, 0, "只更新站点界面时不重下正文");
assert(!retained.has("xiyou-map-shell:/xiyou-map/:test-v1"));
assert.deepEqual(shellUpgrade.statuses.at(-1), { type: "chapter-cache", count: 200, total: 200, done: true });

revision = "新正文";
const upgraded = await install("test-v2", { chapters: "text-v2" });
assert(!retained.has(originalCache));
assert.equal(retained.get(fallback).size, 200);
network = "offline";
assert.equal(await (await upgraded.chapter(traditional)).text(), "原正文", "未下载新版时可离线回退");
network = "partial";
await upgraded.warm();
assert.equal(retained.get(chapterCache("text-v2")).size, 1);
assert.equal(upgraded.statuses.at(-1).count, 1, "旧版正文不能计入新版下载进度");
assert(retained.has(fallback), "新版预缓存未完成时保留旧版正文");
network = "online";
await upgraded.warm();
assert(!retained.has(fallback));
assert.equal(upgraded.statuses.at(-1).count, 200);
network = "offline";
assert.equal(await (await upgraded.chapter(traditional)).text(), "新正文", "新版下载后断网仍能读到新版");
network = "online";
await install("test-v3", { chapters: "text-v3", warmBeforeActivation: true });
assert.equal(retained.get(chapterCache("text-v3")).size, 200);
assert(!retained.has(fallback), "先下载正文再激活也能清理旧版");
console.log("PWA 首装中断、补齐和升级回归通过");
