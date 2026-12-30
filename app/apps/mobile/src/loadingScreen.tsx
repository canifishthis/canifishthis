/**
 * WHAT IS ON SCREEN BEFORE THE APP (T1795, moved out of App.tsx as it was): the first download's page on a new install, else the loading
 * screen with its step, its questions (`useFirstDownload.ts`) and its bars.
 */
import { useCallback, useState, type ReactNode } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DOWNLOAD_NOTE_WORDS, DOWNLOAD_WORDS, downloadFraction, downloadLine, downloadNow, downloadRows, INSTALL_WORDS, installLine, MOBILE_DATA_WORDS, startNetLine, progressWords, reportFailure, setupFraction, setupLine } from "@app/core";
import type { Net } from "@app/data";
import type { DownloadControls } from "@app/data/release";
import { Button, CAPPED_SCALE, COHO_WIDTH, cohoHeight, Disclosure, FirstDownload, Icon, LoaderLine, loaderLineText, LoadingState, SayingLine, SPACE, StageBar, THEMES, TYPE, type ThemeName } from "@app/ui-native";
import { STILL_KNOWN_MS, STILL_MS, useDownloadStill, useNet, useNetActivity, type BootState } from "@app/ui";
import { backgroundDownloads } from "./bgDownload";
import { releaseSplash } from "./splash";
import type { FirstDownloadState } from "./useFirstDownload";

/** (T254) Under the start spinner on a slow or missing line: said, and how far the map's first file has come. */
function BootNetLine({ net, colour, saved, web }: { net: Net; colour: string; saved: boolean; web: boolean }) {
  const { mode } = useNet();
  const now = useNetActivity(net);
  const loaded = now.downloads.reduce((a, d) => a + d.loaded, 0);
  const still = useDownloadStill(loaded, WEB_SLOW_MS);                       // then `BootSlow`, under this line, says it with a button
  const said = startNetLine(mode, { saved, web, slowSaid: web && still });
  if (!said && !now.downloads.length) return null;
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
function BootScreen({ palette, line, words, children }: {
  palette: (typeof THEMES)[ThemeName]; line: string; words: string; children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const onLayout = useCallback(() => {
    // two frames: the loader's sheet is drawn on the first one after layout
    requestAnimationFrame(() => requestAnimationFrame(releaseSplash));
  }, []);
  return (
    <View testID="boot-screen" style={{ flex: 1, transform: [{ translateY: (insets.bottom - insets.top) / 2 }] }}>
      <View style={{ position: "absolute", top: "50%", marginTop: -BOOT_LOADER_H / 2, left: 0, right: 0, alignItems: "center" }}
            onLayout={onLayout}>
        <LoadingState palette={palette} size={COHO_WIDTH} label={words} immediate coho />
      </View>
      <View style={{ position: "absolute", top: "50%", marginTop: BOOT_LOADER_H / 2 + 8, left: 0, right: 0, alignItems: "center", gap: 10 }}>
        {/* (T852) the line under the coho: the red rule, then the line small and muted */}
        <LoaderLine palette={palette}>
          <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-line" style={{ ...loaderLineText(palette), paddingHorizontal: 24 }}>{line}</Text>
        </LoaderLine>
        {/* (T852) the step beneath, a step quieter than the line above it (as in the owner's pick B) */}
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-words" style={{ ...TYPE.small, color: palette.sub, textAlign: "center", paddingHorizontal: 24 }}>{words}</Text>
        {children}
      </View>
    </View>
  );
}

type Loading = Extract<BootState, { state: "loading" }>;

/** (T1109) the part's mark in the list, by how it stands */
const PART_ICON = { done: "check", run: "download", held: "pause" } as const;

/** (T1109) The frame of the first download, also while it waits for Wi-Fi: the coho, a saying and the step, all at one height, then what is under them. */
function DownloadFrame({ palette, words, children }: { palette: (typeof THEMES)[ThemeName]; words: string; children: ReactNode }) {
  return (
    <View testID="boot-screen" style={{ flex: 1 }}>
      {/* the space over the coho is the page's own, so it scrolls away. Never a sized view beside a ScrollView: React Native's
          ScrollView has a `flexGrow` of 1 that wins over a `flex` given to it, and half of the screen stood empty */}
      <ScrollView contentContainerStyle={{ paddingTop: "28%", alignSelf: "center", width: "100%", maxWidth: 480, alignItems: "center", gap: 10, paddingHorizontal: 24, paddingBottom: 24 }}>
        <LoadingState palette={palette} size={COHO_WIDTH} label={words} immediate coho />
        <LoaderLine palette={palette}><SayingLine style={loaderLineText(palette)} /></LoaderLine>
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-words" style={{ ...TYPE.small, color: palette.sub, textAlign: "center" }}>{words}</Text>
        {children}
      </ScrollView>
    </View>
  );
}

/**
 * (T1109, owner 2026-12-29, his pick C) THE FIRST DOWNLOAD: the coho, how much is down and left, why nothing comes with the button that helps,
 * and the four parts in a list that opens. It scrolls (a small phone, large text), so the coho stands higher than on the plain loading screen.
 * Still for `STILL_KNOWN_MS` when the system says why, for `STILL_MS` when it does not (`downloadNow`, core). (T738) What is watched is the
 * bytes had as they are, so a file coming again counts as moving.
 */
function DownloadScreen({ palette, words, progress, saved, controls }: {
  palette: (typeof THEMES)[ThemeName]; words: string; progress: Loading["progress"] | null; saved: boolean; controls: DownloadControls | null;
}) {
  const setup = progress?.setup ?? null;
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(0);
  const { mode } = useNet();
  const watched = setup ? null : progress?.had ?? progress?.bytes ?? 0;
  const still = useDownloadStill(watched, STILL_KNOWN_MS, asked), stillLong = useDownloadStill(watched, STILL_MS, asked);
  const parts = progress?.parts ?? [];
  const now = downloadNow(parts, { offline: mode.offline, still, stillLong });
  const line = now.kind === "wifi" ? Platform.select({ ios: MOBILE_DATA_WORDS.waitingIos, default: MOBILE_DATA_WORDS.waiting }) : now.line;
  const act = (what: () => Promise<void>) => () => { setAsked((n) => n + 1); what().catch(reportFailure); };
  const small = { ...TYPE.small, color: palette.sub, textAlign: "center" } as const;
  return (
    <DownloadFrame palette={palette} words={words}>
        {progress && progress.of > 0 && (
          <>
            <StageBar palette={palette} value={downloadFraction(progress)} testID="boot-download-bar" />
            <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-download-line" style={small}>{setup ? installLine(progress) : downloadLine(progress)}</Text>
          </>
        )}
        {setup && (
          <>
            <StageBar palette={palette} value={setupFraction(setup)} testID="boot-setup-bar" />
            <Text maxFontSizeMultiplier={CAPPED_SCALE} style={small}>{setupLine(setup)}</Text>
          </>
        )}
        {/* (T298) with the system's downloader the download carries on with the app closed: said; (T722) iOS
            says what its background session does not survive (a swipe away in the app switcher) */}
        {!setup && !line && <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-close-ok" style={small}>
          {backgroundDownloads ? Platform.select({ ios: MOBILE_DATA_WORDS.closeOkIos, default: MOBILE_DATA_WORDS.closeOk })
            : INSTALL_WORDS.wifi}</Text>}
        {!setup && line && (
          <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-why" accessibilityLiveRegion="polite"
                style={{ ...TYPE.bodyStrong, color: palette.ink, textAlign: "center" }}>{line}</Text>
        )}
        {!setup && controls && now.kind === "stopped" && (
          <Button palette={palette} label={DOWNLOAD_WORDS.tryNow} testID="boot-try-now" grow={false} onPress={act(() => controls.tryNow(!mode.offline))} />
        )}
        {!setup && controls && now.kind === "wifi" && (
          <Button palette={palette} label={MOBILE_DATA_WORDS.now} kind="ghost" testID="boot-use-mobile" grow={false} onPress={act(controls.useMobileData)} />
        )}
        {saved && !setup && <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-mobile-saved" style={small}>{MOBILE_DATA_WORDS.saved}</Text>}
        {parts.length > 0 && (
          <View style={{ alignSelf: "stretch" }}>
            <Disclosure palette={palette} title={DOWNLOAD_WORDS.details} look="strong" open={open} onToggle={() => setOpen(!open)} testID="boot-parts">
              <View style={{ gap: SPACE.s2 }}>
                {downloadRows(parts, setup ? "run" : now.kind).map((r) => (
                  <View key={r.kind} testID={`boot-part-${r.kind}`} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
                    <View aria-hidden><Icon name={PART_ICON[r.state]} size={20} colour={r.state === "done" ? palette.accent : palette.sub} /></View>
                    <View style={{ flex: 1 }}>
                      <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.name}</Text>
                      <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ ...TYPE.small, color: palette.sub }}>{r.line}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </Disclosure>
          </View>
        )}
    </DownloadFrame>
  );
}

export function LoadingScreen({ palette, net, line, words, stage, progress, download, controls = null, retry }: {
  palette: (typeof THEMES)[ThemeName]; net: Net;
  /** the pun under the coho, and the step beneath it */
  line: string; words: string;
  stage: Loading["stage"]; progress: Loading["progress"] | null; download: FirstDownloadState;
  /** (T1109) what the reader can do about the download while it runs */
  controls?: DownloadControls | null;
  /** (T1928) the website: load the page again (null: a phone, whose first download has its own words) */
  retry: (() => void) | null;
}) {
  const { firstAsk, mobileAsk, askingNotify, wifiWait, mobileSaved } = download;
  // (T272) a first install's second stage: everything is down, and it is being set up on the device
  const setup = progress?.setup ?? null;
  /** a question of the start is open */
  const asking = !!mobileAsk || askingNotify;
  if (firstAsk) return (
    <FirstDownload palette={palette} bytes={firstAsk.bytes} metered={firstAsk.metered} onAnswer={firstAsk.answer}
                   fish={<LoadingState palette={palette} size={FIRST_ASK_FISH} label="" immediate coho />} />
  );
  // never over a question the start waits on: a set that will not open is downloaded again after `setup` has been said
  if (!asking && (stage === "install" || (setup && stage !== "wifi"))) return <DownloadScreen palette={palette} words={words} progress={progress} saved={mobileSaved} controls={controls} />;
  const under = (
    <>
      {stage === "wifi" && (
        <View testID="boot-wifi-wait" style={{ alignItems: "center", gap: 10, paddingHorizontal: 24 }}>
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13, textAlign: "center" }}>{
            Platform.select({ ios: MOBILE_DATA_WORDS.waitingIos, default: MOBILE_DATA_WORDS.waiting })}</Text>
          {wifiWait && <Button palette={palette} label={MOBILE_DATA_WORDS.now} kind="ghost" grow={false}
                               testID="boot-wifi-now" onPress={wifiWait} />}
        </View>
      )}
      {mobileSaved && (
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-mobile-saved" style={{ color: palette.faint, fontSize: 12, textAlign: "center" }}>{MOBILE_DATA_WORDS.saved}</Text>
      )}
      {/* (T254) on a slow or missing line: said, and how far the map's first file has come */}
      <BootNetLine net={net} colour={palette.faint} saved={!retry && !asking && (stage === "paint" || stage === "apply")} web={!!retry} />
    </>
  );
  // (T298) the fish sayings take turns while the first install waits for Wi-Fi; (T1109) on the download's page, so nothing moves when it starts
  if (stage === "wifi" && !asking) return <DownloadFrame palette={palette} words={words}>{under}</DownloadFrame>;
  return (
    // THE LOADING SCREEN: which step, and on a phone's first run its questions
    <BootScreen palette={palette} line={line} words={words}>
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
      {under}
      {retry && <BootSlow palette={palette} net={net} retry={retry} />}
    </BootScreen>
  );
}
