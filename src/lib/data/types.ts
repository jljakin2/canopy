import type { Database } from "@/lib/supabase/database.types";

// Rows as the screens use them. The generated types know the columns; these add
// the values the database allows and which columns of a view are never null.

type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
type View<T extends keyof Database["public"]["Views"]> = Database["public"]["Views"][T]["Row"];
type With<Base, Known> = Omit<Base, keyof Known> & Known;
type Filled<Base, Keys extends keyof Base> = Omit<Base, Keys> & { [K in Keys]: NonNullable<Base[K]> };

export type SourceKind = "transcript" | "observation" | "usage";
export type PieceKind = "quote" | "observation" | "usage";
/** The first question's answers. */
export type What = "happened" | "request" | "opinion" | "compliment";
export type Effect = "supports" | "contradicts" | "new";
/** What an answer does to its principle as it reads now. The database decides (view principle_evidence). */
export type Bearing = "holds" | "contradicts" | "earlier";
export type DecisionKind = "product" | "marketing";
export type Outcome = "open" | "held" | "missed";
/** The question a piece waits on. "behind" is an unexplained request; "ask" is parked for the next conversation. */
export type Stage = "what" | "whose" | "behind" | "belief" | "ask" | "done";

export type Icp = Row<"icps">;
export type Person = Row<"people">;
export type Journey = Row<"journeys">;
export type Step = Row<"steps">;
export type Account = Row<"accounts">;
export type Source = With<Row<"sources">, { kind: SourceKind }>;
export type Piece = With<Row<"pieces">, { kind: PieceKind; what: What | null }>;
export type Belief = With<Row<"beliefs">, { effect: Effect | null }>;
export type Principle = Row<"principles">;
export type PrincipleChange = With<Row<"principle_changes">, { cause: "belief" | "decision" | "reworded" }>;
export type Decision = With<Row<"decisions">, { kind: DecisionKind; outcome: Outcome }>;
export type DecisionPrinciple = Row<"decision_principles">;

/** A piece with where it came from and the question it waits on. */
export type ReviewPiece = With<
  Filled<View<"review_pieces">, "id" | "workspace_id" | "source_id" | "text" | "created_at" | "source_title" | "happened_on">,
  { kind: PieceKind; what: What | null; source_kind: SourceKind; stage: Stage }
>;

/** A principle with what it rests on. A bet when `isBet` says so. */
export type PrincipleBasis = Filled<
  View<"principle_basis">,
  | "id"
  | "workspace_id"
  | "statement"
  | "icp_id"
  | "created_at"
  | "quotes"
  | "usage_facts"
  | "observations"
  | "accounts"
  | "contradictions"
>;

/** Every ICP with its people and its journeys, each with its steps in order. */
export type Spine = (Icp & { people: Person[]; journeys: (Journey & { steps: Step[] })[] })[];

export type Result<T = undefined> =
  | { ok: true; value: T }
  | {
      ok: false;
      error: string;
      /** The same id was saved before, with something different in it. */
      earlier?: true;
    };
