import { readSpine, readWaiting } from "@/lib/data/queries";
import type { Bearing, Effect, PrincipleBasis, ReviewPiece, Spine } from "@/lib/data/types";
import type { signedIn } from "@/lib/supabase/signed-in";

type Session = Awaited<ReturnType<typeof signedIn>>;
type Client = Session["supabase"];

export type ListName = "waiting" | "requests" | "ask" | "finished";

/** A piece as Review shows it. */
export type QueuePiece = ReviewPiece & {
  /** What this person believed before it, once they have written it. */
  before: { id: string; text: string } | null;
  /** The request this explains, in the customer's words. */
  request: { kind: ReviewPiece["kind"]; text: string } | null;
};

/** A time someone's mind moved. */
export type MindChange = {
  id: string;
  piece: Pick<ReviewPiece, "id" | "kind" | "text" | "speaker" | "account_name" | "happened_on">;
  before: string;
  now: string;
  effect: Effect | null;
  /** `statement` as it read once this was answered, and `today` when it has been reworded since. */
  principle: { id: string; statement: string; today: string | null } | null;
  wording: { before: string; after: string } | null;
};

export type ReviewData = {
  userId: string;
  list: ListName;
  pieces: QueuePiece[];
  /** The piece the address names, when it is not in the list. */
  opened: QueuePiece | null;
  counts: Record<ListName, number>;
  spine: Spine;
  /** Which ICP each customer company belongs to. */
  accountIcps: Record<string, string>;
  hasSources: boolean;
  /** Only when no piece is in view and none is unanswered: it would show what is believed to someone about to be asked. */
  recent: MindChange[];
};

const finishedLimit = 100;

/** The list a piece belongs in. */
function listOf(piece: ReviewPiece): ListName {
  if (piece.what === null) return "waiting";
  if (piece.what === "opinion" || piece.what === "compliment" || piece.stage === "done") return "finished";
  if (piece.what === "request") return "requests";
  return piece.stage === "ask" ? "ask" : "waiting";
}

function requests(supabase: Client) {
  return supabase.from("review_pieces").select("*", { count: "exact" }).eq("what", "request").neq("stage", "done");
}

function parked(supabase: Client) {
  return supabase.from("review_pieces").select("*", { count: "exact" }).eq("what", "happened").eq("stage", "ask");
}

function finished(supabase: Client) {
  return supabase
    .from("review_pieces")
    .select("*", { count: "exact" })
    .or("stage.eq.done,what.in.(opinion,compliment)");
}

/** Opinions and compliments. They are in Finished, but can still be answered again. */
function asides(supabase: Client) {
  return supabase
    .from("review_pieces")
    .select("*", { count: "exact" })
    .in("what", ["opinion", "compliment"])
    .neq("stage", "done");
}

/**
 * Everything Review shows. What was already believed is not in it: readBelieved
 * gives that, once it is earned. Nor, while the piece in view can still come to
 * that question, is anything a principle rests on, which finished pieces are.
 */
export async function readReview(
  { supabase, userId }: Session,
  asked: { pieceId: string | null; list: ListName | null },
): Promise<ReviewData> {
  const [waiting, requestRows, parkedRows, finishedCount, opened, spine, accounts, sources, beliefs] = await Promise.all([
    readWaiting(supabase),
    requests(supabase).order("created_at").order("id"),
    parked(supabase).order("created_at").order("id"),
    finished(supabase).limit(1),
    asked.pieceId ? supabase.from("review_pieces").select("*").eq("id", asked.pieceId).maybeSingle() : null,
    readSpine(supabase),
    supabase.from("accounts").select("id, icp_id").not("icp_id", "is", null),
    supabase.from("sources").select("id").limit(1),
    supabase.from("beliefs").select("id, piece_id, before_text").eq("author_id", userId).is("now_text", null),
  ]);
  const error =
    requestRows.error ??
    parkedRows.error ??
    finishedCount.error ??
    opened?.error ??
    accounts.error ??
    sources.error ??
    beliefs.error;
  if (error) throw error;

  const openedPiece = (opened?.data ?? null) as ReviewPiece | null;
  const openedList = openedPiece && listOf(openedPiece);
  const unfinished = openedPiece !== null && openedPiece.stage !== "done";
  const ownList = openedList === "waiting" || (unfinished && asked.list === "finished");
  const list = (ownList ? openedList : (asked.list ?? openedList)) ?? "waiting";

  let rows: ReviewPiece[];
  if (list === "waiting") rows = waiting;
  else if (list === "requests") rows = requestRows.data as ReviewPiece[];
  else if (list === "ask") rows = parkedRows.data as ReviewPiece[];
  else {
    const { data, error } = await (unfinished ? asides(supabase) : finished(supabase))
      .order("created_at", { ascending: false })
      .order("id")
      .limit(finishedLimit);
    if (error) throw error;
    rows = data as ReviewPiece[];
  }

  const shown = openedPiece ? [...rows, openedPiece] : rows;
  const explained = shown.flatMap((piece) => piece.resolves_piece_id ?? []);
  const behind = explained.length
    ? await supabase.from("review_pieces").select("id, kind, text").in("id", explained)
    : { data: [], error: null };
  if (behind.error) throw behind.error;

  const withContext = (piece: ReviewPiece): QueuePiece => {
    const belief = beliefs.data!.find(({ piece_id }) => piece_id === piece.id);
    const request = behind.data!.find(({ id }) => id === piece.resolves_piece_id) as ReviewPiece | undefined;
    return {
      ...piece,
      before: belief ? { id: belief.id, text: belief.before_text } : null,
      request: request ? { kind: request.kind, text: request.text } : null,
    };
  };

  const unanswered = waiting.length + (requestRows.count ?? 0) + (parkedRows.count ?? 0);
  return {
    userId,
    list,
    pieces: rows.map(withContext),
    opened: openedPiece && withContext(openedPiece),
    counts: {
      waiting: waiting.length,
      requests: requestRows.count ?? 0,
      ask: parkedRows.count ?? 0,
      finished: finishedCount.count ?? 0,
    },
    spine,
    accountIcps: Object.fromEntries(accounts.data!.map(({ id, icp_id }) => [id, icp_id!])),
    hasSources: sources.data!.length > 0,
    recent: list === "waiting" && unanswered === 0 && !asked.pieceId ? await readMindChanges(supabase) : [],
  };
}

const mindChange = `id, before_text, now_text, effect, answered_at,
  review_pieces!beliefs_workspace_id_piece_id_fkey(id, kind, text, speaker, account_name, happened_on),
  principles(id, statement, principle_changes(statement_before, created_at)),
  principle_changes(statement_before, statement_after)` as const;

function mindChanges(supabase: Client) {
  return supabase
    .from("beliefs")
    .select(mindChange)
    .not("now_text", "is", null)
    .order("answered_at", { ascending: false });
}

type MindChangeRow = NonNullable<Awaited<ReturnType<typeof mindChanges>>["data"]>[number];

function toMindChange(row: MindChangeRow): MindChange {
  const [change] = row.principle_changes;
  const { principles: principle } = row;
  // What the first rewording after the answer replaced is what the answer was about.
  const [next] = (principle?.principle_changes ?? [])
    .filter(({ created_at }) => created_at >= row.answered_at!)
    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  const statement = change?.statement_after ?? next?.statement_before ?? principle?.statement;
  return {
    id: row.id,
    piece: row.review_pieces as unknown as MindChange["piece"],
    before: row.before_text,
    now: row.now_text!,
    effect: row.effect as Effect | null,
    principle: principle && {
      id: principle.id,
      statement: statement!,
      today: principle.statement === statement ? null : principle.statement,
    },
    wording: change ? { before: change.statement_before, after: change.statement_after } : null,
  };
}

/** The last few times an answer did more than agree with what was written. */
async function readMindChanges(supabase: Client): Promise<MindChange[]> {
  const { data, error } = await mindChanges(supabase).limit(50);
  if (error) throw error;
  return data
    .map(toMindChange)
    .filter(({ effect, wording }) => effect === "new" || effect === "contradicts" || wording)
    .slice(0, 5);
}

/** How one piece was answered, or null when it asked for no belief. */
export async function readMindChange(supabase: Client, pieceId: string): Promise<MindChange | null> {
  const { data, error } = await mindChanges(supabase).eq("piece_id", pieceId).limit(1).maybeSingle();
  if (error) throw error;
  return data && toMindChange(data);
}

export type Nearness = "step" | "person" | "whole" | "elsewhere";

export type BelievedPrinciple = {
  principle: PrincipleBasis;
  nearness: Nearness;
  evidence: (Pick<
    ReviewPiece,
    "id" | "kind" | "text" | "speaker" | "account_name" | "happened_on" | "source_id" | "source_title"
  > & { bearing: Bearing })[];
};

/** The principles of a piece's ICP, nearest to its place first, with what each rests on. */
export async function readPrinciplesNear(supabase: Client, piece: ReviewPiece): Promise<BelievedPrinciple[]> {
  if (!piece.icp_id) return [];
  const [principles, evidence] = await Promise.all([
    supabase.from("principle_basis").select("*").eq("icp_id", piece.icp_id).order("created_at"),
    supabase
      .from("principle_evidence")
      .select(
        `principle_id, bearing, principles!inner(icp_id),
        review_pieces!beliefs_workspace_id_piece_id_fkey(id, kind, text, speaker, account_name, happened_on, source_id, source_title)`,
      )
      .eq("principles.icp_id", piece.icp_id)
      .neq("bearing", "earlier")
      .order("answered_at", { ascending: false }),
  ]);
  const error = principles.error ?? evidence.error;
  if (error) throw error;

  const nearness = (principle: PrincipleBasis): Nearness => {
    if (piece.step_id && [principle.step_id, principle.hurts_step_id].includes(piece.step_id)) return "step";
    if (piece.person_id && [principle.person_id, principle.hurts_person_id].includes(piece.person_id)) return "person";
    return principle.step_id || principle.person_id ? "elsewhere" : "whole";
  };
  const order: Nearness[] = ["step", "person", "whole", "elsewhere"];
  return (principles.data as PrincipleBasis[])
    .map((principle) => ({
      principle,
      nearness: nearness(principle),
      evidence: evidence
        .data!.filter(({ principle_id }) => principle_id === principle.id)
        .map(({ bearing, review_pieces }) => ({ ...review_pieces, bearing }) as BelievedPrinciple["evidence"][number]),
    }))
    .sort((a, b) => order.indexOf(a.nearness) - order.indexOf(b.nearness));
}
