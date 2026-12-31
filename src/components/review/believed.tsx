"use client";

import { useEffect, useRef, useState } from "react";

import type { BelievedPrinciple, Nearness } from "@/lib/review/queries";
import { Basis } from "@/components/evidence/basis";
import { Evidence } from "@/components/evidence/quote";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { Key } from "./question";
import type { Loading } from "./use-loaded";

const groups: { nearness: Nearness; title: string }[] = [
  { nearness: "step", title: "At this step" },
  { nearness: "person", title: "About this person" },
  { nearness: "whole", title: "About the whole company" },
  { nearness: "elsewhere", title: "Elsewhere in their life" },
];

/** j and k move between pieces, so no principle takes them. */
export const letters = "abcdefghilmnopqrstuvwxyz".split("");

/** What the team already believed at a piece's place, with what each principle rests on. */
export function Believed({
  loaded,
  choice,
  brief = false,
}: {
  loaded: Loading<BelievedPrinciple[]>;
  /** Given when an answer needs one of these picked here. */
  choice?: { chosenId: string | undefined; choose: (principleId: string) => void };
  /** Where the page is narrow: what a principle rests on waits to be opened, and once one is picked the rest fold away. */
  brief?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const byArrow = useRef(false);
  const [openedAt, setOpenedAt] = useState<string>();
  const all = loaded.state === "loaded" ? loaded.value : [];
  const picked = all.some(({ principle }) => principle.id === choice?.chosenId) ? choice?.chosenId : undefined;
  const folded = brief && picked !== undefined && openedAt !== picked;

  // A pick can be made by its key, from anywhere. Coming back to one already made moves nothing.
  const last = useRef(choice?.chosenId);
  useEffect(() => {
    if (!picked || last.current === picked) return;
    last.current = picked;
    list.current?.querySelector("[data-picked]")?.scrollIntoView({ block: "nearest" });
  }, [picked]);

  return (
    <section aria-label="What we already believed" className="flex flex-col">
      <h2 className="pb-step-5 text-ui font-medium text-balance">What we already believed</h2>
      {loaded.state === "loading" && (
        <div aria-busy="true" className="flex flex-col gap-step-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}
      {loaded.state === "failed" && (
        <div role="alert" className="flex flex-col items-start gap-step-3">
          <p className="text-ui text-muted-foreground">{loaded.error}</p>
          <Button variant="outline" onClick={loaded.retry}>
            Try again
          </Button>
        </div>
      )}
      {loaded.state === "loaded" && loaded.value.length === 0 && (
        <p className="text-ui text-pretty text-muted-foreground">Nothing is written down about this customer yet.</p>
      )}
      {all.length > 0 && (
        // The groups and rows below have no box of their own, so that a picked row can stay in view past the end of its group.
        <div
          ref={list}
          onKeyDown={(event) => {
            byArrow.current = event.key.startsWith("Arrow");
          }}
          onKeyUp={() => {
            byArrow.current = false;
          }}
          className="flex flex-col motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
        >
          {groups.map(({ nearness, title }) => {
            const near = all.filter((each) => each.nearness === nearness && (!folded || each.principle.id === picked));
            if (near.length === 0) return null;
            return (
              <section key={nearness} className="contents">
                <h3 className={cn("pb-step-2 text-caption text-muted-foreground", !folded && near[0] !== all[0] && "pt-step-4")}>{title}</h3>
                <ul className="contents">
                  {near.map((each) => (
                    <PrincipleRow
                      key={each.principle.id}
                      {...each}
                      letter={letters[all.indexOf(each)]}
                      brief={brief}
                      choosing={choice !== undefined}
                      chosen={picked === each.principle.id}
                      onChoose={() => {
                        // Arrow keys pick each one on the way to the next, so the rest must stay.
                        setOpenedAt(byArrow.current ? each.principle.id : undefined);
                        choice?.choose(each.principle.id);
                      }}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
          {folded && all.length > 1 && (
            <Button
              variant="ghost"
              size="tap"
              className="-ms-step-3 self-start"
              onClick={() => {
                setOpenedAt(picked);
                list.current?.querySelector<HTMLElement>("[data-picked] input")?.focus();
              }}
            >
              Pick another
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function PrincipleRow({
  principle,
  evidence,
  letter,
  brief,
  choosing,
  chosen,
  onChoose,
}: BelievedPrinciple & { letter: string | undefined; brief: boolean; choosing: boolean; chosen: boolean; onChoose: () => void }) {
  const [all, setAll] = useState(false);
  // While one is being picked they are all kept short, so that as many as possible can be seen at once.
  const short = brief || choosing;
  // What speaks against it now comes first and is never the part left out.
  const against = evidence.filter(({ bearing }) => bearing === "contradicts");
  const ordered = [...against, ...evidence.filter(({ bearing }) => bearing !== "contradicts")];
  const shown = all ? ordered : ordered.slice(0, short ? 0 : Math.max(2, against.length));
  return (
    <li className="contents">
      <label
        data-picked={chosen || undefined}
        className={cn(
          "relative flex items-baseline gap-step-3 border-t py-step-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          choosing && "-mx-step-3 cursor-pointer px-step-3 transition-colors hover:bg-muted/50",
          chosen && "rounded-lg border bg-card hover:bg-card",
          chosen && !brief && "sticky inset-y-0 z-10",
        )}
      >
        {choosing && (
          <>
            <input
              type="radio"
              name="principle"
              className="sr-only"
              checked={chosen}
              aria-keyshortcuts={letter}
              onChange={onChoose}
            />
            <Key chosen={chosen}>{letter?.toUpperCase() ?? "·"}</Key>
          </>
        )}
        <span className="flex min-w-0 flex-col gap-step-2">
          <span className="text-body font-medium text-pretty wrap-anywhere">{principle.statement}</span>
          <Basis principle={principle} />
        </span>
      </label>
      {evidence.length > 0 && (
        <div className={cn("flex flex-col gap-step-3 pb-step-3", choosing && "ps-step-5", short && "pb-step-2")}>
          {shown.length > 0 && (
            <ul className="flex flex-col gap-step-4 border-s ps-step-4">
              {shown.map((piece) => (
                <li key={piece.id} className="flex flex-col gap-step-1">
                  {piece.bearing === "contradicts" && <span className="text-caption font-medium">Contradicts it</span>}
                  <Evidence
                    kind={piece.kind}
                    text={piece.text}
                    speaker={piece.speaker}
                    account={piece.account_name}
                    happenedOn={piece.happened_on}
                    source={{ id: piece.source_id, title: piece.source_title }}
                    pieceId={piece.id}
                  />
                </li>
              ))}
            </ul>
          )}
          {evidence.length > shown.length && (
            <Button variant="ghost" size={brief ? "tap" : "sm"} className="-ms-step-3 self-start" onClick={() => setAll(true)}>
              {short ? "Show what it rests on" : `Show ${evidence.length - shown.length} more`}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
