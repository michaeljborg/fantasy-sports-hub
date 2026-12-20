"use client";

import { useState } from "react";
import { Panel } from "@/components/dashboard/panel";
import { Segmented } from "@/components/draft/controls";

export type RosterView = { id: string; label: string; description: string; content: React.ReactNode };

/** The Roster panel, with a switcher when there's more than one view. */
export function RosterPanel({ views }: { views: RosterView[] }) {
  const [viewId, setViewId] = useState(views[0].id);
  const view = views.find((v) => v.id === viewId) ?? views[0];
  return (
    <Panel
      title="Roster"
      description={view.description}
      controls={
        views.length > 1 && <Segmented label="Roster stats" options={views} value={view.id} onChange={setViewId} />
      }
    >
      {view.content}
    </Panel>
  );
}
