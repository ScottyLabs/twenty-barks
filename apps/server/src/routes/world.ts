import type { Hono } from "hono";
import { decide, MAX_QUESTION_LENGTH } from "../ask.ts";
import { type AppEnv, jsonBody, stringField } from "../context.ts";
import { QUESTION_LIMIT } from "../game.ts";
import type { Judge } from "../jev.ts";
import type { RateLimit } from "../limit.ts";
import { newWorldKey, open, PLACES, randomPlace, type Round, seal, secretOf } from "../world.ts";
import { clientOf } from "./game.ts";

export interface WorldOptions {
  readonly judge: Judge | null;
  readonly limit: RateLimit;
  /** Seals rounds; a fresh one per process unless given. */
  readonly key?: Promise<CryptoKey>;
  /** Picks the place for a new round. */
  readonly pick?: () => number;
}

/** Accents would stop "São Paulo" from matching "sao paulo", so they are dropped before deciding. */
function plain(text: string): string {
  return text.normalize("NFD").replaceAll(/\p{M}/gu, "");
}

/** What the player may see of a round: where it stands, and the place only once it is over. */
async function viewOf(key: CryptoKey, round: Round) {
  const finished = round.won || round.asked >= QUESTION_LIMIT;
  const place = PLACES[round.place];
  return {
    token: await seal(key, round),
    questionsLeft: QUESTION_LIMIT - round.asked,
    finished,
    won: round.won,
    place:
      finished && place !== undefined
        ? { name: place.name, country: place.country, lat: place.lat, lon: place.lon }
        : null,
  };
}

/**
 * The world round: Bark thinks of a city anywhere, and the player has twenty questions to find it.
 *
 * Nothing is stored. The round travels with the player as a sealed token, and each answer hands back a new one.
 */
export function addWorld(app: Hono<AppEnv>, options: WorldOptions): void {
  const key = options.key ?? newWorldKey();
  const pick = options.pick ?? randomPlace;

  app.post("/api/world/new", async (c) => {
    if (options.judge === null) {
      return c.json({ error: "Bark is not taking questions right now" }, 503);
    }
    return c.json(await viewOf(await key, { place: pick(), asked: 0, won: false }));
  });

  app.post("/api/world/ask", async (c) => {
    const { judge } = options;
    if (judge === null) {
      return c.json({ error: "Bark is not taking questions right now" }, 503);
    }
    const body = await jsonBody(c);
    const round = await open(await key, stringField(body, "token") ?? "");
    if (round === null) {
      return c.json({ error: "That round has ended. Start a new one!" }, 400);
    }
    const question = stringField(body, "question")?.trim() ?? "";
    if (question === "" || question.length > MAX_QUESTION_LENGTH) {
      return c.json({ error: `Ask a question of up to ${MAX_QUESTION_LENGTH} characters` }, 400);
    }
    if (round.won || round.asked >= QUESTION_LIMIT) {
      return c.json({ error: "This round is over", ...(await viewOf(await key, round)) }, 409);
    }
    if (!options.limit.allow(clientOf(c), Date.now())) {
      return c.json({ error: "Too many questions. Give Bark a minute!" }, 429);
    }
    const place = PLACES[round.place];
    if (place === undefined) {
      return c.json({ error: "That round has ended. Start a new one!" }, 400);
    }
    try {
      const secret = secretOf(place);
      const reply = decide(secret, plain(question), await judge(secret, question));
      const next =
        reply.verdict === "unsure"
          ? round
          : { ...round, asked: round.asked + 1, won: reply.verdict === "correct" };
      return c.json({ ...reply, ...(await viewOf(await key, next)) });
    } catch (error) {
      console.error("judge failed:", error instanceof Error ? error.message : error);
      return c.json({ error: "Bark could not think of an answer" }, 502);
    }
  });
}
