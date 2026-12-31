import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, Page } from "@/components/shell/page";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Review · Canopy" };

export default function ReviewPage() {
  return (
    <Page title="Review">
      <EmptyState
        title="Start with who you build for"
        action={
          <Link href="/customers" className={buttonVariants()}>
            Write down an ICP
          </Link>
        }
      >
        Write it down as a bet. It does not have to be right: it has to be there, so that what customers say has
        something to hit.
      </EmptyState>
    </Page>
  );
}
