/**
 * (T1603, owner 2026-12-22) THE FIRST START'S ANSWER, headless: a new install sends no install id (the map's count) and no error
 * report until the reader has answered the first download's page (core `FIRST_DOWNLOAD_WORDS`). An install from before the page (it
 * already had an install id) is never asked. A file that cannot be read means "not answered" for this run: nothing is sent on a
 * guess, as the crash switch (T1282). The failure is held and handed to `reportFailure` once its sink exists; no report of it leaves
 * the phone in that run, because error reports wait for the answer too.
 */
import { firstStartState, reportFailure } from "@app/core";

/** The answer's file. `read` and `hadInstall` THROW when the phone cannot say; null / false mean the file is not there. */
export interface FirstStartStore {
  read(): string | null;
  write(text: string): void;
  /** the phone holds an install id: asked BEFORE this start makes one */
  hadInstall(): boolean;
}

export interface FirstStart {
  /** the reader has answered (or never needs to) */
  answered(): boolean;
  answer(): void;
  /**
   * A release is open on this phone. "pending" with one is an answer whose write failed, or an install from before install ids:
   * answered, or it would stay silent for good (the page is asked only before a first download). Not after a failed read.
   */
  opened(): void;
  subscribe(on: () => void): () => void;
  reportLoadFailure(): void;
}

/** `store` null: a surface that never asks (the web). */
export function createFirstStart(store: FirstStartStore | null): FirstStart {
  let yes = store === null;
  let unread = false;
  let loadFailure: unknown = null;
  if (store) {
    try {
      const kept = store.read();
      const state = firstStartState(kept, store.hadInstall());
      yes = state === "yes";
      if (kept?.trim() !== state) { try { store.write(state); } catch (e) { loadFailure = e; } }
    } catch (e) { loadFailure = e; unread = true; yes = false; }
  }
  const subs = new Set<() => void>();
  const answer = () => {
    if (yes) return;
    yes = true;
    try { store?.write("yes"); } catch (e) { reportFailure(e); }   // this run goes on; the next one's `opened` writes it
    for (const s of [...subs]) s();
  };
  return {
    answered: () => yes,
    answer,
    opened() { if (!unread) answer(); },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
    reportLoadFailure() { const e = loadFailure; loadFailure = null; if (e !== null) reportFailure(e); },
  };
}
