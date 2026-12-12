import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, kind } from './js-only.mjs';

test('app source and package source are JS', () => {
  assert.equal(kind('app/apps/mobile/src/App.tsx'), 'js');
  assert.equal(kind('app/packages/ui-native/src/water/WaterScreen.tsx'), 'js');
});
test('docs, tickets, tools, workers, tests do not reach the bundle', () => {
  for (const p of ['tickets/T1.md', 'docs/x.md', 'app/tools/testbed/run.mjs', 'app/workers/feeds/src/a.ts', 'app/apps/mobile/src/a.test.tsx', 'pipeline/x.py'])
    assert.equal(kind(p), 'ignore', p);
});
test('anything native or build-affecting forces a full build', () => {
  for (const p of ['app/package.json', 'package.json', 'pnpm-lock.yaml', 'app/pnpm-lock.yaml', 'app/apps/mobile/app.json', 'app/apps/mobile/plugins/with-r8.js', 'app/apps/mobile/assets/icon.png',
    'app/apps/mobile/package.json', 'app/packages/core/package.json', 'app/apps/mobile/metro.config.js', 'app/apps/mobile/mapbox-token.js', 'app/apps/mobile/modules/x/a.kt'])
    assert.equal(kind(p), 'native', p);
});
test('classify names the blocking paths', () => {
  const r = classify(['app/apps/mobile/src/a.tsx', 'docs/a.md', 'app/apps/mobile/app.json']);
  assert.equal(r.jsOnly, false); assert.deepEqual(r.native, ['app/apps/mobile/app.json']); assert.equal(r.js.length, 1);
  assert.equal(classify(['app/apps/mobile/src/a.tsx']).jsOnly, true);
  assert.equal(classify([]).jsOnly, true);
});
