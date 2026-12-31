import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { DraftsOf } from "@/components/customers/drafts";
import { IcpHeader, IcpMenu } from "@/components/customers/icp-header";
import { Journeys } from "@/components/customers/journeys";
import { People } from "@/components/customers/people";
import { Page, PageBody, PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { readPrinciples, readSpine } from "@/lib/data/queries";
import { signedIn } from "@/lib/supabase/signed-in";

export const metadata: Metadata = { title: "ICP · Canopy" };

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
  const { supabase, userId } = await signedIn();
  const [spine, principles] = await Promise.all([readSpine(supabase), readPrinciples(supabase, { icpId: id })]);
  const icp = spine.find((one) => one.id === id);
  if (!icp) notFound();
  return (
    <DraftsOf userId={userId}>
      <Page
        title={icp.name}
        titleInBar={false}
        parent={{ href: "/customers", label: "Customers" }}
        actions={<IcpMenu icp={icp} principles={principles.length} />}
      >
        <PageBody>
          <IcpHeader icp={icp} />
          <People icp={icp} principles={principles} />
          <Journeys icp={icp} principles={principles} />
        </PageBody>
      </Page>
    </DraftsOf>
  );
}
