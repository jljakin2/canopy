import Link from "next/link";

import { EmptyState, Page } from "@/components/shell/page";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Page title="Not found">
      <EmptyState
        title="There is nothing here"
        action={
          <Link href="/review" className={buttonVariants({ variant: "outline" })}>
            Go to Review
          </Link>
        }
      >
        It may have been deleted, or the address is wrong.
      </EmptyState>
    </Page>
  );
}
