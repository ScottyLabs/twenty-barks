// The names players use for parts of the world, beyond the countries and states on the map.

/** Where the globe looks: a centre in degrees [longitude, latitude], and roughly how many degrees across to show. */
export interface View {
  readonly center: readonly [number, number];
  readonly span: number;
}

/** Hemispheres, continents, and well-known areas, with where to look for each. Levels: 0 hemisphere, 1 continent, 2 area. */
export const AREAS: Readonly<Record<string, { label: string; level: 0 | 1 | 2; view: View }>> = {
  "northern hemisphere": {
    label: "the Northern Hemisphere",
    level: 0,
    view: { center: [0, 50], span: 180 },
  },
  "southern hemisphere": {
    label: "the Southern Hemisphere",
    level: 0,
    view: { center: [0, -50], span: 180 },
  },
  "eastern hemisphere": {
    label: "the Eastern Hemisphere",
    level: 0,
    view: { center: [80, 10], span: 180 },
  },
  "western hemisphere": {
    label: "the Western Hemisphere",
    level: 0,
    view: { center: [-80, 10], span: 180 },
  },
  americas: { label: "the Americas", level: 0, view: { center: [-80, 10], span: 150 } },
  "north america": { label: "North America", level: 1, view: { center: [-100, 45], span: 70 } },
  "south america": { label: "South America", level: 1, view: { center: [-60, -18], span: 60 } },
  "latin america": { label: "Latin America", level: 1, view: { center: [-75, -5], span: 75 } },
  europe: { label: "Europe", level: 1, view: { center: [15, 52], span: 42 } },
  africa: { label: "Africa", level: 1, view: { center: [20, 3], span: 75 } },
  asia: { label: "Asia", level: 1, view: { center: [90, 35], span: 85 } },
  oceania: { label: "Oceania", level: 1, view: { center: [145, -25], span: 60 } },
  "central america": { label: "Central America", level: 2, view: { center: [-86, 14], span: 22 } },
  caribbean: { label: "the Caribbean", level: 2, view: { center: [-73, 18], span: 25 } },
  "middle east": { label: "the Middle East", level: 2, view: { center: [45, 28], span: 32 } },
  "east asia": { label: "East Asia", level: 2, view: { center: [118, 35], span: 40 } },
  "south asia": { label: "South Asia", level: 2, view: { center: [80, 22], span: 32 } },
  "southeast asia": { label: "Southeast Asia", level: 2, view: { center: [112, 8], span: 38 } },
  "central asia": { label: "Central Asia", level: 2, view: { center: [65, 42], span: 32 } },
  scandinavia: { label: "Scandinavia", level: 2, view: { center: [15, 63], span: 22 } },
  "western europe": { label: "Western Europe", level: 2, view: { center: [3, 48], span: 22 } },
  "eastern europe": { label: "Eastern Europe", level: 2, view: { center: [28, 50], span: 28 } },
  "southern europe": { label: "Southern Europe", level: 2, view: { center: [15, 41], span: 26 } },
  mediterranean: { label: "the Mediterranean", level: 2, view: { center: [16, 38], span: 32 } },
  "north africa": { label: "North Africa", level: 2, view: { center: [12, 27], span: 40 } },
  "west africa": { label: "West Africa", level: 2, view: { center: [-3, 12], span: 30 } },
  "east africa": { label: "East Africa", level: 2, view: { center: [37, 0], span: 30 } },
  "southern africa": { label: "Southern Africa", level: 2, view: { center: [24, -25], span: 30 } },
};

/** Other names players use for countries, mapped to the world map's names. "America" on its own means the United States, as the judge is told too. */
export const NICKNAMES: Readonly<Record<string, string>> = {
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
};

/** Other names for US states, mapped to the state map's names. */
export const STATE_NICKNAMES: Readonly<Record<string, string>> = {
  "washington dc": "District of Columbia",
  "washington d c": "District of Columbia",
  dc: "District of Columbia",
  "d c": "District of Columbia",
};

const NE = ["Maine", "New Hampshire", "Vermont", "Massachusetts", "Rhode Island", "Connecticut"];
const MID_ATLANTIC = ["New York", "New Jersey", "Pennsylvania"];
const SOUTHEAST = [
  "Florida",
  "Georgia",
  "South Carolina",
  "North Carolina",
  "Virginia",
  "West Virginia",
  "Tennessee",
  "Kentucky",
  "Alabama",
  "Mississippi",
  "Louisiana",
  "Arkansas",
];
const MIDWEST = [
  "Ohio",
  "Indiana",
  "Illinois",
  "Michigan",
  "Wisconsin",
  "Minnesota",
  "Iowa",
  "Missouri",
  "North Dakota",
  "South Dakota",
  "Nebraska",
  "Kansas",
];

/** Regions of the United States, as the states they take in. */
export const US_AREAS: Readonly<Record<string, { label: string; states: readonly string[] }>> = {
  "east coast": {
    label: "the East Coast",
    states: [
      "Maine",
      "New Hampshire",
      "Massachusetts",
      "Rhode Island",
      "Connecticut",
      "New York",
      "New Jersey",
      "Delaware",
      "Maryland",
      "District of Columbia",
      "Virginia",
      "North Carolina",
      "South Carolina",
      "Georgia",
      "Florida",
    ],
  },
  "west coast": { label: "the West Coast", states: ["Washington", "Oregon", "California"] },
  midwest: { label: "the Midwest", states: MIDWEST },
  "mid west": { label: "the Midwest", states: MIDWEST },
  "new england": { label: "New England", states: NE },
  northeast: { label: "the Northeast", states: [...NE, ...MID_ATLANTIC] },
  "north east": { label: "the Northeast", states: [...NE, ...MID_ATLANTIC] },
  southeast: { label: "the Southeast", states: SOUTHEAST },
  "south east": { label: "the Southeast", states: SOUTHEAST },
  southwest: {
    label: "the Southwest",
    states: ["Arizona", "New Mexico", "Texas", "Oklahoma", "Nevada"],
  },
  "south west": {
    label: "the Southwest",
    states: ["Arizona", "New Mexico", "Texas", "Oklahoma", "Nevada"],
  },
  "pacific northwest": {
    label: "the Pacific Northwest",
    states: ["Washington", "Oregon", "Idaho"],
  },
  "gulf coast": {
    label: "the Gulf Coast",
    states: ["Texas", "Louisiana", "Mississippi", "Alabama", "Florida"],
  },
  "great lakes": {
    label: "the Great Lakes",
    states: [
      "Minnesota",
      "Wisconsin",
      "Illinois",
      "Indiana",
      "Michigan",
      "Ohio",
      "Pennsylvania",
      "New York",
    ],
  },
  "deep south": {
    label: "the Deep South",
    states: ["Louisiana", "Mississippi", "Alabama", "Georgia", "South Carolina"],
  },
  "mountain west": {
    label: "the Mountain West",
    states: ["Montana", "Idaho", "Wyoming", "Colorado", "Utah", "Nevada"],
  },
};
