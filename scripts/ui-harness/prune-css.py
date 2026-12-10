#!/usr/bin/env python3
"""Dev helper for the v3 rewrite: delete CSS rules whose every selector
matches one of the given regexes (also inside @media/@supports blocks).
Usage: prune-css.py file.css 'regex' ['regex' ...]  (prints removed selectors)"""
import re, sys

def blocks(text):
    """Yield (start, end, prelude, body) for each top-level block."""
    i, n = 0, len(text)
    while i < n:
        brace = text.find("{", i)
        if brace < 0: return
        depth, j = 1, brace + 1
        while j < n and depth:
            if text[j] == "/" and text[j+1:j+2] == "*":
                j = text.find("*/", j + 2) + 2; continue
            depth += {"{": 1, "}": -1}.get(text[j], 0); j += 1
        start = i
        yield start, j, text[i:brace], text[brace + 1:j - 1]
        i = j

def strip_comments(s): return re.sub(r"/\*.*?\*/", "", s, flags=re.S)

def prune(text, patterns, removed):
    out, last = [], 0
    for start, end, prelude, body in blocks(text):
        sel = strip_comments(prelude).strip()
        if sel.startswith("@media") or sel.startswith("@supports"):
            inner = prune(body, patterns, removed)
            if not strip_comments(inner).strip():
                out.append(text[last:start] + prelude.rstrip()[:0]); last = end
                removed.append(sel + " (emptied)")
            else:
                out.append(text[last:start] + prelude + "{" + inner + "}"); last = end
            continue
        if sel.startswith("@"):
            continue
        parts = [p.strip() for p in sel.split(",") if p.strip()]
        if parts and all(any(re.search(p, part) for p in patterns) for part in parts):
            # drop the rule and its leading comment/whitespace up to the previous rule
            out.append(text[last:start].rstrip(" \t") ); last = end
            removed.append(sel.replace("\n", " ")[:100])
    out.append(text[last:])
    return "".join(out)

path, patterns = sys.argv[1], sys.argv[2:]
src = open(path).read()
removed = []
result = re.sub(r"\n{3,}", "\n\n", prune(src, patterns, removed))
open(path, "w").write(result)
for r in removed: print(f"  - {r}")
print(f"{path}: removed {len(removed)} rules, {len(src) - len(result)} bytes")
