"use server";

import { redirect } from "next/navigation";

import { failed, saved } from "@/lib/data/result";
import type { Result } from "@/lib/data/types";
import { signedIn } from "@/lib/supabase/signed-in";

// Writing down an ICP, its people and its journeys. Each write touches one table,
// except ordering steps, which is in src/lib/data/writes.ts.

const tooLong = "That didn't save. A name can be up to 200 characters, and a description up to 10,000.";
const gone: Result<never> = { ok: false, error: "This is no longer here. It may have been deleted." };
const unnamed: Result<never> = { ok: false, error: "Write a name first." };

/** A name is one line, however it was pasted. */
const oneLine = (name: string) => name.trim().replace(/\s+/g, " ");

/** Returns the new ICP's id. */
export async function createIcp(input: { name: string; description: string }): Promise<Result<string>> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(input.name);
  if (!name) return unnamed;
  const { data, error } = await supabase
    .from("icps")
    .insert({ workspace_id: workspaceId, name, description: input.description.trim() })
    .select("id")
    .single();
  return error ? failed(error, tooLong) : saved(data.id);
}

export async function addPerson(icpId: string, typed: string): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const { error } = await supabase.from("people").insert({ workspace_id: workspaceId, icp_id: icpId, name });
  return error ? failed(error, tooLong) : saved(undefined);
}

export async function addJourney(icpId: string, typed: string): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const last = await supabase
    .from("journeys")
    .select("position")
    .eq("icp_id", icpId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last.error) return failed(last.error);
  const { error } = await supabase
    .from("journeys")
    .insert({ workspace_id: workspaceId, icp_id: icpId, name, position: (last.data?.position ?? 0) + 1 });
  return error ? failed(error, tooLong) : saved(undefined);
}

export async function addStep(icpId: string, journeyId: string, typed: string): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const name = oneLine(typed);
  if (!name) return unnamed;
  const last = await supabase
    .from("steps")
    .select("position")
    .eq("journey_id", journeyId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last.error) return failed(last.error);
  const { error } = await supabase.from("steps").insert({
    workspace_id: workspaceId,
    icp_id: icpId,
    journey_id: journeyId,
    name,
    position: (last.data?.position ?? 0) + 1,
  });
  return error ? failed(error, tooLong) : saved(undefined);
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

/** Puts an ICP's journeys in this order. */
export async function orderJourneys(icpId: string, journeyIds: string[]): Promise<Result> {
  const { supabase } = await signedIn();
  const writes = await Promise.all(
    journeyIds.map((id, index) =>
      supabase.from("journeys").update({ position: index + 1 }).eq("id", id).eq("icp_id", icpId),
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
