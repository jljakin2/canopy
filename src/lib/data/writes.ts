"use server";

import { storedBody } from "@/lib/code-points";
import { signedIn } from "@/lib/supabase/signed-in";

import type { PrincipleDraft } from "./principles";
import { alreadySaved, changedElsewhere, failed, saved } from "./result";
import type { DecisionKind, Result, SourceKind } from "./types";

// The writes that touch several tables or carry a customer's words. Each is one
// transaction in the database (supabase/migrations). Writes to a single table
// belong beside the screen that makes them.
//
// `id` is a new id made in the browser (crypto.randomUUID) for the thing being
// written, and kept until the write is known to have worked. Sending the same
// write again with it returns the first one, in place of a second copy.

/** Text a form sends, or undefined, which the database reads as not given. */
const given = (text: string | null | undefined) => text?.trim() || undefined;

function place(draft: PrincipleDraft) {
  return {
    p_icp: draft.icpId ?? undefined,
    p_person: draft.personId ?? undefined,
    p_step: draft.stepId ?? undefined,
    p_hurts_person: draft.hurtsPersonId ?? undefined,
    p_hurts_step: draft.hurtsStepId ?? undefined,
  };
}

const needsPrinciple: Result<never> = { ok: false, error: "Write the principle and say which ICP it is about." };
const principleTooLong =
  "That didn't save. A principle can be up to 1,000 characters, and what you write about it up to 10,000.";

/** Raw input. An observation or a usage fact also becomes one piece, ready for Review. Returns the source's id. */
export async function createSource(input: {
  /** A new id made by the browser, so that a save sent again is not doubled. */
  id?: string;
  kind: SourceKind;
  title: string;
  accountId: string | null;
  /** YYYY-MM-DD. */
  happenedOn: string;
  body: string;
}): Promise<Result<string>> {
  const { supabase, workspaceId } = await signedIn();
  const body = storedBody(input.body);
  if (!input.title.trim() || !body.trim()) return { ok: false, error: "Give it a title and some words." };
  const { data, error } = await supabase
    .from("sources")
    .insert({
      id: input.id,
      workspace_id: workspaceId,
      kind: input.kind,
      title: input.title.trim(),
      account_id: input.accountId,
      happened_on: input.happenedOn,
      body,
    })
    .select("id")
    .single();
  if (error?.code === "23505" && input.id) {
    const { data: earlier } = await supabase.from("sources").select("kind, title, body").eq("id", input.id).maybeSingle();
    const same = earlier?.kind === input.kind && earlier.title === input.title.trim() && earlier.body === body;
    return same ? saved(input.id) : alreadySaved;
  }
  if (error) {
    const long = error.message.includes("title") ? "Give it a title of 300 characters or fewer." : "It can hold up to 500,000 characters.";
    return failed(error, `That didn't save. ${long}`);
  }
  return saved(data.id);
}

/** Deletes a source with its pieces and what was believed about them. How a principle changed is kept. */
export async function deleteSource(sourceId: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.from("sources").delete().eq("id", sourceId);
  return error ? failed(error) : saved(undefined);
}

/** Keeps words from a transcript. Take startAt, endAt and text from quoteRange (src/lib/code-points.ts). Returns the piece's id. */
export async function keepQuote(input: {
  id?: string;
  sourceId: string;
  startAt: number;
  endAt: number;
  text: string;
  speaker: string | null;
}): Promise<Result<string>> {
  const { supabase, workspaceId } = await signedIn();
  const { data, error } = await supabase
    .from("pieces")
    .insert({
      id: input.id,
      workspace_id: workspaceId,
      source_id: input.sourceId,
      kind: "quote",
      start_at: input.startAt,
      end_at: input.endAt,
      text: input.text,
      speaker: input.speaker?.trim() || null,
    })
    .select("id")
    .single();
  if (error?.code === "23505") {
    const { data: earlier } = input.id
      ? await supabase
          .from("pieces")
          // Who said it may have been put right between the two tries.
          .update({ speaker: input.speaker?.trim() || null })
          .match({ id: input.id, source_id: input.sourceId, start_at: input.startAt, end_at: input.endAt })
          .select("id")
          .maybeSingle()
      : { data: null };
    return earlier ? saved(earlier.id) : { ok: false, error: "You have already kept these words." };
  }
  if (error?.code === "23503") return { ok: false, error: "Those words weren't kept: this interview has been deleted." };
  if (error) return failed(error, "Those words weren't kept: they don't match the transcript. Select them again.");
  return saved(data.id);
}

/** The first half of the third question. It cannot be changed afterwards. Safe to send again. Returns the belief's id. */
export async function writeBefore(pieceId: string, before: string): Promise<Result<string>> {
  const { supabase, workspaceId, userId } = await signedIn();
  if (!before.trim()) return { ok: false, error: "Write what you believed before this." };
  const { data, error } = await supabase
    .from("beliefs")
    .insert({ workspace_id: workspaceId, piece_id: pieceId, before_text: before.trim() })
    .select("id")
    .single();
  if (error?.code === "23505") {
    const { data: earlier } = await supabase
      .from("beliefs")
      .select("id, before_text")
      .eq("piece_id", pieceId)
      .eq("author_id", userId)
      .maybeSingle();
    if (earlier?.before_text === before.trim()) return saved(earlier.id);
    return { ok: false, error: "You have already written what you believed before this." };
  }
  return error ? failed(error) : saved(data.id);
}

/** What the piece does to a principle. `reword` changes the principle's wording in the same step. */
export type Answer =
  | { effect: null }
  | {
      effect: "supports" | "contradicts";
      principleId: string;
      /** `seen` is the wording the person was looking at. */
      reword?: { seen: string; statement: string; why: string };
    }
  | { effect: "new"; principle: PrincipleDraft };

/** The second half of the third question, answered once. Safe to send again. Returns the principle's id, or null when there is none. */
export async function answerBelief(beliefId: string, now: string, answer: Answer): Promise<Result<string | null>> {
  const { supabase } = await signedIn();
  if (!now.trim()) return { ok: false, error: "Write what you believe now." };
  if (answer.effect === "new" && !(given(answer.principle.statement) && answer.principle.icpId)) return needsPrinciple;
  const reword = answer.effect === "supports" || answer.effect === "contradicts" ? answer.reword : undefined;
  if (reword && !(given(reword.statement) && given(reword.why))) {
    return { ok: false, error: "Write the new wording and why it changed." };
  }
  const { data, error } = await supabase.rpc("answer_belief", {
    p_belief: beliefId,
    p_now: now.trim(),
    p_effect: answer.effect ?? undefined,
    ...(answer.effect === "new" && { p_statement: given(answer.principle.statement), ...place(answer.principle) }),
    ...((answer.effect === "supports" || answer.effect === "contradicts") && { p_principle: answer.principleId }),
    ...(reword && { p_seen: reword.seen, p_statement: given(reword.statement), p_why: given(reword.why) }),
  });
  if (error) {
    return failed(
      error,
      error.message.startsWith("Only something that happened")
        ? "That didn't save. Only something that happened can support a principle or start one."
        : principleTooLong,
    );
  }
  return saved(data);
}

/** Rewords a principle and records why, and what caused it. Returns the change's id. */
export async function changePrinciple(input: {
  principleId: string;
  /** The wording the person was looking at. */
  seen: string;
  statement: string;
  why: string;
  /** One of these at most. The decision must have relied on the principle. */
  beliefId?: string;
  decisionId?: string;
}): Promise<Result<string>> {
  const { supabase } = await signedIn();
  if (!input.statement.trim() || !input.why.trim()) return { ok: false, error: "Write the new wording and why it changed." };
  const { data, error } = await supabase.rpc("change_principle", {
    p_principle: input.principleId,
    p_seen: input.seen,
    p_statement: input.statement.trim(),
    p_why: input.why.trim(),
    p_belief: input.beliefId,
    p_decision: input.decisionId,
  });
  if (error) {
    return failed(
      error,
      error.message === "The wording is the same" ? "That didn't save. Change the wording first." : principleTooLong,
    );
  }
  return saved(data);
}

/** Writes a principle as a bet. Returns its id. */
export async function createPrinciple(draft: PrincipleDraft, id?: string): Promise<Result<string>> {
  const { supabase, workspaceId } = await signedIn();
  if (!draft.statement.trim() || !draft.icpId) return needsPrinciple;
  const row = {
    statement: draft.statement.trim(),
    icp_id: draft.icpId,
    person_id: draft.personId,
    step_id: draft.stepId,
    hurts_person_id: draft.hurtsPersonId,
    hurts_step_id: draft.hurtsStepId,
  };
  const { data, error } = await supabase
    .from("principles")
    .insert({ id, workspace_id: workspaceId, ...row })
    .select("id")
    .single();
  if (error?.code === "23505" && id) {
    const { data: earlier } = await supabase
      .from("principles")
      .select("statement, icp_id, person_id, step_id, hurts_person_id, hurts_step_id")
      .eq("id", id)
      .maybeSingle();
    const same = earlier && (Object.keys(row) as (keyof typeof row)[]).every((column) => earlier[column] === row[column]);
    return same ? saved(id) : alreadySaved;
  }
  return error ? failed(error, principleTooLong) : saved(data.id);
}

/**
 * What was really behind a request and what showed it: a new observation that
 * then goes through the questions. The request stays word for word. Safe to send again. Returns the new piece's id.
 */
export async function resolveRequest(input: {
  pieceId: string;
  really: string;
  shownBy: string;
  title: string;
  /** YYYY-MM-DD. */
  happenedOn: string;
}): Promise<Result<string>> {
  const { supabase } = await signedIn();
  if (!input.really.trim() || !input.shownBy.trim()) {
    return { ok: false, error: "Write what was really going on and what showed you." };
  }
  const { data, error } = await supabase.rpc("resolve_request", {
    p_piece: input.pieceId,
    p_title: input.title,
    p_really: storedBody(input.really).trim(),
    p_shown_by: input.shownBy.trim(),
    p_happened_on: input.happenedOn,
  });
  if (error) {
    return failed(error, error.message.startsWith("Only a request") ? "That didn't save. This is no longer marked as a request." : undefined);
  }
  // Sent again after a lost answer, it may be there already under the date it was first sent with.
  const piece = await supabase.from("review_pieces").select("source_id, happened_on").eq("id", data).single();
  if (piece.error) return failed(piece.error);
  if (piece.data.happened_on !== input.happenedOn) {
    const dated = await supabase.from("sources").update({ happened_on: input.happenedOn }).eq("id", piece.data.source_id!);
    if (dated.error) return failed(dated.error);
  }
  return saved(data);
}

/** A decision with the principles it relied on. Returns its id. */
export async function recordDecision(input: {
  id?: string;
  title: string;
  kind: DecisionKind;
  note: string;
  principleIds: string[];
}): Promise<Result<string>> {
  const { supabase, workspaceId } = await signedIn();
  if (!input.title.trim()) return { ok: false, error: "Say what you decided." };
  const { data, error } = await supabase.rpc("record_decision", {
    p_workspace: workspaceId,
    p_title: input.title.trim(),
    p_kind: input.kind,
    p_note: input.note.trim(),
    p_principles: input.principleIds,
    p_id: input.id,
  });
  return error ? failed(error) : saved(data);
}

/** The principle nobody had, written because a decision missed. The decision must be marked missed first. Returns its id. */
export async function writeMissingPrinciple(
  decisionId: string,
  draft: PrincipleDraft,
  id?: string,
): Promise<Result<string>> {
  const { supabase } = await signedIn();
  if (!draft.statement.trim() || !draft.icpId) return needsPrinciple;
  const { data, error } = await supabase.rpc("write_missing_principle", {
    p_decision: decisionId,
    p_statement: draft.statement.trim(),
    ...place(draft),
    p_icp: draft.icpId,
    p_id: id,
  });
  return error ? failed(error, principleTooLong) : saved(data);
}

/** Changes a text edited where it stands, if it still says `seen`. Safe to send again. */
export async function editText(
  input: { table: string; column: string; id: string; seen: string; text: string },
  refused: string,
): Promise<Result> {
  const { supabase } = await signedIn();
  const { data, error } = await supabase.rpc("edit_text", {
    p_table: input.table,
    p_column: input.column,
    p_id: input.id,
    p_seen: input.seen,
    p_text: input.text,
  });
  if (error) return failed(error, refused);
  return data === input.text ? saved(undefined) : changedElsewhere();
}

/** Puts a journey's steps in this order. */
export async function orderSteps(journeyId: string, stepIds: string[]): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase.rpc("order_steps", { p_journey: journeyId, p_steps: stepIds });
  return error ? failed(error) : saved(undefined);
}
