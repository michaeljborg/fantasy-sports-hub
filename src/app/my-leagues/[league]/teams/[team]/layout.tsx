import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileBackLink, ProfileHeader, ProfileTabs } from "@/components/my-leagues/league-chrome";
import { TeamHeaderSkeleton, TeamTabsPlaceholder } from "@/components/my-teams/team-chrome";
import { PageTransition } from "@/components/page-transition";
import { YAHOO_ATTRIBUTION } from "@/components/yahoo-ui";
import { accentStyle, getApp } from "@/lib/apps";

const app = getApp("my-leagues");

export const metadata: Metadata = {
  title: { default: app.name, template: `%s · ${app.shortName}` },
};

// See the My Teams layout: the pages come from the visitor's Yahoo session.
export const instant = false;

export default function ProfileLayout({ children, params }: LayoutProps<"/my-leagues/[league]/teams/[team]">) {
  return (
    <PageTransition>
      <div
        style={accentStyle(app)}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8"
      >
        {/* h-7 = the link's height, so nothing moves when it arrives. */}
        <div className="h-7">
          <Suspense fallback={null}>
            <ProfileBackLink params={params} />
          </Suspense>
        </div>
        <Suspense fallback={<TeamHeaderSkeleton />}>
          <ProfileHeader params={params} />
        </Suspense>
        <Suspense fallback={<TeamTabsPlaceholder />}>
          <ProfileTabs params={params} />
        </Suspense>
        <div className="mt-6 sm:mt-8">{children}</div>
        <p className="mt-10 text-xs text-fg-subtle">{YAHOO_ATTRIBUTION}</p>
      </div>
    </PageTransition>
  );
}
