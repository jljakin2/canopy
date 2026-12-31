import type { Metadata } from "next";

import { EmptyState, Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Interviews and notes · Canopy" };

export default function InterviewsPage() {
  return (
    <Page title="Interviews and notes">
      <EmptyState title="No interviews or notes yet">
        Paste a transcript, or write down something you saw or a usage fact.
      </EmptyState>
    </Page>
  );
}
