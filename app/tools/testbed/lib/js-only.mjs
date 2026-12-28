// (T1493 D2) IS A CHANGE JS-ONLY? A change is JS-only when every path it touches either cannot reach the phone's bundle
// (outside app/, app/tools, workers, tests) or is JS the bundler reads (the app's src/ and the workspace packages' src/): then the
// native build of an earlier commit is reused and only the Hermes bundle is replaced (js-repack.mjs). Anything else under app/
// (package.json, the lockfile, app.json/app.config.js, plugins/, modules/, assets/, metro/babel config, the Mapbox token file,
// a package's own package.json) may change the native project or the bundler's inputs: a full Gradle build. Pure.
const TEST = /(^|\/)(__tests__\/|[^/]+\.(test|spec)\.[cm]?[jt]sx?$)/;
const BUNDLED = [/^app\/apps\/mobile\/(src\/.+|index\.js|spot-parts\.js|gl-worker\.js|oldBrowser\.js)$/, /^app\/packages\/[^/]+\/src\/.+$/];
const IRRELEVANT = [/^(?!app\/)/, /^app\/tools\//, /^app\/workers\//, /^app\/dist\//, /^app\/apps\/mobile\/(README\.md)$/];

/** 'ignore' | 'js' | 'native' for one repo path */
export function kind(p) {
  if (p === 'package.json' || p === 'pnpm-lock.yaml') return 'native';   // the build's own inputs (BUILD_PATHS in build-stamp.mjs)
  if (TEST.test(p)) return 'ignore';
  if (BUNDLED.some((r) => r.test(p))) return /\.(md|txt)$/.test(p) ? 'ignore' : 'js';
  if (IRRELEVANT.some((r) => r.test(p))) return 'ignore';
  return 'native';
}

/** { jsOnly, native: [paths that force a full build], js: [bundle paths] } for a list of changed paths */
export function classify(paths) {
  const native = [], js = [];
  for (const p of paths) { const k = kind(p); if (k === 'native') native.push(p); else if (k === 'js') js.push(p); }
  return { jsOnly: native.length === 0, native, js };
}
