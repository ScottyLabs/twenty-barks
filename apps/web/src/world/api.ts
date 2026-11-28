import type { Verdict } from "../practice.ts";
import { at, num, sendJson, str } from "../server.ts";

/** Where the answer was, once a round is over. */
export interface Revealed {
  readonly name: string;
  readonly country: string;
  readonly lat: number;
  readonly lon: number;
}

/** A round as the server last described it. The token carries the round; the page never sees the answer inside it. */
export interface WorldView {
  readonly token: string;
  readonly questionsLeft: number;
  readonly finished: boolean;
  readonly won: boolean;
  readonly place: Revealed | null;
}

export interface WorldReply {
  readonly view: WorldView | null;
  /** Bark's verdict, or null when he could not answer and no bone was used. */
  readonly verdict: Verdict | null;
  readonly reply: string;
}

const VERDICTS: readonly Verdict[] = ["yes", "no", "sortof", "correct"];

function revealedOf(value: unknown): Revealed | null {
  const name = str(at(value, "name"));
  const country = str(at(value, "country"));
  return name === null || country === null
    ? null
    : { name, country, lat: num(at(value, "lat")), lon: num(at(value, "lon")) };
}

function viewOf(body: unknown): WorldView | null {
  const token = str(at(body, "token"));
  if (token === null) {
    return null;
  }
  return {
    token,
    questionsLeft: num(at(body, "questionsLeft")),
    finished: at(body, "finished") === true,
    won: at(body, "won") === true,
    place: revealedOf(at(body, "place")),
  };
}

export async function newWorld(): Promise<WorldView | null> {
  try {
    return viewOf((await sendJson("/api/world/new", "POST", {})).body);
  } catch {
    return null;
  }
}

export async function askWorld(token: string, question: string): Promise<WorldReply> {
  try {
    const { body } = await sendJson("/api/world/ask", "POST", { token, question });
    const said = str(at(body, "verdict"));
    const verdict = VERDICTS.find((known) => known === said) ?? null;
    const reply = str(at(body, "reply")) ?? str(at(body, "error")) ?? "Hmm, something went wrong.";
    return { view: viewOf(body), verdict, reply };
  } catch {
    return { view: null, verdict: null, reply: "Bark lost his connection. Try again?" };
  }
}
