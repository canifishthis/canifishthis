/**
 * The two shapes a screen-reader label or a line takes when it names a thing and says one more fact about it. Composed
 * here so a test pins the finished string (AGENTS 33), not the pieces a component glued together.
 */

/** `labelled("Units", "Metric")` -> "Units: Metric". */
export const labelled = (label: string, value: string): string => `${label}: ${value}`;

/** `named("Chilliwack Creek", "08MH001")` -> "Chilliwack Creek (08MH001)". */
export const named = (name: string, detail: string): string => `${name} (${detail})`;
