"use client";

import Link from "next/link";

import { readFinished } from "@/lib/review/actions";
import type { MindChange as Change, QueuePiece, ReviewData } from "@/lib/review/queries";
import { Evidence } from "@/components/evidence/quote";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { MindChange } from "./mind-change";
import { useLoaded } from "./use-loaded";

const link = "rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** A finished piece, to read. An opinion or a compliment asked nothing more, so it can still be called something else. */
export function FinishedPiece({
  piece,
  onReopen,
  onDone,
}: {
  piece: QueuePiece;
  onReopen: () => void;
  /** Given when it has only just been answered. */
  onDone?: () => void;
}) {
  const loaded = useLoaded(piece.id, readFinished);
  if (piece.what === "opinion" || piece.what === "compliment") {
    return (
      <div className="flex flex-col items-start gap-step-4 border-t pt-step-5">
        <p className="text-ui text-pretty text-muted-foreground">
          Kept word for word. It says nothing about what they do, so no principle rests on it.
        </p>
        <div className="flex flex-wrap items-center gap-step-2">
          {onDone && (
            <Button size="tap" onClick={onDone}>
              Done
            </Button>
          )}
          <Button variant="outline" size="tap" onClick={onReopen}>
            Answer again
          </Button>
        </div>
      </div>
    );
  }
  if (loaded.state === "loading") return <Skeleton className="h-4 w-1/2" />;
  if (loaded.state === "failed") {
    return (
      <div role="alert" className="flex flex-col items-start gap-step-3">
        <p className="text-ui text-muted-foreground">{loaded.error}</p>
        <Button variant="outline" onClick={loaded.retry}>
          Try again
        </Button>
      </div>
    );
  }
  const { change, behind } = loaded.value;
  if (behind) {
    return (
      <section className="flex flex-col gap-step-3 border-t pt-step-5">
        <h2 className="text-ui text-balance text-muted-foreground">What was really going on</h2>
        <p className="text-title font-normal text-pretty wrap-anywhere whitespace-pre-wrap">{behind.text}</p>
        <p className="text-ui text-pretty wrap-anywhere text-muted-foreground">What showed it: {behind.shownBy}</p>
        <Link href={`/review?piece=${behind.id}`} className={cn(link, "self-start text-ui")}>
          Open what happened
        </Link>
      </section>
    );
  }
  return change && <MindChange {...change} />;
}

/** When nothing waits: what the thinking so far has changed. */
export function RecentChanges({ changes, counts }: { changes: Change[]; counts: ReviewData["counts"] }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-step-6 px-step-4 py-step-5 md:px-step-6 lg:py-step-7">
      <header className="flex flex-col gap-step-3">
        <h2 className="text-title text-balance">Nothing is waiting</h2>
        <p className="flex flex-wrap gap-x-step-4 gap-y-step-2 text-ui text-pretty">
          <Link href="/interviews" className={link}>
            Bring in another interview
          </Link>
          {counts.requests > 0 && (
            <Link href="/review?list=requests" className={link}>
              {counts.requests === 1 ? "1 open request" : `${counts.requests} open requests`}
            </Link>
          )}
          {counts.ask > 0 && (
            <Link href="/review?list=ask" className={link}>
              {counts.ask === 1 ? "1 question to ask" : `${counts.ask} questions to ask`}
            </Link>
          )}
        </p>
      </header>
      {changes.length > 0 && (
        <h2 className="text-body font-medium text-balance">The last few times someone changed their mind</h2>
      )}
      {changes.map((change) => (
        <section key={change.id} className="flex flex-col gap-step-5 border-t pt-step-6">
          <Evidence
            kind={change.piece.kind}
            text={change.piece.text}
            speaker={change.piece.speaker}
            account={change.piece.account_name}
            happenedOn={change.piece.happened_on}
          />
          <MindChange {...change} divided={false} />
          <Link href={`/review?piece=${change.piece.id}`} className={cn(link, "self-start text-ui")}>
            Open this piece
          </Link>
        </section>
      ))}
    </div>
  );
}
