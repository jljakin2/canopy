import Link from "next/link";

import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { HeldEvidence } from "./held-evidence";
import type { Turn } from "./read";

const columns = "xl:grid xl:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] xl:gap-step-6";

/**
 * How the thinking moved: each time, what was believed before, what moved it
 * and what is believed now, read from left to right. The latest is first.
 */
export function History({ turns, userId }: { turns: Turn[]; userId: string }) {
  return (
    <div>
      <div aria-hidden="true" className={cn("hidden border-b pb-step-2 text-ui text-muted-foreground", columns)}>
        <span>When</span>
        <span>What we believed before</span>
        <span>What moved it</span>
        <span>What we believe now</span>
      </div>
      <ol className="flex flex-col divide-y max-xl:border-t">
        {turns.map((turn) => (
          <li key={turn.id} className={cn("flex flex-col gap-step-4 py-step-5", columns)}>
            <p className="flex gap-x-step-2 text-ui text-muted-foreground xl:flex-col">
              <time dateTime={turn.on} className="text-foreground">
                {formatDate(turn.on)}
              </time>
              {turn.authorId !== null && <span>{turn.authorId === userId ? "You" : "A teammate"}</span>}
            </p>
            <Side label="What we believed before" {...turn.before} earlier />
            <Cell label="What moved it">
              <Moved turn={turn} />
            </Cell>
            <Side label="What we believe now" {...turn.now} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-step-3">
      <h3 className="text-caption text-muted-foreground xl:sr-only">{label}</h3>
      {children}
    </div>
  );
}

/** The principle's wording at the time, when it changed, and what the person wrote beside it. */
function Side({ label, wording, belief, earlier }: { label: string; wording?: string; belief?: string; earlier?: boolean }) {
  return (
    <Cell label={label}>
      {wording && (
        <p className={cn("text-body font-medium text-pretty wrap-anywhere", earlier && "text-muted-foreground")}>{wording}</p>
      )}
      {belief && (
        <p className={cn("text-body text-pretty wrap-anywhere whitespace-pre-wrap", (earlier || wording) && "text-muted-foreground")}>
          {belief}
        </p>
      )}
      {!wording && !belief && <p className="text-body text-muted-foreground">Nothing written down</p>}
    </Cell>
  );
}

const effects = { supports: "Supported it", contradicts: "Contradicted it", new: "Started it" };

function Moved({ turn: { moved, before, why, first } }: { turn: Turn }) {
  return (
    <>
      {moved?.by === "evidence" && (
        <>
          {moved.held.effect && (
            <p className="text-ui font-medium text-pretty">
              {moved.held.effect === "contradicts" && (before.wording || moved.held.bearing !== "contradicts") ? "Contradicted the earlier wording" : effects[moved.held.effect]}
            </p>
          )}
          <HeldEvidence held={moved.held} />
        </>
      )}
      {moved?.by === "decision" && (
        <div className="flex flex-col gap-step-2">
          <p className="text-ui font-medium">A decision missed</p>
          {moved.decision.what_happened && (
            <p className="text-body text-pretty wrap-anywhere whitespace-pre-wrap">{moved.decision.what_happened}</p>
          )}
          <Link
            href={`/decisions/${moved.decision.id}`}
            className="self-start rounded-sm text-ui text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {moved.decision.title}
          </Link>
        </div>
      )}
      {moved?.by === "gone" && <p className="text-body text-muted-foreground">{moved.what}</p>}
      {!moved && <p className="text-ui font-medium">{first ? "Written down" : "Reworded by hand"}</p>}
      {why && (
        <div className="flex flex-col gap-step-1">
          <p className="text-pretty text-ui text-muted-foreground">Why the wording changed</p>
          <p className="text-body text-pretty wrap-anywhere whitespace-pre-wrap">{why}</p>
        </div>
      )}
    </>
  );
}
