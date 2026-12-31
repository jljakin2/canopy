import type { Metadata } from "next";
import { Suspense } from "react";

import { DraftsOf } from "@/components/customers/drafts";
import { IcpForm, NewIcp } from "@/components/customers/new-icp";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { LinkedRow, RowLink } from "@/components/shell/row-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isBet } from "@/lib/data/principles";
import { readPrinciples, readSpine } from "@/lib/data/queries";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Customers · Canopy" };

export default function CustomersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Customers />
    </Suspense>
  );
}

async function Customers() {
  const { supabase, workspaceId, userId } = await signedIn();
  const [spine, principles] = await Promise.all([readSpine(supabase), readPrinciples(supabase)]);
  if (spine.length === 0) {
    return (
      <DraftsOf userId={userId}>
        <FirstIcp workspaceId={workspaceId} />
      </DraftsOf>
    );
  }

  return (
    <Page title="Customers" actions={
        <DraftsOf userId={userId}>
          <NewIcp workspaceId={workspaceId} />
        </DraftsOf>
      }>
      <PageBody>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ICP</TableHead>
              <TableHead className="max-md:hidden">People</TableHead>
              <TableHead className="max-md:hidden">Journeys</TableHead>
              <TableHead>
                <span className="block text-end">Principles</span>
              </TableHead>
              <TableHead>
                <span className="block text-end">Still bets</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {spine.map((icp) => {
              const about = principles.filter(({ icp_id }) => icp_id === icp.id);
              return (
                <LinkedRow key={icp.id}>
                  <TableCell>
                    <RowLink href={`/customers/${icp.id}`}>{icp.name}</RowLink>
                    <p className="text-pretty whitespace-normal text-muted-foreground md:hidden">
                      {icp.people.length === 1 ? "1 person" : `${icp.people.length} people`},{" "}
                      {icp.journeys.length === 1 ? "1 journey" : `${icp.journeys.length} journeys`}
                    </p>
                  </TableCell>
                  <NamesCell names={icp.people.map(({ name }) => name)} />
                  <NamesCell names={icp.journeys.map(({ name }) => name)} />
                  <CountCell count={about.length} />
                  <CountCell count={about.filter(isBet).length} />
                </LinkedRow>
              );
            })}
          </TableBody>
        </Table>
      </PageBody>
    </Page>
  );
}

function CountCell({ count }: { count: number }) {
  return (
    <TableCell>
      <span className="block text-end tabular-nums">{count}</span>
    </TableCell>
  );
}

function NamesCell({ names }: { names: string[] }) {
  return (
    <TableCell className="max-md:hidden">
      <ul className="wrap-anywhere whitespace-normal text-muted-foreground">
        {names.length === 0 ? <li>None yet</li> : names.map((name, index) => <li key={index}>{name}</li>)}
      </ul>
    </TableCell>
  );
}

/** The first thing anyone does in Canopy. */
function FirstIcp({ workspaceId }: { workspaceId: string }) {
  return (
    <Page title="Customers">
      <PageBody>
        <div className="mx-auto flex w-full max-w-lg flex-col gap-step-5 md:pt-step-7">
          <div className="flex flex-col gap-step-3">
            <h2 className="text-title text-balance">Who do you think you are building for?</h2>
            <p className="text-body text-pretty text-muted-foreground">
              Describe one kind of customer, called an ICP here. Guess if you have to. It is a bet, and what customers
              tell you will show you where it&apos;s wrong.
            </p>
          </div>
          <IcpForm workspaceId={workspaceId} />
        </div>
      </PageBody>
    </Page>
  );
}
