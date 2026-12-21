"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

/**
 * A day in the week strip. Opens that day's lineup; today goes back to the tab itself.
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
  href: string;
  isToday: boolean;
  children: React.ReactNode;
}) {
  const { day: open } = useParams<{ day?: string }>();
  const selected = open ? open === day : isToday;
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
