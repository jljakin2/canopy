import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { kinds, outcomes } from "@/components/decisions/words";
import { Cell } from "@/components/principles/cell";
import { EmptyState, Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { LinkedRow, RowLink } from "@/components/shell/row-link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Decision } from "@/lib/data/types";
import { formatDate } from "@/lib/dates";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Decisions · Canopy" };

export default function DecisionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Decisions />
    </Suspense>
  );
}

type Relied = { id: string; statement: string; principle_changes: { statement_before: string; created_at: string }[] };
type Row = Decision & { decision_principles: { was_missing: boolean; principle: Relied }[] };

/** A principle's wording when the decision was made: what its first change since then replaced. */
function saidThen({ statement, principle_changes }: Relied, decidedAt: string) {
  const since = principle_changes.filter(({ created_at }) => created_at > decidedAt);
  since.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return since[0]?.statement_before ?? statement;
}

async function Decisions() {
  const { supabase } = await signedIn();
  const { data, error } = await supabase
    .from("decisions")
    .select("*, decision_principles(was_missing, principle:principles!inner(id, statement, principle_changes(statement_before, created_at)))")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const decisions = data as Row[];
  const record = (
    <Link href="/decisions/new" className={buttonVariants({ size: "tap" })}>
      Record a decision
    </Link>
  );
  if (decisions.length === 0) {
    return (
      <Page title="Decisions">
        <EmptyState title="No decisions yet" action={record}>
          Record a product or marketing choice with the principles it relied on.
        </EmptyState>
      </Page>
    );
  }
  return (
    <Page title="Decisions" actions={record}>
      <PageBody>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Decision</TableHead>
              <TableHead className="max-md:hidden">Kind</TableHead>
              <TableHead className="max-md:hidden">Principles it relied on</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead className="max-md:hidden">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {decisions.map((decision) => {
              const relied = decision.decision_principles.filter(({ was_missing }) => !was_missing);
              return (
                <LinkedRow key={decision.id}>
                  <Cell className="md:w-1/3">
                    <RowLink href={`/decisions/${decision.id}`}>{decision.title}</RowLink>
                    <p className="mt-step-1 text-muted-foreground md:hidden">
                      {[
                        kinds[decision.kind],
                        relied.length === 0 ? "No principle" : `${relied.length} ${relied.length === 1 ? "principle" : "principles"}`,
                        formatDate(decision.created_at),
                      ].join(" · ")}
                    </p>
                  </Cell>
                  <Cell className="max-md:hidden">{kinds[decision.kind]}</Cell>
                  <Cell className="max-md:hidden">
                    {relied.length === 0 ? (
                      <span className="text-muted-foreground">None</span>
                    ) : (
                      <ul className="flex flex-col gap-step-1">
                        {relied.map(({ principle }) => (
                          <li key={principle.id}>{saidThen(principle, decision.created_at)}</li>
                        ))}
                      </ul>
                    )}
                  </Cell>
                  <Cell>
                    {decision.outcome === "open" ? (
                      <span className="text-muted-foreground">{outcomes.open}</span>
                    ) : (
                      outcomes[decision.outcome]
                    )}
                  </Cell>
                  <Cell className="whitespace-nowrap max-md:hidden">{formatDate(decision.created_at)}</Cell>
                </LinkedRow>
              );
            })}
          </TableBody>
        </Table>
      </PageBody>
    </Page>
  );
}
