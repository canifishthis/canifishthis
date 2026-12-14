#!/usr/bin/env node
// (T1549) THE RELEASE'S MERGED MANIFEST HAS NO FOREGROUND SERVICE. Play asks an app that declares a FOREGROUND_SERVICE*
// permission or a service with a foregroundServiceType to explain it (it refused versionCode 55 for that). The app keeps a
// satellite download going with a user-initiated job instead, and plugins/with-no-foreground-services.js removes what a
// library brings; this reads what the build really merged, so a library that adds one later stops the build.
//   node app/tools/merged-manifest-check.mjs <android project dir>      (exit 0 ok, 1 found one, 2 no manifest to read)
import fs from 'node:fs';
import path from 'node:path';

/** the offending lines of one manifest's text (comments are not read) */
export function foregroundLines(xml) {
  const bare = xml.replace(/<!--[\s\S]*?-->/g, '');
  return bare.split('\n').map((l) => l.trim()).filter((l) => /FOREGROUND_SERVICE|foregroundServiceType/.test(l));
}

/** every AndroidManifest.xml under app/build/intermediates/merged_manifests/release (the AAB and the APK are both made from it) */
export function mergedManifests(androidDir) {
  const root = path.join(androidDir, 'app/build/intermediates/merged_manifests/release');
  const out = [];
  const walk = (d) => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name === 'AndroidManifest.xml') out.push(p);
  } };
  walk(root);
  return out;
}

if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  const files = mergedManifests(process.argv[2] ?? 'android');
  if (files.length === 0) { console.error('merged-manifest-check: no merged release manifest under', process.argv[2]); process.exit(2); }
  let bad = 0;
  for (const f of files) for (const l of foregroundLines(fs.readFileSync(f, 'utf8'))) { console.error(`merged-manifest-check: ${f}: ${l}`); bad++; }
  if (bad) { console.error('merged-manifest-check: the release manifest has a foreground service: Play would ask for its declaration (T1549); remove it with tools:node="remove" (plugins/with-no-foreground-services.js)'); process.exit(1); }
  console.log(`merged-manifest-check: ok (${files.length} merged manifest(s): no FOREGROUND_SERVICE, no foregroundServiceType)`);
}
