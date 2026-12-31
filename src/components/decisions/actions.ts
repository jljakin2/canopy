"use server";

import { failed, saved } from "@/lib/data/result";
import type { Outcome, Result } from "@/lib/data/types";
import { signedIn } from "@/lib/supabase/signed-in";

/** How a decision turned out. */
export async function setOutcome(id: string, outcome: Outcome): Promise<Result> {
  const { supabase } = await signedIn();
  const { data, error } = await supabase.from("decisions").update({ outcome }).eq("id", id).select("id");
  if (error) return failed(error);
  return data.length > 0 ? saved(undefined) : gone;
}

/** `seen` is what was kept when the person wrote theirs: newer words are never written over unread. */
export async function writeWhatHappened(id: string, seen: string, words: string): Promise<Result> {
  const { supabase } = await signedIn();
  const now = await supabase.from("decisions").select("what_happened").eq("id", id).maybeSingle();
  if (now.error) return failed(now.error);
  if (!now.data) return gone;
  if (now.data.what_happened !== seen) {
    return { ok: false, error: "This was changed since you opened it. Your words are kept here: reload to see both." };
  }
  const { data, error } = await supabase.from("decisions").update({ what_happened: words.trim() }).eq("id", id).select("id");
  if (error) return failed(error);
  return data.length > 0 ? saved(undefined) : gone;
}

/** Marks a principle the decision relied on as wrong, or not. */
export async function markWrong(decisionId: string, principleId: string, wrong: boolean): Promise<Result> {
  const { supabase } = await signedIn();
  const { data, error } = await supabase
    .from("decision_principles")
    .update({ was_wrong: wrong })
    .eq("decision_id", decisionId)
    .eq("principle_id", principleId)
    .select("principle_id");
  if (error) return failed(error);
  return data.length > 0 ? saved(undefined) : gone;
}

export async function deleteDecision(id: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from("decisions").delete().eq("id", id);
  return error ? failed(error) : saved(undefined);
}

const gone: Result<never> = { ok: false, error: "This is no longer here. It may have been deleted." };
