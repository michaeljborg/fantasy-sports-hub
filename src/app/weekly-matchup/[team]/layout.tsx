import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, TeamTabsPlaceholder } from "@/components/my-teams/team-chrome";
import { PageTransition } from "@/components/page-transition";
import { MatchupHeader, MatchupHeaderSkeleton, MatchupTabs } from "@/components/weekly-matchup/matchup-chrome";
import { YAHOO_ATTRIBUTION } from "@/components/yahoo-ui";
import { accentStyle, getApp } from "@/lib/apps";
import { sections } from "@/lib/fantasy/sections";

const app = getApp("weekly-matchup");

export const metadata: Metadata = {
  title: { default: app.name, template: `%s · ${app.shortName}` },
};

// Teams come from the visitor's Yahoo session, so entering this layout from
// outside may block. See the My Teams layout.
export const instant = false;

export default function WeeklyMatchupLayout({ children, params }: LayoutProps<"/weekly-matchup/[team]">) {
  return (
    <PageTransition>
      <div
        style={accentStyle(app)}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8"
      >
        <BackLink />
        <Suspense fallback={<MatchupHeaderSkeleton />}>
          <MatchupHeader params={params} />
        </Suspense>
        <Suspense fallback={<TeamTabsPlaceholder labels={sections} />}>
          <MatchupTabs params={params} />
        </Suspense>
        <div className="mt-6 sm:mt-8">{children}</div>
        <p className="mt-10 text-xs text-fg-subtle">{YAHOO_ATTRIBUTION}</p>
      </div>
    </PageTransition>
  );
}
