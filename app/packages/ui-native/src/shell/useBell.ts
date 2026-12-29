/**
 * WHAT THE BELL HOLDS (T1795, moved out of Shell.tsx as it was): the Province's in-season changes and DFO's notices, the data update waiting,
 * the satellite downloads, and what a press on one of its rows opens. `Shell.tsx` draws its sheet (`InSeasonNotice`).
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { releaseNoticeVM } from "@app/core";
import { openLineReads } from "@app/data/regs/place";
import { askOfNotice, loadRegsStore, noticeParts, useDfoCheckedAt, useDfoNotice, useInSeason, useInSeasonInbox, type OpenAsk, type useMenu, type useSync } from "@app/ui";
import { useCorridorDownloads } from "../corridors/useCorridorDownloads";
import type { ShellProps } from "./props";
import type { useShellNav } from "./useShellNav";

type Nav = ReturnType<typeof useShellNav>;

export function useBell({ loader, syncState, inSeason: source, inbox: inboxStore, seen, salmonFeed, appVersion, onApplyUpdate, searching, go, nav, menu, waterOpen, onDemand }: {
  loader: NonNullable<ShellProps["loader"]> | null;
  syncState: Pick<ReturnType<typeof useSync>, "updates" | "allowMetered" | "inSeasonEpoch">;
  inSeason: ShellProps["inSeason"]; inbox: ShellProps["inSeasonInbox"]; seen: ShellProps["inSeasonSeen"]; salmonFeed: ShellProps["salmonFeed"];
  appVersion: string | null; onApplyUpdate: ShellProps["onApplyUpdate"];
  searching: boolean; go: Nav["go"]; nav: Pick<Nav, "toTab">; menu: Pick<ReturnType<typeof useMenu>, "show">;
  waterOpen: boolean;
  /** the web: a file comes over the line when something needs it (a phone has them all) */
  onDemand: boolean;
}) {
  /** (T231) the bell opened by hand: its sync section and the in-season rows together */
  const [open, setOpen] = useState(false);
  /*
   * (T263) THE BELL'S "DATA UPDATE" ROW: the release's state (waiting for Wi-Fi, downloading, ready).
   * "Download now" turns on large updates over mobile data (the sheet asked first); "Apply now" restarts the app onto it.
   */
  const releaseVM = releaseNoticeVM(syncState.updates?.release ?? null, Platform.select({ ios: true, default: false }));
  const onReleaseAction = (kind: "download" | "apply") => {
    if (kind === "download") syncState.allowMetered?.(true);
    else onApplyUpdate?.();
  };
  /*
   * (T230) THE PROVINCIAL IN-SEASON CHANGES: read once here and handed to every Regulations page (`InSeasonContext`:
   * the banners). Informational: nothing here changes an answer.
   * (T700) THE INBOX: this device's history of them (`useInSeasonInbox`) — the bell's in-season section and its unread
   * count; it opens by itself once for a notice not on the map yet (T230's notice, folded in). A row opens its water's
   * Regulations page at the notice, or its text in the inbox. (T694) the pages read its New / Updated marks.
   */
  // (T693) a notice matched to a water this release does not hold goes to the bell, reported (the store is the page's, shared)
  const holdsWater = useMemo(() => (loader ? async (item: string) => (await (await loadRegsStore(loader)).itemOrd(item)) !== null : null), [loader]);
  // (T2125, look-first-visit) that asks the core file, the shared water file and the database engine (2.8 MB): on the web once a page or the
  // bell is opened, the two places that show the answer, never on the first screen
  const [placed, setPlaced] = useState(!onDemand);
  const inSeason = useInSeason(source ?? null, syncState.inSeasonEpoch, loader?.manifest?.data_release ?? null, placed ? holdsWater : null);
  /** (T1794) the one reader (`useOpenAsk`), which the Shell makes after this and puts here */
  const openNow = useRef<(a: OpenAsk) => void>(() => {});
  // (T1698) ...at the part the notice covers: the water's first part said "open" and did not show the notice
  const inboxOpensWater = useCallback((item: string, id: string) => {
    setOpen(false);
    openNow.current(askOfNotice(item, async () => (loader
      ? noticeParts(await loadRegsStore(loader), openLineReads(loader), inSeason.matched.find((c) => c.id === id), item) : null)));
  }, [loader, inSeason.matched]);
  // (T867) the release in use and the app's version, for the inbox's data / app update rows; a row opens the More tab
  // (its Data block) or What's new. (T1030) `changed`: how many waters the release says it changed, and `changedFrom`
  // the release it counted against — absent: null, and the row says nothing of it (rule 32; core says it only when this
  // device held that release)
  const manifest = loader?.manifest ?? null;
  const track = useMemo(() => ({
    release: manifest ? { id: manifest.data_release, day: manifest.published ?? null,
                          changed: manifest.changed_waters ?? null, changedFrom: manifest.changed_waters_from ?? null } : null,
    app: appVersion,
  }), [manifest, appVersion]);
  const inboxOpensUpdate = useCallback((kind: "data" | "app") => {
    setOpen(false);
    if (searching) go({ type: "search", open: false });
    if (kind === "app") menu.show("changelog");
    else nav.toTab("more");
  }, [searching, go, nav, menu]);
  const downloads = useCorridorDownloads();   // (T1549) the satellite downloads, in the bell
  const inbox = useInSeasonInbox(inSeason, inboxStore ?? null, seen ?? null, inboxOpensWater, track, inboxOpensUpdate);
  if (!placed && (open || waterOpen)) setPlaced(true);
  const onShown = useCallback(() => setPlaced(true), []);   // a bell that opened by itself, which the Shell knows (`usePopups`)
  // (T521) the DFO feed's rules on a water no curated binding knows: the bell's DFO section, counted with the rest
  const dfoNotice = useDfoNotice(salmonFeed);
  const dfoCheckedAt = useDfoCheckedAt(salmonFeed, loader);   // (T526) when DFO was last CHECKED: the Data line's age
  return { open, setOpen, onShown, releaseVM, onReleaseAction, inSeason, openNow, downloads, inbox, dfoNotice, dfoCheckedAt };
}
