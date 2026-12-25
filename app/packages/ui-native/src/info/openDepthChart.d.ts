/** (T1910) A whole depth chart opened to read: `.native.ts` the app's own PDF viewer, `.web.ts` a browser tab. Rejects when it could not be opened. */
export declare function openDepthChart(chart: { readonly sheet: string; readonly url: string; /** the viewer's heading */ readonly title: string }): Promise<void>;
