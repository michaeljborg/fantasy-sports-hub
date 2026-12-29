import { Suspense } from "react";
import { AppCard } from "@/components/app-card";
import { YahooAccount, YahooAccountSkeleton } from "@/components/yahoo-account";
import { YAHOO_ATTRIBUTION } from "@/components/yahoo-ui";
import { PageTransition } from "@/components/page-transition";
import { apps } from "@/lib/apps";

/** Kept compact so it fits one screen. With many teams it scrolls as usual. */
export default function Home() {
  return (
    <PageTransition>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-4 pb-3.5 sm:gap-5 sm:px-6 sm:pt-6">
        <h1 className="font-display text-[2rem] leading-[0.88] font-extrabold tracking-tight uppercase motion-safe:animate-rise sm:text-[3.5rem]">
          Fantasy <span className="text-gradient-brand">Sports Hub</span>
        </h1>

        <div className="[animation-delay:200ms] motion-safe:animate-rise">
          <Suspense fallback={<YahooAccountSkeleton />}>
            <YahooAccount />
          </Suspense>
        </div>

        <section aria-labelledby="apps-heading" className="flex-1">
          <div className="flex items-center gap-4">
            <h2 id="apps-heading" className="text-sm font-semibold text-fg-muted">
              Your apps
            </h2>
            <div className="h-px flex-1 bg-fg/30" />
          </div>
          <ul className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-5">
            {apps.map((app, i) => (
              <li
                key={app.id}
                // Two columns on phones: a last card alone on its row keeps its size and is centered.
                className="motion-safe:animate-rise max-sm:last:odd:col-span-2 max-sm:last:odd:mx-auto max-sm:last:odd:w-[calc(50%-0.25rem)]"
                style={{ animationDelay: `${240 + i * 60}ms` }}
              >
                <AppCard app={app} />
              </li>
            ))}
          </ul>
        </section>

        <p className="text-xs text-fg-subtle">{YAHOO_ATTRIBUTION}</p>
      </main>
    </PageTransition>
  );
}
