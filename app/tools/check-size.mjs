#!/usr/bin/env node
/**
 * (T1081) THE SIZE GUARD: the docs stay lean. `check-tickets.mjs` runs it (so docs-ci, `pnpm tickets` and the pre-push
 * hook all do); `node app/tools/check-size.mjs --measure` prints today's sizes and the exception maps they would need
 * (the one-line way to re-set a budget when a cut lands).
 *
 * (T1493, owner 2026-12-09: "a couple keep needing to be increased ... a pain point") EVERY LIMIT IS PER UNIT, so none
 * is raised for growth: fixed files have a fixed cap and no exception (tickets, pages, READMEs, restart pages); a
 * growing LOG (LOGS below) is held per entry (a heading's block) and by the one file cap that splits it; the repo-wide
 * totals are REPORT-ONLY (`totals`, printed on every run). A failure says the file, its size, the budget and the way out:
 * cut it or split it by subject; the number stays. One `git ls-files` and the markdown files read: no more.
 *
 * `checkSize` is pure (the test feeds it a made-up tree); the CLI at the end reads the repo and git.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { KEPT_ASSETS, KEPT_READERS, TICKETS_DIR, assetIds, readWorkTree } from "./ledger.mjs";

/** The docs folder (the planning pages, runbooks, restart pages). The tickets folder (ledger.mjs) sits inside it today. */
export const DOCS_DIR = "docs";
/** (T1193) The pages written for agent chats: START-HERE, STATUS, the restart pages, the roadmap, the inbox. */
export const AGENTS_DIR = `${DOCS_DIR}/agents`;
/** The trees the totals count: every tracked path under one of these (a file under both counts once). */
export const TREE = [DOCS_DIR, TICKETS_DIR];

/** Every limit, in one place: [value, why]. A limit is raised in the PR that needs it, with the reason in this table. */
export const BUDGETS = {
  // required reading for a new chat: it reads all of these before it starts, so each is a cost paid by every chat
  readme:       [80, "the repo's front page: what it is and where to go next"],
  startHere:    [30, "a new chat's first page: it points, it holds nothing"],
  agents:       [450, "the rules every chat reads in full before it works (a new rule replaces an old one, owner 2026-12-09)"],
  status:       [60, "the release state: the top entry is what a chat needs, older entries are cut"],
  restart:      [60, "one short page per live chat, deleted when the chat ends"],
  // the rest of the tree
  subReadme:    [40, "a package's README says what it is and where its parts are; detail lives in the code and its tests"],
  ticket:       [150, "an open ticket: the ask, the plan, the owner block; the history goes to its Tnnn-files/ pages, split by subject"],
  anyMarkdown:  [700, "past this no one reads a markdown file whole: a log splits by subject; program-written look-up files (LOOKUP) have no cap"],
  page:         [150, "one page per subject, read in ten minutes: cut it to what is built, or split it by subject"],
  // a growing log is held by the size of ONE entry (a heading's block) and by anyMarkdown for the file: the file splits
  // by subject before it reaches it, so neither number rises with the log
  logEntry:     [80, "one entry of a growing log (the block under one heading): a longer one gets sub-headings, each its own entry"],
  treePictureBytes: [140908411, "bytes of tracked png/jpg/webp/gif in the docs tree (pictures live in git forever): the one total that gates"],
};

/** README.md files under app/ or pipeline/ allowed to pass BUDGETS.subReadme: path -> its own budget (today's size + 10%). */
export const README_LONG = {
  "app/README.md": 84,
  "app/tools/README.md": 96,   // 87 (T1193: every top-level runnable named, grouped, one line each)
  "app/tools/testbed/README.md": 92,
  "pipeline/README.md": 83,
  "pipeline/atlas/waters/added_lakes/README.md": 56,
  "pipeline/atlas/waters/added_streams/README.md": 122,
  "pipeline/regs/dfo_salmon/README.md": 109,   // 99: the design page was merged into it (the second cut)
};

/** (T1493) GROWING LOGS: pages that gain an entry (a heading's block) over time. Held per entry (BUDGETS.logEntry) and by
 *  BUDGETS.anyMarkdown for the whole file, not by BUDGETS.page: no number here to raise. A prefix ending in "/" is a folder.
 *  A page that grows by entries joins this list in the PR that adds it; a path that is not tracked fails ("take it off"). */
export const LOGS = [
  "pipeline/docs/RULINGS.md",                   // the owner's rulings on how the book is read
  "docs/OWNER-RULINGS.md",                      // his standing rulings, in his words
  "pipeline/docs/GOTCHAS.md",                   // things that look like a bug and are not
  "docs/app-integration/decisions.md",          // the decisions in force, by subject
  "docs/runbooks/release-by-hand.md",          // the release path: one entry per step
  "docs/runbooks/release-gates-explained.md",   // every gate: one entry per check
  "docs/runbooks/release.md",                   // the release's flags
  "docs/repo-move/OUTSIDE-GIT.md",              // the repo-move chat's record
  "docs/repo-move/PREP.md",                     // the same
  "docs/agents/ROADMAP-after-0.9.0.md",         // the planning chat's live page
  "docs/app-integration/T1108-files/handoff-2026-11-25-offline-satellite-and-reversible-engine.md",   // a handoff, one entry per part
];
const isLog = (p) => LOGS.some((l) => (l.endsWith("/") ? p.startsWith(l) : p === l));

/** Look-up files: text a program reads or writes, or the book's own words. Held by no line cap (nobody reads one whole).
 *  A prefix ending in "/" is a folder. */
export const LOOKUP = [
  "CHANGELOG.md",                              // written by the release from the commits; the release keeps its newest versions (T1490)
  "docs/app-integration/T1140-files/multi-part-waters.md",   // a record a program printed once (T1140 step 1), read by no one whole
  "tools/curation-review/API.md",                    // generated: tools/curation-review/api_routes.py --write
  "data/LICENSE-ODbL.md",                      // a licence text
  "data/curated/regulations/reference/",       // the book's words, read by the parser
  "pipeline/regs/parsing/prompts/",            // the parser's prompts
  "pipeline/tests/fixtures/",                  // fixtures
];
const isLookup = (p) => LOOKUP.some((l) => (l.endsWith("/") ? p.startsWith(l) : p === l));
/** A live chat's restart page: held by BUDGETS.restart each, left out of the reading total. */
const isRestartPage = (p) => p.startsWith(`${AGENTS_DIR}/restart/`) && /\.md$/i.test(p);

/** A page named for a day (…-2026-11-15.md) is a record of that day: history, which git keeps. */
const DATED_NAME = /(^|[-_./])20\d\d-\d\d-\d\d[^/]*(\/|\.md$)/;
/** A ticket's file in ITS folder (Tnnn-files/, Tnnn-shots/) is that ticket's: it is held to the page budget, counted in the
 *  reading total and deleted with the folder when the ticket closes (below). What is refused is a ticket-keyed page that
 *  is NOT in such a folder (Tnnn-findings.md loose in a docs folder, a folder named t796-…): it outlives its ticket.
 *  path -> why it stays, for the rare one that must. */
export const WORKING_PAGES = {
};
const TICKET_FOLDER = /(^|\/)T\d+[a-z]?(-\d+)?-(files|shots)\//;
const TICKET_KEYED = /(^|\/)T\d+[a-z]?-[^/]*(\/|\.md$)/i;

const PICTURE = /\.(png|jpe?g|webp|gif)$/i;
const MARKDOWN = /\.md$/i;
const base = (p) => p.slice(p.lastIndexOf("/") + 1);
const under = (p, dir) => p.startsWith(`${dir}/`);
/** The lines of a document, as the other guards count them (the trailing newline is no line). */
export const lineCount = (text) => text.replace(/\n+$/, "").split("\n").length;

const FIX = "cut it, or split it by subject (the number is never raised for growth)";
const over = (path, size, unit, max, why) => `${path}: ${size} ${unit}, budget ${max} (${why}): ${FIX}`;

/** The folders that must each hold a README.md: app packages, app/conformance, app/tools, and each pipeline package. */
export function packageDirs(paths) {
  const out = new Set(["app/conformance", "app/tools"]);
  for (const p of paths) {
    const m = p.match(/^(app\/(?:apps|packages|workers)\/[^/]+)\/./) ?? p.match(/^(pipeline\/[^/]+)\/__init__\.py$/);
    if (m) out.add(m[1]);
  }
  return [...out].sort();
}

/** The heading blocks of a markdown text (a `#`-`####` heading starts one; a fenced code block never does): the longest
 *  one and its title. The lines before the first heading are one block. */
export function longestEntry(text) {
  let cur = 0, title = "(the top of the file)", fence = false, best = { lines: 0, title };
  for (const l of text.replace(/\n+$/, "").split("\n")) {
    if (/^```/.test(l)) fence = !fence;
    if (!fence && /^#{1,4} /.test(l)) { if (cur > best.lines) best = { lines: cur, title }; cur = 0; title = l.replace(/^#+ /, "").slice(0, 60); }
    cur++;
  }
  return cur > best.lines ? { lines: cur, title } : best;
}

/** The repo-wide totals: REPORT-ONLY (T1493): every PR spends them, so they never fail one; CI's summary and the weekly table
 *  show the trend. Same counting as the old gates: reading = markdown outside the tickets folder, look-up files and restart pages. */
export function totals(files) {
  const md = (f) => MARKDOWN.test(f.path);
  const pages = files.filter((f) => md(f) && !under(f.path, TICKETS_DIR) && !isLookup(f.path));
  const tree = files.filter((f) => TREE.some((d) => under(f.path, d)));
  return {
    readingLines: pages.reduce((n, f) => n + (isRestartPage(f.path) ? 0 : f.lines ?? 0), 0),
    treeLines: tree.reduce((n, f) => n + (md(f) ? f.lines ?? 0 : 0), 0),
    treeFiles: tree.length,
    pictureBytes: tree.reduce((n, f) => n + (PICTURE.test(f.path) ? f.bytes ?? 0 : 0), 0),
  };
}

/**
 * Every way the docs are over their budgets, as one sorted list (empty = lean).
 *
 * @param {{ files: { path: string, lines?: number, bytes?: number, entry?: { lines: number, title: string } }[], closedIds: Iterable<string>, kept?: Record<string, string> }} input
 *   files — every tracked path; `lines` for each markdown file, `entry` (longestEntry) for each LOGS file, `bytes` for each
 *   picture under the docs tree; closedIds — the ids of closed.tsv; kept — KEPT_ASSETS (picture folders a document or a test
 *   still reads); readmeLong, workingPages — the two lists left (the tests pass their own)
 */
export function checkSize({ files, closedIds, kept = KEPT_ASSETS, readmeLong = README_LONG, workingPages = WORKING_PAGES, logs = LOGS }) {
  if (!Array.isArray(files) || !files.length) throw new Error("checkSize needs the tracked files: never \"no files to check\"");
  const problems = [];
  const byPath = new Map(files.map((f) => [f.path, f]));
  const lines = (p) => byPath.get(p)?.lines ?? 0;
  const [B, why] = [(k) => BUDGETS[k][0], (k) => BUDGETS[k][1]];
  const isLogged = (p) => logs.some((l) => (l.endsWith("/") ? p.startsWith(l) : p === l));

  // required reading
  const reading = [["README.md", "readme"], [`${AGENTS_DIR}/START-HERE.md`, "startHere"], ["AGENTS.md", "agents"], [`${AGENTS_DIR}/STATUS.md`, "status"]];
  for (const [p, k] of reading) {
    if (!byPath.has(p)) problems.push(`${p}: not tracked, but its budget (${k}) names it: fix the path in BUDGETS' reading list`);
    else if (lines(p) > B(k)) problems.push(over(p, lines(p), "lines", B(k), why(k)));
  }
  for (const f of files)
    if (under(f.path, `${AGENTS_DIR}/restart`) && MARKDOWN.test(f.path) && f.lines > B("restart"))
      problems.push(over(f.path, f.lines, "lines", B("restart"), why("restart")));

  // a README under app/ or pipeline/ is short unless it is listed; a package has one
  for (const f of files) {
    if (base(f.path) !== "README.md" || !/^(app|pipeline)\//.test(f.path)) continue;
    const max = readmeLong[f.path] ?? B("subReadme");
    if (f.lines > max) problems.push(over(f.path, f.lines, "lines", max, why("subReadme")));
  }
  for (const [p, max] of Object.entries(readmeLong)) {
    if (!byPath.has(p)) problems.push(`README_LONG lists ${p}, which is not tracked: take it off the list`);
    else if (lines(p) <= B("subReadme")) problems.push(`README_LONG lists ${p}, now ${lines(p)} lines (within ${B("subReadme")}): take it off the list`);
    else if (max < B("subReadme")) problems.push(`README_LONG lists ${p} at ${max}, under the general budget ${B("subReadme")}: take it off the list`);
  }
  for (const dir of packageDirs(files.map((f) => f.path)))
    if (!byPath.has(`${dir}/README.md`)) problems.push(`${dir}: no README.md: every app package and pipeline package says what it is in a README.md (at most ${B("subReadme")} lines)`);

  // an open ticket is short, no exception: its history goes to Tnnn-files/ pages
  const tickets = files.filter((f) => f.path.startsWith(`${TICKETS_DIR}/`) && /^T\d+[a-z]?-.*\.md$/.test(base(f.path)) && f.path.split("/").length === TICKETS_DIR.split("/").length + 1);
  for (const t of tickets) if (t.lines > B("ticket")) problems.push(over(t.path, t.lines, "lines", B("ticket"), why("ticket")));

  // no markdown file is huge: a look-up file (a program's) has no cap; a log splits by subject before it gets here
  for (const f of files)
    if (MARKDOWN.test(f.path) && !isLookup(f.path) && f.lines > B("anyMarkdown")) problems.push(over(f.path, f.lines, "lines", B("anyMarkdown"), why("anyMarkdown")));

  // growing logs: each is tracked, and no entry is long
  for (const p of logs.filter((l) => !l.endsWith("/")))
    if (!byPath.has(p)) problems.push(`LOGS lists ${p}, which is not tracked: take it off the list`);
  for (const l of logs.filter((l) => l.endsWith("/")))
    if (!files.some((f) => f.path.startsWith(l))) problems.push(`LOGS lists ${l}, which holds no tracked file: take it off the list`);
  for (const f of files)
    if (isLogged(f.path) && MARKDOWN.test(f.path) && f.entry && f.entry.lines > B("logEntry"))
      problems.push(`${f.path}: the entry "${f.entry.title}" is ${f.entry.lines} lines, budget ${B("logEntry")} (${why("logEntry")}): add sub-headings, or split the page by subject`);

  // (the second cut) the standards outside the tickets folder: one page per subject, no dated pages, no ticket working pages
  const pages = files.filter((f) => MARKDOWN.test(f.path) && !under(f.path, TICKETS_DIR) && !isLookup(f.path));
  const ownBudget = new Set([...reading.map(([p]) => p), ...Object.keys(readmeLong)]);
  for (const f of pages) {
    if (!ownBudget.has(f.path) && !isLogged(f.path) && f.lines > B("page")) problems.push(over(f.path, f.lines, "lines", B("page"), why("page")));
    if (!under(f.path, DOCS_DIR)) continue;
    const rel = f.path.slice(DOCS_DIR.length + 1);
    if (TICKET_FOLDER.test(rel)) continue;   // a ticket's own file, in its folder
    if (DATED_NAME.test(`/${rel}`) && !workingPages[f.path]) problems.push(`${f.path}: a page named for a day is history: fold what still holds into its subject's page and delete it (git keeps it)`);
    if (TICKET_KEYED.test(rel) && !workingPages[f.path])
      problems.push(`${f.path}: a ticket's page outside its ticket's folder: put it in Tnnn-files/ (it goes when the ticket closes), fold it into the ticket, or list it in WORKING_PAGES with why it stays`);
  }
  for (const p of Object.keys(workingPages)) if (!byPath.has(p)) problems.push(`WORKING_PAGES lists ${p}, which is not tracked: take it off the list`);

  // the one total that gates: pictures live in git forever
  const { pictureBytes: pics } = totals(files);
  if (pics > B("treePictureBytes")) problems.push(over(`${TREE.join(" + ")}`, pics, "bytes of pictures", B("treePictureBytes"), why("treePictureBytes")));

  // a ticket-keyed picture/data folder of a closed ticket is deleted with the ticket (ledger.mjs --archive), unless kept
  const closed = new Set(closedIds);
  const seen = new Set();
  for (const f of files) {
    const segs = f.path.split("/");
    for (let i = 0; i < segs.length - 1; i++) {
      const owners = assetIds(segs[i]);
      if (!owners || !owners.every((id) => closed.has(id))) continue;
      const dir = segs.slice(0, i + 1).join("/");
      const key = under(dir, DOCS_DIR) ? dir.slice(DOCS_DIR.length + 1) : dir;
      if (seen.has(dir) || kept[key]) continue;
      seen.add(dir);
      problems.push(`${dir}: its ticket ${owners.join(", ")} is closed (closed.tsv): delete the folder (its pictures are in git history), or list it in ledger.mjs KEPT_ASSETS with the reader that needs it`);
    }
  }
  return [...new Set(problems)].sort();
}

/**
 * (T1081) KEPT_ASSETS cannot rot: every entry is a tracked folder or file, has a named reader, and each reader is tracked and
 * still names the asset (its last path segment). Pure: `read(path)` returns a file's text.
 */
export function keptProblems({ paths, kept = KEPT_ASSETS, readers = KEPT_READERS, read }) {
  const problems = [];
  const have = new Set(paths);
  for (const key of Object.keys(kept)) {
    // ledger.mjs keys by the path under the docs folder; the tickets folder is top-level, its keys are repo paths
    const full = under(key, TICKETS_DIR) ? key : `${DOCS_DIR}/${key}`;
    if (!paths.some((p) => p === full || p.startsWith(`${full}/`))) problems.push(`KEPT_ASSETS lists ${key}, which is not tracked: take it off the list`);
    const who = readers[key];
    if (!who?.length) { problems.push(`KEPT_ASSETS lists ${key} with no KEPT_READERS entry: name the file that still reads it, or take it off the list`); continue; }
    for (const r of who) {
      if (!have.has(r)) problems.push(`KEPT_READERS names ${r} for ${key}, which is not tracked: fix the reader, or delete the asset and take it off KEPT_ASSETS`);
      else if (!read(r).includes(base(key))) problems.push(`${r} no longer names ${base(key)} (KEPT_ASSETS): delete the asset and take it off the list, or restore the citation`);
    }
  }
  for (const key of Object.keys(readers)) if (!kept[key]) problems.push(`KEPT_READERS lists ${key}, which is not in KEPT_ASSETS: take it off`);
  return problems;
}

/** The repo's tracked files, each with the size the budgets need (markdown: lines; a picture under the docs tree: bytes). */
export function readTree(repoRoot) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  const listed = execFileSync("git", ["-C", repoRoot, "ls-files", "-z"], { encoding: "utf8", env, maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
  const files = [];
  for (const path of listed) {
    const full = join(repoRoot, path);
    try {
      if (MARKDOWN.test(path)) {
        const text = readFileSync(full, "utf8");
        files.push(isLog(path) ? { path, lines: lineCount(text), entry: longestEntry(text) } : { path, lines: lineCount(text) });
      }
      else if (PICTURE.test(path) && TREE.some((d) => under(path, d))) files.push({ path, bytes: statSync(full).size });
      else files.push({ path });
    } catch (e) {
      if (e.code === "ENOENT") continue;   // tracked but deleted in the working tree: not a file to count
      throw e;
    }
  }
  return files;
}

/** The guard on the real repo. */
export function checkRepo(repoRoot) {
  const closedIds = readWorkTree(repoRoot).closed.map((r) => r.id);
  const files = readTree(repoRoot);
  const kept = keptProblems({ paths: files.map((f) => f.path), read: (p) => readFileSync(join(repoRoot, p), "utf8") });
  return [...checkSize({ files, closedIds }), ...kept].sort();
}

/** Today's sizes: the report-only totals, then each log's longest entry and every page near its cap (no number to paste). */
export function measure(repoRoot) {
  const files = readTree(repoRoot);
  const t = totals(files);
  const out = [`readingLines ${t.readingLines}, treeLines ${t.treeLines}, treeFiles ${t.treeFiles}, pictureBytes ${t.pictureBytes} (report only; only pictures gate)`, "growing logs (longest entry / budget " + BUDGETS.logEntry[0] + "; file lines / " + BUDGETS.anyMarkdown[0] + "):"];
  for (const f of files.filter((f) => f.entry)) out.push(`  ${f.path}: ${f.entry.lines} "${f.entry.title}"; ${f.lines}`);
  out.push("README_LONG (the one list left; only shrinks):");
  for (const f of files.filter((f) => base(f.path) === "README.md" && /^(app|pipeline)\//.test(f.path) && f.lines > BUDGETS.subReadme[0]))
    out.push(`  "${f.path}": ${f.lines}`);
  return out.join("\n");
}

/** The one-line trend CI prints (and writes to $GITHUB_STEP_SUMMARY): never a failure. */
export const trendLine = (repoRoot) => {
  const t = totals(readTree(repoRoot));
  return `docs totals (report only): reading ${t.readingLines} lines, tree ${t.treeLines} lines in ${t.treeFiles} files, pictures ${t.pictureBytes} bytes`;
};

const isMain = process.argv[1] && new URL(import.meta.url).pathname === process.argv[1];
if (isMain) {
  const repoRoot = new URL("../..", import.meta.url).pathname;
  if (process.argv.includes("--measure")) console.log(measure(repoRoot));
  else {
    const problems = checkRepo(repoRoot);
    if (problems.length) { console.error(`✗ the docs are over their size budgets (T1081):\n  ${problems.join("\n  ")}`); process.exit(1); }
    console.log("✓ the docs are within their size budgets");
    const trend = trendLine(repoRoot);
    console.log(trend);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${trend}\n`);
  }
}
