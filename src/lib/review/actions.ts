"use server";

import type { Place } from "@/lib/data/principles";
import { failed, saved } from "@/lib/data/result";
import type { PrincipleBasis, Result, ReviewPiece, What } from "@/lib/data/types";
import { type Answer, answerBelief } from "@/lib/data/writes";
import { signedIn } from "@/lib/supabase/signed-in";

import { type BelievedPrinciple, type MindChange, readMindChange, readPrinciplesNear } from "./queries";

const gone: Result<never> = { ok: false, error: "This is no longer here. It may have been deleted." };
const notLoaded: Result<never> = { ok: false, error: "This didn't load. Try again." };

async function updatePiece(
  pieceId: string,
  values: { what?: What | null; icp_id?: string | null; person_id?: string | null; step_id?: string | null; ask_next?: string },
  refused?: string,
): Promise<Result> {
  const { supabase, piece } = await readPiece(pieceId);
  if (piece?.stage === "done") {
    return { ok: false, error: "This piece is finished, perhaps in another tab. Reload to see its answers." };
  }
  const { data, error } = await supabase.from("pieces").update(values).eq("id", pieceId).select("id").maybeSingle();
  if (error) return failed(error, refused);
  return data ? saved(undefined) : gone;
}

/** The first question's answer. Null asks it again. */
export async function answerWhat(pieceId: string, what: What | null): Promise<Result> {
  return updatePiece(pieceId, { what }, "That can't change now: something you wrote already rests on it.");
}

/** The second question's answer. */
export async function answerWhose(pieceId: string, place: Place): Promise<Result> {
  if (!place.icpId) return { ok: false, error: "Choose an ICP." };
  return updatePiece(pieceId, { icp_id: place.icpId, person_id: place.personId, step_id: place.stepId });
}

/** The second question when nobody can answer it: what to ask in the next conversation. */
export async function parkQuestion(pieceId: string, askNext: string): Promise<Result> {
  if (!askNext.trim()) return { ok: false, error: "Write the question to ask." };
  return updatePiece(
    pieceId,
    { icp_id: null, person_id: null, step_id: null, ask_next: askNext.trim() },
    "That didn't save. Keep the question under 2,000 characters.",
  );
}

async function readPiece(pieceId: string) {
  const session = await signedIn();
  const { data, error } = await session.supabase.from("review_pieces").select("*").eq("id", pieceId).maybeSingle();
  if (error) throw error;
  return { ...session, piece: data as ReviewPiece | null };
}

/** What was already believed at a piece's place. Refused until this person has written what they believed before. */
export async function readBelieved(pieceId: string): Promise<Result<BelievedPrinciple[]>> {
  try {
    const { supabase, userId, piece } = await readPiece(pieceId);
    if (!piece) return gone;
    const { data, error } = await supabase
      .from("beliefs")
      .select("id")
      .eq("piece_id", pieceId)
      .eq("author_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { ok: false, error: "Write what you believed before this first." };
    return { ok: true, value: await readPrinciplesNear(supabase, piece) };
  } catch (error) {
    console.error("Reading what was believed failed", error);
    return notLoaded;
  }
}

/** The second half of the third question. Returns the principle as it stands after it. */
export async function finishPiece(beliefId: string, now: string, answer: Answer): Promise<Result<PrincipleBasis | null>> {
  const { supabase } = await signedIn();
  const { data: belief } = await supabase.from("beliefs").select("now_text").eq("id", beliefId).maybeSingle();
  if (belief?.now_text) {
    return { ok: false, error: "This is already answered, perhaps in another tab. Reload to see the answer." };
  }
  const answered = await answerBelief(beliefId, now, answer);
  if (!answered.ok || !answered.value) return answered as Result<null>;
  // The answer is saved. Failing to read this back only leaves the principle out of what is shown next.
  const { data } = await supabase.from("principle_basis").select("*").eq("id", answered.value).maybeSingle();
  return { ok: true, value: data as PrincipleBasis | null };
}

export type Finished = {
  change: MindChange | null;
  /** For a request, what was really behind it. */
  behind: { id: string; text: string; shownBy: string } | null;
};

/** A finished piece's answers, to read. */
export async function readFinished(pieceId: string): Promise<Result<Finished>> {
  try {
    const { supabase } = await signedIn();
    const [change, behind] = await Promise.all([
      readMindChange(supabase, pieceId),
      supabase.from("pieces").select("id, text, shown_by").eq("resolves_piece_id", pieceId).maybeSingle(),
    ]);
    if (behind.error) throw behind.error;
    const { data } = behind;
    return {
      ok: true,
      value: { change, behind: data && { id: data.id, text: data.text, shownBy: data.shown_by ?? "" } },
    };
  } catch (error) {
    console.error("Reading a finished piece failed", error);
    return notLoaded;
  }
}
