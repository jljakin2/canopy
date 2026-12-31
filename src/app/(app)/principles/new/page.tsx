import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { NewPrinciple } from "@/components/principles/new-principle";
import { EmptyState, Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { buttonVariants } from "@/components/ui/button";
import { readSpine } from "@/lib/data/queries";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "New principle · Canopy" };

export default function NewPrinciplePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Form />
    </Suspense>
  );
}

async function Form() {
  const { supabase, userId } = await signedIn();
  const spine = await readSpine(supabase);
  return (
    <Page title="New principle" parent={{ href: "/principles", label: "Principles" }}>
      {spine.length === 0 ? (
        <EmptyState
          title="Write down an ICP first"
          action={
            <Link href="/customers" className={buttonVariants({ size: "tap" })}>
              Go to Customers
            </Link>
          }
        >
          A principle is about one kind of customer, so there has to be one to write it for.
        </EmptyState>
      ) : (
        <PageBody>
          <NewPrinciple spine={spine} userId={userId} />
        </PageBody>
      )}
    </Page>
  );
}
