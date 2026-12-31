"use server";

import { createHash } from "node:crypto";

import { redirect } from "next/navigation";

import { storedBody } from "@/lib/code-points";
import { changedElsewhere, failed, saved } from "@/lib/data/result";
import type { Result } from "@/lib/data/types";
import { createSource, deleteSource } from "@/lib/data/writes";
import type { Client } from "@/lib/supabase/server";
import { signedIn } from "@/lib/supabase/signed-in";

import type { Details, Draft } from "./drafts";
import { readCompanies } from "./read";

/**
 * Saves a draft as raw input. The source's id is made from the draft and its
 * words, so trying again after an answer that never arrived does not save it
 * twice, and words changed in between are saved beside the first, never lost.
 * `userId` is whose draft it is: someone else may have signed in since.
 */
export async function saveDraft(userId: string, draftId: string, draft: Draft): Promise<Result<string>> {
  const { supabase, workspaceId, userId: current } = await signedIn();
  if (userId !== current) {
    return { ok: false, error: "That didn't save: someone else has signed in on this browser. Sign in again as yourself." };
  }

  const account = await accountFor(supabase, workspaceId, draft.company);
  if (!account.ok) return account;
  const accountId = account.value;

  const id = sourceId(draftId, draft);
  const details = { title: draft.title.trim(), account_id: accountId, happened_on: draft.happenedOn };
  const again = () => supabase.from("sources").update(details).eq("id", id).select("id");

  const earlier = await again();
  if (earlier.error) return failed(earlier.error);
  if (earlier.data.length > 0) return saved(id);
  const result = await createSource({ ...draft, id, accountId });
  // An earlier try may have been on its way still, and have got there first with other details.
  const { data } = await again();
  return data?.length ? saved(id) : result;
}

/**
 * Corrects what was written about a source. `changed` holds only what the person
 * changed, and `seen` what it said on their screen: newer details are never
 * written over unread. Safe to send again.
 */
export async function correctDetails(id: string, seen: Details, changed: Partial<Details>): Promise<Result> {
  const { supabase, workspaceId } = await signedIn();
  const { title, company, happenedOn } = changed;
  if (title !== undefined && !title.trim()) return { ok: false, error: "Give it a title." };
  const found = await supabase.from("sources").select("title, happened_on, account_id, accounts(name)").eq("id", id).maybeSingle();
  if (found.error) return failed(found.error);
  if (!found.data) return deleted;
  const now = found.data;
  const customer = now.accounts?.name ?? "";
  // What was sent may be there already, from a try whose answer was lost.
  const newer =
    (title !== undefined && ![seen.title, title.trim()].includes(now.title)) ||
    (happenedOn !== undefined && ![seen.happenedOn, happenedOn].includes(now.happened_on)) ||
    (company !== undefined && customer !== seen.company && !sameName(customer, company));
  if (newer) return changedElsewhere();
  const account = company === undefined ? null : await accountFor(supabase, workspaceId, company);
  if (account && !account.ok) return account;
  // Only if nobody has changed it since it was read above.
  const { data, error } = await supabase
    .from("sources")
    .update({ title: title?.trim(), happened_on: happenedOn, account_id: account?.value })
    .match({ id, title: now.title, happened_on: now.happened_on })
    .filter("account_id", now.account_id ? "eq" : "is", now.account_id)
    .select("id");
  if (error) return failed(error);
  return data.length > 0 ? saved(undefined) : changedElsewhere();
}

const deleted: Result<never> = { ok: false, error: "That didn't save: this has been deleted." };

/** The customer company with this name, added when it is new. Null when there is no name. */
async function accountFor(supabase: Client, workspaceId: string, name: string): Promise<Result<string | null>> {
  const company = name.trim();
  if (!company) return { ok: true, value: null };
  const known = (await readCompanies(supabase)).find((account) => sameName(account.name, company));
  if (known) return { ok: true, value: known.id };
  const { data, error } = await supabase.from("accounts").insert({ workspace_id: workspaceId, name: company }).select("id").single();
  return error ? failed(error, "That didn't save. Give the customer a shorter name.") : { ok: true, value: data.id };
}

function sourceId(draftId: string, { kind, body }: Draft) {
  const hash = createHash("sha256").update(JSON.stringify([draftId, kind, storedBody(body)])).digest("hex");
  return hash.slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Lets go of a kept quote. The transcript still has the words. */
export async function removeQuote(pieceId: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from("pieces").delete().eq("id", pieceId);
  return error ? failed(error) : saved(undefined);
}

/** Deletes a source and opens the list in its place. */
export async function deleteInterview(sourceId: string): Promise<Result> {
  const result = await deleteSource(sourceId);
  if (result.ok) redirect("/interviews");
  return result;
}
