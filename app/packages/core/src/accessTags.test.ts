/**
 * (T1358, AGENTS 33) The finished strings of the access tags, from the shared vectors (`app/fixtures/access/expected.json`):
 * the screen-reader label of a page is its chips then its sentence, whole; the failure line is core's words, whole.
 */
import { describe, expect, it } from "vitest";
import vectors from "../../../fixtures/access/expected.json";
import { ACCESS_TAGS_FAILED, accessTagsLabel, type AccessFrame } from "./accessTags";

const frame = (name: string) => vectors.cases.find((c) => c.name === name)!.frame as AccessFrame;

describe("the access tags' finished strings", () => {
  it("the screen-reader label: the chips, then the sentence (Blaney Creek part 5, whole)", () => {
    const f = frame("blaney-part-5");
    expect(accessTagsLabel(f)).toBe("Permit needed, On private land. " + f.text);
    expect(f.tags.map((t) => t.tag)).toEqual(["Permit needed", "On private land"]);
    expect(f.text.length).toBeGreaterThan(20);
  });

  it("a page with one chip", () => {
    const f = frame("coquitlam-part-4");
    expect(accessTagsLabel(f)).toBe(`No public access. ${f.text}`);
  });

  it("the failure line", () => {
    expect(ACCESS_TAGS_FAILED).toBe("Access information could not load.");
  });
});
