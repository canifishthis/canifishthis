#!/usr/bin/env node
// (T1493 D1) PUBLISH A PHONE-SHOT RUN: the run's pictures and video to STAGING R2, a probe of every link (HTTP status), and
// one PR comment (edited in place on a re-run). Called by phone-shot.sh after run.mjs; spec: tickets/T1493-files/spec-phone-shot.md.
//
//   node app/tools/testbed/phone-shot-publish.mjs --dir <run dir> --sha <commit> --pr <n> --mode full|js-only
//        [--build-ms n] [--run-ms n] [--no-upload] [--no-comment]
//
// Exit 0: published (or --no-*) and the run passed; 1: the run failed (a comment still says so) or an upload/probe failed.
// Staging only: the bucket is named here, as in deploy/staging/*; nothing of production. Reads no token and prints none.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { commentBody, MARKER } from './lib/phone-shot-comment.mjs';

const BUCKET = 'bc-fishing-regulations-staging';           // hardcoded: this script must never name a production bucket
const ORIGIN = 'https://data-staging.canifishthis.ca';
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes(k);
const dir = path.resolve(opt('--dir') ?? (console.error('--dir needed'), process.exit(2)));
const sha = opt('--sha') ?? process.exit(2);
const pr = opt('--pr');
const mode = opt('--mode', 'full');
const NO_UP = flag('--no-upload'), NO_COMMENT = flag('--no-comment');
const run = (cmd, a, o = {}) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...o });

const report = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'));
const sc = report.scenarios.find((s) => s.id === 'phone-shot');
if (!sc) { console.error('phone-shot-publish: no phone-shot scenario in report.json'); process.exit(1); }
const crashFile = path.join(dir, 'phone-shot-crashes.txt');
const crashes = fs.existsSync(crashFile) ? fs.readFileSync(crashFile, 'utf8').split('\n').filter(Boolean) : [];
const shots = sc.steps.filter((s) => s.shot && fs.existsSync(path.join(dir, s.shot)));
const prefix = `pr-shots/pr${pr ?? 'local'}/${sha.slice(0, 7)}`;

// small copies: 540 px wide pictures, a 360 px wide H.264 video (faststart: plays in the PR page)
const out = path.join(dir, 'publish'); fs.mkdirSync(out, { recursive: true });
const files = [];
shots.forEach((s, i) => {
  const name = `${String(i + 1).padStart(2, '0')}-${s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}.png`;
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, s.shot), '-vf', 'scale=540:-2', path.join(out, name)]);
  files.push({ name, title: s.title, shot: true });
});
let hasVideo = false;
if (fs.existsSync(path.join(dir, 'phone-shot.mp4'))) {
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'phone-shot.mp4'), '-vf', 'scale=360:-2', '-c:v', 'libx264', '-crf', '30', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(out, 'phone-shot.mp4')]);
  files.push({ name: 'phone-shot.mp4' }); hasVideo = true;
}
const url = (n) => `${ORIGIN}/${prefix}/${n}`;
let failed = sc.result !== 'pass' || crashes.length > 0;
const t0 = Date.now();
if (!NO_UP) {
  for (const f of files) run('rclone', ['copyto', path.join(out, f.name), `r2:${BUCKET}/${prefix}/${f.name}`, '--no-traverse', '--s3-no-check-bucket', '--header-upload', 'Cache-Control: public, max-age=1209600']);
  // a probe that does not read the status times a 404 as success (probe-must-check-status): every link must answer 200
  for (const f of files) {
    const code = run('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '30', url(f.name)]).trim();
    if (code !== '200') { console.error(`phone-shot-publish: ${url(f.name)} answered ${code}, not 200`); failed = true; }
  }
}
const info = {
  sha, mode, result: failed ? 'fail' : 'pass', crashes, steps: sc.steps,
  build: report.build ?? 'unknown build', timesMs: { build: opt('--build-ms') != null ? Number(opt('--build-ms')) : null, run: Number(opt('--run-ms') ?? sc.ms), upload: Date.now() - t0 },
  shots: files.filter((f) => f.shot).map((f) => ({ title: f.title, url: url(f.name) })), video: hasVideo ? url('phone-shot.mp4') : null,
};
const body = commentBody(info);
fs.writeFileSync(path.join(out, 'comment.md'), body);
console.log(`[phone-shot] ${info.result}: ${files.length} files → ${NO_UP ? '(not uploaded)' : `${ORIGIN}/${prefix}/`}; comment → ${path.join(out, 'comment.md')}`);
if (!NO_COMMENT && pr) {
  const repo = JSON.parse(run('gh', ['repo', 'view', '--json', 'nameWithOwner'])).nameWithOwner;
  const list = JSON.parse(run('gh', ['api', '--paginate', `repos/${repo}/issues/${pr}/comments`, '--jq', '[.[] | {id, body}]']).replace(/\]\s*\[/g, ','));
  const mine = list.find((c) => c.body.includes(MARKER));
  if (mine) { run('gh', ['api', '-X', 'PATCH', `repos/${repo}/issues/comments/${mine.id}`, '-F', `body=@${path.join(out, 'comment.md')}`]); console.log(`[phone-shot] comment ${mine.id} edited`); }
  else { run('gh', ['pr', 'comment', pr, '--body-file', path.join(out, 'comment.md')]); console.log('[phone-shot] comment posted'); }
}
process.exit(failed ? 1 : 0);
