/** (T2171) A PHOTO FOR A CLARITY ANSWER: one picked or taken (`pickPhoto`), made small and plain (`sentPhoto`); null: this platform sends none (the website). */
import { sentPhoto as small, type PhotoSource } from "@app/data/spots";
import { pickPhoto } from "./pickPhoto";

export const takeClarityPhoto = small && (async (from: PhotoSource): Promise<string | null> => {
  const [got] = await pickPhoto(from, true);
  return got?.uri ? small!(got.uri) : null;
});
