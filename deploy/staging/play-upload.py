#!/usr/bin/env python3
"""(T267) Upload an AAB to a Google Play track (default: internal) through the Android Publisher API v3.

    play-upload.py --aab app.aab --mapping r8-mapping.txt --package ca.canifishthis.app [--track internal]
                   [--notes-file notes.txt] [--key ~/.canifishthis/play-service-account.json] [--status completed|draft]
                   [--max-version-code]

One edit: insert -> bundles.upload -> deobfuscationfiles.upload (R8's mapping, type proguard, for that versionCode) ->
tracks.update (this versionCode only, release notes en-US, <= 500 chars) -> commit.
(T1003) R8 is on for every release build, so every AAB goes with its mapping (Android vitals' and Play's crash stacks
read the renamed Java/Kotlin frames back with it): --mapping is required with --aab, and a missing or empty file stops
the upload before Play is called (nothing is uploaded).
A draft app (store listing not yet complete) refuses "completed" releases; with --status completed (the default) a refusal
that says so is retried once as "draft", which the owner then rolls out in Play Console.
--max-version-code prints the highest versionCode Play holds on any track (0 when none) and exits; build-apk.sh uses it so
a bump always grows past what Play has seen. Needs google-auth + requests (the repo .venv has both).
The service-account JSON is a secret: it lives in ~/.canifishthis/, never in the repo.
"""
import argparse
import os
import sys

API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications"
UPLOAD = "https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications"
SCOPE = ["https://www.googleapis.com/auth/androidpublisher"]


def die(msg, r=None):
    detail = f" HTTP {r.status_code}: {r.text[:800]}" if r is not None else ""
    sys.exit(f"play-upload: {msg}{detail}")


def ok(r, what):
    if r.status_code >= 300:
        die(what, r)
    return r.json() if r.content else {}


#: (T1493 lane L, owner 2026-12-10) `make rc`'s what-to-test list (pipeline/rc.py NOTES_HEAD) is for internal testers only
RC_NOTES_HEAD = "What to test ("


def refuse_rc_notes(track, notes_file, notes):
    """A promote past `internal` never carries the rc's internal what-to-test list: it needs a notes file the owner approved.
    `notes` is the text it would send; `notes_file` the --notes-file it came from (None: taken from the source track)."""
    if track == "internal" or not notes.lstrip().startswith(RC_NOTES_HEAD):
        return
    if notes_file:
        die(f"{notes_file} is the rc's internal what-to-test list, not for track '{track}': give --notes-file a file the owner "
            "approved (plain words for anglers); nothing sent")
    die(f"the notes on the source track are the rc's internal what-to-test list, not for track '{track}': pass --notes-file "
        "<a file the owner approved>; nothing sent")


def read_notes(path):
    with open(path, encoding="utf-8-sig") as f:   # a BOM from an editor must not hide the marker
        return f.read()


def check_upload_files(aab, mapping):
    """(T1003) the AAB and its R8 mapping exist (and the mapping is not empty), before any Play call."""
    if not os.path.isfile(aab):
        die(f"no AAB at {aab}")
    if not mapping:
        die("--mapping <r8-mapping.txt> is required with --aab (T1003: R8 is on, Play needs the mapping); nothing uploaded")
    if not os.path.isfile(mapping) or os.path.getsize(mapping) == 0:
        die(f"no R8 mapping at {mapping} (missing or empty); nothing uploaded")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--aab")
    ap.add_argument("--mapping", help="(T1003) R8's mapping.txt of this AAB; required with --aab")
    ap.add_argument("--package", required=True)
    ap.add_argument("--track", default="internal")
    ap.add_argument("--notes-file")
    ap.add_argument("--status", default="completed", choices=["completed", "draft"])
    ap.add_argument("--key", default=os.path.expanduser("~/.canifishthis/play-service-account.json"))
    ap.add_argument("--max-version-code", action="store_true")
    ap.add_argument("--promote", metavar="VERSION_CODE",
                    help="promote this versionCode (already on Play) to --track; no AAB, no upload")
    ap.add_argument("--from-track", default="internal", help="with --promote: the track whose release notes it takes")
    a = ap.parse_args()
    if a.aab and not a.max_version_code and not a.promote:
        check_upload_files(a.aab, a.mapping)
    if a.notes_file and not a.max_version_code:   # the file's own words, before any Play call (an upload or a promote)
        if not os.path.isfile(a.notes_file):
            die(f"no notes file at {a.notes_file}; nothing sent")
        refuse_rc_notes(a.track, a.notes_file, read_notes(a.notes_file))
    # imported here, after the file checks: a missing mapping is refused without the Google libraries or a key (T1003)
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account
    if not os.path.isfile(a.key):
        die(f"no service-account key at {a.key} (owner step: create it in Google Cloud, grant it in Play Console)")
    creds = service_account.Credentials.from_service_account_file(a.key, scopes=SCOPE)
    s = AuthorizedSession(creds)
    base = f"{API}/{a.package}/edits"
    edit = ok(s.post(base, json={}), "edits.insert")["id"]

    if a.max_version_code:
        tracks = ok(s.get(f"{base}/{edit}/tracks"), "tracks.list").get("tracks", [])
        codes = [int(c) for t in tracks for rel in t.get("releases", []) for c in rel.get("versionCodes", [])]
        bundles = ok(s.get(f"{base}/{edit}/bundles"), "bundles.list").get("bundles", [])
        codes += [int(b["versionCode"]) for b in bundles]
        s.delete(f"{base}/{edit}")
        print(max(codes or [0]))
        return

    if a.promote:
        # (owner 2026-11-21) promote a versionCode Play already holds to --track: no upload; its notes come from the
        # track it is on now (--from-track) unless --notes-file is given
        code = a.promote
        src = ok(s.get(f"{base}/{edit}/tracks/{a.from_track}"), f"tracks.get {a.from_track}")
        rels = [r for r in src.get("releases", []) if str(code) in r.get("versionCodes", [])]
        if not rels:
            s.delete(f"{base}/{edit}")
            die(f"versionCode {code} is not on track '{a.from_track}'")
        notes = read_notes(a.notes_file).strip()[:500] if a.notes_file else \
            next((n["text"] for n in rels[0].get("releaseNotes", []) if n.get("language") == "en-US"), "")
        if not a.notes_file and notes.lstrip().startswith(RC_NOTES_HEAD) and a.track != "internal":
            s.delete(f"{base}/{edit}")
            refuse_rc_notes(a.track, None, notes)
    else:
        if not a.aab or not os.path.isfile(a.aab):
            die(f"no AAB at {a.aab}")
        with open(a.aab, "rb") as f:
            r = s.post(f"{UPLOAD}/{a.package}/edits/{edit}/bundles", params={"uploadType": "media"},
                       data=f, headers={"Content-Type": "application/octet-stream"}, timeout=900)
        code = ok(r, "bundles.upload")["versionCode"]
        print(f"uploaded versionCode {code}")
        # (T1003) R8's mapping for this versionCode, in the same edit: a failure stops before the track is touched
        with open(a.mapping, "rb") as f:
            r = s.post(f"{UPLOAD}/{a.package}/edits/{edit}/apks/{code}/deobfuscationFiles/proguard",
                       params={"uploadType": "media"}, data=f, headers={"Content-Type": "application/octet-stream"},
                       timeout=900)
        ok(r, "deobfuscationfiles.upload")
        print(f"uploaded R8 mapping for versionCode {code} ({os.path.getsize(a.mapping)} bytes)")
        notes = read_notes(a.notes_file).strip()[:500] if a.notes_file else ""

    def release(status):
        rel = {"versionCodes": [str(code)], "status": status}
        if notes:
            rel["releaseNotes"] = [{"language": "en-US", "text": notes}]
        return s.put(f"{base}/{edit}/tracks/{a.track}", json={"track": a.track, "releases": [rel]})

    status = a.status
    r = release(status)
    if r.status_code >= 300 and status == "completed" and "draft" in r.text.lower():
        print("play-upload: Play accepts only draft releases for this app (listing not complete); retrying as draft")
        status = "draft"
        r = release(status)
    ok(r, f"tracks.update {a.track}")
    r = s.post(f"{base}/{edit}:commit")
    if r.status_code >= 300 and status == "completed" and "draft" in r.text.lower():
        die("commit refused a completed release on a draft app; rerun with --status draft", r)
    ok(r, "edits.commit")
    print(f"committed: versionCode {code} on track '{a.track}' as {status}")


if __name__ == "__main__":
    main()
