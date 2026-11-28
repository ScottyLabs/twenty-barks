import assert from "node:assert/strict";
import { test } from "node:test";
import { focusOf, gazetteer, regionIn, ruledOut } from "./regions.ts";

const names = gazetteer([
  "United States of America",
  "France",
  "South Korea",
  "North Korea",
  "Brazil",
  "Côte d'Ivoire",
]);

await test("a question names countries, nicknames, continents, and hemispheres", () => {
  assert.equal(regionIn("Is it in France?", names)?.country, "France");
  assert.equal(regionIn("is it in america", names)?.country, "United States of America");
  assert.equal(regionIn("is it in the USA?", names)?.label, "the United States");
  assert.equal(regionIn("is it in south america", names)?.label, "South America");
  assert.equal(regionIn("is it in north korea", names)?.country, "North Korea");
  assert.equal(regionIn("is it in korea", names)?.country, "South Korea");
  assert.equal(regionIn("is it in cote d'ivoire", names)?.country, "Côte d'Ivoire");
  assert.equal(regionIn("is it in the southern hemisphere", names)?.level, 0);
  assert.equal(regionIn("is it a big city", names), null);
  assert.equal(regionIn("is it in francesville", names), null);
});

await test("the globe moves only to a more specific yes, and greys out countries ruled out", () => {
  const europe = regionIn("europe", names);
  const france = regionIn("france", names);
  const north = regionIn("northern hemisphere", names);
  const brazil = regionIn("brazil", names);
  const turns = [
    { region: europe, verdict: "yes" },
    { region: brazil, verdict: "no" },
    { region: france, verdict: "yes" },
    { region: north, verdict: "yes" },
    { region: null, verdict: "yes" },
  ] as const;
  assert.equal(focusOf(turns)?.label, "France");
  assert.equal(focusOf(turns.slice(0, 2))?.label, "Europe");
  assert.equal(focusOf([]), null);
  assert.deepEqual(ruledOut(turns), ["Brazil"]);
});
