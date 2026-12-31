import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { placeNames } from "@/components/principles/place";
import { PrinciplesTable } from "@/components/principles/principles-table";
import { readLastChanges } from "@/components/principles/read";
import { EmptyState, Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { buttonVariants } from "@/components/ui/button";
import { readPrinciples, readSpine } from "@/lib/data/queries";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Principles · Canopy" };

export default function PrinciplesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Principles />
    </Suspense>
  );
}

async function Principles() {
  const { supabase } = await signedIn();
  const [principles, spine, lastChanges] = await Promise.all([
    readPrinciples(supabase),
    readSpine(supabase),
    readLastChanges(supabase),
  ]);
  const write = (
    <Link href="/principles/new" className={buttonVariants({ size: "tap" })}>
      Write a principle
    </Link>
  );
  if (principles.length === 0) {
    return (
      <Page title="Principles">
        <EmptyState title="No principles yet" action={write}>
          A principle is one sentence about the customer&apos;s life that would be true if your product did not exist.
        </EmptyState>
      </Page>
    );
  }
  return (
    <Page title="Principles" actions={write}>
      <PageBody>
        <PrinciplesTable
          icps={spine.map(({ id, name }) => ({ id, name }))}
          rows={principles.map((principle) => ({
            principle,
            place: placeNames(spine, principle),
            lastChange: lastChanges.get(principle.id),
          }))}
        />
      </PageBody>
    </Page>
  );
}
