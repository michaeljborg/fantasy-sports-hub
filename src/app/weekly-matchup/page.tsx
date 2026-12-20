import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { Empty, LoadError, SignInPrompt } from "@/components/my-teams/states";
import { BackLink, TeamTabsPlaceholder } from "@/components/my-teams/team-chrome";
import { PageTransition } from "@/components/page-transition";
import { MatchupHeaderSkeleton } from "@/components/weekly-matchup/matchup-chrome";
import { accentStyle, getApp } from "@/lib/apps";
import { sections, teamHref } from "@/lib/fantasy/sections";
import { toProblem } from "@/lib/my-teams/loaders";
import { teamSlug } from "@/lib/my-teams/slug";
import { rethrowNextErrors } from "@/lib/next-errors";
import { getMyTeams, type YahooTeam } from "@/lib/yahoo/api";
import { getSession } from "@/lib/yahoo/session";

const app = getApp("weekly-matchup");

export const metadata: Metadata = { title: app.name };

// Signed in, this redirects to your first team, so it can't render an instant UI.
export const instant = false;

export default function WeeklyMatchupEntry() {
  return (
    <PageTransition>
      <Suspense fallback={<MatchupPageSkeleton />}>
        <OpenFirstTeam />
      </Suspense>
    </PageTransition>
  );
}

/** The team page's own placeholders, since that's where this usually leads (see /my-teams). */
function MatchupPageSkeleton() {
  return (
    <div style={accentStyle(app)} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
      <BackLink />
      <MatchupHeaderSkeleton />
      <TeamTabsPlaceholder labels={sections} />
    </div>
  );
}

/** The app's own page, for when there's no team to open. */
function EntryPage({ children }: { children: React.ReactNode }) {
  return (
    <main style={accentStyle(app)} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <AppHeader app={app} />
      <section className="mt-12">{children}</section>
    </main>
  );
}

/** Signed out: the sign-in prompt. Signed in: straight to your first team. */
async function OpenFirstTeam() {
  if (!(await getSession())) {
    return (
      <EntryPage>
        <SignInPrompt title="Sign in to see your matchup">
          Weekly Matchup shows this week&apos;s score, your roster and your season ranks for each team on your Yahoo
          account.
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
        <LoadError problem={toProblem(error)} what="your Yahoo teams" />
      </EntryPage>
    );
  }
  if (!teams.length) {
    return (
      <EntryPage>
        <Empty title="No teams this season">
          Your Yahoo account has no basketball, football or hockey teams this season. Join a league on Yahoo and it
          will show up here.
        </Empty>
      </EntryPage>
    );
  }
  redirect(teamHref(teamSlug(teams[0].teamKey)));
}
