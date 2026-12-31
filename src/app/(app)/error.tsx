"use client";

import { LoadFailed } from "@/components/shell/load-failed";
import { Page } from "@/components/shell/page";

/** A page that could not load, said in its place inside the frame. */
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Page title="Didn’t load">
      <LoadFailed retry={retry} />
    </Page>
  );
}
