import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { UnsavedDrafts } from "@/components/interviews/unsaved-drafts";
import { kindNames } from "@/components/interviews/words";
import { EmptyState, Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { LinkedRow, RowLink } from "@/components/shell/row-link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { everyPage } from "@/lib/data/every-page";
import { canWait, waitingStages } from "@/lib/data/queries";
import type { SourceKind } from "@/lib/data/types";
import { formatDate } from "@/lib/dates";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Interviews and notes · Canopy" };

export default function InterviewsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Interviews />
    </Suspense>
  );
}

async function Interviews() {
  const { supabase, userId } = await signedIn();
  // The counts are made by the database, so no limit on rows reaches them.
  const sources = await everyPage((from, to) =>
    supabase
      .from("sources")
      .select("id, title, kind, happened_on, accounts(name), pieces(count), waiting:review_pieces(count)")
      .in("waiting.stage", waitingStages)
      .or(canWait, { referencedTable: "waiting" })
      .order("happened_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );

  const add = (
    <Link href="/interviews/new" className={buttonVariants({ className: "max-md:h-11" })}>
      Add
    </Link>
  );
  return (
    <Page title="Interviews and notes" actions={sources.length > 0 && add}>
      <PageBody>
        <UnsavedDrafts userId={userId} />
        {sources.length === 0 ? (
          <EmptyState title="No interviews or notes yet" action={add}>
            Paste a transcript, or write down something you saw or a usage fact.
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-full md:w-1/2">Title</TableHead>
                <TableHead className="max-md:hidden">Kind</TableHead>
                <TableHead className="max-md:hidden">Customer company</TableHead>
                <TableHead className="max-md:hidden">Date</TableHead>
                <TableHead>
                  <span className="block text-end">Kept</span>
                </TableHead>
                <TableHead>
                  <span className="block text-end">
                    Waiting<span className="max-md:hidden"> for review</span>
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sources.map((source) => {
                const kind = kindNames[source.kind as SourceKind];
                const date = formatDate(source.happened_on);
                const company = source.accounts?.name;
                return (
                  <LinkedRow key={source.id}>
                    <TableCell className="whitespace-normal">
                      <RowLink href={`/interviews/${source.id}`}>
                        <span className="wrap-anywhere">{source.title}</span>
                      </RowLink>
                      <span className="block wrap-anywhere text-muted-foreground md:hidden">
                        {[kind, company, date].filter(Boolean).join(" · ")}
                      </span>
                    </TableCell>
                    <TableCell className="max-md:hidden">
                      <span className="text-muted-foreground">{kind}</span>
                    </TableCell>
                    <TableCell className="max-md:hidden">
                      <span className="block max-w-80 truncate text-muted-foreground">{company ?? "Not named"}</span>
                    </TableCell>
                    <TableCell className="max-md:hidden">
                      <span className="text-muted-foreground tabular-nums">{date}</span>
                    </TableCell>
                    <TableCell>
                      <span className="block text-end tabular-nums">{source.pieces[0].count}</span>
                    </TableCell>
                    <TableCell>
                      <span className="block text-end tabular-nums">{source.waiting[0].count}</span>
                    </TableCell>
                  </LinkedRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </PageBody>
    </Page>
  );
}
