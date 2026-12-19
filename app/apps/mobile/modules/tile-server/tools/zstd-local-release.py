#!/usr/bin/env python3
"""(T1445) A SCRATCH COPY OF THE LIVE RELEASE WHOSE TILES ARE ZSTD, for a phone or the web to read through this machine's data
server (`pnpm tiles`). Nothing live is touched: the zstd archives and the patched manifest are written under OUT, the rest of
the release is symlinked.

    python zstd-local-release.py OUT [--live /path/to/canifishthis]      (needs `pip install zstandard pmtiles`)
    TILES_DIR=OUT/tiles RELEASE_ROOT=OUT/release TILE_PORT=39218 pnpm tiles     (from app/; the data server)

OUT must not be inside data/. It gets: tiles/{atlas,basemap}.pmtiles (pipeline.deliver.tiles.zstd_encode (the pipeline's one encoder) of the gzip archives LATEST's manifest names, sha256-checked, one
trained dictionary each, in their metadata), tiles/atlas.meta.json (the generated one when it is LATEST's build, else just LATEST's tile_version), release/ (LATEST and the other release folders
symlinked; the folder LATEST names holds symlinks to every file but `manifest.json`, which is a copy whose tiles.current
and basemap entries carry the new bytes and sha256, and whose tile patches are dropped: a patch is made from gzip bytes).
The tile id, the tile keys and every other file are the live ones, so the app sees the same release with only the codec changed.
"""
import argparse, hashlib, json, os, shutil, subprocess, sys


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
    rel_live = os.path.join(live, "data", "release")
    # The sources are LATEST's own archives, named by its manifest and checked against the sha256 it states: data/generated/
    # tiles/ holds the CANDIDATE of the last build (after a --hold-latest build it is not LATEST's), and pairing one build's
    # tiles with another build's bundle is a release the app would refuse or, worse, draw wrongly.
    latest = open(os.path.join(rel_live, "LATEST")).read().strip()
    m = json.load(open(os.path.join(rel_live, latest, "manifest.json")))
    src = {"atlas": m["tiles"]["current"], "basemap": m["basemap"]}
    os.makedirs(os.path.join(out, "tiles"), exist_ok=True)
    for name, entry in src.items():
        gz = os.path.join(rel_live, entry["url"])
        if not os.path.isfile(gz):
            sys.exit(f"LATEST {latest}: {name} {gz} is not on this machine")
        got = sha256(gz)
        if got != entry["sha256"]:
            sys.exit(f"LATEST {latest}: {name} {gz} has sha256 {got}, the manifest says {entry['sha256']}: refusing to build from it")
        dst = os.path.join(out, "tiles", f"{name}.pmtiles")
        if not os.path.exists(dst):
            subprocess.run([sys.executable, "-m", "pipeline.deliver.tiles.zstd_encode", gz, dst], check=True, cwd=live)
    # atlas.meta.json is the build's own file (not in the release): the generated one only when it is LATEST's build
    meta = os.path.join(out, "tiles", "atlas.meta.json")
    gen = os.path.join(live, "data", "generated", "tiles", "atlas.meta.json")
    gm = json.load(open(gen)) if os.path.isfile(gen) else {}
    if str(gm.get("tile_version", "")).split(".")[0] == str(src["atlas"]["id"]).split(".")[0] and gm.get("tile_version") == src["atlas"]["id"]:
        shutil.copyfile(gen, meta)
    else:
        print(f"NOTE: data/generated/tiles/atlas.meta.json is another build's (tile_version {gm.get('tile_version')}, LATEST {src['atlas']['id']}); "
              f"atlas.meta.json holds only LATEST's tile_version", file=sys.stderr)
        json.dump({"tile_version": src["atlas"]["id"]}, open(meta, "w"), indent=1)
    # the release root: everything symlinked, the LATEST folder rebuilt file by file around its patched manifest
    root = os.path.join(out, "release")
    os.makedirs(root, exist_ok=True)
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
    for key, name in (("tiles", "atlas"), ("basemap", "basemap")):
        entry = m["tiles"]["current"] if key == "tiles" else m["basemap"]
        z = os.path.join(out, "tiles", f"{name}.pmtiles")
        entry["bytes"], entry["sha256"], entry["codec"] = os.path.getsize(z), sha256(z), "zstd"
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
