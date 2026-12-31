import { createClient } from "@/lib/supabase/server";

/**
 * Signing out of this browser. The session's cookies go first, whether or not
 * Supabase answers, so once this answers the person is signed out here.
 */
export async function POST() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("The session was not ended at Supabase", error.code);
  return new Response(null, { status: 204 });
}
