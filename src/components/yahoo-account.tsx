import { cacheLife } from "next/cache";
import Link from "next/link";
import { Fragment } from "react";
import { SignInButton, SPORT_LABEL, SportIcon, TeamLogo } from "@/components/yahoo-ui";
import { teamHref } from "@/lib/my-teams/sections";
import { teamSlug } from "@/lib/my-teams/slug";
import { cn, NAV_FORWARD } from "@/lib/navigation";
import { getMyTeams, type YahooTeam } from "@/lib/yahoo/api";
import { YahooAuthError } from "@/lib/yahoo/client";
import { getSession } from "@/lib/yahoo/session";
import { rethrowNextErrors } from "@/lib/next-errors";

export function SignOutButton() {
  return (
    <form action="/api/auth/yahoo/logout" method="post">
      <button
        type="submit"
        className="text-sm font-medium text-fg-subtle underline-offset-4 transition-colors hover:text-fg hover:underline"
      >
        Sign out
      </button>
    </form>
  );
}

type Account =
  | { status: "signed-out" }
  | { status: "expired" }
  | { status: "error"; message: string }
  | { status: "ok"; name?: string; teams: YahooTeam[] };

/**
 * The visitor's sign-in state and team list. `use cache: private` keeps the
 * result in the visitor's browser (never on the server) for 5 minutes, which
 * puts it in the home page's per-session shell: coming back to the home page
 * from an app shows the teams immediately instead of loading them again.
 * Sign-in and sign-out are full page loads, and My Teams' Refresh calls
 * refresh(); all of them clear this browser copy.
 */
async function getAccount(): Promise<Account> {
  "use cache: private";
  cacheLife({ stale: 300 });

  const session = await getSession();
  if (!session) return { status: "signed-out" };
  try {
    const teams = await getMyTeams();
    return { status: "ok", name: session.name ?? teams.find((t) => t.managerName)?.managerName, teams };
  } catch (error) {
    rethrowNextErrors(error);
    if (error instanceof YahooAuthError) return { status: "expired" };
    return { status: "error", message: (error as Error).message };
  }
}

/**
 * Yahoo sign-in state for the home page. Render it inside <Suspense>: the rest
 * of the page is prerendered, and this part comes from the per-session shell
 * (see getAccount) or, on a cold load, streams in behind YahooAccountSkeleton.
 */
export async function YahooAccount() {
  const account = await getAccount();

  if (account.status === "signed-out") return <SignInButton />;
  if (account.status === "expired") {
    return (
      <div className="flex flex-wrap items-center gap-4">
        <SignInButton label="Sign in with Yahoo again" />
        <p className="text-sm text-fg-muted">Your Yahoo session expired.</p>
      </div>
    );
  }
  if (account.status === "error") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-danger">Couldn&apos;t load your Yahoo leagues: {account.message}</p>
        <SignOutButton />
      </div>
    );
  }

  const { name, teams } = account;

  // Group by sport, keeping the order Yahoo returned them in.
  const bySport = new Map<YahooTeam["sport"], YahooTeam[]>();
  for (const team of teams) bySport.set(team.sport, [...(bySport.get(team.sport) ?? []), team]);

  return (
    <div>
      <div className="flex items-center gap-4">
        <h2 className="text-sm font-semibold text-fg-muted">Your teams</h2>
        <div className="h-px flex-1 bg-fg/30" />
        <p className="hidden items-center gap-2 text-sm text-fg-muted sm:inline-flex">
          <span className="size-2 rounded-full bg-success" />
          Signed in{name ? ` as ${name}` : " with Yahoo"}
        </p>
        <SignOutButton />
      </div>

      {teams.length === 0 ? (
        <p className="mt-3.5 text-fg-muted">
          No basketball, football or hockey teams this season on your Yahoo account. Join a
          league on Yahoo and it will show up here.
        </p>
      ) : (
        <div className="mt-3.5 space-y-2 sm:space-y-3">
          {[...bySport].map(([sport, sportTeams]) => (
            <section
              key={sport}
              aria-label={SPORT_LABEL[sport]}
              className="grid grid-cols-[1.5rem_1fr] items-start gap-2 sm:grid-cols-[2rem_1fr] sm:gap-4"
            >
              {/* Same height as a card, so the icon lines up with the first row */}
              <h3 className="flex h-14 items-center justify-center text-fg" title={SPORT_LABEL[sport]}>
                <SportIcon sport={sport} className="size-6 sm:size-7" />
                <span className="sr-only">{SPORT_LABEL[sport]}</span>
              </h3>
              <ul className={teamRow}>
                {sportTeams.map((team) => (
                  <li key={team.teamKey} className="snap-start">
                    <TeamCard team={team} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A sport's teams. On phones they stay on one line that swipes sideways to the
 * screen's edge, with the third card peeking in. The padding, cancelled by the
 * margins, keeps the scroller from cutting off shadows and focus rings.
 */
const teamRow = cn(
  "grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3",
  "max-sm:-my-1.5 max-sm:-mr-4 max-sm:-ml-1.5 max-sm:py-1.5 max-sm:pr-4 max-sm:pl-1.5",
  "max-sm:auto-cols-[44.5%] max-sm:grid-flow-col max-sm:snap-x max-sm:scroll-pl-1.5 max-sm:overflow-x-auto max-sm:overscroll-x-contain",
  "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
);

/** About how wide a word is in Geist semibold, in ems. Rounded up a little, so the word always fits. */
const wordWidth = (word: string) =>
  [...word].reduce(
    (sum, c) => sum + (/[fijlrtI1.,'!|-]/.test(c) ? 0.38 : /[mwMW]/.test(c) ? 0.88 : /[A-Z]/.test(c) ? 0.7 : 0.6),
    0,
  );

/**
 * Logo, team and league: the team's page has the rest. Names wrap only between
 * words. On phones, a word too long for the card shrinks its name to fit, down
 * to 10px, then ends in "…".
 */
function TeamCard({ team }: { team: YahooTeam }) {
  const words = team.teamName.split(/\s+/);
  const longestWord = Math.max(1, ...words.map(wordWidth));
  return (
    <Link
      href={teamHref(teamSlug(team.teamKey))}
      // Loads the team's page ahead of the click, so opening it is instant.
      prefetch
      transitionTypes={NAV_FORWARD}
      title={`Open ${team.teamName} in My Teams`}
      className="flex h-14 items-center gap-2 rounded-xl border border-border bg-surface px-2 shadow-card transition-[translate,border-color] duration-200 ease-out hover:border-border-strong motion-safe:hover:-translate-y-0.5 sm:gap-3 sm:px-3"
    >
      <TeamLogo name={team.teamName} url={team.logoUrl} size="sm" rounded />
      <div className="@container min-w-0 flex-1">
        <p
          style={{ "--longest-word": longestWord } as React.CSSProperties}
          className="line-clamp-2 text-[length:clamp(0.625rem,100cqw/var(--longest-word),0.8125rem)] leading-[1.15] font-semibold sm:line-clamp-1 sm:text-base sm:leading-tight"
        >
          {words.map((word, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span className="inline-block max-w-full truncate align-bottom">{word}</span>
            </Fragment>
          ))}
        </p>
        <p className="truncate text-[0.6875rem] text-fg-muted sm:text-[0.8125rem]">{team.leagueName}</p>
      </div>
    </Link>
  );
}

const pulse = "rounded-xl bg-surface-muted motion-safe:animate-pulse";

/**
 * Cold-load placeholder (first visit, or after 5 minutes), built from the same
 * header row and grid as the real block, so the first row of teams lands
 * exactly where the placeholder was.
 */
export function YahooAccountSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your teams">
      <div className="flex items-center gap-4">
        <h2 className="text-sm font-semibold text-fg-muted">Your teams</h2>
        <div className="h-px flex-1 bg-fg/30" />
        <div className={`h-5 w-14 rounded-full sm:w-44 ${pulse}`} />
      </div>
      <div className="mt-3.5 grid grid-cols-[1.5rem_1fr] items-start gap-2 sm:grid-cols-[2rem_1fr] sm:gap-4">
        <div className="flex h-14 items-center justify-center">
          <div className={`size-6 rounded-full sm:size-7 ${pulse}`} />
        </div>
        <ul className={teamRow}>
          {/* One full row of the real grid: two cards (and the third's edge on phones), three on desktop. */}
          {["", "", "sm:hidden lg:block"].map((visibility, i) => (
            <li key={i} className={`h-14 ${visibility} ${pulse}`} />
          ))}
        </ul>
      </div>
    </div>
  );
}
