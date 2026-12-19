#!/usr/bin/env python3
"""(T1445) A SCRATCH COPY OF THE LIVE RELEASE WHOSE TILES ARE ZSTD, for a phone or the web to read through this machine's data
server (`pnpm tiles`). Nothing live is touched: the zstd archives and the patched manifest are written under OUT, the rest of
the release is symlinked.

    python zstd-local-release.py OUT [--live /path/to/canifishthis]      (needs `pip install zstandard pmtiles`)
    TILES_DIR=OUT/tiles RELEASE_ROOT=OUT/release TILE_PORT=39218 pnpm tiles     (from app/; the data server)

OUT must not be inside data/. It gets: tiles/{atlas,basemap}.pmtiles (zstd-reencode.py of the live gzip archives, one
trained dictionary each, in their metadata), tiles/atlas.meta.json (copied), release/ (LATEST and the other release folders
symlinked; the folder LATEST names holds symlinks to every file but `manifest.json`, which is a copy whose tiles.current
and basemap entries carry the new bytes and sha256, and whose tile patches are dropped: a patch is made from gzip bytes).
The tile id, the tile keys and every other file are the live ones, so the app sees the same release with only the codec changed.
"""
import argparse, hashlib, json, os, subprocess, sys


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 22), b""):
            h.update(b)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--live", default=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), *[".."] * 6)))
    a = ap.parse_args()
    out = os.path.realpath(a.out)
    live = os.path.realpath(a.live)
    if out.startswith(os.path.join(live, "data") + os.sep):
        sys.exit(f"refusing OUT inside {live}/data: write beside the live files, never into them")
    tiles_live = os.path.join(live, "data", "generated", "tiles")
    rel_live = os.path.join(live, "data", "release")
    here = os.path.dirname(os.path.abspath(__file__))
    os.makedirs(os.path.join(out, "tiles"), exist_ok=True)
    for name in ("atlas", "basemap"):
        dst = os.path.join(out, "tiles", f"{name}.pmtiles")
        if not os.path.exists(dst):
            subprocess.run([sys.executable, os.path.join(here, "zstd-reencode.py"), os.path.join(tiles_live, f"{name}.pmtiles"), dst], check=True)
    meta = os.path.join(out, "tiles", "atlas.meta.json")
    with open(os.path.join(tiles_live, "atlas.meta.json")) as f, open(meta, "w") as g:
        g.write(f.read())
    # the release root: everything symlinked, the LATEST folder rebuilt file by file around its patched manifest
    root = os.path.join(out, "release")
    os.makedirs(root, exist_ok=True)
    latest = open(os.path.join(rel_live, "LATEST")).read().strip()
    for n in os.listdir(rel_live):
        if n not in (latest, "tiles", "basemap", "LATEST"):
            link = os.path.join(root, n)
            if not os.path.lexists(link):
                os.symlink(os.path.join(rel_live, n), link)
    # tiles/ and basemap/ are mirrored (real folders, symlinked files: the map's glyphs and sprites live in them too); the
    # two archives below replace their entries
    for top in ("tiles", "basemap"):
        for d, _, files in os.walk(os.path.join(rel_live, top)):
            to = os.path.join(root, os.path.relpath(d, rel_live))
            os.makedirs(to, exist_ok=True)
            for n in files:
                if not os.path.lexists(os.path.join(to, n)):
                    os.symlink(os.path.join(d, n), os.path.join(to, n))
    with open(os.path.join(root, "LATEST"), "w") as f:
        f.write(latest + "\n")
    rdir = os.path.join(root, latest)
    os.makedirs(rdir, exist_ok=True)
    for n in os.listdir(os.path.join(rel_live, latest)):
        link = os.path.join(rdir, n)
        if n != "manifest.json" and not os.path.lexists(link):
            os.symlink(os.path.join(rel_live, latest, n), link)
    m = json.load(open(os.path.join(rel_live, latest, "manifest.json")))
    for key, name in (("tiles", "atlas"), ("basemap", "basemap")):
        entry = m["tiles"]["current"] if key == "tiles" else m["basemap"]
        z = os.path.join(out, "tiles", f"{name}.pmtiles")
        entry["bytes"], entry["sha256"] = os.path.getsize(z), sha256(z)
        url = os.path.join(root, entry["url"])
        os.makedirs(os.path.dirname(url), exist_ok=True)
        if os.path.lexists(url):
            os.remove(url)
        os.symlink(z, url)
    m["tiles"].pop("patches", None)
    json.dump(m, open(os.path.join(rdir, "manifest.json"), "w"), indent=1)
    print(f"zstd release {latest} under {out}: tiles {m['tiles']['current']['bytes']} B, basemap {m['basemap']['bytes']} B")
    print(f"serve it:  cd app && TILES_DIR={out}/tiles RELEASE_ROOT={out}/release TILE_PORT=39218 pnpm tiles")


if __name__ == "__main__":
    main()
