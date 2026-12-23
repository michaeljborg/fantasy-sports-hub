"use client";

import { useState } from "react";
import { Panel } from "@/components/dashboard/panel";
import { Segmented } from "@/components/draft/controls";

export type PanelView = { id: string; label: string; description?: string; content: React.ReactNode };

/** A panel with a switcher when there's more than one view. */
export function ViewPanel({
  title,
  switchLabel,
  views,
  flush,
}: {
  title: string;
  /** What the switcher changes, for screen readers */
  switchLabel: string;
  views: PanelView[];
  flush?: boolean;
}) {
  const [viewId, setViewId] = useState(views[0].id);
  const view = views.find((v) => v.id === viewId) ?? views[0];
  return (
    <Panel
      title={title}
      description={view.description}
      flush={flush}
      controls={
        views.length > 1 && (
          <Segmented label={switchLabel} options={views} value={view.id} onChange={setViewId} square />
        )
      }
    >
      {view.content}
    </Panel>
  );
}
