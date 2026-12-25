/**
 * (T1926, owner 2026-12-25: "We want it to store until back in service") A PROBLEM REPORT WRITTEN WITH NO SIGNAL IS KEPT, ON A FULL DEVICE TOO.
 * While the device has room, a small file of nothing is laid down beside the reports. When a report cannot be written, that file is let go
 * and the report takes its place; then a cache that can be fetched again. Only when all of that fails does the write throw, and the
 * form says to keep the app open. The room is laid down again once no report waits.
 */
import { reportFailure } from "@app/core";

/** room for several of the longest reports (4,000 letters and 20 error lines each) */
export const ROOM_CHARS = 48 * 1024;

export interface TextStore { read(): string | null; write(text: string): void }
/** a file that may be let go: `drop` takes it off the device without writing anything */
export interface SpareStore extends TextStore { drop(): void }

export function withRoom(store: TextStore, room: SpareStore, caches: readonly { drop(): void }[] = []): TextStore {
  const lay = () => {
    try { if (room.read()?.length !== ROOM_CHARS) room.write("0".repeat(ROOM_CHARS)); }
    // the device is full already: what was written of it goes, and it is laid down at the next chance
    catch { try { room.drop(); } catch (e) { reportFailure(e); } }
  };
  lay();
  return {
    read: () => store.read(),
    write(text) {
      try { store.write(text); } catch (first) {
        const freed = [room, ...caches].some((x) => {
          try { x.drop(); store.write(text); return true; } catch { return false; }
        });
        if (!freed) throw first;
        reportFailure(new Error(`no room for a problem report: something else was let go for it (${String(first)})`));
      }
      if (text === "[]") lay();
    },
  };
}
