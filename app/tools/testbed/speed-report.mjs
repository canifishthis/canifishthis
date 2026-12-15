#!/usr/bin/env node
// (T1524) EACH RELEASE BUILD'S SPEED REPORT, ON ITS GITHUB RELEASE. Owner 2026-12-11: "each release build should have in gh a
// speed report that is stored in gh with release so we can see how it changes for a release. need to make sure our speeds
// actually make sense too". Reads one speed bench run (`run.mjs tab-times speed cond-open --out <dir>`), checks every number makes sense,
// compares it with the newest earlier release that carries a report (`lib/speed.mjs`: 10 % margin, spread), writes
// speed-report.md + speed-report.json beside the run and, with --publish, attaches both to the tag's GitHub release (made, as a
// prerelease for an rc, when the tag has none). (T1569) cond-open.json, when the run has it, adds the Conditions open; (T1576)
// storage.json adds the app's size on the phone. `make rc` runs it (pipeline/rc.py step `speed`); `release --final` carries the
// rc's report onto v<x.y.z> (--carry).
//
//   node app/tools/testbed/speed-report.mjs --run <dir> --tag v<x.y.z>-rc.N [--publish] [--dry-run]
//   node app/tools/testbed/speed-report.mjs --carry v<x.y.z>-rc.N --tag v<x.y.z> [--publish] [--dry-run]
//     --previous-json <file>   compare with this report instead of looking for one on GitHub (a fixture)
//     --previous-tag <tag>     the name it is said by (with --previous-json), or the one release to read
//     --no-previous            compare with nothing (a first baseline, or a bench of a build with no tag)
//   Exit: 0 written (slower metrics are FLAGGED, said on stderr, not a stop: the owner reads the report); 1 a number made no
//   sense, the run could not be read, or GitHub refused (said); 2 usage.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isSize, metricsOf, report } from './lib/speed.mjs';

const ASSETS = ['speed-report.md', 'speed-report.json'];
const RC = /^v\d+\.\d+\.\d+-rc\.\d+$/, FINAL = /^v\d+\.\d+\.\d+$/;

function args(argv) {
  const a = { publish: false, dry: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(`${k} needs a value`); return argv[++i]; };
    if (k === '--run') a.run = v(); else if (k === '--tag') a.tag = v(); else if (k === '--carry') a.carry = v();
    else if (k === '--previous-json') a.prevJson = v(); else if (k === '--previous-tag') a.prevTag = v();
    else if (k === '--no-previous') a.noPrev = true;
    else if (k === '--out') a.out = v(); else if (k === '--publish') a.publish = true; else if (k === '--dry-run') a.dry = true;
    else throw new Error(`unknown ${k}`);
  }
  if (!a.tag || !(RC.test(a.tag) || FINAL.test(a.tag))) throw new Error('--tag v<x.y.z>[-rc.N] is required');
  if (!!a.run === !!a.carry) throw new Error('one of --run <dir> or --carry <rc tag>');
  return a;
}

const gh = (argv, opts = {}) => execFileSync('gh', argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
const git = (argv) => execFileSync('git', argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** The report JSON attached to `tag`'s release, or null when the release or the asset is not there (any other failure throws). */
export function fetchReport(tag, run = gh) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-prev-'));
  try {
    run(['release', 'download', tag, '--pattern', 'speed-report.json', '--dir', dir]);
    return JSON.parse(fs.readFileSync(path.join(dir, 'speed-report.json'), 'utf8'));
  } catch (e) {
    const said = String(e.stderr ?? e.message);
    if (/release not found|no assets match|not found/i.test(said)) return null;
    throw new Error(`gh release download ${tag}: ${said.trim().split('\n').pop()}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** The tags to compare with, newest first: v* tags in `tag`'s history before its commit (a final: finals only). */
export function earlierTags(tag, list = (t) => git(['tag', '--merged', `${t}^`, '-l', 'v*', '--sort=-creatordate']).split('\n').filter(Boolean)) {
  return list(tag).filter((t) => t !== tag && (FINAL.test(tag) ? FINAL.test(t) : RC.test(t) || FINAL.test(t)));
}

/** The bench run's numbers, build line and device: from its folder. */
function readRun(dir) {
  const speed = JSON.parse(fs.readFileSync(path.join(dir, 'speed.json'), 'utf8'));
  let tabs = null;
  try { tabs = JSON.parse(fs.readFileSync(path.join(dir, 'tab-times.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  let cond = null;
  try { cond = JSON.parse(fs.readFileSync(path.join(dir, 'cond-open.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  let storage = null;   // (T1576) the size rows, when the run measured it (storage-size)
  try { storage = JSON.parse(fs.readFileSync(path.join(dir, 'storage.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  let build = null;
  try { build = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')).build ?? null; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const d = speed.device ?? {};
  return { metrics: metricsOf(speed, tabs, cond, storage), build, device: `${d.model ?? '?'} (API ${d.sdk ?? '?'}, ${d.ramMb ?? '?'} MB, ${d.refreshHz ?? '?'} Hz, ${d.serial ?? '?'})` };
}

export function main(argv, io = { gh, log: console.log, err: console.error }) {
  let a;
  try { a = args(argv); } catch (e) { io.err(`speed-report: ${e.message}`); return 2; }
  let run;
  if (a.run) run = readRun(a.run);
  else {
    const was = fetchReport(a.carry, io.gh);
    if (!was) { io.err(`speed-report: ${a.carry} carries no speed-report.json on GitHub: nothing to carry (bench it: make rc FROM=speed)`); return 1; }
    run = { metrics: was.metrics, build: `${was.build ?? 'unknown'} (carried from ${a.carry})`, device: was.device };
  }
  let previous = null, prevTag = a.prevTag ?? null;
  if (a.noPrev) prevTag = null;
  else if (a.prevJson) previous = JSON.parse(fs.readFileSync(a.prevJson, 'utf8'));
  else for (const t of (prevTag ? [prevTag] : earlierTags(a.tag)).slice(0, 8)) {
    if ((previous = fetchReport(t, io.gh))) { prevTag = t; break; }
  }
  const r = report({ tag: a.tag, build: run.build, device: run.device, previousTag: prevTag }, run.metrics, previous);
  const out = a.out ?? a.run ?? fs.mkdtempSync(path.join(os.tmpdir(), 'speed-carry-'));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'speed-report.md'), r.md);
  fs.writeFileSync(path.join(out, 'speed-report.json'), `${JSON.stringify(r.json, null, 1)}\n`);
  io.log(`speed-report: ${path.join(out, 'speed-report.md')}`);
  for (const m of r.missing) io.err(`speed-report: MISSING vs previous: ${m.id} (was ${m.was} ${m.unit}) is not in this run`);
  for (const s of r.slower) io.err(`speed-report: ${isSize(s.id) ? 'BIGGER' : 'SLOWER'} by ${Math.round(s.change * 1000) / 10} % (over the 10 % margin): ${s.id} (was ${s.was})`);
  if (r.nonsense.length) {
    for (const n of r.nonsense) io.err(`speed-report: NONSENSE ${n.id}: ${n.why}`);
    io.err('speed-report: the numbers fail the sanity check: not published');
    return 1;
  }
  if (!a.publish) return 0;
  const files = ASSETS.map((f) => path.join(out, f));
  const exists = (() => {
    if (a.dry) return null;
    try { io.gh(['release', 'view', a.tag, '--json', 'tagName']); return true; } catch (e) {
      if (/release not found/i.test(String(e.stderr ?? e.message))) return false;
      throw new Error(`gh release view ${a.tag}: ${String(e.stderr ?? e.message).trim()}`);
    }
  })();
  const create = ['release', 'create', a.tag, '--verify-tag', '--title', a.tag, ...(RC.test(a.tag) ? ['--prerelease'] : []),
                  '--notes', `${a.tag}. Its speed report: speed-report.md (T1524).`];
  const upload = ['release', 'upload', a.tag, ...files, '--clobber'];
  if (a.dry) {
    io.log(`speed-report: [dry-run] would run, if ${a.tag} has no GitHub release: gh ${create.join(' ')}`);
    io.log(`speed-report: [dry-run] would run: gh ${upload.join(' ')}`);
    return 0;
  }
  try {
    if (!exists) io.gh(create);
    io.gh(upload);
  } catch (e) { io.err(`speed-report: GitHub refused (${String(e.stderr ?? e.message).trim().split('\n').pop()}); the report is in ${out}`); return 1; }
  io.log(`speed-report: attached ${ASSETS.join(' + ')} to the GitHub release ${a.tag}`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let code;
  try { code = main(process.argv.slice(2)); } catch (e) { console.error(`speed-report: ${e.message}`); code = 1; }
  process.exit(code);
}
