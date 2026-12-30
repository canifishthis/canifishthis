/**
 * WHAT IS ON SCREEN BEFORE THE APP (T1795, moved out of App.tsx as it was): the first download's page on a new install, else the loading
 * screen with its step, its questions (`useFirstDownload.ts`) and its bars.
 */
import { useCallback, type ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DOWNLOAD_NOTE_WORDS, downloadFraction, INSTALL_WORDS, installLine, MOBILE_DATA_WORDS, netBanner, progressWords, setupFraction, setupLine, stillLine } from "@app/core";
import type { Net } from "@app/data";
import { Button, CAPPED_SCALE, COHO_WIDTH, cohoHeight, FirstDownload, LoaderLine, loaderLineText, LoadingState, SayingLine, StageBar, THEMES, TYPE, type ThemeName } from "@app/ui-native";
import { useDownloadStill, useNet, useNetActivity, type BootState } from "@app/ui";
import { backgroundDownloads } from "./bgDownload";
import { DownloadProto, PROTO } from "./downloadProto";
import { releaseSplash } from "./splash";
import type { FirstDownloadState } from "./useFirstDownload";

/** (T254) Under the start spinner on a slow or missing line: said, and how far the map's first file has come. */
function BootNetLine({ net, colour }: { net: Net; colour: string }) {
  const { mode } = useNet();
  const now = useNetActivity(net);
  const said = netBanner(mode);
  if (!said && !now.downloads.length) return null;
  const loaded = now.downloads.reduce((a, d) => a + d.loaded, 0);
  const total = now.downloads.every((d) => d.total !== null) ? now.downloads.reduce((a, d) => a + (d.total ?? 0), 0) : null;
  return (
    <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-slow" style={{ color: colour, fontSize: 12, textAlign: "center", paddingHorizontal: 24 }}>
      {[said, progressWords(loaded, total)].filter(Boolean).join(" · ")}
    </Text>
  );
}

/** (T1928) After this long with nothing coming in, the website's start says that the connection is slow and gives the button. */
export const WEB_SLOW_MS = 25_000;

/**
 * (T1928, Dawson 2026-12-25 "yes": "After 20 to 30 seconds: words that the connection is slow, and the button “Try again”.") THE WEBSITE'S
 * START ON A SLOW LINE. Counted from the last byte that came (`useNetActivity`), so a slow download that moves is never offered a button that
 * would start it over. `retry` loads the page again: the page's own files are kept by the browser. Offline: no button (a page cannot load
 * then); the line above says it, and the start goes on by itself when the device is back online.
 */
function BootSlow({ palette, net, retry }: { palette: (typeof THEMES)[ThemeName]; net: Net; retry: () => void }) {
  const { mode } = useNet();
  const loaded = useNetActivity(net).downloads.reduce((a, d) => a + d.loaded, 0);
  if (!useDownloadStill(loaded, WEB_SLOW_MS) || mode.offline) return null;
  return (
    <View testID="boot-stopped" accessibilityLiveRegion="polite" style={{ alignItems: "center", gap: 10, paddingHorizontal: 24 }}>
      <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>{INSTALL_WORDS.slow}</Text>
      <Button palette={palette} label={INSTALL_WORDS.retry} testID="boot-stopped-retry" grow={false} onPress={retry} />
    </View>
  );
}

/**
 * (T760) Under the first install's bar: said once the byte count has not moved for a minute (`useDownloadStill`), gone
 * when it moves. `bytes` null: not downloading (no line). (T738) The count is the bytes had as they are (`Progress.had`),
 * not the bar's held-up figure: a file queued again from zero is moving while the bar holds.
 */
function BootStillLine({ bytes, colour }: { bytes: number | null; colour: string }) {
  const { mode } = useNet();
  if (!useDownloadStill(bytes)) return null;
  return (
    <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-still" style={{ color: colour, fontSize: 13, textAlign: "center", paddingHorizontal: 24 }}>
      {stillLine(mode.offline)}
    </Text>
  );
}

/** The loader's height (its width is `COHO_WIDTH`): what the words hang below. */
const BOOT_LOADER_H = cohoHeight(COHO_WIDTH);
/** (T1603) the coho over the first download's page: smaller, so the page fits a small phone */
const FIRST_ASK_FISH = 120;
/**
 * (T244) THE LOADING SCREEN: the loader at the centre of the WINDOW, its pun beneath, then the step and the progress.
 * (T814, owner 2026-11-17) the loader is the owner's linocut coho (`LoadingState coho`, `COHO_WIDTH` wide), no longer the
 * circling fish; (T843) the native splash picture (`pnpm splash`) is the coho's first frame at this size, so the hand-off
 * is the same picture. The loader is drawn at once (`immediate`: no 300 ms hold) at the
 * centre of the window, not of the safe area (the native splash is centred in the window), so the insets' difference is
 * taken back out. Everything else hangs below it, so what arrives late (the step, a download bar) never moves it. The
 * native splash is let go once the loader is laid out.
 */
function BootScreen({ palette, line, words, saying = false, children }: {
  palette: (typeof THEMES)[ThemeName]; line: string; words: string; saying?: boolean; children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const onLayout = useCallback(() => {
    // two frames: the loader's sheet is drawn on the first one after layout
    requestAnimationFrame(() => requestAnimationFrame(releaseSplash));
  }, []);
  return (
    <View testID="boot-screen" style={{ flex: 1, transform: [{ translateY: (insets.bottom - insets.top) / 2 }] }}>
      <View style={{ position: "absolute", top: PROTO?.look === "b" || PROTO?.look === "c" ? "26%" : "50%", marginTop: -BOOT_LOADER_H / 2, left: 0, right: 0, alignItems: "center" }}
            onLayout={onLayout}>
        <LoadingState palette={palette} size={COHO_WIDTH} label={words} immediate coho />
      </View>
      <View style={{ position: "absolute", top: PROTO?.look === "b" || PROTO?.look === "c" ? "26%" : "50%", marginTop: BOOT_LOADER_H / 2 + 8, left: 0, right: 0, alignItems: "center", gap: 10 }}>
        {/* (T852) the line under the coho: the red rule, then the line small and muted */}
        <LoaderLine palette={palette}>
          {saying
            ? <SayingLine style={{ ...loaderLineText(palette), paddingHorizontal: 24 }} />
            : <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-line" style={{ ...loaderLineText(palette), paddingHorizontal: 24 }}>{line}</Text>}
        </LoaderLine>
        {/* (T852) the step beneath, a step quieter than the line above it (as in the owner's pick B) */}
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-words" style={{ ...TYPE.small, color: palette.sub, textAlign: "center", paddingHorizontal: 24 }}>{words}</Text>
        {children}
      </View>
    </View>
  );
}

type Loading = Extract<BootState, { state: "loading" }>;

export function LoadingScreen({ palette, net, line, words, stage, progress, download, retry }: {
  palette: (typeof THEMES)[ThemeName]; net: Net;
  /** the pun under the coho, and the step beneath it */
  line: string; words: string;
  stage: Loading["stage"]; progress: Loading["progress"] | null; download: FirstDownloadState;
  /** (T1928) the website: load the page again (null: a phone, whose first download has its own words) */
  retry: (() => void) | null;
}) {
  const { firstAsk, mobileAsk, askingNotify, wifiWait, mobileSaved } = download;
  // (T272) a first install's second stage: everything is down, and it is being set up on the device
  const setup = progress?.setup ?? null;
  if (firstAsk) return (
    <FirstDownload palette={palette} bytes={firstAsk.bytes} metered={firstAsk.metered} onAnswer={firstAsk.answer}
                   fish={<LoadingState palette={palette} size={FIRST_ASK_FISH} label="" immediate coho />} />
  );
  return (
    // THE LOADING SCREEN, and on a phone's first run the download screen: which step, and how much is down
    <BootScreen palette={palette} line={line} words={words}
                // (T298) the fish sayings take turns while the first install downloads or waits
                saying={(stage === "install" || stage === "wifi") && !setup}>
      {/* (T298) on mobile data, asked once before the first download; the answer is kept as the setting */}
      {mobileAsk && (
        <View testID="boot-mobile-ask" style={{ alignItems: "center", gap: 10, paddingHorizontal: 24 }}>
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.ink, fontSize: 15, textAlign: "center" }}>{MOBILE_DATA_WORDS.prompt(mobileAsk.bytes)}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button palette={palette} label={MOBILE_DATA_WORDS.now} testID="boot-mobile-now" grow={false}
                    onPress={() => mobileAsk.answer("now")} />
            <Button palette={palette} label={MOBILE_DATA_WORDS.wait} kind="ghost" testID="boot-mobile-wait" grow={false}
                    onPress={() => mobileAsk.answer("wifi")} />
          </View>
        </View>
      )}
      {askingNotify && (
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-notify-why" style={{ color: palette.sub, fontSize: 13, textAlign: "center", paddingHorizontal: 24 }}>
          {DOWNLOAD_NOTE_WORDS.why}</Text>
      )}
      {stage === "wifi" && (
        <View testID="boot-wifi-wait" style={{ alignItems: "center", gap: 10, paddingHorizontal: 24 }}>
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13, textAlign: "center" }}>{
            Platform.select({ ios: MOBILE_DATA_WORDS.waitingIos, default: MOBILE_DATA_WORDS.waiting })}</Text>
          {wifiWait && <Button palette={palette} label={MOBILE_DATA_WORDS.now} kind="ghost" grow={false}
                               testID="boot-wifi-now" onPress={wifiWait} />}
        </View>
      )}
      {mobileSaved && !setup && (
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-mobile-saved" style={{ color: palette.faint, fontSize: 12, textAlign: "center" }}>{MOBILE_DATA_WORDS.saved}</Text>
      )}
      {/* (T254) on a slow or missing line: said, and how far the map's first file has come */}
      {stage !== "install" && !setup && <BootNetLine net={net} colour={palette.faint} />}
      {retry && <BootSlow palette={palette} net={net} retry={retry} />}
      {/* (T272) the first bar: the download; it stays (full) under the second stage's bar */}
      {(stage === "install" || setup) && progress && progress.of > 0 && (
        <>
          <StageBar palette={palette} value={downloadFraction(progress)} testID="boot-download-bar" />
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13 }}>{installLine(progress)}</Text>
          {/* (T298) with the system's downloader the download carries on with the app closed: said; (T722) iOS
              says what its background session does not survive (a swipe away in the app switcher) */}
          {!setup && <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-close-ok" style={{ color: palette.faint, fontSize: 12, textAlign: "center", paddingHorizontal: 24 }}>
            {backgroundDownloads ? Platform.select({ ios: MOBILE_DATA_WORDS.closeOkIos, default: MOBILE_DATA_WORDS.closeOk })
              : INSTALL_WORDS.wifi}</Text>}
        </>
      )}
      {/* (T760) the download not moving for a minute: said (a start that never reported counts from 0 bytes) */}
      {PROTO && <DownloadProto palette={palette} look={PROTO.look} state={PROTO.state} />}
      <BootStillLine bytes={stage === "install" && !setup ? progress?.had ?? progress?.bytes ?? 0 : null} colour={palette.sub} />
      {setup && (
        <>
          <StageBar palette={palette} value={setupFraction(setup)} testID="boot-setup-bar" />
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13 }}>{setupLine(setup)}</Text>
        </>
      )}
    </BootScreen>
  );
}
