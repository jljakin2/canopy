import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { supabaseEnv } from "./env";
import { timedFetch } from "./timed-fetch";
import { couldNotCheck } from "./unreachable";

// Pages for people who are not signed in: a signed-in person is sent to Review.
const signedOutPages = ["/sign-in", "/sign-up"];

// Refreshes the session cookie, sends signed-out visitors to sign-in from every
// app page, and sends signed-in people away from the signed-out pages.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Headers that keep a response carrying auth cookies out of shared caches.
  let cacheHeaders: Record<string, string> = {};
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    global: { fetch: timedFetch },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        cacheHeaders = { ...cacheHeaders, ...headers };
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // Nothing may run between creating the client and this call, or sessions
  // can be dropped at random.
  const { data, unreachable } = await supabase.auth.getClaims().then(
    (answer) => ({ data: answer.data, unreachable: couldNotCheck(answer.error) }),
    () => ({ data: null, unreachable: true }),
  );
  const signedIn = Boolean(data?.claims);
  const { pathname } = request.nextUrl;
  const isPublic = [...signedOutPages, "/auth/confirm", "/sign-out"].includes(pathname);

  function send(to: "redirect" | "rewrite", path: string) {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    const sent = to === "redirect" ? NextResponse.redirect(target) : NextResponse.rewrite(target, { request });
    response.cookies.getAll().forEach((cookie) => sent.cookies.set(cookie));
    Object.entries(cacheHeaders).forEach(([name, value]) => sent.headers.set(name, value));
    return sent;
  }

  // The service not answering is not the same as signed out: the page says it
  // could not load, at the same address, and can be tried again.
  if (unreachable && !isPublic) {
    // A save goes on to its server function, which fails without losing the page (signed-in.ts).
    if (request.method !== "GET" && request.method !== "HEAD") return response;
    const sent = send("rewrite", "/unreachable");
    sent.headers.set("Cache-Control", "private, no-store");
    return sent;
  }
  if (!signedIn && !isPublic) return send("redirect", "/sign-in");
  if (signedIn && signedOutPages.includes(pathname)) return send("redirect", "/review");
  return response;
}
