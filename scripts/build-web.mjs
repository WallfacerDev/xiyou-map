import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const files = [
  "licenses.html",
  "assets/favicon.svg",
  "assets/apple-touch-icon.png",
  "css/",
  "js/",
  "text/index.json",
  "text/chapters/",
  "text/chapters-orig/",
];

const html = await readFile(new URL("index.html", root), "utf8");
const appHtml = html
  .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-tauri>')
  .replace(/^\s*<link rel="manifest"[^>]*>\r?\n/m, "\n");

await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await Promise.all(files.map((file) =>
  cp(fileURLToPath(new URL(file, root)), fileURLToPath(new URL(file, dist)), { recursive: true })
));
await writeFile(new URL("index.html", dist), appHtml);
