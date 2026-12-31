import type { Client } from "@/lib/supabase/server";

import type { PrincipleBasis, ReviewPiece, Spine } from "./types";

// Readings more than one screen needs. All throw when the database does not answer.

/** The stages that still ask something of someone. */
export const waitingStages = ["what", "whose", "belief"] as const;

/** With waitingStages. A request waits in its own list, and an opinion or a compliment is kept and is done. */
export const canWait = "what.is.null,what.eq.happened";

/** How many pieces are waiting to go through the questions. */
export async function countWaiting(supabase: Client): Promise<number> {
  const { count, error } = await supabase
    .from("review_pieces")
    .select("id", { count: "exact", head: true })
    .in("stage", waitingStages)
    .or(canWait);
  if (error) throw error;
  return count ?? 0;
}

/** The queue for Review, the oldest first. */
export async function readWaiting(supabase: Client): Promise<ReviewPiece[]> {
  const { data, error } = await supabase
    .from("review_pieces")
    .select("*")
    .in("stage", waitingStages)
    .or(canWait)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data as ReviewPiece[];
}

/** Every ICP with its people, journeys and steps, in order. */
export async function readSpine(supabase: Client): Promise<Spine> {
  // Read apart and joined here: the API cannot tell which of two references from steps to embed by.
  const [icps, people, journeys, steps] = await Promise.all([
    supabase.from("icps").select("*").order("created_at").order("id"),
    supabase.from("people").select("*").order("created_at").order("id"),
    supabase.from("journeys").select("*").order("position").order("created_at").order("id"),
    supabase.from("steps").select("*").order("position").order("created_at").order("id"),
  ]);
  const error = icps.error ?? people.error ?? journeys.error ?? steps.error;
  if (error) throw error;
  return icps.data!.map((icp) => ({
    ...icp,
    people: people.data!.filter((person) => person.icp_id === icp.id),
    journeys: journeys
      .data!.filter((journey) => journey.icp_id === icp.id)
      .map((journey) => ({ ...journey, steps: steps.data!.filter((step) => step.journey_id === journey.id) })),
  }));
}

/** Principles with what each rests on, the newest first. All of them, or one ICP's. */
export async function readPrinciples(supabase: Client, { icpId }: { icpId?: string } = {}): Promise<PrincipleBasis[]> {
  let query = supabase.from("principle_basis").select("*").order("created_at", { ascending: false }).order("id");
  if (icpId) query = query.eq("icp_id", icpId);
  const { data, error } = await query;
  if (error) throw error;
  return data as PrincipleBasis[];
}
