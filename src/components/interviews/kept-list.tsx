import Link from "next/link";

import { CustomerWords } from "@/components/evidence/quote";
import type { Result } from "@/lib/data/types";
import { cn } from "@/lib/utils";

import { removeQuote } from "./actions";
import { ConfirmDelete } from "./confirm-delete";
import { send } from "./send";
import { type KeptPiece, lostWith, reviewHref, stageNames } from "./words";

/** The quotes kept from a transcript, in the order they were said. */
export function KeptList({
  pieces,
  chosen,
  onChoose,
}: {
  pieces: KeptPiece[];
  chosen: string | null;
  onChoose: (pieceId: string) => void;
}) {
  if (pieces.length === 0) {
    return <p className="p-step-4 text-ui text-pretty text-muted-foreground">Select words in the transcript to keep them as a quote.</p>;
  }
  return (
    <ol>
      {pieces.map((piece) => (
        <li
          key={piece.id}
          data-kept={piece.id}
          className={cn("relative border-b px-step-4 py-step-3 hover:bg-muted/50", piece.id === chosen && "bg-muted hover:bg-muted")}
        >
          <a
            href={`#${piece.id}`}
            aria-current={piece.id === chosen ? "true" : undefined}
            onClick={(event) => {
              event.preventDefault();
              onChoose(piece.id);
            }}
            className="block w-full text-start outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            <span className="sr-only">Show in the transcript: </span>
            <span dir="auto" className="line-clamp-5">
              <CustomerWords>{piece.text}</CustomerWords>
            </span>
          </a>
          <div className="mt-step-1 flex flex-wrap items-center gap-x-step-3 text-ui text-muted-foreground">
            <span className="me-auto wrap-anywhere">{piece.speaker ?? "Speaker not named"}</span>
            <Link
              href={reviewHref(piece.id)}
              className="relative rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-md:py-step-3"
            >
              {stageNames[piece.stage]}
              <span className="sr-only">, open in Review</span>
            </Link>
            <ConfirmDelete
              label="Remove"
              className="relative -me-step-2 md:h-7"
              title="Remove this quote?"
              action="Remove quote"
              onDelete={(): Promise<Result> => send(() => removeQuote(piece.id))}
            >
              The transcript keeps the words. {lostWith([piece])}
            </ConfirmDelete>
          </div>
        </li>
      ))}
    </ol>
  );
}
