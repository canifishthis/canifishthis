"""What differs between the profile's builds, page by page, in words (bench T1643, never merged)."""
import difflib, glob, gzip, os, re
def page(d, w): return gzip.open(f"/tmp/{d}/seo/water/{w}/index.html.gz", "rt", encoding="utf8").read()
ws = sorted(os.path.basename(os.path.dirname(p)) for p in glob.glob("/tmp/today/seo/water/*/index.html.gz"))
for other in ("one", "split"):
    for w in ws:
        a, b = page("today", w), page(other, w)
        if a == b: continue
        x, y = re.split(r"(<[^>]+>)", a), re.split(r"(<[^>]+>)", b)
        print(f"== {w}: today {len(a)} B, {other} {len(b)} B")
        n = 0
        for t, i1, i2, j1, j2 in difflib.SequenceMatcher(None, x, y, autojunk=False).get_opcodes():
            if t == "equal": continue
            n += 1
            if n <= 6: print("  today:", "".join(x[i1:i2])[:700] or "(nothing)", f"\n  {other}:", "".join(y[j1:j2])[:700] or "(nothing)")
        print("  places that differ:", n)
