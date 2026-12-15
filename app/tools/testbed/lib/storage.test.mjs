import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foldersTable, kbOf, parseDu, split, storageLine, tileStoreLine } from './storage.mjs';

test('du lines are rows, biggest first; a line of another shape is an error', () => {
  assert.deepEqual(parseDu('12\t/data/data/a/files\n400\t/data/data/a\n'), [
    { path: '/data/data/a', kb: 400 }, { path: '/data/data/a/files', kb: 12 }]);
  assert.throws(() => parseDu('du: /x: Permission denied'), /not "<kb> <path>"/);
});

test('a missing path is 0 kB; several paths add up', () => {
  assert.equal(kbOf('du: /sdcard/Android/data/a: No such file or directory'), 0);
  assert.equal(kbOf('10\t/data/app/x/a-1\n5\t/data/app/y/a-2'), 15);
});

test('Android\'s split: cache comes out of the data folder, external storage goes into user data', () => {
  const m = split({ appKb: 100, dataKb: 1000, cacheKb: 50, extKb: 20 });
  assert.deepEqual(m, { app_kb: 100, data_kb: 970, cache_kb: 50, ext_kb: 20, total_kb: 1120 });
  assert.equal(storageLine(m), 'app 0.1 MB · user data 1.0 MB · cache 0.1 MB · total 1.1 MB');
  assert.match(foldersTable({ folders: [{ path: '/r/files', kb: 2048 }] }, '/r'), /\| \.\/files \| 2\.1 \|/);
});

test('(T1581) Mapbox\'s tile store in one reading; under the listing floor it says so', () => {
  assert.equal(tileStoreLine({ root: '/r', folders: [{ path: '/r/files/.mapbox/tile_store', kb: 148_633 }] }), 'tile_store 152.2 MB');
  assert.equal(tileStoreLine({ root: '/r', folders: [{ path: '/r/files', kb: 9000 }] }), 'tile_store under 1.0 MB');
});
