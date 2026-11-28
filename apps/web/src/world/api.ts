import type { Verdict } from "../practice.ts";
import {
  at,
  type DailyTurn,
  fetchToday,
  gameOf,
  type GameView,
  sendJson,
  str,
  TODAY,
} from "../server.ts";

/** Where the answer was, once a round is over. */
export interface Revealed {
  /** As players should see it, like "Kyoto, Japan" or "the Eiffel Tower". */
  readonly name: string;
  readonly lat: number;
  readonly lon: number;
}

/** Today's round as the server last described it. */
export interface WorldView {
  readonly day: string;
  /** The game's id, or null before the first question. */
  readonly handle: string | null;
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

/** Where a daily world game played without signing in is remembered, as the CMU game does. */
const CARRIED = "twenty-barks:world-game";

function carried(): string | null {
  try {
    return globalThis.localStorage.getItem(CARRIED);
  } catch {
    return null;
  }
}

function remember(id: string): void {
  try {
    globalThis.localStorage.setItem(CARRIED, id);
  } catch {
    // Private windows may refuse; the game still works until the page closes.
  }
}

function dailyOf(day: string, game: GameView | null): WorldView {
  return {
    day,
    handle: game?.id ?? null,
    questionsLeft: game?.questionsLeft ?? 20,
    finished: game?.finished ?? false,
    won: game?.won ?? false,
    place: game?.place ?? null,
  };
}

export interface WorldToday {
  readonly view: WorldView;
  /** Questions already asked today, for a player coming back. */
  readonly turns: readonly DailyTurn[];
}

/** Today's place; "none" when no place is set for today, or null when the server cannot be reached. */
export async function fetchWorldToday(): Promise<WorldToday | "none" | null> {
  try {
    const today = await fetchToday(carried(), "world");
    return today.puzzle
      ? { view: dailyOf(today.day, today.game), turns: today.game?.turns ?? [] }
      : "none";
  } catch {
    return null;
  }
}

async function send(
  view: WorldView,
  question: string,
): Promise<{ body: unknown; next: WorldView | null }> {
  const { body } = await sendJson(`${TODAY.world}/ask`, "POST", { question, gameId: view.handle });
  const game = gameOf(at(body, "game"));
  if (game !== null) {
    remember(game.id);
  }
  return { body, next: game === null ? null : dailyOf(view.day, game) };
}

export async function askWorld(view: WorldView, question: string): Promise<WorldReply> {
  try {
    const { body, next } = await send(view, question);
    const said = str(at(body, "verdict"));
    const verdict = VERDICTS.find((known) => known === said) ?? null;
    const reply = str(at(body, "reply")) ?? str(at(body, "error")) ?? "Hmm, something went wrong.";
    return { view: next, verdict, reply };
  } catch {
    return { view: null, verdict: null, reply: "Bark lost his connection. Try again?" };
  }
}
