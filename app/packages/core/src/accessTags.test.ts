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
    // the words are the vectors' (Python's); what is pinned here is the join: chips by ", ", a full stop, a space, the sentence
    const [a, b] = f.tags.map((t) => t.tag);
    expect(f.tags).toHaveLength(2);
    expect(accessTagsLabel(f)).toBe(`${a}, ${b}. ${f.text}`);
  });

  it("a page with one chip", () => {
    const f = frame("coquitlam-part-4");
    expect(accessTagsLabel(f)).toBe(`${f.tags[0]!.tag}. ${f.text}`);
  });

  it("the failure line", () => {
    expect(ACCESS_TAGS_FAILED).toBe("Access information could not load.");
  });
});
