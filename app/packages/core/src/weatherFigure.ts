/**
 * (T620 G13) ONE WEATHER NUMBER, in its unit, wherever a spot's or a visit's weather is said: the record's big figure,
 * the list row, the "like your visit" comparison, the public gauge page's weather (T1039). A 13.6 °C visit is "14°C" on every one of them (it was "13.6°C" in the
 * record and "14°C" beside it). Temperature, wind, cloud and pressure are whole numbers; rain keeps one decimal.
 */
import { airText, rainText, windText, type Units } from "./units";

export type WeatherKind = "temp" | "rain" | "wind" | "cloud" | "pressure" | "humidity";

/** (T1458) temperature, rain and wind follow the Units choice (°F, in, mph); cloud, pressure (hPa) and humidity do not. */
export function weatherFigure(kind: WeatherKind, v: number, units: Units = "metric"): string {
  switch (kind) {
    case "temp": return airText(v, units);
    case "rain": return rainText(v, units);
    case "wind": return windText(v, units);
    case "cloud": return `${Math.round(v)}%`;
    case "pressure": return `${Math.round(v)} hPa`;
    // (T1039) the relative humidity a spot's weather window shows, whole, as the gauge page says it
    case "humidity": return `${Math.round(v)}%`;
  }
}
