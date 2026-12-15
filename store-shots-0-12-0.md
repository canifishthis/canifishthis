# Restart page: store shots + store video for 0.12.0 (T1567), 2026-12-15

## State
- PR #948 MERGED 2026-12-15 12:04 (queue: app, pipeline, docs, feeds worker all green). The 8-frame set (Play + App Store
  6.9/6.5/6.3) is in docs/app-integration/store/graphics/store/light/; owner: "A: Commit and merge (Recommended)".
- T1596 DONE (a67697e12): iPhone spot marks were half size (binding multiplied the image scale twice); bindingScale gives
  iOS the ratio's root. Open follow-up written in T1596's row: other generated images on iPhone (nativeImages) take the
  same double scale; check their size.
- T1597 DROPPED: no bug (rows in data, drawn on iPhone, below the shot's edge).
- Picture budget: 40 unlinked pictures of closed tickets removed (e1aeefb6c) to fit the set.

## What is left
1. After the rc.6 chat sends "release hold over": git status in /Users/dawson.horvath/dev/personal/wt-store-shots, then
   remove the worktree (its data/release/LATEST copy goes with it) and delete local branch chore/store-shots-0.12.0-main.
2. Done message to "Agent wrap-up and cleanup".
