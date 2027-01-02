/**
 * T35 render: the Methods and Licence tabs drawn from the FROZEN pages (fixtures/*.json and, for all six anglers of
 * vedder_1010, x5p1_1010 (a classified water: the class box, D17) and klmb_1010 (the not-yet-mapped box),
 * fixtures/licence_<id>.json — written by `UPDATE_REGS_FIXTURES=1` from buildRegsPage over the parity
 * store, never hand-edited). Components draw the VM: every word, option and key is core's. (T439: the line-for-line
 * "golden mounts" against golden.json's drawn lines are gone.)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LIC as LICW, METHODS, type LicenceVM, type MethodsVM, type RegsPage, type SheetKey, type Who } from "@app/core";
import { LIGHT } from "../theme";
import type { KeepActions } from "./LineText";
import { LicenceTab } from "./LicenceTab";
import { ReferenceFold } from "./ReferenceFold";
import { MethodsTab } from "./MethodsTab";
import { domLines } from "./testing/domLines";
import vedder615 from "./fixtures/vedder_615.json";
import bc1501 from "./fixtures/bc1_501.json";
import licences from "./fixtures/licence_vedder_1010.json";
import licencesX5p1 from "./fixtures/licence_x5p1_1010.json";
import licencesKlmb from "./fixtures/licence_klmb_1010.json";

afterEach(cleanup);

const LIC = licences as unknown as Record<string, LicenceVM>;
const LIC_X5P1 = licencesX5p1 as unknown as Record<string, LicenceVM>;
const LIC_KLMB = licencesKlmb as unknown as Record<string, LicenceVM>;
const whoOf = (k: string): Who => { const [age, residency] = k.split("|") as [Who["age"], Who["residency"]]; return { age, residency }; };
type Block = LicenceVM["blocks"][number];
const methodsOf = (f: unknown) => (f as RegsPage).methods as MethodsVM;
const ADULT: Who = { age: "adult", residency: "resident" };

function acts() {
  const sheets: SheetKey[] = [], books: number[] = [];
  const actions: KeepActions = { onSheet: (k) => sheets.push(k), onTab() {}, onBook: (p) => books.push(p) };
  return { sheets, books, actions };
}
function mountMethods(vm: MethodsVM, open = false) {
  const a = acts();
  render(<><MethodsTab vm={vm} palette={LIGHT} actions={a.actions} />
    {vm.reference && <ReferenceFold vm={vm.reference} palette={LIGHT} actions={a.actions} initiallyOpen={open} />}</>);
  return { ...a, lines: () => domLines(screen.getByTestId("methods-tab")) };
}
function mountLicence(vm: LicenceVM, who: Who = ADULT) {
  const a = acts(), whos: Who[] = [];
  render(<LicenceTab vm={vm} who={who} palette={LIGHT} actions={a.actions} onWho={(w) => whos.push(w)} />);
  return { ...a, whos, lines: () => domLines(screen.getByTestId("licence-tab")) };
}

/** (owner 2026-11-04) the guiding block is folded, closed by default: its lines are drawn once it is opened */
function openGuiding(): void {
  const fold = screen.queryByTestId("licence-guiding-fold");
  if (fold) fireEvent.click(within(fold).getByRole("button"));
}

describe("<MethodsTab>", () => {
  it("bc1_501: ✓ ways with their conditions, ✕ ways, the boat rule and its source", () => {
    const { sheets } = mountMethods(methodsOf(bc1501));
    expect(domLines(screen.getByTestId("methods-ways"))).toEqual(["Ways to fish", "Allowed",
      "✓ Angling (rod and line)", "• With a downrigger: attached to your line by a quick-release.", "• With a light: submerged, attached to the line, within 1 m of the hook.",
      "✓ Spear or bow. For fish that are not game fish, such as carp, suckers and northern pikeminnow.", "• Not for game fish, salmon or protected species.", "• Burbot allowed.",
      "✓ Crayfish traps", "• Release anything in the trap that isn’t a crayfish.", "Not allowed", "✕ Set lines", "✕ Nets", "✕ Snagging", "✕ Chumming",
      "Source B.C. Synopsis p.8 ↗ Who says so ›"]);
    // (T797) the Bella Coola's "No angling from powered boats" (p.43) leads the list: it was held and never drawn
    expect(domLines(screen.getByTestId("methods-boats"))).toEqual(["Boats", "No angling (from a powered boat)",
      "No powered boats — between the Goat Creek confluence and the Talchako River confluence", "Source B.C. Synopsis p.43 ↗ Who says so ›"]);
    fireEvent.click(within(screen.getByTestId("methods-boats")).getByRole("button", { name: "Who says so: the rules behind Boats" }));
    expect(sheets).toEqual(["srcs:boats"]);
  });

  it("(T395) the vessel restrictions: their own section under Methods — one row per kind opening its rule, then Boats", () => {
    const vm = methodsOf(bc1501);
    const a = acts();
    const boats = [{ kind: "unpowered", text: "No powered boats (in part)", rule: "r1" },
                   { kind: "speed", text: "Speed limit 8 km/h", rule: "r2" }] as unknown as RegsPage["boats"];
    render(<MethodsTab vm={vm} palette={LIGHT} actions={a.actions} boats={boats} />);
    const section = screen.getByTestId("methods-vessels");
    expect(domLines(section)).toEqual([METHODS.VESSELS, "No powered boats (in part)", "Speed limit 8 km/h", "Boats",
      "No angling (from a powered boat)",
      "No powered boats — between the Goat Creek confluence and the Talchako River confluence", "Source B.C. Synopsis p.43 ↗ Who says so ›"]);
    // under Methods: after its Ways to fish
    const ways = screen.getByTestId("methods-ways");
    expect(ways.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByTestId("boat:speed"));
    expect(a.sheets).toEqual(["rule:r2"]);
  });

  it("(T395) a closed day keeps the vessel restrictions under its sentence; none at all draws no section", () => {
    const a = acts();
    const boats = [{ kind: "towing", text: "No towing", rule: "r9" }] as unknown as RegsPage["boats"];
    render(<MethodsTab vm={methodsOf(vedder615)} palette={LIGHT} actions={a.actions} boats={boats} />);
    expect(domLines(screen.getByTestId("methods-tab"))).toEqual(["No fishing here until Jul 1.", METHODS.VESSELS, "No towing"]);
    cleanup();
    render(<MethodsTab vm={{ ...methodsOf(bc1501), boats: null }} palette={LIGHT} actions={a.actions} boats={[]} />);
    expect(screen.queryByTestId("methods-vessels")).toBeNull();
  });

  it("the Reference fold: closed by default (its body not drawn); a tap opens it — the five heads and Province ›", () => {
    mountMethods(methodsOf(bc1501));
    const summary = screen.getByTestId("methods-reference-summary");
    expect([domLines(summary), summary.getAttribute("aria-expanded")]).toEqual([["Reference Handling fish 21 rules that apply everywhere"], "false"]);
    expect(screen.queryByText("Gently, back in the water")).toBeNull();
    fireEvent.click(summary);
    expect(summary.getAttribute("aria-expanded")).toBe("true");
    const body = domLines(screen.getByTestId("methods-reference-body"));
    expect(["When you catch a fish", "When you release a fish", "When you keep a fish", "Carrying fish", "Never"].map((h) => body.includes(h))).toEqual([true, true, true, true, true]);
    expect(body[body.length - 1]).toBe("Source B.C. Synopsis p.8 ↗ p.10 ↗ Who says so ›");
    expect(screen.getByText("Gently, back in the water")).toBeTruthy();
  });

  it("the Reference fold's mark is the set's chevron: expand closed, collapse open", () => {
    mountMethods(methodsOf(bc1501));
    const summary = screen.getByTestId("methods-reference-summary");
    const marks = () => [within(summary).queryByTestId("icon-expand") !== null, within(summary).queryByTestId("icon-collapse") !== null];
    expect(marks()).toEqual([true, false]);
    fireEvent.click(summary);
    expect(marks()).toEqual([false, true]);
  });

  it("vedder_615 (closed): only the sentence", () => {
    const { lines } = mountMethods(methodsOf(vedder615));
    expect(lines()).toEqual(["No fishing here until Jul 1."]);
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("(owner wave A) an allowed Set lines way draws its set_line ⓘ, which opens gl:set_line", () => {
    const vm = methodsOf(bc1501), ways = vm.ways!;
    const allowed: MethodsVM = { ...vm, ways: { ...ways, list: [{ ...ways.list[0]!, items: [{ mark: "✓", name: "Set lines", notes: [], terms: ["set_line"] }] }] } };
    const { sheets } = mountMethods(allowed);
    expect(domLines(screen.getByTestId("methods-ways")).slice(0, 3)).toEqual(["Ways to fish", "Allowed", "✓ Set lines ⓘ"]);
    fireEvent.click(within(screen.getByTestId("methods-ways")).getByText("ⓘ"));
    expect(sheets).toEqual(["gl:set_line"]);
  });
});

describe("<LicenceTab>", () => {
  it("adult|resident: the question with one ⓘ (under_16), two radiogroups named by the VM, the checked options", () => {
    const { sheets } = mountLicence(LIC["adult|resident"]!);
    const who = within(screen.getByTestId("licence-who"));
    expect(domLines(screen.getByTestId("licence-who"))[0]).toBe("Who is fishing? ⓘ");
    fireEvent.click(who.getByText("ⓘ"));
    expect(sheets).toEqual(["gl:under_16"]);
    expect(who.getAllByRole("radiogroup").map((g) => g.getAttribute("aria-label"))).toEqual(["Who is fishing?", "Who is fishing?"]);
    expect(who.getAllByRole("radio").map((r) => `${r.textContent}=${r.getAttribute("aria-checked")}`)).toEqual([
      "16 or older=true", "Under 16=false", "B.C. resident=true", "Canadian, other province=false", "From outside Canada=false"]);
  });

  /** a card's rows, each row's parts as drawn */
  const rowsOf = (card: string) => within(screen.getByTestId(card)).getAllByTestId("need-item").map((r) =>
    ["need-name", "need-when", "need-price", "need-main-price"].map((id) => within(r).queryByTestId(id)?.textContent ?? null));

  it("(T2205) adult|resident: two cards, each row with its name, when, other prices and yearly price; no pages", () => {
    mountLicence(LIC["adult|resident"]!);
    expect(domLines(screen.getByTestId("licence-needs"))[0]).toBe("You need");
    expect(rowsOf("licence-needs")).toEqual([["Basic angling licence", null, "$11.43 a day · $22.86 for 8 days", "$41.15\na year"]]);
    expect(domLines(screen.getByTestId("licence-only-if"))[0]).toBe("Also, only if…");
    const only = rowsOf("licence-only-if");
    expect(only.find((r) => r[0]!.startsWith("Steelhead"))).toEqual(["Steelhead Conservation Surcharge Stamp\u00a0ⓘ", "You fish for steelhead, even to release them", null, "$28.57\na year"]);
    expect(only.find((r) => r[0]!.includes("salmon"))!.slice(1)).toEqual(["You keep salmon (not kokanee)", null, "$17.14\na year"]);
    expect(within(screen.getByTestId("licence-tab")).getAllByRole("link").map((e) => e.textContent)).toEqual(["Get a licence or see today’s prices ↗"]);   // (T2144) the one link: where to buy it
  });

  it("(owner 2026-11-04: licence sources sheet removed) no angler of any licence fixture draws a sources line or a \"Source\" button", () => {
    for (const [id, all] of [["vedder_1010", LIC], ["x5p1_1010", LIC_X5P1], ["klmb_1010", LIC_KLMB]] as const) {
      for (const [k, vm] of Object.entries(all)) {
        const { lines, sheets } = mountLicence(vm, whoOf(k));
        openGuiding();
        const tab = within(screen.getByTestId("licence-tab"));
        const buttons = tab.queryAllByRole("button").map((b) => b.textContent ?? "");
        expect([id, k, screen.queryByTestId("regs-src"), buttons.filter((t) => /^Source|›$/.test(t.trim())),
          lines().filter((l) => /(^| )Sources?( |$)|›$/.test(l))]).toEqual([id, k, null, [], []]);
        for (const b of tab.queryAllByRole("button")) fireEvent.click(b);
        expect([id, k, sheets.filter((s) => s.startsWith("licsrc:"))]).toEqual([id, k, []]);
        cleanup();
      }
    }
  });

  it("a pick hands up the whole angler: Under 16 keeps the residency; From outside Canada keeps the age", () => {
    const { whos } = mountLicence(LIC["adult|resident"]!);
    fireEvent.click(screen.getByRole("radio", { name: "Under 16" }));
    fireEvent.click(screen.getByRole("radio", { name: "From outside Canada" }));
    expect(whos).toEqual([{ age: "u16", residency: "resident" }, { age: "adult", residency: "non_resident_alien" }]);
  });

  it("(T2205) u16|non_resident: the two ways are two rows, said once; no box before them, no 'Also, only if…'", () => {
    mountLicence(LIC["u16|non_resident"]!, { age: "u16", residency: "non_resident" });
    expect(screen.queryByTestId("licence-classbox")).toBeNull();
    const rows = rowsOf("licence-needs");
    expect(rows.map((r) => r[0])).toEqual(["Nothing, if you fish with a licensed adult (16 or older)", "Basic angling licence"]);
    expect(rows[0]![1]).toBe("Fish with someone 16 or older who holds what this fishing needs (Basic angling licence). What you keep counts toward their limit.");
    expect(rows[1]![1]).toBe("Or, for your own limit: what a 16+ angler buys");
    expect(screen.queryByText("Also, only if…")).toBeNull();
  });

  it("(T2205) u16|non_resident on a Classified Water: what they buy for their own limit is a line a document, each with its price", () => {
    mountLicence(LIC_X5P1["u16|non_resident"]!, { age: "u16", residency: "non_resident" });
    const row = screen.getAllByTestId("need-item")[1]!;
    expect(within(row).getByTestId("need-name").textContent).toBe("Or, for your own limit: what a 16+ angler buys");
    expect(within(row).getAllByTestId("need-each").map((e) => e.textContent)).toEqual([
      "Basic angling licence\n$62.87 a year · $22.86 a day · $41.15 for 8 days", "Classified Waters Licence\n$22.86 a day"]);
  });

  it("(T2205) a row with a fish of its own draws its picture, where the app has one; a row without draws none", () => {
    const images = { ST: [{ thumb: { uri: "st.webp" }, full: { uri: "st.webp" } }] };
    render(<LicenceTab vm={LIC["adult|resident"]!} who={ADULT} palette={LIGHT} actions={acts().actions} onWho={() => {}} images={images} />);
    expect(screen.getAllByTestId("need-item").filter((r) => within(r).queryByTestId("need-fish")).map((r) => within(r).getByTestId("need-name").textContent)).toEqual(["Steelhead Conservation Surcharge Stamp\u00a0ⓘ"]);
  });

  it("(T2205) every fish a licence row names has a picture in the app", () => {
    const has = readFileSync(join(__dirname, "../../../../apps/mobile/src/fishImages.generated.ts"), "utf8");
    const fish = [LIC, LIC_X5P1, LIC_KLMB].flatMap((all) => Object.values(all)).flatMap((vm) => vm.blocks)
      .flatMap((b) => b.cls === "needs" ? [...b.items, ...(b.onlyIf?.items ?? [])] : []).flatMap((i) => i.fish ?? []);
    expect(new Set(fish)).toEqual(new Set(["ST", "WSG", "CH", "RB"]));
    expect(fish.filter((f) => !has.includes(`"${f}":`))).toEqual([]);
  });

  // MUTATION: fold every angler's terms -> a visitor is not told of the 8-day limit before a press
  it("(T2205) a visitor's limits are open with no press; a resident's terms stand behind a closed line", () => {
    const book = (who: string) => { mountLicence(LIC_X5P1[who]!, whoOf(who)); const card = within(screen.getByTestId("licence-needs"));
      const got = [card.queryAllByTestId("need-book-fold").length, card.queryAllByTestId("need-book-term").length > 0]; cleanup(); return got; };
    expect([book("adult|non_resident"), book("adult|non_resident_alien"), book("u16|non_resident")]).toEqual([[0, true], [0, true], [0, true]]);
    expect(book("adult|resident")[0]).toBeGreaterThan(0);
    expect(book("adult|resident")[1]).toBe(false);
  });

  it("(T2205) the paper licence line stands in the \"Also, only if…\" card", () => {
    mountLicence(LIC["adult|resident"]!);
    expect(within(screen.getByTestId("licence-only-if")).getByTestId("note:paper").textContent).toContain("Carry your paper licence");
  });

  it("(T2205) a narrow window: the yearly price goes under the name, before the others; none is lost", () => {
    const width = (w: number) => {
      Object.defineProperty(document.documentElement, "clientWidth", { value: w, configurable: true });
      Object.defineProperty(window, "innerWidth", { value: w, configurable: true });
      act(() => { window.dispatchEvent(new Event("resize")); });
    };
    const was = document.documentElement.clientWidth;
    width(240);
    try {
      mountLicence(LIC["adult|resident"]!);
      expect(rowsOf("licence-needs")[0]).toEqual(["Basic angling licence", null, "$41.15 a year · $11.43 a day · $22.86 for 8 days", null]);
    } finally { cleanup(); width(was); }
  });

  it("(owner 2026-11-04) guiding is folded, closed: its summary shows, its cards only once opened", () => {
    const vm = Object.values(LIC).find((v) => JSON.stringify(v).includes("lostlist lopen"))!;
    const { lines } = mountLicence(vm);
    const fold = screen.getByTestId("licence-guiding-fold");
    expect(within(fold).getByRole("button").getAttribute("aria-expanded")).toBe("false");
    expect(lines().some((l) => /angling guide licence/.test(l))).toBe(false);
    openGuiding();
    expect(lines().some((l) => /angling guide licence/.test(l))).toBe(true);
  });

  it("(D17, T2205) x5p1_1010: the class, its period and unit are said once, on the row of the licence (owner 2026-11-04)", () => {
    mountLicence(LIC_X5P1["adult|resident"]!);
    expect(rowsOf("licence-needs")[1]).toEqual(["Classified Waters Licence\u00a0ⓘ", "Classified (Class II) whenever this water is open. Licence unit: Elk River.", null, "$17.15\na year"]);
    expect(screen.queryByTestId("licence-classbox")).toBeNull();
    expect(within(screen.getByTestId("licence-answer")).queryByRole("button", { name: "Source" })).toBeNull();
  });

  it("(T670 G7, RULINGS Li13) x5p1_1010 (the Elk, Class II): the licence item draws its p.7 term in the book's words, per angler", () => {
    const termsOf = (k: string) => {
      mountLicence(LIC_X5P1[k]!, whoOf(k));
      const folds = within(screen.getByTestId("licence-needs")).queryAllByTestId("need-book-fold").map((f) => within(f).getByRole("button"));
      for (const f of folds) fireEvent.click(f);
      const got = within(screen.getByTestId("licence-needs")).queryAllByTestId("need-book").map((b) => domLines(b));
      cleanup();
      return got;
    };
    // Li13b: the basic licence item carries the p.5 reduced-fee sentences (T1674: also 65 and over; T2140: who needs none) for a B.C. resident adult; the classified item its p.7 term.
    // (T2205) a resident's stand behind closed lines, which name them; a visitor's, which limits the licence, is open under its heading
    expect(termsOf("adult|resident")).toEqual([[
      "If you are a resident of B.C. and disabled: You may qualify for a basic freshwater angling licence at the reduced fee of $1.14.",
      "If you are a resident of B.C. and 65 or over: You may buy the annual licence for $5.71.",
      "A person registered under the Indian Act who lives in B.C. needs no licence or stamp to fish here."], [
      "If you are a B.C. resident: Your Classified Waters Licence permits you to angle in all classifed waters throughout the licence year. This means you can fish on any Class I or Class II water in the province during the year."]]);
    expect(termsOf("adult|non_resident")).toEqual([["From the B.C. Synopsis:",
      "If you are a NON-GUIDED “Non-Resident” or NON-GUIDED “Non-Resident Alien”: Your Classified Waters Licence for Class I or Class II waters is sold on a per day basis and is date and water-specific. Although anglers may purchase as many Classified Waters Licences as they wish, each licence may not exceed 8 consecutive days."]]);
    // a water that is not classified (the Vedder) carries no Classified term: the only book text on any other fixture is the Li13b fee lines, resident adult only
    const FEES = ["If you are a resident of B.C. and disabled: You may qualify for a basic freshwater angling licence at the reduced fee of $1.14.",
      "If you are a resident of B.C. and 65 or over: You may buy the annual licence for $5.71.",
      "A person registered under the Indian Act who lives in B.C. needs no licence or stamp to fish here."];   // (T2140) p.5: no licence
    const bookOf = (vm: typeof LIC[string]) => vm.blocks.flatMap((b) => b.cls === "needs" ? b.items.flatMap((i) => i.book) : []);
    expect(Object.values(LIC).flatMap(bookOf).filter((t) => !FEES.includes(t))).toEqual([]);
    expect(Object.entries(LIC).filter(([, vm]) => bookOf(vm).length).map(([k]) => k)).toEqual(["adult|resident"]);
  });

  it("klmb_1010: the not-yet-mapped box — its label, what the part says, the note", () => {
    mountLicence(LIC_KLMB["adult|resident"]!);
    const lines = domLines(screen.getByTestId("licence-answer"));
    const at = lines.indexOf("In one part of this water");
    expect(lines.slice(at, at + 3)).toEqual(["In one part of this water",
      "In the south end, within the Creston Valley Wildlife Management Area, you need a Creston Valley Wildlife Management Area permit to fish.",
      "The map does not show that part yet. The rule above is only for that part."]);
  });

  it("flag, scope note (no Source: owner 2026-11-04), muted: no golden state draws them — core's own words, placed as VM blocks", () => {
    const vm = LIC_X5P1["adult|resident"]!;
    const extra: Block[] = [{ cls: "flag", text: LICW.CONTESTED }, { cls: "scopenote", text: LICW.EXEMPT_FROM("Basic angling licence") },
      { cls: "muted", text: LICW.NOTHING }];
    mountLicence({ ...vm, blocks: [...extra, ...vm.blocks.slice(1)] });
    expect(domLines(screen.getByTestId("licence-notes"))).toEqual([
      "? Part of this water is also marked “not a Classified Water”. Check where you fish.", "You do not need: Basic angling licence.",
      "This angler needs nothing here."]);
    expect(within(screen.getByTestId("licence-answer")).queryByRole("button", { name: "Source" })).toBeNull();
  });

  it("(T789 G8) From outside Canada: each closure to the non-resident alien is its own plain note, in the stored words, before the list", () => {
    const SEDAN = "Angling closed to non-guided non-resident aliens, Jul 1-Dec 31, on Saturdays and Sundays — between the Shegunia River confluence and the Sedan Creek confluence";
    const GLACIER = "Angling closed to non-resident aliens, Aug 15-Oct 31 — from the lake to Glacier Creek";
    const alien: Who = { age: "adult", residency: "non_resident_alien" };
    const vm = LIC_X5P1["adult|non_resident_alien"]!;
    // where core's buildLicence puts them (licence.test.ts "T789 G8"): after the designation boxes, before "You need"
    const notes: Block[] = [{ cls: "scopenote", text: SEDAN }, { cls: "scopenote", text: GLACIER }];
    mountLicence({ ...vm, blocks: [vm.blocks[0]!, ...notes, ...vm.blocks.slice(1)] }, alien);
    const lines = domLines(screen.getByTestId("licence-answer"));
    const at = lines.indexOf(SEDAN);
    expect(at).toBe(0);
    expect(lines.slice(at, at + 3)).toEqual([SEDAN, GLACIER, LICW.YOU_NEED]);
    expect(within(screen.getByTestId("licence-answer")).queryByTestId("st:contested")).toBeNull();
  });

  it("(T973, owner 13:22) a carried unit's why: a fold on its row, closed until pressed; no other row has one", () => {
    const WHY = "Stellako River’s Class II covers its tributaries. Endako River has its own line in the B.C. Synopsis without Classified Waters, so it may not apply here. Check with a CO.";
    const vm = LIC_X5P1["adult|resident"]!;
    const needs = vm.blocks.find((b) => b.cls === "needs") as Extract<Block, { cls: "needs" }>;
    const items = [{ ...needs.items[0]!, why: WHY }, ...needs.items.slice(1)];
    mountLicence({ ...vm, blocks: vm.blocks.map((b) => b === needs ? { ...needs, items } : b) });
    const box = screen.getByTestId("licence-answer");
    expect(within(box).getAllByTestId("licence-why-fold")).toHaveLength(1);
    expect(within(box).queryByTestId("licence-why")).toBeNull();
    const fold = within(box).getByRole("button", { name: LICW.MAY_WHY_FOLD });
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(fold);
    expect(within(box).getByTestId("licence-why").textContent).toBe(WHY);
  });

  it("(T1940, q-words-97) where the class comes from: a closed line on its row; a tap opens the words and the law's link", () => {
    const LAW = "The book’s line for this river has no class. B.C.’s law counts creeks and rivers that flow into a classified river.";
    const vm = LIC_X5P1["adult|resident"]!;
    const needs = vm.blocks.find((b) => b.cls === "needs") as Extract<Block, { cls: "needs" }>;
    const items = [{ ...needs.items[0]!, law: LAW }, ...needs.items.slice(1)];
    mountLicence({ ...vm, blocks: vm.blocks.map((b) => b === needs ? { ...needs, items } : b) });
    const box = screen.getByTestId("licence-answer");
    expect(within(box).getAllByTestId("licence-law-fold")).toHaveLength(1);
    expect(within(box).queryByTestId("licence-law")).toBeNull();
    const fold = within(box).getByRole("button", { name: "Where the class comes from" });
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(fold);
    expect(within(box).getByTestId("licence-law").textContent).toBe(LAW);
    expect(domLines(within(box).getByTestId("licence-law-source"))).toEqual(["Source B.C. fishing law, Schedule A ↗"]);
    expect(within(box).getByRole("link", { name: "B.C. fishing law, Schedule A ↗" })).toBeTruthy();
  });

  it("vedder_615 (closed): no Licence section at all (owner 2026-11-04; the prototype drew only its heading, D16 a)", () => {
    expect((vedder615 as unknown as RegsPage).licence).toBeNull();
  });

});
