/**
 * (T1428 follow-up) the painted fish is a data URI: the SEO build's prerendered water page keeps its place and draws no
 * picture (it went inline into every water page, over T196's 16 KB p95 budget); the app draws the picture.
 */
import { afterEach, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setPrerenderAnswers } from "@app/ui";
import { SwitchFish } from "../../packages/ui-native/src/SwitchFish";

afterEach(() => setPrerenderAnswers(null));

it("the app draws the painted fish", () => {
  expect(renderToStaticMarkup(h(SwitchFish, { kind: "salmon" }))).toContain("data:image/png");
});

it("the SEO prerender keeps the picture's place and inlines nothing", () => {
  setPrerenderAnswers({ answers: new Map(), asked: new Map() });
  const html = renderToStaticMarkup(h(SwitchFish, { kind: "game" }));
  expect(html).not.toContain("data:image");
  expect(html).toMatch(/width:32px/);
});
