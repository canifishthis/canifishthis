/**
 * (T1708) A WATER'S PAGE WHOSE DATA DID NOT COME: what happened in plain words with "Try again", and it asks again by itself when the
 * device comes back online. The error as it was thrown (a file's web address) goes to the error log, which a problem report lists; it
 * is never the page. Words and whether asking again can help: core `loadFailure`.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { NET_WORDS, loadFailure } from "@app/core";
import { ERROR_LOG, useNet } from "@app/ui";
import { ErrorState } from "./ErrorState";
import type { Palette } from "./theme";

export function LoadFailed({ error, what, palette, onRetry, retryTestID = "water-retry" }: {
  error: Error; what: string; palette: Palette; onRetry?: () => void; retryTestID?: string;
}) {
  const { mode } = useNet();
  const { message, retry } = loadFailure(error, what);
  const again = retry ? onRetry : undefined;
  useEffect(() => { ERROR_LOG.record(`${what}:`, error); }, [error, what]);
  const wasOffline = useRef(mode.offline);
  useEffect(() => {
    const back = wasOffline.current && !mode.offline;
    wasOffline.current = mode.offline;
    if (back) again?.();
  }, [mode.offline]);   // eslint-disable-line react-hooks/exhaustive-deps -- only the line coming back
  return <ErrorState palette={palette} size="body" message={message} onRetry={again} retryLabel={NET_WORDS.part.retry} retryTestID={retryTestID} />;
}

/** A view that can be asked again: `again` mounts it anew, so its reads run again (the loader forgets a failed fetch, T254). */
export function Again({ children }: { children: (again: () => void) => ReactNode }) {
  const [n, setN] = useState(0);
  return <Fragment key={n}>{children(() => setN((x) => x + 1))}</Fragment>;
}
