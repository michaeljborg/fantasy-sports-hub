import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { Empty, LoadError, SignInPrompt } from "@/components/my-teams/states";
import { BackLink, TeamHeaderSkeleton, TeamTabsPlaceholder } from "@/components/my-teams/team-chrome";
import { PageTransition } from "@/components/page-transition";
import { accentStyle, getApp } from "@/lib/apps";
import { toProblem } from "@/lib/my-teams/loaders";
import { teamHref } from "@/lib/my-teams/sections";
import { teamSlug } from "@/lib/my-teams/slug";
import { getMyTeams, type YahooTeam } from "@/lib/yahoo/api";
import { getSession } from "@/lib/yahoo/session";
import { rethrowNextErrors } from "@/lib/next-errors";

const app = getApp("my-teams");

export const metadata: Metadata = { title: app.name };

// Signed in, this redirects to your first team, so it can't render an instant UI.
export const instant = false;

export default function MyTeamsEntry() {
  return (
    <PageTransition>
      <Suspense fallback={<TeamPageSkeleton />}>
        <OpenFirstTeam />
      </Suspense>
    </PageTransition>
  );
}

/**
 * Signed in, this page only redirects to your first team, so while it works
 * that out it shows the team page's own placeholders, in the same spot. The
 * "My Teams" header would otherwise flash before the team's name.
 */
function TeamPageSkeleton() {
  return (
    <div style={accentStyle(app)} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
      <BackLink />
      <TeamHeaderSkeleton />
      <TeamTabsPlaceholder />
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
        <SignInPrompt title="Sign in to see your teams">
          My Teams shows the standing, roster, draft and moves for each team on your Yahoo account.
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
