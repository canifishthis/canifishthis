/**
 * (T1603, owner 2026-12-22) THE FIRST START'S ANSWER, headless: a new install sends no install id (the map's count) and no error
 * report until the reader has answered the first download's page (core `FIRST_DOWNLOAD_WORDS`). An install from before the page (it
 * already had an install id) is never asked. A file that cannot be read means "not answered" for this run: nothing is sent on a
 * guess, as the crash switch (T1282); the failure is held and said by `reportLoadFailure` once the failure sink exists.
 */
import { firstStartState, reportFailure } from "@app/core";

interface TextStore { read(): string | null; write(text: string): void }

export interface FirstStart {
  /** the reader has answered (or never needs to) */
  answered(): boolean;
  answer(): void;
  subscribe(on: () => void): () => void;
  reportLoadFailure(): void;
}

/** `ids`: the install id's file, read BEFORE this start makes one. `store` null: a surface that never asks (the web). */
export function createFirstStart(store: TextStore | null, ids: Pick<TextStore, "read">): FirstStart {
  let yes = store === null;
  let loadFailure: unknown = null;
  if (store) {
    try {
      const kept = store.read();
      const state = firstStartState(kept, (ids.read() ?? "").trim() !== "");
      yes = state === "yes";
      if (kept?.trim() !== state) { try { store.write(state); } catch (e) { loadFailure = e; } }
    } catch (e) { loadFailure = e; yes = false; }
  }
  const subs = new Set<() => void>();
  return {
    answered: () => yes,
    answer() {
      if (yes) return;
      yes = true;
      try { store?.write("yes"); } catch (e) { reportFailure(e); }   // this run goes on; the next start asks again
      for (const s of [...subs]) s();
    },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
    reportLoadFailure() { const e = loadFailure; loadFailure = null; if (e !== null) reportFailure(e); },
  };
}
