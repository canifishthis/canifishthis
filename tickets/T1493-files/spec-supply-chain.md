# T1493 step 10: supply chain (lane J)

Contract, then the proof. Owner, 2026-12-10: "fast robust concise and not a limiting factor".

## Contract
1. **Pins.** Every third-party `uses:` in `.github/` is `owner/repo@<40-hex sha> # vX.Y.Z` (the tag's commit, annotated tags
   resolved). `./.github/actions/*` stay local. Proof: `test_workflow_pins.py` fails an unpinned or comment-less action (and
   its own test shows the failure); the old "off node 20" test reads the version from the comment.
2. **Dependabot** (`.github/dependabot.yml`): `github-actions`, `/` and `/.github/actions/*`, weekly (Monday), one grouped PR,
   prefix `ci`, 7-day cooldown (zizmor asks for it). Its schedule is GitHub's own service, not a workflow, so AGENTS' "no
   GitHub cron" rule is not touched; flagged for the owner. **Not added: npm (pnpm, `app/`) and pip.** The app's Expo / React Native
   stack and the data build's `requirements.txt` + `constraints.txt` are pinned on purpose (T416: an unpinned bump changed a
   release); a weekly bump PR there is noise against a scope freeze. Add them per ecosystem when the owner wants security-only
   bumps (a GitHub setting: Dependabot security updates).
3. **Workflow lint** (`docs-ci.yml` job `workflow-lint`, `scripts/ci-supply-chain.sh lint`): actionlint 1.7.12 and zizmor 1.33.1,
   each a release tarball checked against a pinned sha256 (actionlint's matches its published checksums; zizmor publishes none,
   so its pin is the hash of the asset on 2026-12-10). Runs only when the docs area changed; that area now also lists
   `.github/workflows/**`, `.github/actions/**`, `.github/zizmor.yml`, `.github/dependabot.yml` and the script (`ci_paths.py`).
4. **gitleaks** (`secrets` job, same script): the commits `base..head` of every PR and merge group, config `.gitleaks.toml`
   (default rules plus a fixture allowlist). It adds on top of the hook's `scripts/secrets_scan.py` (8 patterns, added lines
   of a push): the full rule set, and CI that `git push --no-verify` cannot skip. CLI binary, pinned by sha256; the
   `gitleaks-action` is not used (it wants a licence key for organisation repos). Not run on the whole history each time (105 s).
5. **Owner items, written only** (section below).

## Findings left, with the reason
- actionlint: `SC2086`, `SC2012` (4 info hits: intended word splitting, `ls` in a summary line) ignored in the script. Fixed:
  `SC2337` in docs-ci (`git diff | grep -q` under pipefail could SIGPIPE; now `grep -q <<<"$(git diff)"`).
- zizmor (87 raw, 4 rules left in `.github/zizmor.yml`, each with its reason there): `artipacked` x25 (no workflow pushes with
  git; follow-up: `persist-credentials: false` on every checkout, a separate PR once #770-#774 land), `self-repository` x17
  (style), `dangerous-triggers` (ci-ok's `workflow_run`, on purpose, runs main's copy), `github-env` (py-setup writes its own
  `.venv/bin` to GITHUB_PATH), `adhoc-packages` (Stryker, runner only), `template-injection` x7 (matrix numbers).

## Owner items (answers 2026-12-10)
- **History keys: done.** Owner: "Already revoked". The 19 `gcp-api-key` hits (5 commits, Jan 2026) are allowlisted in
  `.gitleaks.toml` by commit and rule ("revoked, owner 2026-12-10"). The 3 private keys sit in `app/workers/feeds/test/push*.test.ts`
  (test fixtures, allowlisted by path). A full-history scan still shows 17 generic hits, none read as live (mostly `app/design/riffle.html`).
- **`v*` tag ruleset: done**, id 29227235 (creation, update, deletion; admins bypass).
- **Secrets, re-checked on main after #772.** Only `MAPBOX_PUBLIC_TOKEN` is named by no workflow; the owner keeps it.

| secret | workflow: job (environment) |
|---|---|
| `CLOUDFLARE_API_TOKEN` | staging-deploy: feeds-worker, site (staging) |
| `CLOUDFLARE_ACCOUNT_ID` | staging-deploy: feeds-worker, site (staging); feeds-hydat: hydat; feeds-runtiming: runtiming (none) |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | staging-deploy: feeds-worker, site (staging); feeds-hydat: hydat; feeds-runtiming: runtiming (none) |
| `MAPBOX_PUBLIC_TOKEN` | none |

  The "move 3, keep 2" answer assumed only staging read them. **Nothing has been moved**: the two feeds jobs run with no
  environment, so a move would break the live feeds. Proposal: copy the four staging-deploy secrets into the `staging`
  Environment (an environment secret wins over a repo one, so staging-deploy keeps working); the feeds keep the repo-level
  ones until a `feeds` Environment exists, then add `environment: feeds` to those two jobs and delete the repo copies.
- **CodeQL** later (T1160, T1141).
