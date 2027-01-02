/**
 * THE MENU'S PAGES, mounted once by the Shell: the page opened from the More tab (`MoreScreen`, T48 — the hamburger's
 * drawer is gone) or from a regulations tab's report link — Glossary, Sources and credits, About, Report a problem.
 * (Owner 2026-10-22) Display and Contact are no pages: the More tab draws them inline; (T167) so is every source's date
 * and freshness. Everything a page says comes from core/menu/ over facts handed in here — the release's manifest
 * (its id, the edition's title), the tile version the map draws, the app's own config (build, contact) and the recent
 * error log. Nothing here is fetched for the menu except the glossary, read from the regs
 * store only while its page is open.
 *
 * Each open level is a back layer (G1): back closes a glossary term, then the page. (T859) At desktop width each page is a
 * card over the page (`MenuPage`): its ✕ and the scrim close the page outright, a term with it (`onClose`).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { LAB_ON } from "@app/map";
import { PHONE_DEVELOPER_WAY } from "./phoneWay";
import { platformLine } from "../platformLine";
import { getSynopsisSource } from "../regs/synopsisSource";
import { aboutVM, dayLabel, MENU_WORDS, MORE_WHERE, showsOn, SYNOPSIS_PDF, sourcesVM, spotAsked, type AboutEnvInput, type AppEnv, type AppVersion, type MenuPageKey, type ReportMap } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import type { ClarityPhotoPort } from "../clarity/ClarityAsk";
import { ERROR_LOG, routeWhere, useGlossary, useNotifications, useReportDrafts, type MenuControls, type OfflineControls, type ClaritySender, type ReportSender, type Route } from "@app/ui";
import { useReachLink, type ReachLoader } from "@app/ui/reachMap";
import type { Palette } from "../theme";
import { HelpPage } from "./HelpPage";
import { GlossaryPage } from "./GlossaryPage";
import { AboutPage, ChangelogPage, SourcesPage } from "./InfoPages";
import { MenuPage } from "./MenuPage";
import { DeveloperModal } from "../DeveloperModal";
import { ScreenBoundary } from "../ScreenBoundary";
import { surface } from "../surface";
import { OfflinePage } from "./OfflinePage";
import { NotificationsPage } from "./NotificationsPage";
import { ReportPage } from "./ReportPage";
import type { UpdatesLogControls } from "./UpdatesLogPage";

/** What the app itself knows about its build (apps/mobile config.ts). */
export interface MenuInfo {
  /** the app build, e.g. "1.2.0 (34)"; null when the build states none */
  readonly appBuild: string | null;
  /** (T234 v1.1) the installed version (semver), marked on About → What's new; absent: none marked */
  readonly appVersion?: string | null;
  /** THE ONE CONTACT VALUE: an email address or a web link; null until the owner supplies one (a placeholder shows) */
  readonly contact: string | null;
  /**
   * (T232) The data source this run reads (`apps/mobile/src/config.ts` `APP_ENV`), and in a development build how to
   * pick another (persisted; applied on the next start). Omitted / null: About says nothing about it.
   */
  readonly env?: { readonly about: Omit<AboutEnvInput, "pending">; readonly pending: AppEnv | null;
                   pick(env: AppEnv): void } | null;
  /** (T251, T476) The Updates log's controls (App.tsx): development and staging builds only; the Developer card (a long press on More → About → the version row) draws them. */
  readonly updatesLog?: UpdatesLogControls | null;
  /** (T237) the report outbox (App.tsx): "Send report" posts through it; absent, the form offers email / share only */
  readonly report?: ReportSender | null;
  /** (T2171) the clarity outbox (App.tsx): absent, a river's page does not ask how clear it is */
  readonly clarity?: ClaritySender | null;
  /** (T2171) a photo for that answer, made small (App.tsx `takeClarityPhoto`); absent on the website, which offers none */
  readonly clarityPhoto?: ClarityPhotoPort | null;
  /** (T352) the random install id made once on this device (App.tsx `installId`): listed in a report, the crash reports' too */
  readonly install?: string | null;
  /** (T1493 lane M) the build's own facts (config.ts `APP_VERSION`): About lists them on a development or staging build */
  readonly build?: AppVersion | null;
}

/** No build facts: the build states none and the owner has supplied no contact yet. */
export const NO_MENU_INFO: MenuInfo = Object.freeze({ appBuild: null, contact: null });

export function MenuHost({ menu, palette, theme = "light", onWalkthrough, loader, info = NO_MENU_INFO, tiles, route, day, mode = null,
                           map = null, offline = null, source = null, onPickWater = null }: {
  /** (T2144) Offline maps' "Pick a water on the map": the page closes and the map waits for the tap; null: none (the web) */
  onPickWater?: (() => void) | null;
  /** (T234, T527) the gauges: "Add an alert" (pick a gauge, then the editor: its reading, normal range and record) */
  source?: WaterSource | null;
  /** (T352) the map as the reader has it — layer, forecast offset, zoom and centre (the Shell's): a report lists them */
  map?: ReportMap | null;
  /** (T238) the Offline maps page's view and actions (`useOfflineMaps`); null: no release open, the page says nothing */
  offline?: OfflineControls | null;
  menu: MenuControls; palette: Palette;
  /** (T248) the map theme's name (the Help page resolves its swatches through it) */
  theme?: string;
  /** (T248) re-open the first-run walkthrough from the Help page; absent: no button */
  onWalkthrough?: () => void;
  /** (T276) replay the Runs / Conditions tutorial (Help) */
  /** the release (null: none open — a test — so no regulations and no manifest) */
  loader: ReachLoader | null;
  info?: MenuInfo;
  /** the tile version the map draws, or null (About's versions, a report's diagnostics, Sources and credits) */
  tiles: string | null;
  /** where the reader is now (the Shell's route) and the map's day (null = today) — a report is prefilled with them */
  route: Route;
  day: Date | null;
  /** (T237) the map's regulations colouring (standard / salmon / runs): a report says which the reader had on */
  mode?: string | null;
}) {
  const s = menu.state;
  const [devOpen, setDevOpen] = useState(false);   // (T1434) the Developer card, opened from About's version row
  // (T232) About's badge only (T476: the data-source switch and its pending note are the Developer card's)
  const dataEnv = info.env ? { ...info.env.about, pending: info.env.pending, failed: null } : null;
  // (T1926) a saved spot may be open over a water: its report is about the spot alone, so nothing of the water below goes into it
  const ofSpot = !!s.report && spotAsked({ where: s.report });
  const where = ofSpot ? {} : routeWhere(route, day ? dayLabel(day) : null);
  const drafts = useReportDrafts();   // (T1707) an unfinished report outlives its page
  const glossary = useGlossary(loader, s.page === "glossary");
  const notifications = useNotifications();
  const m = loader?.manifest ?? null;
  // (T1306) the pages and Help buttons that are one surface's: `MORE_WHERE` says (the website has no Offline maps)
  const here = surface();
  const offlineHere = offline && showsOn(MORE_WHERE.pages.offline, here) ? offline : null;
  const term = s.page === "glossary" && s.term ? glossary.value?.terms.find((t) => t.id === s.term) ?? null : null;

  // the diagnostics as they stood when the report opened (the error log keeps moving underneath)
  const reportOpen = s.page === "report";
  // (T1926) a stream with no name: the link to it, read once the report is open
  const link = useReachLink(loader, reportOpen ? (where.tapped ?? null) as SectionId | null : null);
  const asked = useMemo(() => ({
    appBuild: info.appBuild,
    env: info.env?.about.env ?? null,
    // the OS and its version on a phone; on the web react-native-web's Version is a placeholder ("0.0.0"), so the
    // platform alone — the browser is not read (nothing the reader did not choose to share)
    platform: platformLine(),
    release: loader?.release ?? null,
    tiles,
    // (T352) the route's facts under a page's own (a regulations tab's report names its water, part and section itself)
    where: { ...where, ...(s.report ?? {}), ...(mode && !ofSpot ? { mode } : {}) },
    map,
    install: info.install ?? null,
    errors: ERROR_LOG.recent(),
  }), [reportOpen, s.report]);     // frozen at open, deliberately: a report states what was true when it was asked
  const diagnostics = useMemo(() => (link ? { ...asked, where: { ...asked.where, link } } : asked), [asked, link]);

  // (T2120) how far down the page on screen and the one under it were read: Back lands there; a page opened afresh starts at its top
  const places = useRef<Partial<Record<MenuPageKey, number>>>({}).current;
  useEffect(() => { for (const k of Object.keys(places) as MenuPageKey[]) if (k !== s.page && k !== s.under) delete places[k]; }, [s.page, s.under, places]);
  const under = s.under ? MENU_WORDS.items[s.under].label : undefined;
  const page = (k: "offline" | "notifications" | "help" | "sources" | "about" | "report" | "changelog", node: React.ReactNode) => (
    <MenuPage open={s.page === k} title={MENU_WORDS.items[k].label} onBack={menu.closePage} onClose={menu.closeAll} palette={palette}
              // (T2120) a page opened off About or Help goes back there, and says so
              backLabel={under} startY={places[k]} onScrollY={(y) => { places[k] = y; }}
              from={under ?? (s.from === "more" ? MENU_WORDS.title : undefined)} testID={`menu-page-${k}`}>
      {/* (T1164) a fault in this page ends the page only: its line, Try again, Go back (closes the page); reported */}
      {s.page === k ? <ScreenBoundary screen="page" resetKey={k} palette={palette} goBack={menu.closePage}>{node}</ScreenBoundary> : null}
    </MenuPage>
  );

  return (
    <>
      <MenuPage open={s.page === "glossary"} title={term?.term ?? MENU_WORDS.items.glossary.label}
                onBack={term ? menu.closeTerm : menu.closePage} onClose={menu.closePage} palette={palette} scroll={false}
                backLabel={term ? MENU_WORDS.items.glossary.label : undefined} from={s.from === "more" ? MENU_WORDS.title : undefined} testID="menu-page-glossary">
        {s.page === "glossary" && (
          <ScreenBoundary screen="page" resetKey="glossary" palette={palette} goBack={menu.closePage}>
            <GlossaryPage glossary={glossary} term={s.term} onTerm={menu.openTerm} onCloseTerm={menu.closeTerm}
                          palette={palette} />
          </ScreenBoundary>
        )}
      </MenuPage>
      {offlineHere && page("offline", <OfflinePage c={offlineHere} palette={palette} onPickWater={onPickWater} />)}
      {notifications && page("notifications", <NotificationsPage n={notifications} palette={palette} source={source} />)}
      {page("help", <HelpPage palette={palette} theme={theme}
                              onWalkthrough={onWalkthrough ? () => { menu.closeAll(); onWalkthrough(); } : undefined}
                              // (T293) Help's Offline section opens Offline maps (the app's page: none on the web, T1306)
                              onOffline={offlineHere ? () => menu.show("offline", s.from, "help") : undefined}
                              onSettings={s.from === "more" ? menu.settings : undefined} />)}
      {page("sources", <SourcesPage palette={palette} vm={sourcesVM({
        edition: m?.sources?.synopsis?.title ?? null, tiles })} />)}
      {/* (T1434) the Developer card's way in on a phone: a long press on About's version row; development and staging builds only (`LAB_ON`), a phone only (the web has its © chip: AGENTS 34a).
          The card is mounted INSIDE the About page, never beside it: About is itself a Modal (the sheet), and an iOS Modal that
          mounts beside a Modal already up is never presented (the long press ran, the card did not show: ios-2026-12-06T10-31-34) */}
      {/* (owner 2026-10-28) our release's copy, gov.bc.ca only when it names none */}
      {page("about", <>
        <AboutPage palette={palette} vm={aboutVM({
          appBuild: info.appBuild, release: loader?.release ?? null, tiles, dataEnv,
          // (T1493 lane M) a development or staging build lists its facts one per row (production: today's rows)
          build: info.build ?? null,
          edition: m?.sources?.synopsis?.title ?? null }, getSynopsisSource()?.url ?? SYNOPSIS_PDF)}
                   onChangelog={() => menu.show("changelog", s.from, "about")}
                   onReport={() => menu.report(where, s.from, "about")}
                   onSources={() => menu.show("sources", s.from, "about")}
                   onDeveloper={LAB_ON && PHONE_DEVELOPER_WAY ? () => setDevOpen(true) : undefined} />
        {LAB_ON && <DeveloperModal open={devOpen} theme={theme} palette={palette} info={info} release={loader?.release ?? null}
                                   onClose={() => setDevOpen(false)} />}
      </>)}
      {page("report", <ReportPage palette={palette} contact={info.contact} diagnostics={diagnostics}
                                  sender={info.report ?? null} drafts={drafts} fromMore={s.from === "more"} />)}
      {page("changelog", <ChangelogPage palette={palette} installed={info.appVersion ?? null} />)}
    </>
  );
}
