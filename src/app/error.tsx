"use client";

import { LoadFailed } from "@/components/shell/load-failed";

/** When the frame itself could not load, which (app)/error.tsx sits inside and cannot catch. */
export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col">
      <h1 className="sr-only">Canopy</h1>
      <LoadFailed retry={retry} />
    </main>
  );
}
