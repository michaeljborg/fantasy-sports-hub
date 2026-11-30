import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { Empty, LoadError, SignInPrompt } from "@/components/my-teams/states";
import { PageTransition } from "@/components/page-transition";
import { accentStyle, getApp } from "@/lib/apps";
import { leagueHref } from "@/lib/my-leagues/sections";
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
      <main
        style={accentStyle(app)}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14"
      >
        <AppHeader app={app} />
        <section className="mt-12">
          <Suspense fallback={<div aria-busy="true" className="min-h-48" />}>
            <OpenFirstLeague />
          </Suspense>
        </section>
      </main>
    </PageTransition>
  );
}

/** Signed out: the sign-in prompt. Signed in: straight to your first league. */
async function OpenFirstLeague() {
  if (!(await getSession())) {
    return (
      <SignInPrompt title="Sign in to see your leagues">
        My Leagues shows the standings for each of your Yahoo leagues, and every team&apos;s profile.
      </SignInPrompt>
    );
  }

  let teams: YahooTeam[];
  try {
    teams = await getMyTeams();
  } catch (error) {
    rethrowNextErrors(error);
    return <LoadError problem={toProblem(error)} what="your Yahoo leagues" />;
  }
  if (!teams.length) {
    return (
      <Empty title="No leagues this season">
        Your Yahoo account has no basketball, football or hockey leagues this season. Join a league on Yahoo and it
        will show up here.
      </Empty>
    );
  }
  redirect(leagueHref(teams[0].leagueKey));
}
