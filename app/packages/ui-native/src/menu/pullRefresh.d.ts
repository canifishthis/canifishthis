/**
 * (T1111, owner 2026-11-25: "more page should have refresh by swipping down standard") THE PULL DOWN OF A PAGE'S SCROLL VIEW:
 * the system's refresh control (the phone's own spinner, its default look), or nothing. `.native.tsx` is the phone's;
 * `.web.ts` is always nothing: react-native-web wraps a scroll view that has a `refreshControl` in a plain View that grows
 * to the content's height, so the page would stop scrolling in a browser (rule 34a: split by file).
 */
import type { ReactElement } from "react";

export declare function pullRefresh(refreshing: boolean, onRefresh: (() => void) | undefined): ReactElement | undefined;
