import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Reader } from "@/components/interviews/reader";
import { type OpenSource, SourceHeading } from "@/components/interviews/source-heading";
import { type KeptPiece, reviewHref, stageNames } from "@/components/interviews/words";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import type { PieceKind, SourceKind, Stage } from "@/lib/data/types";
import type { Client } from "@/lib/supabase/server";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Interview or note · Canopy" };

export default function InterviewPage({ params }: PageProps<"/interviews/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Interview params={params} />
    </Suspense>
  );
}

async function Interview({ params }: Pick<PageProps<"/interviews/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const [{ data, error }, pieces] = await Promise.all([
    supabase.from("sources").select("id, kind, title, body, happened_on, accounts(name)").eq("id", id).maybeSingle(),
    readPieces(supabase, id),
  ]);
  if (error) throw error;
  if (!data) notFound();
  const source: OpenSource = {
    id: data.id,
    kind: data.kind as SourceKind,
    title: data.title,
    body: data.body,
    happenedOn: data.happened_on,
    account: data.accounts?.name ?? null,
  };
  return source.kind === "transcript" ? <Reader source={source} pieces={pieces} /> : <Note source={source} pieces={pieces} />;
}

/** An observation or a usage fact. Never in the serif: these are our words, not a customer's. */
function Note({ source, pieces }: { source: OpenSource; pieces: KeptPiece[] }) {
  const piece = pieces.at(0);
  return (
    <Page title={source.title} titleInBar={false} parent={{ href: "/interviews", label: "Interviews and notes" }}>
      <PageBody width="reading">
        <SourceHeading source={source} pieces={pieces} />
        <p dir="auto" className="max-w-measure text-body wrap-anywhere whitespace-pre-wrap">
          {source.body}
        </p>
        {piece?.shownBy && (
          <div className="flex max-w-measure flex-col gap-step-1">
            <h2 className="text-ui font-medium">What showed it</h2>
            <p dir="auto" className="text-body wrap-anywhere whitespace-pre-wrap">
              {piece.shownBy}
            </p>
          </div>
        )}
        {piece && (
          <p className="text-ui text-pretty text-muted-foreground">
            {stageNames[piece.stage]} ·{" "}
            <Link
              href={reviewHref(piece.id)}
              className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Open in Review
            </Link>
          </p>
        )}
      </PageBody>
    </Page>
  );
}

async function readPieces(supabase: Client, sourceId: string): Promise<KeptPiece[]> {
  const [pieces, stages] = await Promise.all([
    supabase
      .from("pieces")
      .select("id, kind, text, speaker, start_at, end_at, shown_by, beliefs(principle_id)")
      .eq("source_id", sourceId)
      .order("start_at")
      .order("end_at"),
    supabase.from("review_pieces").select("id, stage").eq("source_id", sourceId),
  ]);
  const error = pieces.error ?? stages.error;
  if (error) throw error;
  const stageOf = new Map(stages.data!.map(({ id, stage }) => [id, stage as Stage]));
  return pieces.data!.map((piece) => ({
    id: piece.id,
    kind: piece.kind as PieceKind,
    text: piece.text,
    speaker: piece.speaker,
    startAt: piece.start_at,
    endAt: piece.end_at,
    stage: stageOf.get(piece.id) ?? "what",
    shownBy: piece.shown_by,
    answered: piece.beliefs.length > 0,
    principleIds: piece.beliefs.flatMap(({ principle_id }) => principle_id ?? []),
  }));
}
