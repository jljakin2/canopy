import type { Metadata } from "next";

import { LoadFailed } from "@/components/shell/load-failed";

export const metadata: Metadata = { title: "Canopy" };

/** Shown at a page's own address when sign-in could not be checked (src/lib/supabase/proxy.ts). */
export default function UnreachablePage() {
  return (
    <main className="flex flex-1 flex-col">
      <h1 className="sr-only">Canopy</h1>
      <LoadFailed />
    </main>
  );
}
