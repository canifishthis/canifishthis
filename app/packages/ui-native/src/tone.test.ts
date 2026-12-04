/** (T1401) Every tone name is one palette colour, in every theme. */
import { describe, expect, it } from "vitest";
import { paletteFor } from "./theme";
import { toneColour } from "./tone";

describe("toneColour", () => {
  it.each(["light", "dark", "cvd"])("%s: each tone is the palette colour it replaced", (theme) => {
    const p = paletteFor(theme);
    expect({
      closed: toneColour(p, "closed"), restricted: toneColour(p, "restricted"), ink: toneColour(p, "ink"), sub: toneColour(p, "sub"),
      line2: toneColour(p, "line2"), error: toneColour(p, "error"), salmonOpen: toneColour(p, "salmonOpen"),
      salmonRelease: toneColour(p, "salmonRelease"), salmonClosed: toneColour(p, "salmonClosed"),
    }).toEqual({
      closed: p.closed, restricted: p.restricted, ink: p.ink, sub: p.sub, line2: p.line2, error: p.closed,
      salmonOpen: p.salmon.open, salmonRelease: p.salmon.release, salmonClosed: p.salmon.closed,
    });
  });
});
