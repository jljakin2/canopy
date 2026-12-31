import type { Metadata } from "next";

import { EmptyState, Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Principles · Canopy" };

export default function PrinciplesPage() {
  return (
    <Page title="Principles">
      <EmptyState title="No principles yet">
        A principle is one sentence about the customer&apos;s life that would be true if your product did not exist.
      </EmptyState>
    </Page>
  );
}
