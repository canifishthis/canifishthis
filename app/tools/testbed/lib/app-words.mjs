// (T1434, AGENTS 33) THE APP'S WORDS, READ FROM CORE, never retyped here: the test bed matches the sentence the app says now.
// `packages/core/src/net.ts` NET_WORDS.banner.offline ("Offline. Showing data saved on this device."); a reworded banner
// moves the test bed with it, and a source that stops saying it fails here, loudly, not by a scenario that matches nothing.
import { readFileSync } from 'node:fs';

const NET = readFileSync(new URL('../../../packages/core/src/net.ts', import.meta.url), 'utf8');

/** The string value of `key: "…"` inside the `banner: { … }` block of NET_WORDS. */
export function bannerWord(key, src = NET) {
  const block = /\bbanner:\s*\{([^}]*)\}/.exec(src)?.[1];
  const v = block && new RegExp(`\\b${key}:\\s*"([^"]+)"`).exec(block)?.[1];
  if (!v) throw new Error(`app-words: no banner.${key} in core's net.ts (NET_WORDS moved?)`);
  return v;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The offline banner's whole sentence, whole-string. */
export const OFFLINE_BANNER_TEXT = bannerWord('offline');
export const OFFLINE_BANNER = new RegExp(`^${escape(OFFLINE_BANNER_TEXT)}$`);

const SAVE = readFileSync(new URL('../../../packages/core/src/corridorSave.ts', import.meta.url), 'utf8');

/** (T1505) The save window's size line, "This save: 219.0 MB": the start of core's `CORRIDOR_FIT_WORDS.thisSave`, read from it. */
const thisSave = /\bthisSave:\s*\(size: string\) => `([^`$]*)\$\{size\}`/.exec(SAVE)?.[1];
if (!thisSave) throw new Error("app-words: no CORRIDOR_FIT_WORDS.thisSave in core's corridorSave.ts (moved?)");
export const SAVE_SIZE_LINE = new RegExp(`^${escape(thisSave)}`);
