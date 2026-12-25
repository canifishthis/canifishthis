/**
 * (T1910) One file of a depth chart, had whole on this device before anything is drawn of it: its address here. `.native.ts` keeps it in
 * the cache folder, `.web.ts` in the page. Rejects when it could not be had: the caller says so (never a white page with no chart on it).
 */
export declare function chartFile(name: string, url: string): Promise<string>;
/** (T1911) The address of a small picture of the menu: a phone's own copy when its region is saved. */
export declare function chartPicture(name: string, url: string): string;
/** The whole chart to read: `.native.ts` the app's own PDF viewer, `.web.ts` a browser tab. `wanted`: asked just before it is shown. */
export declare function openDepthChart(chart: { readonly sheet: string; readonly url: string; /** the viewer's heading */ readonly title: string },
                                       wanted: () => boolean): Promise<void>;
