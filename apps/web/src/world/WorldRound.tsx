import { useEffect, useMemo, useState } from "react";
import type { Mood } from "../bark/moods.ts";
import { AskForm } from "../components/AskForm.tsx";
import { BarkDog } from "../components/BarkDog.tsx";
import { Bones } from "../components/Bones.tsx";
import { Bubble, Log, type Speech, THINKING } from "../components/RoundParts.tsx";
import {
  MAX_QUESTION_LENGTH,
  moodFor,
  normalize,
  QUESTION_LIMIT,
  type Verdict,
} from "../practice.ts";
import { askWorld, newWorld, type WorldView } from "./api.ts";
import { type Atlas, useAtlas } from "./atlas.ts";
import { DETAIL_CREDIT } from "./detail.ts";
import { Space } from "./Space.tsx";
import { focusOf, gazetteer, type Match, regionIn, ruledOut } from "./regions.ts";

const HELLO: Speech = {
  verdict: null,
  text: "I'm thinking of a city somewhere in the world. Ask me anything!",
};

interface Turn extends Match {
  readonly asked: string;
  readonly verdict: Verdict;
}

function Over({
  view,
  count,
  onAgain,
}: {
  readonly view: WorldView;
  readonly count: number;
  readonly onAgain: () => void;
}) {
  const place = view.place === null ? "a mystery" : `${view.place.name}, ${view.place.country}`;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="text-lg font-bold">
        {view.won
          ? `Found it in ${count} ${count === 1 ? "question" : "questions"}! It was ${place}.`
          : `Out of bones! It was ${place}.`}
      </p>
      <button type="button" className="pill pill--solid" onClick={onAgain}>
        Play again
      </button>
    </div>
  );
}

/** What Bark is saying and how he looks. Each new line gets a new beat, so he reacts afresh. */
function useBark() {
  const [speech, setSpeech] = useState<Speech>(HELLO);
  const [mood, setMood] = useState<Mood>("idle");
  const [beat, setBeat] = useState(0);
  const say = (next: Speech, nextMood: Mood): void => {
    setSpeech(next);
    setMood(nextMood);
    setBeat((b) => b + 1);
  };
  return { speech, mood, beat, say };
}

const UNREACHABLE: Speech = {
  verdict: null,
  text: "Bark can't reach the world right now. Try again later?",
};

const REPEAT = "You already asked that one. No bone used.";

/** Every place name a question might use, once the map has loaded. */
function useNames(atlas: Atlas | null) {
  return useMemo(
    () =>
      gazetteer(
        atlas?.countries.map((country) => country.properties.name) ?? [],
        atlas?.states.map((state) => state.properties.name) ?? [],
      ),
    [atlas],
  );
}

/** A new turn, with the region its question names, read in light of where earlier answers have narrowed things to. */
function turnOf(
  asked: string,
  verdict: Verdict,
  names: ReturnType<typeof gazetteer>,
  before: readonly Turn[],
): Turn {
  return { asked, verdict, ...regionIn(asked, names, focusOf(before)) };
}

function useWorld(atlas: Atlas | null) {
  const [view, setView] = useState<WorldView | null>(null);
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [thinking, setThinking] = useState(false);
  const bark = useBark();
  const { say } = bark;
  const names = useNames(atlas);
  const fetchRound = (): void => {
    void newWorld().then((fresh) => {
      setView(fresh);
      if (fresh === null) {
        say(UNREACHABLE, "no");
      }
    });
  };
  // Only the first round starts by itself; later ones start from "Play again".
  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(fetchRound, []);
  const again = (): void => {
    setTurns([]);
    setView(null);
    say(HELLO, "idle");
    fetchRound();
  };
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
    void askWorld(view.token, asked).then((heard) => {
      setThinking(false);
      setView((before) => heard.view ?? before);
      const { verdict } = heard;
      if (verdict === null) {
        say({ verdict: null, text: heard.reply }, "sortof");
        return;
      }
      setTurns((before) => [...before, turnOf(asked, verdict, names, before)]);
      say({ verdict, text: heard.reply }, moodFor(verdict));
    });
  };
  return { ...bark, view, turns, thinking, onAsk, again };
}

/** Bark thinks of a city anywhere in the world; the Earth turns and zooms in as the player narrows it down. */
export function WorldRound() {
  const atlas = useAtlas();
  const { view, turns, speech, mood, beat, thinking, onAsk, again } = useWorld(atlas);
  const place = view?.place ?? null;
  const focus = useMemo(() => focusOf(turns), [turns]);
  const out = useMemo(() => ruledOut(turns), [turns]);
  const pin = useMemo(() => (place === null ? null : ([place.lon, place.lat] as const)), [place]);
  return (
    <div className="space-page">
      <Space atlas={atlas} focus={focus} ruledOut={out} pin={pin} />
      <section className="card space-panel" aria-labelledby="world-title">
        <h1 id="world-title" className="eyebrow">
          Twenty Barks &middot; Around the world
        </h1>
        <p className="text-sm text-muted">
          Bark is thinking of a city somewhere on Earth. You get twenty yes-or-no questions, and the
          globe follows your answers.
        </p>
        <div className="stage">
          <BarkDog key={beat} mood={mood} className="stage__dog" />
          <Bubble key={`bubble-${beat}`} speech={speech} />
        </div>
        {view?.finished === true ? (
          <Over view={view} count={turns.length} onAgain={again} />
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
