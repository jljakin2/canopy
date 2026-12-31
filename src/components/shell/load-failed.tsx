"use client";

import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

/** In a page's place when it could not load. Without `retry` it loads the address again. */
export function LoadFailed({ retry }: { retry?: () => void }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>This page didn&apos;t load</EmptyTitle>
        <EmptyDescription>Nothing you saved is lost. Check your connection and try again.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" onClick={() => (retry ? retry() : window.location.reload())}>
          Try again
        </Button>
      </EmptyContent>
    </Empty>
  );
}
