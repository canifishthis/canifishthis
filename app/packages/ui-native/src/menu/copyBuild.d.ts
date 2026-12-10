/** (T1493 lane M, PROPOSAL B) The shape both variants share: copyBuild.web.ts and copyBuild.native.ts. */
/** "copy": the browser's clipboard, then "Copied"; "share": the phone's share sheet (it offers Copy itself). */
export declare const BUILD_COPY_WAY: "copy" | "share";
/** Put the build's facts where the reader can paste them; false when it could not (said on screen, and reported). */
export declare function copyBuild(text: string): Promise<boolean>;
