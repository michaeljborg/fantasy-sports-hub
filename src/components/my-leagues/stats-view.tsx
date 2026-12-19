"use client";

import { useState } from "react";
import { Segmented } from "@/components/draft/controls";

/** Switches between the two stats tables, both already rendered on the server. */
export function StatsView({ winLoss, totals }: { winLoss: React.ReactNode; totals: React.ReactNode }) {
  const [view, setView] = useState<"win-loss" | "totals">("win-loss");
  return (
    <>
      <Segmented
        label="Stats view"
        options={[
          { id: "win-loss", label: "Win-Loss" },
          { id: "totals", label: "Totals" },
        ]}
        value={view}
        onChange={setView}
      />
      <div className="mt-4">{view === "win-loss" ? winLoss : totals}</div>
    </>
  );
}
