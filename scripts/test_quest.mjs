#!/usr/bin/env node
/* 闯关规则回归测试：不依赖浏览器，用最小 DOM 桩加载 progress / quest / dex。
   运行：node scripts/test_quest.mjs */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

let failed = 0;
function check(name, cond, extra) {
  if (cond) console.log("  ok  ", name);
  else {
    failed += 1;
    console.log("  FAIL", name, extra === undefined ? "" : JSON.stringify(extra));
  }
}

/* —— 最小 DOM 桩 —— */
function makeEl() {
  const listeners = {};
  const el = {
    listeners,
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    dataset: {},
    style: {},
    children: [],
    innerHTML: "",
    textContent: "",
    addEventListener(t, fn) {
      (listeners[t] ||= []).push(fn);
    },
    removeEventListener() {},
    appendChild() {},
    remove() {},
    focus() {},
    setAttribute() {},
    getAttribute: () => null,
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    closest: () => null,
    contains: () => false
  };
  return el;
}

function makeEnv() {
  const store = {};
  const els = {};
  const docListeners = {};
  let now = 1000000;
  const document = {
    body: makeEl(),
    activeElement: null,
    getElementById: (id) => (els[id] ||= makeEl()),
    createElement: () => makeEl(),
    addEventListener(t, fn) {
      (docListeners[t] ||= []).push(fn);
    },
    removeEventListener() {},
    contains: () => true,
    querySelectorAll: () => []
  };
  const handlers = {};
  const winListeners = {};
  /* 简易历史栈：back() 弹出一条并触发 popstate */
  const stack = [null];
  const history = {
    get state() {
      return stack[stack.length - 1];
    },
    pushState: (st) => stack.push(st),
    replaceState: (st) => (stack[stack.length - 1] = st),
    back() {
      if (stack.length > 1) {
        stack.pop();
        (winListeners.popstate || []).forEach((fn) => fn({}));
      }
    },
    depth: () => stack.length
  };
  const steps = Array.from({ length: 81 }, (_, i) => ({ n: i + 1, name: `难${i + 1}`, phase: 0 }));
  let index = 0;
  const app = {
    steps,
    journey: [],
    getIndex: () => index,
    on(ev, fn) {
      (handlers[ev] ||= []).push(fn);
    },
    emit(ev, p) {
      (handlers[ev] || []).forEach((fn) => fn(p));
    },
    isPlaying: () => false,
    stopPlaying() {},
    goToN(n) {
      index = n - 1;
    },
    openStopN() {},
    pinEls: () => [],
    setTab() {}
  };
  /* 每题答案固定为 0，便于脚本控制对错 */
  const QUIZ = {
    bank: Object.fromEntries(steps.map((s) => [s.n, [0, 1, 2, 3]])),
    pick: (n, c) => Array.from({ length: c }, (_, k) => ({ q: `Q${n}-${k}`, opts: ["a", "b", "c", "d"], ans: 0, why: "因为" })),
    get: (n) => ({ q: `Q${n}`, opts: ["a", "b", "c", "d"], ans: 0, why: "因为" })
  };
  const window = {
    XIYOU_APP: app,
    XIYOU_QUIZ: QUIZ,
    confirm: () => true,
    addEventListener(t, fn) {
      (winListeners[t] ||= []).push(fn);
    },
    setInterval,
    clearInterval
  };
  const perf = { now: () => now };
  const ctx = {
    window,
    document,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
    performance: perf,
    history,
    requestAnimationFrame: (fn) => fn(),
    setTimeout: () => 0,
    clearTimeout() {},
    console,
    Date: class extends Date {
      static now() {
        return now;
      }
    }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const run = (f) => vm.runInContext(read(f), ctx, { filename: f });
  return {
    ctx,
    window,
    document,
    history,
    winListeners,
    docListeners,
    els,
    app,
    run,
    advance: (ms) => (now += ms)
  };
}

/* ---------- 1. 进度存档 ---------- */
console.log("progress");
{
  const env = makeEnv();
  env.run("js/progress.js");
  const P = env.window.XIYOU_PROGRESS;
  env.ctx.localStorage.setItem("xiyou-map-progress-v1", JSON.stringify({ stars: { 3: 9, 4: 2, 5: 1.5, 6: 3 }, wrong: { 2: 3, 3: -1 } }));
  const d = P.load();
  check("星级只接受 1-3 的整数", JSON.stringify(d.stars) === JSON.stringify({ 4: 2, 6: 3 }), d.stars);
  check("错题只接受正整数", JSON.stringify(d.wrong) === JSON.stringify({ 2: 3 }), d.wrong);
  P.set("ordeals", 5, true);
  env.advance(10);
  const r = P.resetGame();
  check("重置保留阅读记录", !!r.ordeals[5]);
  check("重置清空星级与错题", !Object.keys(r.stars).length && !Object.keys(r.wrong).length);
  check("重置写入 resetAt 且大于阅读时间", r.meta.resetAt > r.ordeals[5], r.meta);
  check("重置后 resetAt 能被读回", P.load().meta.resetAt === r.meta.resetAt);
}

/* ---------- 2. 闯关计分 ---------- */
console.log("quest");
function boot() {
  const env = makeEnv();
  env.run("js/progress.js");
  env.window.XIYOU_BESTIARY = { items: [{ id: "x", n: 1 }] };
  env.run("js/quest.js");
  const Q = env.window.XIYOU_QUEST;
  const P = env.window.XIYOU_PROGRESS;
  const overlayEl = env.els["quest-overlay"];
  const click = (sel) => {
    const [attr, val] = sel;
    const t = { closest: (s) => (s === `.opt` ? (attr === "opt" ? { dataset: { k: String(val) } } : null) : s === "[data-qa]" ? (attr === "qa" ? { dataset: { qa: val } } : null) : null) };
    (overlayEl.listeners.click || []).forEach((fn) => fn({ target: t }));
  };
  return {
    env,
    Q,
    P,
    answer: (k) => click(["opt", k]),
    qa: (v) => click(["qa", v]),
    key: (key, extra = {}) => (env.docListeners.keydown || []).forEach((fn) => fn({ key, preventDefault() {}, ...extra })),
    tick: () => env.advance(500)
  };
}

{
  /* 本难：3 题全对 → 3 星，功德 = 60 + 20 */
  const t = boot();
  t.Q.start("stop", 5);
  t.tick();
  for (let i = 0; i < 3; i++) {
    t.answer(0);
    t.tick();
    t.qa("next");
    t.tick();
  }
  const d = t.P.load();
  check("全对得 3 星", d.stars[5] === 3, d.stars);
  check("首次 3 星功德 = 60 + 20，另加「初出长安」徽章 30", d.stats.merit === 110, d.stats);
  const meritAfterFirst = d.stats.merit;
  /* 重玩同一难不再加功德 */
  t.Q.start("stop", 5);
  t.tick();
  for (let i = 0; i < 3; i++) {
    t.answer(0);
    t.tick();
    t.qa("next");
    t.tick();
  }
  check("重玩已三星的难不加功德", t.P.load().stats.merit === meritAfterFirst, t.P.load().stats);
}

{
  /* 防连点：换题后立即作答无效 */
  const t = boot();
  t.Q.start("stop", 6);
  t.answer(0);
  check("刚出题 450ms 内的点击被忽略", (t.P.load().stats.answered || 0) === 0);
  t.tick();
  t.answer(0);
  check("锁定结束后可作答", t.P.load().stats.answered === 1);
  t.answer(0);
  check("同一题不能重复作答", t.P.load().stats.answered === 1);
  t.qa("next");
  check("刚作答后立刻点“下一题”被忽略（防双击）", t.P.load().stats.answered === 1);
  t.tick();
  t.qa("next");
  t.answer(0);
  check("切到下一题后锁定一小段时间", t.P.load().stats.answered === 1);
}

{
  /* 键盘：长按、组合键不作答 */
  const t = boot();
  t.Q.start("stop", 7);
  t.tick();
  t.key("1", { repeat: true });
  t.key("a", { metaKey: true });
  t.key("a", { ctrlKey: true });
  check("长按与组合键不作答", (t.P.load().stats.answered || 0) === 0);
  t.key("a");
  check("单按字母作答", t.P.load().stats.answered === 1);
}

{
  /* Boss（第 20 难）答对不足 2 题不记星 */
  const t = boot();
  t.Q.start("stop", 20);
  t.tick();
  t.answer(0); // 对
  t.tick();
  t.qa("next");
  t.tick();
  t.answer(1); // 错
  t.tick();
  t.qa("next");
  t.tick();
  t.answer(1); // 错
  t.tick();
  const d = t.P.load();
  check("Boss 未破不记星", !d.stars[20], d.stars);
  check("Boss 未破不加功德", !d.stats.merit, d.stats);
  check("答错进入错题本", d.wrong[20] === 2, d.wrong);
}

{
  /* 长征：从最后几难开始也能凑满 10 难；奖励只发前 3 次 */
  const t = boot();
  t.env.app.goToN(80);
  t.Q.start("march");
  const total = 10 + 0; // 长征至少 10 难
  let seen = 0;
  for (let guard = 0; guard < 60; guard++) {
    t.tick();
    t.answer(0);
    t.tick();
    seen += 1;
    const before = t.P.load().stats.answered;
    t.qa("next");
    if (t.P.load().stats.marches) break;
  }
  const d = t.P.load();
  check("长征补足难数（从第 80 难开始也要 ≥10 难）", seen >= total, seen);
  check("长征完成计 1 次", d.stats.marches === 1, d.stats);
}

{
  /* 返回键：只关闭浮层，不多退；按钮关闭会撤掉历史记录 */
  const t = boot();
  const h = t.env.history;
  t.Q.start("stop", 12);
  check("打开闯关压入一条历史记录", h.depth() === 2, h.depth());
  h.back();
  check("返回键关闭闯关浮层（浮层状态清空）", t.env.els["quest-overlay"].innerHTML === "");
  check("返回后历史回到打开前", h.depth() === 1, h.depth());
  t.Q.start("stop", 12);
  t.tick();
  t.qa("close");
  check("按钮关闭时撤掉压入的记录", h.depth() === 1, h.depth());
  t.Q.start("stop", 12);
  t.tick();
  t.qa("again");
  check("换局不重复压栈", h.depth() === 2, h.depth());
}

{
  /* 星级只升不降 */
  const t = boot();
  t.P.put("stars", 9, 3);
  t.Q.start("stop", 9);
  t.tick();
  t.answer(1);
  t.tick();
  t.qa("next");
  t.tick();
  t.answer(1);
  t.tick();
  t.qa("next");
  t.tick();
  t.answer(1);
  check("星级不会因重玩降低", t.P.load().stars[9] === 3);
}

if (failed) {
  console.log(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n全部通过");
