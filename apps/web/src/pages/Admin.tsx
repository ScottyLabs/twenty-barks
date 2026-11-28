import { useEffect, useState } from "react";
import {
  at,
  getJson,
  type Kind,
  list,
  puzzleOf,
  sendJson,
  str,
  type Me,
  type Puzzle,
} from "../server.ts";
import { DraftPanel } from "./AdminDraft.tsx";
import { adminPath, bodyOf, type Draft, draftOf, Editor, EMPTY, Tryout } from "./AdminEditor.tsx";

async function fetchPuzzles(kind: Kind): Promise<Puzzle[]> {
  const { body } = await getJson(adminPath("/api/admin/puzzles", kind));
  return list(at(body, "puzzles")).map((item) => puzzleOf(item));
}

/** The day after the latest scheduled puzzle, or tomorrow. */
function nextFreeDay(puzzles: readonly Puzzle[]): string {
  const latest = puzzles[0]?.day;
  const base = latest === undefined ? new Date() : new Date(`${latest}T12:00:00`);
  base.setDate(base.getDate() + 1);
  return base.toLocaleDateString("en-CA");
}

function Schedule({
  puzzles,
  selected,
  onPick,
}: {
  readonly puzzles: readonly Puzzle[];
  readonly selected: string;
  readonly onPick: (puzzle: Puzzle | null) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="eyebrow">Schedule</h2>
        <button
          type="button"
          className="pill pill--small"
          onClick={() => {
            onPick(null);
          }}
        >
          New puzzle
        </button>
      </div>
      <ol className="log">
        {puzzles.map((puzzle) => (
          <li key={puzzle.day}>
            <button
              type="button"
              className={`admin-row ${puzzle.day === selected ? "admin-row--on" : ""}`}
              onClick={() => {
                onPick(puzzle);
              }}
            >
              <span className="w-24 font-mono text-sm text-muted">{puzzle.day}</span>
              <span>{puzzle.name}</span>
            </button>
          </li>
        ))}
        {puzzles.length === 0 && <li className="text-muted">Nothing scheduled yet.</li>}
      </ol>
    </section>
  );
}

function useAdmin(enabled: boolean) {
  const [kind, setKind] = useState<Kind>("campus");
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [typed, setDraft] = useState<Draft>(EMPTY);
  const [status, setStatus] = useState("");
  const draft = typed.day === "" ? { ...typed, day: nextFreeDay(puzzles) } : typed;
  const load = (): void => {
    void fetchPuzzles(kind).then(setPuzzles);
  };
  useEffect(() => {
    if (enabled) {
      void fetchPuzzles(kind).then(setPuzzles);
    }
  }, [enabled, kind]);
  // Switching games starts a fresh form, since a draft for one game is no use for the other.
  const onKind = (next: Kind): void => {
    setKind(next);
    setPuzzles([]);
    setDraft(EMPTY);
    setStatus("");
  };

  const onSave = (): void => {
    void sendJson(adminPath(`/api/admin/puzzles/${draft.day}`, kind), "PUT", bodyOf(draft)).then(
      ({ status: code, body }) => {
        setStatus(code === 200 ? "Saved." : (str(at(body, "error")) ?? "Could not save."));
        setDraft(draft);
        load();
      },
    );
  };
  const onDelete = (): void => {
    if (globalThis.confirm(`Delete the puzzle for ${draft.day}? Games played on it go too.`)) {
      void sendJson(adminPath(`/api/admin/puzzles/${draft.day}`, kind), "DELETE").then(() => {
        setStatus("Deleted.");
        setDraft(EMPTY);
        load();
      });
    }
  };
  const onPick = (puzzle: Puzzle | null): void => {
    setStatus("");
    setDraft(puzzle === null ? EMPTY : draftOf(puzzle));
  };
  return { kind, onKind, puzzles, draft, setDraft, status, onSave, onDelete, onPick };
}

const KINDS: readonly { kind: Kind; label: string }[] = [
  { kind: "campus", label: "CMU" },
  { kind: "world", label: "World" },
];

/** Which game's puzzles the page is scheduling. */
function KindSwitch({
  kind,
  onKind,
}: {
  readonly kind: Kind;
  readonly onKind: (kind: Kind) => void;
}) {
  return (
    <div className="tabs self-start border-b border-line" role="tablist" aria-label="Game">
      {KINDS.map((each) => (
        <button
          key={each.kind}
          type="button"
          role="tab"
          className="tab h-10"
          aria-selected={each.kind === kind}
          aria-current={each.kind === kind ? "page" : undefined}
          onClick={() => {
            onKind(each.kind);
          }}
        >
          {each.label}
        </button>
      ))}
    </div>
  );
}

export function AdminPage({ me }: { readonly me: Me | null }) {
  const isAdmin = me?.user?.admin === true;
  const admin = useAdmin(isAdmin);
  const { kind } = admin;
  if (!isAdmin) {
    return <p className="text-muted">Nothing to see here.</p>;
  }
  return (
    <div className="flex w-full flex-col gap-6 text-left">
      <KindSwitch kind={kind} onKind={admin.onKind} />
      <div className="grid w-full gap-8 lg:grid-cols-[18rem_1fr]">
        <Schedule puzzles={admin.puzzles} selected={admin.draft.day} onPick={admin.onPick} />
        <div className="card items-stretch">
          <DraftPanel
            kind={kind}
            onDraft={(drafted) => {
              admin.setDraft({ ...admin.draft, ...drafted });
            }}
          />
          <hr className="border-line" />
          <Editor
            kind={kind}
            draft={admin.draft}
            onChange={admin.setDraft}
            onSave={admin.onSave}
            onDelete={admin.onDelete}
            status={admin.status}
          />
          <Tryout kind={kind} draft={admin.draft} />
        </div>
      </div>
    </div>
  );
}
