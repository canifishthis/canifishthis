/**
 * BACK, EVERYWHERE (owner 2026-10-21: "make sure android back button works for entire app where a user expects it
 * to") — the parts a render test cannot reach: ONE back mechanism, and no surface that back would go under.
 *
 *   one mechanism   Android's `BackHandler` is named only by apps/mobile/src/systemBack.native.ts; the History API
 *                   only by systemBack.web.ts; a Modal's `onRequestClose` is always the one back — the
 *                   `requestClose` its own component got from `useBackLayer(` (Sheet, the menu's drawer and page).
 *                   Nothing else listens for a back of its own — two listeners is a double back.
 *   every surface   each COMPONENT (not file: a registered neighbour clears nothing) that draws something back must
 *                   close first — a Modal, a dialog (`role="dialog"`, `aria-modal`, `accessibilityViewIsModal`), a
 *                   close/back prop (`onClose|onDismiss|onCancel|onBack|onHide|onDiscard|onExit`, as `onX:` or
 *                   `onX(): void`, on itself or on a props interface it names; a bare `close|hide|dismiss|cancel`
 *                   function), a name ending Sheet|Menu|Drawer|Dialog|Popover|Popup|Overlay|Viewer|Lightbox|Gallery|
 *                   Picker|Pop|Confirm|Prompt|Page, or open state of its own (`const [xOpen, setXOpen] = useState`) —
 *                   registers with the one back: it calls `useBackLayer(` or draws a `<Sheet>` (which registers for
 *                   it); open state must be handed to `useBackLayer(` or to a registered surface's element. A
 *                   component whose back another layer takes is listed in COVERED with why. A NEW SURFACE THAT DOES
 *                   NONE OF THESE FAILS HERE; see app/BACK.md "Back, everywhere" for how to register one.
 *
 * The scan is a net, not a proof: what a back DOES on each surface is pinned by the render tests
 * (apps/mobile/src/back.test.tsx, through the app's own BackHandler wiring).
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { ItemId, SectionId, StationId } from "@app/data";
import { HOME, backDepth, crossAction, exitAction, openGauge, openWater, partAction, reduce as reduceRoute, showRegsActions, viewSwipeAction,
         type Route, type RouteAction } from "@app/ui";

const APP = fileURLToPath(new URL("..", import.meta.url));
const ROOTS = ["apps/mobile/src", "packages/ui/src", "packages/ui-native/src", "packages/map/src"];

function sources(dir: string, out: string[] = []): string[] {
  let names: string[];
  try { names = readdirSync(dir); } catch { return out; }
  for (const f of names) {
    if (f === "node_modules" || f === "dist" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f)) out.push(p);
  }
  return out;
}
/** Comments out (a doc comment may name `BackHandler`); strings kept. */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const files = () => ROOTS.flatMap((r) => sources(join(APP, r))).map((p) => relative(APP, p)).sort();
const read = (p: string) => code(readFileSync(join(APP, p), "utf8"));
const where = (re: RegExp) => files().filter((p) => re.test(read(p)));
/** The files that draw: components (.tsx). A hook (`useSheetDrag(onClose)`) draws nothing back could close. */
const drawing = () => files().filter((p) => p.endsWith(".tsx"));

/**
 * The scan works PER COMPONENT, not per file: one `useBackLayer` in a file must not clear another surface beside it.
 * A file is cut at its top-level declarations (column 0); a type or interface belongs to every component in the file
 * that names it (a props interface declared above its component), or stands alone when none does.
 */
export interface Decl { name: string; kind: "component" | "type" | "other"; src: string }
export function declarations(src: string): Decl[] {
  const head = /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(function|const|let|var|class|interface|type|enum)\s+(\w+)/gm;
  const at: { i: number; kw: string; name: string }[] = [];
  for (const m of src.matchAll(head)) at.push({ i: m.index!, kw: m[1]!, name: m[2]! });
  return at.map((d, k) => {
    const body = src.slice(d.i, k + 1 < at.length ? at[k + 1]!.i : src.length);
    return {
      name: d.name,
      // (T282) `const X = part(() => import(...))` names a component loaded later: the component itself is scanned in
      // its own file, the alias draws nothing of its own
      kind: d.kw === "interface" || d.kw === "type" ? "type"
        : /^[A-Z]/.test(d.name) && d.kw !== "enum" && !/^const\s+\w+\s*=\s*part\(/.test(body) ? "component" : "other",
      src: body,
    };
  });
}

/** The names that mean a component can be closed or stepped back out of. */
const CLOSE = "Close|Dismiss|Cancel|Back|Hide|Discard|Exit";
/**
 * Why this declaration draws something back must close first, or null:
 *   a Modal; a dialog (`role="dialog"`, `aria-modal`, `accessibilityViewIsModal`); a prop or method that closes it
 *   (`onClose`/`onDismiss`/`onCancel`/`onBack`/`onHide`/`onDiscard`/`onExit`, as `onX:` or `onX(): void`, or a bare
 *   `close`/`hide`/`dismiss`/`cancel` typed as a function); or a component named like a surface. (Open state kept
 *   in a component and drawn inline is `openStates` below.)
 */
export function surfaceReason(src: string): string | null {
  if (/<Modal\b/.test(src)) return "a Modal";
  if (/role=["'](?:alert)?dialog["']|aria-modal|accessibilityViewIsModal/.test(src)) return "a dialog";
  const prop = new RegExp(`\\b(on(?:${CLOSE}))\\??\\s*(?::|\\(\\s*\\)\\s*:)`).exec(src)
    ?? /\b(close|hide|dismiss|cancel)\??\s*:\s*\(/.exec(src);
  if (prop) return `takes ${prop[1]}`;
  for (const m of src.matchAll(/(?:function|const|class)\s+([A-Z]\w*)/g))
    if (/(?:Sheet|Menu|Drawer|Dialog|Popover|Popup|Overlay|Viewer|Lightbox|Gallery|Picker|Pop|Confirm|Prompt|Page)$/.test(m[1]!))
      return `draws ${m[1]}`;
  return null;
}
/** Open state a component keeps (`const [menuOpen, setMenuOpen] = useState(…)`): something it opens and closes. */
export const openStates = (src: string) =>
  [...src.matchAll(/\[\s*(\w*(?:Open|Shown|Showing|Visible|Expanded))\s*,\s*\w+\s*\]\s*=\s*(?:React\.)?useState\b/g)]
    .map((m) => m[1]!);
/** Does this component register with the one back? */
export const registers = (src: string) => /\buseBackLayer\s*\(/.test(src) || /<Sheet\b/.test(src);
/** Is this open state handed to the one back — `useBackLayer(open…)`, or a registered surface's element? */
export function stateRegistered(src: string, v: string, surfaces: ReadonlySet<string>): boolean {
  if (new RegExp(`\\buseBackLayer\\s*\\([^;]*\\b${v}\\b`).test(src)) return true;
  for (const m of src.matchAll(/<([A-Z]\w*)\b[^>]*>/g))
    if (surfaces.has(m[1]!) && new RegExp(`\\b${v}\\b`).test(m[0])) return true;
  return [...surfaces].some((n) => new RegExp(`\\b${v}\\s*(?:&&|\\?)\\s*\\(?\\s*<${n}\\b`).test(src));
}

/** Every unregistered surface in one file, `path#Name: why`; `surfaces` are the component names that register. */
export function unregistered(path: string, src: string, surfaces: ReadonlySet<string>): string[] {
  const decls = declarations(src);
  const comps = decls.filter((d) => d.kind === "component");
  const out: string[] = [];
  for (const d of decls) {
    if (d.kind === "other") continue;
    const why = surfaceReason(d.src);
    if (d.kind === "type") {
      if (!why) continue;
      const users = comps.filter((c) => new RegExp(`\\b${d.name}\\b`).test(c.src));
      if (users.length === 0) out.push(`${path}#${d.name}: ${why}, used by no component here`);
      for (const c of users) if (!registers(c.src)) out.push(`${path}#${c.name}: ${why} (${d.name}), no useBackLayer`);
      continue;
    }
    if (why && !registers(d.src)) out.push(`${path}#${d.name}: ${why}, no useBackLayer`);
    for (const v of openStates(d.src))
      if (!stateRegistered(d.src, v, surfaces)) out.push(`${path}#${d.name}: opens ${v}, not handed to useBackLayer or a registered surface`);
  }
  return [...new Set(out)];
}
/** The component names, across the app, that register with the one back (Sheet among them). */
const registeredSurfaces = () => new Set(drawing().flatMap((p) =>
  declarations(read(p)).filter((d) => d.kind === "component" && registers(d.src)).map((d) => d.name)).concat("Sheet"));

/**
 * Surfaces whose back another layer already takes, keyed `path#Component`, each with its reason. An entry here is a
 * decision, said in app/BACK.md's table — not a way past the scan.
 */
const COVERED: Record<string, string> = {
  "packages/ui-native/src/spotParts.web.tsx#SpotLinkSheet: draws SpotLinkSheet": "(T1572) the web stands the Get-the-app notice in for the phone's link screen; Shell draws it inside screen(\"sheet\", …, close), whose goBack is the one back",
  "packages/ui-native/src/DeveloperCard.tsx#DeveloperCard: takes onClose": "(T476) the Developer card's body: DeveloperModal draws it in a Modal and registers the back (its onClose is DeveloperModal's requestClose)",
  "packages/ui-native/src/CardPicker.tsx#CardPicker: draws CardPicker": "(T1401) the water card's Flow | Level | Temp | Change segments: a control inside the card, it opens nothing; the water view's back is the Shell's",
  "packages/ui-native/src/menu/UpdatesLogPage.tsx#ChannelPicker: draws ChannelPicker": "(T476) a section of the Developer card (Data source / channel): it opens nothing of its own; DeveloperModal's back layer closes the card",
  "packages/ui-native/src/regs/PdfViewer.web.tsx#PdfViewer: draws PdfViewer": "(T354) the web's viewer draws nothing (the browser's own PDF tab is the viewer); the native one registers its back",
  "packages/ui-native/src/MapRail.tsx#MapRail: takes dismiss": "(T303) the rail's one-line location notice over the map (why there is no dot): a tap puts it away and the button retries; it hides nothing, so system back stays the map's",
  "packages/ui-native/src/add/AddSpot.tsx#AddSpot: takes onCancel (AddSpotProps)": "(T1315) the add page's layer is registered by its hook, `@app/ui` useAddSpot (useBackLayer): one back is one step back, a map or the coordinates back to the steps, a question first",
  "packages/ui-native/src/add/AddSpot.tsx#AddSpot: takes onCancel": "(T1315) the same: the page's ‹ / Cancel call the hook's back and cancel; useAddSpot registers the layer",
  "packages/ui-native/src/Walkthrough.tsx#GuideCard: a dialog": "(T456, owner 2026-11-06: the walk never runs the action behind the reader's back) a card over the app (T2125: with the keyboard to itself): back does what is under it (a page's ‹ closes the page, and on a step that rings ‹ Map that IS the step); leaving a step's screen any other way pauses the walk behind its Resume chip (Walkthrough.test.tsx \"every exit\")",
  "packages/ui-native/src/WaterScreen.tsx#WaterScreenBody: takes onBack": "the on-screen ‹; system back is the Shell's route layer (water → tab)",
  "packages/ui-native/src/WaterFrame.tsx#WaterFrame: takes onBack": "T44: hands the on-screen ‹ to the FaceBar it draws (a view mounted alone); system back is the Shell's route layer",
  "packages/ui-native/src/TopBar.tsx#TopBar: takes onClose (TopBarProps)": "T48: the field's ‹ and Escape; search open is ROUTE state (route `search`), so system back closes it through the Shell's route layer, first",
  "packages/ui-native/src/shell/LostMarksBar.tsx#LostMarksBar: takes onClose": "(T1820) a line in the map's notices, not a surface: it covers nothing and stands until its fault ends, so back must not close it",
  "packages/ui-native/src/Faces.tsx#FaceBar: takes onBack": "the water header's ‹ button; system back is the Shell's route layer",
  "packages/ui-native/src/ViewSwipe.tsx#WaterViewsContext: takes onBack (WaterViews)": "carries the Shell's back to the header's ‹ and the edge swipe; not a surface",
  "packages/ui-native/src/water/WaterMapView.tsx#Head: takes onClose": "a header's × button; MarkPop, which draws it, registers (T750: the Chooser that also drew it is gone)",
  "packages/ui-native/src/spot/Confirm.tsx#Confirm: takes onCancel": "SpotScreen's / SpotPage's / VisitPage's layer answers back while a confirm is shown (keep)",
  "packages/ui-native/src/spot/PageFrame.tsx#PageFrame: takes onCancel": "(T1317) the header frame of the spot's and the visit's pages: SpotPage and VisitPage register (useBackLayer: a confirm answers keep, an edit asks before it leaves)",
  "packages/ui-native/src/menu/InfoPages.tsx#AboutPage: draws AboutPage": "a menu page's CONTENT: MenuHost draws it inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/InfoPages.tsx#SourcesPage: draws SourcesPage": "a menu page's CONTENT: MenuHost draws it inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/HelpPage.tsx#HelpPage: draws HelpPage": "(T248) a menu page's CONTENT: MenuHost draws it inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/NotificationsPage.tsx#NotificationsPage: draws NotificationsPage": "(T234) a menu page's CONTENT: MenuHost draws it as page(\"notifications\") inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/AlertMe.tsx#AlertEditor: takes onCancel": "(T234) an inline form in a gauge card or a page's row, not an overlay: Cancel puts it away; back leaves the view or page it sits in",
  "packages/ui-native/src/menu/NotificationsPage.tsx#PickedGauge: takes onCancel": "(T527) step 2 of the inline Add an alert card (the editor on the picked gauge), not an overlay: Cancel puts it away; back leaves the page (its <MenuPage> registers)",
  "packages/ui-native/src/menu/NotificationsPage.tsx#AddAlert: takes onCancel": "(T234 v1.1) an inline card on More → Notifications, not an overlay: Cancel puts it away; back leaves the page (its <MenuPage> registers)",
  "packages/ui-native/src/menu/InfoPages.tsx#ChangelogPage: draws ChangelogPage": "(T234 v1.1) a menu page's CONTENT: MenuHost draws it as page(\"changelog\") inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/OfflinePage.tsx#OfflinePage: draws OfflinePage": "(T238) a menu page's CONTENT: MenuHost draws it as page(\"offline\") inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/SettingsPage.tsx#SettingsPage: takes onBack (SettingsPageProps)": "(T703) hands the ‹ to the <MenuPage> it draws, which registers (useBackLayer): the ‹, Android's back and the browser's back close it to More",
  "packages/ui-native/src/menu/SettingsPage.tsx#SettingsPage: draws SettingsPage": "(T703) a menu page opened by More: it draws <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/ReportPage.tsx#ReportPage: draws ReportPage": "a menu page's CONTENT: MenuHost draws it inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/menu/UpdatesLogPage.tsx#UpdatesLogPage: draws UpdatesLogPage": "(T251) a menu page's CONTENT: MenuHost draws it inside <MenuPage>, which registers (useBackLayer)",
  "packages/ui-native/src/ModalBack.native.tsx#ModalBack: takes onBack": "(T723 F7) not a surface: the iOS left-edge strip inside a Modal that registers; every user hands it that Modal's own useBackLayer requestClose (Sheet, MenuPage, PdfViewer, PhotoViewer)",
  "packages/ui-native/src/ModalBack.web.tsx#ModalBack: takes onBack": "(T723 F7) the web's half draws its children untouched (the browser owns that edge); the Modal it sits in registers",
  "packages/map/src/MapCredits.tsx#NoWrap: takes onBack": "(T723) not a surface: MapCredits' default for MapProps.modalBack when no platform back is handed in (the map alone); draws its children untouched inside the credits Modal, which registers",
  "packages/ui-native/src/menu/MenuPage.tsx#MenuPageHead: takes onBack": "the page header's ‹ button; its MenuPage registers (useBackLayer)",
  "packages/ui-native/src/GaugeScreen.tsx#GaugeScreen: takes onBack": "(T1194) the gauge page is a ROUTE mode (`gauge`, `from` the Conditions map): its ‹ is the Shell's ONE back (`useBack`), which the system back and the browser take too; no layer of its own",
  "packages/ui-native/src/menu/MoreScreen.tsx#MoreScreen: takes onBack (MoreScreenProps)": "owner 2026-10-22: the More TAB's ‹ to the tab it came from — a route tab (`prev`), not a layer: the Shell hands it the ONE back (`useBack`), which the system back also takes",
  "packages/ui-native/src/menu/MoreScreen.tsx#Head: takes onBack": "the More tab's ‹ button; MoreScreen hands it the Shell's one back",
};
/** A finding's key: `path#Component: why` (one component can be covered for one reason and not another). */
const keyOf = (m: string) => m.split(", ")[0]!;

describe("back, everywhere: one mechanism", () => {
  it("Android's BackHandler is named only by the app's systemBack.native.ts", () => {
    expect(where(/\bBackHandler\b/)).toEqual(["apps/mobile/src/systemBack.native.ts"]);
  });

  it("the browser's history is touched only by the app's systemBack.web.ts", () => {
    expect(where(/\bpopstate\b|\bpushState\b|\breplaceState\b|history\.(?:go|back|forward)\s*\(/))
      .toEqual(["apps/mobile/src/systemBack.web.ts"]);
  });

  it("a Modal's own back (onRequestClose) is always the one back: the requestClose its component got from useBackLayer", () => {
    const wired = (src: string) => /\bconst requestClose = useBackLayer\(/.test(src)
      && [...src.matchAll(/\bonRequestClose\s*=\s*\{([^}]*)\}/g)].every((m) => m[1]!.trim() === "requestClose");
    const users = where(/\bonRequestClose\b/);
    expect([users, users.filter((p) => !wired(read(p)))]).toEqual([[
      // (T729) the map's credits card, opened from the © chip (its back is the app's, handed down as MapProps.useBackLayer)
      "packages/map/src/MapCredits.tsx",
      // (T476, T420) the Developer card, in a development or staging build only
      "packages/ui-native/src/DeveloperModal.tsx",
      // (T2169) the map's list of river forecasts, over the days
      "packages/ui-native/src/ForecastFrom.tsx",
      "packages/ui-native/src/JoinTestCard.tsx", "packages/ui-native/src/Sheet.tsx", "packages/ui-native/src/menu/MenuPage.tsx",
      // (T915) the day calendar's popover on a desktop browser
      "packages/ui-native/src/regs/DaySheet.web.tsx",
      // (T354) the rule book in the app, full screen
      "packages/ui-native/src/regs/PdfViewer.native.tsx",
      // (T284) a spot photograph, full screen
      "packages/ui-native/src/spot/PhotoViewer.tsx",
      // (T1572) a shared spot's link, full screen
      "packages/ui-native/src/spot/SpotLinkSheet.tsx"], []]);
  });
});

describe("back, everywhere: every surface registers a back layer", () => {
  it("every component that draws a sheet, menu, page, dialog or overlay registers it (useBackLayer, or a <Sheet>)", () => {
    const surfaces = registeredSurfaces();
    const missing = drawing().flatMap((p) => unregistered(p, read(p), surfaces))
      .filter((m) => !(keyOf(m) in COVERED));
    expect(missing).toEqual([]);
  });

  it("every COVERED entry still names a surface (a stale one would hide the next)", () => {
    const surfaces = registeredSurfaces();
    const found = new Set(drawing().flatMap((p) => unregistered(p, read(p), surfaces)).map(keyOf));
    expect(Object.keys(COVERED).filter((k) => !found.has(k))).toEqual([]);
  });

  it("the surfaces found today, so the net is seen to catch something", () => {
    const found = drawing().flatMap((p) => declarations(read(p)).flatMap((d) => {
      if (d.kind !== "component") return [];
      const w = surfaceReason(d.src) ?? (openStates(d.src)[0] ? `opens ${openStates(d.src)[0]}` : null);
      return w ? [`${p}#${d.name}: ${w}`] : [];
    }));
    expect(found).toEqual([
      // (T729) the credits card, open: a Modal over the map, registered (useBackLayer, handed down by MapScreen)
      // (T723) the credits card's default platform back (no ModalBack handed in): draws its children untouched (COVERED)
      "packages/map/src/MapCredits.tsx#NoWrap: takes onBack",
      "packages/map/src/MapCredits.tsx#MapCredits: a Modal",
      // (T234) the "Alert me" form, inline in the gauge card (COVERED)
      "packages/ui-native/src/AlertMe.tsx#AlertEditor: takes onCancel",
      // (T888) the newer-version popup on opening: a <Sheet> (registered); back is Not now
      "packages/ui-native/src/AppUpdatePopup.tsx#AppUpdatePopup: takes onDismiss",
      // (T1401) the water card's segment picker: a control, not a surface (COVERED)
      "packages/ui-native/src/CardPicker.tsx#CardPicker: draws CardPicker",
      // (T1330) the downloaded-data popup: a <Sheet> (registered); back is Later
      "packages/ui-native/src/DataUpdatePopup.tsx#DataUpdatePopup: takes onDismiss",
      // (T476) the Developer card, open: its own Modal, registered (useBackLayer); MapScreen hands it devOpen
      "packages/ui-native/src/DeveloperCard.tsx#DeveloperCard: takes onClose",
      "packages/ui-native/src/DeveloperModal.tsx#DeveloperModal: a Modal",
      "packages/ui-native/src/Faces.tsx#FaceBar: takes onBack",
      // (T2169) the map's list of river forecasts, over the days: its own Modal, registered (useBackLayer)
      "packages/ui-native/src/ForecastFrom.tsx#Over: a Modal",
      "packages/ui-native/src/GaugeScreen.tsx#GaugeScreen: takes onBack",
      // (T700) a notice opened in the bell's inbox: back steps back to the list
      "packages/ui-native/src/InSeasonInbox.tsx#InSeasonInboxDetail: takes onBack",
      "packages/ui-native/src/InSeasonNotice.tsx#InSeasonNotice: takes onClose",
      // (T911) the Join the test card on the web's Spots notice: its own Modal, registered (useBackLayer)
      "packages/ui-native/src/JoinTestCard.tsx#JoinTestCard: a Modal",
      "packages/ui-native/src/LayersSheet.tsx#LayersSheet: takes onClose",
      // (T303) the rail's one-line location notice (why there is no dot): a tap puts it away; not a surface (COVERED)
      "packages/ui-native/src/MapRail.tsx#MapRail: takes dismiss",
      "packages/ui-native/src/MapScreen.tsx#MapScreen: opens devOpen",
      // (T723 F7) the iOS edge-back strip inside a registered Modal, handed that Modal's back; not a surface (COVERED)
      "packages/ui-native/src/ModalBack.native.tsx#ModalBack: takes onBack",
      "packages/ui-native/src/ModalBack.web.tsx#ModalBack: takes onBack",
      // (T292) a tapped not-fished water's sheet (sewage lagoon, tailings pond, dump): a <Sheet>, so it registers
      "packages/ui-native/src/NotFishingSheet.tsx#NotFishingSheet: takes onClose",
      // (T173) a tapped fish obstacle mark's sheet, drawn by the Shell over the map: a <Sheet>, so it registers
      "packages/ui-native/src/ObstacleSheet.tsx#ObstacleSheet: takes onClose",
      // (T199) a tapped run-timing mark's sheet: a <Sheet>, so it registers
      "packages/ui-native/src/SearchSheet.tsx#SearchSheet: takes onClose",
      "packages/ui-native/src/Sheet.tsx#Sheet: a Modal",
      // (T62 3.4) the route layer's `onBack: back` moved into shell/useShellNav (a hook); the Shell is now found by the
      // sheet it opens itself (Layers, the map's day), each handed to its registered <Sheet>
      "packages/ui-native/src/Shell.tsx#Shell: opens dayOpen",
      "packages/ui-native/src/SpotDropSheet.tsx#SpotDropSheet: takes onCancel",
      "packages/ui-native/src/SyncErrorSheet.tsx#SyncErrorSheet: takes onClose",
      // (T60) SpotScreen read "takes onBack" only from its bottom row's `? p.onBack : leaveEdit` ternary; that second
      // Back button is gone (one surface per action). It still registers (`useBackLayer`) and back.test drives it.
      // (T293) the guided walkthrough's card: a non-modal dialog (T456: NOT a back layer — COVERED says why)
      "packages/ui-native/src/Walkthrough.tsx#GuideCard: a dialog",
      "packages/ui-native/src/WaterFrame.tsx#WaterFrame: takes onBack",
      "packages/ui-native/src/WaterScreen.tsx#WaterScreenBody: takes onBack",
      "packages/ui-native/src/add/AddSpot.tsx#AddSpot: takes onCancel",
      // (T1540) the "Pick a water on the map" card over the map: it registers (useBackLayer); back stops the wait, as Cancel does
      "packages/ui-native/src/corridors/PickSave.native.tsx#PickSaveCard: takes onCancel",
      // (T1910) the depth charts' menu at the foot of a lake's Facts map: it registers; back shuts it, the chart stays on
      "packages/ui-native/src/info/DepthChartMenu.tsx#DepthChartMenu: draws DepthChartMenu",
      "packages/ui-native/src/menu/GlossaryPage.tsx#GlossaryPage: draws GlossaryPage",
      "packages/ui-native/src/menu/HelpPage.tsx#HelpPage: draws HelpPage",
      "packages/ui-native/src/menu/InfoPages.tsx#AboutPage: draws AboutPage",
      "packages/ui-native/src/menu/InfoPages.tsx#SourcesPage: draws SourcesPage",
      "packages/ui-native/src/menu/InfoPages.tsx#ChangelogPage: draws ChangelogPage",
      // (T1434) About's version row opens the Developer card: DeveloperModal, registered (useBackLayer); MenuHost hands it devOpen
      "packages/ui-native/src/menu/MenuHost.tsx#MenuHost: opens devOpen",
      "packages/ui-native/src/menu/MenuPage.tsx#MenuPage: a Modal",
      "packages/ui-native/src/menu/MenuPage.tsx#MenuPageHead: takes onBack",
      "packages/ui-native/src/menu/MoreScreen.tsx#Head: takes onBack",
      "packages/ui-native/src/menu/NotificationsPage.tsx#PickedGauge: takes onCancel",
      "packages/ui-native/src/menu/NotificationsPage.tsx#AddAlert: takes onCancel",
      "packages/ui-native/src/menu/NotificationsPage.tsx#AskSheet: draws AskSheet",
      "packages/ui-native/src/menu/NotificationsPage.tsx#NotificationsPage: draws NotificationsPage",
      "packages/ui-native/src/menu/OfflinePage.tsx#OfflinePage: draws OfflinePage",
      "packages/ui-native/src/menu/ReportPage.tsx#ReportPage: draws ReportPage",
      "packages/ui-native/src/menu/SettingsPage.tsx#SettingsPage: draws SettingsPage",
      "packages/ui-native/src/menu/UpdatesLogPage.tsx#ChannelPicker: draws ChannelPicker",
      "packages/ui-native/src/menu/UpdatesLogPage.tsx#UpdatesLogPage: draws UpdatesLogPage",
      // (T915) "Which day?": the phone's <Sheet> (registered); the browser's draws that sheet, or at desktop width a popover
      // in its own Modal, registered (useBackLayer)
      "packages/ui-native/src/regs/DaySheet.native.tsx#DaySheet: draws DaySheet",
      "packages/ui-native/src/regs/DaySheet.web.tsx#DaySheet: a Modal",
      // (T354) the rule book in the app, full screen (native); the web's draws nothing (COVERED)
      "packages/ui-native/src/regs/PdfViewer.native.tsx#PdfViewer: a Modal",
      "packages/ui-native/src/regs/PdfViewer.web.tsx#PdfViewer: draws PdfViewer",
      // (T1211) the floating Map key, open: a back layer (back closes the card; a tap on the map does too, `noteMapTap`)
      // (T1189) the map key's open state is the `useMapKey` hook's now (it calls useBackLayer itself, pinned in T1211.map-key.test.tsx),
      // not a component's: the net lists components, so its line is gone; the hook is pinned by name below ("the hooks that own an open state")
      "packages/ui-native/src/shell/LostMarksBar.tsx#LostMarksBar: takes onClose",
      // (T1929) a tapped water still being looked up, over everything: registered (back drops the look-up)
      "packages/ui-native/src/shell/WaterOpening.tsx#WaterOpening: takes onClose",
      "packages/ui-native/src/spot/Confirm.tsx#Confirm: takes onCancel",
      // (T1334) a folder's page (the open folder is the shell's state, not a route: it registers, so back closes it to the list),
      // its name form, its Move spots in pick and its delete question: each registers (useBackLayer)
      "packages/ui-native/src/spot/FolderPage.tsx#FolderPage: takes onBack",
      "packages/ui-native/src/spot/FolderParts.tsx#FolderNameForm: takes onCancel",
      "packages/ui-native/src/spot/FolderParts.tsx#MoveInPick: takes onCancel",
      "packages/ui-native/src/spot/FolderParts.tsx#FolderConfirm: takes onCancel",
      // (T1317) the move-to-folder picker and the ⋯ menu register (useBackLayer); the pages' frame is COVERED, the pages register
      "packages/ui-native/src/spot/FolderPick.tsx#FolderPick: takes onCancel",
      "packages/ui-native/src/spot/PageFrame.tsx#PageFrame: takes onCancel",
      "packages/ui-native/src/spot/ParkingPick.tsx#ParkingPick: takes onCancel",
    "packages/ui-native/src/spot/PhotoViewer.tsx#PhotoViewer: a Modal",
      // (T1838) the spots at one place, over the Spots list: registered (back returns to the list)
      "packages/ui-native/src/spot/PlacedPage.tsx#PlacedPage: takes onBack",
      "packages/ui-native/src/spot/SpotLinkSheet.tsx#SpotLinkSheet: takes onClose",
      "packages/ui-native/src/spot/SpotLinkSheet.tsx#LinkMap: a Modal",
      "packages/ui-native/src/spot/SpotMenu.tsx#SpotMenu: a dialog",
      "packages/ui-native/src/spot/SpotPage.tsx#SpotPage: draws SpotPage",
      "packages/ui-native/src/spot/SpotShareSheet.tsx#SpotShareSheet: takes onClose",
      "packages/ui-native/src/spot/UnfinishedSpot.tsx#UnfinishedSpot: takes onDiscard",
      "packages/ui-native/src/spot/VisitPage.tsx#VisitPage: draws VisitPage",
      "packages/ui-native/src/spotParts.web.tsx#SpotLinkSheet: draws SpotLinkSheet",
      // (T1483) "Go to X?" confirm sheet: a <Sheet> (registered back layer); back is Stay
      "packages/ui-native/src/water/LeaveSheet.tsx#LeaveSheet: draws LeaveSheet",
      "packages/ui-native/src/water/WaterMapView.tsx#Head: takes onClose",
      "packages/ui-native/src/water/WaterMapView.tsx#MarkPop: a dialog",
    ]);
  });

  it("MUTATION PIN: the shapes the map-rail and menu lanes will build are caught; registering clears them", () => {
    const S = new Set(["Sheet", "LayersSheet"]);
    const cases: Record<string, string> = {
      menu: `export function SpotsMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
        return open ? <View role="dialog"><Pressable onPress={onClose} /></View> : null;
      }`,
      sheet: "export function GlossarySheet({ term }: { term: string }) { return <View>{term}</View>; }",
      pop: "const LongPressPop = ({ at }: { at: number }) => <View />;",
      card: "export function AddHereCard({ at, onCancel }: { at: number; onCancel: () => void }) { return <View />; }",
      hamburger: "export const AppMenu = ({ open }: { open: boolean }) => (open ? <View /> : null);",
      // reviewer 2026-10-21: the hamburger's pages, other close props, method signatures, a props interface
      aboutPage: "export function AboutPage({ onBack }: { onBack: () => void }) { return <View />; }",
      glossaryPage: "export function GlossaryPage({ onBack }: { onBack: () => void }) { return <View />; }",
      spotsPanel: "export function SpotsPanel({ open, onHide }: { open: boolean; onHide: () => void }) { return <View />; }",
      discardCard: "export function AddHereCard({ onDiscard }: { onDiscard: () => void }) { return <View />; }",
      gallery: "export function PhotoGallery({ uri, close }: { uri: string; close: () => void }) { return <View />; }",
      method: "interface RailProps { onClose(): void }\nexport function Rail(p: RailProps) { return null; }",
      inline: `export function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  return <>{menuOpen && <View><Pressable onPress={() => setMenuOpen(false)} /></View>}</>;
}`,
    };
    const caught = Object.fromEntries(Object.entries(cases).map(([k, s]) => [k, unregistered("x.tsx", s, S).length > 0]));
    expect(caught).toEqual(Object.fromEntries(Object.keys(cases).map((k) => [k, true])));

    // per component: a registered neighbour does not clear an unregistered one in the same file
    const pair = `export function MarkPop({ open, onClose }: { open: boolean; onClose: () => void }) {
  useBackLayer(open, onClose);
  return <View role="dialog" />;
}
export function AboutPage({ onBack }: { onBack: () => void }) { return <View />; }`;
    expect(unregistered("x.tsx", pair, S)).toEqual(["x.tsx#AboutPage: takes onBack, no useBackLayer"]);

    // registering clears each: useBackLayer, a <Sheet>, or open state handed to a registered surface
    const fixed = cases.menu!.replace("return open", "useBackLayer(open, onClose);\n        return open");
    expect(unregistered("x.tsx", fixed, S)).toEqual([]);
    expect(unregistered("x.tsx", cases.method!.replace("return null", "useBackLayer(true, p.onClose); return null"), S)).toEqual([]);
    expect(unregistered("x.tsx", cases.inline!.replace("useState(false);", "useState(false);\n  useBackLayer(menuOpen, () => setMenuOpen(false));"), S)).toEqual([]);
    expect(unregistered("x.tsx", `export function Shell() {
  const [layersOpen, setLayersOpen] = useState(false);
  return <LayersSheet open={layersOpen} onClose={() => setLayersOpen(false)} />;
}`, S)).toEqual([]);
    expect(unregistered("x.tsx", 'export function GlossarySheet() { return <Sheet open={open} onClose={onClose} title="Glossary" palette={palette}>x</Sheet>; }', S)).toEqual([]);
  });

  // (T1189 review P3-6) the net lists COMPONENTS, so a HOOK that owns an open state is outside it: each such hook is named here, and its
  // declaration must hand that state to `useBackLayer(` (what back DOES on it is pinned in T1211.map-key.test.tsx)
  it("the hooks that own an open state register it with the one back: useMapKey", () => {
    const hook = declarations(read("packages/ui-native/src/shell/MapKey.tsx")).find((d) => d.name === "useMapKey");
    expect(hook, "useMapKey is not declared in shell/MapKey.tsx").toBeTruthy();
    expect(hook!.src).toMatch(/\buseBackLayer\s*\(\s*open\b/);
  });
});

/**
 * (T2168, owner 2026-12-31) ONE VIEW IS REMEMBERED: a view change is one back step, the view before it, however many were made; only the
 * water in front holds one. The rest of the rule stands:
 *
 * BACK STEPS OUT ONE LAYER (owner 2026-10-22 late: "it gets extremely hard to go from the regulation, condition, map
 * page for a specific body back to the main view"). Back does not undo moves: every move within one water — a part
 * step, a view through the strip or the swipe, "Show rules for this part", a split lake's other closure area,
 * the same water tapped again, and ▲ / ▼ across a name change into the water this one continues as / from (owner
 * 2026-10-22 late: "one system", the Vedder ↔ Chilliwack) — REPLACES its frame; a DIFFERENT water opened from inside
 * ("Flows into" from a tributary, a tap) is one layer, and a water
 * already under it is gone back to rather than stacked again; close leaves every water at once. The browser's
 * history and Android's back count the same frames (`backDepth` is the reducer's own), so pinning the route pins all
 * three inputs; apps/mobile/src/back.test.tsx drives the same walks through the real Shell on Android and the web.
 *
 * The walks use the app's own action builders (`partAction`, `showRegsActions`, `crossAction`, `exitAction`,
 * `viewSwipeAction`, `openWater`), so a builder that starts pushing fails here as surely as the reducer.
 */
type Reduce = (r: Route, a: RouteAction) => Route;
type Move = RouteAction | readonly RouteAction[] | ((r: Route) => RouteAction | readonly RouteAction[] | null);
const VEDDER = "gnis:3062" as ItemId, CHW = "gnis:8634" as ItemId, TRIB = "gnis:11481" as ItemId;
const LAKE_A = "wbk:-21" as ItemId, LAKE_B = "wbk:-22" as ItemId;
const onScreen = (r: Route) => (r.mode === "water" ? r.stack[r.stack.length - 1]!.item! : null)!;

/** Every walk the rule is about, as one whole value: the stack after each move and where ONE back (or close) lands. */
export function layerWalks(reduce: Reduce) {
  const name = (r: Route) => r.mode === "water"
    ? r.stack.map((f) => `${f.item}@${f.part ?? "-"}/${f.view}`).join(" > ")
    : `main ${r.tab}${r.search ? " +search" : ""}`;
  const step = (r: Route, m: Move): Route => {
    const a = typeof m === "function" ? m(r) : m;
    return a === null ? r : (Array.isArray(a) ? a : [a as RouteAction]).reduce(reduce, r);
  };
  const walk = (start: Route, moves: readonly Move[]) => {
    const seen = [name(start)];
    let r = start;
    for (const m of moves) { r = step(r, m); seen.push(name(r)); }
    return { r, seen };
  };
  const BACK: RouteAction = { type: "back" }, CLOSE: RouteAction = { type: "close" };
  const from: Route = { ...HOME, tab: "conditions", search: true };
  const a = reduce(from, openWater({ item: VEDDER, tapSid: 5 as SectionId, view: "conditions" }));

  const inside = walk(a, [
    (r) => partAction(onScreen(r), VEDDER, 1), { type: "view", view: "regs" },
    // (T1189: the Info view sits between Conditions and Map, so a third swipe reaches the Map the walk used to reach in two)
    (r) => viewSwipeAction(r, "next"), (r) => viewSwipeAction(r, "next"), (r) => viewSwipeAction(r, "next"),
    (r) => partAction(onScreen(r), VEDDER, 2), (r) => showRegsActions(onScreen(r), VEDDER, 0),
    openWater({ item: VEDDER, tapSid: 6 as SectionId, view: "map" }),
  ]);
  const lake = walk(reduce(from, openWater({ item: LAKE_A, part: 0, view: "map" })), [
    (r) => partAction(onScreen(r), LAKE_B, 0), (r) => showRegsActions(onScreen(r), LAKE_A, 1),
  ]);
  const cross = walk(a, [crossAction(CHW, 0), crossAction(VEDDER, 0), crossAction(CHW, 0)]);
  // (owner 2026-10-22 late, "one system") a tributary's mouth on the Chilliwack is a layer; the Chilliwack ↔ Vedder
  // crossings above it replace each other, so one back leaves the system for the tributary it was entered from
  const system = walk(reduce(from, openWater({ item: TRIB, view: "regs" })),
                      [exitAction(CHW, 0), crossAction(VEDDER, 0), crossAction(CHW, 0)]);
  const chain = walk(a, [openWater({ item: TRIB, tapSid: 9 as SectionId, view: "regs" }),
                         (r) => partAction(onScreen(r), TRIB, 1), { type: "view", view: "map" }, BACK, BACK, BACK]);
  const revisit = walk(a, [exitAction(CHW, 2), openWater({ item: TRIB, view: "regs" }), exitAction(VEDDER, 0)]);
  const close = walk(a, [openWater({ item: TRIB, view: "regs" }), exitAction(CHW, 0), CLOSE]);
  // (T58) a split lake is ONE water: area A (opened from search, its group unknown), a tributary, then "Flows into"
  // lands in area B (the opener knows B's areas) — the lake gone back to, never held twice; one back is main
  const splitLake = walk(reduce(from, openWater({ item: LAKE_A, part: 0, view: "regs" })),
                         [openWater({ item: TRIB, tapSid: 9 as SectionId, view: "regs" }), exitAction(LAKE_B, 0, [LAKE_A, LAKE_B])]);
  const two = (r: Route) => { const b = reduce(r, BACK); return [`one back: ${name(b)}`, `two: ${name(reduce(b, BACK))}`]; };
  return {
    inside: [...inside.seen, ...two(inside.r)],
    lake: [...lake.seen, ...two(lake.r)],
    cross: [...cross.seen, ...two(cross.r)],
    system: [...system.seen, `one back: ${name(reduce(system.r, BACK))}`],
    chain: chain.seen,
    revisit: [...revisit.seen, `one back: ${name(reduce(revisit.r, BACK))}`],
    close: close.seen,
    splitLake: [...splitLake.seen, `one back: ${name(reduce(splitLake.r, BACK))}`],
  };
}

const EXPECTED_WALKS = {
  inside: [
    "gnis:3062@-/conditions", "gnis:3062@1/conditions", "gnis:3062@1/regs",
    "gnis:3062@1/conditions", "gnis:3062@1/info", "gnis:3062@1/map", "gnis:3062@2/map", "gnis:3062@0/regs", "gnis:3062@-/map",
    "one back: gnis:3062@-/regs", "two: main conditions +search"],
  lake: ["wbk:-21@0/map", "wbk:-22@0/map", "wbk:-21@1/regs", "one back: wbk:-21@1/map", "two: main conditions +search"],
  cross: ["gnis:3062@-/conditions", "gnis:8634@0/map", "gnis:3062@0/map", "gnis:8634@0/map",
          "one back: gnis:8634@0/conditions", "two: main conditions +search"],
  system: ["gnis:11481@-/regs", "gnis:11481@-/regs > gnis:8634@0/map", "gnis:11481@-/regs > gnis:3062@0/map",
           "gnis:11481@-/regs > gnis:8634@0/map", "one back: gnis:11481@-/regs"],
  chain: ["gnis:3062@-/conditions", "gnis:3062@-/conditions > gnis:11481@-/regs", "gnis:3062@-/conditions > gnis:11481@1/regs",
          "gnis:3062@-/conditions > gnis:11481@1/map", "gnis:3062@-/conditions > gnis:11481@1/regs", "gnis:3062@-/conditions",
          "main conditions +search"],
  revisit: ["gnis:3062@-/conditions", "gnis:3062@-/conditions > gnis:8634@2/map",
            "gnis:3062@-/conditions > gnis:8634@2/map > gnis:11481@-/regs", "gnis:3062@0/map",
            "one back: main conditions +search"],
  close: ["gnis:3062@-/conditions", "gnis:3062@-/conditions > gnis:11481@-/regs",
          "gnis:3062@-/conditions > gnis:11481@-/regs > gnis:8634@0/map", "main conditions +search"],
  splitLake: ["wbk:-21@0/regs", "wbk:-21@0/regs > gnis:11481@-/regs", "wbk:-22@0/map", "one back: main conditions +search"],
};

describe("back steps out one layer (owner 2026-10-22 late)", () => {
  it("N moves inside one water, then back is the view before and the next is where it was opened from; A -> B, back is A, back is main; close is main", () => {
    expect(layerWalks(reduceRoute)).toEqual(EXPECTED_WALKS);
  });

  it("MUTATION PIN: a section change, a view change, a revisit or a cross into the same system that pushes again — or " +
     "a close that only backs — fails", () => {
    const top = (r: Route & { mode: "water" }) => r.stack[r.stack.length - 1]!;
    const pushing = (when: RouteAction["type"], patch: (a: RouteAction) => object): Reduce => (r, a) =>
      r.mode === "water" && a.type === when ? { ...r, stack: [...r.stack, { ...top(r), ...patch(a) }] } : reduceRoute(r, a);
    const mutants: Record<string, Reduce> = {
      partPushes: pushing("part", (a) => (a.type === "part" ? { part: a.part, ...(a.item ? { item: a.item } : {}) } : {})),
      viewPushes: pushing("view", (a) => (a.type === "view" ? { view: a.view } : {})),
      revisitStacks: (r, a) => (r.mode === "water" && a.type === "openWater"
        ? { ...r, stack: [...r.stack, { item: a.item, part: a.part ?? null, tapSid: a.tapSid ?? null, at: null, view: a.view ?? "regs" }] }
        : reduceRoute(r, a)),
      closeIsBack: (r, a) => reduceRoute(r, a.type === "close" ? { type: "back" } : a),
      // the cross as it was before the owner's "one system" call: the other water opened on top, a layer
      crossPushes: (r, a) => reduceRoute(r, a.type === "cross" ? openWater({ item: a.item, part: a.part, view: "map" }) : a),
      // (T58) the route blind to a split lake's areas: another area of a lake held is a new water, stacked again
      groupBlind: (r, a) => reduceRoute(r, a.type === "openWater" ? { ...a, group: undefined } : a),
      // (T2168) the view before forgotten: back leaves the water from any view, as it did before
      forgetsView: (r, a) => reduceRoute(r, a.type === "back" ? { ...a, leave: true } : a),
    };
    const broken = Object.fromEntries(Object.entries(mutants).map(([k, m]) => {
      const w = layerWalks(m);
      return [k, (Object.keys(EXPECTED_WALKS) as (keyof typeof EXPECTED_WALKS)[])
        .filter((j) => JSON.stringify(w[j]) !== JSON.stringify(EXPECTED_WALKS[j]))];
    }));
    expect(broken).toEqual({
      partPushes: ["inside", "lake", "chain"],
      viewPushes: ["inside", "lake", "chain"],
      revisitStacks: ["inside", "revisit", "splitLake"],
      closeIsBack: ["close"],
      crossPushes: ["cross", "system"],
      groupBlind: ["splitLake"],
      forgetsView: ["inside", "lake", "cross", "chain"],
    });
  });
});

describe("(T1194) a gauge page is one back layer, and a water opened off it is another", () => {
  const conditions = reduceRoute(HOME, { type: "tab", tab: "conditions" });
  const gauge = reduceRoute(conditions, openGauge("08MH024" as StationId));
  const water = (r: Route) => reduceRoute(r, openWater({ item: "gnis:11481" as ItemId, view: "conditions" }));
  const depth = (r: Route) => backDepth(r);

  it("opens over the Conditions map; back returns it whole (the same route object), depth 1 deeper", () => {
    expect(gauge).toMatchObject({ mode: "gauge", station: "08MH024" });
    expect(reduceRoute(gauge, { type: "back" })).toBe(conditions);
    expect(depth(gauge)).toBe(depth(conditions) + 1);
  });
  it("a water opened off the page: back lands on the page, then the map; the browser and Android count the same frames", () => {
    const w = water(gauge);
    expect(w).toMatchObject({ mode: "water", via: gauge });
    expect(reduceRoute(w, { type: "back" })).toBe(gauge);
    expect(reduceRoute(w, { type: "close" })).toBe(gauge);
    expect(depth(w)).toBe(depth(gauge) + 1);
    expect(depth(reduceRoute(w, { type: "flowInto", item: "gnis:8634" as ItemId, part: 0 }))).toBe(depth(w) + 1);
  });
  it("a water opened from the map has no `via`: back is the map, as before", () => {
    expect(water(conditions)).not.toHaveProperty("via");
    expect(reduceRoute(water(conditions), { type: "back" })).toBe(conditions);
  });
  it("MUTATION PIN: the real reducer's gauge walk is the expected one; a gauge back never leaves, a dropped `via` and a close that only backs each change it", () => {
    // tap -> page -> a water off the page -> back -> back -> back, as the layers a reader steps through
    const walk = (red: Reduce): string[] => {
      const g = red(conditions, openGauge("08MH024" as StationId));
      const w = red(g, openWater({ item: "gnis:11481" as ItemId, view: "conditions" }));
      const b1 = red(w, { type: "back" }), b2 = red(b1, { type: "back" }), c = red(w, { type: "close" });
      const at = (r: Route) => (r === conditions ? "map" : r === g ? "gauge" : r.mode);
      return [g.mode, w.mode, `back: ${at(b1)}`, `back again: ${at(b2)}`, `close: ${at(c)}`];
    };
    const EXPECTED = ["gauge", "water", "back: gauge", "back again: map", "close: gauge"];
    expect(walk(reduceRoute)).toEqual(EXPECTED);
    const stuck: Reduce = (r, a) => (r.mode === "gauge" && a.type === "back" ? r : reduceRoute(r, a));
    const dropVia: Reduce = (r, a) => { const n = reduceRoute(r, a); return n.mode === "water" ? { ...n, via: undefined } : n; };
    const closeBacksToMap: Reduce = (r, a) => (r.mode === "water" && a.type === "close" ? r.from : reduceRoute(r, a));
    for (const [name, mutant] of Object.entries({ stuck, dropVia, closeBacksToMap })) expect(walk(mutant), name).not.toEqual(EXPECTED);
  });
});
