/** (T1549) A phone's download rows for the bell. See `./useCorridorDownloads.d.ts`. */
import { DOWNLOAD_INBOX_WORDS, downloadRows, type DownloadsVM } from "@app/core/corridor-download";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CORRIDORS } from "./native/store";

export function useCorridorDownloads(): DownloadsVM | null {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  /** corridors seen going this run; one of them that is kept or failed now has ended: its row stays for the run */
  const going = useRef(new Set<string>());
  const [ended, setEnded] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const done: string[] = [];
    for (const c of snap.corridors) {
      if (c.state === "downloading" || c.state === "waiting-wifi") going.current.add(c.id);
      else if (going.current.has(c.id) && !ended.has(c.id)) done.push(c.id);
    }
    if (done.length) setEnded(new Set([...ended, ...done]));
  }, [snap, ended]);
  return useMemo(() => {
    const rows = downloadRows(snap.corridors, ended);
    return rows.length ? { section: DOWNLOAD_INBOX_WORDS.section, rows } : null;
  }, [snap, ended]);
}
