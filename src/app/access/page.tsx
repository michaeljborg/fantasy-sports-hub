import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNext } from "@/lib/access";

export const metadata: Metadata = { title: "Invite only", robots: { index: false } };

/** Where the proxy sends anyone without a valid invite code. */
export default function AccessPage({ searchParams }: PageProps<"/access">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-20 sm:px-6">
      <div className="rounded-card border border-border-strong bg-surface/60 px-6 py-10 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight uppercase">Invite only</h1>
        <p className="mt-3 text-fg-muted">Enter the invite code you were given.</p>
        <Suspense fallback={<CodeForm next="/" error={false} />}>
          <CodeFormFromParams searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function CodeFormFromParams({ searchParams }: Pick<PageProps<"/access">, "searchParams">) {
  const params = await searchParams;
  return <CodeForm next={safeNext(params.next)} error={params.error === "1"} />;
}

function CodeForm({ next, error }: { next: string; error: boolean }) {
  return (
    <form action="/api/access" method="post" className="mt-6 flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="code" className="sr-only">
        Invite code
      </label>
      <input
        id="code"
        name="code"
        type="password"
        required
        autoComplete="off"
        autoFocus
        placeholder="Invite code"
        aria-invalid={error || undefined}
        aria-describedby={error ? "code-error" : undefined}
        className="rounded-full border border-border-strong bg-bg px-5 py-2.5 text-center text-sm outline-none focus-visible:border-brand"
      />
      {error && (
        <p id="code-error" role="alert" className="text-sm text-red-500">
          That code isn&apos;t valid.
        </p>
      )}
      <button
        type="submit"
        className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg transition duration-200 ease-out hover:brightness-110 active:scale-95"
      >
        Enter
      </button>
    </form>
  );
}
