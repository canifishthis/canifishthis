/**
 * THE FIRST DOWNLOAD'S QUESTIONS (T1795, moved out of App.tsx as they were): may the release be downloaded now, on this line, and what the
 * reader answered. The boot asks through `gate`; `loadingScreen.tsx` draws the question that is open.
 */
import { useCallback, useMemo, useState, type RefObject } from "react";
import { duringExternalFlow, mobileDataDecision } from "@app/core";
import type { UpdateService } from "@app/data";
import type { MobileDataGate } from "@app/data/release";
import type { FirstStart } from "@app/ui";
import { connectivity } from "@app/ui-native";
import { backgroundDownloads } from "./bgDownload";

type Answer = "now" | "wifi";

/**
 * (T1603) A NEW INSTALL is asked on its own page (`firstAsk`), on Wi-Fi too; on mobile data its answer is the setting below.
 * (T298) A LARGE DOWNLOAD ON MOBILE DATA after that (the phone left Wi-Fi, or a set this app cannot read): the reader's setting (the update service keeps it: Always / Ask / Wi-Fi
 * only) decides; on Ask the boot screen asks once — "Download now" / "Wait for Wi-Fi" — and the answer is SAVED as
 * the setting (owner 2026-10-29), said in one line with where to change it. Held for Wi-Fi, the screen offers
 * "Download now" (this time only); the system's downloader starts by itself on Wi-Fi, the app open or not.
 */
export function useFirstDownload({ phone, firstStart, updates }: {
  /** false on the web, which asks nothing */
  phone: boolean; firstStart: Pick<FirstStart, "answered" | "answer">;
  /** the update service, which keeps the mobile-data setting; null until it is made */
  updates: RefObject<Pick<UpdateService, "snapshot" | "setMobileData"> | null>;
}) {
  const [mobileAsk, setMobileAsk] = useState<{ bytes: number; answer: (a: Answer) => void } | null>(null);
  // (T1603) a new install: the download asked for with its size, on Wi-Fi too, and what the app sends said first
  const [firstAsk, setFirstAsk] = useState<{ bytes: number; metered: boolean; answer: (a: Answer) => void } | null>(null);
  const [mobileSaved, setMobileSaved] = useState(false);
  const [wifiWait, setWifiWait] = useState<(() => void) | null>(null);
  // (T298) Android 13+: the system's download notification needs the app's leave to notify — asked once, with why
  const [askingNotify, setAskingNotify] = useState(false);
  const beforeBackground = useCallback(async () => {
    const bg = backgroundDownloads;
    if (!bg?.notificationsAllowed || !bg.askNotifications || await bg.notificationsAllowed()) return;
    setAskingNotify(true);
    try { await duringExternalFlow(() => bg.askNotifications!()); } finally { setAskingNotify(false); }
  }, []);
  const mobileGate = useMemo((): MobileDataGate | null => !phone ? null : {
    decide: async (bytes) => {
      const u = updates.current;
      let metered = (await connectivity.meteredNow?.()) ?? false;
      if (!firstStart.answered()) {
        const a = await new Promise<Answer>((answer) => setFirstAsk({ bytes, metered, answer }));
        setFirstAsk(null);
        firstStart.answer();
        if (metered) {   // the page said so: its answer is the mobile-data one too
          u?.setMobileData(a === "now" ? "always" : "wifi");
          setMobileSaved(true);
          return a === "now" ? "go" : "wifi";
        }
        metered = (await connectivity.meteredNow?.()) ?? false;   // asked on Wi-Fi: has the phone left it since?
      }
      const d = mobileDataDecision(u?.snapshot().mobileData ?? "ask", metered, bytes);
      if (d !== "ask") return d === "go" ? "go" : "wifi";
      const a = await new Promise<Answer>((answer) => setMobileAsk({ bytes, answer }));
      setMobileAsk(null);
      u?.setMobileData(a === "now" ? "always" : "wifi");
      setMobileSaved(true);
      return a === "now" ? "go" : "wifi";
    },
    untilAllowed: async () => {
      if (!((await connectivity.meteredNow?.()) ?? false)) return "wifi";
      return new Promise<"wifi" | "now">((resolve) => {
        let off: (() => void) | undefined;
        const end = (r: "wifi" | "now") => { off?.(); setWifiWait(null); resolve(r); };
        off = connectivity.watchMetered?.((m) => { if (!m) end("wifi"); });
        setWifiWait(() => () => end("now"));
      });
    },
  }, []);
  return { gate: mobileGate, beforeBackground, firstAsk, mobileAsk, mobileSaved, wifiWait, askingNotify,
           /** a question is on the loading screen: a failed try never hides it (T760) */
           asking: !!firstAsk || !!mobileAsk || askingNotify };
}
export type FirstDownloadState = ReturnType<typeof useFirstDownload>;
