"""sha256 of every file under a folder, as sorted `<sha>  <path>` lines (bench T1643, never merged)."""
import hashlib, os, sys
from concurrent.futures import ThreadPoolExecutor
root = sys.argv[1]
names = sorted(os.path.relpath(os.path.join(d, f), root) for d, _, fs in os.walk(root) for f in fs)
def one(n): return hashlib.sha256(open(os.path.join(root, n), "rb").read()).hexdigest()
with ThreadPoolExecutor(4) as x, open(sys.argv[2], "w") as out:
    for n, h in zip(names, x.map(one, names)): out.write(f"{h}  {n}\n")
print(f"{len(names)} files, {sum(os.path.getsize(os.path.join(root, n)) for n in names) / 1e6:.0f} MB of bytes hashed")
