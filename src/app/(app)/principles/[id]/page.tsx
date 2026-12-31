import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Basis } from "@/components/evidence/basis";
import { deletePrinciple } from "@/components/principles/actions";
import { DeleteMenu } from "@/components/principles/delete-menu";
import { HeldEvidence } from "@/components/principles/held-evidence";
import { History } from "@/components/principles/history";
import { placeNames } from "@/components/principles/place";
import { type Held, readPrinciple } from "@/components/principles/read";
import { Reword } from "@/components/principles/reword";
import { Page, PageBody, PageSection, PageSkeleton } from "@/components/shell/page";
import { LinkedRow, RowLink } from "@/components/shell/row-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isId } from "@/lib/data/ids";
import { isBet } from "@/lib/data/principles";
import { readSpine } from "@/lib/data/queries";
import { outcomes } from "@/components/decisions/words";
import { formatDate } from "@/lib/dates";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Principle · Canopy" };

export default function PrinciplePage({ params }: PageProps<"/principles/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Principle params={params} />
    </Suspense>
  );
}

async function Principle({ params }: Pick<PageProps<"/principles/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase, userId } = await signedIn();
  const [found, spine] = await Promise.all([readPrinciple(supabase, id), readSpine(supabase)]);
  if (!found) notFound();
  const { principle, held, turns, decisions } = found;

  const supports = held.filter(({ bearing }) => bearing === "holds");
  const contradicts = held.filter(({ bearing }) => bearing === "contradicts");
  const earlier = held.filter(({ bearing }) => bearing === "earlier");
  const place = placeNames(spine, principle);
  const customers = distinct(supports.map(({ piece }) => piece.account_name));
  const heardIn = distinct(supports.map(({ piece }) => spine.find((icp) => icp.id === piece.icp_id)?.name ?? null));
  const kept = held.length > 0 || decisions.length > 0;

  return (
    <Page
      title={principle.statement}
      titleInBar={false}
      parent={{ href: "/principles", label: "Principles" }}
      actions={
        <DeleteMenu
          thing="principle"
          goes={`${turns.length > 1 ? "How it changed is deleted with it. " : ""}No evidence and no decision points at it. This cannot be undone.`}
          kept={
            kept
              ? "Evidence or a decision points at it, and deleting it would lose that thinking. If it is wrong, reword it and say why."
              : undefined
          }
          remove={deletePrinciple.bind(null, id)}
          back="/principles"
        />
      }
    >
      <PageBody>
        <div className="flex flex-col gap-step-5">
          <h1 className="max-w-5xl text-display text-balance wrap-anywhere">{principle.statement}</h1>
          <dl className="flex flex-wrap gap-x-step-7 gap-y-step-4 text-ui">
            <Fact label="Where it sits">
              <Link
                href={`/customers/${principle.icp_id}`}
                className="rounded-sm underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {place.icp}
              </Link>
              {place.within.map((name) => ` · ${name}`)}
            </Fact>
            {place.hurts.length > 0 && <Fact label="Where it hurts">{place.hurts.join(" · ")}</Fact>}
            <Fact label="What it rests on">
              <Basis principle={principle} />
            </Fact>
            {customers.length > 0 && <Fact label="Heard from">{customers.join(", ")}</Fact>}
            {heardIn.length > 0 && <Fact label={heardIn.length === 1 ? "ICP heard in" : "ICPs heard in"}>{heardIn.join(", ")}</Fact>}
            {principle.last_on && <Fact label="Latest support">{formatDate(principle.last_on)}</Fact>}
          </dl>
          <Reword principleId={id} statement={principle.statement} />
        </div>

        <div className="grid gap-x-step-7 gap-y-step-6 lg:grid-cols-2">
          <PageSection title={isBet(principle) ? "What it rests on" : `What it rests on (${supports.length})`}>
            <EvidenceList held={supports} none="Nothing yet. It is a bet." />
          </PageSection>
          <PageSection title={contradicts.length > 0 ? `What contradicts it (${contradicts.length})` : "What contradicts it"}>
            <EvidenceList held={contradicts} none="Nothing so far." />
            {earlier.length > 0 && (
              <div className="pt-step-4">
                <PageSection title={`What contradicted an earlier wording (${earlier.length})`}>
                  <EvidenceList held={earlier} />
                </PageSection>
              </div>
            )}
          </PageSection>
        </div>

        <section className="flex flex-col gap-step-4">
          <h2 className="text-title text-balance">How it changed</h2>
          <History turns={turns} userId={userId} />
        </section>

        <PageSection title="Decisions">
          {decisions.length === 0 ? (
            <p className="text-pretty text-ui text-muted-foreground">No decision relies on it yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Decision</TableHead>
                  <TableHead>Outcome</TableHead>
                  <TableHead className="max-md:hidden">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {decisions.map(({ decision, was_wrong, was_missing }) => (
                  <LinkedRow key={decision.id}>
                    <TableCell className="whitespace-normal">
                      <RowLink href={`/decisions/${decision.id}`}>{decision.title}</RowLink>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {outcomes[decision.outcome]}
                      {was_wrong && <span className="text-muted-foreground"> · this was wrong</span>}
                      {was_missing && <span className="text-muted-foreground"> · this was missing</span>}
                    </TableCell>
                    <TableCell className="max-md:hidden">{formatDate(decision.created_at)}</TableCell>
                  </LinkedRow>
                ))}
              </TableBody>
            </Table>
          )}
        </PageSection>
      </PageBody>
    </Page>
  );
}

function distinct(names: (string | null)[]) {
  return [...new Set(names.filter((name) => name !== null))];
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-step-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="max-w-2xl">{children}</dd>
    </div>
  );
}

function EvidenceList({ held, none }: { held: Held[]; none?: string }) {
  if (held.length === 0) return <p className="text-ui text-muted-foreground">{none}</p>;
  return (
    <ul className="flex flex-col divide-y border-t">
      {held.map((one) => (
        <li key={one.id} className="flex flex-col gap-step-3 py-step-4">
          <HeldEvidence held={one} />
          {one.bearing === "earlier" && (
            <p className="text-ui text-pretty wrap-anywhere text-muted-foreground">It said then: {one.contradicted_wording}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
