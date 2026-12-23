import { expect, it } from "vitest";
import { glossarySections, railLetters } from "./glossary";

it("(T1707) the A–Z strip draws as many letters as fit at 14 px each: all, every second, every third", () => {
  const { rail } = glossarySections([]);
  const drawn = (room: number | null) => railLetters(rail, room).map((r) => r.letter).join("");
  expect([null, 0, 600, 364, 363, 182, 150].map(drawn)).toEqual([
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "ACEGIKMOQSUWY", "ACEGIKMOQSUWY", "ADGJMPSVY"]);
});
