/**
 * (T2171, owner 2027-01-02: "maybe a way to add photo too? that we compress then send?") A PHOTO MADE READY TO SEND with a clarity answer: drawn anew at
 * `BACKUP_PHOTO_EDGE` px as WebP, as the backup's copies are (`backupSet.native.ts`). Drawn anew it holds the picture alone: no place, time or camera. The
 * feeds worker refuses one that does (`plainWebp`). One over the worker's limit is drawn once more, smaller. The copies made on the way are deleted.
 */
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { BACKUP_PHOTO_EDGE, BACKUP_PHOTO_QUALITY, CLARITY_LIMITS, reportFailure } from "@app/core";

/** the edge in px and the quality of each try */
const TRIES = [[BACKUP_PHOTO_EDGE, BACKUP_PHOTO_QUALITY], [960, 0.5]] as const;
const bytesOf = (base64: string) => Math.floor(base64.length * 3 / 4);

async function small(uri: string, edge: number, compress: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri), whole = await ctx.renderAsync();
  const ref = Math.max(whole.width, whole.height) > edge ? await ctx.reset().resize(whole.width >= whole.height ? { width: edge } : { height: edge }).renderAsync() : whole;
  const saved = await ref.saveAsync({ format: SaveFormat.WEBP, compress, base64: true });
  whole.release(); if (ref !== whole) ref.release(); ctx.release();
  drop(saved.uri);
  if (!saved.base64) throw new Error("the photo came back empty");
  return saved.base64;
}
/** a copy of ours in the cache: the phone clears it too, so a failure is only said to the log */
const drop = (uri: string) => { try { const f = new File(uri); if (f.exists) f.delete(); } catch (e) { reportFailure(e); } };

export const sentPhoto = async (uri: string): Promise<string> => {
  for (const [edge, quality] of TRIES) {
    const b = await small(uri, edge, quality);
    if (bytesOf(b) <= CLARITY_LIMITS.photo) return b;
  }
  throw new Error("the photo stayed too large to send");
};
