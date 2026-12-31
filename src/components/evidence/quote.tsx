import Link from "next/link";

import { formatDate } from "@/lib/dates";
import type { PieceKind } from "@/lib/data/types";
import { cn } from "@/lib/utils";

// The serif belongs to customers' exact words. Nothing else may use font-quote,
// and nothing outside this file should need to.

const sizes = { row: "text-quote", lead: "text-quote-lead" };

/** A run of a customer's exact words inside something else, such as a transcript's line. */
export function CustomerWords({ size = "row", children }: { size?: keyof typeof sizes; children: React.ReactNode }) {
  return <span className={cn("font-quote wrap-anywhere whitespace-pre-wrap", sizes[size])}>{children}</span>;
}

type Origin = {
  speaker?: string | null;
  account?: string | null;
  /** YYYY-MM-DD. */
  happenedOn?: string | null;
  /** The source and the piece's place in it. Leave out where the reader is already there. */
  source?: { id: string; title: string };
  pieceId?: string;
};

/**
 * One quote with who said it, for which customer company, when, and a link to
 * its exact place in the transcript. `text` is passed through untouched.
 */
export function Quote({ text, size = "row", ...origin }: Origin & { text: string; size?: keyof typeof sizes }) {
  return (
    <figure className="flex flex-col gap-step-2">
      <blockquote>
        <CustomerWords size={size}>{text}</CustomerWords>
      </blockquote>
      <figcaption>
        <From {...origin} />
      </figcaption>
    </figure>
  );
}

const notQuotes = { observation: "Our observation", usage: "Usage" };

/** Any piece: a customer's words as a Quote, an observation or a usage fact in plain type under its label. */
export function Evidence({
  kind,
  text,
  size = "row",
  ...origin
}: Origin & { kind: PieceKind; text: string; size?: keyof typeof sizes }) {
  if (kind === "quote") return <Quote text={text} size={size} {...origin} />;
  return (
    <div className="flex flex-col gap-step-2">
      <p className={cn("wrap-anywhere whitespace-pre-wrap", size === "lead" ? "text-title font-normal" : "text-body")}>
        {text}
      </p>
      <From {...origin} label={notQuotes[kind]} />
    </div>
  );
}

function From({ label, speaker, account, happenedOn, source, pieceId }: Origin & { label?: string }) {
  const facts = [label, speaker, account, happenedOn && formatDate(happenedOn)].filter(Boolean);
  return (
    <span className="flex flex-wrap items-baseline gap-x-step-2 gap-y-step-1 text-ui text-muted-foreground">
      {facts.length > 0 && <span className="wrap-anywhere">{facts.join(" · ")}</span>}
      {source && (
        <Link
          href={`/interviews/${source.id}${pieceId ? `#${pieceId}` : ""}`}
          className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {source.title}
        </Link>
      )}
    </span>
  );
}
