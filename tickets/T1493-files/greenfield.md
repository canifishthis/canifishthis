# T1493 — If we built CI/CD from nothing (2026-12-09)

The question: with no structure today, what is optimal for this shape? A solo owner plus parallel AI agents on one
Mac, a deterministic Python data pipeline (~36 GB of inputs, builds up to 1h15), an Expo app (Mapbox phone, MapLibre
web), a static site and a Cloudflare worker. Wall time and credits are the scarce things. ~27 PRs a day, half docs.

## The design

- **Task runner: `make`, plus `ci_paths.py` as the one "what changed" oracle.** No Nx, Turborepo, Bazel or Pants:
  two ecosystems, few cacheable targets and many identical-tree reruns, so a tree-hash proof beats a build graph.
- **Tiers, each run once per hash:**

| Tier | Contents | Where | When |
|---|---|---|---|
| T0 <30 s | format, lint, commitlint, ticket ledger, secrets scan | hook | every push |
| T1 ≤3 min | typecheck + tests the change reaches (`make check`) | local, optional | inner loop |
| T2 | whole vitest, pipeline no-data tier, worker, bundles (sharded, cached) | GitHub runners | PR, then merge queue |
| T3 | goldens, fixtures, follows on the candidate | the Mac, heavy.sh | once per data candidate hash |
| T4 | release APK on the emulator (R8), iOS build | the Mac | once per rc, before upload |
| T5 | mutation, flake sweep, dependency audit | GitHub, started by the worker | daily, report-only |

- **Data as content-addressed artefacts.** `inputs.lock` names every input by sha256, held in a private R2 bucket, so
  any machine can fetch it and a disk loss is survivable. Candidate id = hash(inputs + code). Each candidate is an
  immutable `releases/<r-id>/`; staging and prod are pointers, so promotion and rollback are pointer flips. CI never
  builds data; data builds stay on the Mac (36 GB of inputs vs ~14 GB of runner disk; ~$2-5 a build on large runners).
- **Trunk + merge queue**, one required aggregate check, docs fast path. Tag main for a release; a `release/x.y`
  branch only for a fix after an rc.
- **Versions** from Conventional Commits (built); one build-number counter that only rises, for both stores; Settings
  shows version, rc, commit and data r-id.
- **Continuous delivery to internal tracks:** an app change on green main → `rc` (on demand, or daily when main moved)
  → build once → T4 → Play internal + TestFlight internal, "What to test" from commit subjects. A failed T4 uploads
  nothing. The same AAB/IPA is promoted internal → closed → production; never rebuilt.
- **Previews:** web per PR (Cloudflare preview URL on the PR, staging data) for UI proposals; phone builds on demand
  only (Play internal app sharing).
- **Rollout and rollback:** Play staged 10/50/100 %, iOS phased release; data rollback = flip the pointer back; app
  rollback = halt the rollout and roll forward a hotfix (Play cannot go to a lower version code).
- **Secrets:** GitHub Environments `staging` / `prod` (prod needs the owner's approval), none for fork PRs; signing
  keys on the Mac; actions pinned by SHA; gitleaks in T0.
- **Observability:** each stage one result line + JSONL (stage, tree, seconds, result, rerun); `$GITHUB_STEP_SUMMARY`;
  red-then-green on one tree = flake, twice a week = quarantine label + ticket.
- **Agents:** `make check` on the diff, push, wait on one status; `make why-red <PR>` gives the failing test names, not
  logs; second-agent review selected by path rules; heavy jobs through heavy.sh.

## What today's plan lacked (all now in plan.md)

| Element | Value / effort |
|---|---|
| Written rollback path (data pointer flip, app roll-forward) | High / S |
| Per-PR web previews for UI proposals | High / M |
| `inputs.lock`, content-addressed inputs in R2 | High / M |
| Environment-scoped secrets, SHA-pinned actions, gitleaks | Med / S |
| `make why-red` failure digests for agents | Med / S |
| Flake quarantine label + digest | Med / S |
| Mutation daily instead of per PR | Low / S |
| Nx / Turbo / Bazel / Pants | Rejected |
| Self-hosted runner on the Mac | Rejected (owner, T1144) |
