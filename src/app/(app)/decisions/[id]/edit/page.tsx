import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { EditDecision } from "@/components/decisions/new-decision";
import { readChoices, readDecision } from "@/components/decisions/read";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Edit decision · Canopy" };

export default function EditDecisionPage({ params }: PageProps<"/decisions/[id]/edit">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Form params={params} />
    </Suspense>
  );
}

async function Form({ params }: Pick<PageProps<"/decisions/[id]/edit">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const [choices, found] = await Promise.all([readChoices(supabase), readDecision(supabase, [], id)]);
  if (!found) notFound();
  const { decision, relied, missing } = found;
  if (decision.outcome !== "open") redirect(`/decisions/${id}`);
  const { title, kind, note } = decision;
  return (
    <Page title="Edit" parent={{ href: `/decisions/${id}`, label: "Decision" }}>
      <PageBody>
        <EditDecision
          decisionId={id}
          // One written after a miss was never relied on, so it is not offered.
          choices={choices.filter((choice) => !missing.some(({ principle }) => principle.id === choice.principle.id))}
          written={{ title, kind, note, principleIds: relied.map(({ principle }) => principle.id) }}
        />
      </PageBody>
    </Page>
  );
}
