#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Convert traditional chapter texts to simplified Chinese via OpenCC t2s.

Layout after run:
  text/chapters-orig/NNN.txt  — traditional (Wikisource cache)
  text/chapters/NNN.txt       — simplified (default for classroom)
  text/index.json             — headlines converted to simplified
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEXT = ROOT / "text"
CHAPTERS = TEXT / "chapters"
ORIG = TEXT / "chapters-orig"


# OpenCC t2s maps 衕 → 同, which breaks the ordeal name 稀柿衕 / 稀屎衕.
PROPER_NOUNS = (
    ("稀柿同", "稀柿衕"),
    ("稀屎同", "稀屎衕"),
)


def restore_proper_nouns(text: str) -> str:
    for src, dst in PROPER_NOUNS:
        text = text.replace(src, dst)
    return text


def get_converter():
    try:
        from opencc import OpenCC
    except ImportError as exc:
        raise SystemExit(
            "需要 OpenCC。可在项目内执行:\n"
            "  python3 -m venv .venv && .venv/bin/pip install opencc-python-reimplemented\n"
            "  .venv/bin/python scripts/simplify_chapters.py"
        ) from exc
    return OpenCC("t2s")


def convert_all(cc, force: bool = False) -> tuple[int, int]:
    sources = [ORIG / f"{n:03d}.txt" for n in range(1, 101)]
    texts = {p: p.read_text(encoding="utf-8") for p in sources if p.is_file()}
    missing = [p.stem for p in sources if not texts.get(p, "").strip()]
    if missing:
        raise ValueError("缺少繁体原文回号 " + "、".join(missing))

    CHAPTERS.mkdir(parents=True, exist_ok=True)
    done = skipped = 0
    for src, trad in texts.items():
        out = CHAPTERS / src.name
        if not force and out.is_file() and out.stat().st_mtime >= src.stat().st_mtime and out.stat().st_size > 200:
            skipped += 1
            continue
        simp = restore_proper_nouns(cc.convert(trad))
        out.write_text(simp if simp.endswith("\n") else simp + "\n", encoding="utf-8")
        done += 1
        print(f"OK   {src.name}  {len(trad)} → {len(simp)}")
    return done, skipped


def main() -> int:
    from fetch_wikisource import collect_chapters, write_indexes

    manifest_path = TEXT / "manifest.json"
    previous = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    try:
        if not (TEXT / "nanbu.txt").is_file():
            raise ValueError("缺少 text/nanbu.txt，请使用抓取脚本重建")
        done, skipped = convert_all(get_converter(), force="--force" in sys.argv)
        write_indexes(collect_chapters(), fetched_at=previous.get("fetchedAt"))
    except (OSError, ValueError) as exc:
        print(f"重建失败，保留现有正文索引。{exc}", file=sys.stderr)
        return 1
    print(f"Done: converted={done}, skipped={skipped}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
