/**
 * (T1695) THE COLOURS CHOSEN IN SETTINGS, kept on the device: an app started again opens in them. Nothing chosen: the
 * device's own light or dark, as before. A link's `theme=` is that session's only and is never written here
 * (`applyAppLink`, the web's start link). A store that cannot be read, or holds a word that is no theme, is a failure shown.
 */
import { reportFailure } from "@app/core";
import { THEMES, type ThemeName, type ThemePick } from "@app/ui-native";

export interface ThemeStore { read(): string | null; write(text: string): void }

/** the kept choice, or null. Called at the first render: the app's failure sink is installed by then, not at module scope. */
export function readTheme(store: ThemeStore): ThemeName | null {
  try {
    const t = (store.read() ?? "").trim();
    if (Object.hasOwn(THEMES, t)) return t as ThemeName;
    if (t !== "") reportFailure(new Error(`the kept colours are no theme of this app: ${t.slice(0, 20)}`));
  } catch (e) { reportFailure(e); }
  return null;
}

/** (T2144) "auto", the phone's own light or dark, is no choice: an empty store */
export function keepTheme(store: ThemeStore, theme: ThemePick): void {
  try { store.write(theme === "auto" ? "" : theme); } catch (e) { reportFailure(e); }
}
