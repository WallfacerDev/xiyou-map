import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const site = new URL("_site/", root);
await mkdir(site, { recursive: true });
const files = ["licenses.html", "manifest.webmanifest", "sw.js", ".nojekyll", "assets", "css", "js", "text"];
await Promise.all(files.map((file) => cp(new URL(file, root), new URL(file, site), { recursive: true })));
execFileSync(process.execPath, [fileURLToPath(new URL("make_handouts.mjs", import.meta.url)), "_site/print"], { stdio: "inherit" });
const html = await readFile(new URL("index.html", root), "utf8");
await writeFile(new URL("index.html", site), html.replace('id="web-handouts" hidden', 'id="web-handouts"'));
