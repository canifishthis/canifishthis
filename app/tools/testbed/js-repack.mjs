#!/usr/bin/env node
// (T1493 D2) THE JS-ONLY PATH: a PR that changes only the app's JS needs a new Hermes bundle, not a 10 minute Gradle build.
// Takes a BASE test-bed APK (a full session.sh build of an earlier commit, stamped), checks that everything changed since is
// JS (lib/js-only.mjs), bundles the app as the Gradle task does (`expo export:embed`, then hermesc), swaps
// assets/index.android.bundle in a copy of the APK, zipaligns and signs it with the key the base was signed with (checked), and
// stamps the copy (the base's Mapbox library id, THIS commit). Exit 0 built; 3 not JS-only (the caller builds in full); 1 error.
//
//   node app/tools/testbed/js-repack.mjs <base.apk> <out.apk> [--verify-same]
//
// --verify-same: the base is the build of THIS commit; the new bundle must be byte-identical to the base's (the equivalence
// proof for Gradle's bundle). The same EXPO_PUBLIC_* values session.sh sets for its staging build are set here.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classify } from './lib/js-only.mjs';
import { readStamp, stampPath, stampLine } from './lib/build-stamp.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const MOBILE = path.join(ROOT, 'app/apps/mobile');
const [base, out, ...rest] = process.argv.slice(2);
if (!base || !out) { console.error('usage: js-repack.mjs <base.apk> <out.apk> [--verify-same]'); process.exit(2); }
const VERIFY = rest.includes('--verify-same');
const log = (m) => console.log(`[js-repack ${new Date().toTimeString().slice(0, 8)}] ${m}`);
const run = (cmd, args, o = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 << 20, ...o });
const git = (...a) => run('git', ['-C', ROOT, ...a]).trim();

const baseStamp = readStamp(base);
if (!baseStamp) { log('the base APK has no stamp: not JS-only'); process.exit(3); }
let changed;
try {
  changed = [...git('diff', '--name-only', `${baseStamp.commit}..HEAD`).split('\n'), ...git('status', '--porcelain').split('\n').map((l) => l.slice(3))].filter(Boolean);
  if (baseStamp.dirty) changed.push(...baseStamp.dirty_files);
} catch { log(`the base commit ${baseStamp.commit.slice(0, 9)} is not in this repository: not JS-only`); process.exit(3); }
const c = classify(changed);
if (!c.jsOnly && !VERIFY) { log(`not JS-only (${c.native.length} native path(s): ${c.native.slice(0, 3).join(', ')}): full build`); process.exit(3); }
log(`JS-only against ${baseStamp.commit.slice(0, 9)}: ${c.js.length} bundle path(s) changed`);

const t0 = Date.now();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'js-repack-'));
try {
  const sha = git('rev-parse', 'HEAD');
  // the environment session.sh builds with (staging, test channel, env switch, pan probe, map lab, test reports tag)
  const env = { ...process.env, NODE_ENV: 'production', EXPO_PUBLIC_CONTACT: 'support@canifishthis.ca', EXPO_PUBLIC_APP_ENV: 'staging', EXPO_PUBLIC_ENV_SWITCH: '1', EXPO_PUBLIC_UPDATE_CHANNEL: 'test',
                EXPO_PUBLIC_PAN_PROBE: process.env.TESTBED_PROBE ?? '1', EXPO_PUBLIC_MAP_LAB: '1', EXPO_PUBLIC_TEST_REPORTS: '1', EXPO_PUBLIC_GIT_SHA: sha };
  // the file names are Gradle's own: the bundle ends with `//# sourceMappingURL=<map's name>` and a debugId, so a byte-identical result needs them
  const js = path.join(tmp, 'index.android.bundle'), hbc = path.join(tmp, 'index.android.bundle.hbc');
  const expo = path.join(ROOT, 'app/node_modules/.bin/expo');
  log('bundling (expo export:embed)');
  run(expo, ['export:embed', '--platform', 'android', '--dev', 'false', '--minify', 'false', '--entry-file', 'index.js', '--bundle-output', js, '--assets-dest', path.join(tmp, 'res'), '--sourcemap-output', path.join(tmp, 'index.android.bundle.packager.map'), '--reset-cache'], { cwd: MOBILE, env });
  const hermesc = path.join(ROOT, 'app/node_modules/hermes-compiler/hermesc/osx-bin/hermesc');
  log('compiling to Hermes bytecode');
  run(hermesc, ['-w', '-emit-binary', '-max-diagnostic-width=80', '-out', hbc, js, '-O', '-output-source-map'], { env });
  const sum = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16);
  if (VERIFY) {
    const old = path.join(tmp, 'base.bundle');
    fs.writeFileSync(old, execFileSync('unzip', ['-p', base, 'assets/index.android.bundle'], { maxBuffer: 256 << 20 }));
    const same = sum(old) === sum(hbc);
    log(`bundle equivalence: Gradle's ${sum(old)} vs this ${sum(hbc)}: ${same ? 'MATCH' : 'DIFFER'}`);
    process.exit(same ? 0 : 1);
  }
  const work = path.join(tmp, 'work.apk');
  fs.copyFileSync(base, work);
  // swap the bundle; the signature goes (re-signed below); every other entry is copied as it is
  const stage = path.join(tmp, 'stage'); fs.mkdirSync(path.join(stage, 'assets'), { recursive: true });
  fs.copyFileSync(hbc, path.join(stage, 'assets/index.android.bundle'));
  try { run('zip', ['-q', '-d', work, 'META-INF/*', 'assets/index.android.bundle']); } catch (e) { if (!/Nothing to do|not matched/.test(String(e.stdout) + e.stderr)) throw e; }
  run('zip', ['-q', '-X', work, 'assets/index.android.bundle'], { cwd: stage });
  const bt = process.env.ANDROID_BUILD_TOOLS ?? path.join(process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk'), 'build-tools',
    fs.readdirSync(path.join(process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk'), 'build-tools')).sort().pop());
  const aligned = path.join(tmp, 'aligned.apk');
  run(path.join(bt, 'zipalign'), ['-p', '-f', '4', work, aligned]);
  // the key: the shared debug key every test-bed APK is signed with (Expo's template key, prebuilt by session.sh) or the main checkout's copy
  const keys = [path.join(MOBILE, 'android/app/debug.keystore'), path.join(git('worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, ''), 'app/apps/mobile/android/app/debug.keystore'),
                path.join(os.homedir(), '.android/debug.keystore')].filter((k) => fs.existsSync(k));
  // the digest only: the line's prefix names the signature scheme (V2 / V3.0), which differs between Gradle's and ours
  const certOf = (apk) => /certificate SHA-256 digest: ([0-9a-f]{64})/.exec(run(path.join(bt, 'apksigner'), ['verify', '--print-certs', apk]))?.[1] ?? '';
  const want = certOf(base);
  let signed = false;
  for (const ks of keys) {
    const o = path.join(tmp, 'signed.apk');
    try { run(path.join(bt, 'apksigner'), ['sign', '--ks', ks, '--ks-pass', 'pass:android', '--key-pass', 'pass:android', '--ks-key-alias', 'androiddebugkey', '--out', o, aligned]); } catch { continue; }
    if (certOf(o) === want) { fs.copyFileSync(o, out); signed = true; break; }
  }
  if (!signed) { log(`no debug key matches the base APK's signature (${keys.length} tried): cannot install over it; full build`); process.exit(3); }
  const stamp = { ...baseStamp, commit: sha, dirty: Boolean(git('status', '--porcelain', '--', 'app', 'package.json', 'pnpm-lock.yaml')), dirty_files: git('status', '--porcelain', '--', 'app', 'package.json', 'pnpm-lock.yaml').split('\n').filter(Boolean).map((l) => l.slice(3)).slice(0, 40),
                  built_at: new Date().toISOString(), js_repack_of: baseStamp.commit };
  fs.writeFileSync(stampPath(out), JSON.stringify(stamp, null, 1));
  log(`built in ${Math.round((Date.now() - t0) / 1000)} s: ${out}`);
  log(stampLine(stamp));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
