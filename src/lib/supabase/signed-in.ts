import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "./server";
import { couldNotCheck } from "./unreachable";

/**
 * The signed-in person, their workspace and a client that acts as them. Every
 * page and every server function starts here: a server function can be called
 * by anyone with a POST. Row-level security then decides what they can reach.
 * Throws when Supabase does not answer.
 */
export const signedIn = cache(async () => {
  const supabase = await createClient();
  const { data, error: unchecked } = await supabase.auth.getClaims();
  // Not knowing is not being signed out: sending someone to sign-in would drop what they were saving.
  if (couldNotCheck(unchecked)) throw unchecked;
  if (!data?.claims) redirect("/sign-in");
  // Each person has one workspace until teammates can be invited.
  const { data: workspace, error } = await supabase.from("workspaces").select("id, name").limit(1).single();
  if (error) throw error;
  return {
    supabase,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    userId: data.claims.sub,
    email: data.claims.email ?? "",
  };
});
