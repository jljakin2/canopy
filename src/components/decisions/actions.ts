"use server";

import { failed, saved } from "@/lib/data/result";
import type { Outcome, Result } from "@/lib/data/types";
import { signedIn } from "@/lib/supabase/signed-in";

import type { Written } from "./new-decision";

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

const sameDecision = (a: Written, b: Written) =>
  a.title === b.title &&
  a.kind === b.kind &&
  a.note === b.note &&
  a.principleIds.toSorted().join() === b.principleIds.toSorted().join();

/**
 * Changes a decision while it is open. Once the outcome is known, what it
 * relied on stays as it was. `seen` is how it stood on the person's screen.
 * These are separate writes: if one fails partway, the next try asks for a
 * reload first, and the words stay in the browser.
 */
export async function editDecision(id: string, seen: Written, typed: Written): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const next = { ...typed, title: typed.title.trim(), note: typed.note.trim() };
  if (!next.title) return { ok: false, error: "Say what you decided." };
  const found = await supabase
    .from("decisions")
    .select("title, kind, note, outcome, decision_principles(principle_id, was_missing)")
    .eq("id", id)
    .maybeSingle();
  if (found.error) return failed(found.error);
  if (!found.data) return gone;
  const { decision_principles, outcome, ...row } = found.data;
  const now = { ...row, principleIds: decision_principles.filter(({ was_missing }) => !was_missing).map(({ principle_id }) => principle_id) } as Written;
  if (sameDecision(now, next)) return saved(undefined);
  if (outcome !== "open") return { ok: false, error: "This is no longer open, so what it said and relied on stays as it was." };
  if (!sameDecision(now, seen)) {
    return { ok: false, error: "This was changed since you opened it. Your words are kept here: reload, then save again." };
  }

  const removed = now.principleIds.filter((one) => !next.principleIds.includes(one));
  const extra = next.principleIds.filter((one) => !now.principleIds.includes(one));
  if (extra.length > 0) {
    const { error } = await supabase
      .from("decision_principles")
      .insert(extra.map((principle_id) => ({ workspace_id: workspaceId, decision_id: id, principle_id })));
    if (error) return failed(error);
  }
  if (removed.length > 0) {
    const { error } = await supabase.from("decision_principles").delete().eq("decision_id", id).in("principle_id", removed);
    if (error) return failed(error);
  }
  const { error } = await supabase
    .from("decisions")
    .update({ title: next.title, kind: next.kind, note: next.note })
    .eq("id", id);
  return error ? failed(error) : saved(undefined);
}

export async function deleteDecision(id: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from("decisions").delete().eq("id", id);
  return error ? failed(error) : saved(undefined);
}

const gone: Result<never> = { ok: false, error: "This is no longer here. It may have been deleted." };
