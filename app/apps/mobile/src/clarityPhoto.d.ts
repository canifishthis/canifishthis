/** (T2171) A photo for a clarity answer, by platform: the phone's picker (`clarityPhoto.native.ts`), none on the website (`clarityPhoto.web.ts`). */
import type { PhotoSource } from "@app/data/spots";

/** one photo picked or taken, made small (base64 WebP); null: closed without one. Null itself: this platform sends none */
export declare const takeClarityPhoto: ((from: PhotoSource) => Promise<string | null>) | null;
