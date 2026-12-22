"""THE SITE-VERSION GATE ON A STAGING UPLOAD (T483 fast-fail, 2026-11-09).

    python -m pipeline.deliver.release.site_gate data/release/<r>/manifest.json [--min-app-version X.Y.Z] [--site URL]

caught (2026-11-09): release r-d14bdb180f55 went up with minAppVersion 0.7.0 while the deployed staging web site was an
older build (0.6.9): the site's app refused the release and the smoke test failed AFTER the upload ("The map data could
not be loaded"). The site must be at least the oldest app the release lets apply it, so the site is redeployed FIRST.

THE OTHER WAY ROUND (T1493): `--building app/apps/mobile/app.json` asks it of the site about to be DEPLOYED on a release
that is already up (deploy/staging/site-all.sh): main's older app on a newer release's data draws no map.

The live site's version: its index.html names the web bundle (`/_expo/static/js/web/index-<hash>.js`), and that bundle
carries the version stamp inlined at export (`version-stamp.js` → `resolveAppVersion({version:"X.Y.Z",build:"N",...})`).
A site whose version cannot be read is a refusal too (never a silent pass); SITE_CHECK_SKIP=<reason> skips the gate and
prints the reason. The oldest app is `--min-app-version` (the upload's MIN_APP_VERSION), else the manifest's stamp, and
at least what the release's formats need (`app_gate`).
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

from pipeline.deliver.release.app_gate import needs, oldest_reader, table, ver

STAGING_SITE = "https://staging.canifishthis.ca"
#: (T994 #10) deploy/prod/upload.sh asks the production site the same question
PROD_SITE = "https://canifishthis.ca"
BUNDLE_RE = re.compile(r'/_expo/static/js/web/index-[0-9a-f]+\.js')
VERSION_RE = re.compile(r'resolveAppVersion\)?\(\{version:"(\d+\.\d+\.\d+[^"]*)",build:"([^"]*)"')


def site_name(site: str) -> str:
    """how a refusal names the site asked"""
    s = site.rstrip("/")
    return ("the staging site" if s == STAGING_SITE else "the production site" if s == PROD_SITE
            else f"the site {s}")


def redeploy_steps(rid: str | None, site: str = STAGING_SITE) -> str:
    del rid     # (T544) the one command builds on LATEST, which is the release about to be uploaded
    if site.rstrip("/") == PROD_SITE:
        return ("deploy the production site first (docs/runbooks/release-by-hand.md Step 7 item 5: the web export "
                "and SEO pages on this release, then CONFIRM_PROD=canifishthis.ca deploy/prod/site.sh), then promote again")
    return ("redeploy the staging site first (export, SEO pages on LATEST, deploy, smoke), then upload again:\n"
            "    deploy/staging/site-all.sh")


def fetch_text(url: str, timeout: float = 30) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "bc-fishing-site-gate", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=timeout) as r:   # noqa: S310 — a fixed https host
        return r.read().decode("utf-8", errors="replace")


def site_version(site: str = STAGING_SITE, fetch=fetch_text) -> tuple[str | None, str]:
    """(the live site's app version, how it was read) — (None, why) when it cannot be read."""
    site = site.rstrip("/")
    try:
        html = fetch(f"{site}/")
    except Exception as e:  # noqa: BLE001 — any failure to read is a refusal, said with its cause
        return None, f"{site}/ could not be fetched ({e})"
    m = BUNDLE_RE.search(html)
    if not m:
        return None, f"{site}/ names no web bundle (/_expo/static/js/web/index-*.js)"
    try:
        js = fetch(f"{site}{m.group(0)}")
    except Exception as e:  # noqa: BLE001
        return None, f"{site}{m.group(0)} could not be fetched ({e})"
    v = VERSION_RE.search(js)
    if not v:
        return None, f"{site}{m.group(0)} carries no version stamp (resolveAppVersion({{version:...}}))"
    return v.group(1), f"{site} serves app {v.group(1)} (build {v.group(2)}, {m.group(0).rsplit('/', 1)[-1]})"


def required(manifest: dict | None, min_app: str | None, apps: dict | None = None) -> str | None:
    """The oldest app the release may be applied by: the stamp, raised to what its formats need (`app_gate`'s table:
    every file of the contract, T555 item 4). A format no recorded app reads is `app_gate.problems`' refusal, not this
    gate's: it asks nothing more of the site here."""
    have = min_app or (manifest or {}).get("minAppVersion")
    needs = [have] if have else []
    if manifest and manifest.get("files"):
        need = oldest_reader(manifest, apps)
        if need:
            needs.append(need)
    return max(needs, key=ver) if needs else None


def problems(site_ver: str | None, how: str, need: str | None, rid: str | None = None,
             site: str = STAGING_SITE) -> list[str]:
    """[] when the site may take the release; else what is wrong and the commands that fix it."""
    name, skip = site_name(site), ("PROD_SITE_CHECK_SKIP" if site.rstrip("/") == PROD_SITE else "SITE_CHECK_SKIP")
    if site_ver is None:
        return [f"{name}'s app version is unknown: {how}. {redeploy_steps(rid, site)}\n"
                f"({skip}=<reason> skips this gate and prints the reason)"]
    if need and ver(site_ver) < ver(need):
        return [f"{name} is app {site_ver}, older than {need} (the oldest app this release lets apply it): "
                f"its app would refuse the release (\"The map data could not be loaded\"). {redeploy_steps(rid, site)}"]
    return []


def check(manifest: dict | None, min_app: str | None, *, site: str = STAGING_SITE, fetch=fetch_text,
          rid: str | None = None) -> tuple[list[str], str]:
    """(problems, what was found). SITE_CHECK_SKIP=<reason> returns no problems and says so."""
    skip = os.environ.get("SITE_CHECK_SKIP", "").strip()
    if skip:
        return [], f"site check SKIPPED (SITE_CHECK_SKIP): {skip}"
    need = required(manifest, min_app)
    v, how = site_version(site, fetch)
    return problems(v, how, need, rid, site), f"{how}; the release needs app >= {need or 'any'}"


def building(manifest: dict, app_json: Path) -> tuple[list[str], str]:
    """(problems, what was found) for a site about to be built from this tree on the manifest's release. A format no app
    this tree records can read is refused too: `required` asks nothing for it, and an unstamped release passed (Mac test, #1122)."""
    v = json.loads(app_json.read_text(encoding="utf-8"))["expo"]["version"]
    unread = sorted(f for f, a in needs(manifest, table()).items() if a is None) if manifest.get("files") else []
    if unread:
        return [f"no app this tree records reads {', '.join(unread)} of {manifest.get('data_release')}: the site would draw no "
                "map (\"The map data could not be loaded\"). Deploy it from the release's branch, or merge that branch into "
                "main first"], f"this tree is app {v}; no app it records reads {', '.join(unread)}"
    need = required(manifest, None)
    said = f"this tree is app {v}; the release needs app >= {need or 'any'}"
    if need and ver(v) < ver(need):
        return [f"this tree's app is {v}, older than {need} (the oldest app {manifest.get('data_release')} lets apply it): "
                "the site would draw no map (\"The map data could not be loaded\"). Deploy it from the release's branch, "
                "or merge that branch into main first"], said
    return [], said


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("manifest", type=Path)
    ap.add_argument("--min-app-version", default=os.environ.get("MIN_APP_VERSION") or None)
    ap.add_argument("--site", default=STAGING_SITE)
    ap.add_argument("--building", type=Path, metavar="APP_JSON", help="ask it of the site about to be built from this tree")
    a = ap.parse_args(argv)
    m = json.loads(a.manifest.read_text(encoding="utf-8"))
    if a.building:
        bad, said = building(m, a.building)
        print(f"site gate: {said}")
        for p in bad:
            print(f"site: refused before anything was built — {p}", file=sys.stderr)
        return 1 if bad else 0
    bad, said = check(m, a.min_app_version, site=a.site, rid=m.get("data_release"))
    print(f"site gate: {said}")
    for p in bad:
        print(f"upload: refused before anything was sent — {p}", file=sys.stderr)
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
