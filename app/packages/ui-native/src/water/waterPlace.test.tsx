/**
 * (0.12.1) EACH PUBLISHER OWNS ITS ENTRY: with two water views mounted (the stack) the newest one's place shows, and an unmount removes
 * only its own entry, whatever order the views leave in.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useWaterPlace, usePublishWaterPlace } from "./waterPlace";

function View({ place }: { place: string | null }) { usePublishWaterPlace(place); return null; }
function Bar() { const p = useWaterPlace(); return <span data-testid="p">{p ?? "none"}</span>; }
const shown = () => screen.getByTestId("p").textContent;

afterEach(cleanup);

describe("waterPlace", () => {
  it("the newest mounted publisher wins, and the older one's unmount leaves it alone", () => {
    render(<Bar />);
    const a = render(<View place="Place A" />);
    expect(shown()).toBe("Place A");
    const b = render(<View place="Place B" />);
    expect(shown()).toBe("Place B");
    a.unmount();                       // the older view leaves: B stays
    expect(shown()).toBe("Place B");
    b.unmount();
    expect(shown()).toBe("none");
  });
  it("the newer view leaving gives the place back to the older one", () => {
    render(<Bar />);
    render(<View place="Place A" />);
    const b = render(<View place="Place B" />);
    expect(shown()).toBe("Place B");
    b.unmount();
    expect(shown()).toBe("Place A");
  });
  it("a changed place updates its own entry and keeps its order", () => {
    render(<Bar />);
    const a = render(<View place="Place A" />);
    render(<View place="Place B" />);
    a.rerender(<View place="Place A2" />);
    expect(shown()).toBe("Place B");
    act(() => { a.unmount(); });
    expect(shown()).toBe("Place B");
  });
});
