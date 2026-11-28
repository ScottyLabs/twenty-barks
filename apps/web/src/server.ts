import { type Theme, themeOf } from "./theme.ts";
import type { Verdict } from "./practice.ts";

/* Small readers for parsed JSON, so nothing from the network is trusted by assertion. */

function at(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (Reflect.get(value, key) as unknown)
    : undefined;
}
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown): number => (typeof value === "number" ? value : 0);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? (value as unknown[]) : []);
const strings = (value: unknown): string[] =>
  list(value).filter((item): item is string => typeof item === "string");

const VERDICTS: readonly Verdict[] = ["yes", "no", "sortof", "correct"];
const verdictOf = (value: unknown): Verdict | null =>
  VERDICTS.find((verdict) => verdict === value) ?? null;

/** Where to send page views; null outside production. */
export interface Analytics {
  readonly key: string;
  readonly host: string;
}

function analyticsOf(body: unknown): Analytics | null {
  const analytics = at(body, "analytics");
  const key = str(at(analytics, "key"));
  const host = str(at(analytics, "host"));
  return key === null || host === null ? null : { key, host };
}

export interface Me {
  readonly user: {
    readonly name: string;
    readonly admin: boolean;
    readonly theme: Theme;
  } | null;
  readonly loginAvailable: boolean;
  readonly analytics: Analytics | null;
}

export interface DailyTurn {
  readonly question: string;
  readonly verdict: Verdict;
  readonly reply: string;
}

export interface GameView {
  readonly id: string;
  readonly day: string;
  readonly turns: readonly DailyTurn[];
  readonly won: boolean;
  readonly finished: boolean;
  readonly questionsLeft: number;
  readonly answer: string | null;
  /** Where a world answer is, once the game is over. */
  readonly place: { readonly name: string; readonly lat: number; readonly lon: number } | null;
}

export interface Today {
  readonly day: string;
  readonly puzzle: boolean;
  readonly game: GameView | null;
}

/** The two games: the daily CMU puzzle, and the daily place somewhere in the world. */
export type Kind = "campus" | "world";

/** Each game's daily routes. */
export const TODAY: Readonly<Record<Kind, string>> = {
  campus: "/api/today",
  world: "/api/world/today",
};

export interface Puzzle {
  readonly day: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly facts: readonly string[];
  readonly lat: number | null;
  readonly lon: number | null;
}

const numOrNull = (value: unknown): number | null => (typeof value === "number" ? value : null);

function placeOf(value: unknown): GameView["place"] {
  const name = str(at(value, "name"));
  const lat = numOrNull(at(value, "lat"));
  const lon = numOrNull(at(value, "lon"));
  return name === null || lat === null || lon === null ? null : { name, lat, lon };
}

function turnOf(value: unknown): DailyTurn | null {
  const verdict = verdictOf(at(value, "verdict"));
  const question = str(at(value, "question"));
  return verdict === null || question === null
    ? null
    : { question, verdict, reply: str(at(value, "reply")) ?? "" };
}

export function gameOf(value: unknown): GameView | null {
  const id = str(at(value, "id"));
  if (id === null) {
    return null;
  }
  return {
    id,
    day: str(at(value, "day")) ?? "",
    turns: list(at(value, "turns"))
      .map((turn) => turnOf(turn))
      .filter((turn) => turn !== null),
    won: at(value, "won") === true,
    finished: at(value, "finished") === true,
    questionsLeft: num(at(value, "questionsLeft")),
    answer: str(at(value, "answer")),
    place: placeOf(at(value, "place")),
  };
}

export function puzzleOf(value: unknown): Puzzle {
  return {
    day: str(at(value, "day")) ?? "",
    name: str(at(value, "name")) ?? "",
    aliases: strings(at(value, "aliases")),
    facts: strings(at(value, "facts")),
    lat: numOrNull(at(value, "lat")),
    lon: numOrNull(at(value, "lon")),
  };
}

export { at, list, num, str };

export async function getJson(path: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(path, { credentials: "same-origin" });
  return { status: res.status, body: (await res.json()) as unknown };
}

export async function sendJson(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
): Promise<{ status: number; body: unknown }> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text === "" ? null : (JSON.parse(text) as unknown) };
}

export async function fetchMe(): Promise<Me> {
  const { body } = await getJson("/api/me");
  const user = at(body, "user");
  return {
    user:
      user === null || user === undefined
        ? null
        : {
            name: str(at(user, "name")) ?? "Player",
            admin: at(user, "admin") === true,
            theme: themeOf(at(user, "theme")),
          },
    loginAvailable: at(body, "loginAvailable") === true,
    analytics: analyticsOf(body),
  };
}

export async function fetchToday(carried: string | null, kind: Kind = "campus"): Promise<Today> {
  const query = carried === null ? "" : `?game=${encodeURIComponent(carried)}`;
  const { body } = await getJson(`${TODAY[kind]}${query}`);
  return {
    day: str(at(body, "day")) ?? "",
    puzzle: at(body, "puzzle") === true,
    game: gameOf(at(body, "game")),
  };
}

export function loginHref(returnTo: string): string {
  return `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`;
}

export async function logout(): Promise<void> {
  await sendJson("/api/auth/logout", "POST");
}

/** Saves the signed-in player's default look to their account. */
export async function saveTheme(theme: Theme): Promise<boolean> {
  const { status } = await sendJson("/api/me/theme", "PUT", { theme });
  return status === 200;
}

export async function fetchScores(): Promise<unknown> {
  const { status, body } = await getJson("/api/me/scores");
  return status === 200 ? body : null;
}
