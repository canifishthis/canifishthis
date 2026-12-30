/**
 * (T1433) `expo`, AS THE TESTS SEE IT (vitest.config.ts aliases `expo` here). The real package cannot load under vitest
 * (its setup reads React Native's `__DEV__`), and the phone map's style is composed by the Mapbox dialect, whose archive
 * addresses come from the app's local tile server (`packages/map/src/native/mapbox/tileServer.ts`). So the one native
 * module the style needs is faked: `TileServer.archive(path)` serves `path` at a fixed loopback url. Any other module
 * asked for throws, named (W46), and so does any native view but `BackExclusion` (T2158: an empty view, drawn as nothing); a test that needs another `expo` export mocks it itself (`vi.mock("expo", ...)`).
 */
export const FAKE_TILE_SERVER = "http://127.0.0.1:8123";

const tileServer = {
  archive: (path: string) => ({ url: `${FAKE_TILE_SERVER}/${encodeURIComponent(path)}.json`, tag: 1 }),
};

export function requireNativeModule(name: string): unknown {
  if (name === "TileServer") return tileServer;
  throw new Error(`tools/fake-expo.ts: no fake for the native module "${name}"; mock "expo" in the test (T1433)`);
}

export function requireNativeView(name: string): () => null {
  if (name === "BackExclusion") return () => null;
  throw new Error(`tools/fake-expo.ts: no fake for the native view "${name}"; mock "expo" in the test (T2158)`);
}
