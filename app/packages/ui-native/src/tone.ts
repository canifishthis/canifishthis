/**
 * (T1399) A TONE NAME TO A COLOUR: the one place. Core decides which tone a status or a problem gets (`@app/core`
 * `tone.ts`); this turns the name into the palette's colour. Several tones share a colour today (`error` and `closed`
 * are both the closed red); they stay separate names so a screen's meaning survives a later change of colour.
 */
import type { Tone } from "@app/core";
import type { Palette } from "./theme";

const COLOUR: Readonly<Record<Tone, (p: Palette) => string>> = {
  closed: (p) => p.closed,
  restricted: (p) => p.restricted,
  ink: (p) => p.ink,
  sub: (p) => p.sub,
  line2: (p) => p.line2,
  error: (p) => p.closed,
  salmonOpen: (p) => p.salmon.open,
  salmonRelease: (p) => p.salmon.release,
  salmonClosed: (p) => p.salmon.closed,
};

export const toneColour = (palette: Palette, tone: Tone): string => COLOUR[tone](palette);
