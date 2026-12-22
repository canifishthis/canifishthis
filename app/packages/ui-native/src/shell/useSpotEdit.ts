/**
 * The open spot's edit, held by the Shell (`SpotHost` draws it): out of `SpotHost.tsx` so the spot screen's code can
 * load later on the web (T282) while the Shell keeps the draft from its first render.
 */
import { useState } from "react";
import { useDraft, useOnLeave, usePhotoEdit, type SpotPhotos } from "@app/ui";
import type { TabKey } from "../TabBar";
import type { SpotDraft } from "../spot/SpotPage";
import type { VisitDraft } from "../spot/VisitPage";

/** The spot edit's state, held across the spot screen's life. */
export function useSpotEdit(photos: SpotPhotos | undefined, openSpot: string | null) {
  // Non-null only while editing. The draft lives here rather than in SpotScreen so that
  // leaving the screen cannot strand half an edit inside an unmounted component.
  // (T1317) the spot's own edit: its name, description, parking and folder (a visit's is `visitEdit`)
  const [edit, setEdit] = useState<SpotDraft | null>(null);
  // (T1317) a visit's own edit (its page): day, stars, clarity, notes; its photos are `photoEdit`'s
  const [visitEdit, setVisitEdit] = useState<VisitDraft | null>(null);
  useDraft(edit !== null || visitEdit !== null);   // (T1698) no restart onto an update meanwhile
  // S1: the photos of the spot being edited; files added in an edit that is not saved are deleted with it
  const photoEdit = usePhotoEdit(photos);
  // P01: a failed save or delete, said on the spot's screen; and a tab change asked for while an edit is unsaved
  const [spotError, setSpotError] = useState<string | null>(null);
  const [pendingTab, setPendingTab] = useState<TabKey | null>(null);
  // (T1317) the visit whose page is open (null: the spot's page, and the latest visit for the Shell's day-flow); held here so the
  // Shell's day-flow reads the same visit the page shows
  const [shownVisit, setShownVisit] = useState<string | null>(null);
  // G1: however the spot is left (‹, Android's back, the browser's back, a tab), its edit ends with it — else the next
  // spot opens in edit mode with this one's text and Save writes it there
  useOnLeave(openSpot, () => {
    if (edit || visitEdit) void photoEdit.discard();
    setEdit(null); setVisitEdit(null); setSpotError(null); setPendingTab(null); setShownVisit(null);
  });
  return { edit, setEdit, visitEdit, setVisitEdit, photoEdit, spotError, setSpotError, pendingTab, setPendingTab, shownVisit,
           setShownVisit };
}

