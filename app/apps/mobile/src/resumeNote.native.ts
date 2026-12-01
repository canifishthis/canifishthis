/**
 * (T1330) The resume note on a phone: one small file beside the environment switch's (`envStore.native.ts`), outside the
 * release and the spots. Read synchronously at start (before the first render), removed as it is read. A failed read or
 * write THROWS: the app reports it (`@app/ui` `takeResumeNote`; the restart's own write in App.tsx).
 */
import { Directory, File, Paths } from "expo-file-system";
import type { ResumeStore } from "@app/ui";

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
