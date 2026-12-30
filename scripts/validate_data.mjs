#!/usr/bin/env node
/**
 * Validate Journey-to-the-West atlas data consistency.
 * Usage: node scripts/validate_data.mjs
 */
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const JS = path.join(ROOT, "js");
const TEXT = path.join(ROOT, "text");

const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}
function warn(msg) {
  warnings.push(msg);
}

function loadWindowScripts(files) {
  const ctx = { window: {}, console };
  for (const file of files) {
    const code = fs.readFileSync(path.join(JS, file), "utf8");
    vm.runInNewContext(code, ctx, { filename: file });
  }
  return ctx.window;
}

const win = loadWindowScripts(["canon.js", "ordeals.js", "data.js", "guide.js", "guide-extra.js", "guide-plus.js", "academy.js", "bestiary.js", "relations.js", "quizbank.js", "study.js"]);
const canon = win.XIYOU_CANON;
const steps = win.XIYOU_ORDEALS;
const journey = win.XIYOU_JOURNEY;
const guide = win.XIYOU_GUIDE;

if (!canon || !steps || !journey || !guide) {
  fail("missing XIYOU_* globals after loading js/*");
  reportAndExit();
}

if (!Array.isArray(canon.ordeals) || canon.ordeals.length !== 81) {
  fail(`canon.ordeals length ${canon.ordeals?.length}, expected 81`);
}
if (!Array.isArray(canon.chapters) || canon.chapters.length !== 100) {
  fail(`canon.chapters length ${canon.chapters?.length}, expected 100`);
}
if (!Array.isArray(steps) || steps.length !== 81) {
  fail(`XIYOU_ORDEALS length ${steps?.length}, expected 81`);
}

const chapterNs = new Set((canon.chapters || []).map((c) => c.n));
for (let n = 1; n <= 100; n++) {
  if (!chapterNs.has(n)) fail(`canon.chapters missing n=${n}`);
}

const seenN = new Set();
steps.forEach((s, i) => {
  if (s.n !== i + 1) fail(`ordeal index ${i} has n=${s.n}, expected ${i + 1}`);
  if (seenN.has(s.n)) fail(`duplicate ordeal n=${s.n}`);
  seenN.add(s.n);
  if (canon.ordeals[i] !== s.name) {
    fail(`name mismatch n=${s.n}: canon「${canon.ordeals[i]}」 vs ordeals「${s.name}」`);
  }
  if (!Number.isInteger(s.chapter) || s.chapter < 1 || s.chapter > 100) {
    fail(`n=${s.n} chapter out of range: ${s.chapter}`);
  }
  if (!Array.isArray(s.coord) || s.coord.length !== 2) {
    fail(`n=${s.n} coord missing`);
  } else {
    const [lng, lat] = s.coord;
    if (!(lng > 60 && lng < 150 && lat > 10 && lat < 55)) {
      warn(`n=${s.n} coord outside expected atlas bounds: [${lng}, ${lat}]`);
    }
  }
});

const phases = journey.phases || [];
if (phases.length !== 6) fail(`journey.phases length ${phases.length}, expected 6`);
let covered = new Array(81).fill(false);
phases.forEach((p, pi) => {
  if (p.from > p.to) fail(`phase ${p.id || pi} from>to`);
  for (let i = p.from; i <= p.to; i++) {
    if (covered[i]) fail(`phase overlap at index ${i}`);
    covered[i] = true;
  }
});
covered.forEach((ok, i) => {
  if (!ok) fail(`phase coverage gap at index ${i} (n=${i + 1})`);
});

const stops = guide.stops || {};
for (let n = 1; n <= 81; n++) {
  if (!stops[n]) fail(`guide.stops missing n=${n}`);
}

const deep = guide.deep || {};
Object.keys(deep).forEach((key) => {
  const n = Number(key);
  if (!Number.isInteger(n) || n < 1 || n > 81) fail(`guide.deep key invalid: ${key}`);
  const card = deep[key];
  // deep.titleZh 可为教学惯称（如「三打白骨精」），与难簿名并存，不强制相等
  if (!card || !card.titleZh) warn(`guide.deep[${n}] missing titleZh`);
  if (!card.summaryZh) warn(`guide.deep[${n}] missing summaryZh`);
});

(guide.phases || []).forEach((pg) => {
  (pg.mustKnow || []).forEach((m) => {
    if (!steps.some((s) => s.n === m.n)) fail(`phase mustKnow unknown n=${m.n}`);
  });
});
(guide.characters || []).forEach((c) => {
  (c.examples || []).forEach((n) => {
    if (!steps.some((s) => s.n === n)) fail(`character ${c.nameZh} example unknown n=${n}`);
  });
});

const coordKey = new Map();
steps.forEach((s) => {
  const k = `${s.coord[0]},${s.coord[1]}`;
  if (!coordKey.has(k)) coordKey.set(k, []);
  coordKey.get(k).push(s.n);
});
coordKey.forEach((ns, k) => {
  if (ns.length > 1) fail(`identical coords ${k} shared by n=${ns.join(",")}`);
});

const MIN_SEP = 0.12; // degrees, soft check for pin overlap
for (let i = 0; i < steps.length; i++) {
  for (let j = i + 1; j < steps.length; j++) {
    const dx = steps[i].coord[0] - steps[j].coord[0];
    const dy = steps[i].coord[1] - steps[j].coord[1];
    const d = Math.hypot(dx, dy);
    if (d < MIN_SEP) {
      warn(`coords close (${d.toFixed(3)}°) n=${steps[i].n} & n=${steps[j].n}`);
    }
  }
}

checkDeepCoverage();
checkBestiary();
checkCitations();
checkRelations();
checkQuizBank();
checkStudy();
checkReaderData();
checkPrecache();
checkPwa();

function checkDeepCoverage() {
  for (let n = 1; n <= 81; n++) {
    const card = guide.deep?.[n];
    if (!card) {
      fail(`guide.deep missing n=${n}`);
      continue;
    }
    for (const field of ["summaryZh", "pitfall", "think"]) {
      if (!card[field]) fail(`guide.deep[${n}] missing ${field}`);
    }
    for (const field of ["knowledge", "exam"]) {
      if (!Array.isArray(card[field]) || !card[field].length) fail(`guide.deep[${n}] missing ${field}`);
    }
  }
  const ids = new Set();
  (guide.characters || []).forEach((c) => {
    if (ids.has(c.id)) fail(`duplicate character id ${c.id}`);
    ids.add(c.id);
  });
  (guide.team || []).forEach((t) => {
    if (!steps.some((s) => s.n === t.n)) fail(`team entry unknown n=${t.n}`);
  });
  Object.keys(guide.poems || {}).forEach((k) => {
    if (!steps.some((s) => s.n === Number(k))) fail(`poem unknown n=${k}`);
  });
}

function checkBestiary() {
  const dex = win.XIYOU_BESTIARY;
  if (!dex || !Array.isArray(dex.items)) {
    fail("missing XIYOU_BESTIARY");
    return;
  }
  const kinds = new Set((dex.kinds || []).map((k) => k.id));
  const seen = new Set();
  dex.items.forEach((it) => {
    if (!/^[a-z0-9_-]{1,40}$/i.test(it.id || "")) fail(`bestiary bad id ${it.id}`);
    if (seen.has(it.id)) fail(`bestiary duplicate id ${it.id}`);
    seen.add(it.id);
    if (!kinds.has(it.k)) fail(`bestiary ${it.id} bad kind ${it.k}`);
    if (!steps.some((s) => s.n === it.n)) fail(`bestiary ${it.id} unknown n=${it.n}`);
    if (!it.name || !it.desc) fail(`bestiary ${it.id} missing name/desc`);
    if (![1, 2, 3].includes(it.rare)) fail(`bestiary ${it.id} bad rarity`);
  });
  for (const k of kinds) {
    if (!dex.items.some((it) => it.k === k)) fail(`bestiary kind ${k} has no items`);
  }
}

/* 地图关联回目和题目引用各自校验。题目可以引另一难的正文或其他回的异文。 */
function checkCitations() {
  const quiz = win.XIYOU_QUIZ;
  steps.forEach((s) => {
    const rel = s.relatedChapters || [];
    rel.forEach((c) => {
      if (!Number.isInteger(c) || c < 1 || c > 100) fail(`n=${s.n} relatedChapters has invalid chapter ${c}`);
      else if (c === s.chapter) warn(`n=${s.n} relatedChapters repeats its own chapter ${c}`);
    });
    if (new Set(rel).size !== rel.length) fail(`n=${s.n} relatedChapters has duplicates`);
    if (quiz) {
      (quiz.bank[s.n] || []).forEach((q, i) => {
        if (q.src !== "hand") return;
        for (const m of String(q.why || "").matchAll(/第(\d+)回/g)) {
          const c = Number(m[1]);
          if (c < 1 || c > 100) fail(`quiz n=${s.n}#${i} cites invalid chapter ${c}`);
        }
      });
    }
  });
}

/* 人物关系：节点存在、类型与两端身份匹配、回数引证落在该难回目范围内，
   并在引证回的原文里能找到两端人物的名字（或别称）。 */
function checkRelations() {
  const R = win.XIYOU_RELATIONS;
  if (!R) {
    fail("missing XIYOU_RELATIONS");
    return;
  }
  const stepOf = new Map(steps.map((s) => [s.n, s]));
  const seen = new Set();
  const used = new Set();
  const ROLE = { mount: ["y", "s"], servant: ["y", "s"], subdue: ["s", "y"], owns: [null, "b"] };
  const bestiaryById = new Map(win.XIYOU_BESTIARY.items.map((it) => [it.id, it]));
  const chapterCache = new Map();
  const chapterText = (c) => {
    if (!chapterCache.has(c)) {
      try {
        chapterCache.set(c, fs.readFileSync(path.join(TEXT, "chapters", String(c).padStart(3, "0") + ".txt"), "utf8"));
      } catch {
        chapterCache.set(c, "");
      }
    }
    return chapterCache.get(c);
  };
  const tokens = (id) => {
    const p = R.people.get(id);
    const it = bestiaryById.get(id);
    const set = new Set([p.name, p.name.slice(0, 2), p.name.slice(-2)]);
    if (it) String(it.sub || "").split(/[\s·、]+/).filter((t) => t.length >= 2).forEach((t) => set.add(t));
    return [...set].filter((t) => t.length >= 2);
  };
  const ALIAS = { tangseng: ["三藏", "长老", "圣僧"], wukong: ["行者", "悟空", "大圣"], bajie: ["八戒", "悟能"], sha: ["沙僧", "悟净"], longma: ["白马", "龙马", "小龙"], guanyin: ["菩萨", "观音"], rulai: ["佛祖", "如来"], laojun: ["老君"], litianwang: ["天王", "李靖"], nezha: ["哪吒", "太子"], muzha: ["木吒", "惠岸"], tieshan: ["罗刹", "铁扇"], niumowang: ["牛王", "牛魔"], honghai: ["红孩", "圣婴"], saitaisui: ["金毛犼", "赛太岁"], baigu: ["白骨", "尸魔"], liuer: ["六耳", "猕猴"], jingubang: ["金箍棒", "如意棒", "神珍"] };

  R.links.forEach((l, i) => {
    const tag = `relation #${i} ${l.type} ${l.a}→${l.b}`;
    if (!R.types[l.type]) return fail(`${tag}: unknown type`);
    const A = R.people.get(l.a);
    const B = R.people.get(l.b);
    if (!A || !B) return fail(`${tag}: unknown person`);
    used.add(l.a);
    used.add(l.b);
    const key = [l.type, l.a, l.b].join("|");
    if (seen.has(key)) fail(`${tag}: duplicate`);
    seen.add(key);
    if (l.type === "kin" && !l.rel) fail(`${tag}: kin needs rel`);
    const role = ROLE[l.type];
    if (role) {
      if (role[0] && A.k !== role[0]) fail(`${tag}: ${A.name} should be kind ${role[0]}`);
      if (role[1] && B.k !== role[1]) fail(`${tag}: ${B.name} should be kind ${role[1]}`);
    }
    if (!l.note) fail(`${tag}: missing note`);
    const m = /^第(\d+)回$/.exec(l.src || "");
    if (!m) return fail(`${tag}: src must look like 第N回`);
    const ch = Number(m[1]);
    const step = stepOf.get(l.n);
    if (!step) return fail(`${tag}: bad n=${l.n}`);
    if (!l.ref && ch !== step.chapter && !(step.relatedChapters || []).includes(ch)) {
      fail(`${tag}: cites 第${ch}回 which is not among ordeal ${l.n}'s chapters (${[step.chapter, ...(step.relatedChapters || [])].join(",")})`);
    }
    const text = chapterText(ch);
    if (text) {
      const hasA = [...tokens(l.a), ...(ALIAS[l.a] || [])].some((t) => text.includes(t));
      const hasB = [...tokens(l.b), ...(ALIAS[l.b] || [])].some((t) => text.includes(t));
      if (!hasA || !hasB) warn(`${tag}: 第${ch}回原文里找不到${!hasA ? A.name : B.name}`);
    }
    /* 图鉴条目的简介里应当写到这层关系，两处说法不能矛盾 */
    if (l.type === "mount" || l.type === "servant") {
      const it = bestiaryById.get(l.a);
      const short = B.name.replace(/(菩萨|佛祖|大仙|星君|天尊|佛|老母)$/, "");
      if (it && !(it.sub + it.desc).includes(short)) warn(`${tag}: bestiary text of ${A.name} does not mention ${short}`);
    }
  });
  EXTRA_CHECK: for (const p of R.people.values()) {
    if (!p.dex && !used.has(p.id)) warn(`relation person ${p.id} is not used by any link`);
  }
}

function checkQuizBank() {
  const quiz = win.XIYOU_QUIZ;
  const longestHand = [];
  if (!quiz) {
    fail("missing XIYOU_QUIZ");
    return;
  }
  for (let n = 1; n <= 81; n++) {
    const list = quiz.bank[n] || [];
    if (list.length < 3) fail(`quiz bank n=${n} has ${list.length} questions, expected >= 3`);
    list.forEach((q, i) => {
      if (!q.id || !/^\d{1,2}:[a-z0-9:_-]+$/i.test(q.id)) fail(`quiz n=${n}#${i} missing stable id`);
      if (!q.q || !q.why) fail(`quiz n=${n}#${i} missing question or explanation`);
      if (!Number.isInteger(q.chapter) || q.chapter < 1 || q.chapter > 100) fail(`quiz ${q.id} needs a source chapter from 1 to 100`);
      if (q.type === "chapter" && q.opts?.[q.ans] !== `第${q.chapter}回`) fail(`quiz ${q.id} answer and source chapter differ`);
      if (!Array.isArray(q.opts) || q.opts.length < 3) fail(`quiz n=${n}#${i} needs >= 3 options`);
      else if (new Set(q.opts).size !== q.opts.length) fail(`quiz n=${n}#${i} duplicate options`);
      if (!Number.isInteger(q.ans) || q.ans < 0 || q.ans >= (q.opts || []).length) fail(`quiz n=${n}#${i} bad answer index`);
      const right = (q.opts || [])[q.ans] || "";
      const stem = String(q.q || "").replace(/第\d+难/g, "");
      if (q.src === "hand" && right.length >= 4 && stem.includes(right)) fail(`quiz n=${n}#${i} answer appears in the question stem`);
      if (q.src === "hand" && /（.+）|\(.+\)/.test(right) && !(q.opts || []).some((o, k) => k !== q.ans && /（.+）|\(.+\)/.test(o))) {
        warn(`quiz n=${n}#${i} only the right option carries a bracket note`);
      }
      if (q.src === "hand") {
        const longer = (q.opts || []).filter((o, k) => k !== q.ans && o.length >= right.length).length;
        if (longer === 0 && right.length - Math.max(...(q.opts || []).filter((o, k) => k !== q.ans).map((o) => o.length)) >= 4) {
          longestHand.push(`n=${n}#${i}`);
        }
      }
    });
    const ids = list.map((q) => q.id);
    if (new Set(ids).size !== ids.length) fail(`quiz bank n=${n} has duplicate ids`);
    if (!list.some((q) => q.src === "hand")) fail(`quiz bank n=${n} has no handwritten question`);
    const kinds = new Set(list.map((q) => q.type));
    if (!kinds.has("hand") && !kinds.has("plot")) warn(`quiz bank n=${n} has neither handwritten nor plot questions`);
  }
  if (longestHand.length > 8) warn(`${longestHand.length} handwritten questions have a clearly longest right option: ${longestHand.slice(0, 40).join(", ")}`);
  const handTotal = Object.values(quiz.bank).flat().filter((q) => q.src === "hand").length;
  const total = Object.values(quiz.bank).flat().filter((q) => q.type !== "rel").length;
  if (handTotal / total < 0.3) warn(`handwritten questions are only ${Math.round((handTotal / total) * 100)}% of the bank`);
}

function readText(root, filename) {
  try {
    const value = fs.readFileSync(path.join(root, filename), "utf8").replace(/\r\n?/g, "\n");
    if (value.trim()) return value;
    fail(`empty ${filename}`);
  } catch (err) {
    fail(`cannot read ${filename}: ${err.code}`);
  }
  return "";
}

function readJson(filename) {
  const text = readText(TEXT, filename);
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (err) {
    fail(`invalid ${filename}: ${err.message}`);
    return {};
  }
}

function chaptersByNumber(data, filename) {
  const entries = data.chapters || [];
  const byNumber = new Map(entries.map((entry) => [entry.n, entry]));
  if (entries.length !== 100 || byNumber.size !== 100) fail(`${filename} must contain 100 unique chapters`);
  return byNumber;
}

function checkStudy() {
  const study = win.XIYOU_STUDY;
  if (!study || !Array.isArray(study.topics) || study.topics.length < 10) {
    fail("XIYOU_STUDY.topics must include the planned review topics");
    return;
  }
  const need = ["baigu", "bajiao", "zhenjia", "naotian", "tangseng", "hosts", "treasures", "growth", "three", "kingdoms"];
  const ids = new Set(study.topics.map((t) => t.id));
  need.forEach((id) => {
    if (!ids.has(id)) fail(`study topic missing: ${id}`);
  });
  const ns = new Set(steps.map((s) => s.n));
  study.topics.forEach((topic) => {
    if (!topic.title || !topic.summary || !Array.isArray(topic.stops) || !topic.stops.length) {
      fail(`study topic ${topic.id} is incomplete`);
    }
    (topic.stops || []).forEach((n) => {
      if (!ns.has(n)) fail(`study topic ${topic.id} references unknown ordeal ${n}`);
    });
    (topic.chapters || []).forEach((c) => {
      if (!Number.isInteger(c) || c < 1 || c > 100) fail(`study topic ${topic.id} bad chapter ${c}`);
    });
    if (topic.questions) {
      if (new Set(topic.questions).size !== topic.questions.length) fail(`study topic ${topic.id} has duplicate questions`);
      for (const id of topic.questions) {
        const q = win.XIYOU_QUIZ.byId(id);
        if (!q || q.id !== id || !topic.stops.includes(q.n) || !topic.chapters.includes(q.chapter)) {
          fail(`study topic ${topic.id} question ${id} must exist and cite a chapter in the topic`);
        }
      }
    }
  });
}

function checkReaderData() {
  const index = readJson("index.json");
  const manifest = readJson("manifest.json");
  const indexChapters = chaptersByNumber(index, "index.json");
  const manifestChapters = chaptersByNumber(manifest, "manifest.json");
  for (let n = 1; n <= 100; n++) {
    const name = String(n).padStart(3, "0") + ".txt";
    const file = `chapters/${name}`;
    const content = readText(TEXT, file);
    readText(TEXT, `chapters-orig/${name}`);
    const indexed = indexChapters.get(n);
    const listed = manifestChapters.get(n);
    if (indexed?.file !== file || listed?.file !== file) fail(`chapter ${n} path should be ${file}`);
    if (indexed?.headline !== listed?.headline) fail(`chapter ${n} index headline differs from manifest`);
    if (content && listed?.chars !== [...content].length) fail(`chapter ${n} character count differs from manifest`);
  }
  if (index.nanbu !== "nanbu.txt" || manifest.nanbuFile !== "nanbu.txt") fail("index and manifest must point to nanbu.txt");
  readText(TEXT, "nanbu.txt");
}

checkAcademy();

function checkAcademy() {
  const academy = win.XIYOU_ACADEMY;
  if (!academy) {
    fail("missing XIYOU_ACADEMY");
    return;
  }
  const stopNs = new Set(steps.map((s) => s.n));
  const labels = (academy.tags || []).map((tag) => tag.label);
  for (const need of ["主题/取经", "概念/佛教", "道德/信任", "历史/玄奘"]) {
    if (!labels.includes(need)) fail(`academy tag missing ${need}`);
  }
  for (const tag of academy.tags || []) {
    if (!tag.id || !tag.label) fail("academy tag missing id or label");
    for (const n of tag.stops || []) if (!stopNs.has(n)) fail(`academy tag ${tag.id} bad stop ${n}`);
    for (const n of tag.chapters || []) if (n < 1 || n > 100) fail(`academy tag ${tag.id} bad chapter ${n}`);
  }
  if (!Array.isArray(academy.dimensions) || academy.dimensions.length !== 4) fail("academy dimensions must be 4");
  const dimIds = (academy.dimensions || []).map((dim) => dim.id).join(",");
  if (dimIds !== "philosophy,literature,history,psychology") fail(`academy dimension order ${dimIds}`);
  if (!Array.isArray(academy.ming) || academy.ming.length < 4) fail("academy ming entries missing");
  for (const title of ["天宫官僚", "各国国王", "妖怪与后台"]) {
    if (!(academy.ming || []).some((item) => item.title === title)) fail(`academy ming missing ${title}`);
  }
  if (!Array.isArray(academy.papers) || academy.papers.length !== 4) fail("academy papers must be 4");
  if (!Array.isArray(academy.chains) || academy.chains.length < 3) fail("academy causal chains missing");
  const juniorText = JSON.stringify(academy.juniorTasks || []);
  if (!juniorText.includes("六耳猕猴") || !juniorText.includes("诚实")) fail("junior 真假 task must keep 六耳 and 诚实");
  const seniorText = JSON.stringify({ dimensions: academy.dimensions, ming: academy.ming, papers: academy.papers });
  if (!seniorText.includes("三教归一") || !seniorText.includes("大唐西域记") || !seniorText.includes("临床诊断")) {
    fail("academy senior text missing required evidence or limit");
  }
  if (typeof academy.tagsFor !== "function" || !academy.tagsFor(20).some((tag) => tag.label === "道德/信任")) {
    fail("academy.tagsFor(20) should include 道德/信任");
  }
  if (academy.tagsFor(33, "junior").some((tag) => tag.label === "隐喻/明代")) fail("junior stop tags should hide 隐喻/明代");
  if (!academy.tagsFor(33, "senior").some((tag) => tag.label === "隐喻/明代")) fail("senior stop tags should include 隐喻/明代");
  const mingTag = (academy.tags || []).find((tag) => tag.id === "metaphor/ming");
  for (const n of [4, 5, 7]) {
    if (!mingTag || !(mingTag.chapters || []).includes(n)) fail(`隐喻/明代 should link chapter ${n}`);
  }
  for (const tag of academy.juniorTags || []) {
    const hasChain = (academy.chains || []).some((chain) => (chain.tags || []).includes(tag.id));
    const hasTask = (academy.juniorTasks || []).some((task) => (task.tags || []).includes(tag.id));
    if (!hasChain && !hasTask) fail(`junior tag ${tag.id} needs a chain or task`);
  }
  const qujingChains = typeof academy.chainsFor === "function" ? academy.chainsFor("theme/qujing").map((chain) => chain.id) : [];
  if (!qujingChains.includes("yuanqi") || qujingChains.includes("baigu") || qujingChains.includes("shan")) {
    fail("主题/取经 should keep 取经缘起 and drop 白骨精、火焰山");
  }
  const history = (academy.dimensions || []).find((dim) => dim.id === "history");
  if (!history || !Array.isArray(history.compare) || history.compare.length < 4) fail("history dimension needs a compare table");
  const psychology = (academy.dimensions || []).find((dim) => dim.id === "psychology");
  if (!psychology || !Array.isArray(psychology.theories) || !psychology.theories.some((item) => item.name === "需要与受挫")) {
    fail("psychology dimension needs named reading frames");
  }
  for (const dim of academy.dimensions || []) {
    for (const section of dim.sections || []) {
      if (!section.discuss || !section.limit) fail(`dimension ${dim.id} section ${section.title} needs discuss and limit`);
      checkAcademyQuote(section);
    }
  }
  for (const item of academy.ming || []) {
    if (item.id !== "limit" && (!item.analogy || !item.limit || !item.quote)) fail(`ming ${item.id} needs quote, analogy and limit`);
    checkAcademyQuote(item);
  }
}

function checkAcademyQuote({ title, quote, chapter }) {
  if (!quote || chapter == null) return;
  const source = canon.chapters.find((item) => item.n === chapter);
  const normalize = (value) => value.replace(/[\p{P}\s]/gu, "");
  const excerpt = normalize(quote);
  if (source && excerpt) {
    const body = readText(TEXT, `chapters/${String(chapter).padStart(3, "0")}.txt`);
    if (normalize(source.title).includes(excerpt) || (body && normalize(body).includes(excerpt))) return;
  }
  fail(`研读「${title}」第${chapter}回未找到引文「${quote}」`);
}

function checkPrecache() {
  const html = readText(ROOT, "index.html");
  const sw = readText(ROOT, "sw.js");
  const assetRefs = (html.match(/(?:src|href)="(?:js|css)\/[^"]+"/g) || [])
    .map((ref) => "./" + ref.split('"')[1]);
  const precache = sw.match(/const PRECACHE = (\[[\s\S]*?\]);/);
  if (!precache) {
    fail("cannot find PRECACHE in sw.js");
    return;
  }
  const entries = vm.runInNewContext(precache[1]);
  const cachedRefs = entries.filter((ref) => /^\.\/(js|css)\//.test(ref));
  if (assetRefs.sort().join() !== cachedRefs.sort().join()) fail("index.html and sw.js asset versions differ");
  for (const file of entries) {
    if (!fs.existsSync(path.join(ROOT, file.split("?")[0]))) fail(`missing precache file ${file}`);
  }
}

function checkPwa() {
  const html = readText(ROOT, "index.html");
  const sw = readText(ROOT, "sw.js");
  let manifest;
  try {
    manifest = JSON.parse(readText(ROOT, "manifest.webmanifest"));
  } catch (err) {
    fail(`invalid manifest.webmanifest: ${err.message}`);
    return;
  }
  if (manifest.start_url !== "./index.html" || manifest.scope !== "./") {
    fail("PWA manifest must keep relative start_url and scope");
  }
  if (manifest.display !== "standalone") fail("PWA manifest display must be standalone");
  const icons = manifest.icons || [];
  const hasIcon = (src, sizes, purpose) => icons.some((icon) => icon.src === src && icon.sizes === sizes && String(icon.purpose || "any").split(/\s+/).includes(purpose));
  if (!hasIcon("assets/icon-192.png", "192x192", "any")) fail("manifest missing 192 any icon");
  if (!hasIcon("assets/icon-512.png", "512x512", "any")) fail("manifest missing 512 any icon");
  if (!hasIcon("assets/icon-512-maskable.png", "512x512", "maskable")) fail("manifest missing 512 maskable icon");
  for (const file of ["assets/apple-touch-icon.png", "assets/icon-192.png", "assets/icon-512.png", "assets/icon-512-maskable.png"]) {
    if (!fs.existsSync(path.join(ROOT, file))) fail(`missing PWA icon ${file}`);
  }
  if (!html.includes('rel="apple-touch-icon"') || !html.includes("assets/apple-touch-icon.png")) {
    fail("index.html missing apple-touch-icon");
  }
  if (!html.includes('name="apple-mobile-web-app-capable"') || !html.includes('name="apple-mobile-web-app-title"')) {
    fail("index.html missing Apple home-screen tags");
  }
  if (!html.includes("viewport-fit=cover")) fail("index.html missing viewport-fit=cover");
  const precache = sw.match(/const PRECACHE = (\[[\s\S]*?\]);/);
  if (precache) {
    const entries = vm.runInNewContext(precache[1]);
    for (const file of ["./assets/apple-touch-icon.png", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/icon-512-maskable.png", "./manifest.webmanifest"]) {
      if (!entries.includes(file)) fail(`sw.js PRECACHE missing ${file}`);
    }
    if (entries.some((file) => /^(\.\/)?text\/chapters(?:-orig)?\//.test(file))) {
      fail("chapter files must stay out of SW install PRECACHE");
    }
  }
  if (!/for \(let n = 1; n <= 100; n\+\+\)/.test(sw) || !sw.includes('["chapters", "chapters-orig"]') || !sw.includes("cacheChapters")) {
    fail("sw.js must background-cache all 100 simplified and traditional chapters");
  }
  if (!sw.includes("xiyou-map-chapters:")) fail("sw.js missing versioned chapter cache");
  const chapterHash = createHash("sha256");
  for (const dir of ["chapters", "chapters-orig"]) {
    for (let n = 1; n <= 100; n++) {
      const file = path.join(TEXT, dir, String(n).padStart(3, "0") + ".txt");
      if (fs.existsSync(file)) chapterHash.update(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n")).update("\0");
      else fail(`missing chapter file text/${dir}/${String(n).padStart(3, "0")}.txt`);
    }
  }
  const expectedChapterVersion = chapterHash.digest("hex").slice(0, 16);
  if (!sw.includes(`const CHAPTER_VERSION = "${expectedChapterVersion}";`)) {
    fail(`正文版本与文件内容不一致，请将 sw.js 的 CHAPTER_VERSION 更新为 ${expectedChapterVersion}`);
  }
}

function reportAndExit() {
  if (warnings.length) {
    console.log(`Warnings (${warnings.length}):`);
    warnings.forEach((w) => console.log(`  ! ${w}`));
  }
  if (errors.length) {
    console.error(`\nFAILED (${errors.length} errors):`);
    errors.forEach((e) => console.error(`  ✗ ${e}`));
    process.exit(1);
  }
  console.log(
    `OK — 81 ordeals, 100 chapters, ${Object.keys(deep).length} deep cards, ${warnings.length} warnings`
  );
  process.exit(0);
}

reportAndExit();
