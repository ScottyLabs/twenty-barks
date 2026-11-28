import type { Secret } from "./secret.ts";

/** A city Bark can think of in the world round. Coordinates are in degrees, north and east positive. */
export interface Place {
  readonly name: string;
  readonly country: string;
  readonly continent: string;
  readonly lat: number;
  readonly lon: number;
  /** Extra names a winning guess may use, lowercase ASCII. The name itself is always one. */
  readonly also?: readonly string[];
  /** For a city in the United States, its state. */
  readonly state?: string;
}

/** Well-known cities, spread over every inhabited continent. Countries use the world map's names, so the page can highlight them. */
export const PLACES: readonly Place[] = [
  {
    name: "New York City",
    state: "New York",
    country: "United States",
    continent: "North America",
    lat: 40.71,
    lon: -74.01,
    also: ["new york", "nyc"],
  },
  {
    name: "Los Angeles",
    state: "California",
    country: "United States",
    continent: "North America",
    lat: 34.05,
    lon: -118.24,
  },
  {
    name: "Chicago",
    state: "Illinois",
    country: "United States",
    continent: "North America",
    lat: 41.88,
    lon: -87.63,
  },
  {
    name: "Pittsburgh",
    state: "Pennsylvania",
    country: "United States",
    continent: "North America",
    lat: 40.44,
    lon: -80.0,
  },
  {
    name: "San Francisco",
    state: "California",
    country: "United States",
    continent: "North America",
    lat: 37.77,
    lon: -122.42,
  },
  {
    name: "Honolulu",
    state: "Hawaii",
    country: "United States",
    continent: "North America",
    lat: 21.31,
    lon: -157.86,
  },
  { name: "Toronto", country: "Canada", continent: "North America", lat: 43.65, lon: -79.38 },
  { name: "Vancouver", country: "Canada", continent: "North America", lat: 49.28, lon: -123.12 },
  { name: "Montreal", country: "Canada", continent: "North America", lat: 45.5, lon: -73.57 },
  { name: "Mexico City", country: "Mexico", continent: "North America", lat: 19.43, lon: -99.13 },
  { name: "Havana", country: "Cuba", continent: "North America", lat: 23.11, lon: -82.37 },
  { name: "Panama City", country: "Panama", continent: "North America", lat: 8.98, lon: -79.52 },
  {
    name: "Rio de Janeiro",
    country: "Brazil",
    continent: "South America",
    lat: -22.91,
    lon: -43.17,
    also: ["rio"],
  },
  { name: "Sao Paulo", country: "Brazil", continent: "South America", lat: -23.55, lon: -46.63 },
  {
    name: "Buenos Aires",
    country: "Argentina",
    continent: "South America",
    lat: -34.6,
    lon: -58.38,
  },
  { name: "Lima", country: "Peru", continent: "South America", lat: -12.05, lon: -77.04 },
  { name: "Bogota", country: "Colombia", continent: "South America", lat: 4.71, lon: -74.07 },
  { name: "Santiago", country: "Chile", continent: "South America", lat: -33.45, lon: -70.67 },
  { name: "Quito", country: "Ecuador", continent: "South America", lat: -0.18, lon: -78.47 },
  { name: "London", country: "United Kingdom", continent: "Europe", lat: 51.51, lon: -0.13 },
  { name: "Edinburgh", country: "United Kingdom", continent: "Europe", lat: 55.95, lon: -3.19 },
  { name: "Paris", country: "France", continent: "Europe", lat: 48.86, lon: 2.35 },
  { name: "Berlin", country: "Germany", continent: "Europe", lat: 52.52, lon: 13.4 },
  { name: "Rome", country: "Italy", continent: "Europe", lat: 41.9, lon: 12.5 },
  { name: "Venice", country: "Italy", continent: "Europe", lat: 45.44, lon: 12.32 },
  { name: "Madrid", country: "Spain", continent: "Europe", lat: 40.42, lon: -3.7 },
  { name: "Barcelona", country: "Spain", continent: "Europe", lat: 41.39, lon: 2.17 },
  { name: "Lisbon", country: "Portugal", continent: "Europe", lat: 38.72, lon: -9.14 },
  { name: "Amsterdam", country: "Netherlands", continent: "Europe", lat: 52.37, lon: 4.9 },
  { name: "Dublin", country: "Ireland", continent: "Europe", lat: 53.35, lon: -6.26 },
  { name: "Vienna", country: "Austria", continent: "Europe", lat: 48.21, lon: 16.37 },
  { name: "Prague", country: "Czechia", continent: "Europe", lat: 50.08, lon: 14.44 },
  { name: "Athens", country: "Greece", continent: "Europe", lat: 37.98, lon: 23.73 },
  { name: "Stockholm", country: "Sweden", continent: "Europe", lat: 59.33, lon: 18.07 },
  { name: "Reykjavik", country: "Iceland", continent: "Europe", lat: 64.15, lon: -21.94 },
  { name: "Moscow", country: "Russia", continent: "Europe", lat: 55.76, lon: 37.62 },
  { name: "Istanbul", country: "Turkey", continent: "Europe and Asia", lat: 41.01, lon: 28.98 },
  { name: "Cairo", country: "Egypt", continent: "Africa", lat: 30.04, lon: 31.24 },
  { name: "Cape Town", country: "South Africa", continent: "Africa", lat: -33.92, lon: 18.42 },
  { name: "Nairobi", country: "Kenya", continent: "Africa", lat: -1.29, lon: 36.82 },
  { name: "Lagos", country: "Nigeria", continent: "Africa", lat: 6.52, lon: 3.38 },
  {
    name: "Marrakesh",
    country: "Morocco",
    continent: "Africa",
    lat: 31.63,
    lon: -7.99,
    also: ["marrakech"],
  },
  { name: "Addis Ababa", country: "Ethiopia", continent: "Africa", lat: 9.03, lon: 38.74 },
  { name: "Accra", country: "Ghana", continent: "Africa", lat: 5.6, lon: -0.19 },
  { name: "Dakar", country: "Senegal", continent: "Africa", lat: 14.72, lon: -17.47 },
  { name: "Tokyo", country: "Japan", continent: "Asia", lat: 35.68, lon: 139.69 },
  { name: "Kyoto", country: "Japan", continent: "Asia", lat: 35.01, lon: 135.77 },
  { name: "Seoul", country: "South Korea", continent: "Asia", lat: 37.57, lon: 126.98 },
  { name: "Beijing", country: "China", continent: "Asia", lat: 39.9, lon: 116.41 },
  { name: "Shanghai", country: "China", continent: "Asia", lat: 31.23, lon: 121.47 },
  { name: "Hong Kong", country: "China", continent: "Asia", lat: 22.32, lon: 114.17 },
  { name: "Taipei", country: "Taiwan", continent: "Asia", lat: 25.03, lon: 121.57 },
  { name: "Mumbai", country: "India", continent: "Asia", lat: 19.08, lon: 72.88, also: ["bombay"] },
  {
    name: "Delhi",
    country: "India",
    continent: "Asia",
    lat: 28.61,
    lon: 77.21,
    also: ["new delhi"],
  },
  { name: "Kathmandu", country: "Nepal", continent: "Asia", lat: 27.72, lon: 85.32 },
  { name: "Bangkok", country: "Thailand", continent: "Asia", lat: 13.76, lon: 100.5 },
  { name: "Hanoi", country: "Vietnam", continent: "Asia", lat: 21.03, lon: 105.85 },
  { name: "Kuala Lumpur", country: "Malaysia", continent: "Asia", lat: 3.14, lon: 101.69 },
  { name: "Jakarta", country: "Indonesia", continent: "Asia", lat: -6.21, lon: 106.85 },
  { name: "Manila", country: "Philippines", continent: "Asia", lat: 14.6, lon: 120.98 },
  { name: "Dubai", country: "United Arab Emirates", continent: "Asia", lat: 25.2, lon: 55.27 },
  { name: "Tehran", country: "Iran", continent: "Asia", lat: 35.69, lon: 51.39 },
  { name: "Sydney", country: "Australia", continent: "Oceania", lat: -33.87, lon: 151.21 },
  { name: "Melbourne", country: "Australia", continent: "Oceania", lat: -37.81, lon: 144.96 },
  { name: "Perth", country: "Australia", continent: "Oceania", lat: -31.95, lon: 115.86 },
  { name: "Auckland", country: "New Zealand", continent: "Oceania", lat: -36.85, lon: 174.76 },
];

function degrees(value: number, positive: string, negative: string): string {
  return `${Math.abs(value).toFixed(1)}° ${value >= 0 ? positive : negative}`;
}

/** How every world answer is judged, whether a random city or the day's puzzle. */
export const WORLD_RULES: readonly string[] = [
  // The globe reads "America" as the United States, so Bark must too, or it highlights the wrong place.
  `"America" on its own means the United States of America, as most people use it, so "is it in America?" is yes only for a place in the United States. "The Americas" means North, Central, and South America together.`,
  "Answer questions about its geography, climate, culture, history, and landmarks from common knowledge.",
];

/** What Jev judges from: the city, where it is, and that the player is naming a city. */
export function secretOf(place: Place): Secret {
  const name = place.name.toLowerCase();
  return {
    name: `${place.name}, ${place.country}`,
    aliases: [name, ...(place.also ?? [])],
    facts: [
      `${place.name} is a city in ${place.state === undefined ? "" : `the state of ${place.state}, `}${place.country}, on the continent of ${place.continent}.`,
      `It is at about ${degrees(place.lat, "N", "S")}, ${degrees(place.lon, "E", "W")}, in the ${place.lat >= 0 ? "Northern" : "Southern"} Hemisphere and the ${place.lon >= 0 ? "Eastern" : "Western"} Hemisphere.`,
      "The player is trying to name this city. Naming only its country, region, or continent is not the city itself.",
      ...WORLD_RULES,
    ],
  };
}

/** A round in progress, as the player carries it: sealed, so they cannot read or change the answer. */
export interface Round {
  /** Index into PLACES. */
  readonly place: number;
  /** Questions used so far. */
  readonly asked: number;
  readonly won: boolean;
}

function toBase64Url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) {
    text += String.fromCodePoint(byte);
  }
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function fromBase64Url(text: string): Uint8Array {
  const plain = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(plain, (char) => char.codePointAt(0) ?? 0);
}

/** A fresh key for sealing rounds. Rounds sealed with one key cannot be opened with another, so a restart ends rounds in progress. */
export function newWorldKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function seal(key: CryptoKey, round: Round): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify([round.place, round.asked, round.won]));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const both = new Uint8Array(iv.length + sealed.length);
  both.set(iv);
  both.set(sealed, iv.length);
  return toBase64Url(both);
}

/** The round in a token, or null if it was not sealed with this key, was changed, or does not make sense. */
export async function open(key: CryptoKey, token: string): Promise<Round | null> {
  try {
    const both = fromBase64Url(token);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: both.slice(0, 12) },
      key,
      both.slice(12),
    );
    const value: unknown = JSON.parse(new TextDecoder().decode(plain));
    if (!Array.isArray(value) || value.length !== 3) {
      return null;
    }
    const [place, asked, won] = value as unknown[];
    if (
      typeof place !== "number" ||
      typeof asked !== "number" ||
      typeof won !== "boolean" ||
      PLACES[place] === undefined
    ) {
      return null;
    }
    return { place, asked, won };
  } catch {
    return null;
  }
}

/** A random place, as an index into PLACES. */
export function randomPlace(): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value % PLACES.length;
}
