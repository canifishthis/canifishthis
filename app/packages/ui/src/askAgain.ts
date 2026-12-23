/**
 * (T1682) A FAILED READ, ASKED AGAIN: when the reader presses Try again, and by itself when the device comes back online. A read made
 * once when a tab opened stayed failed after a few seconds with no signal, until the page was reloaded.
 *
 * `n` goes in the read's key; the hook that reads tells `watch` whether it has failed, so nothing that has its answer is asked twice.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNet } from "./net";

export interface AskAgain { readonly n: number; readonly again: () => void; readonly watch: (failed: boolean) => void }

export function useAskAgain(): AskAgain {
  const { mode } = useNet();
  const [n, setN] = useState(0);
  const failed = useRef(false), wasOffline = useRef(mode.offline);
  const again = useCallback(() => setN((x) => x + 1), []);
  const watch = useCallback((f: boolean) => { failed.current = f; }, []);
  useEffect(() => {
    const back = wasOffline.current && !mode.offline;
    wasOffline.current = mode.offline;
    if (back && failed.current) again();
  }, [mode.offline, again]);
  return useMemo(() => ({ n, again, watch }), [n, again, watch]);
}
