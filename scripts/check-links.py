#!/usr/bin/env python3
"""Checks that every relative link and image in the repository's Markdown files points at a file that exists.
External links (http, https, mailto) are not fetched. Anchors are checked only for files in the repo, and only
that the file exists, not that the heading does.   python3 -I scripts/check-links.py"""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
skip = {".tools", "node_modules", ".git", "dist", "dist-wallet", "research"}
link = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
bad = 0
for md in sorted(root.rglob("*.md")):
    if skip & set(md.relative_to(root).parts):
        continue
    text = re.sub(r"```.*?```", "", md.read_text(encoding="utf-8"), flags=re.S)
    for m in link.finditer(text):
        t = m.group(1)
        if re.match(r"^(https?:|mailto:|#)", t):
            continue
        path = t.split("#")[0]
        if not path:
            continue
        dest = (root / path.lstrip("/")) if path.startswith("/") else (md.parent / path)
        if not dest.exists():
            print(f"{md.relative_to(root)}: broken link {t}")
            bad += 1
print("all links resolve" if not bad else f"{bad} broken links")
sys.exit(1 if bad else 0)
