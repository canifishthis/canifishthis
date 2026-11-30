/**
 * (T232) The development environment switch on a phone: a small file of its own (never inside the release or the spots
 * file), read synchronously at start. A failed write THROWS (T423): the page shows and reports it. (T1330) The app's own
 * restart (`restart`, below) applies it, in every build; when the restart does not happen, About still says it is used
 * from the next start.
 */
import { AppState } from "react-native";
import { reloadAppAsync } from "expo";
import { Directory, File, Paths } from "expo-file-system";
import { reportFailure, watchRestart } from "@app/core";

const dir = () => new Directory(Paths.document, "settings");
const file = () => new File(dir(), "app-env.txt");

export const envStore = {
  read: (): string | null => { try { const f = file(); return f.exists ? f.textSync().trim() || null : null; } catch { return null; } },
  write: (env: string): void => {
    if (!dir().exists) dir().create({ intermediates: true });
    file().writeSync(env);          // (T446) sync: since SDK 58 `write` is a promise, and a failure must throw here
  },
};

/** (T251) The update channel (live / test), a small file of its own beside the environment's. */
const channelFile = () => new File(dir(), "update-channel.txt");
export const channelStore = {
  read: (): string | null => { try { const f = channelFile(); return f.exists ? f.textSync().trim() || null : null; } catch { return null; } },
  write: (c: string): void => {
    if (!dir().exists) dir().create({ intermediates: true });
    channelFile().writeSync(c);
  },
};

export function restart(o: { stuck: (e: Error) => void; asked?: () => void }): boolean {
  // (T1330) never from the background: the activity a reload needs may be gone (the call rejects, or does nothing)
  if (AppState.currentState !== "active") {
    const e = new Error(`restart: asked while the app is ${AppState.currentState}, not in the foreground`);
    reportFailure(e);
    o.stuck(e);
    return false;
  }
  o.asked?.();
  watchRestart(() => reloadAppAsync("a data update or a development switch"), o.stuck);
  return true;
}
