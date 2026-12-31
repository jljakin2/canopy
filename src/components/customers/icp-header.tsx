"use client";

import type { Icp } from "@/lib/data/types";

import { deleteIcp, describe, rename } from "./actions";
import { EditInPlace, nameKey, useStartEditing } from "./edit-in-place";
import { ItemMenu } from "./item-menu";

export function IcpHeader({ icp }: { icp: Icp }) {
  return (
    <div className="flex max-w-3xl flex-col gap-step-1">
      <h1>
        <EditInPlace
          draftKey={nameKey(icp.id)}
          label="ICP name"
          value={icp.name}
          save={(seen, name) => rename("icps", icp.id, seen, name)}
          size="title"
          tone="title"
        />
      </h1>
      <EditInPlace
        draftKey={`about:${icp.id}`}
        label="What their working life is like"
        value={icp.description}
        placeholder="What is their working life like?"
        save={(seen, text) => describe("icps", icp.id, seen, text)}
        multiline
        size="body"
        tone="quiet"
      />
    </div>
  );
}

export function IcpMenu({ icp, principles }: { icp: Icp; principles: number }) {
  const startEditing = useStartEditing();
  return (
    <ItemMenu
      name={icp.name}
      noun="ICP"
      rename={() => startEditing(nameKey(icp.id), icp.name)}
      goesWithIt={
        principles === 0
          ? "Its people, journeys and steps are deleted with it. Interviews, quotes and notes are kept."
          : `${principles === 1 ? "There is 1 principle" : `There are ${principles} principles`} about it. An ICP can be deleted only when nothing is written about it.`
      }
      remove={principles === 0 ? () => deleteIcp(icp.id) : undefined}
    />
  );
}
