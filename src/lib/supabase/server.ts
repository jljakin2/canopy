import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "./database.types";
import { supabaseEnv } from "./env";
import { timedFetch } from "./timed-fetch";

/** For Server Components, server functions and route handlers. One per request. */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase reads the clock while loading the session. This keeps that read
  // at request time when a page is prerendered.
  await io();
  const { url, key } = supabaseEnv();

  return createServerClient<Database>(url, key, {
    global: { fetch: timedFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot set cookies. The proxy refreshes the
          // session on every request, so this is safe to ignore.
        }
      },
    },
  });
}

export type Client = Awaited<ReturnType<typeof createClient>>;
