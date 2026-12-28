/** (T2060) today's line and the gauge's mark are a picture, so a browser add-on that darkens a page can turn them light. */
import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { InkMark } from "./InkMark";
import { LIGHT } from "./theme";

afterEach(cleanup);

it("the mark is a small picture in the ink colour, and no dark background", () => {
  const { container } = render(<InkMark palette={LIGHT} height={18} />);
  expect([container.querySelector("rect")!.getAttribute("fill"), [...container.querySelectorAll<HTMLElement>("*")].filter((e) => e.style.backgroundColor)])
    .toEqual([LIGHT.ink, []]);
});
