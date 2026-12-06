/** (T1411, W46) THE SAVE WINDOW'S PICTURE, failed branch: when the live picture reports it failed, the box says the whole
 *  sentence (never a blank). The live map is a stub that hands its `onFailed` to the test. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { CORRIDOR_SAVE_WORDS } from "@app/core/corridor-save";
import { LIGHT } from "../../theme";

let fail: () => void = () => {};
vi.mock("@app/map/corridor-picture", () => ({
  CorridorPicture: (p: { onFailed: () => void }) => { fail = p.onFailed; return null; },
}));
import { LivePicture } from "./LivePicture";

afterEach(cleanup);

describe("(T1411) LivePicture failed branch", () => {
  for (const detail of ["standard", "closeup"] as const) {
    it(`${detail}: shows the whole failed sentence once the picture fails, and not before`, () => {
      render(<LivePicture at={[-123, 49.7]} detail={detail} palette={LIGHT} />);
      expect(screen.queryByTestId(`corridor-picture-${detail}-failed`)).toBeNull();
      act(() => fail());
      const box = screen.getByTestId(`corridor-picture-${detail}-failed`);
      expect(box.textContent).toBe(CORRIDOR_SAVE_WORDS.pictureFailed);
      expect(CORRIDOR_SAVE_WORDS.pictureFailed).toBe("The picture did not load. Check your internet.");
    });
  }
});
