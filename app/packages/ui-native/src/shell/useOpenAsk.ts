/**
 * WHAT IS ASKED FOR FROM OUTSIDE A SCREEN, opened (T1794): the Shell's hands for `@app/ui` `openAsk.ts`, the one reader of a tapped link, a
 * tapped notification, the place a restart left, a notice pressed in the bell and a gauge's dot.
 */
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { openAsked, staysPut, type AskDeps, type NumberedAsk, type OpenAsk } from "@app/ui";
import type { SharedSpot } from "@app/core";

/** (T234) The last ask opened, outside React: a remount (an applied update, a recreated activity) does not open the same tap again. */
const opened = { n: 0 };

export function useOpenAsk(ask: NumberedAsk | null, leaveGate: MutableRefObject<((go: () => void) => boolean) | null>,
                           deps: Omit<AskDeps, "askSpot" | "showAppUpdate"> & { showAppUpdate: () => void }) {
  /** (T1572) the shared spot asked about; `n`: each link opened is a fresh question */
  const [linkedSpot, setLinkedSpot] = useState<{ spot: SharedSpot | null; n: number } | null>(null);
  /** (T234) the number of the last ask for the App update: the version is asked now */
  const [updateAsk, setUpdateAsk] = useState(0);
  const spots = useRef(0);
  /** the latest render's, for an ask held behind a spot's question */
  const read = useRef<(a: OpenAsk, n?: number) => void>(() => {});
  read.current = (a, n = 0) => openAsked(a, {
    ...deps, askSpot: (spot) => setLinkedSpot({ spot, n: ++spots.current }),
    showAppUpdate: () => { setUpdateAsk(n); deps.showAppUpdate(); },
  });
  /** (T1709, T1731) a spot's unsaved edit, or a new spot half filled in, is asked about before what was tapped opens over it */
  const open = useCallback((a: OpenAsk, n?: number) => {
    if (!staysPut(a) && leaveGate.current?.(() => read.current(a, n))) return;
    read.current(a, n);
  }, [leaveGate]);
  useEffect(() => {
    if (!ask || ask.n <= opened.n) return;
    opened.n = ask.n;
    open(ask, ask.n);
  }, [ask?.n]);   // eslint-disable-line react-hooks/exhaustive-deps -- once per ask
  return { open, linkedSpot, closeSpot: () => setLinkedSpot(null), updateAsk };
}
