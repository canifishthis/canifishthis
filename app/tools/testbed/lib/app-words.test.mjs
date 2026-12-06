import test from 'node:test';
import assert from 'node:assert/strict';
import { bannerWord, OFFLINE_BANNER, OFFLINE_BANNER_TEXT } from './app-words.mjs';

test('the offline banner is core\'s whole current sentence', () => {
  assert.equal(OFFLINE_BANNER_TEXT, 'Offline. Showing data saved on this device.');
  assert.ok(OFFLINE_BANNER.test('Offline. Showing data saved on this device.'));
  assert.ok(!OFFLINE_BANNER.test('Offline — showing what’s saved on this device'));
  assert.ok(!OFFLINE_BANNER.test('Offline. Showing data saved on this device. More'));
});
test('a missing word fails loudly', () => {
  assert.throws(() => bannerWord('offline', 'banner: { slow: "x" }'), /no banner\.offline/);
});
