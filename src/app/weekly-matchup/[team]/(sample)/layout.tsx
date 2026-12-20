/** Tabs that aren't connected to Yahoo yet. They show a made-up basketball team, and say so. */
export default function SampleLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="mb-6 rounded-xl bg-warning/10 px-4 py-3 text-sm ring-1 ring-warning/25 ring-inset">
        <span className="font-semibold">Sample data.</span> This tab isn&apos;t connected to Yahoo yet. It shows a
        made-up basketball team, not yours.
      </p>
      {children}
    </>
  );
}
