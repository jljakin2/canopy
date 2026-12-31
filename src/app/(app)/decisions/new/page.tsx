import type { Metadata } from "next";
import { Suspense } from "react";

import { NewDecision } from "@/components/decisions/new-decision";
import { readChoices } from "@/components/decisions/read";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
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
  const choices = await readChoices(supabase);
  return (
    <Page title="New decision" parent={{ href: "/decisions", label: "Decisions" }}>
      <PageBody>
        <NewDecision userId={userId} choices={choices} />
      </PageBody>
    </Page>
  );
}
