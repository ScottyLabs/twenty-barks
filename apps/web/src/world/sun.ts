/** Where on Earth the sun is straight overhead, in degrees. */
export interface Subsolar {
  readonly lat: number;
  readonly lon: number;
}

/**
 * The point under the sun at `date`, from NOAA's general solar position formulas. Good to about a degree, which is far finer than anyone can see on the globe.
 */
export function subsolarPoint(date: Date): Subsolar {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - start) / 86_400_000);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  // The fractional year, in radians.
  const g = ((2 * Math.PI) / 365) * (dayOfYear + (hours - 12) / 24);
  const declination =
    0.006_918 -
    0.399_912 * Math.cos(g) +
    0.070_257 * Math.sin(g) -
    0.006_758 * Math.cos(2 * g) +
    0.000_907 * Math.sin(2 * g) -
    0.002_697 * Math.cos(3 * g) +
    0.001_48 * Math.sin(3 * g);
  // How far the sun runs ahead of or behind the clock, in minutes.
  const equationOfTime =
    229.18 *
    (0.000_075 +
      0.001_868 * Math.cos(g) -
      0.032_077 * Math.sin(g) -
      0.014_615 * Math.cos(2 * g) -
      0.040_849 * Math.sin(2 * g));
  const lon = -15 * (hours - 12 + equationOfTime / 60);
  return {
    lat: (declination * 180) / Math.PI,
    lon: ((((lon + 180) % 360) + 360) % 360) - 180,
  };
}

/** Degrees between two points on the globe. */
export function arcBetween(a: Subsolar, b: Subsolar): number {
  const rad = Math.PI / 180;
  const cos =
    Math.sin(a.lat * rad) * Math.sin(b.lat * rad) +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((a.lon - b.lon) * rad);
  return Math.acos(Math.min(1, Math.max(-1, cos))) / rad;
}

/** Whether the sun has set at this place: it is more than 90 degrees from the point under the sun. */
export function isNight(place: Subsolar, date: Date): boolean {
  return arcBetween(place, subsolarPoint(date)) > 90;
}
