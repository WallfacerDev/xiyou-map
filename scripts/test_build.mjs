import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("../", import.meta.url);
const fixture = await mkdtemp(join(tmpdir(), "xiyou-build-"));
try {
  for (const path of ["assets", "css", "js", "text", "index.html", "licenses.html", "manifest.webmanifest", "sw.js", ".nojekyll"]) {
    await cp(new URL(path, root), join(fixture, path), { recursive: true });
  }
  await mkdir(join(fixture, "scripts"));
  for (const script of ["build-web.mjs", "build-pages.mjs", "make_handouts.mjs"]) {
    await cp(new URL(`scripts/${script}`, root), join(fixture, "scripts", script));
  }
  execFileSync(process.execPath, [join(fixture, "scripts/build-web.mjs")]);
  const dist = join(fixture, "dist");
  const html = await readFile(join(dist, "index.html"), "utf8");
  assert.match(html, /<html lang="zh-CN" data-tauri>/);
  assert.doesNotMatch(html, /rel="manifest"/);
  for (const [, path] of html.matchAll(/(?:href|src)="((?:assets|css|js)\/[^"?]+)(?:\?[^"]*)?"/g)) {
    assert((await readFile(join(dist, path))).length, `打包页面引用缺失或为空的资源 ${path}`);
  }
  assert(html.includes('href="licenses.html"'));
  const licenses = await readFile(join(dist, "licenses.html"), "utf8");
  assert.match(licenses, /id="text-sources"/, "安装包缺少正文许可说明入口");
  assert.match(licenses, /CC BY-SA 4\.0/);
  assert.match(licenses, /tauri-plugin-opener/);
  const icon = "assets/apple-touch-icon.png";
  assert(html.includes(`href="${icon}"`));
  assert.deepEqual(await readFile(join(dist, icon)), await readFile(new URL(icon, root)));
  for (const dir of ["chapters", "chapters-orig"]) {
    assert.equal((await readdir(join(dist, "text", dir))).length, 100);
  }
  console.log("Tauri 网页资源、图标和简繁全文打包回归通过");
  execFileSync(process.execPath, [join(fixture, "scripts/build-pages.mjs")]);
  const site = join(fixture, "_site");
  const siteHtml = await readFile(join(site, "index.html"), "utf8");
  assert.doesNotMatch(siteHtml, /id="web-handouts" hidden/);
  const handouts = [...siteHtml.matchAll(/href="(print\/西游记([^"]+)\.html)"/g)];
  assert.deepEqual(handouts.map(([, , title]) => title), ["初中精读册", "速记册", "高中研读册"]);
  for (const [, path, title] of handouts) {
    const handout = await readFile(join(site, path), "utf8");
    assert(handout.includes(`<title>西游记 · ${title}</title>`), `讲义标题有误：${path}`);
  }
  console.log("Pages 三份讲义入口和产物通过");
} finally {
  await rm(fixture, { recursive: true, force: true });
}
