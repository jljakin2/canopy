import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { signedIn } from "@/lib/supabase/signed-in";

export default function PrinciplePage({ params }: PageProps<"/principles/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Principle params={params} />
    </Suspense>
  );
}

async function Principle({ params }: Pick<PageProps<"/principles/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const { data, error } = await supabase.from("principles").select("statement").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  return (
    <Page title={data.statement} parent={{ href: "/principles", label: "Principles" }}>
      <PageBody>{null}</PageBody>
    </Page>
  );
}
