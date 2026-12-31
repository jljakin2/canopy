import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { signedIn } from "@/lib/supabase/signed-in";

export default function DecisionPage({ params }: PageProps<"/decisions/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Decision params={params} />
    </Suspense>
  );
}

async function Decision({ params }: Pick<PageProps<"/decisions/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const { data, error } = await supabase.from("decisions").select("title").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  return (
    <Page title={data.title} parent={{ href: "/decisions", label: "Decisions" }}>
      <PageBody>{null}</PageBody>
    </Page>
  );
}
