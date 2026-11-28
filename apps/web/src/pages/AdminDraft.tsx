import { useState } from "react";
import { VERDICT_LABEL } from "../components/RoundParts.tsx";
import type { Verdict } from "../practice.ts";
import { at, type Kind, list, sendJson, str } from "../server.ts";
import { adminPath } from "./AdminEditor.tsx";

/** What the AI filled in, for the editor below to take. */
export interface Drafted {
  readonly name: string;
  readonly aliases: string;
  readonly facts: string;
  /** Where the AI says a world answer is, or empty. */
  readonly lat: string;
  readonly lon: string;
}

const coordinate = (value: unknown): string => (typeof value === "number" ? String(value) : "");

interface Tried {
  readonly question: string;
  readonly verdict: Verdict | "unsure";
}

interface Result {
  readonly check: readonly string[];
  readonly tried: readonly Tried[];
}

const texts = (value: unknown): string[] =>
  list(value).filter((item): item is string => typeof item === "string");

const VERDICTS: readonly (Verdict | "unsure")[] = ["yes", "no", "sortof", "correct", "unsure"];

function triedOf(value: unknown): Tried {
  const said = at(value, "verdict");
  return {
    question: str(at(value, "question")) ?? "",
    verdict: VERDICTS.find((verdict) => verdict === said) ?? "unsure",
  };
}

function Findings({ result }: { readonly result: Result }) {
  return (
    <div className="flex flex-col gap-4 text-left">
      {result.check.length > 0 && (
        <div className="check">
          <p className="text-sm font-bold">Check these before saving</p>
          <ul className="list-disc pl-5 text-sm">
            {result.check.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
      )}
      {result.tried.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-bold">How Bark would answer</p>
          <ol className="log">
            {result.tried.map((row) => (
              <li key={row.question}>
                <span className="log__q text-sm">{row.question}</span>
                <span className={`verdict verdict--${row.verdict}`}>
                  {row.verdict === "unsure" ? "Unsure" : VERDICT_LABEL[row.verdict]}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function useDraft(kind: Kind, onDraft: (drafted: Drafted) => void) {
  const [thing, setThing] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const run = (): void => {
    setBusy(true);
    setError("");
    void sendJson(adminPath("/api/admin/draft", kind), "POST", { thing, notes })
      .then(({ status, body }) => {
        const draft = at(body, "draft");
        if (status !== 200 || draft === undefined) {
          setError(str(at(body, "error")) ?? "The AI could not draft a puzzle.");
          return;
        }
        onDraft({
          name: str(at(draft, "name")) ?? "",
          aliases: texts(at(draft, "aliases")).join(", "),
          facts: texts(at(draft, "facts")).join("\n"),
          lat: coordinate(at(draft, "lat")),
          lon: coordinate(at(draft, "lon")),
        });
        setResult({
          check: texts(at(draft, "check")),
          tried: list(at(body, "tried")).map((row) => triedOf(row)),
        });
      })
      .catch(() => {
        setError("Could not reach the server.");
      })
      .finally(() => {
        setBusy(false);
      });
  };
  return { thing, setThing, notes, setNotes, busy, error, result, run };
}

/** What to suggest typing for each game. */
const PLACEHOLDERS: Readonly<Record<Kind, { thing: string; notes: string }>> = {
  campus: {
    thing: "What should it be? Leave empty for a suggestion",
    notes: "Notes for the AI (optional), e.g. mention it moved in 2024",
  },
  world: {
    thing: "A city or famous place? Leave empty for a suggestion",
    notes: "Notes for the AI (optional), e.g. somewhere in Africa",
  },
};

/** Drafts a puzzle with AI when pressed. It fills in the form; nothing is saved until you press Save. */
export function DraftPanel({
  kind,
  onDraft,
}: {
  readonly kind: Kind;
  readonly onDraft: (drafted: Drafted) => void;
}) {
  const d = useDraft(kind, onDraft);
  return (
    <section className="flex w-full flex-col gap-2 text-left">
      <h2 className="eyebrow">Draft with AI</h2>
      <p className="text-sm text-muted">
        Fills in the form below. Nothing is saved until you press Save.
      </p>
      <form
        className="ask"
        onSubmit={(event) => {
          event.preventDefault();
          d.run();
        }}
      >
        <input
          className="ask__input"
          value={d.thing}
          aria-label="What should the puzzle be?"
          placeholder={PLACEHOLDERS[kind].thing}
          onChange={(event) => {
            d.setThing(event.target.value);
          }}
        />
        <button type="submit" className="pill pill--solid" disabled={d.busy}>
          {d.busy ? "Drafting..." : "Draft"}
        </button>
      </form>
      <input
        className="input"
        value={d.notes}
        aria-label="Notes for the AI"
        placeholder={PLACEHOLDERS[kind].notes}
        onChange={(event) => {
          d.setNotes(event.target.value);
        }}
      />
      <p className="text-sm text-muted empty:hidden" aria-live="polite">
        {d.busy ? "Writing facts and trying questions, about 15 seconds." : d.error}
      </p>
      {d.result !== null && !d.busy && <Findings result={d.result} />}
    </section>
  );
}
