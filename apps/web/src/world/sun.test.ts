import assert from "node:assert/strict";
import { test } from "node:test";
import { isNight, subsolarPoint } from "./sun.ts";

const PITTSBURGH = { lat: 40.44, lon: -80 };
const TOKYO = { lat: 35.68, lon: 139.69 };

await test("the sun is over the equator at the equinox and the tropic at the solstice", () => {
  const march = subsolarPoint(new Date("2026-03-20T12:00:00Z"));
  assert.ok(Math.abs(march.lat) < 0.6, `lat ${march.lat}`);
  // At noon UTC the sun is near Greenwich, off by the equation of time (about 7 minutes, or 2 degrees, in March).
  assert.ok(Math.abs(march.lon) < 3, `lon ${march.lon}`);
  const june = subsolarPoint(new Date("2026-06-21T12:00:00Z"));
  assert.ok(Math.abs(june.lat - 23.44) < 0.3, `lat ${june.lat}`);
  const december = subsolarPoint(new Date("2026-12-21T12:00:00Z"));
  assert.ok(Math.abs(december.lat + 23.44) < 0.3, `lat ${december.lat}`);
});

await test("the sun moves west 15 degrees an hour", () => {
  const noon = subsolarPoint(new Date("2026-03-20T12:00:00Z"));
  const later = subsolarPoint(new Date("2026-03-20T13:00:00Z"));
  assert.ok(Math.abs(noon.lon - later.lon - 15) < 0.1);
});

await test("an evening in late November is night in Pittsburgh and morning in Tokyo", () => {
  const evening = new Date("2026-11-28T00:30:00Z");
  assert.equal(isNight(PITTSBURGH, evening), true);
  assert.equal(isNight(TOKYO, evening), false);
  const noonInPittsburgh = new Date("2026-11-27T17:00:00Z");
  assert.equal(isNight(PITTSBURGH, noonInPittsburgh), false);
});
