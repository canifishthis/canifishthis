/**
 * Picking a photograph for a spot on a phone (S1): the system's own library picker or camera, through
 * expo-image-picker (deps.md).
 *
 * What comes back is a file in the PICKER'S CACHE, which the OS may clear; `@app/data/spots` copies it into the app's
 * document directory straight away (`photoStore.native.ts`). `quality: 0.8` recompresses a JPEG; the pixel size is
 * kept (a resize would need a second native module).
 *
 * The library needs no permission on Android (the system photo picker). The camera asks once, and a refusal is said
 * whole by the screen (`photoFailed`).
 */
import * as ImagePicker from "expo-image-picker";
import { CAMERA_REFUSED, duringExternalFlow, environmentError } from "@app/core";
import type { PhotoSource, PickedPhoto } from "@app/data/spots";

/** What this platform can offer. */
export const PHOTO_SOURCES: readonly PhotoSource[] = ["library", "camera"];

/** (T2121) The library gives as many photos as are chosen (`one`: a single one), in their order; the camera one. None: closed without a choice. */
export async function pickPhoto(from: PhotoSource, one = false): Promise<readonly PickedPhoto[]> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"], quality: 0.8, exif: false, allowsMultipleSelection: from === "library" && !one, orderedSelection: true,
  };
  if (from === "camera") {
    const allowed = await duringExternalFlow(() => ImagePicker.requestCameraPermissionsAsync());
    // (T723 G6) a refusal is the environment's (shown with "Open Settings", never reported)
    if (!allowed.granted) throw environmentError(new Error(CAMERA_REFUSED));
  }
  // (T1330 review) the camera and the picker are the phone's own flows: their return is not a return from the background
  const got = await duringExternalFlow(() => (from === "camera"
    ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options)));
  return photosOf(got);
}

/** (T2087) The photos Android still holds when it ended the app under the camera or the picker; none, always, on an iPhone. */
export async function pendingPhoto(): Promise<readonly PickedPhoto[]> {
  const got = await ImagePicker.getPendingResultAsync();
  if (got && "code" in got) throw new Error(got.message);
  return got ? photosOf(got) : [];
}

const photosOf = (got: ImagePicker.ImagePickerResult): PickedPhoto[] =>
  (got.canceled ? [] : got.assets.map((a) => ({ uri: a.uri, mimeType: a.mimeType ?? null, fileName: a.fileName ?? null })));
