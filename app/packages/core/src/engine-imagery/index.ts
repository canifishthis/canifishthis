/**
 * (T1411) THE IMAGERY PROVIDER OF THIS BUILD'S MAP ENGINE, the one way in. The default engine's (`./maplibre`: Esri) is
 * what tsc, vitest and every web bundle read; a phone bundle of another engine gets `./<engine>` instead, picked by Metro
 * (`apps/mobile/map-engine.js` `engineResolver`, as it picks `packages/map/src/native/<engine>/`). Nothing else imports
 * this folder's engine files.
 */
export { ENGINE_IMAGERY } from "./maplibre";
