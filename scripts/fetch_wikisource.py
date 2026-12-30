#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Fetch Journey to the West chapters from zh.wikisource into local offline text."""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

UA = (
    "XiyouMapOfflineMirror/1.0 "
    "(educational offline cache of public-domain Journey to the West; "
    "local LAN only)"
)
API = "https://zh.wikisource.org/w/api.php"
ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "text"
CHAPTERS_DIR = OUT_DIR / "chapters"
ORIG_DIR = OUT_DIR / "chapters-orig"


class BodyText(HTMLParser):
    """Strip Wikisource chrome; keep body paragraphs and verse lines."""

    SKIP_TAGS = {"script", "style", "noscript", "sup"}
    DROP_IDS = {"headerContainer", "footerContainer", "toc"}
    DROP_CLASS_SUB = (
        "mw-editsection",
        "reference",
        "noprint",
        "hatnote",
        "navigation-not-searchable",
        "ws-noexport",
        "licensetpl",
        "similar",
        "metadata",
    )

    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.skip = 0

    def _should_drop(self, tag: str, attrs: dict[str, str]) -> bool:
        if tag in self.SKIP_TAGS:
            return True
        if attrs.get("id", "") in self.DROP_IDS:
            return True
        cls = attrs.get("class", "")
        return any(c in cls for c in self.DROP_CLASS_SUB)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        if self.skip:
            self.skip += 1
            return
        if self._should_drop(tag, ad):
            self.skip = 1
            return
        if tag in {"br", "p", "div", "dd", "dt", "li", "h1", "h2", "h3", "tr"}:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if self.skip:
            self.skip -= 1
            return
        if tag in {"p", "div", "dd", "li", "h1", "h2", "h3"}:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self.skip:
            self.parts.append(data)


def api_get(params: dict, retries: int = 8) -> dict:
    q = urllib.parse.urlencode(params)
    url = f"{API}?{q}"
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent": UA, "Accept": "application/json"}
            )
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            last_err = exc
            if exc.code in {429, 503, 502}:
                wait = 2.5 * (attempt + 1) ** 1.4
                print(
                    f"  retry {attempt + 1}/{retries} after HTTP {exc.code}, sleep {wait:.1f}s",
                    file=sys.stderr,
                )
                time.sleep(wait)
                continue
            raise
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            time.sleep(2.0 * (attempt + 1))
    raise RuntimeError(f"API failed after retries: {last_err}")


def post_clean(text: str) -> str:
    text = text.replace("\xa0", " ").replace("\u3000", "　")
    # Wikisource Unihan footnotes sometimes split 金兜 → annotation + 山遇怪
    text = re.sub(r"Unicode缺字", "", text)
    text = re.sub(r"兜本作[「\"].*?[」\"]，?", "金兜", text)
    text = re.sub(r"⿰山兜", "金兜", text)
    text = re.sub(r"(?<!金兜)山遇怪三十九", "金兜山遇怪三十九", text)

    cleaned: list[str] = []
    for line in text.splitlines():
        s = line.strip()
        if not s:
            cleaned.append("")
            continue
        if s in {"←", "→", "导航", "目录", "编辑", "注意", "姊妹计划: 数据项", "姊妹计划：数据项"}:
            continue
        if "本页面含有" in s and "Unihan" in s:
            continue
        if s.startswith("作者："):
            continue
        if re.fullmatch(r"[←→\s]+", s):
            continue
        cleaned.append(line.rstrip())

    text = "\n".join(cleaned)
    # Drop trailing Wikisource sister/project footers
    cut = re.search(r"\n(?:分类|Categories|姊妹计划)[:：]", text)
    if cut:
        text = text[: cut.start()]
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text


def html_to_text(raw_html: str) -> str:
    parser = BodyText()
    parser.feed(raw_html)
    return post_clean("".join(parser.parts))


def fetch_chapter_html(n: int) -> tuple[str, str]:
    title = f"西遊記/第{n:03d}回"
    data = api_get(
        {
            "action": "parse",
            "page": title,
            "prop": "text|displaytitle",
            "format": "json",
            "formatversion": "2",
            "disableeditsection": "1",
            "disabletoc": "1",
            "variant": "zh-hant",
        }
    )
    if "error" in data:
        raise RuntimeError(str(data["error"]))
    parsed = data["parse"]
    return parsed.get("title", title), html_to_text(parsed.get("text", ""))


def wikitext_to_plain(wt: str) -> str:
    prev = None
    while prev != wt:
        prev = wt
        wt = re.sub(r"\{\{[^{}]*\}\}", "", wt)
    wt = re.sub(r"\{\|[\s\S]*?\|\}", "", wt)
    wt = re.sub(r"\[\[[^|\]]*\|([^\]]+)\]\]", r"\1", wt)
    wt = re.sub(r"\[\[([^\]]+)\]\]", r"\1", wt)
    wt = re.sub(r"'{2,}", "", wt)
    wt = re.sub(r"<[^>]+>", "", wt)
    wt = re.sub(r"^[:;#*]+", "", wt, flags=re.M)
    return post_clean(wt)


def fetch_chapter_wikitext(n: int) -> tuple[str, str]:
    title = f"西遊記/第{n:03d}回"
    data = api_get(
        {
            "action": "query",
            "titles": title,
            "prop": "revisions",
            "rvslots": "main",
            "rvprop": "content",
            "format": "json",
            "formatversion": "2",
        }
    )
    page = data["query"]["pages"][0]
    if page.get("missing"):
        raise RuntimeError("missing page")
    content = page["revisions"][0]["slots"]["main"]["content"]
    content = re.sub(r"\{\{header[\s\S]*?\}\}", "", content, count=1)
    content = re.sub(r"\{\{CJK-New-Char[\s\S]*?\}\}", "", content)
    return title, wikitext_to_plain(content)


def extract_nanbu(ch99_text: str) -> str:
    """Extract the 80-ordeal litany from ch.99 and annotate the 81st ordeal."""
    m = re.search(
        r"(蒙差揭谛[^\n]*\n)?(金蝉遭贬[^\n]*[\s\S]*?凌云渡脱胎八十难[^\n]*)",
        ch99_text,
    )
    if not m:
        m = re.search(
            r"(蒙差揭諦[^\n]*\n)?(金蟬遭貶[^\n]*[\s\S]*?凌雲渡脫胎八十難[^\n]*)",
            ch99_text,
        )
    if m:
        head = (m.group(1) or "").strip()
        body = m.group(2).strip()
        # 第九十九回诸神呈给观音的难簿为八十难；第八十一难为东归湿经，文中后补。
        extra = "老鼋淬水湿经第八十一难。"
        if "第八十一难" not in body and "第八十一難" not in body:
            body = body + "\n" + extra
        note = (
            "\n\n（前八十难据第九十九回诸神呈给观音的难簿；第八十一难为东归通天河老鼋淬水湿经所补。"
            "本文件可由 scripts/fetch_wikisource.py --force-nanbu 自 099.txt 重生。）"
        )
        text = (head + "\n" + body).strip() if head else body
        return text + note
    raise ValueError("第 99 回未找到难簿段落")


def fetch_one(n: int) -> tuple[str, str, str]:
    title, text = fetch_chapter_html(n)
    method = "html-zh-hant"
    if len(text) < 400:
        title, text = fetch_chapter_wikitext(n)
        method = "wikitext"
    if len(text) < 400:
        raise RuntimeError(f"too short ({len(text)} chars) via {method}")
    return title, text, method


def collect_chapters() -> list[dict]:
    chapters = []
    for n in range(1, 101):
        filename = f"{n:03d}.txt"
        text = (CHAPTERS_DIR / filename).read_text(encoding="utf-8")
        first = next(line.strip() for line in text.splitlines() if line.strip())
        chapters.append({
            "n": n,
            "page": f"西遊記/第{n:03d}回",
            "file": f"chapters/{filename}",
            "chars": len(text),
            "headline": first[:80],
        })
    return chapters


def write_indexes(
    chapters: list[dict], *, fetched_at: str | None = None
) -> None:
    """Write manifest.json (rich) and derive index.json (reader-facing) from it."""
    manifest = {
        "work": "西游记",
        "workTraditional": "西遊記",
        "author": "吴承恩",
        "source": "维基文库",
        "sourceUrl": "https://zh.wikisource.org/wiki/西遊記",
        "licenseNote": "公有领域文本；据维基文库整理本本地离线缓存，供局域网阅览。",
        "fetchedAt": fetched_at or time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "chapterCount": len(chapters),
        "variantZh": "简体",
        "origDir": "chapters-orig",
        "chapters": chapters,
        "nanbuFile": "nanbu.txt",
        "missing": [],
        "failed": [],
    }
    (OUT_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    # Reader only needs index.json; keep it a projection of manifest.
    index = {
        "workZh": manifest["work"],
        "authorZh": manifest["author"],
        "sourceZh": "维基文库（本地离线缓存）",
        "variantZh": "简体",
        "origDir": "chapters-orig",
        "chapters": [
            {"n": c["n"], "file": c["file"], "headline": c["headline"]} for c in chapters
        ],
        "nanbu": manifest["nanbuFile"],
    }
    (OUT_DIR / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> int:
    from simplify_chapters import convert_all, get_converter, restore_proper_nouns

    only, force, force_nanbu = parse_argv(sys.argv[1:])
    cc = get_converter()
    if not fetch_archive(only, force):
        print("抓取未完成，保留现有正文索引。", file=sys.stderr)
        return 1

    nanbu_path = OUT_DIR / "nanbu.txt"
    try:
        ch99 = (ORIG_DIR / "099.txt").read_text(encoding="utf-8")
        extracted = restore_proper_nouns(cc.convert(extract_nanbu(ch99)))
        convert_all(cc, force=force)
    except (OSError, ValueError) as exc:
        print(f"重建失败，保留现有正文索引。{exc}", file=sys.stderr)
        return 1

    if force_nanbu or not nanbu_path.exists():
        nanbu_path.write_text(extracted + "\n", encoding="utf-8")
    else:
        (OUT_DIR / "nanbu.from99.txt").write_text(extracted + "\n", encoding="utf-8")

    write_indexes(collect_chapters())
    print("\nDone: 100/100")
    return 0


def parse_argv(argv: list[str]) -> tuple[list[int], bool, bool]:
    parser = argparse.ArgumentParser(description="抓取维基文库繁体归档并重建本地简体正文")
    parser.add_argument("chapters", type=int, nargs="*", metavar="回号")
    parser.add_argument("--force", action="store_true", help="重新抓取指定回目")
    parser.add_argument("--force-nanbu", action="store_true", help="从第 99 回重建难簿")
    args = parser.parse_args(argv)
    if any(n < 1 or n > 100 for n in args.chapters):
        parser.error("回号须在 1–100 之间")
    return args.chapters or list(range(1, 101)), args.force, args.force_nanbu


def fetch_archive(chapters: list[int], force: bool) -> bool:
    ORIG_DIR.mkdir(parents=True, exist_ok=True)
    complete = True
    for n in chapters:
        out_orig = ORIG_DIR / f"{n:03d}.txt"
        if out_orig.exists() and out_orig.stat().st_size > 800 and not force:
            print(f"SKIP {n:03d}  cached orig {out_orig.stat().st_size}")
            continue
        try:
            _, text, method = fetch_one(n)
            out_orig.write_text(text + "\n", encoding="utf-8")
            first = next(line.strip() for line in text.splitlines() if line.strip())
            print(f"OK   {n:03d}  {len(text):6d}  [{method}]  {first[:36]}")
        except Exception as exc:  # noqa: BLE001
            complete = False
            print(f"FAIL {n:03d}  {exc}", file=sys.stderr)
        time.sleep(1.25)
    return complete


if __name__ == "__main__":
    raise SystemExit(main())
