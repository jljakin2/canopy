import type { Metadata } from "next";

import { EmptyState, Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Customers · Canopy" };

export default function CustomersPage() {
  return (
    <Page title="Customers">
      <EmptyState title="No ICP yet">
        An ICP is a kind of customer worth building for. Write one down as a bet.
      </EmptyState>
    </Page>
  );
}
