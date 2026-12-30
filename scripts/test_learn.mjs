#!/usr/bin/env node
/* 学习闭环回归：图鉴解锁、重置后再读、精准错题、继续学习存档、题目稳定 id。
   运行：node scripts/test_learn.mjs */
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
    hidden: false,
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
    contains: () => false,
    scrollIntoView() {}
  };
  return el;
}

function makeEnv() {
  const store = {};
  const els = {};
  const handlers = {};
  let now = 1_700_000_000_000;
  const steps = Array.from({ length: 81 }, (_, i) => ({ n: i + 1, name: `难${i + 1}`, chapter: i + 1 }));
  const app = {
    steps,
    journey: [],
    getIndex: () => 19,
    on(ev, fn) {
      (handlers[ev] ||= []).push(fn);
    },
    emit(ev, p) {
      (handlers[ev] || []).forEach((fn) => fn(p));
    },
    pinEls: () => [],
    openStopN() {},
    setTab() {},
    isPlaying: () => false,
    stopPlaying() {},
    goToN() {}
  };
  const document = {
    body: makeEl(),
    activeElement: null,
    getElementById: (id) => (els[id] ||= makeEl()),
    createElement: () => makeEl(),
    addEventListener() {},
    removeEventListener() {},
    contains: () => true,
    querySelectorAll: () => []
  };
  const window = {
    XIYOU_APP: app,
    XIYOU_BESTIARY: null,
    XIYOU_GUIDE: { stops: {} },
    addEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} })
  };
  const ctx = {
    window,
    document,
    localStorage: {
      getItem: (k) => store[k] ?? null,
      setItem: (k, v) => {
        store[k] = v;
      },
      removeItem: (k) => {
        delete store[k];
      }
    },
    performance: { now: () => now },
    history: { state: null, pushState() {}, replaceState() {}, back() {} },
    requestAnimationFrame: (fn) => fn(),
    setTimeout: (fn) => {
      fn();
      return 0;
    },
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
    app,
    store,
    run,
    advance: (ms) => {
      now += ms;
    }
  };
}

console.log("progress + dex");
{
  const env = makeEnv();
  env.run("js/bestiary.js");
  env.window.XIYOU_BESTIARY = env.ctx.window.XIYOU_BESTIARY;
  env.run("js/progress.js");
  env.run("js/dex.js");
  const P = env.window.XIYOU_PROGRESS;
  const D = env.window.XIYOU_DEX;

  P.set("ordeals", 20, true);
  D.sync(false);
  check("手动已读第 20 难后解锁白骨夫人", Boolean(P.load().dex.baigu), P.load().dex);

  env.advance(20);
  const kept = P.load().ordeals[20];
  P.resetGame();
  D.sync(false);
  check("重置后图鉴清空", !P.load().dex.baigu, P.load().dex);
  check("重置保留阅读时间戳", P.load().ordeals[20] === kept, P.load().ordeals);
  check("旧阅读时间早于 resetAt", P.load().ordeals[20] <= P.load().meta.resetAt);

  env.advance(20);
  P.set("ordeals", 20, true);
  check("重新标记已读会刷新时间戳", P.load().ordeals[20] > P.load().meta.resetAt, {
    read: P.load().ordeals[20],
    resetAt: P.load().meta.resetAt
  });
  D.sync(false);
  check("重新阅读后白骨夫人可再解锁", Boolean(P.load().dex.baigu), P.load().dex);

  P.put("dex", "baigu", 1);
  P.clear();
  check("清空已读保留图鉴", Boolean(P.load().dex.baigu) && !P.load().ordeals[20], P.load());
}

console.log("continue + miss ids");
{
  const env = makeEnv();
  env.run("js/progress.js");
  const P = env.window.XIYOU_PROGRESS;
  P.remember({ lastN: 20, lastChapter: 27, lastScroll: 480 });
  const d = P.load();
  check("记住上次难次", d.meta.lastN === 20, d.meta);
  check("记住上次阅读回目与位置", d.meta.lastChapter === 27 && d.meta.lastScroll === 480, d.meta);
  P.put("miss", "20:h0", 2);
  check("精准错题写入 miss", P.load().miss["20:h0"] === 2, P.load().miss);
  P.resetGame();
  check("重置清空精准错题", !P.load().miss["20:h0"], P.load().miss);
  check("重置保留继续学习位置", P.load().meta.lastN === 20 && P.load().meta.lastChapter === 27, P.load().meta);
  P.remember({ lastVariant: "t" });
  check("记住简繁版本", P.load().meta.lastVariant === "t", P.load().meta);
  P.resetGame();
  check("重置保留简繁版本", P.load().meta.lastVariant === "t", P.load().meta);

  env.ctx.localStorage.setItem(
    "xiyou-map-progress-v1",
    JSON.stringify({ wrong: { 20: 2 }, stars: { 20: 1 } })
  );
  const legacy = P.load();
  check("旧档按难次错题仍可读", legacy.wrong[20] === 2 && !Object.keys(legacy.miss).length, legacy);
}

console.log("quiz ids");
{
  const env = makeEnv();
  env.run("js/canon.js");
  env.run("js/ordeals.js");
  env.run("js/bestiary.js");
  env.run("js/relations.js");
  env.window.XIYOU_CANON = env.ctx.window.XIYOU_CANON;
  env.window.XIYOU_ORDEALS = env.ctx.window.XIYOU_ORDEALS;
  env.window.XIYOU_BESTIARY = env.ctx.window.XIYOU_BESTIARY;
  env.window.XIYOU_RELATIONS = env.ctx.window.XIYOU_RELATIONS;
  env.run("js/quizbank.js");
  const Q = env.window.XIYOU_QUIZ;
  const ids = Object.values(Q.bank).flat().map((q) => q.id);
  check("题库题目都有稳定 id", ids.every(Boolean) && new Set(ids).size === ids.length, ids.length);
  check("第 20 难手写题 id 稳定", Q.bank[20][0].id === "20:h0", Q.bank[20][0]);
  const again = Q.byId("20:h0");
  check("byId 能取回原题并打乱选项", again && again.id === "20:h0" && again.opts.length >= 3, again);
  const reordered = read("js/quizbank.js").replace(/^(    20: )(\[\["h0".*\]\]),$/m, (_, prefix, rows) => {
    const sorted = JSON.parse(rows);
    sorted.reverse();
    return prefix + JSON.stringify(sorted) + ",";
  });
  vm.runInContext(reordered, env.ctx);
  const changed = env.window.XIYOU_QUIZ;
  check("重排手写题后旧 ID 仍取回同一题", changed.bank[20][0].id !== again.id && changed.byId(again.id).q === again.q);
  check("旧下标 id 仍能兼容取题", Boolean(Q.byId("20:0")));
  for (const [id, expected, chapter] of [
    ["24:rel:yinjiao:huluzi:owns", "太上老君", 35],
    ["78:rel:yutu:taiyin:servant", "太阴星君", 95],
    ["8:h2", "一条生根的紧箍", 14],
    ["54:h0", "弥勒扮瓜农，悟空变熟瓜", 66],
    ["35:chapter", "第47回", 47],
    ["56:h0", "悬丝诊脉", 69],
    ["62:h0", "文殊、普贤", 77],
    ["63:h0", "打秋千、竖蜻蜓、翻跟头", 75],
    ["73:place", "玉华县", 88],
    ["80:order", "老鼋淬水湿经", 99]
  ]) {
    const n = Number(id.split(":")[0]);
    const index = Q.bank[n].findIndex((q) => q.id === id);
    const routes = [Q.byId(id), Q.get(n, index), Q.pick(n, Q.count(n)).find((q) => q.id === id)];
    check(`抽题、位置和 ID 均保留 ${id} 的答案和原文`, routes.every((q) => q?.opts[q.ans] === expected && q.chapter === chapter));
  }
  const all = Object.values(Q.bank).flat();
  const orderChapter = all.filter((q) => q.type === "order" || q.type === "chapter").length;
  check("顺序题与回数题合计低于三成", orderChapter / all.length < 0.3, { orderChapter, total: all.length });
  check("第95回的玉兔关系使用原文中的认回情节",
    !env.window.XIYOU_RELATIONS.links.some((l) => l.a === "yutu" && l.type === "servant"));
  check("第 23 难第四批手写题已接入", Boolean(Q.byId("23:h2")) && /师父想他/.test(Q.byId("23:h2").q + Q.byId("23:h2").opts.join("")), Q.byId("23:h2"));
  const questSrc = read("js/quest.js");
  check("答题反馈提供导读和原著回目入口", questSrc.includes('data-qa="guide"') && questSrc.includes('data-qa="read"') && questSrc.includes("看本难导读"));
}

console.log("review flow");
{
  const env = makeEnv();
  env.run("js/bestiary.js");
  env.window.XIYOU_BESTIARY = env.ctx.window.XIYOU_BESTIARY;
  env.run("js/progress.js");
  const quizItems = {
    "20:h0": { id: "20:h0", type: "hand", q: "白骨精第一次变化是什么？", opts: ["a", "b", "c", "d"], ans: 0, why: "村姑" },
    "20:h1": { id: "20:h1", type: "hand", q: "唐僧为何赶走悟空？", opts: ["a", "b", "c", "d"], ans: 0, why: "误杀" }
  };
  env.window.XIYOU_QUIZ = {
    bank: { 20: [quizItems["20:h0"], quizItems["20:h1"]] },
    pick: () => [quizItems["20:h0"]],
    get: (n, k) => ({ ...quizItems[k === 1 ? "20:h1" : "20:h0"] }),
    byId: (id) => (quizItems[id] ? { ...quizItems[id] } : null),
    typeLabel: { hand: "手写" }
  };
  env.run("js/quest.js");
  const P = env.window.XIYOU_PROGRESS;
  const Qs = env.window.XIYOU_QUEST;
  P.put("miss", "20:h0", 1);
  P.put("wrong", 20, 2);
  Qs.start("review");
  const overlay = env.ctx.document.getElementById("quest-overlay");
  const click = (node) => overlay.listeners.click[0]({ target: { closest: (selector) => node[selector] || null } });
  check("精准复习取回原题", overlay.innerHTML.includes(quizItems["20:h0"].q));
  env.advance(500);
  click({ ".opt": { dataset: { k: "0" } } });
  check("答对精准错题仅移除原题", !P.load().miss["20:h0"] && P.load().wrong[20] === 2);
  Qs.start("review");
  env.advance(500);
  click({ ".opt": { dataset: { k: "0" } } });
  check("旧错题继续按难复习", P.load().wrong[20] === 1);
  Qs.start("stop", 20);
  env.advance(500);
  click({ ".opt": { dataset: { k: "1" } } });
  check("新错题不与旧难次重复记账", P.load().miss["20:h0"] === 1 && P.load().wrong[20] === 1);
}

console.log("Android feedback history");
{
  const env = makeEnv();
  const events = new EventTarget();
  env.window.addEventListener = events.addEventListener.bind(events);
  env.ctx.document.documentElement = { dataset: { platform: "android" } };
  const sheet = { xiyouSheet: true };
  const entries = [sheet];
  let pendingBack = false;
  let readerOpen = false;
  env.ctx.history = {
    get state() { return entries.at(-1); },
    pushState(state) { entries.push(state); },
    back() { pendingBack = true; }
  };
  const pop = () => {
    if (!pendingBack) return;
    pendingBack = false;
    entries.pop();
    events.dispatchEvent(new Event("popstate"));
  };
  events.addEventListener("popstate", () => {
    if (!env.ctx.history.state?.xiyouReader) readerOpen = false;
  });
  env.window.XIYOU_READER = {
    openChapter(n) {
      readerOpen = n === 77;
      env.ctx.history.pushState({ ...env.ctx.history.state, xiyouReader: true });
    }
  };
  for (const f of ["canon", "ordeals", "bestiary", "relations", "quizbank"]) env.run(`js/${f}.js`);
  const original = env.window.XIYOU_QUIZ.byId("62:h0");
  const chapterQuestion = env.window.XIYOU_QUIZ.byId("20:chapter");
  env.run("js/progress.js");
  env.run("js/quest.js");
  env.window.XIYOU_QUEST.startPractice("原文入口", [{ n: 20, q: chapterQuestion }, { n: 62, q: original }]);
  const overlay = env.ctx.document.getElementById("quest-overlay");
  check("回数题题头不显示答案", !overlay.innerHTML.match(/quest-kicker[^<]*第27回/));
  const fb = makeEl();
  const query = overlay.querySelector;
  overlay.querySelector = (selector) => selector === ".quest-feedback" ? fb : query(selector);
  env.advance(500);
  const click = (selector, dataset) => overlay.listeners.click[0]({ target: { closest: (s) => s === selector ? { dataset } : null } });
  click(".opt", { k: String(chapterQuestion.ans) });
  env.advance(500);
  click("[data-qa]", { qa: "next" });
  env.advance(500);
  click(".opt", { k: String(original.ans) });
  const chapter = fb.innerHTML.match(/data-qa="read" data-ch="(\d+)"/)?.[1];
  check("第62难的收伏题应跳第77回", chapter === "77");
  click("[data-qa]", { qa: "read", ch: chapter });
  check("先等待闯关历史项弹出", pendingBack && !readerOpen);
  pop();
  check("弹出后打开原文并保留导读历史", readerOpen && env.ctx.history.state.xiyouReader && !env.ctx.history.state.xiyouQuest && entries.length === 2);
  env.ctx.history.back();
  pop();
  check("下一次返回先关闭原文并回到导读", !readerOpen && env.ctx.history.state === sheet);
}

console.log("study topics");
{
  const env = makeEnv();
  env.run("js/canon.js");
  env.run("js/ordeals.js");
  env.run("js/data.js");
  env.run("js/guide.js");
  env.run("js/guide-extra.js");
  env.run("js/bestiary.js");
  env.run("js/relations.js");
  env.window.XIYOU_CANON = env.ctx.window.XIYOU_CANON;
  env.window.XIYOU_ORDEALS = env.ctx.window.XIYOU_ORDEALS;
  env.window.XIYOU_JOURNEY = env.ctx.window.XIYOU_JOURNEY;
  env.window.XIYOU_GUIDE = env.ctx.window.XIYOU_GUIDE;
  env.window.XIYOU_BESTIARY = env.ctx.window.XIYOU_BESTIARY;
  env.window.XIYOU_RELATIONS = env.ctx.window.XIYOU_RELATIONS;
  env.ctx.document = env.ctx.document;
  env.run("js/study.js");
  const topics = env.ctx.window.XIYOU_STUDY && env.ctx.window.XIYOU_STUDY.topics;
  check("专题数量覆盖方案清单", Array.isArray(topics) && topics.length >= 10, topics && topics.length);
  check("含三打白骨精专题", Boolean(topics && topics.some((t) => t.id === "baigu" && t.stops.includes(20))));
  check("含三调芭蕉扇专题", Boolean(topics && topics.some((t) => t.id === "bajiao" && t.stops.includes(48))));
  check("含真假美猴王专题", Boolean(topics && topics.some((t) => t.id === "zhenjia" && t.stops.includes(46))));
}

console.log("exam practice and short answers");
{
  const env = makeEnv();
  for (const f of ["canon", "ordeals", "data", "guide", "guide-extra", "academy", "bestiary", "relations", "quizbank", "progress"]) {
    env.run(`js/${f}.js`);
  }
  env.app.steps = env.window.XIYOU_ORDEALS;
  env.app.journey = env.window.XIYOU_JOURNEY;
  const rounds = new Map();
  env.window.XIYOU_QUEST = { startPractice: (title, items) => rounds.set(title, items) };
  env.run("js/study.js");
  const study = env.ctx.document.getElementById("study-body");
  const click = (match, dataset) => study.listeners.click[0]({
    target: { closest: (selector) => selector === match ? { dataset } : null }
  });
  click("[data-study-mode]", { studyMode: "exam" });
  for (const exam of ["basic", "order", "cast"]) click("[data-study]", { study: "exam", exam });
  const basic = rounds.get("考点 · 基础识记");
  const order = rounds.get("考点 · 情节排序");
  const cast = rounds.get("考点 · 人物分析");
  const ids = [basic, order, cast].flat().map(({ q }) => q.id);
  check("三类练习各 10 题且题目不重叠", [basic, order, cast].every((items) => items.length === 10) && new Set(ids).size === 30);
  check("基础识记使用地点题和审选的手写题", basic.every(({ q }) => ["hand", "place"].includes(q.type)));
  check("情节排序只使用顺序题", order.every(({ q }) => q.type === "order"));
  check("人物分析采用审选的手写题并跨多个阶段", cast.every(({ q }) => q.type === "hand") &&
    new Set(cast.map(({ n }) => env.app.journey.phases.find((phase) => n > phase.from && n <= phase.to + 1).id)).size >= 3);
  check("基础识记和排序覆盖六个阶段", [basic, order].every((items) =>
    env.app.journey.phases.every(({ from, to }) => items.some(({ n }) => n > from && n <= to + 1))));
  const rubrics = [...study.innerHTML.matchAll(/参考答案与得分点<\/summary>\s*<ul>(.*?)<\/ul>/g)].map(([, rubric]) => rubric);
  check("简答逐题提供得分点", rubrics.length === 24 && new Set(rubrics).size === 24 &&
    rubrics[0].includes("第一位徒弟") && rubrics[0].includes("两界山") &&
    rubrics[1].includes("观音") && rubrics[1].includes("履行先前的承诺") &&
    rubrics[11].includes("猪八戒的定力最弱") &&
    rubrics.some((text) => text.includes("贬书只写一次")) &&
    rubrics.some((text) => text.includes("六耳猕猴")));
  click("[data-study-mode]", { studyMode: "junior" });
  check("初中研读提供标签和因果链", study.innerHTML.includes("主题/取经") && study.innerHTML.includes("概念/佛教") && study.innerHTML.includes("三打白骨精的因果链") && study.innerHTML.includes("真假美猴王与诚实"));
  click("[data-academy-tag]", { academyTag: "theme/qujing" });
  check("主题/取经保留取经因果链并去掉白骨精和火焰山", study.innerHTML.includes("取经缘起的因果链") && !study.innerHTML.includes("三打白骨精的因果链") && !study.innerHTML.includes("火焰山的因果链"));
  check("初中依据可跳到原文回目", study.innerHTML.includes("data-read-ch="));
  click("[data-academy-tag]", { academyTag: "concept/dao" });
  check("概念/道教提供五庄观因果链", study.innerHTML.includes("五庄观的因果链"));
  click("[data-study-mode]", { studyMode: "senior" });
  check("高中论述提供证据与示例", study.innerHTML.includes("高中整本书阅读") && study.innerHTML.includes("尸魔三戏唐三藏") && study.innerHTML.includes("必备证据"));
  check("高中提供四维分析、明代隐喻和写作任务", study.innerHTML.includes("哲学 · 佛道儒在同一部书里") && study.innerHTML.includes("天宫官僚") && study.innerHTML.includes("历史研究 · 玄奘与唐僧") && study.innerHTML.includes("心理案例 · 成长轨迹"));
  check("高中历史对照表和心理框架可见", study.innerHTML.includes("历史玄奘") && study.innerHTML.includes("需要与受挫") && study.innerHTML.includes("读第4回"));

  env.ctx.Math = Object.create(Math);
  let draw = 0;
  env.ctx.Math.random = () => draw++ === 0 ? 0 : 0.999;
  const expectedCoverage = [4, 10, 10, 10, 10, 9];
  env.app.journey.phases.forEach((phase, i) => {
    draw = 0;
    click("[data-study]", { study: "phase-quiz", phase: phase.id });
    const round = rounds.get(`${phase.label} · 阶段检测`);
    check(`${phase.label}覆盖 ${expectedCoverage[i]} 难且不重复出题`,
      round.length === 10 && new Set(round.map(({ q }) => q.id)).size === 10 &&
      new Set(round.map(({ n }) => n)).size === expectedCoverage[i] &&
      round.some(({ n }) => n === phase.to + 1));
  });
  const replay = env.window.XIYOU_QUIZ.byId(rounds.get("长路群魔 · 阶段检测")[0].q.id);
  const phaseQuestion = rounds.get("长路群魔 · 阶段检测")[0].q;
  check("阶段练习的题目可按稳定 ID 回放", replay.q === phaseQuestion.q &&
    replay.chapter === phaseQuestion.chapter && replay.opts[replay.ans] === phaseQuestion.opts[phaseQuestion.ans]);

  for (const [id, title, chapters] of [["naotian", "大闹天宫", [4, 5, 7]], ["treasures", "法宝归属", [3, 21, 35, 42, 52, 59, 66, 73]]]) {
    click("[data-study-mode]", { studyMode: "topic" });
    click("[data-topic]", { topic: id });
    check(`${title}显示实际题数`, study.innerHTML.includes(`专题练习 ${chapters.length} 题`));
    click("[data-study]", { study: "topic-quiz", topic: id });
    const round = rounds.get(`${title} · 专题练习`);
    check(`${title}逐题保留出处与正确答案`, round.length === chapters.length && round.every(({ q }, i) => {
      const replay = env.window.XIYOU_QUIZ.byId(q.id);
      return q.chapter === chapters[i] && replay.chapter === q.chapter && replay.opts[replay.ans] === q.opts[q.ans];
    }));
  }
}

console.log("practice quiz");
{
  const env = makeEnv();
  env.run("js/bestiary.js");
  env.window.XIYOU_BESTIARY = env.ctx.window.XIYOU_BESTIARY;
  env.run("js/progress.js");
  const quizItems = {
    "20:h0": { id: "20:h0", type: "hand", q: "白骨精第一次变化是什么？", opts: ["a", "b", "c", "d"], ans: 0, why: "村姑" }
  };
  env.window.XIYOU_QUIZ = {
    bank: { 20: [quizItems["20:h0"]] },
    pick: () => [quizItems["20:h0"]],
    get: () => ({ ...quizItems["20:h0"] }),
    byId: (id) => (quizItems[id] ? { ...quizItems[id], n: 20 } : null),
    typeLabel: { hand: "手写" }
  };
  env.run("js/quest.js");
  const P = env.window.XIYOU_PROGRESS;
  P.put("stars", 20, 2);
  P.remember({ lastN: 20 });
  env.app.goToN = (n) => {
    P.remember({ lastN: n });
  };
  env.window.XIYOU_QUEST.startPractice("阶段检测", [{ n: 1, q: { ...quizItems["20:h0"], n: 1 } }]);
  check("练习开局不改星级", P.load().stars[20] === 2, P.load().stars);
  check("练习跳图后仍记住继续取经难次", P.load().meta.lastN === 20, P.load().meta);
}

console.log("dex review");
{
  const env = makeEnv();
  env.run("js/bestiary.js");
  env.window.XIYOU_BESTIARY = env.ctx.window.XIYOU_BESTIARY;
  env.run("js/progress.js");
  env.run("js/dex.js");
  check("未收集时图鉴为空", !env.window.XIYOU_PROGRESS.load().dex.baigu);
  check("复习开关默认关闭", env.window.XIYOU_DEX.isReview() === false);
}

if (failed) {
  console.log(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n全部通过");
