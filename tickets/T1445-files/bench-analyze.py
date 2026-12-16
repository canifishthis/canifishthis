import sys, json, statistics as st, collections, glob
S="/private/tmp/claude-502/s/933146254675/scratchpad"
def load(files, rows):
    # per (fmt, idx): median over runs of ns
    d = collections.defaultdict(list); meta = {}
    for f in files:
        for l in open(f):
            fm, i, rl, cl, ns = l.split(); d[(fm, int(i))].append(float(ns)); meta[int(i)] = (int(rl), rows[int(i)][0])
    return {k: st.median(v) for k, v in d.items()}, meta
def table(label, files, rows, name):
    t, meta = load(files, rows)
    fm = ["gzip", "deflate_dict", "zstd_dict"]
    out = [f"{label} {name}: tiles {len(meta)}, runs {len(files)}"]
    out.append("| tiles | n | MB raw | gzip us (med / mean) | deflate+dict us | zstd-19+dict us | zstd vs gzip | deflate+dict vs gzip |")
    out.append("|---|---|---|---|---|---|---|---|")
    groups = [("all", lambda z: True), ("z<=10", lambda z: z <= 10), ("z11", lambda z: z == 11), ("z12", lambda z: z == 12)]
    for g, pred in groups:
        ids = [i for i, (rl, z) in meta.items() if pred(z)]
        if not ids: continue
        cell = {}
        for f in fm:
            v = [t[(f, i)] / 1000 for i in ids]; cell[f] = (st.median(v), st.mean(v))
        raw = sum(meta[i][0] for i in ids) / 1e6
        out.append(f"| {g} | {len(ids)} | {raw:.1f} | {cell['gzip'][0]:.1f} / {cell['gzip'][1]:.1f} | {cell['deflate_dict'][0]:.1f} / {cell['deflate_dict'][1]:.1f} | {cell['zstd_dict'][0]:.1f} / {cell['zstd_dict'][1]:.1f} | {cell['zstd_dict'][1]/cell['gzip'][1]:.2f}x | {cell['deflate_dict'][1]/cell['gzip'][1]:.2f}x |")
    return "\n".join(out)
if __name__ == "__main__":
    plat, name = sys.argv[1], sys.argv[2]
    rows = json.load(open(f"{S}/t/{name}.rows.json"))
    files = sorted(glob.glob(f"{S}/bench/{plat}-{name}-*.txt"))
    print(table(plat, files, rows, name))
