import { unstable_rethrow } from "next/navigation";

import type { Result } from "@/lib/data/types";

/**
 * Runs a write and always comes back with an answer, so that the words on
 * screen stay there whatever happened to it. Asks first whether this browser is
 * still signed in: a server function would send a signed-out person to sign-in.
 */
export async function send<T>(write: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    const page = await fetch("/interviews", { method: "HEAD", redirect: "manual" });
    if (page.type === "opaqueredirect") {
      return { ok: false, error: "That didn't save: you're signed out. Sign in from another tab, then try again here." };
    }
    return await write();
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, error: "That didn't save. Check your connection and try again." };
  }
}
