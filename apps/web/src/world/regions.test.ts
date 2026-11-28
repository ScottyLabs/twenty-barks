import assert from "node:assert/strict";
import { test } from "node:test";
import { type Asked, focusOf, gazetteer, regionIn, ruledOut } from "./regions.ts";

const COUNTRIES = [
  "United States of America",
  "France",
  "South Korea",
  "North Korea",
  "Brazil",
  "Georgia",
  "Ecuador",
  "Australia",
  "Côte d'Ivoire",
];
const STATES = ["Texas", "Georgia", "Florida", "New York", "Maine", "California", "Kansas"];
const names = gazetteer(COUNTRIES, STATES);
const find = (question: string, focus = null as ReturnType<typeof focusOf>) =>
  regionIn(question, names, focus);

await test("a question names countries, nicknames, continents, and hemispheres", () => {
  assert.equal(find("Is it in France?").region?.label, "France");
  assert.equal(find("is it in america").region?.label, "the United States");
  assert.equal(find("is it in the americas").region?.label, "the Americas");
  assert.equal(find("is it in south america").region?.label, "South America");
  assert.equal(find("is it in north korea").region?.label, "North Korea");
  assert.equal(find("is it in korea").region?.label, "South Korea");
  assert.equal(find("is it in cote d'ivoire").region?.label, "Côte d'Ivoire");
  assert.equal(find("is it in the southern hemisphere").region?.level, 0);
  assert.equal(find("is it a big city").region, null);
  assert.equal(find("is it in francesville").region, null);
});

await test("US states and regions are read as such once the player is in the United States", () => {
  const usa = find("is it in america").region;
  assert.equal(find("is it in texas").region?.label, "Texas");
  // Georgia is a country unless the player has narrowed things to the United States.
  assert.equal(find("is it in georgia").region?.shapes[0]?.kind, "country");
  assert.equal(find("is it in georgia", usa).region?.shapes[0]?.kind, "state");
  // So is the East Coast, which Australia has too.
  assert.equal(find("is it on the east coast").region, null);
  const coast = find("is it on the east coast", usa).region;
  assert.equal(coast?.label, "the East Coast");
  assert.ok(coast?.shapes.some((shape) => shape.name === "Florida"));
  assert.equal(find("is it in the south west of america").region?.label, "the Southwest");
});

await test("the globe moves only to a more specific yes", () => {
  const turns: Asked[] = [
    { ...find("is it in europe"), verdict: "yes" },
    { ...find("is it in brazil"), verdict: "no" },
    { ...find("is it in france"), verdict: "yes" },
    { ...find("is it in the northern hemisphere"), verdict: "yes" },
    { ...find("is it big"), verdict: "yes" },
  ];
  assert.equal(focusOf(turns)?.label, "France");
  assert.equal(focusOf(turns.slice(0, 2))?.label, "Europe");
  assert.equal(focusOf([]), null);
});

await test("a no greys out what it rules out, but not a place it only qualifies", () => {
  const turns: Asked[] = [
    { ...find("is it in brazil"), verdict: "no" },
    { ...find("is it near kansas"), verdict: "no" },
    { ...find("is it in the central south of america"), verdict: "no" },
    { ...find("is it in the north of france"), verdict: "no" },
  ];
  assert.deepEqual(
    ruledOut(turns).map((shape) => shape.name),
    ["Brazil", "Kansas"],
  );
});

await test("Quito: a no to America keeps the United States out of focus", () => {
  // With the judge reading "America" as the United States, the answers for Quito run like this.
  const turns: Asked[] = [
    { ...find("is it in america"), verdict: "no" },
    { ...find("is it in the americas"), verdict: "yes" },
    { ...find("is it in south america"), verdict: "yes" },
    { ...find("is it in ecuador"), verdict: "yes" },
  ];
  assert.equal(focusOf(turns)?.label, "Ecuador");
  assert.deepEqual(
    ruledOut(turns).map((shape) => shape.name),
    ["United States of America"],
  );
});
