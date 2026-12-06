import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { Empty, LoadError, SignInPrompt } from "@/components/my-teams/states";
import { BackLink, TeamHeaderSkeleton, TeamTabsPlaceholder } from "@/components/my-teams/team-chrome";
import { PageTransition } from "@/components/page-transition";
import { accentStyle, getApp } from "@/lib/apps";
import { leagueHref, leagueSections } from "@/lib/my-leagues/sections";
import { toProblem } from "@/lib/my-teams/loaders";
import { rethrowNextErrors } from "@/lib/next-errors";
import { getMyTeams, type YahooTeam } from "@/lib/yahoo/api";
import { getSession } from "@/lib/yahoo/session";

const app = getApp("my-leagues");

export const metadata: Metadata = { title: app.name };

// Signed in, this redirects to your first league, so it can't render an instant UI.
export const instant = false;

export default function MyLeaguesEntry() {
  return (
    <PageTransition>
      <Suspense fallback={<LeaguePageSkeleton />}>
        <OpenFirstLeague />
      </Suspense>
    </PageTransition>
  );
}

/**
 * Signed in, this page only redirects to your first league, so while it works
 * that out it shows the league page's own placeholders, in the same spot. The
 * "My Leagues" header would otherwise flash before the league's name.
 */
function LeaguePageSkeleton() {
  return (
    <div style={accentStyle(app)} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
      <BackLink />
      <TeamHeaderSkeleton />
      <TeamTabsPlaceholder labels={leagueSections} />
    </div>
  );
}

/** The app's own page, for when there's no league to open. */
function EntryPage({ children }: { children: React.ReactNode }) {
  return (
    <main style={accentStyle(app)} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <AppHeader app={app} />
      <section className="mt-12">{children}</section>
    </main>
  );
}

/** Signed out: the sign-in prompt. Signed in: straight to your first league. */
async function OpenFirstLeague() {
  if (!(await getSession())) {
    return (
      <EntryPage>
        <SignInPrompt title="Sign in to see your leagues">
          My Leagues shows the standings for each of your Yahoo leagues, and every team&apos;s profile.
        </SignInPrompt>
      </EntryPage>
    );
  }

  let teams: YahooTeam[];
  try {
    teams = await getMyTeams();
  } catch (error) {
    rethrowNextErrors(error);
    return (
      <EntryPage>
        <LoadError problem={toProblem(error)} what="your Yahoo leagues" />
      </EntryPage>
    );
  }
  if (!teams.length) {
    return (
      <EntryPage>
        <Empty title="No leagues this season">
          Your Yahoo account has no basketball, football or hockey leagues this season. Join a league on Yahoo and it
          will show up here.
        </Empty>
      </EntryPage>
    );
  }
  redirect(leagueHref(teams[0].leagueKey));
}
