/**
 * (T254) WAITING ON A POOR LINE, IN WORDS: under the Regulations page's spinner, what it is waiting for ("Loading the
 * regulations… 1.2 of 3.4 MB", "Offline — this will load when you're back online", "Connection dropped — trying again");
 * and where a part of a page is not there yet, a line in its place that says whether it is still coming or cannot come
 * ("Salmon rules: still loading (slow connection)", "…: not available offline") — never a silent gap. Words: core's.
 */
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { LoadingState } from "../LoadingState";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { NET_WORDS, partLine, waitingLine } from "@app/core";
import { pendingOf, PRIORITY } from "@app/data";
import { useNet, useNetActivity } from "@app/ui";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { MIN_HIT } from "./hit";

/** On a good line the spinner alone says enough for this long; a slow or missing line is said at once. */
export const SAY_AFTER_MS = 2500;

function useSayAfter(now: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLate(true), SAY_AFTER_MS); return () => clearTimeout(t); }, []);
  return now || late;
}

/** Under a Regulations spinner: how far the files the page is built from have come. Nothing while nothing is coming. */
export function RegsWaiting({ palette, align = "center" }: { palette: Palette; align?: "center" | "left" }) {
  const { net, mode } = useNet();
  const act = useNetActivity(net);
  const say = useSayAfter(mode.low || mode.offline);
  const answer = (k: string) => act.downloads.some((d) => d.key === k && d.priority === PRIORITY.answer);
  const p = pendingOf(act, answer);
  const attempt = Math.max(1, ...act.downloads.filter((d) => answer(d.key)).map((d) => d.attempt));
  if (!say || (!p.files && !mode.offline)) return null;
  return (
    <Text testID="regs-slow" accessibilityLiveRegion="polite"
          style={{ ...TYPE.small, color: palette.sub, textAlign: align, marginTop: SPACE.s3,
                   paddingHorizontal: align === "center" ? SPACE.s4 : 0 }}>
      {waitingLine({ loaded: p.loaded, total: p.total, offline: mode.offline, attempt })}
    </Text>
  );
}

/**
 * (T1708, bug r2-net-4) Under a wait on the Facts or Conditions page with no connection: what it waits for was never saved on this device,
 * and comes by itself once the device is online. Nothing while there is a line (the spinner says enough).
 */
export function OfflineWait({ palette }: { palette: Palette }) {
  const { mode } = useNet();
  if (!mode.offline) return null;
  return (
    <Text testID="offline-wait" accessibilityLiveRegion="polite" style={{ ...TYPE.body, color: palette.sub, textAlign: "center", padding: SPACE.s4 }}>
      {NET_WORDS.waiting.offline}
    </Text>
  );
}

/** (T2211) how long a fish turns alone */
export const STILL_AFTER_MS = 5_000;
/**
 * (T2211) UNDER A TURNING FISH THAT HAS TURNED FOR 5 SECONDS: that it is still loading, and "Try again" where a request of the gauge feed hangs (`stuck`): it
 * turned for a minute and a half without a word. With no connection `OfflineWait` says why, and this nothing.
 */
export function StillLoading({ palette, feed, line = false }: { palette: Palette; /** in one line, as tall as its button: where a card must not grow and shrink */ line?: boolean; feed?: { stuck?: () => (() => void) | null } | null }) {
  const { mode } = useNet(), [asked, setAsked] = useState(0), [late, setLate] = useState(false);
  useEffect(() => { setLate(false); const t = setTimeout(() => setLate(true), STILL_AFTER_MS); return () => clearTimeout(t); }, [asked]);
  const again = late ? feed?.stuck?.() ?? null : null, look = late && !again, [, lookAgain] = useState(0);
  // one request can hang after another has come, so while none does it is asked each second
  useEffect(() => { if (!look) return; const t = setInterval(() => lookAgain((n) => n + 1), 1_000); return () => clearInterval(t); }, [look]);
  if (!late || mode.offline) return null;
  return (
    <View testID="still-loading" style={{ alignItems: "center", gap: SPACE.s2, ...(line ? { flexDirection: "row", justifyContent: "space-between", minHeight: MIN_HIT } : { marginTop: SPACE.s3 }) }}>
      <Text accessibilityLiveRegion="polite" style={{ ...TYPE.body, color: palette.sub, textAlign: "center", flexShrink: 1 }}>{NET_WORDS.waiting.still}</Text>
      {again && <Button palette={palette} kind="small" icon="sync" label={NET_WORDS.part.retry} testID="still-loading-again" onPress={() => { again(); setAsked((n) => n + 1); }} />}
    </View>
  );
}

/**
 * A part of the page that is not there: still loading (said once the line is known slow, or after SAY_AFTER_MS), or
 * failed — "not available offline" when the device is offline, else "couldn't load" with Try again.
 */
export function PartPending({ palette, what, state, onRetry, testID }: {
  palette: Palette; what: string; state: "loading" | "failed"; onRetry?: () => void; testID?: string;
}) {
  const { mode } = useNet();
  const say = useSayAfter(mode.low || mode.offline || state === "failed");
  const line = partLine(what, state, mode.offline);
  if (!say || !line) return null;
  // (T368) a part that FAILED (not offline) is the one failure face: what went wrong, and Try again
  if (state === "failed" && !mode.offline)
    return (
      <View testID={testID} style={{ gap: SPACE.s1, marginVertical: SPACE.s2 }}>
        <ErrorState palette={palette} message={line} onRetry={onRetry} retryLabel={NET_WORDS.part.retry} />
      </View>
    );
  return (
    <View testID={testID} accessible accessibilityLabel={line}
          style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: SPACE.s2, marginVertical: SPACE.s2,
                   paddingVertical: SPACE.s2, paddingHorizontal: SPACE.s3, borderLeftWidth: 3, borderLeftColor: palette.line,
                   backgroundColor: palette.tint }}>
      {state === "loading" && <LoadingState palette={palette} size={22} label={line} />}
      <Text style={{ ...TYPE.small, color: palette.sub, flex: 1, minWidth: 160 }}>{line}</Text>
    </View>
  );
}
