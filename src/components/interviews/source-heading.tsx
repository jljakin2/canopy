"use client";

import { formatDate } from "@/lib/dates";
import type { SourceKind } from "@/lib/data/types";

import { deleteInterview } from "./actions";
import { ConfirmDelete } from "./confirm-delete";
import { send } from "./send";
import { count, kindNames, type KeptPiece, lostWith } from "./words";

export type OpenSource = {
  id: string;
  kind: SourceKind;
  title: string;
  body: string;
  /** YYYY-MM-DD. */
  happenedOn: string;
  account: string | null;
};

/** What this is, from whom and when, and the way to delete it. */
export function SourceHeading({ source, pieces }: { source: OpenSource; pieces: KeptPiece[] }) {
  const isTranscript = source.kind === "transcript";
  return (
    <div className="flex flex-col gap-step-1">
      <h1 className="text-title text-pretty wrap-anywhere">{source.title}</h1>
      <div className="flex items-start justify-between gap-step-3 text-ui text-muted-foreground md:items-center">
        <p className="min-w-0 wrap-anywhere">
          {[kindNames[source.kind], source.account, formatDate(source.happenedOn)].filter(Boolean).join(" · ")}
        </p>
        <ConfirmDelete
          label="Delete"
          className="-me-step-2 max-md:-mt-step-3 md:h-7"
          title={isTranscript ? "Delete this interview?" : `Delete this ${kindNames[source.kind].toLowerCase()}?`}
          action="Delete"
          onDelete={() => send(() => deleteInterview(source.id))}
        >
          {!isTranscript && "It goes for good."}
          {isTranscript && pieces.length === 0 && "The transcript goes for good."}
          {isTranscript &&
            pieces.length > 0 &&
            `The transcript and ${count(pieces.length, "quote kept from it go", "quotes kept from it go")} for good.`}{" "}
          {lostWith(pieces)}
        </ConfirmDelete>
      </div>
    </div>
  );
}
