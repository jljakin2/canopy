import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { signedIn } from "@/lib/supabase/signed-in";

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Customer params={params} />
    </Suspense>
  );
}

async function Customer({ params }: Pick<PageProps<"/customers/[id]">, "params">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const { supabase } = await signedIn();
  const { data, error } = await supabase.from("icps").select("name").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  return (
    <Page title={data.name} parent={{ href: "/customers", label: "Customers" }}>
      <PageBody>{null}</PageBody>
    </Page>
  );
}
