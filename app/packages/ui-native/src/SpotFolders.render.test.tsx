/**
 * (T1334) THE SPOTS LIST'S FOLDERS AND A FOLDER'S PAGE, mounted (owner's pick, list look A), light and dark: folder rows over the
 * spots in none, New folder (a refused name is said and the form stays), a tap opens a folder; the folder page's rows, its ⋯ menu
 * (Rename / Move spots in / Delete, with where the spots go), the delete question, Move spots in, back; a row's long press asks
 * where to move it. The words are asserted whole (AGENTS 33).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BackLayerContext, folderPage, placedSpots, spotsMenu, type BackLayers, type FolderBook } from "@app/ui";
import { spotOf, type Spot, type VisitSpot } from "@app/data/spots";
import { SpotsScreen } from "./SpotsScreen";
import { DARK, LIGHT, type Palette } from "./theme";

afterEach(cleanup);
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-11-16T12:00:00Z"), toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const spot = (id: string, title: string, folder: string | null, over: Partial<VisitSpot> = {}): Spot => spotOf({
  id, visitId: id, createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.1, lon: -121.9, item: null, waterName: null, title,
  about: "", folder, rating: null, clarity: null, notes: "", photos: [], reading: null, weather: null, trace: null, panel: null, ...over,
});
const FOLDERS = [{ id: "f_steel", name: "Steelhead" }, { id: "f_lakes", name: "Lakes" }, { id: "f_empty", name: "Kamloops trip" }];
const SPOTS = [spot("a", "Hope bar", "f_steel"), spot("b", "Crossing tailout", "f_steel"), spot("c", "Silver pond", "f_lakes"),
               spot("d", "Unnamed pond", null), spot("e", "Coquihalla run", null)];

/** A book that records what the screen asks of it; `open` is the folder page shown. */
function mount(o: { open?: string | null; palette?: Palette; create?: (n: string) => Promise<string | null>; said?: string | null;
                    spots?: Spot[]; unreadable?: boolean; stale?: boolean; backupLine?: string; layers?: BackLayers } = {}) {
  const calls: string[] = [];
  const spots = o.spots ?? SPOTS;
  const book: FolderBook = {
    folders: o.unreadable ? [] : FOLDERS, error: o.unreadable ? "The folders could not be read, so folders are not shown." : null, said: o.said ?? null, open: o.open ?? null,
    openFolder: (id) => calls.push(`openFolder ${id}`),
    create: async (n) => { calls.push(`create ${n}`); return o.create ? o.create(n) : null; },
    rename: async (id, n) => { calls.push(`rename ${id} ${n}`); return null; },
    remove: async (id) => { calls.push(`remove ${id}`); },
    move: async (ids, f) => { calls.push(`move ${ids.join(",")} -> ${f}`); },
  };
  // as BrowseHost builds it: no folders at all when the file could not be read
  const vm = spotsMenu(spots, { canAdd: true, canRefresh: !!o.stale, ...(o.unreadable ? {} : { folders: FOLDERS }) });
  const tree = (
    <GestureHandlerRootView>
      <SpotsScreen palette={o.palette ?? LIGHT} vm={vm} book={book} page={o.open ? folderPage(spots, FOLDERS, o.open) : null}
                   onOpen={(id) => calls.push(`open ${id}`)} onShow={(id) => calls.push(`show ${id}`)} onAdd={() => calls.push("add")} onRefresh={o.stale ? () => calls.push("refresh") : undefined}
                   backupLine={o.backupLine ?? null} />
    </GestureHandlerRootView>);
  render(o.layers ? <BackLayerContext.Provider value={o.layers}>{tree}</BackLayerContext.Provider> : tree);
  return calls;
}
const buttons = () => screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
const press = (name: string) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });
const menuItem = (name: string) => act(() => { fireEvent.click(screen.getByRole("menuitem", { name })); });

describe.each([["light", LIGHT], ["dark", DARK]] as const)("the Spots list with folders (%s)", (_n, palette) => {
  it("Folders over the folder rows, New folder, then \"Not in a folder · 2\" over the spots in none", () => {
    mount({ palette });
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Spots", "Folders", "Not in a folder · 2"]);
    expect(buttons()).toEqual([
      "Add a spot",
      "Steelhead. 2 spots. Opens the folder.", "Lakes. 1 spot. Opens the folder.", "Kamloops trip. 0 spots. Opens the folder.",
      "Make a new folder",
      "Unnamed pond", "Show Unnamed pond on the map", "Coquihalla run", "Show Coquihalla run on the map"]);
    // a spot inside a folder is not in the list
    expect(screen.queryByText("Hope bar")).toBeNull();
    expect(screen.getByTestId("folder-row-f_steel").textContent).toBe("Steelhead2 spots");
  });

  it("a tap on a folder opens its page; a tap on a spot opens the spot", () => {
    const calls = mount({ palette });
    press("Lakes. 1 spot. Opens the folder.");
    press("Unnamed pond");
    expect(calls).toEqual(["openFolder f_lakes", "open d"]);
  });
});

describe("the list's other lines", () => {
  const BACKUP = "Your phone's backup holds your 5 spots and your photos, made smaller.";
  it("the backup line is said for all the spots, even when every one is in a folder", () => {
    mount({ spots: [spot("a", "Hope bar", "f_steel")], backupLine: BACKUP });
    expect(screen.getByTestId("spots-backup").textContent).toBe(BACKUP);
  });

  it("the Refresh banner is above the folders, not between a heading and its rows", () => {
    mount({ stale: true, spots: [spot("a", "Hope bar", "f_steel"), spot("d", "Unnamed pond", null, { weather: { at: "x" } as never })] });
    expect(screen.getByTestId("spots-stale").compareDocumentPosition(screen.getByTestId("spots-folders")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("no spot and no folder: the empty page alone, no Folders heading and no New folder", () => {
    const vm = spotsMenu([], { canAdd: true, canRefresh: false, folders: [] });
    render(<GestureHandlerRootView><SpotsScreen palette={LIGHT} vm={vm} onOpen={() => {}} onShow={() => {}} onAdd={() => {}} /></GestureHandlerRootView>);
    expect([screen.getByText("No spots yet") !== null, screen.queryByTestId("spots-folders")]).toEqual([true, null]);
  });
});

describe("an unreadable folders file", () => {
  it("is said, shows no folders and no New folder, and a long press on a spot offers no move", async () => {
    const calls = mount({ unreadable: true });
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["The folders could not be read, so folders are not shown."]);
    expect([screen.queryByTestId("spots-folders"), screen.queryByTestId("folder-new"), screen.queryByTestId("spots-loose-heading")]).toEqual([null, null, null]);
    expect(buttons().filter((b) => b?.includes("folder"))).toEqual([]);
    act(() => { fireEvent.mouseDown(screen.getByRole("button", { name: "Hope bar" }), { button: 0, buttons: 1 }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    expect([screen.queryByTestId("folder-pick"), calls]).toEqual([null, []]);
  });
});

describe("New folder", () => {
  it("one save at a time: a second tap while the first is writing makes one folder; a failed write keeps the form open with the sentence", async () => {
    let release: (v: string | null) => void = () => {};
    const calls = mount({ create: () => new Promise((r) => { release = r; }) });
    press("Make a new folder");
    fireEvent.change(screen.getByLabelText("Folder name"), { target: { value: "Rivers" } });
    act(() => { fireEvent.click(screen.getByTestId("folder-name-save")); });
    act(() => { fireEvent.click(screen.getByTestId("folder-name-save")); });
    expect([calls, screen.getByTestId("folder-name-save").getAttribute("aria-busy")]).toEqual([["create Rivers"], "true"]);
    await act(async () => { release("That change could not be saved. Nothing was lost."); });
    expect(screen.getByRole("alert").textContent).toBe("That change could not be saved. Nothing was lost.");
    expect(screen.getByTestId("folder-name-form")).toBeTruthy();
    expect((screen.getByLabelText("Folder name") as HTMLInputElement).value).toBe("Rivers");
  });

  it("opens the name form; an empty or taken name is refused in words and the form stays; a good name is created and closes it", async () => {
    const answers = ["A folder needs a name.", "There is already a folder called Lakes.", null];
    const calls = mount({ create: async () => answers.shift() ?? null });
    press("Make a new folder");
    expect(screen.getByRole("heading", { name: "New folder" }).textContent).toBe("New folder");
    const save = async (text: string) => {
      fireEvent.change(screen.getByLabelText("Folder name"), { target: { value: text } });
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    };
    await save("");
    expect(screen.getByRole("alert").textContent).toBe("A folder needs a name.");
    await save("Lakes");
    expect(screen.getByRole("alert").textContent).toBe("There is already a folder called Lakes.");
    await save("Rivers");
    expect(screen.queryByTestId("folder-name-form")).toBeNull();
    expect(calls).toEqual(["create ", "create Lakes", "create Rivers"]);
  });

  it("Cancel closes it and creates nothing", () => {
    const calls = mount();
    press("Make a new folder");
    press("Cancel");
    expect([screen.queryByTestId("folder-name-form"), calls]).toEqual([null, []]);
  });

  it("a change that could not be saved is said on the list", () => {
    mount({ said: "That change could not be saved. Nothing was lost." });
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["That change could not be saved. Nothing was lost."]);
  });
});

describe.each([["light", LIGHT], ["dark", DARK]] as const)("a folder's page (%s)", (_n, palette) => {
  it("its name and count, its spots as the list's rows, Back to the list", () => {
    const calls = mount({ open: "f_steel", palette });
    expect([screen.getByTestId("folder-title").textContent, screen.getByTestId("folder-count").textContent]).toEqual(["Steelhead", "2 spots"]);
    expect(buttons()).toEqual(["Back", "Folder menu", "Hope bar", "Show Hope bar on the map", "Crossing tailout", "Show Crossing tailout on the map"]);
    press("Show Crossing tailout on the map");
    press("Hope bar");
    press("Back");
    expect(calls).toEqual(["show b", "open a", "openFolder null"]);
  });

  it("the ⋯ menu: Rename folder, Move spots in, Delete folder with where its spots go", () => {
    mount({ open: "f_steel", palette });
    press("Folder menu");
    expect(screen.getAllByRole("menuitem").map((m) => m.getAttribute("aria-label"))).toEqual([
      "Rename folder", "Move spots in", "Delete folder. Its 2 spots move to Not in a folder."]);
  });
});

describe("a folder's page, its menu", () => {
  it("system back (Android's, the browser's) closes the menu first, then the folder to the list", () => {
    const open: (() => void)[] = [];
    const layers: BackLayers = { register: (c) => { open.push(c); return () => { open.splice(open.indexOf(c), 1); }; },
                                 back: () => { const c = open.at(-1); if (!c) return false; c(); return true; } };
    const calls = mount({ open: "f_steel", layers });
    expect(open).toHaveLength(1);                     // the folder page itself
    press("Folder menu");
    expect(open).toHaveLength(2);
    act(() => { layers.back(); });
    expect([screen.queryByRole("menuitem", { name: "Rename folder" }), calls]).toEqual([null, []]);
    act(() => { layers.back(); });
    expect(calls).toEqual(["openFolder null"]);
  });

  it("Delete asks first, says its spots stay in Not in a folder; Keep folder changes nothing; Delete folder removes it and goes back", () => {
    const calls = mount({ open: "f_steel" });
    press("Folder menu");
    menuItem("Delete folder. Its 2 spots move to Not in a folder.");
    expect(screen.getByRole("alert").textContent).toBe("Delete the folder Steelhead?");     // announced when it appears
    expect(screen.getByTestId("folder-confirm").textContent).toBe(
      "Delete the folder Steelhead?Only the folder is deleted. Its 2 spots stay and move to Not in a folder. No spot is deleted.Keep folderDelete folder");
    press("Keep folder");
    expect([screen.queryByTestId("folder-confirm"), calls]).toEqual([null, []]);
    press("Folder menu");
    menuItem("Delete folder. Its 2 spots move to Not in a folder.");
    press("Delete folder");
    expect(calls).toEqual(["openFolder null", "remove f_steel"]);
  });

  it("Rename starts from the folder's name, and a refused name stays open", async () => {
    const calls = mount({ open: "f_steel" });
    press("Folder menu");
    menuItem("Rename folder");
    const field = screen.getByLabelText("Folder name") as HTMLInputElement;
    expect(field.value).toBe("Steelhead");
    fireEvent.change(field, { target: { value: "Winter run" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect([calls, screen.queryByTestId("folder-name-form")]).toEqual([["rename f_steel Winter run"], null]);
  });

  it("Move spots in lists the spots not in it with where they are now; tick two, move them; nothing ticked moves nothing", () => {
    const calls = mount({ open: "f_steel" });
    press("Folder menu");
    menuItem("Move spots in");
    expect(screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-label"))).toEqual([
      "Silver pond. Now in Lakes", "Unnamed pond. Not in a folder", "Coquihalla run. Not in a folder"]);
    expect(screen.getByTestId("folder-move-in-go").textContent).toBe("Pick spots to move");
    act(() => { fireEvent.click(screen.getByTestId("move-in-c")); });
    act(() => { fireEvent.click(screen.getByTestId("move-in-e")); });
    expect(screen.getByTestId("folder-move-in-go").textContent).toBe("Move 2 spots in");
    act(() => { fireEvent.click(screen.getByTestId("folder-move-in-go")); });
    expect(calls).toEqual(["move c,e -> f_steel"]);
  });

  it("an empty folder says how to fill it", () => {
    mount({ open: "f_empty" });
    expect(screen.getByTestId("folder-empty").textContent).toBe("No spots in this folder yet.Tap the three dots, then Move spots in.");
    expect(screen.getByTestId("folder-count").textContent).toBe("0 spots");
  });

  it("every spot already in it: Move spots in says so", () => {
    mount({ open: "f_steel", spots: [spot("a", "Hope bar", "f_steel")] });
    press("Folder menu");
    menuItem("Move spots in");
    expect(screen.getByTestId("folder-move-in").textContent).toContain("Every spot is already in this folder.");
  });
});

describe("moving a spot from a row (long press)", () => {
  it("a long press on a spot in the list asks which folder (Not in a folder first); the pick moves it", async () => {
    const calls = mount();
    const row = screen.getByRole("button", { name: "Unnamed pond" });
    // a mouse held down on the row for longer than the press's long delay (450 ms; real timers: the responder reads them)
    act(() => { fireEvent.mouseDown(row, { button: 0, buttons: 1 }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    expect(screen.getByTestId("folder-pick")).toBeTruthy();
    expect(screen.getAllByRole("menuitem").map((m) => m.getAttribute("aria-label") ?? m.textContent)).toEqual([
      "Not in a folder", "Steelhead", "Lakes", "Kamloops trip"]);
    act(() => { fireEvent.click(screen.getByTestId("folder-pick-f_lakes")); });
    expect(calls).toEqual(["move d -> f_lakes"]);
    expect(screen.queryByTestId("folder-pick")).toBeNull();
  });
});

describe.each([["light", LIGHT], ["dark", DARK]] as const)("(T1838) the spots at one place, tapped on the map (%s)", (_n, palette) => {
  it("shows those spots alone, whatever folder they are in and whatever folder is open; a row opens, Show shows, Back leaves", () => {
    const calls: string[] = [];
    const [a, b] = [SPOTS[0]!, SPOTS[4]!];
    const page = placedSpots(SPOTS, [a.id, b.id]);
    render(
      <GestureHandlerRootView>
        <SpotsScreen palette={palette} vm={spotsMenu(SPOTS, { canAdd: true, canRefresh: false, folders: FOLDERS })}
                     page={folderPage(SPOTS, FOLDERS, "f_lakes")} placed={page} onLeavePlaced={() => calls.push("leave")}
                     onOpen={(id) => calls.push(`open ${id}`)} onShow={(id) => calls.push(`show ${id}`)} onAdd={() => {}} />
      </GestureHandlerRootView>);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["2 spots at this place"]);
    const names = page!.rows.map((r) => r.title);
    expect(buttons()).toEqual(["Back", names[0], `Show ${names[0]} on the map`, names[1], `Show ${names[1]} on the map`]);
    press(names[0]!);
    press(`Show ${names[1]} on the map`);
    press("Back");
    expect(calls).toEqual([`open ${a.id}`, `show ${b.id}`, "leave"]);
  });

  it("is no page for one spot (the other was deleted), nor for none", () => {
    expect([placedSpots(SPOTS, ["a", "gone"]), placedSpots(SPOTS, null)]).toEqual([null, null]);
  });
});
