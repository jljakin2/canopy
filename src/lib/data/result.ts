import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

import type { Result } from "./types";

/** A write that went through. Every page is read again: most writes show in several places. */
export function saved<T>(value: T): Result<T> {
  revalidatePath("/", "layout");
  return { ok: true, value };
}

/** A write the database refused, in words for the person. `refused` is what to say when a rule stopped it. */
export function failed(error: PostgrestError, refused = "That didn't save. Check what you wrote and try again."): Result<never> {
  if (error.code === "PT409") {
    return { ok: false, error: "This principle was reworded since you opened it. Reload to see the new wording." };
  }
  if (error.code === "PT404") return { ok: false, error: "This is no longer here. It may have been deleted." };
  // Class 23: a rule about what a row may hold.
  if (error.code?.startsWith("23")) return { ok: false, error: refused };
  console.error("A write failed", error.code);
  return { ok: false, error: "That didn't save. Try again." };
}
