import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { signedIn } from "@/lib/supabase/signed-in";

export default function InterviewPage({ params }: PageProps<"/interviews/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Interview params={params} />
    </Suspense>
  );
}

async function Interview({ params }: Pick<PageProps<"/interviews/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const { data, error } = await supabase.from("sources").select("title").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  return (
    <Page title={data.title} parent={{ href: "/interviews", label: "Interviews and notes" }}>
      <PageBody>{null}</PageBody>
    </Page>
  );
}
