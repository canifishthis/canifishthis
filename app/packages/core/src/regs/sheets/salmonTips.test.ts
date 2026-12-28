/** (T1758) The marks of the three salmon whose mouth and gums the rule book prints (PDF p.45), whole. */
import { expect, it } from "vitest";
import { SALMON_TIPS } from "./salmonTips";

it("says the mouth and gums of Chinook, coho and pink as the rule book does", () => {
  expect([SALMON_TIPS.CH![0], SALMON_TIPS.CO![0], SALMON_TIPS.PK![0]]).toEqual(
    ["Black mouth and black gums", "White mouth, may have a black edge; white gums", "White mouth, black gums"]);
});

it("gives coho a wide tail base, not a narrow one", () => {
  expect(SALMON_TIPS.CO![2]).toBe("Silver sides and a wide tail base");
});
