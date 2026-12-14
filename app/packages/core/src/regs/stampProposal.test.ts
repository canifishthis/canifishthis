/** (T1563 PROPOSAL) the stamp lines of the trout table and the Salmon card: whole strings, and none where nothing names a fish. */
import { describe, expect, it } from "vitest";
import { plain } from "./line";
import { stampProposalOf } from "./stampProposal";
import { stampLine } from "./tree";
import { STAMP_WORDS } from "./words";
import { INP } from "./testing/keepFixtures";

describe("stampProposalOf (T1563 proposal)", () => {
  it("the tag is the one new word, a link that opens the Licence tab", () => {
    expect(STAMP_WORDS.TAG).toBe("Licence ›");
  });
  it("a steelhead stamp reads as the sturgeon line does: 'You need <stamp ›> <when>' (whole string)", () => {
    const st = { doc: "steelhead_stamp", act: "targeting" as const, name: "Steelhead Conservation Surcharge Stamp",
      when: "Only if you fish for steelhead, even to release them" };
    expect(plain(stampLine(st))).toBe("You need Steelhead Conservation Surcharge Stamp › only if you fish for steelhead, even to release them");
  });
  it("a water whose licence answer names no fish-for or keep document has no proposal", () => {
    expect(stampProposalOf(INP(), null)).toBeNull();
  });
});
