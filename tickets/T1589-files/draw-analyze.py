import sys, json, statistics as st, collections
plat, f = sys.argv[1], sys.argv[2]
rows = [json.loads(l) for l in open(f)]
bad = [r for r in rows if 'error' in r or r.get('firstDrawMs') is None]
print(plat, "samples", len(rows), "failed/no-draw", len(bad))
rows = [r for r in rows if 'error' not in r]
cells = collections.defaultdict(list)
for r in rows: cells[(r['z'], r['variant'])].append(r)
def med(v): v = [x for x in v if x is not None]; return st.median(v) if v else float('nan')
hdr = "| zoom | variant | n | first draw ms (med) | " + ("p50 / p95 / p99 frame ms | frames >20 ms % | >50 ms % |" if plat == 'android' else "frames per busy second | JS lag max ms |")
print(hdr); print("|---|---|---|---|---|---|---|" if plat == 'android' else "|---|---|---|---|---|---|")
zs = sorted({z for z, _ in cells})
for z in zs:
    base = None
    for v in ("today", "a4"):
        c = cells.get((z, v), [])
        if not c: continue
        fd = med([r['firstDrawMs'] for r in c])
        if plat == 'android':
            fr = sum(r['frames'] for r in c); o20 = sum(r['over20'] for r in c); o50 = sum(r['over50'] for r in c)
            print(f"| z{z} | {v} | {len(c)} | {fd:.0f} | {med([r['p50'] for r in c]):.1f} / {med([r['p95'] for r in c]):.1f} / {med([r['p99'] for r in c]):.1f} | {100*o20/max(fr,1):.1f} | {100*o50/max(fr,1):.2f} |")
        else:
            print(f"| z{z} | {v} | {len(c)} | {fd:.0f} | {med([r['framesPerBusySecond'] for r in c]):.1f} | {med([r['jsLagMax'] for r in c]):.0f} |")
# ratio table
print()
print("| zoom | first draw a4/today | " + ("p95 frame a4/today | >20 ms share a4 - today (pts) |" if plat == 'android' else "fps a4/today |"))
print("|---|---|---|---|" if plat == 'android' else "|---|---|---|")
for z in zs:
    t, a = cells.get((z, 'today'), []), cells.get((z, 'a4'), [])
    if not t or not a: continue
    r1 = med([r['firstDrawMs'] for r in a]) / med([r['firstDrawMs'] for r in t])
    if plat == 'android':
        r2 = med([r['p95'] for r in a]) / med([r['p95'] for r in t])
        sh = lambda c: 100 * sum(r['over20'] for r in c) / max(sum(r['frames'] for r in c), 1)
        print(f"| z{z} | {r1:.2f}x | {r2:.2f}x | {sh(a)-sh(t):+.1f} |")
    else:
        r2 = med([r['framesPerBusySecond'] for r in a]) / med([r['framesPerBusySecond'] for r in t])
        print(f"| z{z} | {r1:.2f}x | {r2:.2f}x |")
