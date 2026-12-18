#!/usr/bin/env node
/**
 * (T1493 step 1) QUARANTINE: a flaky test keeps running but stops blocking, and only with a ticket of its own.
 *
 *   node app/tools/quarantine.mjs open <test file> "<test name>" "<what fails, how often>"
 *       refuses a guard-14 test (`quarantine-refused.json`); else writes `tickets/Tnnn-quarantine-<slug>.md` with the
 *       number `ledger.mjs --next` gives, runs `ledger.mjs --claim`, and prints the line that quarantines the test:
 *         pytest:  @pytest.mark.quarantine("Tnnn")
 *         vitest:  quarantined(import.meta.url, "Tnnn")("<test name>", fn)   (tools/quarantine-it.ts)
 *       Commit the ticket, its claim and the marked test together.
 *
 * Both sides check the same two things when the test loads: the file is not on the refused list, and the ticket is
 * open (its claim `tickets/ids/Tnnn` and its file `tickets/Tnnn-*.md`). A closed (archived) ticket fails the run until the
 * marker goes. The pytest side is `pipeline/tests/quarantine.py`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const REFUSED = JSON.parse(readFileSync(join(ROOT, "app/tools/quarantine-refused.json"), "utf8"));

/** the refused name part this test file carries, or null */
export function refusedBy(file) {
  const name = basename(file).toLowerCase();
  return REFUSED.names.find((n) => name.includes(n)) ?? null;
}

/** why `ticket` cannot hold a quarantine, or null when it can (well-formed, claimed, its file open in tickets/) */
export function ticketProblem(ticket, root = ROOT) {
  if (!/^T\d+$/.test(ticket)) return `"${ticket}" is not a ticket id (Tnnn)`;
  if (!existsSync(join(root, "tickets/ids", ticket))) return `${ticket} has no claim (tickets/ids/${ticket}): open it with quarantine.mjs open`;
  if (!readdirSync(join(root, "tickets")).some((f) => f.startsWith(`${ticket}-`) && f.endsWith(".md")))
    return `${ticket} is not open (no tickets/${ticket}-*.md): its quarantine ends with it, remove the marker`;
  return null;
}

/** the reason a quarantine of `file` under `ticket` is refused, or null */
export function quarantineProblem(file, ticket, root = ROOT) {
  const hit = refusedBy(file);
  if (hit) return `(T1493 guard 14) ${basename(file)} is never quarantined ("${hit}"): ${REFUSED.why}`;
  return ticketProblem(ticket, root);
}

export function ticketText(id, file, name, why, today) {
  const title = `quarantined: ${name}`.slice(0, 120);
  return `# ${id} — ${title}

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| ${id} | ${title} | OPEN | — | find the flake's cause, fix it, remove the quarantine marker |

Release: this release
Affects: repo only

Source: quarantine opened ${today} (T1493 step 1, \`app/tools/quarantine.mjs\`). Test: \`${file}\` "${name}".
What fails: ${why}

## Work
1. Find why it fails some runs and not others; fix the cause (or the test), not the timing.
2. Remove the quarantine marker in the same PR.

## Acceptance
The test passes without the marker in 20 runs under a gate's load; the marker is gone.

Depends: none. Size: S. Owner: no.
`;
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}

function main(argv) {
  const [cmd, file, name, why] = argv;
  if (cmd !== "open" || !file || !name || !why) {
    console.error('usage: node app/tools/quarantine.mjs open <test file> "<test name>" "<what fails, how often>"');
    return 2;
  }
  const hit = refusedBy(file);
  if (hit) { console.error(`✗ ${quarantineProblem(file, "T0")}`); return 1; }
  const ledger = join(ROOT, "app/tools/ledger.mjs");
  const id = execFileSync("node", [ledger, "--next"], { cwd: ROOT, encoding: "utf8" }).trim().match(/T\d+/)?.[0];
  if (!id) { console.error("✗ ledger.mjs --next gave no ticket number"); return 1; }
  const rel = relative(ROOT, resolve(file));
  const path = join(ROOT, "tickets", `${id}-quarantine-${slug(name)}.md`);
  writeFileSync(path, ticketText(id, rel, name, why, new Date().toISOString().slice(0, 10)));
  execFileSync("node", [ledger, "--claim"], { cwd: ROOT, stdio: "inherit" });
  console.log(`✓ ${relative(ROOT, path)} and tickets/ids/${id}`);
  console.log(rel.endsWith(".py") ? `  @pytest.mark.quarantine("${id}")` : `  quarantined(import.meta.url, "${id}")("${name}", ...)`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
