import type { Metadata } from "next";
import { Suspense } from "react";

import { NewDecision } from "@/components/decisions/new-decision";
import { placeNames } from "@/components/principles/place";
import { readContradictions } from "@/components/principles/read";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { readPrinciples, readSpine } from "@/lib/data/queries";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "New decision · Canopy" };

export default function NewDecisionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Form />
    </Suspense>
  );
}

async function Form() {
  const { supabase, userId } = await signedIn();
  const [principles, spine, contradictions] = await Promise.all([
    readPrinciples(supabase),
    readSpine(supabase),
    readContradictions(supabase),
  ]);
  return (
    <Page title="New decision" parent={{ href: "/decisions", label: "Decisions" }}>
      <PageBody>
        <NewDecision
          userId={userId}
          choices={principles.map((principle) => ({
            principle,
            place: placeNames(spine, principle),
            contradictedBy: contradictions[principle.id] ?? [],
          }))}
        />
      </PageBody>
    </Page>
  );
}
