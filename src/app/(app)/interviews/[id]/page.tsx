import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { companyNames, readCompanies } from "@/components/interviews/read";
import { Reader } from "@/components/interviews/reader";
import { type Opened, type OpenSource, SourceHeading } from "@/components/interviews/source-heading";
import { type KeptPiece, reviewHref, whereInReview } from "@/components/interviews/words";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { everyPage } from "@/lib/data/every-page";
import { isId } from "@/lib/data/ids";
import type { PieceKind, SourceKind, Stage, What } from "@/lib/data/types";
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
  const { supabase, userId } = await signedIn();
  const [{ data, error }, pieces, accounts] = await Promise.all([
    supabase.from("sources").select("id, kind, title, body, happened_on, accounts(name)").eq("id", id).maybeSingle(),
    readPieces(supabase, id),
    readCompanies(supabase),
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
  const Shown = source.kind === "transcript" ? Reader : Note;
  return <Shown userId={userId} source={source} pieces={pieces} companies={companyNames(accounts)} />;
}

/** An observation or a usage fact. Never in the serif: these are our words, not a customer's. */
function Note({ userId, source, pieces, companies }: Opened) {
  const piece = pieces.at(0);
  return (
    <Page title={source.title} titleInBar={false} parent={{ href: "/interviews", label: "Interviews and notes" }}>
      <PageBody width="reading">
        <SourceHeading userId={userId} source={source} pieces={pieces} companies={companies} />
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
            {piece.where} ·{" "}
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
    everyPage((from, to) =>
      supabase
        .from("pieces")
        .select("id, kind, text, speaker, what, start_at, end_at, shown_by, beliefs(principle_id)")
        .eq("source_id", sourceId)
        .order("start_at")
        .order("end_at")
        .order("id")
        .range(from, to),
    ),
    everyPage((from, to) =>
      supabase.from("review_pieces").select("id, stage").eq("source_id", sourceId).order("id").range(from, to),
    ),
  ]);
  const stageOf = new Map(stages.map(({ id, stage }) => [id, stage as Stage]));
  return pieces.map((piece) => ({
    id: piece.id,
    kind: piece.kind as PieceKind,
    text: piece.text,
    speaker: piece.speaker,
    startAt: piece.start_at,
    endAt: piece.end_at,
    where: whereInReview(piece.what as What | null, stageOf.get(piece.id) ?? "what"),
    shownBy: piece.shown_by,
    answered: piece.beliefs.length > 0,
    principleIds: piece.beliefs.flatMap(({ principle_id }) => principle_id ?? []),
  }));
}
