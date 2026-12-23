// @vitest-environment jsdom
/** (T1698) What somebody is writing holds back the update restart: counted while it is on screen, let go when it leaves. */
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { draftOpen, useDraft } from "./drafts";

afterEach(cleanup);
describe("a draft on screen", () => {
  it("is open from the first typing until every form is sent or left", () => {
    const a = renderHook(({ w }) => useDraft(w), { initialProps: { w: false } });
    const seen = [draftOpen()];
    a.rerender({ w: true }); seen.push(draftOpen());
    const b = renderHook(() => useDraft(true));
    a.rerender({ w: false }); seen.push(draftOpen());
    b.unmount(); seen.push(draftOpen());
    a.rerender({ w: true }); a.unmount(); seen.push(draftOpen());
    expect(seen).toEqual([false, true, true, false, false]);
  });
});
