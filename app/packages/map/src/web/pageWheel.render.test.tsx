/** (T2105, owner 2026-12-28) The wheel over a map in a page that scrolls is the page's; with Ctrl it is the map's; any other map keeps the plain wheel. */
import { afterEach, expect, it } from "vitest";
import { leaveWheelToPage } from "./pageWheel";

const heard: number[] = [];
afterEach(() => { heard.length = 0; document.body.innerHTML = ""; });

/** a map's box in a page, and GL's own listener on a box inside it */
function over(scrolls: boolean) {
  const page = document.body.appendChild(document.createElement("div")), host = page.appendChild(document.createElement("div"));
  page.style.overflowY = "auto";
  Object.defineProperty(page, "clientHeight", { value: 500 });
  Object.defineProperty(page, "scrollHeight", { value: scrolls ? 1500 : 500 });
  const inner = host.appendChild(document.createElement("div"));
  inner.addEventListener("wheel", (e) => { heard.push(e.deltaY); e.preventDefault(); });
  const off = leaveWheelToPage(host);
  const wheel = (deltaY: number, ctrlKey = false) => {
    const e = new WheelEvent("wheel", { deltaY, ctrlKey, bubbles: true, cancelable: true });
    inner.dispatchEvent(e);
    return e.defaultPrevented;
  };
  return { wheel, off };
}

it("in a page that scrolls: the plain wheel moves the page, Ctrl and wheel zooms the map", () => {
  const { wheel, off } = over(true);
  expect([wheel(100), wheel(-100), wheel(-7, true)]).toEqual([false, false, true]);
  expect(heard).toEqual([-7]);
  off();
  expect(wheel(3)).toBe(true);
});

it("a map with no such page under it zooms with the plain wheel", () => {
  expect(over(false).wheel(100)).toBe(true);
  expect(heard).toEqual([100]);
});
