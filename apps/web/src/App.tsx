import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { carriedGame, DailyRound } from "./components/DailyRound.tsx";
import { Header } from "./components/Header.tsx";
import { PracticeRound } from "./components/PracticeRound.tsx";
import { AdminPage } from "./pages/Admin.tsx";
import { ScoresPage } from "./pages/Scores.tsx";
import { usePath } from "./router.tsx";
import { fetchMe, fetchToday, type Me, type Today } from "./server.ts";
import { countPageViews } from "./analytics.ts";
import { rememberAccount } from "./theme.ts";

// The World tab brings in three.js and the Earth's pictures, so it loads only when opened.
const WorldRound = lazy(() =>
  import("./world/WorldRound.tsx").then((module) => ({ default: module.WorldRound })),
);

/** Marks the page as set in space while the World tab is open, which keeps it dark. */
/** Switches the page into space before the browser paints, so changing tabs never flashes the other look. */
function useSpace(space: boolean): void {
  useLayoutEffect(() => {
    if (space) {
      document.documentElement.dataset.space = "";
    } else {
      delete document.documentElement.dataset.space;
    }
  }, [space]);
}

function Hero({ title, subtitle }: { readonly title: React.ReactNode; readonly subtitle: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-5xl font-black tracking-tight sm:text-7xl">{title}</h1>
      <p className="mx-auto max-w-md text-lg text-muted">{subtitle}</p>
    </div>
  );
}

function Home({ me, today }: { readonly me: Me | null; readonly today: Today | null }) {
  // Wait for both: keying the round on a half-loaded session remounted it a moment later, which flickered.
  const loading = me === null || today === null;
  const daily = today?.puzzle === true;
  const signedIn = me?.user !== null && me?.user !== undefined;
  return (
    <>
      {/* The subtitle is the only how-to-play there is, so keep it saying what to do. */}
      <Hero
        title={
          <>
            Twenty <span className="gradient-text">Barks</span>
          </>
        }
        subtitle="Bark is thinking of something at CMU. You get twenty yes-or-no questions to sniff it out."
      />
      {loading && <p className="text-muted">Waking Bark up...</p>}
      {!loading && daily && (
        <DailyRound
          key={`${today.game?.id ?? "new"}-${String(signedIn)}`}
          day={today.day}
          initial={today.game}
          signedIn={signedIn}
        />
      )}
      {!loading && !daily && (
        <>
          <p className="text-muted">No puzzle today yet. Warm up with a practice round!</p>
          <PracticeRound />
        </>
      )}
    </>
  );
}

function useSession() {
  const [me, setMe] = useState<Me | null>(null);
  const [today, setToday] = useState<Today | null>(null);
  const refresh = useCallback(() => {
    void fetchMe()
      .then((found) => {
        rememberAccount(found.user?.theme ?? null);
        countPageViews(found.analytics);
        return found;
      })
      .catch(() => ({ user: null, loginAvailable: false, analytics: null }))
      .then(setMe);
    void fetchToday(carriedGame())
      .catch(() => ({ day: "", puzzle: false, game: null }))
      .then(setToday);
  }, []);
  useEffect(refresh, [refresh]);
  return { me, today, refresh };
}

function Page({
  path,
  me,
  today,
}: {
  readonly path: string;
  readonly me: Me | null;
  readonly today: Today | null;
}) {
  if (path === "/scores") {
    return (
      <>
        <Hero
          title="Your scores"
          subtitle="Every puzzle you have finished, and how long your streak is."
        />
        <ScoresPage me={me} />
      </>
    );
  }
  if (path === "/admin") {
    return (
      <>
        <Hero title="Admin" subtitle="Schedule puzzles and check how Bark answers them." />
        <AdminPage me={me} />
      </>
    );
  }
  return <Home me={me} today={today} />;
}

export function App() {
  const path = usePath();
  const { me, today, refresh } = useSession();
  const wide = path === "/admin";
  const space = path === "/world";
  useSpace(space);
  return (
    <div className="flex min-h-dvh flex-col">
      {!space && <div className="glow" aria-hidden="true" />}
      <Header me={me} path={path} onChange={refresh} />
      {space ? (
        <main className="flex flex-1 flex-col">
          <Suspense
            fallback={<p className="p-8 text-center text-muted">Launching into orbit...</p>}
          >
            <WorldRound />
          </Suspense>
        </main>
      ) : (
        <main className="flex flex-1 flex-col gap-16 pb-16">
          <div
            className={`mx-auto flex w-full ${wide ? "max-w-5xl" : "max-w-3xl"} flex-col items-center gap-8 px-4 pt-12 text-center sm:pt-16`}
          >
            <Page path={path} me={me} today={today} />
          </div>
        </main>
      )}
      <footer className="hairline-t">
        <p className="mx-auto max-w-5xl px-4 py-6 text-center text-sm text-muted sm:px-8">
          Made with treats and {"\u2764\uFE0F"} by Krish Saxena at{" "}
          <a href="https://scottylabs.org">ScottyLabs</a>
        </p>
      </footer>
    </div>
  );
}
