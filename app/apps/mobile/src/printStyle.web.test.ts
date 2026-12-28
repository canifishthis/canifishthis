/**
 * (T1674, r2-web-9) The web's print style is in the page's head, holds only for paper, and gives the open water the width
 * it has on screen (its year bars are drawn for that width). What a printed sheet looks like was checked by eye on PDFs of
 * the Chilliwack River's Rules, Conditions and Facts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { addPrintStyle } from "./printStyle.web";

afterEach(() => { document.getElementById("print-style")?.remove(); document.body.innerHTML = ""; document.documentElement.removeAttribute("style"); });

describe("(T1674) the browser's print style", () => {
  it("is one style in the head, all of it for paper only", () => {
    addPrintStyle();
    expect(document.head.querySelectorAll("#print-style")).toHaveLength(1);
    const css = document.getElementById("print-style")!.textContent!;
    expect(css.startsWith("@media print {")).toBe(true);
    expect(css.split("@media")).toHaveLength(2);
    expect(css.trimEnd().endsWith("}\n}")).toBe(true);
  });
  // MUTATION: drop the listener -> a wide sheet stretches the page and a year bar ends before its month letters
  it("printing keeps the open water at its width on screen; with no water open it sets nothing", () => {
    addPrintStyle();
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.documentElement.style.getPropertyValue("--print-width")).toBe("");
    document.body.innerHTML = '<div id="root"><div data-testid="water-frame"></div></div>';
    Object.defineProperty(document.querySelector("[data-testid=water-frame]"), "offsetWidth", { value: 520 });
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.documentElement.style.getPropertyValue("--print-width")).toBe("520px");
  });
  // MUTATION: drop the rule for what stands beside #root -> an open sheet is on every page, over the rules
  it("(T2017) with a water open a sheet beside #root is left off the paper; with none open it stays", () => {
    addPrintStyle();
    const rule = document.getElementById("print-style")!.textContent!.split("\n").find((l) => l.startsWith("body:has("))!;
    const [which, what] = [rule.slice(0, rule.indexOf(" {")), rule.slice(rule.indexOf("{"))];
    expect(what).toBe("{ display: none !important; }");
    const left = (water: string) => {
      document.body.innerHTML = `<div id="root">${water}</div><div id="sheet"><div role="dialog">Kokanee</div></div>`;
      return [...document.querySelectorAll(which)].map((e) => e.id);
    };
    expect(left('<div data-testid="water-frame">Vedder River</div>')).toEqual(["sheet"]);
    expect(left("the map")).toEqual([]);
  });
});
