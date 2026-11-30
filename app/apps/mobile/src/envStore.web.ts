/** (T232) The development environment switch on the web: one browser-storage key; a reload applies it. */
const KEY = "canifishthis.appEnv.v1";

export const envStore = {
  read: (): string | null => { try { return globalThis.localStorage?.getItem(KEY) ?? null; } catch { return null; } },
  write: (env: string): void => { globalThis.localStorage?.setItem(KEY, env); },
};

/** (T251) The update channel (live / test), one key of its own; a reload applies it. */
const CHANNEL_KEY = "canifishthis.updateChannel.v1";
export const channelStore = {
  read: (): string | null => { try { return globalThis.localStorage?.getItem(CHANNEL_KEY) ?? null; } catch { return null; } },
  write: (c: string): void => { globalThis.localStorage?.setItem(CHANNEL_KEY, c); },
};

/** (T1330) The page loaded again: a reload always happens, so nothing is watched (`stuck` is never told). */
export function restart(o: { stuck: (e: Error) => void; asked?: () => void }): boolean {
  if (typeof window === "undefined") return false;
  o.asked?.();
  window.location.reload();
  return true;
}
