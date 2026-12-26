/**
 * (T251, T476) THE UPDATES LOG'S LEVERS (development and staging builds; T1795, moved out of App.tsx as they were): the Developer card (a long
 * press on More → About → the version row) draws them.
 */
import { Share } from "react-native";
import { now as clockNow, UPDATE_LOG_WORDS, versionLine } from "@app/core";
import type { UpdateLog, UpdateService } from "@app/data";
import { platformLine, type UpdatesLogControls } from "@app/ui-native";
import { APP_ENV, APP_VERSION, pickChannel, storedChannel, TEST_REPORTS, UPDATE_CHANNEL } from "./config";

export function updatesLogControls({ web, log, updates, release, devOffline, apply }: {
  web: boolean; log: UpdateLog; updates: UpdateService; release: () => string | null; devOffline: { on: boolean }; apply: () => void;
}): UpdatesLogControls {
  return {
    log, updates,
    header: () => ({ version: versionLine(APP_VERSION), platform: platformLine(),
                     env: APP_ENV.env, origin: APP_ENV.origin, channel: UPDATE_CHANNEL, release: release() }),
    channel: APP_ENV.switchable ? { current: UPDATE_CHANNEL, stored: storedChannel(), pick: pickChannel } : null,
    offline: { get: () => devOffline.on,
               set: (on) => { devOffline.on = on; log.append({ at: clockNow(), source: "app", kind: "action",
                                                      note: UPDATE_LOG_WORDS.notes.offline(on) }); } },
    forceRedownload: async () => { updates.forget(); await updates.check({ manual: true }); },
    clearCache: async () => {
      updates.forget();
      // the web's release files (Cache Storage); a phone's installed set is the data in use and is never dropped here
      const caches = (globalThis as { caches?: CacheStorage }).caches;
      const dropped = caches ? await caches.delete("release-v1").catch(() => false) : false;
      log.append({ at: clockNow(), source: "app", kind: "action",
                   note: UPDATE_LOG_WORDS.notes.cache(web, dropped) });
      await updates.check({ manual: true });
    },
    apply,
    copy: async (text) => {
      try {
        const clip = (globalThis as { navigator?: { clipboard?: { writeText(t: string): Promise<void> } } }).navigator?.clipboard;
        if (web && clip) { await clip.writeText(text); return true; }
        await Share.share({ message: text });
        return true;
      } catch { return false; }
    },
    // (T242) the crash test bed's levers, in a tool's build only (never a store build): each goes the way a real one would,
    // a throw outside React (the global handler: fatal, kept, the app ends) and a rejection nobody handles (Hermes' tracker)
    crashTest: TEST_REPORTS ? {
      js: () => { setTimeout(() => { throw new Error("T242 test bed: JS error"); }, 0); },
      promise: () => { void Promise.reject(new Error("T242 test bed: unhandled rejection")); },
    } : null,
  };
}
