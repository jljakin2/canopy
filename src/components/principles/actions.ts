"use server";

import { failed, saved } from "@/lib/data/result";
import type { Result } from "@/lib/data/types";
import { signedIn } from "@/lib/supabase/signed-in";

/** Deletes a principle, with its history, that no evidence and no decision points at. The database refuses any other. */
export async function deletePrinciple(id: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from("principles").delete().eq("id", id);
  return error ? failed(error, "Evidence or a decision now points at this principle, so it stays.") : saved(undefined);
}
