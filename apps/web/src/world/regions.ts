// Which part of the world a question is about, so the globe can zoom there when Bark says yes.

/** Where the globe looks: a centre in degrees [longitude, latitude], and roughly how many degrees across to show. */
export interface View {
  readonly center: readonly [number, number];
  readonly span: number;
}

/** How specific a region is. A yes only moves the globe to something at least as specific as where it already is. */
export type Level = 0 | 1 | 2 | 3;
const HEMISPHERE: Level = 0;
const CONTINENT: Level = 1;
const AREA: Level = 2;
const COUNTRY: Level = 3;

export interface Region {
  readonly label: string;
  readonly level: Level;
  /** The country's name on the world map, to highlight it; null for continents and areas. */
  readonly country: string | null;
  /** Where to look, or null to work it out from the country's shape. */
  readonly view: View | null;
}

const area = (label: string, level: Level, center: [number, number], span: number): Region => ({
  label,
  level,
  country: null,
  view: { center, span },
});

/** Continents, hemispheres, and well-known areas, by the names players use. */
const AREAS: Readonly<Record<string, Region>> = {
  "northern hemisphere": area("the Northern Hemisphere", HEMISPHERE, [0, 50], 180),
  "southern hemisphere": area("the Southern Hemisphere", HEMISPHERE, [0, -50], 180),
  "eastern hemisphere": area("the Eastern Hemisphere", HEMISPHERE, [80, 10], 180),
  "western hemisphere": area("the Western Hemisphere", HEMISPHERE, [-80, 10], 180),
  "the americas": area("the Americas", HEMISPHERE, [-80, 10], 150),
  "north america": area("North America", CONTINENT, [-100, 45], 70),
  "south america": area("South America", CONTINENT, [-60, -18], 60),
  "latin america": area("Latin America", CONTINENT, [-75, -5], 75),
  europe: area("Europe", CONTINENT, [15, 52], 42),
  africa: area("Africa", CONTINENT, [20, 3], 75),
  asia: area("Asia", CONTINENT, [90, 35], 85),
  oceania: area("Oceania", CONTINENT, [145, -25], 60),
  "central america": area("Central America", AREA, [-86, 14], 22),
  caribbean: area("the Caribbean", AREA, [-73, 18], 25),
  "middle east": area("the Middle East", AREA, [45, 28], 32),
  "east asia": area("East Asia", AREA, [118, 35], 40),
  "south asia": area("South Asia", AREA, [80, 22], 32),
  "southeast asia": area("Southeast Asia", AREA, [112, 8], 38),
  "central asia": area("Central Asia", AREA, [65, 42], 32),
  scandinavia: area("Scandinavia", AREA, [15, 63], 22),
  "western europe": area("Western Europe", AREA, [3, 48], 22),
  "eastern europe": area("Eastern Europe", AREA, [28, 50], 28),
  "southern europe": area("Southern Europe", AREA, [15, 41], 26),
  mediterranean: area("the Mediterranean", AREA, [16, 38], 32),
  "north africa": area("North Africa", AREA, [12, 27], 40),
  "west africa": area("West Africa", AREA, [-3, 12], 30),
  "east africa": area("East Africa", AREA, [37, 0], 30),
  "southern africa": area("Southern Africa", AREA, [24, -25], 30),
};

/** Other names players use for countries, mapped to the world map's names. */
const NICKNAMES: Readonly<Record<string, string>> = {
  america: "United States of America",
  usa: "United States of America",
  "united states": "United States of America",
  "the states": "United States of America",
  uk: "United Kingdom",
  britain: "United Kingdom",
  "great britain": "United Kingdom",
  england: "United Kingdom",
  scotland: "United Kingdom",
  wales: "United Kingdom",
  holland: "Netherlands",
  "the netherlands": "Netherlands",
  korea: "South Korea",
  "czech republic": "Czechia",
  uae: "United Arab Emirates",
  emirates: "United Arab Emirates",
  "ivory coast": "Côte d'Ivoire",
  "dominican republic": "Dominican Rep.",
  "central african republic": "Central African Rep.",
  "democratic republic of the congo": "Dem. Rep. Congo",
  drc: "Dem. Rep. Congo",
  bosnia: "Bosnia and Herz.",
  "south sudan": "S. Sudan",
  "north macedonia": "Macedonia",
  persia: "Iran",
  burma: "Myanmar",
  swaziland: "eSwatini",
  eswatini: "eSwatini",
};

/** The contiguous United States: Alaska and Hawaii would pull the centre into Canada. */
const LOWER_48: View = { center: [-98, 39], span: 36 };

export function plainWords(text: string): string {
  const words = text
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, " ")
    .trim();
  return ` ${words} `;
}

function countryRegion(country: string): Region {
  const usa = country === "United States of America";
  return {
    label: usa ? "the United States" : country,
    level: COUNTRY,
    country,
    view: usa ? LOWER_48 : null,
  };
}

/** Every name a question might use, longest first, so "south america" wins over "america". */
export function gazetteer(countries: readonly string[]): readonly [string, Region][] {
  const names = new Map<string, Region>();
  for (const country of countries) {
    names.set(plainWords(country).trim(), countryRegion(country));
  }
  for (const [nickname, country] of Object.entries(NICKNAMES)) {
    if (countries.includes(country)) {
      names.set(nickname, countryRegion(country));
    }
  }
  for (const [name, region] of Object.entries(AREAS)) {
    names.set(name, region);
  }
  const sorted = [...names];
  sorted.sort(([a], [b]) => b.length - a.length);
  return sorted;
}

/** The region a question names, if any. */
export function regionIn(question: string, names: readonly [string, Region][]): Region | null {
  const words = plainWords(question);
  for (const [name, region] of names) {
    if (name !== "" && words.includes(` ${name} `)) {
      return region;
    }
  }
  return null;
}

export interface Asked {
  readonly region: Region | null;
  readonly verdict: "yes" | "no" | "sortof" | "correct";
}

/** Where the globe should look after these answers: the most specific region Bark said yes to, latest first among equals. */
export function focusOf(turns: readonly Asked[]): Region | null {
  let focus: Region | null = null;
  for (const turn of turns) {
    if (
      turn.verdict === "yes" &&
      turn.region !== null &&
      (focus === null || turn.region.level >= focus.level)
    ) {
      focus = turn.region;
    }
  }
  return focus;
}

/** Countries Bark said no to, to grey out. */
export function ruledOut(turns: readonly Asked[]): string[] {
  return turns.flatMap((turn) =>
    turn.verdict === "no" && turn.region?.country !== null && turn.region?.country !== undefined
      ? [turn.region.country]
      : [],
  );
}
