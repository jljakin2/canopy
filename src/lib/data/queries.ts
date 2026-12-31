import type { Client } from "@/lib/supabase/server";

import { everyPage } from "./every-page";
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
  const pieces = await everyPage((from, to) =>
    supabase
      .from("review_pieces")
      .select("*")
      .in("stage", waitingStages)
      .or(canWait)
      .order("created_at")
      .order("id")
      .range(from, to),
  );
  return pieces as ReviewPiece[];
}

/** Every ICP with its people, journeys and steps, in order. */
export async function readSpine(supabase: Client): Promise<Spine> {
  // Read apart and joined here: the API cannot tell which of two references from steps to embed by.
  const [icps, people, journeys, steps] = await Promise.all([
    everyPage((from, to) => supabase.from("icps").select("*").order("created_at").order("id").range(from, to)),
    everyPage((from, to) =>
      supabase.from("people").select("*").order("position").order("created_at").order("id").range(from, to),
    ),
    everyPage((from, to) =>
      supabase.from("journeys").select("*").order("position").order("created_at").order("id").range(from, to),
    ),
    everyPage((from, to) =>
      supabase.from("steps").select("*").order("position").order("created_at").order("id").range(from, to),
    ),
  ]);
  return icps.map((icp) => ({
    ...icp,
    people: people.filter((person) => person.icp_id === icp.id),
    journeys: journeys
      .filter((journey) => journey.icp_id === icp.id)
      .map((journey) => ({ ...journey, steps: steps.filter((step) => step.journey_id === journey.id) })),
  }));
}

/** Principles with what each rests on, the newest first. All of them, or one ICP's. */
export async function readPrinciples(supabase: Client, { icpId }: { icpId?: string } = {}): Promise<PrincipleBasis[]> {
  const principles = await everyPage((from, to) => {
    const query = supabase.from("principle_basis").select("*");
    return (icpId ? query.eq("icp_id", icpId) : query)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to);
  });
  return principles as PrincipleBasis[];
}
