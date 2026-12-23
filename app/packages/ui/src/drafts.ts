/**
 * (T1698) SOMETHING IS BEING WRITTEN: a spot or a visit, an edit, an alert, a problem report. Each lives in its screen's own
 * state, so a restart onto a downloaded update throws it away. The return from the background asks here first
 * (`draftOpen`, as it asks core's `inExternalFlow`) and restarts on a later return, once it is saved or closed. "Apply now"
 * always restarts: that is the reader's own press.
 */
import { useEffect } from "react";

let open = 0;

/** Is anything being written now? */
export const draftOpen = (): boolean => open > 0;

/** The screen on it holds something the reader wrote and has not saved, for as long as `writing`. */
export function useDraft(writing: boolean): void {
  useEffect(() => {
    if (!writing) return;
    open += 1;
    return () => { open -= 1; };
  }, [writing]);
}
