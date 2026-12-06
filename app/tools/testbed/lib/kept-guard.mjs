// (T1433 step 2 review) THE SCENARIOS THAT NEED A FRESH INSTALL, refused up front on a kept Mapbox device. Each makes a
// clean app (`device.cleanApp`: uninstall + install), which is a NEW Mapbox monthly user; on the kept device
// (n1_pixel_mapbox, the test bed's default since T1433) `newUser` throws mid-run without TESTBED_MAPBOX_NEW_USER. So the
// runner says so before anything runs, with the way out: another device, where fresh installs are fine (owner
// 2026-12-05: "testing while spending users is okay"; T1386 warns on usage).

/** Scenario id → when it makes a clean app (`tools/testbed-kept-guard.test.ts` holds this list to the scenarios' code). */
export const NEEDS_FRESH = {
  install: () => true,
  'bg-install': () => true,
  'old-app-gate': () => true,
  'trout-table': () => true,
  memory: (env) => env.MEMORY_CLEAR !== '0',
};

/** The refusal for these scenarios on this run's device, or null. `env`: TESTBED_KEPT_DEVICE (session.sh), the reason. */
export function keptRefusal(ids, env = process.env) {
  const kept = env.TESTBED_KEPT_DEVICE ?? '';
  if (!kept || env.TESTBED_MAPBOX_NEW_USER) return null;
  const fresh = ids.filter((id) => NEEDS_FRESH[id]?.(env));
  if (!fresh.length) return null;
  return `${fresh.join(', ')} ${fresh.length > 1 ? 'need' : 'needs'} a fresh install (uninstall + install), which the kept ` +
    `device ${kept} never takes. Run ${fresh.length > 1 ? 'them' : 'it'} on another emulator, e.g. TESTBED_AVD=n1_pixel ` +
    `(each fresh install there is a new Mapbox monthly user, logged)` + (fresh.includes('memory') ? ', or memory with MEMORY_CLEAR=0' : '') + '.';
}
