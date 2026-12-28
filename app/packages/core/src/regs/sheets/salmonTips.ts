/**
 * "What to look for" on the five Pacific salmon's fish sheets (sp:CH, CO, SK, PK, CM). Page v36's FISHART table has only
 * the trout and the other freshwater fish, so these are core's own, keyed like `FISH_TIPS` and read after it. The marks are
 * the ones the rule book's colour page (PDF p.45) and DFO's guide lead with: mouth and gum colour, spotting on the back and
 * the tail, and the spawning colours (the pictures show both looks: ocean-bright, then spawning). (T1758) Mouth and gums
 * are the book's words: coho "White mouth (possible black edge), white gums", pink "White mouth, black gums".
 */
export const SALMON_TIPS: Readonly<Record<string, readonly string[]>> = {
  CH: ["Black mouth and black gums", "Spots on the back and on both lobes of the tail", "The largest salmon, with a thick tail base",
       "Spawning: dark olive to reddish-brown"],
  CO: ["White mouth, may have a black edge; white gums", "Spots on the back and on the upper lobe of the tail only", "Silver sides and a wide tail base",
       "Spawning: red sides, dark green head"],
  SK: ["No spots on the back or the tail", "Slim, silver and blue-green, with a rounded snout", "Spawning: bright red body, green head (kokanee are its landlocked form)"],
  PK: ["White mouth, black gums", "Large oval spots on the back and on both lobes of the tail", "Tiny scales, the smallest salmon (3 to 5 lb)", "Spawning males grow a humped back and a hooked jaw"],
  CM: ["No spots, or only a few faint ones", "Spawning: purple-red bars along the sides, long dog-like teeth", "White tips on the fins under the belly"],
};

/**
 * (T1902, owner 2026-12-24, q-words-86) THE MARK THAT TELLS THE TWO WHITEFISH APART, first on each one's page: page v36 gives
 * both the same three lines. No rule depends on it, the book has one limit for all whitefish.
 */
export const WHITEFISH_NOSE: Readonly<Record<string, string>> = {
  LW: "Two small flaps of skin between the nose holes",
  MW: "One small flap of skin between the nose holes",
};
