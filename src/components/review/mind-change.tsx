import Link from "next/link";

import type { MindChange as Change } from "@/lib/review/queries";
import { Basis } from "@/components/evidence/basis";
import type { Effect, PrincipleBasis } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const effects: Record<Effect | "nothing", string> = {
  supports: "Supports a principle",
  contradicts: "Contradicts a principle",
  new: "A new principle",
  nothing: "No principle changed",
};

// The new belief arrives after the old one has been read, then what followed from it.
const second = "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:fill-mode-backwards motion-safe:duration-300 motion-safe:delay-150";
const third = "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:fill-mode-backwards motion-safe:duration-300 motion-safe:delay-300";

/** What someone believed, what they believe now, and what that did to a principle. */
export function MindChange({
  before,
  now,
  effect,
  principle,
  wording,
  basis,
  arriving = false,
  divided = true,
}: Pick<Change, "before" | "now" | "effect" | "principle" | "wording"> & {
  /** What the principle rested on before and after, when this has only just happened. */
  basis?: { before: PrincipleBasis | null; after: PrincipleBasis };
  /** Whether it has only just happened. */
  arriving?: boolean;
  /** A rule between the beliefs and the principle. Off in a list, where rules part one change from the next. */
  divided?: boolean;
}) {
  return (
    <div className="flex flex-col gap-step-6">
      <div className="grid gap-step-5 md:grid-cols-2 md:gap-step-6">
        <Belief label="Before" text={before} className="text-muted-foreground" />
        <Belief label="Now" text={now} className={cn(arriving && second)} />
      </div>
      <section className={cn("flex flex-col gap-step-3", divided && "border-t pt-step-5", arriving && third)}>
        <h3 className="text-ui text-balance text-muted-foreground">{effects[effect ?? "nothing"]}
          {wording && ", so the wording changed"}</h3>
        {principle && (
          <div className="flex flex-col gap-step-2">
            {wording && (
              <p className="text-body wrap-anywhere text-muted-foreground">
                <span className="sr-only">It said: </span>
                <s>{wording.before}</s>
              </p>
            )}
            <p className="text-body font-medium wrap-anywhere">
              {wording && <span className="sr-only">It then said: </span>}
              <Link
                href={`/principles/${principle.id}`}
                className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {principle.statement}
              </Link>
            </p>
            {principle.today && (
              <p className="text-ui wrap-anywhere text-muted-foreground">Reworded since: {principle.today}</p>
            )}
          </div>
        )}
        {basis && (
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-step-3 gap-y-step-2 text-caption text-muted-foreground">
            {basis.before && (
              <>
                <dt>Rested on</dt>
                <dd>
                  <Basis principle={basis.before} />
                </dd>
              </>
            )}
            <dt>{basis.before ? "Now rests on" : "Rests on"}</dt>
            <dd>
              <Basis principle={basis.after} />
            </dd>
          </dl>
        )}
      </section>
    </div>
  );
}

function Belief({ label, text, className }: { label: string; text: string; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-step-2", className)}>
      <h3 className="text-ui text-muted-foreground">{label}</h3>
      <p className="text-title font-normal text-pretty wrap-anywhere whitespace-pre-wrap">{text}</p>
    </section>
  );
}
