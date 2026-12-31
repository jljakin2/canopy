import type { Client } from "@/lib/supabase/server";
import type { Bearing, Belief, Decision, PrincipleBasis, PrincipleChange, ReviewPiece } from "@/lib/data/types";

/** A piece someone has set against a principle, and what they answered. */
export type Held = Pick<Belief, "id" | "before_text" | "now_text" | "answered_at" | "author_id" | "effect" | "principle_id"> & {
  piece: ReviewPiece;
  /** "earlier" when what it contradicted has been put right since. */
  bearing: Bearing;
  /** What the principle said when this contradicted it. */
  contradicted_wording: string | null;
};

type MissedDecision = Pick<Decision, "id" | "title" | "what_happened">;

/** One time the thinking about a principle moved. */
export type Turn = {
  id: string;
  on: string;
  authorId: string | null;
  before: { wording?: string; belief?: string };
  now: { wording?: string; belief?: string };
  /** What moved it. `gone` is a cause that has since been deleted. */
  moved: { by: "evidence"; held: Held } | { by: "decision"; decision: MissedDecision } | { by: "gone"; what: string } | null;
  why?: string;
  first?: boolean;
};

const heldColumns = "id, before_text, now_text, answered_at, author_id, effect, bearing, contradicted_wording, principle_id, piece:review_pieces!inner(*)";

/** Everything that ever bore on one principle, the latest first. */
async function readHeld(supabase: Client, principleId: string): Promise<Held[]> {
  const { data, error } = await supabase
    .from("principle_evidence")
    .select(heldColumns)
    .eq("principle_id", principleId)
    .order("answered_at", { ascending: false });
  if (error) throw error;
  return data as unknown as Held[];
}

/** Everything that contradicts any principle, by principle. */
export async function readContradictions(supabase: Client): Promise<Record<string, Held[]>> {
  const { data, error } = await supabase
    .from("principle_evidence")
    .select(heldColumns)
    .eq("bearing", "contradicts")
    .order("answered_at", { ascending: false });
  if (error) throw error;
  return Object.groupBy(data as unknown as Held[], (held) => held.principle_id!) as Record<string, Held[]>;
}

/** When each principle was last reworded, by principle. */
export async function readLastChanges(supabase: Client): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from("principles")
    .select("id, principle_changes(created_at)")
    .order("created_at", { referencedTable: "principle_changes", ascending: false })
    .limit(1, { referencedTable: "principle_changes" });
  if (error) throw error;
  return new Map(data.flatMap(({ id, principle_changes: [last] }) => (last ? [[id, last.created_at]] : [])));
}

/** One principle with everything under it, or null when there is no such principle. */
export async function readPrinciple(supabase: Client, id: string) {
  const [principle, held, changes, relied] = await Promise.all([
    supabase.from("principle_basis").select("*").eq("id", id).maybeSingle(),
    readHeld(supabase, id),
    supabase
      .from("principle_changes")
      .select("*, decision:decisions(id, title, what_happened)")
      .eq("principle_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("decision_principles")
      .select("was_wrong, was_missing, decision:decisions!inner(*)")
      .eq("principle_id", id)
      .order("created_at", { ascending: false }),
  ]);
  const error = principle.error ?? changes.error ?? relied.error;
  if (error) throw error;
  if (!principle.data) return null;
  const decisions = relied.data!.map((row) => ({ ...row, decision: row.decision as Decision }));
  const row = principle.data as PrincipleBasis;
  return {
    principle: row,
    held,
    decisions,
    turns: turnsOf(row, held, changes.data as Change[], decisions.find(({ was_missing }) => was_missing)?.decision),
  };
}

type Change = PrincipleChange & { decision: MissedDecision | null };

/** Every rewording and every piece that bore on the principle, the latest first, down to how it was first written. */
function turnsOf(
  principle: Pick<PrincipleBasis, "id" | "statement" | "created_at" | "started_by_piece">,
  held: Held[],
  changes: Change[],
  missedBy: MissedDecision | undefined,
): Turn[] {
  const started = held.find(({ effect }) => effect === "new");
  const reworded = new Set(changes.map(({ belief_id }) => belief_id));

  const turns: Turn[] = changes.map((change) => {
    const cause = held.find(({ id }) => id === change.belief_id);
    return {
      id: change.id,
      on: change.created_at,
      authorId: change.author_id,
      before: { wording: change.statement_before, belief: cause?.before_text },
      now: { wording: change.statement_after, belief: cause?.now_text ?? undefined },
      moved: movedBy(change, cause),
      why: change.why,
    };
  });
  for (const one of held) {
    if (one === started || reworded.has(one.id)) continue;
    turns.push({
      id: one.id,
      on: one.answered_at!,
      authorId: one.author_id,
      before: { belief: one.before_text },
      now: { belief: one.now_text! },
      moved: { by: "evidence", held: one },
    });
  }
  turns.sort((a, b) => b.on.localeCompare(a.on));

  turns.push({
    id: principle.id,
    on: principle.created_at,
    authorId: started?.author_id ?? null,
    before: { belief: started?.before_text },
    now: { wording: changes.at(-1)?.statement_before ?? principle.statement, belief: started?.now_text ?? undefined },
    moved: startedBy(principle, started, missedBy),
    first: true,
  });
  return turns;
}

const deletedPiece: Turn["moved"] = { by: "gone", what: "Something from an interview or note that has since been deleted" };

function startedBy(
  { started_by_piece }: Pick<PrincipleBasis, "started_by_piece">,
  started: Held | undefined,
  missedBy: MissedDecision | undefined,
): Turn["moved"] {
  if (started) return { by: "evidence", held: started };
  if (started_by_piece) return deletedPiece;
  return missedBy ? { by: "decision", decision: missedBy } : null;
}

function movedBy(change: Change, cause: Held | undefined): Turn["moved"] {
  if (cause) return { by: "evidence", held: cause };
  if (change.decision) return { by: "decision", decision: change.decision };
  if (change.cause === "belief") return deletedPiece;
  if (change.cause === "decision") return { by: "gone", what: "A decision that has since been deleted" };
  return null;
}
