"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { alreadySaved, failed, saved } from "@/lib/data/result";
import type { Result } from "@/lib/data/types";
import { signedIn } from "@/lib/supabase/signed-in";

// Writing down an ICP, its people and its journeys. Each write touches one table,
// except ordering steps, which is in src/lib/data/writes.ts.

const tooLong = "That didn't save. A name can be up to 200 characters, and a description up to 10,000.";
const gone: Result<never> = { ok: false, error: "This is no longer here. It may have been deleted." };
const unnamed: Result<never> = { ok: false, error: "Write a name first." };

/** A name is one line, however it was pasted. */
const oneLine = (name: string) => name.trim().replace(/\s+/g, " ");

// `id` is made in the browser and sent again when an answer was lost, so a name
// that was in fact saved is not saved twice.

/** Returns the new ICP's id. */
export async function createIcp(input: { id?: string; name: string; description: string }): Promise<Result<string>> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(input.name);
  if (!name) return unnamed;
  const description = input.description.trim();
  const { data, error } = await supabase
    .from("icps")
    .insert({ id: input.id, workspace_id: workspaceId, name, description })
    .select("id")
    .single();
  if (error?.code === "23505" && input.id) {
    const { data: earlier } = await supabase.from("icps").select("name, description").eq("id", input.id).maybeSingle();
    return earlier?.name === name && earlier.description === description ? saved(input.id) : alreadySaved;
  }
  return error ? failed(error, tooLong) : saved(data.id);
}

/** An added name is never edited before it is sent again, so an id already there is the same name. */
const added = (error: PostgrestError | null): Result =>
  error && error.code !== "23505" ? failed(error, tooLong) : saved(undefined);

/** One after the last in a list. */
async function nextPosition(table: "people" | "journeys" | "steps", within: { icp_id: string } | { journey_id: string }) {
  const { supabase } = await signedIn();
  const { data, error } = await supabase
    .from(table)
    .select("position")
    .match(within)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { position: (data?.position ?? 0) + 1, error };
}

export async function addPerson(id: string, icpId: string, typed: string): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const next = await nextPosition("people", { icp_id: icpId });
  if (next.error) return failed(next.error);
  const { error } = await supabase
    .from("people")
    .insert({ id, workspace_id: workspaceId, icp_id: icpId, name, position: next.position });
  return added(error);
}

export async function addJourney(id: string, icpId: string, typed: string): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const next = await nextPosition("journeys", { icp_id: icpId });
  if (next.error) return failed(next.error);
  const { error } = await supabase
    .from("journeys")
    .insert({ id, workspace_id: workspaceId, icp_id: icpId, name, position: next.position });
  return added(error);
}

export async function addStep(id: string, icpId: string, journeyId: string, typed: string): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const next = await nextPosition("steps", { journey_id: journeyId });
  if (next.error) return failed(next.error);
  const { error } = await supabase
    .from("steps")
    .insert({ id, workspace_id: workspaceId, icp_id: icpId, journey_id: journeyId, name, position: next.position });
  return added(error);
}

export async function rename(
  table: "icps" | "people" | "journeys" | "steps",
  id: string,
  typed: string,
): Promise<Result> {
  const { supabase } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const { data, error } = await supabase.from(table).update({ name }).eq("id", id).select("id").maybeSingle();
  if (error) return failed(error, tooLong);
  return data ? saved(undefined) : gone;
}

export async function describe(table: "icps" | "people", id: string, typed: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { data, error } = await supabase
    .from(table)
    .update({ description: typed.trim() })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return failed(error, tooLong);
  return data ? saved(undefined) : gone;
}

/** Puts an ICP's people or journeys in this order. */
export async function order(table: "people" | "journeys", icpId: string, ids: string[]): Promise<Result> {
  const { supabase } = await signedIn();
  const writes = await Promise.all(
    ids.map((id, index) =>
      supabase.from(table).update({ position: index + 1 }).eq("id", id).eq("icp_id", icpId),
    ),
  );
  const error = writes.find((write) => write.error)?.error;
  return error ? failed(error) : saved(undefined);
}

/** Principles and kept pieces that sat here stay, without this place. */
export async function remove(table: "people" | "journeys" | "steps", id: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from(table).delete().eq("id", id);
  return error ? failed(error) : saved(undefined);
}

/** Deletes an ICP no principle is about, and goes back to the list. */
export async function deleteIcp(icpId: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from("icps").delete().eq("id", icpId);
  if (error) return failed(error, "This wasn't deleted: there are principles about it.");
  saved(undefined);
  redirect("/customers");
}
