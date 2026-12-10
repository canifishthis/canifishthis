/** (T1493 lane M, PROPOSAL B) A browser copies the build's facts to its clipboard (the Join card's copy: a refusal is said and reported). */
import { copyToClipboard } from "../JoinTestCard";

export const BUILD_COPY_WAY = "copy" as const;
export const copyBuild = copyToClipboard;
