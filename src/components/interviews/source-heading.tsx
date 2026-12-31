"use client";

import { formatDate } from "@/lib/dates";
import type { SourceKind } from "@/lib/data/types";

import { deleteInterview } from "./actions";
import { ConfirmDelete } from "./confirm-delete";
import { EditDetails } from "./edit-details";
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

/** A source as its page opens it. */
export type Opened = { userId: string; source: OpenSource; pieces: KeptPiece[]; companies: string[] };

/** What this is, from whom and when, and the ways to correct that and to delete it. */
export function SourceHeading({ userId, source, pieces, companies }: Opened) {
  const isTranscript = source.kind === "transcript";
  return (
    <div className="flex flex-col gap-step-1">
      <h1 className="text-title text-pretty wrap-anywhere">{source.title}</h1>
      <div className="flex items-start justify-between gap-step-3 text-ui text-muted-foreground md:items-center">
        <p className="min-w-0 wrap-anywhere">
          {[kindNames[source.kind], source.account, formatDate(source.happenedOn)].filter(Boolean).join(" · ")}
        </p>
        <div className="-me-step-2 flex max-md:-mt-step-3">
          <EditDetails
            userId={userId}
            sourceId={source.id}
            details={{ title: source.title, company: source.account ?? "", happenedOn: source.happenedOn }}
            companies={companies}
            className="max-md:h-11 md:h-7"
          />
          <ConfirmDelete
            label="Delete"
            className="md:h-7"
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
    </div>
  );
}
