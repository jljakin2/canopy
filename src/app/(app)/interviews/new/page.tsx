import type { Metadata } from "next";
import { Suspense } from "react";

import { AddForm } from "@/components/interviews/add-form";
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
  const { data, error } = await supabase.from("accounts").select("name").order("name");
  if (error) throw error;
  return <AddForm userId={userId} companies={[...new Set(data.map(({ name }) => name))]} />;
}
