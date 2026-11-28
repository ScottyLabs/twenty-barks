// Which part of the world a question is about, so the globe can zoom there when Bark says yes and grey it out when he says no.
import { AREAS, NICKNAMES, STATE_NICKNAMES, US_AREAS, type View } from "./places.ts";

export type { View } from "./places.ts";

/** How specific a region is: 0 hemisphere, 1 continent, 2 area, 3 country or US region, 4 US state. A yes only moves the globe to something at least as specific as where it already is. */
export type Level = 0 | 1 | 2 | 3 | 4;

/** One outline on the map: a country on the world map, or a state on the US map. */
export interface Shape {
  readonly kind: "country" | "state";
  readonly name: string;
}

export interface Region {
  readonly label: string;
  readonly level: Level;
  /** The outlines to highlight; none for continents and wider areas, which are only looked at. */
  readonly shapes: readonly Shape[];
  /** Where to look, or null to fit the view to the shapes. */
  readonly view: View | null;
  /** Inside the United States, so US-only names like "the East Coast" make sense after it. */
  readonly us: boolean;
}

/** A name a question might use. Some only count once the player is narrowing down the United States, like Georgia (also a country) or the East Coast (Australia has one too). */
interface Name {
  readonly name: string;
  readonly region: Region;
  readonly needsUs: boolean;
}

const USA = "United States of America";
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
  const usa = country === USA;
  return {
    label: usa ? "the United States" : country,
    level: 3,
    shapes: [{ kind: "country", name: country }],
    view: usa ? LOWER_48 : null,
    us: usa,
  };
}

const stateRegion = (state: string): Region => ({
  label: state,
  level: 4,
  shapes: [{ kind: "state", name: state }],
  view: null,
  us: true,
});

function countryNames(countries: readonly string[]): Name[] {
  const names = countries.map((country) => ({
    name: plainWords(country).trim(),
    region: countryRegion(country),
    needsUs: false,
  }));
  for (const [nickname, country] of Object.entries(NICKNAMES)) {
    if (countries.includes(country)) {
      names.push({ name: nickname, region: countryRegion(country), needsUs: false });
    }
  }
  return names;
}

function stateNames(states: readonly string[], countries: readonly string[]): Name[] {
  const plainCountries = new Set(countries.map((country) => plainWords(country).trim()));
  const names = states.map((state) => {
    const name = plainWords(state).trim();
    return { name, region: stateRegion(state), needsUs: plainCountries.has(name) };
  });
  for (const [nickname, state] of Object.entries(STATE_NICKNAMES)) {
    if (states.includes(state)) {
      names.push({ name: nickname, region: stateRegion(state), needsUs: false });
    }
  }
  for (const [name, area] of Object.entries(US_AREAS)) {
    const shapes = area.states
      .filter((state) => states.includes(state))
      .map((state) => ({ kind: "state" as const, name: state }));
    names.push({
      name,
      region: { label: area.label, level: 3, shapes, view: null, us: true },
      needsUs: true,
    });
  }
  return names;
}

function areaNames(): Name[] {
  return Object.entries(AREAS).map(([name, area]) => ({
    name,
    region: { label: area.label, level: area.level, shapes: [], view: area.view, us: false },
    needsUs: false,
  }));
}

/** Every name a question might use, longest first so "south america" wins over "america", and US-only readings first among equals. */
export function gazetteer(
  countries: readonly string[],
  states: readonly string[] = [],
): readonly Name[] {
  const names = [...stateNames(states, countries), ...countryNames(countries), ...areaNames()];
  names.sort((a, b) => b.name.length - a.name.length || Number(b.needsUs) - Number(a.needsUs));
  return names;
}

/** Words that make a question about part of a place, so a no to it rules nothing out: "the south of America". */
const QUALIFIERS =
  /\b(north|south|east|west|central|northern|southern|eastern|western|northeast|northwest|southeast|southwest|coast|coastal|part|side|half|corner|border|outside)\b/u;
const MENTIONS_US = / (america|usa|united states|the states|us|u s) /u;

export interface Match {
  readonly region: Region | null;
  /** The question is about only part of the region, or somewhere relative to it. */
  readonly qualified: boolean;
}

/**
 * The region a question names, if any. `focus` is where the player has narrowed things down to so far, which settles names like Georgia.
 */
export function regionIn(question: string, names: readonly Name[], focus: Region | null): Match {
  const words = plainWords(question);
  const inUs = focus?.us === true || MENTIONS_US.test(words);
  const found = names.find(
    (entry) => entry.name !== "" && words.includes(` ${entry.name} `) && (inUs || !entry.needsUs),
  );
  if (found === undefined) {
    return { region: null, qualified: false };
  }
  const rest = words.replace(` ${found.name} `, " ");
  return { region: found.region, qualified: QUALIFIERS.test(rest) };
}

export interface Asked extends Match {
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

/** Outlines Bark said no to, to grey out. A no to only part of a place, or to somewhere near it, rules none of it out. */
export function ruledOut(turns: readonly Asked[]): Shape[] {
  return turns.flatMap((turn) =>
    turn.verdict === "no" && !turn.qualified && turn.region !== null ? turn.region.shapes : [],
  );
}
