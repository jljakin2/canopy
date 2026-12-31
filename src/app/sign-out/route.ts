import { createClient } from "@/lib/supabase/server";

/** Signing out of this browser. 503 when Supabase did not answer: the person is still signed in. */
export async function POST() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" }).catch(() => ({ error: true }));
  return new Response(null, { status: error ? 503 : 204 });
}
