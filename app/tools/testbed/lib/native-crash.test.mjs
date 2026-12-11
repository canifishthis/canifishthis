import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeCrashes } from './native-crash.mjs';

test('a clean log has none', () => {
  assert.deepEqual(nativeCrashes('I ActivityManager: Start proc ca.canifishthis.app\nD x: ok'), []);
});
test('a SIGSEGV of the app is named', () => {
  const log = 'F libc    : Fatal signal 11 (SIGSEGV), code 1 (SEGV_MAPERR), fault addr 0x0 in tid 5 (RenderThread), pid 4 (ca.canifishthis.app)';
  assert.equal(nativeCrashes(log).length, 1);
  assert.match(nativeCrashes(log)[0], /SIGSEGV/);
});
test('another process\'s crash is not ours', () => {
  assert.deepEqual(nativeCrashes('F libc    : Fatal signal 6 (SIGABRT), code -1 in tid 5 (x), pid 4 (com.other.app)'), []);
});
test('an ANR of the app', () => {
  assert.equal(nativeCrashes('E ActivityManager: ANR in ca.canifishthis.app (ca.canifishthis.app/.MainActivity)').length, 1);
});
test('a Java fatal exception of the app, not of another', () => {
  const ours = 'E AndroidRuntime: FATAL EXCEPTION: main\nE AndroidRuntime: Process: ca.canifishthis.app, PID: 9\nE AndroidRuntime: java.lang.Boom';
  const other = 'E AndroidRuntime: FATAL EXCEPTION: main\nE AndroidRuntime: Process: com.other, PID: 9';
  assert.equal(nativeCrashes(ours).length, 1);
  assert.equal(nativeCrashes(other).length, 0);
});
test('the list is capped', () => {
  const l = 'ANR in ca.canifishthis.app x\n'.repeat(20);
  assert.equal(nativeCrashes(l, undefined, 3).length, 3);
});
