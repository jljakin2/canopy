import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { deleteDecision } from "@/components/decisions/actions";
import { OutcomeChoice, WhatHappened } from "@/components/decisions/outcome";
import { PrincipleUnder, WriteMissing } from "@/components/decisions/principles-under";
import { readDecision } from "@/components/decisions/read";
import { kinds } from "@/components/decisions/words";
import { DeleteMenu } from "@/components/principles/delete-menu";
import { Page, PageBody, PageSection, PageSkeleton } from "@/components/shell/page";
import { buttonVariants } from "@/components/ui/button";
import { isId } from "@/lib/data/ids";
import { readSpine } from "@/lib/data/queries";
import { formatDate } from "@/lib/dates";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Decision · Canopy" };

export default function DecisionPage({ params }: PageProps<"/decisions/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Decision params={params} />
    </Suspense>
  );
}

async function Decision({ params }: Pick<PageProps<"/decisions/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const spine = await readSpine(supabase);
  const found = await readDecision(supabase, spine, id);
  if (!found) notFound();
  const { decision, relied, missing } = found;
  const missed = decision.outcome === "missed";

  return (
    <Page
      title={decision.title}
      titleInBar={false}
      parent={{ href: "/decisions", label: "Decisions" }}
      actions={
        <>
          {decision.outcome === "open" && (
            <Link href={`/decisions/${id}/edit`} className={buttonVariants({ variant: "outline", size: "tap" })}>
              Edit
            </Link>
          )}
          <DeleteMenu
            thing="decision"
            goes={`Its note, its outcome and what you wrote about it are deleted. The principles stay, with their changes.${
              missing.length > 0 ? " A principle written because of it will no longer say so." : ""
            } This cannot be undone.`}
            remove={deleteDecision.bind(null, id)}
            back="/decisions"
          />
        </>
      }
    >
      <PageBody>
        <div className="flex flex-col gap-step-2">
          <h1 className="max-w-4xl text-display text-balance wrap-anywhere">{decision.title}</h1>
          <p className="text-ui text-muted-foreground">
            {kinds[decision.kind]} · {formatDate(decision.created_at)}
          </p>
        </div>
        <div className="grid gap-x-step-7 gap-y-step-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex flex-col gap-step-5">
            {decision.note && <p className="max-w-2xl text-body text-pretty wrap-anywhere whitespace-pre-wrap">{decision.note}</p>}
            <OutcomeChoice decisionId={id} outcome={decision.outcome} />
            {(missed || decision.what_happened) && <WhatHappened decisionId={id} words={decision.what_happened} />}
          </div>
          <div className="flex flex-col gap-step-6">
            <PageSection
              title="Principles it relied on"
              description={missed && relied.length > 0 ? "Which one was wrong? Correct it here and its history will show this decision." : undefined}
            >
              {relied.length === 0 ? (
                <p className="text-ui text-pretty text-muted-foreground">None. Nothing we knew about the customer was behind this.</p>
              ) : (
                <ul className="flex flex-col divide-y border-y">
                  {relied.map((under) => (
                    <PrincipleUnder key={under.principle.id} decisionId={id} missed={missed} under={under} />
                  ))}
                </ul>
              )}
            </PageSection>
            {(missed || missing.length > 0) && (
              <PageSection title="What was missing">
                {missing.length > 0 && (
                  <ul className="flex flex-col divide-y border-y">
                    {missing.map((under) => (
                      <PrincipleUnder key={under.principle.id} decisionId={id} missed={false} under={under} />
                    ))}
                  </ul>
                )}
                {missed && <WriteMissing decisionId={id} spine={spine} />}
              </PageSection>
            )}
          </div>
        </div>
      </PageBody>
    </Page>
  );
}
