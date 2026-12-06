/**
 * (T566) WHEN HAS THE MAP DRAWN THE LOOK IT WAS HANDED — `MapProps.lookKey` / `onLookDrawn`. Each side's sequence is in its own
 * folder (T1433); both are plain code, tested together (`look-drawn.test.ts`). This file holds what both share.
 *
 * The owner (Pixel 9, build 24): pressing Trout / Salmon / Runs gave "layers [that] stay wrong for half a second or so".
 * Measured (web, 4x CPU: 2-3 frames, up to ~235 ms per switch; the phone holds its old picture until the new style draws
 * whole, T451): a colouring change is a data-driven paint change, so every tile on screen is laid out again, and until a
 * tile's new layout lands it is drawn from its OLD bucket, whose colours are the previous mode's. The key under the map had
 * already changed. So the map says when the new look is on screen, and the caller keeps its key on what the map drew.
 *
 *   web    `web/lookWatch.ts` `webLookWatch`: armed right after the look's paint is set; done at the first `render` after which the atlas
 *          has every tile laid out (`isSourceLoaded`: a tile reloading for the new paint is not loaded). A repaint is
 *          asked for, so a look that changed no paint (no reload) is said at the next frame, never left waiting.
 *   phone  `native/lookTracker.ts` `NativeLookTracker`: a key handed with a NEW style waits for that style to load and then for a full frame
 *          (the frame the binding's held picture lifts at); a key handed with the style unchanged is drawn already.
 *
 * (T1404) A KEY IS NEVER LEFT WAITING FOR EVER. On the phone, Conditions -> Facts handed the map three styles in 80 ms (an
 * in-between colouring, the Runs one, then the Runs one again in a new object): the binding loads a style once for equal
 * content, so the last hand-over re-armed a load that never came, no key was ever said, and the Conditions foot stayed
 * under a bar that said Facts for over 7 s. Two guards: a style is "new" by its CONTENT (`handedStyle`), and a key waits at
 * most `LOOK_WAIT_MAX_MS` for the load and the full frame (`expire`; the web watch has the same cap).
 */

/** The longest a key waits for its look (a style load and a full frame take ~200-450 ms on the emulator). */
export const LOOK_WAIT_MAX_MS = 1500;
