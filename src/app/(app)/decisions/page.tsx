import type { Metadata } from "next";

import { EmptyState, Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Decisions · Canopy" };

export default function DecisionsPage() {
  return (
    <Page title="Decisions">
      <EmptyState title="No decisions yet">
        Record a product or marketing choice with the principles it relied on.
      </EmptyState>
    </Page>
  );
}
