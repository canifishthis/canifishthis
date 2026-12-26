/**
 * (T1358, T1357) THE ACCESS TAGS, DRAWN AS GIVEN. The release's `access-tags` file (format `access-tags/1`, read through the
 * generated format: `pack.generated.ts` PACK_FILES, checked by the manifest; written by
 * `pipeline/deliver/release/access_tags.py`) holds every page's tags and tap sentence WHOLE. This module decodes it and finds
 * a page's row; it holds no threshold, no word and no order of its own (AGENTS 29a, 40): what the frame says is what is drawn,
 * pinned by the shared vectors `app/fixtures/access/` (`accessTags.test.ts`).
 *
 * A row is keyed by what the page is about: a part (item ord, the part's pieces ascending: one piece for a part the map shows
 * alone, several for a span `mergeNav` joined), or an unnamed section (its sid). A part with no row is a DEFECT of the
 * release, never "no tags" (`AccessTagsMiss`); an unnamed section with no row touches no land.
 *
 * Layout: "BCAT", u8 1, 8 bytes section handles, 8 bytes core's items digest, then LEB128 varints: frames (count; each its byte
 * length and UTF-8 JSON), parts (count; each ord gap, k, first piece, k-1 piece gaps, frame index), sections (count; sid gaps
 * column, frame index column).
 */
export { ACCESS_TAGS_MAGIC, ACCESS_TAGS_VERSION } from "./accessTags.generated";
import { ACCESS_TAGS_FORMAT, ACCESS_TAGS_MAGIC, ACCESS_TAGS_TIERS, ACCESS_TAGS_VERSION } from "./accessTags.generated";
import { hex2 } from "./format";

export interface AccessTag {
  readonly tier: (typeof ACCESS_TAGS_TIERS)[number];
  /** the chip's words, as Python wrote them */
  readonly tag: string;
  /** drawn in the warning colour */
  readonly warn: boolean;
  readonly areas: readonly string[];
}
/** One page's tags in the order to draw them, and the sentence a tap opens. Empty tags: nothing to draw. */
export interface AccessFrame { readonly tags: readonly AccessTag[]; readonly text: string }

export const NO_ACCESS_TAGS: AccessFrame = { tags: [], text: "" };

export class AccessTagsError extends Error {}
/** A part (or span) the file holds no row for: a release defect, reported and drawn as the failure line (never a fallback). */
export class AccessTagsMiss extends AccessTagsError {}

export interface AccessTagsFile {
  readonly handles: string;
  readonly items: string;
  /** the part's (or the joined span's) frame; `pieces` ascending. Throws `AccessTagsMiss` where the file has no row. */
  part(ord: number, pieces: readonly number[]): AccessFrame;
  /** an unnamed section's frame; the empty frame where it has no row (it touches no land). */
  section(sid: number): AccessFrame;
}

const hex = (b: Uint8Array): string => Array.from(b, (x) => hex2(x)).join("");

/** UTF-8 to a string, by hand: Hermes has no `TextDecoder`. */
function utf8(b: Uint8Array): string {
  let out = "";
  for (let i = 0; i < b.length;) {
    const c = b[i++]!;
    const cp = c < 0x80 ? c
      : c < 0xe0 ? ((c & 0x1f) << 6) | (b[i++]! & 0x3f)
      : c < 0xf0 ? ((c & 0x0f) << 12) | ((b[i++]! & 0x3f) << 6) | (b[i++]! & 0x3f)
      : ((c & 0x07) << 18) | ((b[i++]! & 0x3f) << 12) | ((b[i++]! & 0x3f) << 6) | (b[i++]! & 0x3f);
    out += String.fromCodePoint(cp);
  }
  return out;
}

function frameOf(raw: unknown, at: string): AccessFrame {
  const f = raw as { tags?: unknown; text?: unknown } | null;
  if (!f || !Array.isArray(f.tags) || typeof f.text !== "string") throw new AccessTagsError(`access-tags: ${at} is not a frame`);
  // tags with no sentence would draw chips that open nothing: refused
  if (f.tags.length && !f.text) throw new AccessTagsError(`access-tags: ${at} has tags and no sentence`);
  for (const t of f.tags as Record<string, unknown>[])
    if (!t || typeof t !== "object" || !(ACCESS_TAGS_TIERS as readonly string[]).includes(t.tier as string) || typeof t.tag !== "string" || typeof t.warn !== "boolean" || !Array.isArray(t.areas))
      throw new AccessTagsError(`access-tags: ${at} holds a tag that is not one`);
  return f as unknown as AccessFrame;
}

/** The file, whole: refused unless it is `access-tags/1` cut for these handles and this core's items. */
export function decodeAccessTags(b: Uint8Array, expect: { handles: string; items: string }): AccessTagsFile {
  if (b.length < 21 || ACCESS_TAGS_MAGIC.some((m, i) => b[i] !== m) || b[4] !== ACCESS_TAGS_VERSION)
    throw new AccessTagsError(`access-tags: not an ${ACCESS_TAGS_FORMAT} file (magic / version)`);
  const handles = hex(b.subarray(5, 13)), items = hex(b.subarray(13, 21));
  if (handles !== expect.handles) throw new AccessTagsError(`access-tags: cut for section handles ${handles}, not ${expect.handles}`);
  if (items !== expect.items) throw new AccessTagsError(`access-tags: cut against another core (items ${items}, not ${expect.items})`);
  let i = 21;
  const uv = (): number => {
    let n = 0, mul = 1;
    for (;;) {
      if (i >= b.length) throw new AccessTagsError("access-tags: truncated");
      const x = b[i++]!;
      n += (x & 0x7f) * mul;
      if (!(x & 0x80)) return n;
      mul *= 128;
    }
  };
  const frames: AccessFrame[] = [];
  for (let k = uv(); k > 0; k--) {
    const n = uv();
    if (i + n > b.length) throw new AccessTagsError("access-tags: truncated");
    frames.push(frameOf(JSON.parse(utf8(b.subarray(i, i + n))), `frame ${frames.length}`));
    i += n;
  }
  const frame = (x: number): AccessFrame => frames[x] ?? ((): never => { throw new AccessTagsError(`access-tags: frame index ${x} of ${frames.length}`); })();
  const parts = new Map<string, AccessFrame>();
  let ord = 0;
  for (let k = uv(); k > 0; k--) {
    ord += uv();
    const pieces = new Array<number>(uv());
    pieces[0] = uv();
    for (let j = 1; j < pieces.length; j++) pieces[j] = pieces[j - 1]! + uv();
    parts.set(`${ord}:${pieces.join(",")}`, frame(uv()));
  }
  const n = uv();
  const sids: number[] = [];
  for (let k = 0, s = 0; k < n; k++) { s += uv(); sids.push(s); }
  const sections = new Map<number, AccessFrame>();
  for (const s of sids) sections.set(s, frame(uv()));
  if (i !== b.length) throw new AccessTagsError(`access-tags: ${b.length - i} trailing bytes`);
  return {
    handles, items,
    part(o, pieces) {
      const f = parts.get(`${o}:${[...pieces].sort((x, y) => x - y).join(",")}`);
      if (!f) throw new AccessTagsMiss(`access-tags: no row for item ord ${o}, pieces ${pieces.join(",")}`);
      return f;
    },
    section: (sid) => sections.get(sid) ?? NO_ACCESS_TAGS,
  };
}

/**
 * What a Regulations page or Conditions view draws for access: this release's TAGS (the frame as given), or — only for a
 * release that ships no `access-tags` file — the 0.10 banner and note (`pageAccessNotices`), kept for it alone.
 */
export type AccessDraw =
  | { readonly kind: "tags"; readonly frame: AccessFrame }
  | { readonly kind: "failed";
      /** (T1976) the file did not come (a lost line), so asking again can help; absent: it is here and holds no row for this page */
      readonly lost?: boolean;
      /** (T1976) the reader's "Try again", set by the page's read of a lost file */
      readonly again?: () => void }
  | { readonly kind: "banner"; readonly notices: readonly import("./access").AccessNotice[] };

/**
 * (T1358, rule 32) The tags could not be loaded (the file unread, a digest that does not match, a part with no row): one
 * plain line is drawn in the chip area, never an empty header that reads as "no restriction". Owner 2026-12-01: "Ship as shown".
 */
export const ACCESS_TAGS_FAILED = "Access information could not load.";

/** Nothing to draw. */
export const NO_ACCESS_DRAW: AccessDraw = { kind: "tags", frame: NO_ACCESS_TAGS };
/** The failure line. */
export const ACCESS_FAILED_DRAW: AccessDraw = { kind: "failed" };
/** (T1976) The same line where the file did not come: it can be asked for again. */
export const ACCESS_LOST_DRAW: AccessDraw = { kind: "failed", lost: true };

/**
 * A chip row's name for a screen reader: the chips, then the sentence (T1191 option A). The chips' own words, joined as
 * they are drawn — the access tags, then (T1191 P3) the place chips' words (`place`); nothing composed here but the join.
 */
export const accessTagsLabel = (f: AccessFrame, place: readonly string[] = []): string =>
  `${[...f.tags.map((t) => t.tag), ...place].join(", ")}. ${f.text}`;
