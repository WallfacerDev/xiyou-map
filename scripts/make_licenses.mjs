// 生成 licenses.html：随网页和安装包分发的完整第三方许可声明。
// 依赖升级后重新运行：node scripts/make_licenses.mjs（需要 cargo，首次会下载依赖源码）。
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const TARGETS = [
  "aarch64-apple-darwin",
  "x86_64-apple-darwin",
  "x86_64-pc-windows-msvc",
  "aarch64-linux-android",
  "armv7-linux-androideabi",
];
// 对照 src-tauri/gen/android/app 与 tauri 的 Gradle 依赖；均为 Apache-2.0。
const ANDROID = [
  "AndroidX（Activity、AppCompat、Core、Lifecycle、WebKit 及其 AndroidX 依赖）— The Android Open Source Project",
  "Material Components for Android — Google",
  "Kotlin 标准库与 kotlinx.coroutines — JetBrains",
  "Jackson（core、annotations、databind、datatype-json-org）— FasterXML",
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const crates = new Map();
for (const target of TARGETS) {
  const meta = JSON.parse(execFileSync("cargo", [
    "metadata", "--format-version", "1", "--locked",
    "--manifest-path", join(root, "src-tauri/Cargo.toml"), "--filter-platform", target,
  ], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "inherit"] }));
  const packages = new Map(meta.packages.map((p) => [p.id, p]));
  const nodes = new Map(meta.resolve.nodes.map((n) => [n.id, n]));
  const queue = [meta.resolve.root];
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.pop();
    if (id !== meta.resolve.root) crates.set(id, packages.get(id));
    for (const dep of nodes.get(id).deps) {
      if (seen.has(dep.pkg) || !dep.dep_kinds.some((k) => k.kind === null)) continue;
      seen.add(dep.pkg);
      queue.push(dep.pkg);
    }
  }
}

const list = [...crates.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
const texts = new Map();
const bare = [];
let apache = "";
for (const p of list) {
  if (!p.license && !p.license_file) throw new Error(`${p.name} 没有许可信息`);
  const dir = dirname(p.manifest_path);
  let files = readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && /^(licen[sc]e|copying|copyright|notice|unlicense)/i.test(f.name))
    .map((f) => f.name);
  if (!apache) {
    const f = files.find((name) => /apache/i.test(name));
    const text = f && readFileSync(join(dir, f), "utf8");
    if (text && /END OF TERMS AND CONDITIONS/.test(text)) apache = text;
  }
  // 可选 MIT 的双许可组件按 MIT 使用，只需附 MIT 全文。
  const mit = files.filter((name) => /mit/i.test(name));
  if (mit.length && /\bMIT\b/.test(p.license || "") && !/\bAND\b/.test(p.license)) files = mit;
  if (!files.length) bare.push(p);
  for (const file of files) {
    const text = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n").trim();
    const key = text.replace(/\s+/g, " ");
    if (!texts.has(key)) texts.set(key, { text, users: [] });
    texts.get(key).users.push(`${p.name} ${p.version}`);
  }
}
if (!apache) throw new Error("没有找到 Apache-2.0 全文");

const ofl = readFileSync(join(root, "scripts/licenses/OFL-SourceHanSerif.txt"), "utf8").trim();
const webview2 = readFileSync(join(root, "scripts/licenses/WebView2.txt"), "utf8").replace(/^\uFEFF/, "").trim();
const mpl = list.filter((p) => /MPL-2\.0/.test(p.license || ""));
const source = (p) => `https://crates.io/crates/${p.name}/${p.version}`;
const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const block = (title, text) => `<details><summary>${esc(title)}</summary><pre>${esc(text)}</pre></details>`;

const html = `<!DOCTYPE html>
<!-- 由 scripts/make_licenses.mjs 生成，请勿手改 -->
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>许可与来源 · 西游取经路</title>
<style>
body { max-width: 860px; margin: 0 auto; padding: calc(20px + env(safe-area-inset-top)) 18px 48px; background: #f3eee4; color: #2b2622; font: 15px/1.7 system-ui, sans-serif; }
a { color: #a03c28; overflow-wrap: anywhere; }
summary { cursor: pointer; padding: 4px 0; overflow-wrap: anywhere; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12px; line-height: 1.5; background: #fffaf0; padding: 12px; border-radius: 8px; }
</style>
</head>
<body>
<p><a href="./index.html">← 返回首页</a></p>
<h1>许可与来源</h1>

<nav aria-label="许可目录">
<ul>
<li><a href="#project-terms">项目使用许可</a></li>
<li><a href="#text-sources">正文许可与整理说明</a></li>
<li><a href="#artwork">图标与底图</a></li>
<li><a href="#software">第三方软件组件</a></li>
</ul>
</nav>

<h2 id="project-terms">项目使用许可</h2>
<p>官方网页与安装包可用于个人学习和课堂教学。原创内容的其他用途以项目许可全文为准。</p>
${block("本项目许可（保留所有权利）", readFileSync(join(root, "LICENSE"), "utf8").trim())}

<h2 id="text-sources">正文许可与整理说明</h2>
<p>明代小说《西游记》原著通常署名吴承恩，属公有领域。本站使用 <a href="https://zh.wikisource.org/wiki/西遊記" target="_blank" rel="noopener noreferrer">维基文库《西游记》</a>的电子整理本。阅读器在每一回提供原始页面链接，页面历史可查阅该回贡献记录。</p>
<p>本站将正文整理为离线纯文本，简体用 OpenCC 转换，并清理了个别字形和排版。难簿摘自第99回，并按该回叙事补记第81难。维基文库受保护的整理内容及本站对这些内容的修改依 <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans">CC BY-SA 4.0</a> 共享。原著继续属于公有领域。</p>
<h2 id="artwork">图标</h2>
<ul>
<li>图标中的「西」字：思源宋体 Source Han Serif，© Adobe，SIL Open Font License 1.1。</li>
</ul>
${block("SIL Open Font License 1.1（思源宋体）", ofl)}

<h2 id="software">第三方软件组件</h2>
<p>以下清单汇总桌面与 Android 安装包所用的软件组件。具体依赖因平台而异。</p>
<h3>MPL-2.0 组件</h3>
<p>未经修改，源码可从下列地址取得：</p>
<ul>
${mpl.map((p) => `<li><a href="${source(p)}">${esc(p.name)} ${esc(p.version)}</a></li>`).join("\n")}
</ul>
<h3>Android 组件（Apache-2.0）</h3>
<ul>
${ANDROID.map((s) => `<li>${esc(s)}</li>`).join("\n")}
</ul>
${block("Apache License 2.0 全文", apache)}
<h3>Rust 组件（${list.length} 个）</h3>
<details><summary>组件清单</summary><ul>
${list.map((p) => `<li><a href="${source(p)}">${esc(p.name)} ${esc(p.version)}</a> — ${esc(p.license || p.license_file)}</li>`).join("\n")}
</ul></details>
<p>Rust 标准库：The Rust Project Developers，MIT OR Apache-2.0。</p>
${block("Microsoft WebView2 SDK 加载器（仅 Windows）", webview2)}
<h3>各组件附带的许可全文</h3>
${[...texts.values()].map(({ text, users }) => block(users.join("、"), text)).join("\n")}
<h3>源码包未附许可全文的组件</h3>
<p>按其声明的许可使用。Apache-2.0、BSD-3-Clause 和 MPL-2.0 全文见上，MIT 全文见下。</p>
<ul>
${bare.map((p) => `<li>${esc(p.name)} ${esc(p.version)} — ${esc(p.license)}${p.authors.length ? `，© ${esc(p.authors.join(", "))}` : ""}</li>`).join("\n")}
</ul>
${block("MIT License", MIT)}
</body>
</html>
`;
writeFileSync(join(root, "licenses.html"), html);
console.log(`licenses.html：${list.length} 个 Rust 组件，${texts.size} 份许可全文，${Math.round(html.length / 1024)} KB`);
console.log("MPL-2.0：", mpl.map((p) => p.name).join(", "));
console.log("未附全文：", bare.map((p) => `${p.name} (${p.license})`).join(", "));
