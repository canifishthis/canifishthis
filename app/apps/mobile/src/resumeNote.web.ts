/** (T1330) The resume note on the web: one key in the tab's session storage, which the page's reload keeps. */
import type { ResumeStore } from "@app/ui";

const KEY = "canifishthis.resumeNote.v1";

export const resumeStore: ResumeStore = {
  take: () => {
    const text = window.sessionStorage.getItem(KEY);
    if (text !== null) window.sessionStorage.removeItem(KEY);
    return text;
  },
  put: (text) => { window.sessionStorage.setItem(KEY, text); },
};

/** The web's address bar reopens the page (its start link): the note keeps only the set in use. */
export const RESUME_OPENS = false;
export const resumePlace = () => Promise.resolve(null);
