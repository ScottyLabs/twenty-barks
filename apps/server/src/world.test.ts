import assert from "node:assert/strict";
import { test } from "node:test";
import type { Judge } from "./jev.ts";
import { at, odds, testApp } from "./testing.ts";
import { newWorldKey, open, PLACES, seal, secretOf } from "./world.ts";

const PARIS = PLACES.findIndex((place) => place.name === "Paris");

const BUENOS_AIRES = PLACES.findIndex((place) => place.name === "Buenos Aires");

/** Says yes to everything, and reads anything that looks like naming a city as the winning guess. */
const judge: Judge = (_secret, question) =>
  Promise.resolve(odds({ yes: 1, guessed: /paris|buenos/iu.test(question) ? 0.95 : 0 }));

const post = (body: unknown) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

async function world(place = PARIS) {
  const { app } = await testApp({ judge, world: { pick: () => place } });
  const start = (await (await app.request("/api/world/new", post({}))).json()) as unknown;
  const ask = async (token: unknown, question: string) => {
    const res = await app.request("/api/world/ask", post({ token, question }));
    return { status: res.status, body: (await res.json()) as unknown };
  };
  return { start, ask };
}

await test("every place has sensible coordinates and plain-letter names", () => {
  assert.ok(PLACES.length >= 50);
  for (const place of PLACES) {
    assert.ok(Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180, place.name);
    assert.ok(
      secretOf(place).aliases.every((alias) => /^[a-z ]+$/u.test(alias)),
      place.name,
    );
  }
});

await test("a sealed round cannot be read or changed by the player", async () => {
  const key = await newWorldKey();
  const token = await seal(key, { place: PARIS, asked: 3, won: false });
  assert.doesNotMatch(token, /paris/iu);
  assert.deepEqual(await open(key, token), { place: PARIS, asked: 3, won: false });
  const flipped = `${token.slice(0, -2)}${token.endsWith("A") ? "B" : "A"}${token.at(-1) ?? ""}`;
  assert.equal(await open(key, flipped), null);
  assert.equal(await open(await newWorldKey(), token), null);
  assert.equal(await open(key, "junk"), null);
});

await test("a new round hides the place until it is won", async () => {
  const { start, ask } = await world();
  assert.equal(at(start, "place"), null);
  assert.equal(at(start, "questionsLeft"), 20);
  const yes = await ask(at(start, "token"), "is it in europe");
  assert.equal(at(yes.body, "verdict"), "yes");
  assert.equal(at(yes.body, "questionsLeft"), 19);
  assert.equal(at(yes.body, "place"), null);
  const won = await ask(at(yes.body, "token"), "is it Paris?");
  assert.equal(at(won.body, "verdict"), "correct");
  assert.equal(at(won.body, "finished"), true);
  assert.equal(at(won.body, "place", "name"), "Paris");
  assert.equal((await ask(at(won.body, "token"), "is it big")).status, 409);
});

await test("a misspelled city still wins", async () => {
  const { start, ask } = await world(BUENOS_AIRES);
  const won = await ask(at(start, "token"), "is it buenos aries");
  assert.equal(at(won.body, "verdict"), "correct");
  assert.equal(at(won.body, "won"), true);
});

await test("twenty questions end the round and reveal the place", async () => {
  const { start, ask } = await world();
  const askAll = async (token: unknown, left: number): Promise<unknown> => {
    const { body } = await ask(token, `question ${left}`);
    return left === 1 ? body : askAll(at(body, "token"), left - 1);
  };
  const last = await askAll(at(start, "token"), 20);
  assert.equal(at(last, "finished"), true);
  assert.equal(at(last, "won"), false);
  assert.equal(at(last, "place", "country"), "France");
});

await test("a forged token is refused", async () => {
  const { ask } = await world();
  assert.equal((await ask("not-a-round", "is it in europe")).status, 400);
});
