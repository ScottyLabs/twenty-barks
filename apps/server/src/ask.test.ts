import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./app.ts";
import { Store } from "./store.ts";
import { memoryDb } from "./testing.ts";
import { decide, editDistance } from "./ask.ts";
import { jevJudge, type Judge, type Judgment } from "./jev.ts";
import { PRACTICE } from "./secret.ts";
import { CAMPUS, campusNotes } from "./campus.ts";

const store = new Store(await memoryDb());

const odds = (partial: Partial<Judgment>): Judgment => ({
  yes: 0,
  no: 0,
  sortof: 0,
  unanswerable: 0,
  guessed: 0,
  ...partial,
});

await test("the likeliest answer wins when Jev is sure enough", () => {
  assert.equal(decide(PRACTICE, "do people paint it", odds({ yes: 1 })).verdict, "yes");
  assert.equal(decide(PRACTICE, "is it red", odds({ sortof: 0.71, no: 0.21 })).verdict, "sortof");
});

await test("a muddled or open question is unsure, which costs nothing", () => {
  const near = odds({ yes: 0.49, unanswerable: 0.35, guessed: 0.13 });
  assert.equal(decide(PRACTICE, "is it near the fence?", near).verdict, "unsure");
  assert.equal(decide(PRACTICE, "what's up dog", odds({ unanswerable: 0.92 })).verdict, "unsure");
});

await test("an answerable question with spread odds gets sort of, or an honest not sure", () => {
  const partly = odds({ no: 0.44, sortof: 0.41, yes: 0.14, unanswerable: 0.01 });
  assert.equal(decide(PRACTICE, "is it related to cfa", partly).verdict, "sortof");
  const torn = decide(
    PRACTICE,
    "is it next to the mall",
    odds({ yes: 0.45, no: 0.3, sortof: 0.19 }),
  );
  assert.equal(torn.verdict, "unsure");
  assert.doesNotMatch(torn.reply, /yes or no/u);
});

await test("a win needs the question to name the answer and Jev to read it as a guess", () => {
  const guess = odds({ yes: 1, guessed: 0.96 });
  assert.equal(decide(PRACTICE, "Is it the Fence?", guess).verdict, "correct");
  assert.equal(decide(PRACTICE, "is it the thing you're thinking of?", guess).verdict, "yes");
  assert.notEqual(
    decide(PRACTICE, "is it near the fence", odds({ guessed: 0.13 })).verdict,
    "correct",
  );
  assert.notEqual(decide(PRACTICE, "is it fenced in?", guess).verdict, "correct");
});

await test("a misspelled guess still wins, but a different word does not", () => {
  const guess = odds({ yes: 1, guessed: 0.95 });
  for (const typo of ["is it the fense", "is it the fecne", "is it the fences?"]) {
    assert.equal(decide(PRACTICE, typo, guess).verdict, "correct", typo);
  }
  const mall = { name: "the Mall", aliases: ["mall"], facts: [] };
  assert.equal(decide(mall, "is it the maal", guess).verdict, "correct");
  assert.notEqual(decide(mall, "is it a hall", odds({ no: 1, guessed: 0.08 })).verdict, "correct");
  const hunt = { name: "Hunt Library", aliases: ["hunt library"], facts: [] };
  assert.equal(decide(hunt, "is it hnt libary", guess).verdict, "correct");
  assert.equal(decide(hunt, "is it huntt library", guess).verdict, "correct");
  assert.notEqual(decide(hunt, "is it a library", guess).verdict, "correct");
});

await test("edit distance counts swapped letters as one edit and gives up early", () => {
  assert.equal(editDistance("fence", "fecne", 2), 1);
  assert.equal(editDistance("fence", "fense", 2), 1);
  assert.equal(editDistance("libary", "library", 2), 1);
  assert.equal(editDistance("fence", "carnival", 1), 2);
});

await test("the same question always gets the same line", () => {
  const a = decide(PRACTICE, "Is it made of wood?", odds({ yes: 1 }));
  const b = decide(PRACTICE, "  is it MADE of wood? ", odds({ yes: 1 }));
  assert.equal(a.reply, b.reply);
});

await test("the judge sends the facts and question to Jev under /typesafe", async () => {
  const sent: { url: string; body: unknown; auth: string | null }[] = [];
  const fakeFetch: typeof fetch = (input, init) => {
    sent.push({
      url: input instanceof Request ? input.url : input.toString(),
      body: typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : null,
      auth: new Headers(init?.headers).get("authorization"),
    });
    const answers = { answer: { probabilities: { yes: 0.9, no: 0.1 } }, guessed: { noul: 0.2 } };
    return Promise.resolve(Response.json({ answers }));
  };
  const judgment = await jevJudge("https://gateway.test/", "k", fakeFetch)(PRACTICE, "is it red");
  assert.deepEqual(judgment, { yes: 0.9, no: 0.1, sortof: 0, unanswerable: 0, guessed: 0.2 });
  assert.equal(sent[0]?.url, "https://gateway.test/typesafe/v1/systemone");
  assert.equal(sent[0]?.auth, "Bearer k");
  assert.match(JSON.stringify(sent[0]?.body), /"player_question":"is it red"/u);
});

await test("the judge sends earlier answers only once there are some", async () => {
  const bodies: string[] = [];
  const fakeFetch: typeof fetch = (_input, init) => {
    bodies.push(typeof init?.body === "string" ? init.body : "");
    return Promise.resolve(Response.json({ answers: { answer: { probabilities: { yes: 1 } } } }));
  };
  const judge = jevJudge("https://gateway.test", "k", fakeFetch);
  await judge(PRACTICE, "is it red");
  await judge(PRACTICE, "can you sit on it", [{ question: "is it furniture", answer: "no" }]);
  assert.doesNotMatch(bodies[0] ?? "", /"earlier_answers":/u);
  assert.match(
    bodies[1] ?? "",
    /"earlier_answers":\[\{"question":"is it furniture","answer":"no"\}\]/u,
  );
});

await test("a world place gets no campus notes, even one named like part of CMU", async () => {
  const bodies: string[] = [];
  const fakeFetch: typeof fetch = (_input, init) => {
    bodies.push(typeof init?.body === "string" ? init.body : "");
    return Promise.resolve(Response.json({ answers: { answer: { probabilities: { yes: 1 } } } }));
  };
  const judge = jevJudge("https://gateway.test", "k", fakeFetch);
  const mall = {
    name: "the National Mall",
    aliases: ["national mall"],
    facts: ["In Washington, D.C."],
  };
  await judge(mall, "is it on the mall");
  await judge({ ...mall, world: true }, "is it on the mall");
  assert.match(bodies[0] ?? "", /Doherty Hall/u);
  assert.match(bodies[1] ?? "", /"campus_notes":\[\]/u);
});

await test("the judge tries once more after a dropped connection or a busy gateway", async () => {
  let calls = 0;
  const flaky: typeof fetch = () => {
    calls += 1;
    if (calls === 1) {
      return Promise.reject(new TypeError("fetch failed"));
    }
    if (calls === 3) {
      return Promise.resolve(new Response("busy", { status: 529 }));
    }
    return Promise.resolve(Response.json({ answers: { answer: { probabilities: { yes: 1 } } } }));
  };
  const judge = jevJudge("https://gateway.test", "k", flaky);
  assert.equal((await judge(PRACTICE, "is it red")).yes, 1);
  assert.equal(calls, 2);
  assert.equal((await judge(PRACTICE, "is it blue")).yes, 1);
  assert.equal(calls, 4);
});

const ask = (app: ReturnType<typeof createApp>, body: unknown) =>
  app.request("/api/practice/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const appWith = (judge: Judge | null, questionsPerMinute = 30) =>
  createApp({
    store,
    staticDir: null,
    pingDatabase: () => Promise.resolve(),
    commitHash: null,
    judge,
    questionsPerMinute,
  });

await test("asking returns Bark's verdict and reply, without the answer", async () => {
  const res = await ask(
    appWith(() => Promise.resolve(odds({ no: 1 }))),
    { question: "can you eat it" },
  );
  assert.equal(res.status, 200);
  const body = JSON.stringify(await res.json());
  assert.match(body, /"verdict":"no"/u);
  assert.doesNotMatch(body, /fence/iu);
});

await test("bad questions, a missing gateway, a failing judge, and floods are refused", async () => {
  const fine = appWith(() => Promise.resolve(odds({ yes: 1 })), 2);
  assert.equal((await ask(fine, { question: "" })).status, 400);
  assert.equal((await ask(fine, { question: "x".repeat(121) })).status, 400);
  assert.equal((await ask(fine, { nope: 1 })).status, 400);
  assert.equal((await ask(appWith(null), { question: "is it red" })).status, 503);
  const broken = appWith(() => Promise.reject(new Error("down")));
  assert.equal((await ask(broken, { question: "is it red" })).status, 502);
  assert.equal((await ask(fine, { question: "a?" })).status, 200);
  assert.equal((await ask(fine, { question: "b?" })).status, 200);
  assert.equal((await ask(fine, { question: "c?" })).status, 429);
});

const BARE = { name: "the thing", facts: ["It is round."] };
const about = (notes: readonly string[], start: string): boolean =>
  notes.some((note) => note.startsWith(start));

await test("a question brings in the notes it names, abbreviations included", () => {
  assert.ok(about(campusNotes(BARE, "is it related to cfa"), "CFA: the College of Fine Arts"));
  assert.ok(about(campusNotes(BARE, "Is it on the Mall?"), "The Mall:"));
  assert.ok(about(campusNotes(BARE, "is it close to cohon"), "The Cohon University Center"));
  assert.deepEqual(campusNotes(BARE, "is it round"), []);
});

await test("the secret's own facts bring in the landmarks they mention", () => {
  const notes = campusNotes(PRACTICE, "is it on the mall");
  assert.ok(about(notes, "The Mall:"));
  assert.ok(about(notes, "The Cut:"));
});

await test("terms match whole words only", () => {
  assert.equal(about(campusNotes(BARE, "is it cute"), "The Cut:"), false);
  assert.equal(about(campusNotes(BARE, "is it a smaller thing"), "The Mall:"), false);
});

await test("every term is lowercase, so it can match", () => {
  for (const entry of CAMPUS) {
    for (const term of entry.terms) {
      assert.equal(term, term.toLowerCase());
    }
  }
});
