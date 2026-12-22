"""Two hash_tree lists held to each other, every file (bench T1643, never merged)."""
import sys
def read(p): return {l[66:].rstrip("\n"): l[:64] for l in open(p)}
a, b = read(sys.argv[1]), read(sys.argv[2])
only_a, only_b = sorted(set(a) - set(b)), sorted(set(b) - set(a))
diff = sorted(n for n in a if n in b and a[n] != b[n])
print(f"{sys.argv[1]}: {len(a)} files, {sys.argv[2]}: {len(b)} files; same {len(set(a) & set(b)) - len(diff)}, differ {len(diff)}, only first {len(only_a)}, only second {len(only_b)}")
for w, xs in (("differ", diff), ("only first", only_a), ("only second", only_b)):
    for n in xs[:15]: print("  ", w, n)
