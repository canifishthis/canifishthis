/**
 * (T1330) The resume note on a phone: one small file beside the environment switch's (`envStore.native.ts`), outside the
 * release and the spots. Read synchronously at start (before the first render), removed as it is read. A failed read or
 * write THROWS: the app reports it (`@app/ui` `takeResumeNote`; the restart's own write in App.tsx).
 */
import { Directory, File, Paths } from "expo-file-system";
import { loadRegsStore, reportFailure, waterFrame, type ResumeStore, type Route } from "@app/ui";
import { placeOf, placeReads, type StreamPlace } from "@app/ui/place";
import type { ReleaseLoader } from "@app/data/release";

const dir = () => new Directory(Paths.document, "settings");
const file = () => new File(dir(), "resume-note.json");

export const resumeStore: ResumeStore = {
  take: () => {
    const f = file();
    if (!f.exists) return null;
    const text = f.textSync();
    f.delete();
    return text;
  },
  put: (text) => {
    if (!dir().exists) dir().create({ intermediates: true });
    file().writeSync(text);          // sync, as the env switch's: written before the restart is asked
  },
};

/** The phone's note carries the place: nothing else reopens it after a restart. */
export const RESUME_OPENS = true;

/** How long the restart waits for the place (a few reads of the phone's own files), before it goes on without it. */
const PLACE_MS = 2000;

export async function resumePlace(loader: ReleaseLoader | null, route: Route | null): Promise<StreamPlace | "unread" | null> {
  const f = route ? waterFrame(route) : null;
  if (!loader || !f?.item) return null;
  let t: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => { t = setTimeout(() => no(new Error(`resume note: the open part's place took over ${PLACE_MS} ms`)), PLACE_MS); });
  try { return await Promise.race([loadRegsStore(loader).then((store) => placeOf(placeReads(store, loader), f)), late]); }
  catch (e) { reportFailure(e); return "unread"; }
  finally { clearTimeout(t); }
}
