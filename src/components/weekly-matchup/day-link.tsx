"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

/**
 * A day in the week strip. Past days open that day's lineup, and today goes back
 * to the week. Days to come have no `href`: there's nothing to look back at yet.
 * Children style the open day with `group-data-open:`.
 */
export function DayLink({
  day,
  href,
  isToday,
  children,
}: {
  /** "YYYY-MM-DD" */
  day: string;
  href?: string;
  isToday: boolean;
  children: React.ReactNode;
}) {
  const { day: open } = useParams<{ day?: string }>();
  const selected = open ? open === day : isToday;
  if (!href) return <div className="group">{children}</div>;
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={selected ? "page" : undefined}
      data-open={selected || undefined}
      className="group block -outline-offset-2"
    >
      {children}
    </Link>
  );
}
