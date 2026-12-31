import type { Metadata } from "next";
import { Suspense } from "react";

import { AddForm } from "@/components/interviews/add-form";
import { companyNames, readCompanies } from "@/components/interviews/read";
import { PageSkeleton } from "@/components/shell/page";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "Add · Canopy" };

export default function AddPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Add />
    </Suspense>
  );
}

async function Add() {
  const { supabase, userId } = await signedIn();
  return <AddForm userId={userId} companies={companyNames(await readCompanies(supabase))} />;
}
