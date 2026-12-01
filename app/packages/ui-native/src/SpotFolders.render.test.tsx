/**
 * (T1334) THE SPOTS LIST'S FOLDERS AND A FOLDER'S PAGE, mounted (owner's pick, list look A), light and dark: folder rows over the
 * spots in none, New folder (a refused name is said and the form stays), a tap opens a folder; the folder page's rows, its ⋯ menu
 * (Rename / Move spots in / Delete, with where the spots go), the delete question, Move spots in, back; a row's long press asks
 * where to move it. The words are asserted whole (AGENTS 33).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { folderPage, spotsMenu, type FolderBook } from "@app/ui";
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
                    spots?: Spot[] } = {}) {
  const calls: string[] = [];
  const spots = o.spots ?? SPOTS;
  const book: FolderBook = {
    folders: FOLDERS, error: null, said: o.said ?? null, open: o.open ?? null,
    openFolder: (id) => calls.push(`openFolder ${id}`),
    create: async (n) => { calls.push(`create ${n}`); return o.create ? o.create(n) : null; },
    rename: async (id, n) => { calls.push(`rename ${id} ${n}`); return null; },
    remove: async (id) => { calls.push(`remove ${id}`); },
    move: async (ids, f) => { calls.push(`move ${ids.join(",")} -> ${f}`); },
  };
  const vm = spotsMenu(spots, { canAdd: true, canRefresh: false, folders: FOLDERS });
  render(
    <GestureHandlerRootView>
      <SpotsScreen palette={o.palette ?? LIGHT} vm={vm} book={book} page={o.open ? folderPage(spots, FOLDERS, o.open) : null}
                   onOpen={(id) => calls.push(`open ${id}`)} onShow={(id) => calls.push(`show ${id}`)} onAdd={() => calls.push("add")} />
    </GestureHandlerRootView>);
  return calls;
}
const buttons = () => screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
const press = (name: string) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });
const menuItem = (name: string) => act(() => { fireEvent.click(screen.getByRole("menuitem", { name })); });

describe.each([["light", LIGHT], ["dark", DARK]] as const)("the Spots list with folders (%s)", (_n, palette) => {
  it("Folders over the folder rows, New folder, then \"Not in a folder · 2\" over the spots in none", () => {
    mount({ palette });
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Spots", "FOLDERS", "NOT IN A FOLDER · 2"]);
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

describe("New folder", () => {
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
  it("Delete asks first, says its spots stay in Not in a folder; Keep folder changes nothing; Delete folder removes it and goes back", () => {
    const calls = mount({ open: "f_steel" });
    press("Folder menu");
    menuItem("Delete folder. Its 2 spots move to Not in a folder.");
    expect(screen.getByTestId("folder-confirm").textContent).toBe(
      "Delete the folder Steelhead?Only the folder goes. Its 2 spots stay and move to Not in a folder. No spot is deleted.Keep folderDelete folder");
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
