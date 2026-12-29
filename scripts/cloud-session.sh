#!/usr/bin/env bash
#
# CLOUD SESSION START (T1614): the SessionStart hook in .claude/settings.json. On the owner's Mac (no
# CLAUDE_CODE_REMOTE=true) it does nothing and exits at once. In a Claude Code cloud session it makes the clone able to
# pass the checks, then prints the cloud rules. Runbook: docs/runbooks/cloud-sessions.md.
#
#   1. full history (blob:none, as CI checks out): check-tickets reads the tickets' git history; a shallow clone fails it
#   2. the repo's hooks (core.hooksPath .githooks), as on every clone (AGENTS W47)
#   3. dependencies, only when the environment's setup script did not leave them: pnpm 9.12.0 (packageManager) in app/,
#      .venv from requirements.txt + constraints.txt
#
# Every step is idempotent; a second start changes nothing. A failed step is printed and the rest still run, so the
# session starts and says what is missing.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 0

say() { echo "cloud-session: $*"; }

if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then
  git fetch -q --unshallow --filter=blob:none origin || say "could not unshallow the clone: check-tickets tests will fail"
fi
git config core.hooksPath .githooks

if [ ! -d app/node_modules ]; then
  { corepack enable && corepack prepare pnpm@9.12.0 --activate && (cd app && pnpm install --frozen-lockfile); } \
    || say "pnpm install failed: the app checks cannot run"
fi
# (or a cached .venv from before a package was added: `deflate` is the newest one, release/gz.py)
if [ ! -x .venv/bin/python ] || ! .venv/bin/python -c "import deflate" 2>/dev/null; then
  { python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt -c constraints.txt; } \
    || say "the .venv install failed: the pipeline checks cannot run"
fi

cat <<'EOF'
cloud-session: this is a Claude Code CLOUD session (T1614). Read docs/runbooks/cloud-sessions.md before work. In short:
  - No heavy.sh, emulators, simulator, data builds, release, staging upload, production, or the LLM parser here.
  - Gate: scripts/before_push.py --no-tier plus the tests of what you touched; CI runs the full tier.
  - The web app reads staging (real R2 data): see the runbook's "web app" section.
  - GitHub GraphQL is blocked: open PRs with gh api (REST); never before_pr.sh. The owner or the Mac enqueues.
EOF
exit 0
