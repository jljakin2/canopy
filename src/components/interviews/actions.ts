"use server";

import { createHash } from "node:crypto";

import { redirect } from "next/navigation";

import { storedBody } from "@/lib/code-points";
import { failed, saved } from "@/lib/data/result";
import type { Result } from "@/lib/data/types";
import { createSource, deleteSource } from "@/lib/data/writes";
import { signedIn } from "@/lib/supabase/signed-in";

import type { Draft } from "./drafts";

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

  let accountId: string | null = null;
  const company = draft.company.trim();
  if (company) {
    const accounts = await supabase.from("accounts").select("id, name").order("created_at");
    if (accounts.error) return failed(accounts.error);
    const known = accounts.data.find(({ name }) => sameName(name, company));
    if (known) {
      accountId = known.id;
    } else {
      const added = await supabase.from("accounts").insert({ workspace_id: workspaceId, name: company }).select("id").single();
      if (added.error) return failed(added.error, "That didn't save. Give the customer a shorter name.");
      accountId = added.data.id;
    }
  }

  const id = sourceId(draftId, draft);
  const details = { title: draft.title.trim(), account_id: accountId, happened_on: draft.happenedOn };
  const again = () => supabase.from("sources").update(details).eq("id", id).select("id");

  const earlier = await again();
  if (earlier.error) return failed(earlier.error);
  if (earlier.data.length > 0) return saved(id);
  const result = await createSource({ ...draft, id, accountId });
  if (result.ok) return result;
  // An earlier try may have been on its way still, and have got there first.
  const { data } = await again();
  return data?.length ? saved(id) : result;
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
