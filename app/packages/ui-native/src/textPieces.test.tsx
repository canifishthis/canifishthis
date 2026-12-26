/** (T2034) No text on the website has a neighbour in its element, so new words show on a page the browser has translated. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { Text } from "./Text";

afterEach(cleanup);

/** A browser's translator: every text is taken out and a new one, in two `font` elements, put in its place. */
function translate(root: Element) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), texts: globalThis.Text[] = [];
  while (walk.nextNode()) texts.push(walk.currentNode as globalThis.Text);
  for (const t of texts) {
    const outer = document.createElement("font"), inner = document.createElement("font");
    inner.append(`<${t.data}>`);
    outer.append(inner);
    t.replaceWith(outer);
  }
}
const T = ({ children }: { children?: ReactNode }) => <Text testID="t">{children}</Text>;
const shown = () => screen.getByTestId("t").textContent;
/** `before` drawn, translated, then `after` drawn over it */
const change = (before: ReactNode, after: ReactNode) => {
  const r = render(<T>{before}</T>);
  translate(r.container);
  r.rerender(<T>{after}</T>);
  const got = shown();
  r.unmount();
  return got;
};
const price = (p: string, more: boolean) => <>{"\n"}{p}{more && <> <Text>i</Text></>}</>;

describe("(T2034) a page the browser translated", () => {
  it("words of several pieces are the new ones (the licence price kept the last person's)", () => {
    expect(change(["\n", "$41.15"], ["\n", "$91.44"])).toBe("\n$91.44");
    expect(change(["Normal", null], ["A big fall expected", null])).toBe("A big fall expected");
    expect(change([1, " of ", 2], [3, " of ", 4])).toBe("3 of 4");
  });
  it("beside another element, and in a fragment, too; what did not change stays translated", () => {
    expect(change(["Closed ", <Text key="s">all year</Text>], ["Open ", <Text key="s">all year</Text>])).toBe("Open <all year>");
    expect(change(price("$41.15", true), price("$91.44", true))).toBe("\n$91.44< ><i>");
  });
  it("a piece that comes or goes does not stop the page (it threw: the screen's \"hit a problem\")", () => {
    expect(change(price("One hook", true), price("One fly", false))).toBe("\nOne fly");
    expect(change(price("One fly", false), price("One hook", true))).toBe("\nOne hook i");
    expect(change(["a", <Text key="b">b</Text>], "c")).toBe("c");
    expect(change("c", ["a", <Text key="b">b</Text>])).toBe("ab");
  });
});

describe("(T2061) two quick taps on a translated page", () => {
  /** the translator's answer for the words it was sent, put where they stood, however late */
  const send = (root: Element) => {
    const t = document.createTreeWalker(root, NodeFilter.SHOW_TEXT).nextNode() as globalThis.Text, from = t.parentElement!, words = t.data;
    return () => { const f = document.createElement("font"); f.append(`<${words}>`); from.replaceChildren(f); };
  };
  it("the first translation's own late answer is lost too, and the next tap does not stop the page", () => {
    const r = render(<T>$41.15</T>);
    document.documentElement.classList.add("translated-ltr");
    try {
      const late = send(screen.getByTestId("t"));
      r.rerender(<T>$62.87</T>);
      late();
      expect(shown()).toBe("$62.87");
      r.rerender(<T>$91.44</T>);
      expect(shown()).toBe("$91.44");
    } finally { document.documentElement.classList.remove("translated-ltr"); }
  });
  const twice = (draw: (p: string) => ReactNode, mark: string | null) => {
    if (mark) document.documentElement.classList.add(mark);
    try {
      const r = render(<T>{draw("$41.15")}</T>);
      r.rerender(<T>{draw("$62.87")}</T>);
      const late = send(screen.getByTestId("t"));
      r.rerender(<T>{draw("$91.44")}</T>);
      late();
      const got = shown();
      r.unmount();
      return got;
    } finally { if (mark) document.documentElement.classList.remove(mark); }
  };
  it("the late answer for the words in between never covers the right ones", () => {
    const one = (p: string) => p, joined = (p: string) => [p, " a year"], beside = (p: string) => [p, <Text key="i">i</Text>];
    expect([one, joined, beside].map((d) => twice(d, "translated-ltr"))).toEqual(["$91.44", "$91.44 a year", "$91.44i"]);
    expect(twice(one, "translated-rtl")).toBe("$91.44");
    expect(twice(one, null)).toBe("<$62.87>");                 // the control: without the mark the test does see the fault
  });
});

describe("(T2034) what is drawn", () => {
  const html = (c: ReactNode) => { const r = render(<T>{c}</T>); const h = screen.getByTestId("t").innerHTML; r.unmount(); return h; };
  it("words alone are one text with nothing around it; beside an element they get a span", () => {
    expect([html("a"), html(["a", " ", 3]), html(5), html(null), html(["a", false])]).toEqual(["a", "a 3", "5", "", "a"]);
    expect(html(["a", " b", <b key="b">c</b>, " d"])).toBe("<span>a b</span><b>c</b><span> d</span>");
  });
});
