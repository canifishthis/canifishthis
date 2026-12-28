#!/usr/bin/env node
/**
 * T84 — the ticket ledger stays whole.
 *
 * Tickets are the sole source of future work (owner 2026-10-22), so a ticket that drops out of the
 * ledger, or a ledger row with no ticket behind it, is work that silently stops existing. This fails
 * `pnpm check` when:
 *
 *   1. a `tickets/T*.md` file has no `Status:` line in its first lines, or one whose value is not a
 *      status the README defines;
 *   2. a ticket file has no ledger row, or holds more than one, or one with another ticket's id, or two files share an
 *      id. (T1041) A TICKET'S ROW LIVES IN ITS OWN FILE: a one-row table under its Status paragraph (`ledger.mjs`
 *      ROW_HEADER), so two PRs on different tickets never touch the same line. The tables are views built from those
 *      rows (`node app/tools/ledger.mjs`, git-ignored); the view a row lands in follows its status keyword, so an open
 *      ticket cannot hide among the closed ones (T540's rule, now by construction, pinned in ledger.test.ts). A row
 *      typed the old way fails: README.md's `## Ledger` holding a row, a tickets/DONE.md, or the retired
 *      OWNER-TODO.md / owner-todo/ coming back (T1081: an owner ask is a line of a ticket's `## Owner` block);
 *   3. a T-number named in a commit subject (since the tickets folder began) is not in the ledger (an open ticket's row, or
 *      (T1081) a line of `closed.tsv`, where a closed ticket lives once archived: its text is in `archive/*.tar.gz`);
 *   4. a ticket is DONE — in its file or in its ledger row — with no commit hash;
 *   5. (T437) a ticket file's leading status keyword differs from its ledger row's. Twelve had drifted (OPEN in the
 *      file, POSTPONED in the ledger; PARTIAL vs "DONE locally"): a lane closes the file AND the row in one commit.
 *   6. (T539) an IN REVIEW or PARTIAL status names its step: `owner: see ## Owner` (T1081: the ticket's `## Owner` block
 *      must hold an open line) or `left (Claude): …`; one whose only step is Claude's is IN PROGRESS, not IN REVIEW.
 *   6a. (T1081) the `## Owner` blocks parse (`- [ ] YYYY-MM-DD — ask`, `- [x] …`; an open line without a date fails), so does
 *      `tickets/OWNER-UNFILED.md`, and a DONE / DROPPED ticket holds no open owner line (`ledger.mjs --archive` refuses it too).
 *   6b. (T540) a ledger row's last cell is at most `LEFT_CELL_MAX` characters; the detail lives in the ticket file.
 *   6c. (T1830) a ticket quotes the words of a user's report (`quotedReports`): the repo is public.
 *   7. (T539) the docs guard, `checkDocs`: STATUS.md starts with its title; every repo path a backticked token cites in
 *      START-HERE and the restart pages exists, and every path a runbook (docs/runbooks/*.md) cites,
 *      in backticks or in a command block (T628); (T1081) START-HERE is at most `START_HERE_MAX` lines and links every page of
 *      `docs/agents/restart/` (one short page per live chat, at most `RESTART_MAX` lines, deleted when the chat ends) and
 *      nothing missing; a restart page holds no state (no release id, no build number: those live only in the STATUS top
 *      entry); a RESTART-* / NEXT-SESSION-* file anywhere else fails unless named in `LEGACY_RESTART`; AGENTS rule ids are unique.
 *   8. (T1081) the size guard, `check-size.mjs`: every budget of the docs (required reading, READMEs, open tickets, any markdown file,
 *      the docs tree's totals, closed tickets' picture folders) fails with the file, its size and the budget.
 *
 * `checkLedger` and `checkDocs` are pure (the test feeds it mutated copies); the CLI below reads the repo and git.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BUDGETS, checkRepo as checkSizes } from "./check-size.mjs";
import { CLAIMS_DIR, CLOSED_TSV, LEGACY_TICKETS_DIR, LEDGER_POINTER, MARKER, OLD_DONE, OWNER_UNFILED, README, RETIRED_OWNER_PATHS, claimProblems, ledgerSection,
         ownerAsks, readWorkTree, staleViews, tableRows, ticketRow, unfiledAsks } from "./ledger.mjs";

/** (T540) The closed statuses: their rows are built into the DONE view (`ledger.mjs` isClosed). */
export const CLOSED = ["DONE", "DROPPED"];

/** The repo-relative tickets folder. */
export const TICKETS_DIR = "tickets";

/** The `Status:` line must sit within this many lines of the top (title, blank, Status). */
export const STATUS_WITHIN = 6;
/** (T540) the longest last cell a ledger row may carry (a ~200-character pointer plus the "detail" marker). */
export const LEFT_CELL_MAX = 240;

/** The status keywords README.md "How the system works" defines. Longest first: IN PROGRESS before a prefix match. */
export const STATUSES = ["IN PROGRESS", "IN REVIEW", "BLOCKED", "POSTPONED", "PARTIAL", "DROPPED", "OPEN", "DONE"];

/**
 * (T1614) Two planning lines in an open ticket's head (before its first `## `, outside code fences), owner 2026-12-17:
 * "It should be part of ticket format needed by ci"; "that ticketing change could go alongside what this ticket
 * touches. Mobile app, web app, data, both, etc."; "change the way that versioning works on tickets so that you can just
 * say next release or future work". A ticket names no version: the release's number comes from its commits when cut.
 * Affects: one or more of AFFECTS, comma-joined. both apps = the same change in the web app and the mobile app;
 * data = a data build or the pipeline; repo only = no app or data change (tooling, CI, process).
 * Release: one of RELEASES. Only this release and the next are planned (owner 2026-12-17); the rest is future.
 */
export const AFFECTS = ["web app", "mobile app", "both apps", "data", "repo only"];
export const RELEASES = ["this release", "next release", "future"];

/** The lines of a ticket's head (above its first `## `), code fences left out. */
function headLines(text) {
  const out = [];
  let fence = null; // the marker that opened the code fence we are in
  for (const l of text.split("\n")) {
    const mark = /^\s*(```|~~~)/.exec(l)?.[1];
    if (mark && (fence === null || fence === mark)) { fence = fence === null ? mark : null; continue; }
    if (fence) continue;
    if (l.startsWith("## ")) return out;
    out.push(l);
  }
  return out;
}

/** The value of the one `<key>:` line in the head, or a problem. */
function planLine(id, text, key, words) {
  const lines = headLines(text).filter((l) => l.startsWith(`${key}:`));
  if (!lines.length) return { problem: `${id}: no "${key}:" line above its first "## " heading (${words.join(", ")}; T1614)` };
  if (lines.length > 1) return { problem: `${id}: ${lines.length} "${key}:" lines: keep one` };
  return { value: lines[0].slice(key.length + 1).trim().replace(/\s*\.$/, "") };
}

/** What is wrong with a ticket's `Affects:` line (none = one line in its head, known words, no repeat). */
export function affectsProblems(id, text) {
  const { problem, value } = planLine(id, text, "Affects", AFFECTS);
  if (problem) return [problem];
  const words = value.split(",").map((w) => w.trim());
  if (words.includes("")) return [`${id}: Affects "${value}" has an empty word`];
  const bad = words.filter((w) => !AFFECTS.includes(w));
  if (bad.length) return [`${id}: Affects "${bad.join(", ")}" is not one of ${AFFECTS.join(", ")}`];
  if (new Set(words).size !== words.length) return [`${id}: Affects names a word twice`];
  if (words.includes("repo only") && words.length > 1) return [`${id}: Affects "repo only" stands alone`];
  if (words.includes("both apps") && (words.includes("web app") || words.includes("mobile app")))
    return [`${id}: Affects "both apps" already holds the web app and the mobile app`];
  return [];
}

/** What is wrong with a ticket's `Release:` line (none = one line in its head, one of RELEASES). */
export function releaseProblems(id, text) {
  const { problem, value } = planLine(id, text, "Release", RELEASES);
  if (problem) return [problem];
  if (!RELEASES.includes(value)) return [`${id}: Release "${value}" is not one of ${RELEASES.join(", ")} (a ticket names no version; T1614)`];
  return [];
}

const ID = /^T\d+[a-z]?/;
const HASH = /\b[0-9a-f]{7,40}\b/;
// not after a word character or a hyphen: "Q-T57a" is an owner-question label, not ticket T57a
const T_IN_SUBJECT = /(?<![\w-])T\d+[a-z]?\b/g;

/**
 * (T1830) A USER'S REPORT IS CITED BY ITS ID AND A SUMMARY, NEVER QUOTED: the repo is public and the privacy page says that
 * reports are not published. Found: `: "…"` of `REPORT_QUOTE_WORDS` words or more, in the same paragraph, after a report's id
 * or after "tester, verbatim" / "reporter, verbatim", with no "owner" between (his own words may be quoted). A guard for the
 * usual form of a `Source:` line, not proof that no other wording holds a user's words.
 */
export const REPORT_QUOTE_WORDS = 5;
const REPORT_SOURCE = /(?:\bowner(?:'s)? (?:\S+ )?)?\breports?\b[^"“]{0,40}?\b(?=[0-9a-f]*\d)[0-9a-f]{16}\b|\b(?:tester|reporter), verbatim\b/gi;
export function quotedReports(id, text) {
  const out = [];
  for (const para of text.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)|\n(?=\|)/)) {
    for (const m of para.matchAll(REPORT_SOURCE)) {
      if (/\b(?:owner|install|kind)\b/i.test(m[0])) continue;
      const after = para.slice(m.index + m[0].length, m.index + m[0].length + 500);
      const q = [...after.matchAll(/:\s*["“]([^"”]+)/g)].find((x) => x[1].trim().split(/\s+/).length >= REPORT_QUOTE_WORDS);
      if (!q || /\bowner\b/i.test(after.slice(0, q.index))) continue;
      out.push(`${id}: quotes a user's report (after "${m[0].replace(/\s+/g, " ")}"): give the report id and a short summary in our words, never the user's (T1830; the repo is public)`);
      break;
    }
  }
  return out;
}

/** (T998) The ticket ids a commit subject (or scope) names, by the guard's own rule (`T_IN_SUBJECT`). */
export function ticketsIn(text) {
  return text.match(T_IN_SUBJECT) ?? [];
}

/** The leading status keyword of a status text, or null. */
export function statusKeyword(text) {
  const t = text.trim();
  return STATUSES.find((s) => t.startsWith(s)) ?? null;
}

/** The ticket id a file name carries (`T15b-caveats.md` → `T15b`), or null. */
export function idOfFile(name) {
  return name.match(ID)?.[0] ?? null;
}

const OWNER_STEP = /owner:\s*see ## Owner/;
const OLD_OWNER_STEP = /owner:\s*OWNER-TODO/;
const CLAUDE_STEP = /left \(Claude\):\s*\S/;

/** What is wrong with an IN REVIEW / PARTIAL status's step (T539; T1081: the owner's step is the ticket's own `## Owner` block). */
function stepProblems(id, kw, value, openOwner) {
  const out = [];
  const owner = OWNER_STEP.test(value);
  if (OLD_OWNER_STEP.test(value)) out.push(`${id}: Status cites OWNER-TODO, which is retired (T1081): write \`owner: see ## Owner\` and put the ask in the ticket's "## Owner" block`);
  if (owner && !openOwner) out.push(`${id}: Status says \`owner: see ## Owner\` but the ticket's "## Owner" block holds no open line`);
  const claude = CLAUDE_STEP.test(value);
  if (!owner && !claude && !OLD_OWNER_STEP.test(value))
    out.push(`${id}: ${kw} names no step: add \`owner: see ## Owner\` (with an open line in the ticket's "## Owner" block) or \`left (Claude): …\` to the Status line`);
  else if (!owner && !OLD_OWNER_STEP.test(value) && kw === "IN REVIEW") out.push(`${id}: IN REVIEW but the only step is Claude's (left (Claude)): that is IN PROGRESS`);
  return out;
}

/** A table under `## Ledger` (a built view, or an old README.md / DONE.md): one `{ id, title, status, commits, left }` per row. */
export const ledgerRows = tableRows;

/**
 * Every way the ledger is not whole, as one sorted list of plain messages (empty = whole).
 *
 * @param {{ tickets: { name: string, text: string }[], subjects: string[], unfiled: string, extraProblems?: string[],
 *           legacy: { readme: string, doneLedger: string | null, retired: string[] } }} input
 *   tickets — every `T*.md` in the folder (name + contents; each holds its own row, T1041, and its `## Owner` block,
 *   T1081); subjects — commit subjects since the tickets folder began; unfiled — the text of OWNER-UNFILED.md ("" when
 *   there is none); legacy — the old places (README.md, DONE.md or null when it is gone, and `retired`: the retired
 *   owner to-do paths that exist, which must be none; it must be given: never "nothing old to check").
 */
export function checkLedger({ tickets, subjects, unfiled = "", extraProblems = [], legacy, claims, closed }) {
  if (!legacy || typeof legacy.readme !== "string" || !Array.isArray(legacy.retired) || legacy.doneLedger === undefined)
    throw new Error(`checkLedger needs legacy: { readme, doneLedger (null when ${OLD_DONE} is gone), retired } (T1041, T1081)`);
  if (!Array.isArray(claims)) throw new Error(`checkLedger needs claims (the files of ${CLAIMS_DIR}/, T1041): never "no claims to check"`);
  if (!Array.isArray(closed)) throw new Error(`checkLedger needs closed (the parsed lines of ${CLOSED_TSV}, T1081): never "no archive to check"`);
  const closedIds = new Set(closed.map((r) => r.id));
  const problems = [...extraProblems, ...unfiledAsks(unfiled).problems, ...claimProblems(tickets, claims, closedIds)];
  // (T1081) an archived ticket is a closed row without a file: its status and hash are held to the same rules as a file's row
  for (const r of closed) {
    const kw = statusKeyword(r.status);
    if (kw !== "DONE" && kw !== "DROPPED") problems.push(`${r.id}: ${CLOSED_TSV} holds it as "${r.status}": only DONE / DROPPED tickets are archived`);
    if (kw === "DONE" && !HASH.test(r.commits)) problems.push(`${r.id}: ${CLOSED_TSV} row is DONE with no commit hash`);
    if (r.left.length > LEFT_CELL_MAX) problems.push(`${r.id}: ${CLOSED_TSV} row's last cell is ${r.left.length} characters (max ${LEFT_CELL_MAX})`);
  }
  const oldRows = tableRows(legacy.readme);
  if (oldRows.length) problems.push(`${README} holds ${oldRows.length} ledger row(s) (${oldRows.slice(0, 3).map((r) => r.id).join(", ")}…): ` +
    "a row lives in its ticket file under the Status line (T1041); move each row into its ticket file by hand (the one-row table under the Status line), then empty this table");
  else if (ledgerSection(legacy.readme) !== LEDGER_POINTER)
    problems.push(`${README}: its "## Ledger" section is not the pointer text (ledger.mjs LEDGER_POINTER): a row lives in its ticket file (T1041), nothing is written there`);
  if (legacy.doneLedger !== null) problems.push(`${OLD_DONE} exists: closed rows live in their ticket files and are built into docs/views/DONE.md (T1041); ` +
    "move any row it holds into its ticket file by hand (under the Status line), then git rm it");
  for (const p of legacy.retired) problems.push(`${p} exists: it was retired (T1081): an owner ask is a line of the "## Owner" block in its ticket (${OWNER_UNFILED} when it has none); \`node app/tools/ledger.mjs\` builds docs/views/OWNER.md`);
  for (const { name, text } of tickets) {
    const id = idOfFile(name);
    if (!id) { problems.push(`${name}: file name does not start with a ticket id (Tnn-slug.md)`); continue; }
    problems.push(...quotedReports(id, text));
    if (MARKER.test(text)) problems.push(`${id}: ${name} holds a merge-conflict marker line (<<<<<<< / >>>>>>>): settle it`);
    const head = text.split("\n").slice(0, STATUS_WITHIN);
    const line = head.find((l) => /^Status:/.test(l));
    if (!line) { problems.push(`${id}: no "Status:" line in the first ${STATUS_WITHIN} lines of ${name}`); continue; }
    const value = line.replace(/^Status:\s*/, "");
    const kw = statusKeyword(value);
    if (!kw) { problems.push(`${id}: Status "${value}" is not one of ${STATUSES.join(", ")}`); continue; }
    if (kw === "DONE" && !HASH.test(value)) problems.push(`${id}: Status DONE names no commit hash in ${name}`);
    if (kw !== "DONE" && kw !== "DROPPED") problems.push(...releaseProblems(id, text), ...affectsProblems(id, text));
    const owner = ownerAsks(text, id);
    problems.push(...owner.problems);
    const open = owner.asks.filter((a) => a.open);
    if ((kw === "DONE" || kw === "DROPPED") && open.length)
      problems.push(`${id}: ${kw} but its "## Owner" block holds ${open.length} open line(s) ("${open[0].text.slice(0, 50)}"): answer or take them out (a closed ticket has no open owner line)`);
    if (kw === "IN REVIEW" || kw === "PARTIAL") problems.push(...stepProblems(id, kw, value, open.length > 0));
  }

  // (T1041) every ticket file holds exactly one row, its own
  const rows = [];
  for (const { name, text } of tickets) {
    if (!idOfFile(name)) continue;
    const got = ticketRow(name, text);
    problems.push(...got.problems);
    if (got.row) rows.push(got.row);
  }

  // (T540) the last cell of a ledger row is a pointer, not the ticket: the detail lives in the ticket file
  for (const r of rows)
    if (r.left.length > LEFT_CELL_MAX)
      problems.push(`${r.id}: ledger row's last cell is ${r.left.length} characters (max ${LEFT_CELL_MAX}): keep the detail in the ticket file`);

  const fileKw = new Map();
  for (const { name, text } of tickets) {
    const line = text.split("\n").slice(0, STATUS_WITHIN).find((l) => /^Status:/.test(l));
    const kw = line ? statusKeyword(line.replace(/^Status:\s*/, "")) : null;
    if (kw && idOfFile(name)) fileKw.set(idOfFile(name), kw);
  }

  const seen = new Set(closedIds);
  for (const row of rows) {
    seen.add(row.id);
    const kw = statusKeyword(row.status);
    if (!kw) problems.push(`${row.id}: ledger status "${row.status}" is not one of ${STATUSES.join(", ")}`);
    if (kw === "DONE" && !HASH.test(row.commits)) problems.push(`${row.id}: ledger row is DONE with no commit hash`);
    const fk = fileKw.get(row.id);
    if (kw && fk && kw !== fk) problems.push(`${row.id}: the ticket file says ${fk}, its ledger row ${kw} (close both together)`);
  }

  const namesById = new Map();
  for (const { name } of tickets) {
    const id = idOfFile(name);
    if (id) namesById.set(id, [...(namesById.get(id) ?? []), name]);
  }
  for (const [id, names] of namesById)
    if (names.length > 1) problems.push(`${id}: more than one ticket file (${[...names].sort().join(", ")})`);

  const named = new Set(subjects.flatMap(ticketsIn));
  for (const id of named) if (!seen.has(id)) problems.push(`${id}: named in a commit subject but missing from the ledger`);

  return [...new Set(problems)].sort();
}

const RUNBOOKS_DIR = "docs/runbooks";
/** (T1081) One short page per live chat; START-HERE links each. A page is deleted when its chat ends. */
export const RESTART_DIR = "docs/agents/restart";
/** (T1081) the numbers live in check-size.mjs BUDGETS, the one table of limits */
export const RESTART_MAX = BUDGETS.restart[0];
export const START_HERE_MAX = BUDGETS.startHere[0];
/** (T1081) The restart pages of chats that were running when the scheme began and still sat outside restart/. None is
 *  left (the last three were retired 2026-12-03), so every restart page outside restart/ fails; the list stays empty. */
export const LEGACY_RESTART = /** @type {string[]} */ ([]);
/** Every file name that is a restart page wherever it sits (a stray one outside restart/ fails). */
export const RESTART_NAME = /^(RESTART|NEXT-SESSION)[^/]*\.md$/;
/** Paths a runbook's own steps CREATE (so they do not exist until it is followed), per runbook. A listed path that
 *  exists, or that its runbook no longer cites, fails: the list only holds what it must. */
export const RUNBOOK_MAKES = {
  "annual-synopsis.md": ["data/source/bc_copyright/fishing_synopsis.2025-27.pdf"],   // step 1: `cp` keeps last year's book under this name
};
const CITED_ROOTS = /^(app|pipeline|data|deploy|scripts|docs|tickets|tools\/curation-review|\.github)\//;
const TOP_FILES = /^(AGENTS|CLAUDE)\.md$/;
/** (T1081) A branch name is not a repo path: `docs/T1081-cut` (one segment, no dot, a conventional-commit type before the slash).
 *  The folder `docs/` is a repo root after the rename, so a cited branch would read as a dead path without this. */
const BRANCH_LIKE = /^(docs|chore|ci|feat|fix|test|refactor|perf|build)\/[^/.]+$/;

/** The repo paths a document cites in backticks (globs, placeholders and `path:line` / `path#anchor` tails are cut). */
export function citedPaths(text) {
  const out = new Set();
  for (const m of text.matchAll(/`([^`\s]+)`/g)) {
    const tok = m[1];
    if (/[*<>{}$|()=]/.test(tok)) continue;
    const p = tok.replace(/[:#].*$/, "").replace(/[.,;]+$/, "");
    if ((CITED_ROOTS.test(p) || TOP_FILES.test(p)) && !BRANCH_LIKE.test(p)) out.add(p);
  }
  return [...out].sort();
}

/**
 * The repo paths a RUNBOOK cites (T628): the backticked ones, and every path inside its fenced command blocks — a
 * runbook's paths are mostly arguments of commands (`OLD=data/curated/...`, `cp ... deploy/x.sh`), which no backtick
 * holds. A token with a variable, glob or placeholder is not a path.
 */
export function runbookPaths(text) {
  const out = new Set();
  const prose = [];
  text.split(/^```.*$/m).forEach((part, i) => {
    if (i % 2 === 0) { prose.push(part); return; }
    for (const tok of part.split(/[\s"'=;,]+/)) {
      if (/[*<>{}$|()\[\]`]/.test(tok)) continue;
      const p = tok.replace(/[:#].*$/, "").replace(/[.]+$/, "");
      if ((CITED_ROOTS.test(p) || TOP_FILES.test(p)) && !BRANCH_LIKE.test(p)) out.add(p);
    }
  });
  for (const p of citedPaths(prose.join("\n"))) out.add(p);
  return [...out].sort();
}

/** AGENTS rule ids (`12.`, `20a.`, `A1.`, `W45.`) at the start of a line, with the lines they sit on. */
export function ruleIds(agents) {
  const ids = [];
  agents.split("\n").forEach((l, i) => { const m = l.match(/^([A-Z]?\d+[a-z]?)\.\s/); if (m) ids.push({ id: m[1], line: i + 1 }); });
  return ids;
}

/**
 * Every way the handoff docs are wrong (T539), as a sorted list (empty = fine). Pure: `exists` / `isIgnored` answer for a
 * repo path (a git-ignored output such as app/dist/... is not required to exist).
 *
 * `runbooks` (T628): every `docs/runbooks/*.md`, read with `runbookPaths` (its command blocks too).
 *
 * `restartPages` (T1081): every `docs/agents/restart/*.md` (name + text); `restartFiles`: every repo path under
 * docs whose file name is a restart page (RESTART-*.md, NEXT-SESSION-*.md), wherever it sits.
 *
 * @param {{ status: string, startHere: string, restartPages: { name: string, text: string }[], restartFiles: string[], agents: string,
 *           runbooks: { name: string, text: string }[],
 *           exists: (p: string) => boolean, isIgnored: (p: string) => boolean }} input
 */
export function checkDocs({ status, startHere, restartPages, restartFiles, agents, runbooks, exists, isIgnored }) {
  const problems = [];
  if (!/^# /.test(status)) problems.push(`STATUS.md must start with its title ("# …"), not: ${status.split("\n")[0].slice(0, 60)}`);
  if (!Array.isArray(restartPages) || !Array.isArray(restartFiles)) problems.push("no restart pages were read (restartPages, restartFiles): never \"no restart pages to check\" (T1081)");
  const pages = restartPages ?? [];
  for (const [name, text] of [["START-HERE.md", startHere], ...pages.map((r) => [`${RESTART_DIR}/${r.name}`, r.text])])
    for (const p of citedPaths(text)) if (!exists(p) && !isIgnored(p)) problems.push(`${name} cites ${p}, which does not exist`);
  if (!Array.isArray(runbooks) || !runbooks.length) problems.push(`no runbook was read (${RUNBOOKS_DIR}/*.md): the dead-path guard covers them (T628)`);
  else {
    for (const { name, text } of runbooks) {
      const makes = RUNBOOK_MAKES[name] ?? [];
      const cited = runbookPaths(text);
      for (const p of cited) if (!exists(p) && !isIgnored(p) && !makes.includes(p)) problems.push(`${RUNBOOKS_DIR}/${name} cites ${p}, which does not exist`);
      for (const p of makes) if (exists(p) || !cited.includes(p)) problems.push(`RUNBOOK_MAKES lists ${p} for ${name}, which ${exists(p) ? "now exists" : "the runbook no longer cites"}: take it off the list`);
    }
    for (const name of Object.keys(RUNBOOK_MAKES)) if (!runbooks.some((r) => r.name === name)) problems.push(`RUNBOOK_MAKES names ${name}, which is not a runbook`);
  }
  // (T1081) START-HERE is short and lists every live chat's restart page; a page is short and holds no state
  const startLines = startHere.replace(/\n+$/, "").split("\n").length;
  if (startLines > START_HERE_MAX) problems.push(`START-HERE.md is ${startLines} lines (max ${START_HERE_MAX}): it points, the restart pages and AGENTS.md hold the rest`);
  const linked = new Set([...startHere.matchAll(/docs\/agents\/restart\/([\w.-]+\.md)/g)].map((m) => m[1]));
  for (const name of linked) if (!pages.some((r) => r.name === name)) problems.push(`START-HERE.md links ${RESTART_DIR}/${name}, which does not exist`);
  for (const { name, text } of pages) {
    if (!linked.has(name)) problems.push(`${RESTART_DIR}/${name} is not linked from START-HERE.md (it lists every live chat's page; delete the page when its chat ends)`);
    const lines = text.replace(/\n+$/, "").split("\n").length;
    if (lines > RESTART_MAX) problems.push(`${RESTART_DIR}/${name} is ${lines} lines (max ${RESTART_MAX}): a restart page is short; the ticket and STATUS hold the detail`);
    for (const m of text.matchAll(/\br-[0-9a-f]{12}\b/g)) problems.push(`${RESTART_DIR}/${name} holds state: release id ${m[0]} (it lives only in the STATUS top entry)`);
    for (const m of text.matchAll(/\b[Bb]uild \d+\b/g)) problems.push(`${RESTART_DIR}/${name} holds state: "${m[0]}" (the Play build lives only in the STATUS top entry)`);
  }
  for (const p of restartFiles ?? [])
    if (!p.startsWith(`${RESTART_DIR}/`) && !LEGACY_RESTART.includes(p))
      problems.push(`${p} is a restart page outside ${RESTART_DIR}/ (T1081): move it there, link it from START-HERE.md`);
  const seen = new Map();
  for (const { id, line } of ruleIds(agents)) {
    if (seen.has(id)) problems.push(`AGENTS.md: rule id ${id} is used at lines ${seen.get(id)} and ${line}`);
    else seen.set(id, line);
  }
  return [...new Set(problems)].sort();
}

/** The repo's real inputs: the tickets folder, the unfiled owner asks, the old places, and commit subjects since the folder began. */
export function readRepo(repoRoot) {
  const dir = join(repoRoot, TICKETS_DIR);
  const tickets = readdirSync(dir)
    .filter((n) => /^T.*\.md$/.test(n))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(dir, name), "utf8") }));
  // (T1493) maxBuffer: the commit subjects since the folder began passed Node's 1 MiB default on 2026-12-09 (CI's
  // ledger job: spawnSync git ENOBUFS on #730's merge group, 1,048,493 bytes on the branch alone).
  const git = (...args) => execFileSync("git", ["-C", repoRoot, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  // (T1081) the folder moved (docs/... to tickets/): its history began at the old path, so both are asked
  // Subjects before the tickets folder used T-numbers of an older plan (e.g. "T3a"); they are not tickets.
  // (T1634) --no-renames: rename detection reads old file contents, which a blobless CI checkout fetches from GitHub
  // one by one (a stalled link hung the gate 5 min and dropped PRs from the queue). Only the oldest add is used, and
  // a rename can only add newer commits to this list, so the answer is the same.
  const firsts = git("log", "--no-renames", "--diff-filter=A", "--format=%H", "--", TICKETS_DIR, LEGACY_TICKETS_DIR).trim().split("\n").filter(Boolean);
  if (!firsts.length) throw new Error(`no commit adds ${TICKETS_DIR}; cannot scope commit subjects`);
  const first = firsts[firsts.length - 1];
  const subjects = git("log", "--format=%s", "HEAD", "--not", `${first}^@`).split("\n").filter(Boolean);
  const legacy = { readme: readFileSync(join(repoRoot, README), "utf8"),
                   retired: RETIRED_OWNER_PATHS.filter((p) => existsSync(join(repoRoot, p))),
                   doneLedger: existsSync(join(repoRoot, OLD_DONE)) ? readFileSync(join(repoRoot, OLD_DONE), "utf8") : null };
  const work = readWorkTree(repoRoot);
  return { tickets, subjects, unfiled: work.unfiled, extraProblems: work.closedProblems, legacy, claims: work.claims, closed: work.closed };
}

/**
 * (T998) Every ticket id with a ledger row (T1041: the row in its ticket file), read as `checkLedger` reads them: what
 * the commit check (`tools/commitlint.config.mjs`) holds a `Tnnn` in a commit header against. A missing folder throws.
 */
export function ledgerIds(repoRoot) {
  const dir = join(repoRoot, TICKETS_DIR);
  const ids = new Set(readdirSync(dir).filter((n) => /^T.*\.md$/.test(n))
    .map((name) => ticketRow(name, readFileSync(join(dir, name), "utf8")).row?.id).filter(Boolean));
  for (const r of readWorkTree(repoRoot).closed) ids.add(r.id);   // (T1081) the archived tickets' ids stay named
  return ids;
}

/** The docs checkLedger's sibling reads: real files, real existence, real git-ignore. */
export function readDocs(repoRoot) {
  const plan = join(repoRoot, "docs");
  const startHere = readFileSync(join(plan, "agents", "START-HERE.md"), "utf8");
  const rdir = join(repoRoot, RESTART_DIR);
  const restartPages = existsSync(rdir) ? readdirSync(rdir).filter((n) => !n.startsWith(".")).sort().map((name) => ({ name, text: readFileSync(join(rdir, name), "utf8") })) : [];
  const restartFiles = readdirSync(plan, { recursive: true }).map(String).filter((p) => RESTART_NAME.test(p.split("/").pop())).map((p) => `docs/${p}`).sort();
  // git answers 0 (ignored) or 1 (not); anything else is git itself failing, said aloud so a runner that cannot ask
  // does not read as "every ignored path is a dead path". GIT_* from a caller's environment must not point git elsewhere.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  const isIgnored = (p) => {
    const got = spawnSync("git", ["-C", repoRoot, "check-ignore", "-q", p], { env, encoding: "utf8" });
    if (got.status === 0) return true;
    if (got.status === 1) return false;
    throw new Error(`git check-ignore ${p}: status ${got.status}${got.error ? ` (${got.error.message})` : ""} ${got.stderr ?? ""}`.trim());
  };
  const runbooks = readdirSync(join(repoRoot, RUNBOOKS_DIR)).filter((n) => n.endsWith(".md")).sort()
    .map((name) => ({ name, text: readFileSync(join(repoRoot, RUNBOOKS_DIR, name), "utf8") }));
  return { status: readFileSync(join(plan, "agents", "STATUS.md"), "utf8"), startHere, restartPages, restartFiles, runbooks,
           agents: readFileSync(join(repoRoot, "AGENTS.md"), "utf8"),
           exists: (p) => existsSync(join(repoRoot, p)), isIgnored };
}

const isMain = process.argv[1] && new URL(import.meta.url).pathname === process.argv[1];
if (isMain) {
  const repoRoot = new URL("../..", import.meta.url).pathname;
  const problems = checkLedger(readRepo(repoRoot));
  const docProblems = [...checkDocs(readDocs(repoRoot)), ...checkSizes(repoRoot)];   // (T1081) + the size budgets (check-size.mjs)
  if (problems.length) {
    console.error(`✗ the ticket ledger is not whole (the row in each ${TICKETS_DIR}/T*.md, T1041):\n  ` + problems.join("\n  ") +
      "\n\n  Every ticket file needs a Status line and its row under it; DONE needs its commit hashes; IN REVIEW / PARTIAL name their step.");
  }
  if (docProblems.length) console.error(`✗ the handoff docs are wrong or over a budget (T539, T1081):\n  ` + docProblems.join("\n  "));
  // (T1041) a stale or missing view is a WARNING, never a failure (CI has no views): the one command that rebuilds them
  const stale = staleViews(repoRoot);
  if (stale.length) console.warn(`⚠ views missing or stale (${stale.join(", ")}): node app/tools/ledger.mjs rebuilds them`);
  if (problems.length || docProblems.length) process.exit(1);
  console.log(`✓ ticket ledger whole, handoff docs guard passes`);
}
