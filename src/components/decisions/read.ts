import { placeNames } from "@/components/principles/place";
import { readContradictions } from "@/components/principles/read";
import { readPrinciples, readSpine } from "@/lib/data/queries";
import type { Decision, PrincipleBasis, Spine } from "@/lib/data/types";
import type { Client } from "@/lib/supabase/server";

import type { Choice } from "./new-decision";
import type { Under } from "./principles-under";

/** One decision with its principles as they stand now, or null when there is no such decision. */
export async function readDecision(supabase: Client, spine: Spine, id: string) {
  const [decision, links] = await Promise.all([
    supabase.from("decisions").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("decision_principles")
      .select("was_wrong, was_missing, created_at, principle:principle_basis!inner(*)")
      .eq("decision_id", id)
      .order("created_at")
      .order("principle_id"),
  ]);
  const error = decision.error ?? links.error;
  if (error) throw error;
  if (!decision.data) return null;

  // What each principle said when the decision was made is what its first change since then replaced.
  const changes = await supabase
    .from("principle_changes")
    .select("id, principle_id, statement_before, statement_after, decision_id")
    .in("principle_id", links.data!.map(({ principle }) => (principle as PrincipleBasis).id))
    .gt("created_at", decision.data.created_at)
    .order("created_at");
  if (changes.error) throw changes.error;

  // One written after a miss said nothing then.
  const under = links.data!.map((link): Under & { wasMissing: boolean } => {
    const principle = link.principle as PrincipleBasis;
    const since = changes.data.filter(({ principle_id }) => principle_id === principle.id);
    const corrections = since.filter(({ decision_id }) => decision_id === id);
    return {
      principle,
      place: placeNames(spine, principle),
      wasWrong: link.was_wrong,
      wasMissing: link.was_missing,
      saidThen: !link.was_missing && since[0] && since[0].statement_before !== principle.statement ? since[0].statement_before : null,
      corrections: corrections.map((change) => ({ id: change.id, before: change.statement_before, after: change.statement_after })),
    };
  });
  return {
    decision: decision.data as Decision,
    relied: under.filter(({ wasMissing }) => !wasMissing),
    missing: under.filter(({ wasMissing }) => wasMissing),
  };
}

/** Every principle a decision could rely on, with what each rests on and what contradicts it. */
export async function readChoices(supabase: Client): Promise<Choice[]> {
  const [principles, spine, contradictions] = await Promise.all([
    readPrinciples(supabase),
    readSpine(supabase),
    readContradictions(supabase),
  ]);
  return principles.map((principle) => ({
    principle,
    place: placeNames(spine, principle),
    contradictedBy: contradictions[principle.id] ?? [],
  }));
}
