/** (T1423) The one "Directions" to a point: the phone's own menu (`directions.native.ts`), the web's today's link (`directions.web.ts`). */
export function openDirections(q: { lat: number; lon: number }, os?: string): Promise<void>;
