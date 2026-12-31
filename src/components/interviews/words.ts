import type { PieceKind, SourceKind, Stage, What } from "@/lib/data/types";

export const kindNames: Record<SourceKind, string> = {
  transcript: "Transcript",
  observation: "Observation",
  usage: "Usage fact",
};

/** Where a piece has got to, by the list of Review it is in (listOf in src/lib/review/queries.ts). */
export function whereInReview(what: What | null, stage: Stage): string {
  if (what === "opinion" || what === "compliment" || stage === "done") return "Reviewed";
  if (what === "request") return "Open request";
  return stage === "ask" ? "To ask next time" : "Waiting for review";
}

/** A piece kept from a source, with what the reading page needs to say about it. */
export type KeptPiece = {
  id: string;
  kind: PieceKind;
  text: string;
  speaker: string | null;
  /** In code points, as stored. */
  startAt: number;
  endAt: number;
  /** From whereInReview. */
  where: string;
  shownBy: string | null;
  /** Someone has written what they believed before it. */
  answered: boolean;
  /** The principles it supports or contradicts. */
  principleIds: string[];
};

export const reviewHref = (pieceId: string) => `/review?piece=${pieceId}`;

export const count = (number: number, one: string, many: string) => `${number} ${number === 1 ? one : many}`;

/** What is lost with these pieces, beyond the words themselves. Empty when nobody has worked on them. */
export function lostWith(pieces: Pick<KeptPiece, "answered" | "principleIds">[]): string {
  const answered = pieces.filter((piece) => piece.answered).length;
  const principles = new Set(pieces.flatMap((piece) => piece.principleIds)).size;
  return [
    answered > 0 && "What was written about it in Review goes too.",
    principles > 0 &&
      `${count(principles, "principle stays but loses", "principles stay but lose")} this evidence.`,
  ]
    .filter(Boolean)
    .join(" ");
}
