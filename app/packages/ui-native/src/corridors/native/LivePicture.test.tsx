/** (T1411, W46) THE SAVE WINDOW'S PICTURE, failed branch: when the live picture reports it failed, the box says the whole
 *  sentence (never a blank). The live map is a stub that hands its `onFailed` to the test. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { CORRIDOR_SAVE_WORDS } from "@app/core/corridor-save";
import { LIGHT } from "../../theme";

let fail: () => void = () => {};
let drawn: () => void = () => {};
let idle: () => void = () => {};
vi.mock("@app/map/corridor-picture", () => ({
  CorridorPicture: (p: { onFailed: () => void; onDrawn: () => void; onIdle: () => void }) => {
    fail = p.onFailed; drawn = p.onDrawn; idle = p.onIdle; return null;
  },
}));
const reported = vi.hoisted(() => ({ list: [] as Error[] }));
const net = vi.hoisted(() => ({ online: true, subs: new Set<(o: boolean) => void>() }));
vi.mock("../../connectivity", () => ({ connectivity: {
  watches: true, probeWhileUp: true, online: () => net.online,
  subscribe: (on: (o: boolean) => void) => { net.subs.add(on); return () => net.subs.delete(on); },
} }));
vi.mock("@app/core", async (orig) => ({ ...(await orig<typeof import("@app/core")>()), reportFailure: (e: Error) => { reported.list.push(e); } }));
import { PICTURE_WAIT_MS } from "@app/core/corridor-save";
import { LivePicture } from "./LivePicture";

afterEach(() => { cleanup(); vi.useRealTimers(); reported.list = []; net.online = true; });

describe("(T1411) LivePicture failed branch", () => {
  for (const detail of ["standard", "closeup"] as const) {
    it(`${detail}: shows the whole failed sentence once the picture fails, and not before`, () => {
      render(<LivePicture at={[-123, 49.7]} detail={detail} palette={LIGHT} />);
      expect(screen.queryByTestId(`corridor-picture-${detail}-failed`)).toBeNull();
      act(() => fail());
      const box = screen.getByTestId(`corridor-picture-${detail}-failed`);
      expect(box.textContent).toBe(CORRIDOR_SAVE_WORDS.pictureFailed);
      expect(CORRIDOR_SAVE_WORDS.pictureFailed).toBe("The picture did not load. Check your internet.");
      expect(reported.list.map((e) => e.message)).toEqual(
        [`corridor picture (${detail}) at -123,49.7: the engine could not load it (corridors/native/LivePicture.tsx)`]);
    });
  }

  it("(T1531) a picture not drawn in time has failed: it says so, and is reported once", () => {
    vi.useFakeTimers();
    render(<LivePicture at={[-123, 49.7]} detail="standard" palette={LIGHT} />);
    act(() => { vi.advanceTimersByTime(PICTURE_WAIT_MS - 1); });
    expect(screen.queryByTestId("corridor-picture-standard-failed")).toBeNull();
    act(() => { vi.advanceTimersByTime(1); });
    expect([screen.getByTestId("corridor-picture-standard-failed").textContent, reported.list.length])
      .toEqual([CORRIDOR_SAVE_WORDS.pictureFailed, 1]);
  });

  it("(T1531) a picture drawn in time never fails", () => {
    vi.useFakeTimers();
    render(<LivePicture at={[-123, 49.7]} detail="closeup" palette={LIGHT} />);
    act(() => drawn());
    act(() => { vi.advanceTimersByTime(PICTURE_WAIT_MS * 2); });
    expect([screen.queryByTestId("corridor-picture-closeup-failed"), reported.list.length]).toEqual([null, 0]);
  });

  it("(T1531) the idle mark comes once every tile is in, never before, and never on a failed picture", () => {
    render(<LivePicture at={[-123, 49.7]} detail="standard" palette={LIGHT} />);
    act(() => drawn());
    expect(screen.queryByTestId("corridor-picture-standard-idle")).toBeNull();
    act(() => idle());
    expect(screen.queryByTestId("corridor-picture-standard-idle")).not.toBeNull();
    act(() => fail());
    expect(screen.queryByTestId("corridor-picture-standard-idle")).toBeNull();
  });

  it("(T1531 review) no connection: each picture says it did not load at once, never reported (the environment's)", () => {
    net.online = false;
    render(<LivePicture at={[-123, 49.7]} detail="standard" palette={LIGHT} />);
    expect([screen.getByTestId("corridor-picture-standard-failed").textContent, reported.list.length])
      .toEqual([CORRIDOR_SAVE_WORDS.pictureFailed, 0]);
    act(() => { net.online = true; for (const s of net.subs) s(true); });
    expect(screen.queryByTestId("corridor-picture-standard-failed")).toBeNull();
  });
});
