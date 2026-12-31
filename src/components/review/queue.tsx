"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import type { ListName, QueuePiece } from "@/lib/review/queries";
import { QuotedWords } from "@/components/evidence/quote";
import { whereInReview } from "@/components/interviews/words";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

const lists: { name: ListName; label: string; href: string }[] = [
  { name: "waiting", label: "Waiting", href: "/review" },
  { name: "requests", label: "Requests", href: "/review?list=requests" },
  { name: "ask", label: "To ask", href: "/review?list=ask" },
  { name: "finished", label: "Finished", href: "/review?list=finished" },
];

const nothing: Record<ListName, string> = {
  waiting: "Nothing is waiting.",
  requests: "No open requests. One stays here until you write what was really going on.",
  ask: "No questions to ask yet. They come from pieces nobody could place.",
  finished: "Nothing is finished yet.",
};

/** The four lists, and the pieces in the one that is open, under the interview each came from. */
export function Queue({
  list,
  counts,
  pieces,
  currentId,
  finishedId,
  leftId,
  quiet,
  onSelect,
}: {
  list: ListName;
  counts: Record<ListName, number>;
  pieces: QueuePiece[];
  currentId: string | undefined;
  /** The piece just finished, still in its place until the next one. */
  finishedId: string | undefined;
  /** The piece in view, when an answer has taken it off this list. */
  leftId: string | undefined;
  /** Whether someone is saying what they believed. The other pieces are evidence, so they are out of sight until they have. */
  quiet: boolean;
  onSelect: (pieceId: string) => void;
}) {
  const groups: QueuePiece[][] = [];
  for (const piece of pieces) {
    const last = groups.at(-1);
    if (last?.[0].source_id === piece.source_id) last.push(piece);
    else groups.push([piece]);
  }

  return (
    <div className="flex flex-col">
      <nav aria-label="Lists" className="sticky top-0 z-10 flex border-b bg-background px-step-2">
        {lists.map(({ name, label, href }) => (
          <Link
            key={name}
            href={href}
            aria-current={name === list ? "page" : undefined}
            className="flex min-h-11 flex-1 items-center justify-center gap-step-1 border-b-2 border-transparent text-caption whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:border-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground md:min-h-10"
          >
            {label}
            <span className="tabular-nums">{counts[name]}</span>
          </Link>
        ))}
      </nav>
      {quiet && (
        <p className="p-step-4 text-ui text-pretty text-muted-foreground">
          The other pieces are out of sight until you&apos;ve written what you believed.
        </p>
      )}
      {pieces.length === 0 && <p className="p-step-4 text-ui text-pretty text-muted-foreground">{nothing[list]}</p>}
      {!quiet && list === "ask" && pieces.length > 0 && (
        <div className="p-step-3">
          <Button variant="outline" onClick={() => copyQuestions(pieces)}>
            Copy the questions
          </Button>
        </div>
      )}
      {!quiet && groups.map((group) => (
        <section key={group[0].id} className="flex flex-col pb-step-3">
          <h2 className="flex justify-between gap-step-3 px-step-4 pt-step-3 pb-step-1 text-caption text-balance text-muted-foreground">
            <span className="wrap-anywhere">{group[0].source_title}</span>
            <span className="shrink-0">{formatDate(group[0].happened_on)}</span>
          </h2>
          <ul>
            {group.map((piece) => (
              <Row
                key={piece.id}
                piece={piece}
                current={piece.id === currentId}
                finished={piece.id === finishedId}
                left={piece.id === leftId}
                list={list}
                onSelect={() => onSelect(piece.id)}
              />
            ))}
          </ul>
        </section>
      ))}
      {!quiet && list === "finished" && counts.finished > pieces.length && (
        <p className="p-step-4 text-caption text-pretty text-muted-foreground">
          {pieces.some(({ stage }) => stage === "done")
            ? `The latest ${pieces.length} are here.`
            : "The rest are left out while the open one can still be answered again."}
        </p>
      )}
    </div>
  );
}

function Row({
  piece,
  current,
  finished,
  left,
  list,
  onSelect,
}: {
  piece: QueuePiece;
  current: boolean;
  finished: boolean;
  left: boolean;
  list: ListName;
  onSelect: () => void;
}) {
  const row = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (current) row.current?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const asking = list === "ask";
  const facts = [piece.speaker, finished ? "Finished" : left ? whereInReview(piece.what, piece.stage) : piece.before ? "Half answered" : null].filter(Boolean);
  return (
    <li>
      <Link
        ref={row}
        href={`/review?list=${list}&piece=${piece.id}`}
        prefetch={false}
        aria-current={current ? "true" : undefined}
        onClick={(event) => {
          // A new tab still opens by the link.
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          onSelect();
        }}
        className={cn(
          "flex w-full scroll-my-12 flex-col gap-step-1 px-step-4 py-step-2 text-start outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:bg-muted",
          left && "text-muted-foreground",
        )}
      >
        {asking && <span className="line-clamp-3 text-ui font-medium">{piece.ask_next}</span>}
        <span className={cn("line-clamp-2", asking && "text-muted-foreground")}>
          {piece.kind === "quote" ? (
            <QuotedWords text={piece.text} speaker={piece.speaker} compact />
          ) : (
            <span className="text-ui">{piece.text}</span>
          )}
        </span>
        {facts.length > 0 && <span className="truncate text-caption text-muted-foreground">{facts.join(" · ")}</span>}
      </Link>
    </li>
  );
}

/** The questions as plain text to take into a call, under the customer each is for. */
async function copyQuestions(pieces: QueuePiece[]) {
  const byCustomer = Map.groupBy(pieces, ({ account_name }) => account_name ?? "Any customer");
  const text = [...byCustomer]
    .map(([customer, asked]) => [customer, ...asked.map(({ ask_next }) => `- ${ask_next}`)].join("\n"))
    .join("\n\n");
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ type: "success", title: "Questions copied" });
  } catch {
    toast.add({ type: "error", title: "The questions weren't copied", description: "Your browser didn't allow it." });
  }
}
