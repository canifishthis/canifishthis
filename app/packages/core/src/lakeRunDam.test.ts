import { describe, expect, it } from "vitest";
import { DAM_SENTENCE, LAKE_RUN_DAM_WORDS, withoutDamSentence } from "./lakeRunDam";
import { INFO_CARD_WORDS } from "./infoWords";

describe("(T1508) the lake's dam line, whole strings", () => {
  it("says it plainly", () => {
    expect(LAKE_RUN_DAM_WORDS.line).toBe("These runs do not take dams into account.");
  });
  it("the river-style sentence is taken out of a caption, the rest stays", () => {
    const dam = INFO_CARD_WORDS.reach.dam("lake");
    expect(DAM_SENTENCE.test(dam)).toBe(true);
    expect(withoutDamSentence(`${dam} Enters the Fraser.`)).toBe("Enters the Fraser.");
    expect(withoutDamSentence(dam)).toBeNull();
    expect(withoutDamSentence(null)).toBeNull();
  });
});
