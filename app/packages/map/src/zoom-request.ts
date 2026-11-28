/**
 * (T1214) A ZOOM ASKED OF THE MAP FROM OUTSIDE IT: the rail's + / − (`@app/ui-native` MapRail, under the "Zoom buttons"
 * switch) cannot reach the map's camera, so they ask here and every mounted map steps one level (`zoomStep`). A map that
 * is not on screen (a held pane) declines it itself.
 */
type Dir = 1 | -1;
const listeners = new Set<(dir: Dir) => void>();
export function requestMapZoom(dir: Dir): void { for (const l of [...listeners]) l(dir); }
/** A map listens for as long as it is mounted; returns the way to stop. */
export function onMapZoomRequest(f: (dir: Dir) => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
