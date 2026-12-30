#!/usr/bin/env node
/* 从导读数据生成三份 A4 讲义 HTML。再由 Chrome 打印为 PDF。 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(root, process.argv[2] ?? "print");
fs.mkdirSync(outDir, { recursive: true });

function load() {
  const ctx = {
    window: {},
    console,
    document: {
      getElementById: () => null,
      querySelector: () => null
    }
  };
  ctx.window.document = ctx.document;
  ctx.window.XIYOU_APP = { on() {}, getIndex: () => 0, phaseOf: () => ({ id: "before", from: 0, to: 0, label: "" }), setTab() {}, openStopN() {}, steps: [], journey: { phases: [] } };
  ctx.window.XIYOU_PROGRESS = {};
  const files = ["canon.js", "ordeals.js", "data.js", "guide.js", "guide-extra.js", "guide-plus.js", "academy.js", "bestiary.js", "relations.js", "study.js"];
  for (const file of files) {
    vm.runInNewContext(fs.readFileSync(path.join(root, "js", file), "utf8"), ctx, { filename: file });
  }
  return ctx.window;
}

const win = load();
const guide = win.XIYOU_GUIDE;
const steps = win.XIYOU_ORDEALS;
const canon = win.XIYOU_CANON;
const rel = win.XIYOU_RELATIONS;
const study = win.XIYOU_STUDY;
const academy = win.XIYOU_ACADEMY;
const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const byN = new Map(steps.map((step) => [step.n, step]));
const deepNs = Object.keys(guide.deep).map(Number).sort((a, b) => a - b);
const focusNs = deepNs.filter((n) => guide.deep[n] && (guide.deep[n].answers || guide.deep[n].senior));

const css = `
  @page { size: A4; margin: 12mm 12mm 14mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: "Songti SC", "STSong", "SimSun", serif; color: #2b2622; background: #fff; font-size: 10.5pt; line-height: 1.5; }
  h1 { font-size: 20pt; margin: 0 0 4px; letter-spacing: .08em; }
  h2 { font-size: 13.5pt; margin: 16px 0 6px; border-bottom: 1.5px solid #b5452f; padding-bottom: 2px; page-break-after: avoid; }
  h3 { font-size: 11.5pt; margin: 10px 0 4px; color: #7a2e22; page-break-after: avoid; }
  p, li { margin: 0 0 4px; }
  .sub { color: #6a5f54; font-size: 9.5pt; margin-bottom: 8px; }
  .note { background: #f6efe0; border: 1px solid #e2d3b8; border-radius: 6px; padding: 8px 10px; font-size: 9.5pt; margin: 8px 0 12px; }
  .card { break-inside: avoid; border: 1px solid #e4d7c4; border-radius: 6px; padding: 8px 10px; margin: 0 0 8px; }
  .kicker { color: #b5452f; font-size: 9pt; letter-spacing: .08em; }
  .muted { color: #6a5f54; font-size: 9.5pt; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; margin: 6px 0 10px; }
  th, td { border: 1px solid #e0d3c0; padding: 3px 5px; vertical-align: top; text-align: left; }
  th { background: #f6efe0; }
  ol, ul { margin: 2px 0 6px; padding-left: 1.2em; }
  .ans { background: #f8f4ec; padding: 4px 8px; margin: 0 0 6px; }
  .q { font-weight: 700; }
  .footer { margin-top: 12px; font-size: 8.5pt; color: #7a7066; }
`;

function page(title, body) {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}<p class="footer">西游取经路讲义 · 正文据维基文库百回本核对</p></body></html>`;
}

function list(items) {
  return `<ul>${(items || []).map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
}

function deepCard(n, senior) {
  const step = byN.get(n);
  const card = guide.deep[n];
  if (!step || !card) return "";
  const answers = card.answers || [];
  const exam = (card.exam || []).map((q, i) => {
    const points = answers[i] || [];
    return `<p class="q">${i + 1}. ${esc(q)}</p>${points.length ? `<div class="ans">${list(points)}</div>` : ""}`;
  }).join("");
  const seniorHtml = senior && card.senior
    ? `<p class="kicker">高中进阶 · ${esc(card.senior.title || "")}</p><p>${esc(card.senior.close || "")}</p>${card.senior.ask ? `<p><strong>讨论：</strong>${esc(card.senior.ask)}</p>` : ""}${card.senior.link ? `<p class="muted"><strong>勾连：</strong>${esc(card.senior.link)}</p>` : ""}`
    : "";
  return `<article class="card">
    <p class="kicker">第${n}难 · ${esc(step.name)} · 第${step.chapter}回</p>
    <h3>${esc(card.titleZh || step.name)}</h3>
    <p>${esc(card.summaryZh || step.descZh)}</p>
    ${card.readZh ? `<p><strong>怎么读：</strong>${esc(card.readZh)}</p>` : ""}
    ${card.quoteZh ? `<p><strong>原文：</strong>「${esc(card.quoteZh)}」</p>` : ""}
    <p><strong>必记</strong></p>${list(card.knowledge)}
    ${senior ? "" : `<p><strong>常考与得分点</strong></p>${exam}`}
    <p><strong>易混：</strong>${esc(card.pitfall || "")}</p>
    ${seniorHtml}
  </article>`;
}

const junior = page("西游记 · 初中精读册", `
  <h1>西游记 · 初中精读册</h1>
  <p class="sub">名著阅读考点精析 · 回目、情节、人物、得分点与原文依据</p>
  <div class="note">
    <p>先掌握回目、地点、人物和结果，再按得分点作答。考试故事名用「三打白骨精」；原著第27回写尸魔，现形后脊梁上刻着「白骨夫人」。</p>
    <p>导读按八十一难排列情节。现代地名是联想，历史路线要另看玄奘西行的记载。</p>
  </div>
  <h2>一、全书怎么读</h2>
  <p>${esc(guide.book.themeZh)}</p>
  ${list(guide.book.structure.map((item) => `${item.span}　${item.label}：${item.tip}`))}
  ${list(guide.book.tips)}
  <h2>二、人物</h2>
  ${guide.characters.map((c) => `<article class="card"><h3>${esc(c.nameZh)}</h3><p class="muted">${esc(c.aliasZh)}</p><p>${esc(c.originZh)}</p><p>${esc((c.traits || []).join("、"))}</p>${c.evidenceZh ? `<p><strong>原文依据：</strong>${esc(c.evidenceZh)}</p>` : ""}</article>`).join("")}
  <h2>三、高频难精析</h2>
  ${focusNs.map((n) => deepCard(n, false)).join("")}
  <h2>四、简答得分点</h2>
  ${(study.shortAnswers || []).map((item, i) => `<article class="card"><p class="q">简答 ${i + 1} · 第${item[0]}难　${esc(item[1])}</p>${list(item[2])}</article>`).join("")}
  <h2>五、其余各难怎么读</h2>
  ${steps.filter((step) => !focusNs.includes(step.n)).map((step) => `<p><strong>第${step.n}难 ${esc(step.name)}：</strong>${esc((guide.deep[step.n] && guide.deep[step.n].readZh) || step.descZh)}</p>`).join("")}
  <h2>六、标签、因果链与主题</h2>
  <p>${esc(academy.historyJunior || "")}</p>
  <p><strong>可用标签：</strong>${(academy.juniorTags || []).map((tag) => esc(tag.label)).join("、")}</p>
  ${(academy.chains || []).map((chain) => `<article class="card"><h3>${esc(chain.title)}</h3><ol>${chain.steps.map((step) => `<li>第${step.n}难　${esc(step.text)}</li>`).join("")}</ol><p><strong>追问：</strong>${esc(chain.ask)}</p></article>`).join("")}
  ${(academy.juniorTasks || []).map((task) => `<article class="card"><h3>${esc(task.title)}</h3><p>${esc(task.prompt)}</p>${list(task.points)}</article>`).join("")}
`);

const hostRows = (rel.links || []).filter((link) => link.type === "mount" || link.type === "servant" || link.type === "subdue").map((link) => {
  const a = rel.people.get(link.a);
  const b = rel.people.get(link.b);
  return `<tr><td>${link.n || ""}</td><td>${esc(rel.types[link.type].label)}</td><td>${esc(a && a.name)}</td><td>${esc(b && b.name)}</td><td>${esc(link.note || link.src || "")}</td></tr>`;
}).join("");

const quick = page("西游记 · 速记册", `
  <h1>西游记 · 速记册</h1>
  <p class="sub">考前速查 · 八十一难、人物、收服关系与易错口径</p>
  <div class="note">考试故事名沿用通行叫法。原著专名在需要区分时注明。本册只列要点，展开分析见初中精读册。</div>
  <h2>一、八十一难速查</h2>
  <table><thead><tr><th>难</th><th>难名</th><th>回</th><th>地点</th><th>要点</th></tr></thead><tbody>
  ${steps.map((step) => `<tr><td>${step.n}</td><td>${esc(step.name)}</td><td>${step.chapter}</td><td>${esc(step.placeZh)}</td><td>${esc(step.n === 14 ? "灵吉用飞龙宝杖收黄风怪。定风丹当时未用，火焰山时才送给悟空。" : step.descZh)}</td></tr>`).join("")}
  </tbody></table>
  <h2>二、师徒与果位</h2>
  <table><thead><tr><th>人物</th><th>来历</th><th>果位</th></tr></thead><tbody>
  ${guide.characters.filter((c) => ["wukong", "tangseng", "bajie", "sha", "longma"].includes(c.id)).map((c) => {
    const title = (guide.book.titles || []).find((item) => c.nameZh.includes(item.who) || item.who.includes(c.nameZh));
    return `<tr><td>${esc(c.nameZh)}</td><td>${esc(c.originZh)}</td><td>${esc(title ? title.title : "")}</td></tr>`;
  }).join("")}
  </tbody></table>
  <h2>三、高频一口清</h2>
  ${[8, 17, 18, 20, 23, 31, 34, 43, 46, 48, 53, 61, 65, 81].map((n) => {
    const card = guide.deep[n];
    const step = byN.get(n);
    return `<p><strong>第${n}难 ${esc(card.titleZh || step.name)}：</strong>${esc(card.pitfall || card.summaryZh)}</p>`;
  }).join("")}
  <h2>四、妖怪、主人与收服</h2>
  <table><thead><tr><th>难</th><th>关系</th><th>甲</th><th>乙</th><th>说明</th></tr></thead><tbody>${hostRows}</tbody></table>
  <h2>五、易错口径</h2>
  ${list([
    "三打白骨精是考试名。第27回尸魔三变：村姑、老妇、老翁。贬书只写一次。",
    "第一次劝回悟空的是东海龙王。观音留下的是衣帽和紧箍咒。",
    "定风丹在火焰山由灵吉送给悟空。收黄风怪用的是飞龙宝杖。",
    "假美猴王是六耳猕猴。二心、心魔是寓意，身份以如来所说为准。",
    "八万四千里是扇飞的距离，五万余里是小须弥山到火焰山的距离。",
    "一调得假扇，二调得真扇又被骗回，四十九扇才断火根。",
    "小雷音的主人是弥勒。狮驼岭三魔由如来与文殊、普贤收束。",
    "第八十一难在东归通天河，老鼋淬水湿经。"
  ])}
`);

const seniorCards = focusNs.filter((n) => guide.deep[n].senior).map((n) => deepCard(n, true)).join("");
const senior = page("西游记 · 高中研读册", `
  <h1>西游记 · 高中研读册</h1>
  <p class="sub">整本书阅读 · 回目细读、原文证据与讨论题</p>
  <div class="note">《西游记》是初中必读名著，也可作为高中整本书延伸阅读。论述先立观点，再回到原文。示例只示范写法，可以另作有依据的判断。修心与反抗两种读法都要能引用文本。</div>
  <h2>一、阅读安排</h2>
  ${list((guide.book.senior || []).map((item) => `${item.title}：${item.text}`))}
  <h2>二、精读回目</h2>
  ${[7, 14, 27, 56, 57, 58, 59, 60, 61, 98, 99, 100].map((n) => {
    const ch = canon.chapters.find((item) => item.n === n);
    return `<p><strong>第${n}回</strong>　${esc(ch ? ch.title : "")}</p>`;
  }).join("")}
  <h2>三、人物证据</h2>
  ${guide.characters.map((c) => `<p><strong>${esc(c.nameZh)}：</strong>${esc(c.evidenceZh || c.originZh)}</p>`).join("")}
  <h2>四、重点难细读</h2>
  ${seniorCards}
  <h2>五、论述训练</h2>
  ${(study.seniorTasks || []).map((task, i) => `<article class="card">
    <h3>论述 ${i + 1} · ${esc(task.title)}</h3>
    <p>${esc(task.prompt)}</p>
    <p><strong>必备证据</strong></p>${list(task.evidence)}
    <p><strong>示例</strong></p><p>${esc(task.sample)}</p>
  </article>`).join("")}
  <h2>六、四维分析</h2>
  ${(academy.dimensions || []).map((dim) => `<article class="card"><h3>${esc(dim.title)}</h3><p>${esc(dim.lead)}</p>${dim.compare ? `<table><thead><tr><th>方面</th><th>历史玄奘</th><th>小说唐僧</th></tr></thead><tbody>${dim.compare.map((row) => `<tr><td>${esc(row.aspect)}</td><td>${esc(row.history)}</td><td>${esc(row.novel)}</td></tr>`).join("")}</tbody></table>` : ""}${dim.theories ? list(dim.theories.map((item) => `${item.name}：${item.use} 例如${item.example}`)) : ""}${dim.sections.map((section) => `<h3>${esc(section.title)}</h3>${section.quote ? `<p>「${esc(section.quote)}」${section.chapter ? `（第${section.chapter}回）` : ""}</p>` : ""}<p>${esc(section.text)}</p>${section.discuss ? `<p><strong>讨论：</strong>${esc(section.discuss)}</p>` : ""}${section.limit ? `<p class="muted"><strong>限定：</strong>${esc(section.limit)}</p>` : ""}${list(section.evidence)}`).join("")}</article>`).join("")}
  <h2>七、明代社会隐喻</h2>
  <p>${esc(academy.mingPrelude || "")}</p>
  ${(academy.ming || []).map((item) => `<article class="card"><h3>${esc(item.title)}</h3>${item.quote ? `<p>「${esc(item.quote)}」${item.chapter ? `（第${item.chapter}回）` : ""}</p>` : ""}<p>${esc(item.text)}</p>${item.analogy ? `<p><strong>可以类比：</strong>${esc(item.analogy)}</p>` : ""}${item.limit ? `<p class="muted"><strong>限定：</strong>${esc(item.limit)}</p>` : ""}${item.discuss ? `<p><strong>讨论：</strong>${esc(item.discuss)}</p>` : ""}${list(item.evidence)}</article>`).join("")}
  <h2>八、写作准备</h2>
  ${(academy.papers || []).map((paper) => `<article class="card"><h3>${esc(paper.title)}</h3><p>${esc(paper.prompt)}</p><p><strong>写法</strong></p>${list(paper.method)}<p><strong>依据</strong></p>${list(paper.evidence)}<p><strong>示例</strong></p><p>${esc(paper.sample)}</p></article>`).join("")}
`);

const files = [
  ["西游记初中精读册.html", junior],
  ["西游记速记册.html", quick],
  ["西游记高中研读册.html", senior]
];
for (const [name, html] of files) {
  fs.writeFileSync(path.join(outDir, name), html);
  console.log(name, html.length);
}
