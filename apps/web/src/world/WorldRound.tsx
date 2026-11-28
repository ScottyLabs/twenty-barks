import { useEffect, useMemo, useState } from "react";
import type { Mood } from "../bark/moods.ts";
import { AskForm } from "../components/AskForm.tsx";
import { BarkDog } from "../components/BarkDog.tsx";
import { Bones } from "../components/Bones.tsx";
import { Bubble, Log, type Speech, THINKING } from "../components/RoundParts.tsx";
import { StandingCard } from "../components/Standing.tsx";
import {
  MAX_QUESTION_LENGTH,
  moodFor,
  normalize,
  QUESTION_LIMIT,
  SQUARES,
  type Verdict,
} from "../practice.ts";
import { askWorld, fetchWorldToday, newWorld, type WorldView } from "./api.ts";
import { type Atlas, useAtlas } from "./atlas.ts";
import { DETAIL_CREDIT } from "./detail.ts";
import { Space } from "./Space.tsx";
import { type Asked, focusOf, gazetteer, regionIn, ruledOut } from "./regions.ts";

const HELLO: Speech = {
  verdict: null,
  text: "I'm thinking of a place somewhere in the world. Ask me anything!",
};

const PRACTICE_HELLO: Speech = {
  verdict: null,
  text: "No place today yet, so I'm thinking of a practice city. Ask me anything!",
};

const UNREACHABLE: Speech = {
  verdict: null,
  text: "Bark can't reach the world right now. Try again later?",
};

const REPEAT = "You already asked that one. No bone used.";

interface Turn {
  readonly asked: string;
  readonly verdict: Verdict;
}

/** What Bark says when a round opens: hello, or welcome back to today's place. */
function greeting(view: WorldView, turns: readonly Turn[]): Speech {
  if (view.day === null) {
    return PRACTICE_HELLO;
  }
  if (turns.length === 0) {
    return HELLO;
  }
  if (view.finished) {
    return { verdict: null, text: "Welcome back! Today's place is done. See you tomorrow!" };
  }
  const left = view.questionsLeft;
  return {
    verdict: null,
    text: `Welcome back! You have ${left} ${left === 1 ? "question" : "questions"} left.`,
  };
}

function shareText(view: WorldView, turns: readonly Turn[]): string {
  const squares = turns.map((turn) => SQUARES[turn.verdict]).join("");
  const score = view.won ? `${turns.length}/${QUESTION_LIMIT}` : `X/${QUESTION_LIMIT}`;
  return `Twenty Barks Around the World ${view.day ?? ""} ${score}\n${squares}`;
}

function Over({
  view,
  turns,
  onPractice,
}: {
  readonly view: WorldView;
  readonly turns: readonly Turn[];
  readonly onPractice: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const count = turns.length;
  const place = view.place?.name ?? "a mystery";
  const daily = view.day !== null;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="text-lg font-bold">
        {view.won
          ? `Found it in ${count} ${count === 1 ? "question" : "questions"}! It was ${place}.`
          : `Out of bones! It was ${place}.`}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {daily && (
          <button
            type="button"
            className="pill pill--solid"
            onClick={() => {
              void navigator.clipboard.writeText(shareText(view, turns)).then(() => {
                setCopied(true);
              });
            }}
          >
            {copied ? "Copied!" : "Share result"}
          </button>
        )}
        <button type="button" className={`pill ${daily ? "" : "pill--solid"}`} onClick={onPractice}>
          {daily ? "Play a practice city" : "Play again"}
        </button>
      </div>
      {daily && view.handle !== null && <StandingCard gameId={view.handle} kind="world" />}
      {daily && <p className="text-sm text-muted">Come back tomorrow for a new place.</p>}
    </div>
  );
}

/** What Bark is saying and how he looks. Each new line gets a new beat, so he reacts afresh. */
function useBark() {
  const [speech, setSpeech] = useState<Speech>({
    verdict: null,
    text: "Hmm, let me think of somewhere...",
  });
  const [mood, setMood] = useState<Mood>("idle");
  const [beat, setBeat] = useState(0);
  const say = (next: Speech, nextMood: Mood): void => {
    setSpeech(next);
    setMood(nextMood);
    setBeat((b) => b + 1);
  };
  return { speech, mood, beat, say };
}

/**
 * Each turn with the region its question names, read in light of where earlier answers had narrowed things to. Worked out again once the map loads, so a player coming back sees their earlier answers on it too.
 */
function useAsked(atlas: Atlas | null, turns: readonly Turn[]): readonly Asked[] {
  const names = useMemo(
    () =>
      gazetteer(
        atlas?.countries.map((country) => country.properties.name) ?? [],
        atlas?.states.map((state) => state.properties.name) ?? [],
      ),
    [atlas],
  );
  return useMemo(() => {
    const asked: Asked[] = [];
    for (const turn of turns) {
      asked.push({ verdict: turn.verdict, ...regionIn(turn.asked, names, focusOf(asked)) });
    }
    return asked;
  }, [names, turns]);
}

/** Opens the tab on today's place if an admin has set one, as on the CMU tab; otherwise on a practice city. */
function useOpening(
  start: (view: WorldView, turns: readonly Turn[]) => void,
  practice: () => void,
) {
  useEffect(() => {
    void fetchWorldToday().then((today) => {
      if (today === null) {
        practice();
        return;
      }
      start(
        today.view,
        today.turns.map((turn) => ({ asked: turn.question, verdict: turn.verdict })),
      );
    });
    // Only on opening the tab; later practice rounds start from their button.
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);
}

function useWorld() {
  const [view, setView] = useState<WorldView | null>(null);
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [thinking, setThinking] = useState(false);
  const bark = useBark();
  const { say } = bark;
  const start = (next: WorldView | null, earlier: readonly Turn[]): void => {
    setView(next);
    setTurns(earlier);
    say(next === null ? UNREACHABLE : greeting(next, earlier), next === null ? "no" : "idle");
  };
  const practice = (): void => {
    setView(null);
    setTurns([]);
    void newWorld().then((fresh) => {
      start(fresh, []);
    });
  };
  useOpening(start, practice);
  const onAsk = (asked: string): void => {
    if (view === null) {
      return;
    }
    const repeat = turns.find((turn) => normalize(turn.asked) === normalize(asked));
    if (repeat !== undefined) {
      say({ verdict: repeat.verdict, text: REPEAT }, moodFor(repeat.verdict));
      return;
    }
    setThinking(true);
    say(THINKING, "think");
    void askWorld(view, asked).then((heard) => {
      setThinking(false);
      setView((before) => heard.view ?? before);
      const { verdict } = heard;
      if (verdict === null) {
        say({ verdict: null, text: heard.reply }, "sortof");
        return;
      }
      setTurns((before) => [...before, { asked, verdict }]);
      say({ verdict, text: heard.reply }, heard.view?.won === true ? "win" : moodFor(verdict));
    });
  };
  return { ...bark, view, turns, thinking, onAsk, practice };
}

/** Bark thinks of a place anywhere in the world; the Earth turns and zooms in as the player narrows it down. */
export function WorldRound() {
  const atlas = useAtlas();
  const { view, turns, speech, mood, beat, thinking, onAsk, practice } = useWorld();
  const asked = useAsked(atlas, turns);
  const place = view?.place ?? null;
  const focus = useMemo(() => focusOf(asked), [asked]);
  const out = useMemo(() => ruledOut(asked), [asked]);
  const pin = useMemo(() => (place === null ? null : ([place.lon, place.lat] as const)), [place]);
  const daily = view?.day ?? null;
  return (
    <div className="space-page">
      <Space atlas={atlas} focus={focus} ruledOut={out} pin={pin} />
      <section className="card space-panel" aria-labelledby="world-title">
        <h1 id="world-title" className="eyebrow">
          Around the world &middot; {daily ?? "Practice"}
        </h1>
        <p className="text-sm text-muted">
          Bark is thinking of a place somewhere on Earth: a city or a famous landmark. You get
          twenty yes-or-no questions, and the globe follows your answers.
        </p>
        <div className="stage">
          <BarkDog key={beat} mood={mood} className="stage__dog" />
          <Bubble key={`bubble-${beat}`} speech={speech} />
        </div>
        {view?.finished === true ? (
          <Over view={view} turns={turns} onPractice={practice} />
        ) : (
          <AskForm maxLength={MAX_QUESTION_LENGTH} busy={thinking || view === null} onAsk={onAsk} />
        )}
        <Log
          rows={turns.map((turn) => ({
            key: turn.asked,
            asked: turn.asked,
            verdict: turn.verdict,
          }))}
        />
        <Bones left={view?.questionsLeft ?? QUESTION_LIMIT} />
        <p className="text-xs text-faint">
          Imagery: NASA Blue Marble and Black Marble; {DETAIL_CREDIT}.
        </p>
      </section>
    </div>
  );
}
