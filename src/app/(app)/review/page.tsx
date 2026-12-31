import type { Metadata } from "next";
import { Suspense } from "react";

import { Review } from "@/components/review/review";
import { PageSkeleton } from "@/components/shell/page";
import { isId } from "@/lib/data/ids";
import { signedIn } from "@/lib/supabase/signed-in";

import { type ListName, readReview } from "@/lib/review/queries";

export const metadata: Metadata = { title: "Review · Canopy" };

const lists: readonly ListName[] = ["waiting", "requests", "ask", "finished"];

export default function ReviewPage({ searchParams }: PageProps<"/review">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Loaded searchParams={searchParams} />
    </Suspense>
  );
}

async function Loaded({ searchParams }: Pick<PageProps<"/review">, "searchParams">) {
  const [session, { piece, list }] = await Promise.all([signedIn(), searchParams]);
  const data = await readReview(session, {
    pieceId: typeof piece === "string" && isId(piece) ? piece : null,
    list: lists.find((name) => name === list) ?? null,
  });
  return <Review data={data} />;
}
