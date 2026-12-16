# T1603 — Release 1.0.0: rc.6 as 1.0.0, ready for the owner's production steps

Status: IN PROGRESS — 1.0.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1603 | Release 1.0.0: rc.6 as 1.0.0, ready for the owner's production steps | IN PROGRESS — 1.0.0 | — | release/1.0.0, v1.0.0-rc.1 on Play internal + TestFlight internal, prune refusal on staging, final tag, prod web rehearsal, store pictures; then the owner's production steps |

Owner, verbatim (2026-12-16): "i think the app seems good could we just get ready for prod releasE?", "bump 0.12 to 1.0.0
and make sure it is a prod build with prod data we need to do prod data release and prod webapp release", "new chat
should get as much done as it can over night ready for me to do the big prod releases".

Decided in the brief (2026-12-16): 1.0.0 is rc.6 (commit 3d8405e8d, tag v0.12.0-rc.6, data r-b533cb47afd5) with only the
version changed to 1.0.0. Not cut from main; nothing merged since rc.6 comes in; no new data unless a gate demands it.
The owner's rc.6 phone checks (T1600) carry over.

## How it is made (read from the code, 2026-12-16)
- `pipeline.rc` refuses any branch but `release/<x.y.z>`, and preflight wants HEAD on `origin/release/<app.json version>`:
  so a `release/1.0.0` branch, not a version change on release/0.12.0.
- `release --cut` always branches from origin/main. release/1.0.0 is instead made with the cut's own functions
  (`version_commit(base=origin/release/0.12.0)` + `cut_branch`): the same version commit, on rc.6's tip (d1ca10252,
  rc.6 + its versionCode 59 commit). `release_version.accepts` takes 1.0.0 from a 0.x base (the owner's call, W48).
- Anglers' changelog: the 0.12.0 entry (never public, internal tracks only) becomes the 1.0.0 entry, the same five
  bullets the owner picked (T1411 "A: Five bullets"); `draft` stays for him to clear.

## Work (overnight, Claude)
1. Merge-back #994 merged; ../wt-mergeback removed.
2. release/1.0.0; `make rc`: v1.0.0-rc.1 on data r-b533cb47afd5, Play internal + TestFlight internal only.
3. Upload rehearsal prune refusal (a tile patch named by r-cfb8e97ccdb7 missing on staging): cause, fix on staging;
   `pipeline release --prod r-b533cb47afd5 --dry-run` and the staging-bucket `deploy/prod/upload.sh --dry-run` both pass.
4. `pipeline release --final 1.0.0` once rc.1 is on both internal tracks.
5. Prod web app built on r-b533cb47afd5 and rehearsed (release-by-hand Step 7 item 6, `deploy/prod/site.sh --dry-run`);
   feeds worker rehearsal if needed; store pictures re-shot (Step 7 item 9).
6. Morning hand-off: the production commands in order, each with what it checks.

Depends: T1411 (0.12.0, rc.6), T1600 (phone pass). Size: M. Owner: yes (production).

## Owner
- [ ] 2026-12-16 — run the production steps (release-by-hand Step 7) from the hand-off list; CONFIRM_PROD is his (A7)
- [ ] 2026-12-16 — clear `draft` on the 1.0.0 changelog entry (the 0.12.0 bullets, renamed) or change it
