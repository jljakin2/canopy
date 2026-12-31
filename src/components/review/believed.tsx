"use client";

import { useState } from "react";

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
  /** Whether what a principle rests on waits to be opened, where the page is narrow. */
  brief?: boolean;
}) {
  return (
    <section aria-label="What we already believed" className="flex flex-col gap-step-5">
      <h2 className="text-ui font-medium text-balance">What we already believed</h2>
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
      {loaded.state === "loaded" &&
        groups.map(({ nearness, title }) => {
          const near = loaded.value.filter((each) => each.nearness === nearness);
          if (near.length === 0) return null;
          return (
            <section key={nearness} className="flex flex-col gap-step-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
              <h3 className="text-caption text-muted-foreground">{title}</h3>
              <ul className="flex flex-col">
                {near.map((each) => (
                  <PrincipleRow
                    key={each.principle.id}
                    {...each}
                    letter={letters[loaded.value.indexOf(each)]}
                    brief={brief}
                    choosing={choice !== undefined}
                    chosen={choice?.chosenId === each.principle.id}
                    onChoose={() => choice?.choose(each.principle.id)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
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
  const shown = all ? evidence : evidence.slice(0, brief ? 0 : 2);
  return (
    <li className="flex flex-col gap-step-3 border-t py-step-4">
      <label
        className={cn(
          "relative flex items-baseline gap-step-3 rounded-lg transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          choosing && "-mx-step-2 cursor-pointer px-step-2 py-step-2 hover:bg-muted/50 has-checked:bg-muted/50",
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
          {brief ? "Show what it rests on" : `Show ${evidence.length - shown.length} more`}
        </Button>
      )}
    </li>
  );
}
